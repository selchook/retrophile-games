// Istanbul Drive: the cafés, restaurants and fashion houses of the avenue on screen: fronts of their own, rooms one looks
// into (their light worked out beforehand, tools/istanbul-drive/build-venues.py), terraces, panes that mirror the street,
// the name over the door. Every house of a kind shares its shape; its cloth, woodwork, metal and stone are its own.
import { THREE } from '@core/three';
import type { City } from './city';
import { Sparse, grain } from './sparse';
import { array, AROUND, pixels, strip, tame, thin, COMMON_F, U } from './stuff';
import { PARTS, toVenue, type Kit, type Mark, type Part, type Plan, type Venue } from './venues';

const N = 25, ROWS = 6, MET = 2; let raw: { a: Uint8Array; b: Uint8Array } | null = null;
/** How far away each part is still drawn, for the best picture. */
const FAR: Record<Part, number> = { front: 1e9, core: 1e9, mid: 85, fine: 42, terrace: 150, tfine: 62 };
const col = (h: string): THREE.Color => new THREE.Color(h);
interface Shown { v: Venue; group: THREE.Group; mat: THREE.Material; pane: THREE.ShaderMaterial; parts: Partial<Record<Part, THREE.Object3D[]>>; open: [number, number]; u: { uOpen: { value: THREE.Vector2 } } }

export class Venues {
  /** Who else may open a door: places of people on foot, set by the town. */ walkers: { x: number; z: number }[] = []; private shapes = new Map<string, THREE.BufferGeometry>(); private thin = new Sparse(); private shown = new Map<number, Shown>(); private tex: THREE.DataArrayTexture; private nor: THREE.DataArrayTexture; private from = new Map<string, number>(); private first: number[]; private firstI: number[]; private glyph: number[]; private glyphI: number[];
  constructor(private city: City, readonly kit: Kit, readonly list: readonly Venue[]) {
    if (!raw) { const c = pixels(city.game, 'ist-venue'), n = pixels(city.game, 'ist-venue-n'), a = new Uint8Array(c.w * c.h * 4), b = new Uint8Array(n.w * n.h * 4), put = (t: Uint8Array) => (_i: number, o: number, x: number, y: number, z: number): void => { t[o] = x; t[o + 1] = y; t[o + 2] = z; t[o + 3] = 255; }; strip(c, put(a), ROWS); strip(n, put(b), ROWS); raw = { a: a.subarray(0, (c.w / ROWS) ** 2 * 4 * N), b: b.subarray(0, (n.w / ROWS) ** 2 * 4 * N) }; for (const k of ['venue', 'venue-n']) city.game.textures.remove('ist-' + k); }
    this.tex = array(raw.a, 512, N, true, 4); this.nor = array(raw.b, 256, N, false, 1);
    const sums = (l: number[]): number[] => { const o = [0]; for (const v of l) o.push(o[o.length - 1] + v); return o; }; this.first = sums(kit.nv); this.firstI = sums(kit.ni); this.glyph = sums(kit.letters.nv); this.glyphI = sums(kit.letters.ni);
    let at = 0; for (const h of kit.houses) for (const p of PARTS) { this.from.set(h.name + p, at); for (const s of h.parts[p]) at += kit.nv[s[0]]; }
  }

  // ---------------------------------------------------------------- shapes

  private buffers(n: number, ni: number): { p: Float32Array; n: Int8Array; g: Float32Array; c: Uint8Array; k: Uint8Array; l: Uint8Array; i: Uint32Array | Uint16Array } { return { p: new Float32Array(n * 3), n: new Int8Array(n * 4), g: new Float32Array(n * 2), c: new Uint8Array(n * 4), k: new Uint8Array(n * 4), l: new Uint8Array(n * 4), i: n < 65536 ? new Uint16Array(ni) : new Uint32Array(ni) }; }
  private geometry(b: ReturnType<Venues['buffers']>, leaf: boolean): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.n, 4, true)); g.setAttribute('place', new THREE.BufferAttribute(b.g, 2)); g.setAttribute('tone', new THREE.BufferAttribute(b.c, 4, true)); g.setAttribute('kind', new THREE.BufferAttribute(b.k, 4)); if (leaf) g.setAttribute('leaf', new THREE.BufferAttribute(b.l, 4)); g.setIndex(new THREE.BufferAttribute(b.i, 1)); g.computeBoundingSphere(); return g;
  }
  private part(plan: Plan, part: Part): THREE.BufferGeometry | null {
    const L = plan.parts[part]; if (!L.length) return null; const key = plan.name + part, old = this.shapes.get(key); if (old) return old; const K = this.kit; let nv = 0, ni = 0; for (const s of L) { nv += K.nv[s[0]]; ni += K.ni[s[0]]; } const b = this.buffers(nv, ni); let o = 0, oi = 0, li = this.from.get(key)!;
    for (const [q, x, y, z, yaw, k, leaf] of L) {
      const c = Math.cos(yaw), s = Math.sin(yaw), f = this.first[q], n = K.nv[q], fi = this.firstI[q], m = K.ni[q];
      for (let i = 0; i < n; i++) {
        const a = (f + i) * 3, d = o + i, px = K.p[a] * 0.001 * k, pz = K.p[a + 2] * 0.001 * k, nx = K.n[a], nz = K.n[a + 2]; b.p[d * 3] = px * c + pz * s + x; b.p[d * 3 + 1] = K.p[a + 1] * 0.001 * k + y; b.p[d * 3 + 2] = pz * c - px * s + z; b.n[d * 4] = nx * c + nz * s; b.n[d * 4 + 1] = K.n[a + 1]; b.n[d * 4 + 2] = nz * c - nx * s;
        b.g[d * 2] = K.u[(f + i) * 2] / 256; b.g[d * 2 + 1] = K.u[(f + i) * 2 + 1] / 256; b.c[d * 4] = K.c[a]; b.c[d * 4 + 1] = K.c[a + 1]; b.c[d * 4 + 2] = K.c[a + 2]; b.c[d * 4 + 3] = K.e[a + 2]; b.k[d * 4] = K.e[a]; b.k[d * 4 + 1] = K.e[a + 1]; b.k[d * 4 + 2] = K.light[li * 2]; b.k[d * 4 + 3] = K.light[li * 2 + 1]; b.l[d * 4] = leaf; li++;
      }
      for (let i = 0; i < m; i++) b.i[oi + i] = K.i[fi + i] + o; o += n; oi += m;
    }
    const g = this.geometry(b, part === 'front'), kind = g.attributes.kind, door = g.attributes.leaf; this.shapes.set(key, g); this.thin.add(g, 1.7, (i) => kind.getY(i) * 8 + kind.getX(i) + (door ? door.getX(i) * 2048 : 0), grain.value); return g;
  }
  /** The name over the door in solid letters, and its first letter on the sign that hangs out. */
  private name(plan: Plan, mark: Mark, id: number): THREE.BufferGeometry {
    const key = 'name' + id, old = this.shapes.get(key); if (old) return old; const K = this.kit, [sx, sy, sh, sz, most] = plan.sign, [bx, by, bz, bh] = plan.blade, h = Math.min(sh, most / mark.wide), x0 = sx - (mark.wide * h) / 2, y0 = sy - h / 2, deep = 0.026, put: { g: number; f: (x: number, y: number, z: number) => [number, number, number]; r: (x: number, y: number, z: number) => [number, number, number] }[] = mark.at.map(([g, x]) => ({ g, f: (a: number, b: number, c: number): [number, number, number] => [x0 + (x + a) * h, y0 + b * h, sz + c * deep], r: (a: number, b: number, c: number): [number, number, number] => [a, b, c] }));
    const [mg, mw] = mark.mono, k = bh * 1.15; for (const s of [1, -1]) put.push({ g: mg, f: (a, b, c) => [bx + s * (0.012 + c * 0.012), by + (b - 0.5) * k, bz - s * (a - mw / 2) * k], r: (a, b, c) => [s * c, b, -s * a] });
    let nv = 0, ni = 0; for (const q of put) { nv += K.letters.nv[q.g]; ni += K.letters.ni[q.g]; } const b = this.buffers(nv, ni); let o = 0, oi = 0;
    for (const q of put) { const f = this.glyph[q.g], n = K.letters.nv[q.g], fi = this.glyphI[q.g], m = K.letters.ni[q.g]; for (let i = 0; i < n; i++) { const a = (f + i) * 3, d = o + i, p = q.f(K.lp[a] / 8000, K.lp[a + 1] / 8000, K.lp[a + 2] / 8000), v = q.r(K.ln[a], K.ln[a + 1], K.ln[a + 2]); b.p.set(p, d * 3); b.n.set(v, d * 4); b.g[d * 2] = p[0] * 2; b.g[d * 2 + 1] = p[1] * 2; b.c.set([255, 255, 255, 5], d * 4); b.k.set([MET, 14, 205, 90], d * 4); } for (let i = 0; i < m; i++) b.i[oi + i] = K.li[fi + i] + o; o += n; oi += m; }
    const g = this.geometry(b, false); this.shapes.set(key, g); return g;
  }
  /** The panes: corner, which leaf of the door, and the light behind them. */
  private glass(plan: Plan, part: Part): THREE.BufferGeometry | null {
    const L = plan.panes.filter((p) => p[0] === part); if (!L.length) return null; const key = plan.name + part + 'glass', old = this.shapes.get(key); if (old) return old; const p: number[] = [], n: number[] = [], l: number[] = [], ix: number[] = []; let seed = 0;
    for (const [, a, b, y0, y1, c, leaf, side] of L) { const o = p.length / 3, s = ++seed; for (const [u, y] of [[a, y0], [b, y0], [b, y1], [a, y1]]) { if (side) p.push(c, y, u); else p.push(u, y, c); n.push(side ? 1 : 0, 0, side ? 0 : 1); l.push(leaf, s); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('leaf', new THREE.Float32BufferAttribute(l, 2)); g.setIndex(ix); g.computeBoundingSphere(); this.shapes.set(key, g); return g;
  }

  // ---------------------------------------------------------------- what they are made of

  private material(v: Venue, mark: Mark, own: { uOpen: { value: THREE.Vector2 } }): THREE.Material {
    const [cloth, wood, metal, tint, walls] = mark.colours, d = v.plan.door, u = { tV: { value: this.tex }, tVn: { value: this.nor }, uPal: { value: [col('#ffffff'), col(cloth), col(metal), col(wood), col(tint), col(walls)] }, uClad: { value: mark.stone }, uDoor: { value: new THREE.Vector4(d[0], d[1], d[2], d[4]) }, uRoom: { value: new THREE.Vector3(v.plan.w / 2, 3.72, v.plan.d) }, uFace: { value: new THREE.Vector2(v.nx, v.nz) }, ...own };
    return tame(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }), {
      key: 'venue', uniforms: u,
      vertex: (s) => s.replace('#include <common>', `#include <common>
        attribute vec2 place; attribute vec4 tone, kind; attribute vec4 leaf; uniform vec3 uPal[6]; uniform float uClad; uniform vec4 uDoor; uniform vec2 uOpen; varying vec2 vG; flat varying float vL, vS; varying vec4 vT; varying vec3 vLp, vN; varying vec2 vK;
        ${SWING}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (leaf.x > .5) { vec2 cs = swing(leaf.x); objectNormal.xz = vec2(objectNormal.x * cs.x - objectNormal.z * cs.y, objectNormal.x * cs.y + objectNormal.z * cs.x); } vN = objectNormal; vG = place; vS = kind.x; vL = kind.y > 253.5 ? uClad : kind.y; vT = vec4(pow(tone.rgb, vec3(2.2)) * uPal[int(kind.x + .5)], tone.a); vK = kind.zw / 255.; vK *= vK; vK.y *= 4.;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (leaf.x > .5) transformed = swung(transformed, leaf.x); vLp = transformed;'),
      fragment: (s) => thin(s.replace('lampLight(vWp) *', '(1. - indoor) * dayIn * (.35 + .65 * max(vN.y, 0.)) * lampLight(vWp) *').replace('#include <common>', `#include <common>\nuniform highp sampler2DArray tV, tVn; uniform vec3 uRoom, uPal[6]; varying vec2 vG; flat varying float vL, vS; varying vec4 vT; varying vec3 vLp, vN; varying vec2 vK; uniform vec2 uFace; ${AROUND}`)
        .replace('#include <map_fragment>', /* glsl */ `
          vec3 qv = vec3(vG, vL), vt = texture(tV, qv).rgb; vec4 vn = texture(tVn, qv); float indoor = smoothstep(-.05, -.30, vLp.z), metal = abs(vS - ${MET}.) < .5 ? 1. : 0., glow = vT.a, silver = step(.0035, glow) * step(glow, .0045); diffuseColor.rgb = vt * vT.rgb;
          float dayIn = min(vK.x * mix(1.38, 1.0, indoor), 1.), wetHere = uWet * (1. - indoor) * step(.35, vK.x); diffuseColor.rgb *= 1. - .22 * wetHere * (1. - metal);
          vec3 lampC = mix(vec3(1., .83, .62), vec3(1., .74, .47), uNight), bulbs = lampC * vK.y * mix(.50, .33, uNight) * mix(.30 + .70 * uNight, 1., indoor) + lampC * uNight * (1. - indoor) * .16 * smoothstep(3.1, 3.5, vLp.y) * smoothstep(5.0, 4.0, vLp.y) * step(-.35, vLp.z);`)
        .replace('#include <color_fragment>', '')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = silver > .5 ? .05 : metal > .5 ? .30 : vn.b * mix(1., .55, wetHere);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max(metal, silver);')
        .replace('#include <normal_fragment_maps>', '{ vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), T = abs(n.y) > .97 ? vec3(1., 0., 0.) : normalize(vec3(n.z, 0., -n.x)), B = cross(n, T); vec2 k = (vn.xy * 2. - 1.) * (1. - silver); n = normalize(n + (T * k.x + B * k.y) * 1.1); normal = normalize((viewMatrix * vec4(uFace.y * n.x + uFace.x * n.z, n.y, uFace.y * n.z - uFace.x * n.x, 0.)).xyz); }')
        .replace('#include <lights_fragment_maps>', /* glsl */ `#include <lights_fragment_maps>
          iblIrradiance *= dayIn * mix(1., .92, indoor);
          { vec3 gn_ = normalize(vN), rv = inverseTransformDirection(reflect(-geometryViewDir, normalize(mix(geometryNormal, normalize((viewMatrix * vec4(uFace.y * gn_.x + uFace.x * gn_.z, gn_.y, uFace.y * gn_.z - uFace.x * gn_.x, 0.)).xyz) * (gl_FrontFacing ? 1. : -1.), .75))), viewMatrix), rl = vec3(rv.x * uFace.y - rv.z * uFace.x, rv.y, rv.x * uFace.x + rv.z * uFace.y); // indoors one sees the room mirrored, and the street where the look leaves through the front
            vec3 room = lampC * mix(.17, .27, uNight) * mix(vec3(.62, .52, .42), vec3(1.), smoothstep(-.5, .9, rl.y)) * uPal[5]; vec2 up = (vec2(uRoom.y) - vLp.y) / max(rl.y, .02) * rl.xz + vLp.xz; vec2 cell = abs(fract(up / 1.7) - .5); room += lampC * smoothstep(.10, .03, length(cell)) * smoothstep(.3, .6, rl.y) * 1.6 * smoothstep(.5, .2, material.roughness);
            float t = -vLp.z / max(rl.z, 1e-3); vec3 hit = vLp + rl * t; float out_ = step(.01, rl.z) * smoothstep(uRoom.x, uRoom.x - .7, abs(hit.x)) * smoothstep(3.3, 2.9, hit.y) * smoothstep(-.1, .3, hit.y); room = mix(room, skyAt(normalize(vec3(rv.x, abs(rv.y) + .05, rv.z))) * .62 * (1. - .4 * uNight), out_);
            radiance = mix(radiance * mix(1., dayIn, .75), room, indoor); }`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += bulbs * diffuseColor.rgb * 3.4 * RECIPROCAL_PI * 1.6;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (glow > .015 && glow < .025) totalEmissiveRadiance += vT.rgb * uNight * .85; else if (glow > .1) totalEmissiveRadiance += vT.rgb * glow * mix(1.5, 2.1, uNight);')),
    });
  }
  private pane(v: Venue, own: { uOpen: { value: THREE.Vector2 } }): THREE.ShaderMaterial {
    const d = v.plan.door; return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, uDoor: { value: new THREE.Vector4(d[0], d[1], d[2], d[4]) }, ...own },
      vertexShader: `attribute vec2 leaf; uniform vec4 uDoor; uniform vec2 uOpen; varying vec3 vWp, vNw, vLp; varying float vSeed; ${SWING}\nvoid main(){ vec3 p = position, n = normal; if (leaf.x > .5) { p = swung(p, leaf.x); vec2 cs = swing(leaf.x); n.xz = vec2(n.x * cs.x - n.z * cs.y, n.x * cs.y + n.z * cs.x); } vSeed = leaf.y; vLp = p; vNw = mat3(modelMatrix) * n; vec4 w = modelMatrix * vec4(p, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${COMMON_F}\n${AROUND}\nvarying vec3 vNw, vLp; varying float vSeed; uniform vec3 uTown; uniform float uSkyK;
        void main(){ vec3 v = normalize(vWp - cameraPosition), n = normalize(vNw); n = normalize(n + vec3((hash1(vSeed) - .5) * .012 + (blob(vLp.xy * 1.3 + vSeed) - .5) * .010, (hash1(vSeed + 4.) - .5) * .010, 0.)); float c = abs(dot(v, n)); vec3 r = reflect(v, n);
          float f = .045 + .955 * pow(1. - c, 5.); f = f * 1.75 / (1. + .75 * f); vec3 sky = skyAt(vec3(r.x, abs(r.y), r.z)) * uSkyK * .9, plainS = mix(uTown, sky, smoothstep(.10, .24 + .10 * blob(r.xz * 5.), r.y)); vec3 s = around(r, plainS, .02);
          vec3 o = s * f; float dirt = .010 * blob(vLp.xy * vec2(3., 9.)) * smoothstep(.9, .2, vLp.y); gl_FragColor = vec4(hazed(o / max(f, .001)) * f + dirt * uHor, f * .8 + .035);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  }

  // ---------------------------------------------------------------- which of them are drawn

  private show(v: Venue): Shown {
    const mark = this.kit.marks[v.mark], own = { uOpen: { value: new THREE.Vector2(0, 0) } }, mat = this.material(v, mark, own), pane = this.pane(v, own), group = new THREE.Group(); group.position.set(v.x, v.y, v.z); group.rotation.y = v.yaw; group.updateMatrixWorld(true); const s: Shown = { v, group, mat, pane, parts: {}, open: [0, 0], u: own }; this.city.world.scene.add(group); this.need(s, 'front'); this.need(s, 'core'); const n = new THREE.Mesh(this.name(v.plan, mark, v.mark), mat); this.put(s, 'front', n, true); return s;
  }
  private put(s: Shown, part: Part, m: THREE.Mesh, cast: boolean): void { m.castShadow = cast; m.receiveShadow = m.material === s.mat; m.matrixAutoUpdate = false; m.renderOrder = m.material === s.pane ? 3 : 0; s.group.add(m); m.updateMatrixWorld(true); (s.parts[part] ??= []).push(m); }
  private need(s: Shown, part: Part): void { if (s.parts[part]) return; s.parts[part] = []; const g = this.part(s.v.plan, part); if (g) this.put(s, part, new THREE.Mesh(g, s.mat), part === 'front' || part === 'terrace' || part === 'tfine'); const w = this.glass(s.v.plan, part); if (w) this.put(s, part, new THREE.Mesh(w, s.pane), false); }
  private hide(s: Shown): void { this.city.world.scene.remove(s.group); s.mat.dispose(); s.pane.dispose(); }
  /** Once a frame: c = the camera, p = the player. */
  update(dt: number, c: THREE.Vector3, p: THREE.Vector3): void {
    const k = Math.min(1, Math.max(0.32, this.city.reach.small / 240)); let build = 1; this.thin.tick(grain.value);
    for (const v of this.list) {
      const dx = v.x - c.x, dz = v.z - c.z, d = Math.hypot(dx, dz), on = d < 480 && this.city.close(v.house.cx, v.house.cz); let s = this.shown.get(v.id); if (!on) { if (s) { this.hide(s); this.shown.delete(v.id); } continue; } if (!s) this.shown.set(v.id, (s = this.show(v)));
      const [, lz] = toVenue(v, c.x, c.z), front = lz > -v.plan.d - 1;
      for (const q of ['mid', 'fine', 'terrace', 'tfine'] as const) { const out = q === 'terrace' || q === 'tfine', yes = d < FAR[q] * k && (out || front), had = s.parts[q]; if (yes && !had) { if (build <= 0 && dt > 0) continue; build--; this.need(s, q); } s.parts[q]?.forEach((m) => (m.visible = yes)); }
      // the door opens for whoever comes near
      const dr = v.plan.door; let want = 0; if (d < 60) for (const w of [p, ...this.walkers]) { const [x, z] = toVenue(v, w.x, w.z); if (Math.abs(x - (dr[0] + dr[1]) / 2) < 1.5 && Math.abs(z - dr[2]) < 2.0) want = 1; } for (const i of [0, 1]) s.open[i] += Math.max(-dt * 1.5, Math.min(dt * 2.2, want - s.open[i])); const e = (t: number): number => t * t * (3 - 2 * t) * 1.52; s.u.uOpen.value.set(e(s.open[0]), e(s.open[1]));
    }
  }
  /** What the paint of the cars need not mirror. */
  *small(): Generator<THREE.Object3D> { for (const s of this.shown.values()) for (const q of ['mid', 'fine', 'tfine'] as const) for (const m of s.parts[q] ?? []) yield m; }
  free(): void { this.shown.clear(); for (const g of this.shapes.values()) g.dispose(); this.shapes.clear(); this.tex.dispose(); this.nor.dispose(); }
}
/** A leaf of the door turns inwards round its own edge. */
const SWING = /* glsl */ `
vec2 swing(float l){ float a = l < 1.5 ? uOpen.x : -uOpen.y; return vec2(cos(a), -sin(a)); }
vec3 swung(vec3 p, float l){ vec2 cs = swing(l); float h = l < 1.5 ? uDoor.x : uDoor.y; vec2 q = vec2(p.x - h, p.z - uDoor.z); return vec3(h + q.x * cs.x - q.y * cs.y, p.y, uDoor.z + q.x * cs.y + q.y * cs.x); }`;
