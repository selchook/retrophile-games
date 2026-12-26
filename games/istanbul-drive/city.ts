// Istanbul Drive: the city on screen. Chunks near the car are built piece by piece between frames, the rest of the
// district stands behind as plain blocks; over it the sky, round it the sea with the islands on the horizon.
import Phaser from 'phaser';
import { THREE, World3D, model } from '@core/three';
import { Builder, style, type Built, type Mesh, type Thing } from './build';
import { lightAt, type Light } from './look';
import { CityMap, G, rnd } from './map';
import { Fences } from './fences';
import { POST, Solids, Surface, type Post } from './surface';
import { Things, benchYaw } from './things';
import { openKit, toVenue, venueSolids, venuesOf, type Venue } from './venues';
import { Venues } from './venueview';
import { COMMON_F, SKY_GLSL, U, plain, setLight, sheets, stuff, tame, type Sheets, type Stuff } from './stuff';

const TREES = ['plane', 'pine', 'cypress', 'palm', 'lime', 'shrub'] as const, TALL = [15, 14, 13, 9.5, 11, 2.5], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), COL = new THREE.Color();
/** How much of the city is drawn: metres to the near and the far chunks, trees, small things, size of the shadow maps. */
export interface Reach { near: number; far: number; leaf: number; tree: number; small: number; shadow: number }
export const REACH: Record<'least' | 'low' | 'mid' | 'high', Reach> = { least: { near: 100, far: 300, leaf: 30, tree: 230, small: 80, shadow: 1024 }, low: { near: 130, far: 460, leaf: 45, tree: 320, small: 110, shadow: 1024 }, mid: { near: 200, far: 640, leaf: 80, tree: 520, small: 170, shadow: 2048 }, high: { near: 260, far: 860, leaf: 120, tree: 800, small: 240, shadow: 2048 } };

/** A crowd of the same thing, filled afresh whenever the car has moved on. */
export class Pool {
  readonly mesh: THREE.InstancedMesh; n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, readonly cap: number, cast = true, tint = false) { this.mesh = new THREE.InstancedMesh(geo, mat, cap); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.castShadow = cast; this.mesh.receiveShadow = true; this.mesh.count = 0; if (tint) { this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); } }
  start(): void { this.n = 0; }
  put(x: number, y: number, z: number, yaw: number, s = 1, wide = s, r = -1, g = 1, b = 1): void { if (this.n >= this.cap) return; Q.setFromAxisAngle(UP, yaw); M.compose(P3.set(x, y, z), Q, S3.set(wide, s, wide)); M.toArray(this.mesh.instanceMatrix.array, this.n * 16); if (r >= 0) this.mesh.instanceColor!.setXYZ(this.n, r, g, b); this.n++; }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
}

interface Chunk { c: number; level: 0 | 1 | 2; group: THREE.Group | null; things: Thing[]; x: number; z: number }

/** The geometry of a node of a loaded kit. */
export function kitGeo(key: string, node: string): THREE.BufferGeometry { const m = model(key, { shadows: false }).getObjectByName(node) as THREE.Mesh | undefined; if (!m) throw new Error(`no ${node} in ${key}`); const g = m.isMesh ? m.geometry : (m.children[0] as THREE.Mesh).geometry; return g; }

export class City {
  readonly surf: Surface; readonly solids: Solids; readonly things: Things; readonly fences: Fences; readonly sheets: Sheets; readonly stuff: Stuff; readonly venues: Venues; light: Light; hour = 9; rain = 0;
  readonly sun: THREE.DirectionalLight; readonly wide: THREE.DirectionalLight; private builder: Builder; private chunks = new Map<number, Chunk>(); private job: { c: Chunk; level: 1 | 2; gen: Generator<void, Built> } | null = null;
  private trees: [Pool, Pool][] = []; readonly pools = new Map<string, Pool>(); private at = new THREE.Vector3(1e9, 0, 0); private yaw = 0; private loaded: THREE.DataTexture; private lampTex: THREE.DataTexture; private envAt = -99; private envRain = -1; private farJob: Generator<void> | null; private lampSpot = new THREE.Vector2(1e9, 0); private lampPix = new Uint8Array(256 * 256 * 4); private wideAt = new THREE.Vector3(1e9, 0, 0); readonly props: THREE.Material; readonly leaves: THREE.Material; private sky: THREE.Mesh; private sea: THREE.Mesh; /** Textures seen at a flat angle and the most care each may get. */ private keen: [THREE.Texture, number][];
  /** Signals' colours: 0 red, 1 amber, 2 green for a head; set by the traffic. */ onFill: (() => void) | null = null;

  constructor(readonly world: World3D, readonly game: Phaser.Game, readonly map: CityMap, public reach: Reach) {
    const sc = world.scene, r = world.renderer; r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id); // near things first: what they hide is not painted
    const kit = openKit(game.cache.binary.get('ist-venues')), V = venuesOf(map, kit, (h) => style(h).shops), near = new Map<number, Venue[]>(); for (const v of V.venues) for (const dx of [-12, 12]) for (const dz of [-12, 12]) { const c = map.chunkAt(v.x + dx, v.z + dz), l = near.get(c); if (l) { if (!l.includes(v)) l.push(v); } else near.set(c, [v]); }
    this.surf = new Surface(map); this.solids = new Solids(map); venueSolids(V.venues, this.solids); this.things = new Things(map, this.surf, this.solids, (x, z) => near.get(map.chunkAt(x, z))?.some((v) => { const [a, b] = toVenue(v, x, z); return Math.abs(a) < v.plan.w / 2 + 0.7 && b > -1 && b < Math.max(v.plan.t, 1.6) + 1; }) ?? false); this.fences = new Fences(map, this.surf, this.solids); this.builder = new Builder(map, this.surf, this.fences, V.of); this.sheets = sheets(game, Math.min(8, r.capabilities.getMaxAnisotropy())); this.stuff = stuff(this.sheets); this.venues = new Venues(this, kit, V.venues);
    const lamp = (e: number, size: number, far: number): THREE.DirectionalLight => { const l = new THREE.DirectionalLight(0xffffff, 1); l.castShadow = true; Object.assign(l.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far }); l.shadow.mapSize.set(size, size); sc.add(l, l.target); return l; };
    this.sun = lamp(46, reach.shadow, 420); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.035; this.wide = lamp(300, reach.shadow, 1400); this.wide.shadow.bias = -0.0009; this.wide.shadow.normalBias = 0.35; this.wide.shadow.autoUpdate = false;
    const tl = new THREE.Texture(game.textures.get('ist-trees').getSourceImage() as HTMLImageElement); tl.flipY = false; tl.colorSpace = THREE.SRGBColorSpace; tl.anisotropy = 4; tl.needsUpdate = true; this.keen = [...(Object.values(this.sheets) as THREE.Texture[]), tl].filter((t) => t.anisotropy > 1).map((t) => [t, t.anisotropy]);
    this.leaves = tame(new THREE.MeshStandardMaterial({ map: tl, vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true }), {
      key: 'leaves', vertex: (s) => s.replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n{ float ph = instanceMatrix[3].x * .37 + instanceMatrix[3].z * .23, sway = max(position.y - .25, 0.) * (.0045 + .004 * uWet); transformed.x += sin(uTime * 1.3 + ph + position.y * 3.) * sway; transformed.z += cos(uTime * 1.1 + ph * 1.7 + position.x * 9.) * sway; }\n#endif`).replace('#include <common>', '#include <common>\nuniform float uTime, uWet;'),
      fragment: (s) => s.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 tw = fwidth(vMapUv) * vec2(1024., 512.); diffuseColor.a *= (1. + clamp(log2(max(tw.x, tw.y)), 0., 4.) * .28) * smoothstep(.6, 2.6, length(vViewPosition)); }').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec3 sv = normalize((viewMatrix * vec4(uSun, 0.)).xyz); float thru = pow(max(dot(normalize(vViewPosition), -sv), 0.), 3.); totalEmissiveRadiance += diffuseColor.rgb * vec3(.85, 1.05, .35) * thru * .30 * (1. - uNight) * (1. - uWet); }').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= .5; material.specularF90 = .10;'), // leaves have no glare along their edge
    });
    this.props = tame(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), {
      key: 'props', vertex: (s) => s.replace('#include <common>', '#include <common>\nattribute vec2 uv; varying vec2 vK; varying vec3 vI;').replace('attribute vec2 uv;', '').replace('#include <color_vertex>', 'vColor = color;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = uv; vI = vec3(1.);\n#ifdef USE_INSTANCING_COLOR\nvI = instanceColor;\n#endif'),
      fragment: (s) => s.replace('#include <common>', '#include <common>\nvarying vec2 vK; varying vec3 vI;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vK.y * mix(1., .7, uWet);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vK.y < .3 ? .6 : 0.;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ float k = floor(vK.x + .5), on = 0.; if (k > .5 && k < 1.5) on = uNight * 9.; else if (k > 1.5 && k < 2.5) on = .12 + uNight * 1.1; else if (k > 2.5) { float st = floor(vI.x + .5); on = (k < 5.5 ? step(abs(k - 3. - st), .5) + step(2.5, st) * step(k, 4.5) * step(st, 3.5) : step(abs(k - 6. - (st < .5 ? 0. : 1.)), .5)) * 1.15; diffuseColor.rgb *= on > .1 ? 1. : .07; } totalEmissiveRadiance += diffuseColor.rgb * on; }`),
    });
    for (const [i, k] of TREES.entries()) { const near = new Pool(kitGeo('ist-treekit', k + '0'), this.leaves, 420, true, true), far = new Pool(kitGeo('ist-treekit', k + '1'), this.leaves, i === 4 ? 2600 : 1200, true, true); this.trees.push([near, far]); sc.add(near.mesh, far.mesh); }
    this.loaded = new THREE.DataTexture(new Uint8Array(map.nx * map.ny), map.nx, map.ny, THREE.RedFormat); this.loaded.minFilter = this.loaded.magFilter = THREE.NearestFilter; this.loaded.unpackAlignment = 1; this.loaded.needsUpdate = true;
    const lt = (this.lampTex = new THREE.DataTexture(this.lampPix, 256, 256, THREE.RGBAFormat)); lt.minFilter = lt.magFilter = THREE.LinearFilter; lt.needsUpdate = true; U.uLamps.value = lt;
    this.sky = this.makeSky(); this.sea = this.makeSea(); sc.add(this.sky, this.sea, this.makeIsles()); this.farJob = this.far(); this.light = lightAt(this.hour, 0); this.setTime(this.hour, 0);
  }

  // ---------------------------------------------------------------- sky, sea, islands

  private makeSky(): THREE.Mesh {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uCloud: { value: 0.4 }, uCl: { value: new THREE.Color() }, uCd: { value: new THREE.Color() }, uStars: { value: 0 } }, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }', fragmentShader: /* glsl */ `varying vec3 vD; uniform float uCloud, uStars, uTime, uNight, uWet; uniform vec3 uCl, uCd; ${SKY_GLSL}
      float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1.)), f.x), f.y); }
      float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
      void main(){ vec3 d = normalize(vD); vec3 c = skyAt(d); float s = max(dot(d, uSun), 0.);
        if (uNight > .5) { c += vec3(.9, .95, 1.) * smoothstep(.99992, .99996, s) * 1.6 * (1. - uWet); c += vec3(.35, .4, .5) * pow(s, 700.) * .25; if (uStars > .01 && d.y > .02) { vec3 g = floor(d * 190.); float k = fract(sin(dot(g, vec3(12.9, 78.2, 37.7))) * 43758.5); vec3 f = fract(d * 190.) - .5; c += step(.9965, k) * smoothstep(.32, .0, length(f)) * uStars * .8; } }
        else c += vec3(1., .9, .75) * (smoothstep(.99975, .99993, s) * 14. + pow(s, 900.) * 1.5) * (1. - uWet);
        if (d.y > .008) { vec2 p = d.xz / (d.y + .10) * 1.15 + uTime * .0016; float n = fb(p), lim = mix(.64, .16, uCloud), dens = smoothstep(lim, lim + .26, n), up = fb(p + uSun.xz * .22), lit = clamp(.62 + (n - up) * 2.6 + pow(s, 6.) * .5, 0., 1.4); dens *= smoothstep(.008, .16, d.y) * .94; c = mix(c, mix(uCd, uCl, lit), dens); }
        gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    const o = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 24), m); o.frustumCulled = false; o.renderOrder = 50; return o;
  }
  private makeSea(): THREE.Mesh {
    const g = new THREE.RingGeometry(1, 16000, 96, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), k = (r / 16000) ** 2.2 * 16000 / Math.max(r, 1e-3); p.setXYZ(i, x * k, 0, -y * k); }
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uSunC: { value: new THREE.Color() } }, vertexShader: 'varying vec3 vWp; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: /* glsl */ `uniform vec3 uSunC; ${COMMON_F}
      vec2 wave(vec2 p, float t){ vec2 g = vec2(0.); float a = 1., f = .10; for (int i = 0; i < 6; i++) { float an = float(i) * 1.9 + .6; vec2 d = vec2(cos(an), sin(an)); float ph = dot(p, d) * f + t * sqrt(f * 9.8) * .7 + blob(p * f * .31 + float(i)) * 5.; g += d * cos(ph) * a; f *= 1.93; a *= .78; } return g; }
      void main(){ vec3 v = vWp - cameraPosition; float dist = length(v); v /= dist; float fade = 1. / (1. + dist * .006); vec2 g = wave(vWp.xz, uTime) * (.030 + .02 * uWet); vec3 n = normalize(vec3(-g.x * (.35 + .65 * fade), 1., -g.y * (.35 + .65 * fade)));
        float fr = .02 + .98 * pow(1. - max(dot(-v, n), 0.), 5.); fr = mix(fr, .62, smoothstep(300., 4000., dist) * .6); vec3 r = reflect(v, n); r.y = abs(r.y) + .02; vec3 sky = skyAt(normalize(r));
        vec3 deep = mix(vec3(.010, .055, .075), vec3(.030, .10, .11), blob(vWp.xz * .006)) * (uHor.g * 1.5 + .02); vec3 c = mix(deep, sky, fr);
        float gl = pow(max(dot(r, uSun), 0.), mix(420., 90., smoothstep(0., 2500., dist))); c += uSunC * gl * mix(2.2, .8, smoothstep(0., 2500., dist)) * (1. - uWet);
        c += lampLight(vWp) * .12; gl_FragColor = vec4(hazed(c), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 40; return o;
  }
  private makeIsles(): THREE.Mesh {
    const I = this.map.isle, g = new THREE.BufferGeometry(), p: number[] = [], ix: number[] = [], at = new Int32Array(I.nx * I.ny).fill(-1), v = (i: number, j: number): number => { const k = j * I.nx + i; if (at[k] < 0) { at[k] = p.length / 3; p.push(I.x0 + i * I.dx, I.h[k] > 0.5 ? I.h[k] * 1.05 : -6, I.z0 + j * I.dz); } return at[k]; };
    for (let j = 0; j + 1 < I.ny; j++) for (let i = 0; i + 1 < I.nx; i++) { const k = j * I.nx + i; if (Math.max(I.h[k], I.h[k + 1], I.h[k + I.nx], I.h[k + I.nx + 1]) < 1) continue; const a = v(i, j), b = v(i + 1, j), c = v(i + 1, j + 1), d = v(i, j + 1); ix.push(a, b, c, a, c, d); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = tame(new THREE.MeshStandardMaterial({ color: 0x5d6b45, roughness: 1, side: THREE.DoubleSide }), { key: 'isle', lamps: 0, fragment: (s) => s.replace('#include <map_fragment>', 'diffuseColor.rgb *= mix(vec3(.75, .85, .7), vec3(1.25, 1.1, 1.), smoothstep(.45, .7, blob(vWp.xz * .012))); if (vWp.y < 45. && blob(vWp.xz * .05) > .55) diffuseColor.rgb = vec3(.5, .42, .36);') }); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 30; return o;
  }

  // ---------------------------------------------------------------- the rest of the district, as blocks

  private *far(): Generator<void> {
    const map = this.map, hide = { uHide: { value: this.loaded } }, gone = (s: string): string => s.replace('#include <common>', '#include <common>\nattribute vec2 cell; uniform sampler2D uHide;').replace('#include <project_vertex>', '#include <project_vertex>\nif (texture2D(uHide, cell).r > .5) gl_Position = vec4(0., 0., 2., 1.);');
    const hm = tame(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), { key: 'farH', uniforms: hide, vertex: (s) => gone(s).replace('#include <common>', '#include <common>\nvarying vec2 vB; varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = uv; vN = normal;'), fragment: (s) => s.replace('#include <common>', '#include <common>\nvarying vec2 vB; varying vec3 vN;').replace('#include <map_fragment>', 'vec2 fb_ = fract(vB); vec2 wd = fwidth(vB); float win = smoothstep(.18, .26, fb_.x) * smoothstep(.86, .78, fb_.x) * smoothstep(.24, .32, fb_.y) * smoothstep(.86, .78, fb_.y) * step(abs(vN.y), .5); win = mix(win, .30 * step(abs(vN.y), .5), clamp(max(wd.x, wd.y) * 1.6 - .3, 0., 1.)); diffuseColor.rgb *= mix(1., .16, win); float on_ = step(.62, hash2(floor(vB) + floor(vWp.xz * .04)));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1., .78, .5) * win * on_ * uNight * .5;') });
    const gm = tame(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), { key: 'farG', uniforms: hide, vertex: gone }), T = 4, TONE = [[.33, .33, .25], [.16, .16, .17], [.46, .45, .43], [.19, .25, .09], [.62, .54, .40], [.16, .25, .38], [.38, .37, .35], [.38, .14, .09], [.44, .44, .42], [.46, .45, .43], [.19, .25, .09], [.34, .33, .30], [.17, .17, .18]];
    for (let J = 0; J < map.ny; J += T) for (let I = 0; I < map.nx; I += T) {
      const p: number[] = [], n: number[] = [], c: number[] = [], uv: number[] = [], ce: number[] = [], ix: number[] = [], gp: number[] = [], gc: number[] = [], gn: number[] = [], ge: number[] = [], gx: number[] = [];
      for (let j = J; j < Math.min(J + T, map.ny); j++) for (let i = I; i < Math.min(I + T, map.nx); i++) {
        const k = j * map.nx + i, cu = (i + 0.5) / map.nx, cv = (j + 0.5) / map.ny;
        for (const q of map.pieces[k] ?? []) { const L = q.rings.map((r) => { const a: THREE.Vector2[] = []; for (let s = 0; s < r.length; s += 2) a.push(new THREE.Vector2(r[s], r[s + 1])); return a; }), f = THREE.ShapeUtils.triangulateShape(L[0], L.slice(1)), o = gp.length / 3, t = TONE[q.cls]; for (const a of L) for (const s of a) { gp.push(s.x, map.top(q.cls, s.x, s.y) - 0.05 + (q.up ?? 0) * 3, s.y); gn.push(0, 1, 0); gc.push(t[0], t[1], t[2]); ge.push(cu, cv); } const all = L.flat(); for (const [a, b, d] of f) { const A = all[a], B = all[b], C = all[d], up = (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y) > 0; gx.push(o + a, o + (up ? b : d), o + (up ? d : b)); } }
        for (const h of map.houseOf[k]) {
          let best = 0, tx = 1, tz = 0; for (let s = 0, e = h.x.length - 1; s < h.x.length; e = s++) { const l = Math.hypot(h.x[s] - h.x[e], h.z[s] - h.z[e]); if (l > best) { best = l; tx = (h.x[s] - h.x[e]) / l; tz = (h.z[s] - h.z[e]) / l; } } let a0 = 1e9, a1 = -1e9, w0 = 1e9, w1 = -1e9; h.x.forEach((x, s) => { const a = x * tx + h.z[s] * tz, w = -x * tz + h.z[s] * tx; a0 = Math.min(a0, a); a1 = Math.max(a1, a); w0 = Math.min(w0, w); w1 = Math.max(w1, w); });
          const y0 = map.height(h.cx, h.cz) - 1.5, y1 = y0 + 1.7 + h.floors * 3 + (h.roof ? 1.2 : 0.8), st = style(h).tint, tone = 0.62, C: [number, number][] = [[a0, w0], [a1, w0], [a1, w1], [a0, w1]], K = C.map(([a, w]) => [a * tx - w * tz, a * tz + w * tx]);
          for (let s = 0; s < 4; s++) { const A = K[s], B = K[(s + 1) % 4], l = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = (B[1] - A[1]) / l, nz = -(B[0] - A[0]) / l, o = p.length / 3, bays = Math.max(1, Math.round(l / 3.2)); p.push(A[0], y0, A[1], B[0], y0, B[1], B[0], y1, B[1], A[0], y1, A[1]); for (let e = 0; e < 4; e++) { n.push(nx, 0, nz); c.push(st[0] * tone, st[1] * tone, st[2] * tone); ce.push(cu, cv); } uv.push(0, -0.5, bays, -0.5, bays, h.floors, 0, h.floors); ix.push(o, o + 2, o + 1, o, o + 3, o + 2); }
          const o = p.length / 3, rc = h.roof === 1 ? [0.42, 0.17, 0.10] : h.roof === 2 ? [0.32, 0.38, 0.44] : [0.36, 0.35, 0.34]; for (const A of K) { p.push(A[0], y1, A[1]); n.push(0, 1, 0); c.push(rc[0], rc[1], rc[2]); ce.push(cu, cv); uv.push(0, 0); } ix.push(o, o + 2, o + 1, o, o + 3, o + 2);
        }
      }
      const put = (P: number[], N: number[], Cc: number[], E: number[], X: number[], m: THREE.Material, u?: number[]): void => { if (!P.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(N, (v) => v * 127), 3, true)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setAttribute('cell', new THREE.Float32BufferAttribute(E, 2)); if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(X); const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.renderOrder = 3; this.world.scene.add(o); };
      put(p, n, c, ce, ix, hm, uv); put(gp, gn, gc, ge, gx, gm); yield;
    }
  }

  // ---------------------------------------------------------------- chunks

  private geo(m: Mesh, kind: 'ground' | 'wall' | 'sign'): THREE.BufferGeometry | null {
    if (!m.i.length) return null; const g = new THREE.BufferGeometry(), n = m.size, N = new Int8Array(n * 4); for (let i = 0; i < n; i++) { N[i * 4] = m.n[i * 3] * 127; N[i * 4 + 1] = m.n[i * 3 + 1] * 127; N[i * 4 + 2] = m.n[i * 3 + 2] * 127; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.Float32BufferAttribute(m.c, 3));
    if (kind === 'sign') { const u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = m.g[i * 3]; u[i * 2 + 1] = m.g[i * 3 + 1]; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); } else g.setAttribute('place', new THREE.Float32BufferAttribute(m.g, kind === 'wall' ? 2 : 3));
    if (kind === 'wall') { g.setAttribute('pick', new THREE.BufferAttribute(Uint8Array.from(m.a), 4)); g.setAttribute('more', new THREE.BufferAttribute(Uint8Array.from(m.b), 4)); }
    g.setIndex(n < 65536 ? new THREE.BufferAttribute(Uint16Array.from(m.i), 1) : new THREE.BufferAttribute(Uint32Array.from(m.i), 1)); g.computeBoundingSphere(); return g;
  }
  private place(k: Chunk, b: Built, level: 1 | 2): void {
    const [ox, oz] = this.map.corner(k.c), g = new THREE.Group(), add = (m: Mesh, kind: 'ground' | 'wall' | 'sign', mat: THREE.Material, cast: boolean): void => { const e = this.geo(m, kind); if (!e) return; const o = new THREE.Mesh(e, mat); o.castShadow = cast; o.receiveShadow = true; o.position.set(ox, 0, oz); o.updateMatrix(); o.matrixAutoUpdate = false; g.add(o); };
    add(b.ground, 'ground', this.stuff.ground, false); add(b.paint, 'ground', this.stuff.paint, false); add(b.wear, 'ground', this.stuff.wear, false); add(b.walls, 'wall', this.stuff.walls, true); add(b.rails, 'wall', this.stuff.rails, true); add(b.signs, 'sign', this.stuff.signs, false); add(b.trim, 'ground', this.stuff.ground, true);
    this.drop(k); k.group = g; k.level = level; k.things = b.things; this.world.scene.add(g); (this.loaded.image.data as Uint8Array)[k.c] = 255; this.loaded.needsUpdate = true; this.wide.shadow.needsUpdate = true; this.at.x += level === 2 ? 1e6 : 0;
  }
  private drop(k: Chunk): void { if (!k.group) return; k.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); this.world.scene.remove(k.group); k.group = null; }
  /** The chunk a place lies in stands with all its detail. */
  close(x: number, z: number): boolean { return this.chunks.get(this.map.chunkAt(x, z))?.level === 2; }
  private want(d: number): 0 | 1 | 2 { return d < this.reach.near ? 2 : d < this.reach.far ? 1 : 0; }

  /** Builds and drops chunks for a few milliseconds; `all` waits until everything within `all` metres stands. */
  stream(x: number, z: number, ms: number, all = 0): boolean {
    const t0 = performance.now(), map = this.map, C = map.chunk;
    for (;;) {
      if (!this.job) {
        let best: Chunk | null = null, lv: 0 | 1 | 2 = 0, bd = 1e9; const R = Math.ceil(this.reach.far / C) + 1, ci = Math.floor((x - map.x0) / C), cj = Math.floor((z - map.z0) / C);
        for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) { if (i < 0 || j < 0 || i >= map.nx || j >= map.ny) continue; const c = j * map.nx + i; if (!map.pieces[c] && !map.houseOf[c].length) continue; let k = this.chunks.get(c); if (!k) this.chunks.set(c, (k = { c, level: 0, group: null, things: [], x: map.x0 + (i + 0.5) * C, z: map.z0 + (j + 0.5) * C })); const d = Math.max(0, Math.hypot(k.x - x, k.z - z) - C * 0.55), w = this.want(d); if (w > k.level && d < bd) { bd = d; best = k; lv = w; } else if (k.level && this.want(d - 60) < k.level && (k.level === 1 || d > this.reach.near + 60)) { if (this.want(d - 60) === 0) { this.drop(k); k.level = 0; k.things = []; (this.loaded.image.data as Uint8Array)[c] = 0; this.loaded.needsUpdate = true; } } }
        for (const k of this.chunks.values()) if (k.level && Math.hypot(k.x - x, k.z - z) > this.reach.far + C * 1.6) { this.drop(k); k.level = 0; k.things = []; (this.loaded.image.data as Uint8Array)[k.c] = 0; this.loaded.needsUpdate = true; }
        if (!best || (all && bd > all)) { if (this.farJob && !all) { while (performance.now() - t0 < ms) if (this.farJob.next().done) { this.farJob = null; break; } } return true; }
        this.job = { c: best, level: lv as 1 | 2, gen: this.builder.chunk(best.c, lv === 2) };
      }
      const r = this.job.gen.next(); if (r.done) { const { c, level } = this.job; this.job = null; this.place(c, r.value, level); }
      if (performance.now() - t0 > ms) return false;
    }
  }

  // ---------------------------------------------------------------- everything that stands in crowds

  pool(name: string, cap = 300, tint = false): Pool { let p = this.pools.get(name); if (!p) { p = new Pool(kitGeo('ist-propkit', name), this.props, cap, true, tint); this.pools.set(name, p); this.world.scene.add(p.mesh); } return p; }
  private fill(x: number, z: number, yaw: number): void {
    const map = this.map, T = map.trees, R = this.reach, fx = Math.sin(yaw), fz = Math.cos(yaw), seen = (px: number, pz: number, near: number): number => { const dx = px - x, dz = pz - z, d = Math.hypot(dx, dz); return d < near || (dx * fx + dz * fz) / d > 0.42 ? d : 1e9; }; for (const [a, b] of this.trees) { a.start(); b.start(); } for (const p of this.pools.values()) p.start();
    for (const k of this.chunks.values()) {
      if (!k.level) continue; const d0 = Math.hypot(k.x - x, k.z - z) - 114; if (d0 > R.tree) continue;
      for (let i = T.at[k.c]; i < T.at[k.c + 1]; i++) { const px = T.x[i], pz = T.z[i], d = seen(px, pz, 60), kind = T.kind[i]; if (d > (kind === 5 ? R.small * 1.6 : R.tree)) continue; const s = TALL[kind] * T.size[i] * (0.9 + 0.2 * rnd(i, 3)), v = 0.80 + 0.36 * rnd(i, 7), au = kind === 0 ? rnd(i, 8) ** 3 * 0.2 - 0.09 : 0; this.trees[kind][d < R.leaf ? 0 : 1].put(px, map.height(px, pz) + 0.1, pz, rnd(i, 5) * 6.283, s, s * (0.88 + 0.24 * rnd(i, 6)), v * (1 + au), v, v * (1 - au)); }
      if (d0 < 420) for (let i = map.lamps.at[k.c]; i < map.lamps.at[k.c + 1]; i++) { const p = this.solids.lamps[i]; if (p.down || seen(p.x, p.z, 30) > 420) continue; this.pool('lamp' + map.lamps.kind[i], 320).put(p.x, map.height(p.x, p.z) + 0.13, p.z, map.lamps.a[i] + Math.PI / 2); }
      if (k.level === 2 && d0 < R.small) { for (const q of k.things) if (seen(q.x, q.z, 25) < R.small * 1.8) this.pool(q.kind, 260).put(q.x, q.y, q.z, q.a, q.s ?? 1); for (const q of this.things.chunk(k.c)) if (!q.post?.down && !(q.kind === 'bench' && this.gone(q.x, q.z)) && !q.afloat && seen(q.x, q.z, 25) < R.small) this.pool(q.kind, 260).put(q.x, this.surf.height(q.x, q.z), q.z, q.yaw, q.s); }
      if (d0 < 420 && this.things.near(k.c)) for (const q of this.things.chunk(k.c)) if (q.afloat && seen(q.x, q.z, 40) < 420) this.pool(q.kind, 260).put(q.x, q.y + 0.05 * Math.sin(q.x), q.z, q.yaw, q.s);
    }
    this.onFill?.(); for (const [a, b] of this.trees) { a.end(); b.end(); } for (const p of this.pools.values()) p.end();
  }
  private lampMap(x: number, z: number): void {
    const A = this.lampPix, W = 512, x0 = Math.round(x / 32) * 32 - W / 2, z0 = Math.round(z / 32) * 32 - W / 2, px = 2, spot = (sx: number, sz: number, r: number, cr: number, cg: number, cb: number): void => { const u = (sx - x0) / px, v = (sz - z0) / px, q = r / px; for (let j = Math.max(0, Math.floor(v - q)); j <= Math.min(255, v + q); j++) for (let i = Math.max(0, Math.floor(u - q)); i <= Math.min(255, u + q); i++) { const d = Math.hypot(i + 0.5 - u, j + 0.5 - v) / q; if (d >= 1) continue; const k = (1 - d * d) ** 2, o = (j * 256 + i) * 4; A[o] = Math.min(255, A[o] + cr * k); A[o + 1] = Math.min(255, A[o + 1] + cg * k); A[o + 2] = Math.min(255, A[o + 2] + cb * k); } };
    A.fill(0); for (const v of this.venues.list) if (Math.abs(v.x - x) < W / 2 && Math.abs(v.z - z) < W / 2) { const f = v.terrace ? 3 : 1.2; for (const u of [-0.28, 0.28]) spot(v.x + v.nx * f + v.nz * u * v.plan.w, v.z + v.nz * f - v.nx * u * v.plan.w, v.terrace ? 7.5 : 6, 96, 74, 46); } const L = this.map.lamps; for (const k of this.chunks.values()) { if (Math.abs(k.x - x) > W / 2 + 80 || Math.abs(k.z - z) > W / 2 + 80) continue; for (let i = L.at[k.c]; i < L.at[k.c + 1]; i++) { if (this.solids.lamps[i].down) continue; if (L.kind[i] === 2) { for (const s of [-1, 1]) spot(L.x[i] + Math.cos(L.a[i]) * 3.4 * s, L.z[i] - Math.sin(L.a[i]) * 3.4 * s, 24, 104, 88, 62); } else spot(L.x[i] + Math.cos(L.a[i]) * 2, L.z[i] - Math.sin(L.a[i]) * 2, 20, 124, 101, 68); } for (const h of this.map.houseOf[k.c]) if (h.shops.length) for (let i = 0, j = h.x.length - 1; i < h.x.length; j = i++) { const mx = (h.x[i] + h.x[j]) / 2, mz = (h.z[i] + h.z[j]) / 2; spot(mx, mz, 9, 46, 42, 36); } }
    U.uLampAt.value.set(x0, z0, 1 / W, this.light.night); (U.uLamps.value as THREE.DataTexture).needsUpdate = true; this.lampSpot.set(x, z);
  }

  // ---------------------------------------------------------------- time

  setTime(hour: number, rain: number): void {
    this.hour = hour; this.rain = rain; const l = (this.light = lightAt(hour, rain)); setLight(l); const w = this.world; w.renderer.toneMappingExposure = l.exposure;
    for (const s of [this.sun, this.wide]) { s.color.setRGB(...l.sun); s.intensity = l.power * (this.sun.castShadow ? 1 : 0.62); }
    const u = (this.sky.material as THREE.ShaderMaterial).uniforms; u.uCloud.value = l.cloud; u.uCl.value.setRGB(...l.cloudColor); u.uCd.value.setRGB(...l.cloudDark); u.uStars.value = l.stars; (this.sea.material as THREE.ShaderMaterial).uniforms.uSunC.value.setRGB(...l.sun).multiplyScalar(l.power * 1.4);
    if (Math.abs(hour - this.envAt) > (l.elevation < 12 && l.elevation > -10 ? 0.08 : 0.4) || Math.abs(rain - this.envRain) > 0.12) { this.envAt = hour; this.envRain = rain; this.wide.shadow.needsUpdate = true; this.mirror(l); }
  }
  /** What shiny things mirror and what lights the shade: the sky over a street. */
  private mirror(l: Light): void {
    if (plain.on) { this.world.scene.environment = null; return; } // the plain picture sums it up (stuff.ts)
    const room = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...U, uGr: { value: new THREE.Color(...l.ground) }, uA: { value: l.ambient }, uSunK: { value: new THREE.Color(...l.sun).multiplyScalar(l.power * Math.max(0.05, l.dir[1]) * 0.26) } }, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vD; uniform vec3 uGr, uSunK; uniform float uA, uNight; ${SKY_GLSL}\nvoid main(){ vec3 d = normalize(vD); vec3 s = skyAt(vec3(d.x, max(d.y, 0.), d.z)) * uA; s = mix(s, vec3(dot(s, vec3(.3, .5, .2))) * vec3(1.05, 1., .94), .74) * 1.28; float roof = .16 + .10 * sin(atan(d.x, d.z) * 9.) * sin(atan(d.x, d.z) * 4. + 1.); vec3 town = uGr * (uHor * 1.25 + uSunK + .02) * 1.6 + vec3(.05, .034, .018) * uNight; vec3 c = mix(town, s, smoothstep(roof - .03, roof + .05, d.y)); c = mix(uGr * (uHor * .7 + uSunK * 1.2) + vec3(.02, .014, .008) * uNight, c, smoothstep(-.03, .02, d.y)); gl_FragColor = vec4(c, 1.); }` });
    room.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m)); const old = this.world.renderer.toneMapping; this.world.renderer.toneMapping = THREE.NoToneMapping; this.world.setEnvironment(room, 0); this.world.renderer.toneMapping = old; this.world.scene.environmentIntensity = 1;
  }

  /** Once a frame: p = where the player is, yaw = where the camera looks. */
  update(p: THREE.Vector3, yaw: number, dt: number, ms = 4): void {
    U.uTime.value += dt; const cam = this.world.camera.position; this.sea.position.set(cam.x, 0, cam.z); U.uLampY.value = this.map.height(p.x, p.z) + 0.5; this.stream(p.x, p.z, ms); let turn = Math.abs(yaw - this.yaw) % (Math.PI * 2); turn = Math.min(turn, Math.PI * 2 - turn);
    if (Math.hypot(p.x - this.at.x, p.z - this.at.z) > 9 || turn > 0.22) { this.at.copy(p); this.yaw = yaw; this.fill(p.x, p.z, yaw); }
    if (Math.hypot(p.x - this.lampSpot.x, p.z - this.lampSpot.y) > 60) this.lampMap(p.x, p.z); U.uLampAt.value.w = this.light.night;
    const d = this.light.dir, fx = Math.sin(yaw), fz = Math.cos(yaw), E = 46, S = this.reach.shadow, put = (l: THREE.DirectionalLight, x: number, y: number, z: number, e: number, off: number): void => { const t = (2 * e) / S; l.target.position.set(Math.round(x / t) * t, y, Math.round(z / t) * t); l.position.copy(l.target.position).add(P3.set(d[0], d[1], d[2]).multiplyScalar(off)); l.target.updateMatrixWorld(); l.updateMatrixWorld(); };
    put(this.sun, p.x + fx * 30, p.y, p.z + fz * 30, E, 200); if (this.wideAt.distanceTo(p) > 40 || this.wide.shadow.needsUpdate) { this.wideAt.copy(p); this.wide.shadow.needsUpdate = true; put(this.wide, p.x + fx * 120, p.y, p.z + fz * 120, 300, 700); }
  }
  /** Builds everything round a place before the first frame. */
  settle(p: THREE.Vector3, yaw: number, radius = 170): void { while (!this.stream(p.x, p.z, 50, radius)); this.at.set(1e9, 0, 0); this.lampSpot.set(1e9, 0); this.update(p, yaw, 0, 1); }
  /** The crowds are laid out again with the next frame: something has fallen over. */
  touch(): void { this.at.set(1e9, 0, 0); }
  private gone(x: number, z: number): boolean { return this.solids.fallen.has(Math.round(x * 10) + ',' + Math.round(z * 10)); }
  /** What a post looks like, to let it tumble. */
  nameOf(q: Post): { name: string; yaw: number; hinged: boolean } | null { if (q.kind === POST.lamp) return { name: 'lamp' + this.map.lamps.kind[q.id], yaw: this.map.lamps.a[q.id] + Math.PI / 2, hinged: true }; if (q.kind === POST.bench && !this.things.of.has(q)) { const b = this.map.benches[q.id]; return { name: 'bench', yaw: benchYaw(this.map, b.x, b.z), hinged: false }; } const i = this.things.of.get(q); return i ? { name: i.kind, yaw: i.yaw, hinged: i.kind.startsWith('sign') || i.kind === 'shelter' || i.kind === 'bollard' } : null; }
  /** How much care goes into the picture: how far one sees, shadows or none (then one softer sun and not two lamps for two maps), plain surfaces, how sharp the ground stays far ahead. */
  care(o: { reach: Reach; shadows: boolean; plain: boolean; sharp: number }): void {
    this.reach = o.reach; this.sun.castShadow = this.wide.castShadow = this.wide.visible = o.shadows; if (o.shadows) this.wide.shadow.needsUpdate = true;
    if (plain.on !== o.plain) { plain.on = o.plain; this.world.scene.traverse((q) => { const m = (q as THREE.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true; }); }
    this.envAt = -99; this.setTime(this.hour, this.rain); const r = this.world.renderer, gl = r.getContext() as WebGL2RenderingContext, ext = gl.getExtension('EXT_texture_filter_anisotropic');
    for (const [t, most] of this.keen) { const at = (r.properties.get(t) as { __webglTexture?: WebGLTexture }).__webglTexture, kind = (t as THREE.DataArrayTexture).isDataArrayTexture ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D; t.anisotropy = Math.min(most, o.sharp); if (at && ext) { r.state.bindTexture(kind, at); gl.texParameterf(kind, ext.TEXTURE_MAX_ANISOTROPY_EXT, t.anisotropy); } }
  }
  free(): void { this.stuff.free(); this.venues.free(); this.lampTex.dispose(); this.loaded.dispose(); }
}
export { COL, G };
