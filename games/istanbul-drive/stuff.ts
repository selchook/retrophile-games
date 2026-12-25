// Istanbul Drive: what the city is made of: the sheets as texture arrays, the light every surface shares (sun in two
// shadow maps, a map of the street lamps' light, haze that belongs to the sky) and the materials of ground and houses.
import Phaser from 'phaser';
import { THREE, loadModel } from '@core/three';
import { asset } from '@core';
import type { Light } from './look';
import { F, GROUND_ROW, ROW } from './sheets';

const DIR = 'ayvago/istanbul-drive/';
const SHEETS = ['facade', 'facade-n', 'facade-m', 'rooms', 'ground', 'ground-n', 'signs', 'trees', 'decals', 'people', 'people-n', 'venue', 'venue-n'] as const;
export function loadStuff(load: Phaser.Loader.LoaderPlugin): void { for (const k of SHEETS) load.image('ist-' + k, asset(DIR + k + '.webp')); load.binary('ist-map', asset(DIR + 'map.bin')); load.binary('ist-venues', asset(DIR + 'venues.bin')); loadModel(load, 'ist-fleet', asset(DIR + 'fleet.glb')); loadModel(load, 'ist-peoplekit', asset(DIR + 'people.glb')); loadModel(load, 'ist-treekit', asset(DIR + 'trees.glb')); loadModel(load, 'ist-propkit', asset(DIR + 'props.glb')); }

// ------------------------------------------------------------------ uniforms every surface reads

export const U = {
  uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uHaze: { value: 0.0003 }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) },
  /** The dipped beams of the player's car: where the lamps are and how strong, which way they point. */ uBeam: { value: new THREE.Vector4() }, uBeamD: { value: new THREE.Vector3(0, 0, 1) },
  /** The street round the player's car and whether it can be used, with what undoes the exposure. */ uAround: { value: null as THREE.CubeTexture | null }, uSee: { value: new THREE.Vector2(0, 1) },
  /** 1 where the walls' relief is looked into, not only shaded. */ uDeep: { value: 1 },
  /** The plain picture's light from all round (setLight): its mean, how it changes with the direction, the sky's strength, what stands and lies under the sky. */ uAll: { value: new THREE.Vector3() }, uAllX: { value: new THREE.Vector3() }, uAllY: { value: new THREE.Vector3() }, uAllZ: { value: new THREE.Vector3() }, uSkyK: { value: 1 }, uTown: { value: new THREE.Vector3() }, uFloor: { value: new THREE.Vector3() },
  uLamps: { value: null as THREE.Texture | null }, uLampAt: { value: new THREE.Vector4(0, 0, 1, 0) }, uLampY: { value: 0 }, // x0, z0, 1 / size, strength; the street's height
};
export function setLight(l: Light): void { U.uNight.value = l.night; U.uWet.value = l.wet; U.uHaze.value = l.haze; U.uZen.value.setRGB(...l.zenith); U.uHor.value.setRGB(...l.horizon); U.uGlow.value.setRGB(...l.glow); U.uSun.value.set(...l.dir); U.uLampAt.value.w = l.night; allRound(l); }

/** Slow machines get a plain picture: the light from all round is a sum of four colours and not a picture looked up, fewer
 *  layers of detail. Set before a material is first drawn; City.care() changes it later. */
export const plain = { on: false };
const DIRS = Array.from({ length: 96 }, (_, i) => { const y = 1 - (2 * i + 1) / 96, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
/** What City.mirror() paints round the shiny things, summed up for the plain picture. */
function allRound(l: Light): void {
  const step = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, D = l.dir, k3 = l.power * Math.max(0.05, D[1]) * 0.26, W = [1.05, 1, 0.94], N1 = [0.05, 0.034, 0.018], N2 = [0.02, 0.014, 0.008], m = [0, 0, 0], X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0], T = [0, 1, 2].map((c) => l.ground[c] * (l.horizon[c] * 1.25 + l.sun[c] * k3 + 0.02) * 1.6 + N1[c] * l.night), F = [0, 1, 2].map((c) => l.ground[c] * (l.horizon[c] * 0.7 + l.sun[c] * k3 * 1.2) + N2[c] * l.night);
  for (const [x, y, z] of DIRS) {
    const h = Math.max(y, 0), s = Math.max(x * D[0] + h * D[1] + z * D[2], 0), up = 1 - Math.exp(-h * 3.4), g = Math.min(1, (s ** 5 * 0.42 + s ** 48 * 0.4) * Math.exp(-h * 2.6) + s ** 420 * 0.5), sky = [0, 1, 2].map((c) => { const v = l.horizon[c] + (l.zenith[c] - l.horizon[c]) * up; return (v + (l.glow[c] - v) * g) * l.ambient; }), grey = sky[0] * 0.3 + sky[1] * 0.5 + sky[2] * 0.2, a = step(0.13, 0.21, y), b = step(-0.03, 0.02, y);
    for (let c = 0; c < 3; c++) { const o = (sky[c] + (grey * W[c] - sky[c]) * 0.74) * 1.28, v = F[c] + (T[c] + (o - T[c]) * a - F[c]) * b; m[c] += v; X[c] += v * x; Y[c] += v * y; Z[c] += v * z; }
  }
  const n = DIRS.length, q = 2 / n; U.uAll.value.set(m[0] / n, m[1] / n, m[2] / n); U.uAllX.value.set(X[0] * q, X[1] * q, X[2] * q); U.uAllY.value.set(Y[0] * q, Y[1] * q, Y[2] * q); U.uAllZ.value.set(Z[0] * q, Z[1] * q, Z[2] * q); U.uSkyK.value = l.ambient * 1.28; U.uTown.value.set(T[0], T[1], T[2]); U.uFloor.value.set(F[0], F[1], F[2]);
}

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

/** What shiny things mirror: the street as it was drawn into the cube round the player's car (mirror.ts), its tone curve undone; without the cube the plain sky over a street. */
export const AROUND = /* glsl */ `
uniform samplerCube uAround; uniform vec2 uSee;
vec3 around(vec3 r, vec3 sky, float rough){ if (uSee.x < .01) return sky; vec3 y = min(pow(textureLod(uAround, r, clamp(rough * 9., 0., 5.5)).rgb, vec3(2.2)), vec3(.965)), a = 1. - .983729 * y, b = .0245786 - .432951 * y; vec3 v = (sqrt(b * b + 4. * a * (.000090537 + .238081 * y)) - b) / (2. * a) * uSee.y; return mix(v, sky, smoothstep(.45, .8, rough)); }
`, IBL = (when: string): string => { const c = (THREE.ShaderChunk as Record<string, string>).envmap_physical_pars_fragment, o = c.replace(/(vec3 getIBLRadiance[\s\S]*?return )envMapColor\.rgb/, (_m, a: string) => a.replace(/return $/, '') + `vec3 seen = envMapColor.rgb; if (${when}) seen = around( reflectVec, seen, roughness ); return seen`); if (o === c) throw new Error('reflection shader changed'); return AROUND + o; };
/** The plain picture's way: no picture of the sky is looked up, and haze is left out where it cannot be seen yet. */
const PLAIN_F = /* glsl */ `
uniform vec3 uAll, uAllX, uAllY, uAllZ, uTown, uFloor; uniform float uSkyK;
vec3 allRound(vec3 d){ return max(uAll + uAllX * d.x + uAllY * d.y + uAllZ * d.z, uFloor); }
vec3 shine(vec3 v, vec3 n, float rough){ vec3 r = inverseTransformDirection(reflect(-v, n), viewMatrix), a = allRound(r); if (rough > .55) return a; vec3 s = skyAt(vec3(r.x, max(r.y, 0.), r.z)) * uSkyK; s = mix(s, dot(s, vec3(.3, .5, .2)) * vec3(1.05, 1., .94), .74); return mix(mix(uFloor, mix(uTown, s, smoothstep(.13, .21, r.y)), smoothstep(-.03, .02, r.y)), a, rough * 1.6); }`, PLAIN_L = /* glsl */ `
iblIrradiance += PI * allRound(inverseTransformDirection(geometryNormal, viewMatrix));
#ifdef RE_IndirectSpecular
radiance += shine(geometryViewDir, geometryNormal, material.roughness);
#ifdef USE_CLEARCOAT
clearcoatRadiance += shine(geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness);
#endif
#endif`;
/** Swaps the costly lines of a shader for cheap ones when the picture is plain; every line must be there. */
export const thin = (s: string, ...swaps: [string, string][]): string => { if (plain.on) for (const [a, b] of swaps) { if (!s.includes(a)) throw new Error('nothing to thin: ' + a.slice(0, 40)); s = s.replace(a, () => b); } return s; };
/** `when`: a condition in the shader for mirroring what stands around and not only the sky. */
export const mirrors = (s: string, when = 'true'): string => s.replace('#include <envmap_physical_pars_fragment>', () => IBL(when));

type Patch = { vertex?: (s: string) => string; fragment?: (s: string) => string; uniforms?: Record<string, { value: unknown }>; key: string; /** 0: the lamps' light does not reach it. */ lamps?: number };
/** Gives a three.js material the city's light and haze, and whatever else it needs. */
export function tame<M extends THREE.Material>(m: M, p: Patch): M {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, p.uniforms ?? {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 w_ = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nw_ = instanceMatrix * w_;\n#endif\nvWp = (modelMatrix * w_).xyz; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON_F}`).replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = hazed(gl_FragColor.rgb);\n#include <tonemapping_fragment>');
    if (p.lamps !== 0) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += lampLight(vWp) * diffuseColor.rgb * exp(-max(vWp.y - uLampY, 0.) * .16) * ${(p.lamps ?? 1).toFixed(2)} + beamLight(vWp, normalize((vec4(normal, 0.) * viewMatrix).xyz)) * diffuseColor.rgb;\n#ifdef STANDARD\nreflectedLight.indirectDiffuse *= 1. - .8 * metalnessFactor;\n#endif`);
    if (plain.on) s.fragmentShader = s.fragmentShader.replace('vec3 hazed(vec3 c){ vec3 v = vWp - cameraPosition; float d = length(v);', '$& if (d * uHaze < .012) return c;').replace('#include <lights_physical_pars_fragment>', `$&\n${PLAIN_F}`).replace('#include <lights_fragment_maps>', PLAIN_L);
    if (p.vertex) s.vertexShader = p.vertex(s.vertexShader); if (p.fragment) s.fragmentShader = p.fragment(s.fragmentShader);
  };
  m.customProgramCacheKey = () => 'ist-' + p.key + (plain.on ? '-plain' : ''); return m;
}

// ------------------------------------------------------------------ sheets

export const pixels = (game: Phaser.Game, key: string): { d: Uint8ClampedArray; w: number; h: number } => { const im = game.textures.get(key).getSourceImage() as HTMLImageElement, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0); return { d: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }; };
export function array(data: Uint8Array, w: number, n: number, srgb: boolean, aniso: number, wrap = true): THREE.DataArrayTexture {
  const t = new THREE.DataArrayTexture(data as Uint8Array<ArrayBuffer>, w, w, n); t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
/** Square tiles in rows of `row` from the top; their lines are turned so that v runs up. */
export function strip(p: { d: Uint8ClampedArray; w: number; h: number }, put: (i: number, o: number, r: number, g: number, b: number, a: number) => void, row = 1): number { const w = p.w / row, n = Math.round(p.h / w) * row; for (let l = 0; l < n; l++) for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const s = ((Math.floor(l / row) * w + y) * p.w + (l % row) * w + x) * 4, o = ((l * w + (w - 1 - y)) * w + x) * 4; put(l, o, p.d[s], p.d[s + 1], p.d[s + 2], p.d[s + 3]); } return n; }
export interface Sheets { facade: THREE.DataArrayTexture; relief: THREE.DataArrayTexture; deep: THREE.DataArrayTexture; rooms: THREE.DataArrayTexture; ground: THREE.DataArrayTexture; groundN: THREE.DataArrayTexture; decals: THREE.DataArrayTexture; signs: THREE.Texture }
let raw: { a: Uint8Array; b: Uint8Array; h: Uint8Array; r: Uint8Array; g: Uint8Array; n: Uint8Array; d: Uint8Array; nf: number; nr: number; ng: number } | null = null;
/** Unpacks the pictures once a visit; each world gets textures of its own from it (a world frees what it used). */
export function sheets(game: Phaser.Game, aniso: number): Sheets {
  if (!raw) {
    const f = pixels(game, 'ist-facade'), fn = pixels(game, 'ist-facade-n'), fm = pixels(game, 'ist-facade-m'), rm = pixels(game, 'ist-rooms'), g = pixels(game, 'ist-ground'), gn = pixels(game, 'ist-ground-n'); const a = new Uint8Array(f.w * f.h * 4), b = new Uint8Array(a.length), H = new Uint8Array(a.length / 4), r = new Uint8Array(rm.w * rm.h * 4), G = new Uint8Array(g.w * g.h * 4), N = new Uint8Array(G.length);
    const nf = strip(f, (_, o, x, y, z) => { a[o] = x; a[o + 1] = y; a[o + 2] = z; }, ROW); strip(fn, (_, o, x, y, z) => { b[o] = x; b[o + 1] = y; b[o + 2] = z; }, ROW); strip(fm, (i, o, t, gl, al) => { a[o + 3] = i >= F.railBars ? al : t; b[o + 3] = gl; H[o / 4] = al; }, ROW);
    const de = pixels(game, 'ist-decals'), Q = new Uint8Array(de.w * de.h * 4); strip(de, (_, o, x, y, z, al) => { Q[o] = x; Q[o + 1] = y; Q[o + 2] = z; Q[o + 3] = al; }, ROW);
    const nr = strip(rm, (_, o, x, y, z) => { r[o] = x; r[o + 1] = y; r[o + 2] = z; r[o + 3] = 255; }), ng = strip(g, (_, o, x, y, z) => { G[o] = x; G[o + 1] = y; G[o + 2] = z; G[o + 3] = 255; }, GROUND_ROW); strip(gn, (_, o, x, y, z) => { N[o] = x; N[o + 1] = y; N[o + 2] = z; N[o + 3] = 255; }, GROUND_ROW); raw = { a, b, h: H, r, g: G, n: N, d: Q, nf, nr, ng };
    for (const k of ['facade', 'facade-n', 'facade-m', 'rooms', 'ground', 'ground-n', 'decals']) game.textures.remove('ist-' + k); // Phaser's own copies are not drawn from
  }
  const signs = new THREE.Texture(game.textures.get('ist-signs').getSourceImage() as HTMLImageElement); signs.colorSpace = THREE.SRGBColorSpace; signs.anisotropy = aniso; signs.needsUpdate = true;
  const deep = array(raw.h, 256, raw.nf, false, 1); deep.format = THREE.RedFormat;
  return { facade: array(raw.a, 256, raw.nf, true, aniso), relief: array(raw.b, 256, raw.nf, false, 1), deep, rooms: array(raw.r, 256, raw.nr, true, 1), ground: array(raw.g, 512, raw.ng, true, aniso), groundN: array(raw.n, 512, raw.ng, false, Math.min(4, aniso)), decals: array(raw.d, 256, 16, true, aniso), signs };
}

// ------------------------------------------------------------------ materials

const FRAME = /* glsl */ `vec3 frameT(vec3 n){ return n.y > .97 ? vec3(1., 0., 0.) : normalize(vec3(n.z, 0., -n.x)); }`;
export interface Stuff { ground: THREE.Material; paint: THREE.Material; wear: THREE.Material; walls: THREE.Material; rails: THREE.Material; signs: THREE.Material; free(): void }
export function stuff(t: Sheets): Stuff {
  const gu = { tG: { value: t.ground }, tGn: { value: t.groundN } }, wu = { tF: { value: t.facade }, tFn: { value: t.relief }, tH: { value: t.deep }, tR: { value: t.rooms } };
  const ground = (paint: boolean): THREE.Material => tame(new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true, ...(paint ? { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 } : {}) }), {
    key: 'ground' + (paint ? 'P' : ''), uniforms: gu,
    vertex: (s) => s.replace('#include <common>', '#include <common>\nattribute vec3 place; varying vec2 vG; flat varying float vL; varying vec3 vN;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvG = place.xy; vL = place.z; vN = objectNormal;'),
    fragment: (s) => thin(mirrors(s, 'uWet > .02').replace('#include <common>', `#include <common>\nuniform highp sampler2DArray tG, tGn; varying vec2 vG; flat varying float vL; varying vec3 vN; ${FRAME}`)
      .replace('#include <map_fragment>', /* glsl */ `
        vec3 qg = vec3(vG, vL); vec3 gc = texture(tG, qg).rgb; vec4 gn = texture(tGn, qg); bool road = vL < .5, flatRoof = vL > 10.5 && vL < 11.5;
        float big = blob(vWp.xz * .11) * .6 + blob(vWp.xz * .031 + 7.) * .4; gc *= .80 + .40 * big; if (vL > 1.5 && vL < 2.5) gc = mix(gc, gc * vec3(1.15, 1.02, .72), smoothstep(.45, .8, blob(vWp.xz * .05 + 3.)));
        // rain: everything darker and smoother, water standing where the ground dips
        float pool = uWet > .001 && (road || vL > 8.5 && vL < 9.5) ? smoothstep(.56, .70, blob(vWp.xz * .22) * .6 + blob(vWp.xz * .9) * .22 + big * .2) : 0.; float wet = uWet * step(.6, vN.y); gc *= mix(1., mix(.52, .36, pool), wet);
        diffuseColor.rgb *= gc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(gn.b, mix(gn.b * .26, .03, pool), wet);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        { vec3 n = normalize(vN), T = frameT(n), B = cross(n, T); vec2 k = (gn.xy * 2. - 1.) * (road ? .8 : 1.) * (1. - wet * mix(.45, 1., pool)); if (wet > .01) { float r = uTime * 9.; k += wet * pool * .05 * (vec2(blob(vWp.xz * 9. + r), blob(vWp.zx * 9. - r)) - .5) * 2.; } n = normalize(n + T * k.x * 1.3 + B * k.y * 1.3); normal = normalize((viewMatrix * vec4(n, 0.)).xyz); }`),
      ['blob(vWp.xz * .11) * .6 + blob(vWp.xz * .031 + 7.) * .4', 'blob(vWp.xz * .05 + 7.)'], ['vec4 gn = texture(tGn, qg);', 'vec4 gn = vec4(.5, .5, .86, 1.);'], ['{ vec3 n = normalize(vN), T = frameT(n)', 'if (uWet > .01) { vec3 n = normalize(vN), T = frameT(n)']),
  });
  // a wall: uv counts bays and floors, 'set' names the four tiles its columns repeat, 'more' the number of bays, a seed, the kind of room behind, the light at night
  const wall = (rail: boolean): THREE.Material => tame(new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true, ...(rail ? { alphaTest: 0.3, side: THREE.DoubleSide } : {}) }), {
    key: 'wall' + (rail ? 'R' : ''), uniforms: wu,
    vertex: (s) => s.replace('#include <common>', '#include <common>\nattribute vec2 place; attribute vec4 pick, more; varying vec2 vG; flat varying vec4 vSet, vMore; varying vec3 vN;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvG = place; vSet = pick; vMore = more; vN = objectNormal;'),
    fragment: (s) => thin(s.replace('#include <common>', `#include <common>\nuniform highp sampler2DArray tF, tFn, tR, tH; uniform float uDeep; varying vec2 vG; flat varying vec4 vSet, vMore; varying vec3 vN; ${FRAME}
        float layAt(vec2 g){ float c = floor(g.x), id = mod(max(min(c, vMore.x - 1. - c), 0.), 4.); return id < .5 ? vSet.x : id < 1.5 ? vSet.y : id < 2.5 ? vSet.z : vSet.w; }`)
      .replace('#include <map_fragment>', /* glsl */ `
        vec2 gx = dFdx(vG), gy = dFdy(vG), pG = vG; vec3 n0 = normalize(vN), T0 = frameT(n0), v0 = vWp - cameraPosition; float dist0 = length(v0); v0 /= dist0; float into = max(-dot(v0, n0), .16);
        ${rail ? '' : /* glsl */ `if (uDeep > .5 && dist0 < 75.) { // the look goes on into the relief: windows, doors and shopfronts lie behind the wall, sills before it
          vec2 k = vec2(dot(v0, T0) / 3.2, v0.y / 3.) / max(into, .24) * .27 * smoothstep(75., 50., dist0), g0 = vG - k * .26; float pt = 0., pd = 0., t = 0.;
          for (int i = 0; i < 10; i++) { t = float(i) / 9.; vec2 g = g0 + k * t; float d = 1. - textureGrad(tH, vec3(g, layAt(g)), gx, gy).r; if (t >= d) { float a = pd - pt; t = mix(pt, t, clamp(a / max(a + t - d, 1e-3), 0., 1.)); break; } pt = t; pd = d; } pG = g0 + k * t; }`}
        vec2 cell = floor(pG); float lay = layAt(pG); vec3 qf = vec3(pG, lay);
        vec4 fc = textureGrad(tF, qf, gx, gy), fn = textureGrad(tFn, qf, gx, gy); float glass = fn.a, chance = hash2(cell + vMore.y * 7.31 + floor(n0.xz * 5. + .5));
        ${rail ? 'if (fc.a < .3) discard; float tint_ = glass > .2 ? 0. : 1.;' : 'float tint_ = fc.a;'}
        vec3 paintC = vColor.rgb; diffuseColor.rgb = fc.rgb * mix(vec3(1.), paintC, tint_) * (.90 + .16 * blob(vWp.xz * .3 + vWp.y * .4)) * (1. - .16 * uWet); vec3 inside = vec3(0.); diffuseColor.rgb *= 1. - .11 * tint_ * smoothstep(.52, .85, blob(vec2(dot(vWp.xz, T0.xz) * 2.1 + vMore.y, vWp.y * .17))); // rain has run down here for years
        ${rail ? '' : /* glsl */ `if (glass > .02) {
          // the room is a picture some way behind the pane: it shifts as you pass
          float shop = step(.5, vMore.z), deep = mix(.5, 1.9, shop); vec2 off = vec2(dot(v0, T0) / 3.2, v0.y / 3.) / into * deep; vec2 ru = pG + off;
          float room = shop > .5 ? vMore.z - 1. : 7. + floor(fract(chance * 7.7) * 4.99); vec2 rf = vec2(fract(ru.x * .5 + chance * step(shop, .5)), clamp(shop > .5 ? ru.y : fract(pG.y) + off.y, .02, .98)); vec3 rc = textureGrad(tR, vec3(rf, room), gx * .5, gy).rgb; if (shop > .5) rc = rc / (.55 + dot(rc, vec3(.4)));
          float lit = shop > .5 ? 1. : step(1. - vMore.w / 255., fract(chance * 13.1)); vec3 warm = mix(vec3(1., .80, .56), vec3(.90, .95, 1.), step(.72, fract(chance * 5.3))); float day = 1. - uNight;
          inside = rc * glass * (shop > .5 ? day * .22 + mix(.14, .62, uNight) * mix(warm, vec3(1.), .5) : day * .085 + uNight * lit * .62 * warm + .003);
          if (shop < .5) { // curtains behind the glass hold the daylight, and many a blind is down
            float cloth = smoothstep(.36, .62, dot(rc, vec3(.33))) * glass; diffuseColor.rgb = mix(diffuseColor.rgb, rc * .40, cloth); float fy = fract(pG.y), drop = mix(.76, .40, fract(chance * 9.1)); if (fract(chance * 3.7) < .34 && fy > drop) { vec3 bc = mix(vec3(.60, .58, .53), vec3(.72, .72, .70), step(.5, fract(chance * 21.))) * (.80 + .20 * smoothstep(.15, .4, fract(pG.y * 54.))); diffuseColor.rgb = mix(diffuseColor.rgb, bc * .78, glass * .92); inside *= .30; } } }`}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(fn.b, .045, glass) * mix(1., .75, uWet * (1. - glass));').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix(material.specularColor, vec3(.12, .13, .14), glass);')
      .replace('#include <normal_fragment_maps>', '{ vec3 n = normalize(vN), T = frameT(n), B = cross(n, T); vec2 k = fn.xy * 2. - 1.; k *= 1. - .5 * tint_ * step(.8, fn.b); if (glass > .5) k += (vec2(hash1(chance), hash1(chance + 3.)) - .5) * .022; n = normalize(n + (T * k.x + B * k.y) * 1.1); normal = normalize((viewMatrix * vec4(n, 0.)).xyz); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += inside;'),
      ['textureGrad(tF, qf, gx, gy), fn = textureGrad(tFn, qf, gx, gy)', 'texture(tF, qf), fn = texture(tFn, qf)'], [' * (.90 + .16 * blob(vWp.xz * .3 + vWp.y * .4))', ''], ['diffuseColor.rgb *= 1. - .11 * tint_ * smoothstep(.52, .85, blob(vec2(dot(vWp.xz, T0.xz) * 2.1 + vMore.y, vWp.y * .17)));', ''],
      ['{ vec3 n = normalize(vN), T = frameT(n), B = cross(n, T); vec2 k = fn.xy', 'if (dist0 < 45.) { vec3 n = normalize(vN), T = frameT(n), B = cross(n, T); vec2 k = fn.xy'], ...(rail ? [] : [['textureGrad(tR, vec3(rf, room), gx * .5, gy)', 'textureLod(tR, vec3(rf, room), clamp(log2(dist0 * .12), 0., 7.))']] as [string, string][])),
  });
  const signs = tame(new THREE.MeshStandardMaterial({ map: t.signs, roughness: 0.45, vertexColors: true }), { key: 'signs', fragment: (s) => s.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uNight * .85;') });
  // what lies on the road: one picture of the sixteen for each quad, its strength in the corner's colour
  const wear = tame(new THREE.MeshStandardMaterial({ roughness: 0.9, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -7 }), {
    key: 'wear', uniforms: { tD: { value: t.decals } },
    vertex: (s) => s.replace('#include <common>', '#include <common>\nattribute vec3 place; varying vec2 vG; flat varying float vL;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvG = place.xy; vL = place.z;'),
    fragment: (s) => mirrors(s, 'uWet > .02').replace('#include <common>', '#include <common>\nuniform highp sampler2DArray tD; varying vec2 vG; flat varying float vL;').replace('#include <map_fragment>', 'vec4 dc = texture(tD, vec3(vG, vL)); diffuseColor = vec4(dc.rgb * mix(1., .55, uWet), dc.a * vColor.r);').replace('#include <color_fragment>', '').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vL > 8.5 && vL < 11.5 ? .55 : .9, .22, uWet);'),
  });
  const all = [ground(false), ground(true), wall(false), wall(true), signs, wear];
  return { ground: all[0], paint: all[1], walls: all[2], rails: all[3], signs: all[4], wear: all[5], free: () => { all.forEach((m) => m.dispose()); Object.values(t).forEach((x: THREE.Texture) => x.dispose()); } };
}
