// Istanbul Drive: what the city is made of: the sheets as texture arrays, the light every surface shares (sun in two
// shadow maps, a map of the street lamps' light, haze that belongs to the sky) and the materials of ground and houses.
import Phaser from 'phaser';
import { THREE, loadModel } from '@core/three';
import { asset } from '@core';
import type { Light } from './look';
import { F } from './sheets';

const DIR = 'ayvago/istanbul-drive/';
const SHEETS = ['facade', 'facade-n', 'facade-m', 'rooms', 'ground', 'ground-n', 'signs', 'trees'] as const;
export function loadStuff(load: Phaser.Loader.LoaderPlugin): void { for (const k of SHEETS) load.image('ist-' + k, asset(DIR + k + '.webp')); load.binary('ist-map', asset(DIR + 'map.bin')); loadModel(load, 'ist-fleet', asset(DIR + 'fleet.glb')); loadModel(load, 'ist-people', asset(DIR + 'people.glb')); loadModel(load, 'ist-treekit', asset(DIR + 'trees.glb')); loadModel(load, 'ist-propkit', asset(DIR + 'props.glb')); }

// ------------------------------------------------------------------ uniforms every surface reads

export const U = {
  uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uHaze: { value: 0.0003 }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) },
  /** The dipped beams of the player's car: where the lamps are and how strong, which way they point. */ uBeam: { value: new THREE.Vector4() }, uBeamD: { value: new THREE.Vector3(0, 0, 1) },
  uLamps: { value: null as THREE.Texture | null }, uLampAt: { value: new THREE.Vector4(0, 0, 1, 0) }, uLampY: { value: 0 }, // x0, z0, 1 / size, strength; the street's height
};
export function setLight(l: Light): void { U.uNight.value = l.night; U.uWet.value = l.wet; U.uHaze.value = l.haze; U.uZen.value.setRGB(...l.zenith); U.uHor.value.setRGB(...l.horizon); U.uGlow.value.setRGB(...l.glow); U.uSun.value.set(...l.dir); U.uLampAt.value.w = l.night; }

export const SKY_GLSL = /* glsl */ `
uniform vec3 uZen, uHor, uGlow, uSun;
vec3 skyAt(vec3 d){ float h = max(d.y, 0.), s = max(dot(d, uSun), 0.); vec3 c = mix(uHor, uZen, 1. - exp(-h * 3.4)); float w = exp(-h * 2.6);
  return mix(c, uGlow, clamp((pow(s, 5.) * .42 + pow(s, 48.) * .4) * w + pow(s, 420.) * .5, 0., 1.)); }`;
export const COMMON_F = /* glsl */ `
varying vec3 vWp; uniform float uTime, uNight, uWet, uHaze; uniform sampler2D uLamps; uniform vec4 uLampAt; uniform float uLampY; uniform vec4 uBeam; uniform vec3 uBeamD;${SKY_GLSL}
float hash1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
float hash2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float blob(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x), mix(hash2(i + vec2(0., 1.)), hash2(i + vec2(1.)), f.x), f.y); }
vec3 lampLight(vec3 p){ vec2 u = (p.xz - uLampAt.xy) * uLampAt.z; if (uLampAt.w < .02 || min(u.x, u.y) < 0. || max(u.x, u.y) > 1.) return vec3(0.); return texture2D(uLamps, u).rgb * uLampAt.w * 1.15; }
vec3 beamLight(vec3 p, vec3 n){ if (uBeam.w < .01) return vec3(0.); vec3 v = p - uBeam.xyz; float d = length(v); v /= max(d, .01); float f = dot(v, uBeamD); if (f < .2 || d > 95.) return vec3(0.); vec3 sd = normalize(vec3(uBeamD.z, 0., -uBeamD.x)); float a = dot(v, sd) / f, h = (v.y - uBeamD.y * f) / f; a += .03;
  float cut = .012 + .05 * smoothstep(.0, -.30, a), k = exp(-a * a * 5.5) * (.35 + .65 * exp(-a * a * 40.)) * smoothstep(cut + .035, cut - .01, h) * smoothstep(-.75, -.05, h); return vec3(1., .95, .86) * k * max(dot(n, -v), 0.) * uBeam.w * 26. / (1. + d * d * .010) * smoothstep(.6, 3.5, d); }
vec3 hazed(vec3 c){ vec3 v = vWp - cameraPosition; float d = length(v); v /= max(d, 1e-3); float low = exp(-max(vWp.y, 0.) * .006); return mix(c, skyAt(normalize(vec3(v.x, max(v.y, 0.) * .5 + .012, v.z))), 1. - exp(-pow(d * uHaze, 1.18) * low * 1.15)); }`;

const C = THREE.ShaderChunk as Record<string, string>;
// one sun, two shadow maps: a sharp one round the car that everything casts into, a wide one of the houses and trees
if (!C.lights_fragment_begin.includes('NEAR_FAR')) {
  const cut = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/, sh = (i: number): string => `getShadow( directionalShadowMap[ ${i} ], directionalLightShadows[ ${i} ].shadowMapSize, directionalLightShadows[ ${i} ].shadowIntensity, directionalLightShadows[ ${i} ].shadowBias, directionalLightShadows[ ${i} ].shadowRadius, vDirectionalShadowCoord[ ${i} ] )`;
  const src = C.lights_fragment_begin, m = src.match(cut); if (!m) throw new Error('shadow shader changed');
  const at = src.indexOf(m[0]), re = src.indexOf('RE_Direct( directLight', at), end = src.indexOf(';', re) + 1;
  C.lights_fragment_begin = src.slice(0, at) + `
		#if ( UNROLLED_LOOP_INDEX == 0 ) && ( NUM_DIR_LIGHT_SHADOWS > 1 ) // NEAR_FAR
			if ( directLight.visible && receiveShadow ) { vec3 nc = vDirectionalShadowCoord[ 0 ].xyz; float nk = smoothstep( .40, .49, max( abs( nc.x - .5 ), abs( nc.y - .5 ) ) ), ns = 1., fs = 1.; if ( nk < 1. ) ns = ${sh(0)}; if ( nk > 0. ) fs = ${sh(1)}; directLight.color *= mix( ns, fs, nk ); }
		#elif ( NUM_DIR_LIGHT_SHADOWS < 2 )
			${m[0]}
		#endif` + src.slice(at + m[0].length, re) + `
		#if ( UNROLLED_LOOP_INDEX == 0 ) || ( NUM_DIR_LIGHT_SHADOWS < 2 )
			${src.slice(re, end)}
		#endif` + src.slice(end);
}

/** What a car's skin mirrors besides the sky: the houses of a street that slide past, their lit windows, the road below. */
const STREET = /* glsl */ `
vec3 street(vec3 r, vec3 sky, float rough){
  float f = max(length(r.xz), .02), up = r.y / f; vec2 o = vWp.xz + r.xz / f * 14.; float y = vWp.y - uLampY + .5 + up * 14., e = .5 + rough * 14.; vec2 c = floor(o / 9.); float tall = 5. + 12. * hash2(c), L = dot(uHor, vec3(.3, .5, .2));
  vec3 day = vec3(L) * vec3(1.06, 1., .90) * (.34 + .30 * hash2(c + 5.) + .55 * step(.5, hash2(c + 9.)) * smoothstep(0., .25, uSun.y) * (1. - uWet)); float win = smoothstep(.35, .5, fract((o.x + o.y) * .42)) * smoothstep(.35, .5, fract(y * .34)) * (1. - smoothstep(.05, .3, rough)); day *= 1. - .45 * win; day += vec3(.55, .34, .15) * uNight * (win * step(.55, hash2(floor(vec2((o.x + o.y) * .42, y * .34)) + c)) + smoothstep(3.6, 2.6, y) * .5);
  vec3 col = mix(sky, day, (1. - smoothstep(tall - e, tall + e, y)) * .92); vec3 road = vec3(L) * (.36 - .12 * uWet); return mix(road * smoothstep(-.02, .5, -1. / min(up, -.05) * .06 + .10), col, smoothstep(-.07 - rough * .4, .02 + rough * .4, up)); }
`, IBL = (when: string): string => { const c = (THREE.ShaderChunk as Record<string, string>).envmap_physical_pars_fragment, o = c.replace(/(vec3 getIBLRadiance[\s\S]*?return )envMapColor\.rgb/, (_m, a: string) => a.replace(/return $/, '') + `vec3 seen = envMapColor.rgb; if (${when}) seen = street( reflectVec, seen, roughness ); return seen`); if (o === c) throw new Error('reflection shader changed'); return STREET + o; };
/** `when`: a condition in the shader for mirroring the street and not only the sky. */
export const mirrors = (s: string, when = 'true'): string => s.replace('#include <envmap_physical_pars_fragment>', () => IBL(when));

type Patch = { vertex?: (s: string) => string; fragment?: (s: string) => string; uniforms?: Record<string, { value: unknown }>; key: string; /** 0: the lamps' light does not reach it. */ lamps?: number };
/** Gives a three.js material the city's light and haze, and whatever else it needs. */
export function tame<M extends THREE.Material>(m: M, p: Patch): M {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, p.uniforms ?? {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 w_ = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nw_ = instanceMatrix * w_;\n#endif\nvWp = (modelMatrix * w_).xyz; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON_F}`).replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = hazed(gl_FragColor.rgb);\n#include <tonemapping_fragment>');
    if (p.lamps !== 0) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += lampLight(vWp) * diffuseColor.rgb * exp(-max(vWp.y - uLampY, 0.) * .16) * ${(p.lamps ?? 1).toFixed(2)} + beamLight(vWp, normalize((vec4(normal, 0.) * viewMatrix).xyz)) * diffuseColor.rgb;\n#ifdef STANDARD\nreflectedLight.indirectDiffuse *= 1. - .8 * metalnessFactor;\n#endif`);
    if (p.vertex) s.vertexShader = p.vertex(s.vertexShader); if (p.fragment) s.fragmentShader = p.fragment(s.fragmentShader);
  };
  m.customProgramCacheKey = () => 'ist-' + p.key; return m;
}

// ------------------------------------------------------------------ sheets

const pixels = (game: Phaser.Game, key: string): { d: Uint8ClampedArray; w: number; h: number } => { const im = game.textures.get(key).getSourceImage() as HTMLImageElement, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0); return { d: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }; };
function array(data: Uint8Array, w: number, n: number, srgb: boolean, aniso: number, wrap = true): THREE.DataArrayTexture {
  const t = new THREE.DataArrayTexture(data as Uint8Array<ArrayBuffer>, w, w, n); t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
/** Tiles come from the top of the strip; rows are turned so that v runs up. */
function strip(p: { d: Uint8ClampedArray; w: number; h: number }, put: (i: number, o: number, r: number, g: number, b: number) => void): number { const w = p.w, n = Math.round(p.h / w); for (let l = 0; l < n; l++) for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const s = ((l * w + y) * w + x) * 4, o = ((l * w + (w - 1 - y)) * w + x) * 4; put(l, o, p.d[s], p.d[s + 1], p.d[s + 2]); } return n; }
export interface Sheets { facade: THREE.DataArrayTexture; relief: THREE.DataArrayTexture; rooms: THREE.DataArrayTexture; ground: THREE.DataArrayTexture; groundN: THREE.DataArrayTexture; signs: THREE.Texture }
let raw: { a: Uint8Array; b: Uint8Array; r: Uint8Array; g: Uint8Array; n: Uint8Array; nf: number; nr: number; ng: number } | null = null;
/** Unpacks the pictures once a visit; each world gets textures of its own from it (a world frees what it used). */
export function sheets(game: Phaser.Game, aniso: number): Sheets {
  if (!raw) {
    const f = pixels(game, 'ist-facade'), fn = pixels(game, 'ist-facade-n'), fm = pixels(game, 'ist-facade-m'), rm = pixels(game, 'ist-rooms'), g = pixels(game, 'ist-ground'), gn = pixels(game, 'ist-ground-n'); const a = new Uint8Array(f.w * f.h * 4), b = new Uint8Array(a.length), r = new Uint8Array(rm.w * rm.h * 4), G = new Uint8Array(g.w * g.h * 4), N = new Uint8Array(G.length);
    const nf = strip(f, (_, o, x, y, z) => { a[o] = x; a[o + 1] = y; a[o + 2] = z; }); strip(fn, (_, o, x, y, z) => { b[o] = x; b[o + 1] = y; b[o + 2] = z; }); strip(fm, (i, o, t, gl, al) => { a[o + 3] = i >= F.railBars ? al : t; b[o + 3] = gl; });
    const nr = strip(rm, (_, o, x, y, z) => { r[o] = x; r[o + 1] = y; r[o + 2] = z; r[o + 3] = 255; }), ng = strip(g, (_, o, x, y, z) => { G[o] = x; G[o + 1] = y; G[o + 2] = z; G[o + 3] = 255; }); strip(gn, (_, o, x, y, z) => { N[o] = x; N[o + 1] = y; N[o + 2] = z; N[o + 3] = 255; }); raw = { a, b, r, g: G, n: N, nf, nr, ng };
  }
  const signs = new THREE.Texture(game.textures.get('ist-signs').getSourceImage() as HTMLImageElement); signs.colorSpace = THREE.SRGBColorSpace; signs.anisotropy = aniso; signs.needsUpdate = true;
  return { facade: array(raw.a, 256, raw.nf, true, aniso), relief: array(raw.b, 256, raw.nf, false, 1), rooms: array(raw.r, 256, raw.nr, true, 1), ground: array(raw.g, 512, raw.ng, true, aniso), groundN: array(raw.n, 512, raw.ng, false, Math.min(4, aniso)), signs };
}

// ------------------------------------------------------------------ materials

const FRAME = /* glsl */ `vec3 frameT(vec3 n){ return n.y > .97 ? vec3(1., 0., 0.) : normalize(vec3(n.z, 0., -n.x)); }`;
export interface Stuff { ground: THREE.Material; paint: THREE.Material; walls: THREE.Material; rails: THREE.Material; signs: THREE.Material; free(): void }
export function stuff(t: Sheets): Stuff {
  const gu = { tG: { value: t.ground }, tGn: { value: t.groundN } }, wu = { tF: { value: t.facade }, tFn: { value: t.relief }, tR: { value: t.rooms } };
  const ground = (paint: boolean): THREE.Material => tame(new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true, ...(paint ? { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 } : {}) }), {
    key: 'ground' + (paint ? 'P' : ''), uniforms: gu,
    vertex: (s) => s.replace('#include <common>', '#include <common>\nattribute vec3 place; varying vec2 vG; flat varying float vL; varying vec3 vN;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvG = place.xy; vL = place.z; vN = objectNormal;'),
    fragment: (s) => mirrors(s, 'uWet > .02').replace('#include <common>', `#include <common>\nuniform highp sampler2DArray tG, tGn; varying vec2 vG; flat varying float vL; varying vec3 vN; ${FRAME}`)
      .replace('#include <map_fragment>', /* glsl */ `
        vec3 qg = vec3(vG, vL); vec3 gc = texture(tG, qg).rgb; vec4 gn = texture(tGn, qg); bool road = vL < .5, flatRoof = vL > 10.5 && vL < 11.5;
        if (road) { float pt = step(.80, hash2(floor(vWp.xz * .13))) * step(.5, blob(vWp.xz * .19 + 31.)); gc = mix(vec3(.118, .118, .122), gc, .26) * mix(1., .80, pt); }
        float big = blob(vWp.xz * .11) * .6 + blob(vWp.xz * .031 + 7.) * .4; gc *= .80 + .40 * big; if (vL > 1.5 && vL < 2.5) gc = mix(gc, gc * vec3(1.15, 1.02, .72), smoothstep(.45, .8, blob(vWp.xz * .05 + 3.)));
        // rain: everything darker and smoother, water standing where the ground dips
        float pool = road || vL > 8.5 && vL < 9.5 ? smoothstep(.56, .70, blob(vWp.xz * .22) * .6 + blob(vWp.xz * .9) * .22 + big * .2) : 0.; float wet = uWet * step(.6, vN.y); gc *= mix(1., mix(.52, .36, pool), wet);
        diffuseColor.rgb *= gc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(gn.b, mix(gn.b * .26, .03, pool), wet);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        { vec3 n = normalize(vN), T = frameT(n), B = cross(n, T); vec2 k = (gn.xy * 2. - 1.) * (road ? .42 : 1.) * (1. - wet * mix(.45, 1., pool)); if (wet > .01) { float r = uTime * 9.; k += wet * pool * .05 * (vec2(blob(vWp.xz * 9. + r), blob(vWp.zx * 9. - r)) - .5) * 2.; } n = normalize(n + T * k.x * 1.3 + B * k.y * 1.3); normal = normalize((viewMatrix * vec4(n, 0.)).xyz); }`),
  });
  // a wall: uv counts bays and floors, 'set' names the four tiles its columns repeat, 'more' the number of bays, a seed, the kind of room behind, the light at night
  const wall = (rail: boolean): THREE.Material => tame(new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true, ...(rail ? { alphaTest: 0.3, side: THREE.DoubleSide } : {}) }), {
    key: 'wall' + (rail ? 'R' : ''), uniforms: wu,
    vertex: (s) => s.replace('#include <common>', '#include <common>\nattribute vec2 place; attribute vec4 pick, more; varying vec2 vG; flat varying vec4 vSet, vMore; varying vec3 vN;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvG = place; vSet = pick; vMore = more; vN = objectNormal;'),
    fragment: (s) => s.replace('#include <common>', `#include <common>\nuniform highp sampler2DArray tF, tFn, tR; varying vec2 vG; flat varying vec4 vSet, vMore; varying vec3 vN; ${FRAME}`)
      .replace('#include <map_fragment>', /* glsl */ `
        vec2 cell = floor(vG); float col = min(cell.x, vMore.x - 1. - cell.x), id = mod(col, 4.); float lay = id < .5 ? vSet.x : id < 1.5 ? vSet.y : id < 2.5 ? vSet.z : vSet.w; vec2 gx = dFdx(vG), gy = dFdy(vG); vec3 qf = vec3(vG, lay);
        vec4 fc = textureGrad(tF, qf, gx, gy), fn = textureGrad(tFn, qf, gx, gy); float glass = fn.a, chance = hash2(cell + vMore.y * 7.31 + floor(vWp.xz * .02));
        ${rail ? 'if (fc.a < .3) discard; float tint_ = glass > .2 ? 0. : 1.;' : 'float tint_ = fc.a;'}
        vec3 paintC = vColor.rgb; diffuseColor.rgb = fc.rgb * mix(vec3(1.), paintC, tint_) * (.90 + .16 * blob(vWp.xz * .3 + vWp.y * .4)) * (1. - .16 * uWet); vec3 inside = vec3(0.);
        ${rail ? '' : /* glsl */ `if (glass > .02) {
          // the room is a picture some way behind the pane: it shifts as you pass
          vec3 n0 = normalize(vN), T0 = frameT(n0), v0 = normalize(vWp - cameraPosition); float into = max(-dot(v0, n0), .16), shop = step(.5, vMore.z), deep = mix(.5, 1.9, shop); vec2 off = vec2(dot(v0, T0) / 3.2, v0.y / 3.) / into * deep; vec2 ru = vG + off;
          float room = shop > .5 ? vMore.z - 1. : 7. + floor(fract(chance * 7.7) * 4.99); vec2 rf = vec2(fract(ru.x * .5 + chance * step(shop, .5)), clamp(shop > .5 ? ru.y : fract(vG.y) + off.y, .02, .98)); vec3 rc = textureGrad(tR, vec3(rf, room), gx * .5, gy).rgb; if (shop > .5) rc = rc / (.55 + dot(rc, vec3(.4)));
          float lit = shop > .5 ? 1. : step(1. - vMore.w / 255., fract(chance * 13.1)); vec3 warm = mix(vec3(1., .80, .56), vec3(.90, .95, 1.), step(.72, fract(chance * 5.3))); float day = 1. - uNight;
          inside = rc * glass * (shop > .5 ? day * .22 + mix(.14, .62, uNight) * mix(warm, vec3(1.), .5) : day * .085 + uNight * lit * .62 * warm + .003); }`}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(fn.b, .045, glass) * mix(1., .75, uWet * (1. - glass));').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.;')
      .replace('#include <normal_fragment_maps>', '{ vec3 n = normalize(vN), T = frameT(n), B = cross(n, T); vec2 k = fn.xy * 2. - 1.; if (glass > .5) k += (vec2(hash1(chance), hash1(chance + 3.)) - .5) * .022; n = normalize(n + (T * k.x + B * k.y) * 1.1); normal = normalize((viewMatrix * vec4(n, 0.)).xyz); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += inside;'),
  });
  const signs = tame(new THREE.MeshStandardMaterial({ map: t.signs, roughness: 0.45, vertexColors: true }), { key: 'signs', fragment: (s) => s.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uNight * .85;') });
  const all = [ground(false), ground(true), wall(false), wall(true), signs];
  return { ground: all[0], paint: all[1], walls: all[2], rails: all[3], signs: all[4], free: () => { all.forEach((m) => m.dispose()); Object.values(t).forEach((x: THREE.Texture) => x.dispose()); } };
}
