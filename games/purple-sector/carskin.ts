// Purple Sector: what the cars are made of. Lacquer whose livery is worked out in the shader from the place
// on the car (six designs, sharp at any distance, no paint sheet per car), numbers and names from one small
// sheet a car, woven carbon, rubber with the compound's band, the driver's suit and gloves, the steering
// wheel's face and its display. Models and suit.webp: tools/purple-sector/build-car.py.
import { THREE } from '@core/three';
import type { TeamDef } from './defs';
import { owns, paint } from './kit';

type C2 = CanvasRenderingContext2D;
const FACE = '"Exo 2", "Nunito", sans-serif';
const ids = ['quince', 'violet', 'coral', 'glacier', 'ember', 'forest'];

// ------------------------------------------------------------------ lacquer

const PLACE_V = 'varying vec3 vP; varying vec3 vO;';
const LIVERY = /* glsl */ `
varying vec3 vP; varying vec3 vO;
uniform vec3 cA, cB, cC, cInk; uniform float kind; uniform sampler2D decals;
float on(float d){ return clamp(.5 - d / max(fwidth(d), 1e-5), 0., 1.); }   // 1 where d < 0, one soft pixel wide
vec3 lay(vec3 c, vec3 k, float d){ return mix(c, k, on(d)); }
vec3 livery(vec3 p){
  float w = abs(p.x), h = p.y, l = p.z; vec3 c = cA; float wing = step(l, -1.86), front = step(2.1, l) * step(mix(.176, .150, smoothstep(1.9, 2.75, l)), w);
  if (kind < .5) {            // quince: a green tail that sweeps down off the airbox, cream pinstripes, a green blade on the nose
    float d = l + .42 + 1.05 * (h - .45) + .22 * w; c = lay(c, cC, abs(d - .085) - .016); c = lay(c, cC, abs(d - .150) - .007); c = lay(c, cB, d);
    float b = w - (.020 + .050 * smoothstep(2.85, .6, l)); if (l > .5 && front < .5) { c = lay(c, cC, b - .010); c = lay(c, cB, b); }
    if (front > .5) { c = lay(c, cB, .70 + .25 * (l - 2.44) - w); c = lay(c, cC, abs(w - .685 - .25 * (l - 2.44)) - .010); }
    if (wing > .5) c = lay(cB, cA, h - .70 + .5 * (l + 2.2));
  } else if (kind < 1.5) {    // violet: mint slats that thicken towards the nose, a dark keel under a mint line
    float k = clamp((l - .35) / 2.15, 0., 1.), s = (l + .62 * w + .35 * h) * 7.; float a = .62 * k * k - .06, f = max(fwidth(s), 1e-5);
    if (a > 0.) c = mix(c, cB, mix(clamp(.5 - (abs(fract(s) - .5) - a) / f, 0., 1.), min(1., 2. * a), smoothstep(.3, .8, f)));   // too fine to tell apart: their average
    float e = .285 + .085 * sin(l * 1.35 + .5) + .10 * smoothstep(-.8, -1.9, l) - h; if (front < .5) { c = lay(c, cC, -e); c = lay(c, cB, abs(e) - .007); }
    float t = l + 1.25 + .5 * (h - .5); c = lay(c, cC, t); c = lay(c, cB, abs(t - .05) - .012); c = lay(c, cB, abs(t - .10) - .006);
    if (front > .5) c = lay(cC, cB, abs(w - .60) - .035);
    if (wing > .5) c = lay(cC, cB, abs(h - .60 + .35 * (l + 2.2)) - .012);
  } else if (kind < 2.5) {    // coral: a ribbon that waves along the side over navy, twin lines on top
    float e = .375 + .115 * sin(l * 1.55 + 1.1); c = lay(c, cC, h - e + .070); c = lay(c, cB, abs(h - e) - .045); c = lay(c, cB, abs(h - e - .072) - .008);
    float top = smoothstep(.50, .62, h + max(0., l) * .16); if (top > .5) c = lay(c, cB, abs(w - .062) - .014);
    if (front > .5) { c = lay(cC, cB, abs(w - .80) - .030); c = lay(c, cA, w - .30); }
    if (wing > .5) c = lay(cB, cC, h - .56);
  } else if (kind < 3.5) {    // glacier: chevrons that open into deep blue
    float d = l + .20 + 1.25 * w - .25 * h; c = lay(c, cC, abs(d - .30) - .012); c = lay(c, cC, abs(d - .20) - .022); c = lay(c, cC, abs(d - .085) - .036); c = lay(c, cB, d);
    float n = 2.46 - .5 * w - l; c = lay(c, cC, n - .030); c = lay(c, cB, n);
    if (front > .5) { c = lay(cB, cA, abs(w - .52) - .20); c = lay(c, cC, abs(abs(w - .52) - .20) - .008); }
    if (wing > .5) c = lay(cB, cC, abs(h - .66 + .4 * (l + 2.2)) - .016);
  } else if (kind < 4.5) {    // ember: a bolt of pink along the side, a pink nose and tail
    float z = abs(fract(l * 1.25 + .12) - .5) * 2., e = .385 + .105 * (z - .5) - .03 * l; c = lay(c, cC, abs(h - e) - .046); c = lay(c, cB, abs(h - e) - .036);
    c = lay(c, cB, 2.38 - .35 * w - l); c = lay(c, cC, abs(2.35 - .35 * w - l) - .008); float t = l + 1.52 - .55 * (h - .5); c = lay(c, cB, t); c = lay(c, cC, abs(t - .035) - .009);
    if (front > .5) c = lay(cA, cB, .62 - w);
    if (wing > .5) c = lay(cB, cA, h - .74);
  } else {                    // forest: two broad cream stripes from nose to tail, a dark keel, gold-thin edges
    float s = abs(w - .088) - .034; if (front < .5) { c = lay(c, cB, abs(h - .285 - .02 * l) - .006); c = lay(c, cC, h - .270 - .02 * l); if (h > .35 - .05 * l) c = lay(c, cB, s); c = lay(c, cC, abs(abs(w - .088) - .044) - .003); }
    if (front > .5) c = lay(cA, cB, abs(w - .82) - .035);
    if (wing > .5) { c = cA; c = lay(c, cB, abs(h - .82) - .020); c = lay(c, cC, h - .52); }
  }
  return c;
}
// joints between the panels: hairlines that fade out before they could shimmer
float seam(float d, float k){ return on(abs(d) - k) * clamp(k * 1.6 / max(fwidth(d), 1e-5), 0., 1.); }
vec3 joints(vec3 c, vec3 p){
  float w = abs(p.x), h = p.y, l = p.z, s = 0.; bool tub = w < .30 && l > .56 && h > .16 && w < mix(.27, .185, smoothstep(.6, 1.7, l)) + .012;
  if (tub) {
    s = max(s, seam(l - 1.86, .0016)); s = max(s, seam(l - 2.78, .0014));                                       // nose box, tip
    if (h > .55) { vec2 q = abs(vec2(w, l - 1.27)) - vec2(.085, .135); s = max(s, seam(length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .022, .0013)); }   // the hatch over the pedals
  }
  if (l < .41 && l > -.47 && w > .15 && w < .29 && h > .645) c = lay(c, cB, abs(w - (.245 - .046 * smoothstep(.02, .42, l))) - .0045);   // a stripe along the head rest's wings
  return mix(c, c * .22, s * .85);
}
// numbers and names, thrown on from the side, from above and from behind: which part of the sheet, how large
vec4 marks(vec3 p, vec3 n){
  vec2 q = vec2(0.), s = vec2(1.); vec4 r = vec4(0.); float side = sign(n.x), px = 0.; float l = p.z, h = p.y;
  if (n.y > .55 && l > 1.98 && l < 2.40 && h > .36 && abs(p.x) < .16) { q = vec2(.5 + p.x / .28, (2.40 - l) / .42); r = vec4(0., .5, .25, .5); px = 256. / .28; }
  else if (n.z < -.30 && l < -1.95 && h > .86 && abs(p.x) < .43) { q = vec2(.5 - p.x / .84, (h - .872) / .105); r = vec4(.25, .5, .75, .25); px = 768. / .84; }
  else if (abs(n.x) > .4) {
    if (l > -.98 && l < .06 && h > .315 && h < .488 && abs(p.x) > .5) { q = vec2(.5 - side * (l + .46) / 1.04, (h - .315) / .173); r = vec4(.25, .75, .75, .25); px = 768. / 1.04; }
    else if (l > -1.93 && l < -1.60 && h > .655 && h < .885 && abs(p.x) < .2) { q = vec2(.5 - side * (l + 1.765) / .29, (h - .655) / .23); r = vec4(0., .5, .25, .5); px = 256. / .29; }
    else if (l > .82 && l < 1.58 && h > .410 && h < .537 && abs(p.x) < .3) { q = vec2(.5 - side * (l - 1.20) / .76, (h - .410) / .127); r = vec4(.25, .5, .75, .25); px = 768. / .76; }
    else if (l < -1.97 && l > -2.37 && h > .60 && h < .667 && abs(p.x) > .4) { q = vec2(.5 - side * (l + 2.17) / .40, (h - .60) / .067); r = vec4(.25, .5, .75, .25); px = 768. / .40; }
    else if (l > 2.21 && l < 2.57 && h > .245 && h < .305 && abs(p.x) > .9) { q = vec2(.5 - side * (l - 2.39) / .36, (h - .245) / .060); r = vec4(.25, .5, .75, .25); px = 768. / .36; }
  }
  if (r.z == 0. || q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return vec4(0.);
  return textureLod(decals, r.xy + q * r.zw, max(0., log2(px * max(length(dFdx(p)), length(dFdy(p))))));
}
`;
const HELMET = /* glsl */ `
float eye;
vec3 lid(vec3 p, vec3 A, vec3 B, vec3 C){
  vec3 q = p - vec3(0., .800, -.165); float x = abs(q.x), a = atan(x, q.z + .030); eye = 0.;
  vec3 c = A; c = lay(c, B, abs(q.y - .070 - .035 * cos(a * 2.)) - .012); c = lay(c, C, abs(q.y - .092 - .035 * cos(a * 2.)) - .004); c = lay(c, B, x - .020 - .25 * max(0., -q.z)); c = lay(c, C, abs(x - .029 - .25 * max(0., -q.z)) - .0025);
  c = lay(c, C, q.y + .070 - .06 * a * a * .35); c = lay(c, B, abs(q.y + .066 - .06 * a * a * .35) - .004);
  float hi = .052 - .030 * smoothstep(.7, 1.45, a), lo = -.022 + .014 * smoothstep(.6, 1.45, a), v = max(max(q.y - hi, lo - q.y), (a - 1.38) * .11);
  c = lay(c, vec3(.010), v - .0042); eye = on(v + .0008); c = mix(c, vec3(.016, .012, .030), eye); c = lay(c, B, max(v + .003, abs(q.y - hi + .0075) - .0052)); return c;
}
`;

/** A team's colour as lacquer: a little deeper than on paper, for the sun and the sky wash it out. */
function ink(c: THREE.Color, hex: string): void { c.set(hex); const y = c.r * 0.21 + c.g * 0.72 + c.b * 0.07, f = (v: number): number => Math.max(0, (y + (v - y) * 1.14) * 0.88); c.setRGB(f(c.r), f(c.g), f(c.b), THREE.LinearSRGBColorSpace); }

export interface Skin { body: THREE.Material; mid: THREE.Material; far: THREE.Material; helmet: THREE.Material; suit: THREE.MeshStandardMaterial; dress(team: TeamDef, no: number): void }

/** The sheet of numbers and names: 1024 × 512; left the number, right two lines. */
function drawMarks(c: C2, team: TeamDef, no: number): void {
  c.clearRect(0, 0, 1024, 512); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const dark = '#14161c', pale = '#ffffff', word = (s: string, x: number, y: number, w: number, size: number, ink: string, edge: string, k: number): void => { c.save(); c.translate(x, y); c.font = `italic 900 ${size}px ${FACE}`; const m = c.measureText(s).width; if (m > w) c.scale(w / m, 1); c.strokeStyle = edge; c.lineWidth = size * k; c.strokeText(s, 0, 0); c.fillStyle = ink; c.fillText(s, 0, 0); c.restore(); };
  if (team.id === 'forest') { c.fillStyle = team.second; c.beginPath(); c.arc(128, 128, 116, 0, 7); c.fill(); c.lineWidth = 7; c.strokeStyle = dark; c.stroke(); word(String(no), 120, 134, 190, 172, dark, team.second, 0.03); }
  else word(String(no), 122, 134, 214, 212, pale, dark, 0.15);
  word(team.name.toUpperCase(), 634, 68, 730, 100, pale, dark, 0.14); word('AYVAGO', 634, 196, 700, 104, pale, dark, 0.13);
}

export function lacquer(team: TeamDef, no: number, big: boolean, low: boolean, suitPic: THREE.Texture): Skin {
  const sheet = paint(1024, 512, (c) => drawMarks(c, team, no), { aniso: 1 }), lin = (s: string): THREE.Color => new THREE.Color(s);
  const u = { cA: { value: lin('#fff') }, cB: { value: lin('#fff') }, cC: { value: lin('#fff') }, cInk: { value: lin('#fff') }, kind: { value: 0 }, decals: { value: sheet } }, su = { cSuit: { value: lin('#222') }, cTrim: { value: lin('#fff') }, cGlove: { value: lin('#25272e') } };
  const coat = (m: THREE.Material, mode: 'body' | 'helmet'): THREE.Material => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PLACE_V}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = vec3(position.x, uv.y, uv.x); vO = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LIVERY}${mode === 'helmet' ? HELMET : ''}`).replace('#include <color_fragment>', mode === 'helmet' ? 'diffuseColor.rgb = lid(vP, cA, cB, cC);' : 'vec3 li = joints(livery(vP), vP); vec4 mk = marks(vP, vO); diffuseColor.rgb = mix(vec3(.10, .10, .11) * vColor.rgb, mix(li, mk.rgb, mk.a) * vColor.rgb, smoothstep(.07, .20, vColor.r));');
      if (mode === 'helmet') s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .06, eye);');
    };
    m.customProgramCacheKey = () => 'ps-coat-' + mode; return m;
  };
  const body = coat(big && !low ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.05, specularIntensity: 0.3 }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.0 }), 'body');
  const mid = coat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26 }), 'body'), far = coat(new THREE.MeshLambertMaterial({ vertexColors: true }), 'body'), helmet = coat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18 }), 'helmet'); owns(body, sheet);
  const suit = new THREE.MeshStandardMaterial({ map: suitPic, bumpMap: suitPic, bumpScale: 2.6, roughness: 0.82 });
  suit.onBeforeCompile = (s) => { Object.assign(s.uniforms, su); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 cSuit, cTrim, cGlove; float edge(float v, float at){ return clamp((v - at) / max(fwidth(v), .04) + .5, 0., 1.); }').replace('#include <map_fragment>', 'vec3 q = texture2D(map, vMapUv).rgb; diffuseColor.rgb = mix(mix(cSuit, cTrim, edge(q.b, .25)), cGlove, edge(q.b, .75)) * q.g * 1.25;'); };
  suit.customProgramCacheKey = () => 'ps-suit';
  const dress = (t: TeamDef, n: number): void => { ink(u.cA.value, t.main); ink(u.cB.value, t.second); ink(u.cC.value, t.third); u.kind.value = Math.max(0, ids.indexOf(t.id)); drawMarks((sheet.image as HTMLCanvasElement).getContext('2d')!, t, n); sheet.needsUpdate = true; const s = t.id === 'coral' ? t.third : t.id === 'quince' ? t.second : t.main; su.cSuit.value.set(s); su.cTrim.value.set(t.id === 'quince' ? t.main : t.id === 'coral' ? t.main : t.second); };
  dress(team, no); return { body, mid, far, helmet, suit, dress };
}

// ------------------------------------------------------------------ carbon, rubber, glass

/** Woven carbon, tinted by the model's own shades (uv in metres). */
export function carbon(aniso: number): THREE.MeshStandardMaterial {
  const t = paint(64, 64, (c) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const a = (x + y) % 4 < 2, g = c.createLinearGradient(x * 8, y * 8, x * 8 + (a ? 0 : 8), y * 8 + (a ? 8 : 0)); const [p, q] = a ? ['#4a4b51', '#585a62'] : ['#3b3c42', '#33343a']; g.addColorStop(0, p); g.addColorStop(0.5, q); g.addColorStop(1, p); c.fillStyle = g; c.fillRect(x * 8, y * 8, 8, 8); } }, { repeat: true, aniso });
  t.repeat.set(38, 38); return new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.36, metalness: 0.12 });
}

/** The wheels' sheet: the face, the face in motion, the slick's tread, the rain tyre's tread. Green = the compound's colour. */
function drawWheel(c: C2): void {
  const N = 512, R = 0.485 * N / 0.372, mid = N / 2; c.fillStyle = '#17181a'; c.fillRect(0, 0, N * 4, N);
  const disc = (ox: number, moving: boolean): void => {
    c.save(); c.beginPath(); c.rect(ox, 0, N, N); c.clip(); c.translate(ox + mid, mid); c.scale(-1, 1); const ring = (r0: number, r1: number, f: string | CanvasGradient): void => { c.beginPath(); c.arc(0, 0, r1 * R, 0, 7); c.arc(0, 0, r0 * R, 0, 7, true); c.fillStyle = f; c.fill(); };
    // rubber with fine moulded rings
    ring(0, 0.40, '#1b1c1e'); for (let r = 0.238; r < 0.352; r += 0.0042) ring(r, r + 0.0011, r * 1000 % 3 < 1 ? '#222327' : '#151618'); ring(0.236, 0.243, '#0c0d0e');
    // the band and the letters
    const word = (s: string, at: number, size: number, col: string, r: number): void => { c.font = `italic 900 ${size}px ${FACE}`; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = [...s].map((k) => c.measureText(k).width * 1.04), sum = w.reduce((a, b) => a + b, 0); let a = at - sum / 2 / (r * R); for (let i = 0; i < s.length; i++) { a += w[i] / 2 / (r * R); c.save(); c.rotate(a); c.translate(0, -r * R); c.fillText(s[i], 0, 0); c.restore(); a += w[i] / 2 / (r * R); } };
    if (moving) { ring(0.281, 0.314, 'rgba(0,255,0,.36)'); ring(0.316, 0.321, '#00ff00'); ring(0.274, 0.279, '#00ff00'); }
    else for (const k of [0, 1]) { word('AYVAGO', k * Math.PI, 47, '#00ff00', 0.2975); c.strokeStyle = '#00ff00'; c.lineWidth = 0.0060 * R; for (const r of [0.3185, 0.2765]) { c.beginPath(); c.arc(0, 0, r * R, k * Math.PI - Math.PI / 2 + (r > 0.3 ? 0.56 : 0.56), k * Math.PI + Math.PI / 2 - 0.56); c.stroke(); } word('SLICK 18', k * Math.PI + Math.PI / 2, 19, '#8d9096', 0.2975); }
    // the rim: a machined lip, a dark dished cover with blades, a coloured ring, the nut
    let g = c.createRadialGradient(0, 0, 0.20 * R, 0, 0, 0.236 * R); g.addColorStop(0, '#2a2b30'); g.addColorStop(0.45, '#9a9ca6'); g.addColorStop(0.7, '#e6e8ee'); g.addColorStop(0.86, '#6d6f78'); g.addColorStop(1, '#1a1b1e'); ring(0.200, 0.236, g);
    g = c.createRadialGradient(0, 0, 0.03 * R, 0, 0, 0.205 * R); g.addColorStop(0, '#34363d'); g.addColorStop(0.6, '#212329'); g.addColorStop(1, '#0e0f12'); ring(0, 0.205, g);
    if (moving) { for (let r = 0.055; r < 0.198; r += 0.006) ring(r, r + 0.003, 'rgba(150,154,166,.10)'); }
    else for (let i = 0; i < 10; i++) { c.save(); c.rotate((i * Math.PI) / 5); const h = c.createLinearGradient(-0.022 * R, 0, 0.022 * R, 0); h.addColorStop(0, '#0b0c0e'); h.addColorStop(0.35, '#8b8e99'); h.addColorStop(0.55, '#c4c7d0'); h.addColorStop(1, '#2b2d33'); c.fillStyle = h; c.beginPath(); c.moveTo(-0.010 * R, -0.052 * R); c.quadraticCurveTo(0.004 * R, -0.12 * R, 0.020 * R, -0.196 * R); c.lineTo(0.042 * R, -0.190 * R); c.quadraticCurveTo(0.020 * R, -0.12 * R, 0.010 * R, -0.052 * R); c.fill(); c.restore(); }
    ring(0.190, 0.1945, '#a05cff'); g = c.createRadialGradient(0, 0, 0, 0, 0, 0.056 * R); g.addColorStop(0, '#0c0d0f'); g.addColorStop(0.32, '#1a1b1e'); g.addColorStop(0.36, '#d0402c'); g.addColorStop(0.62, '#b02a1c'); g.addColorStop(0.68, '#c9ccd4'); g.addColorStop(1, '#4a4c54'); ring(0, 0.056, g); c.restore();
  };
  disc(0, false); disc(N, true);
  // slick: scrubbed rubber, marbles, the wear holes; rain: channels and sipes, one repeat = a fifth of the way round
  const rnd = (i: number): number => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5; return s - Math.floor(s); };
  for (const k of [2, 3]) {
    c.save(); c.beginPath(); c.rect(k * N, 0, N, N); c.clip(); c.translate(k * N, 0); const g = c.createLinearGradient(0, 0, N, 0); for (const [a, q] of [[0, '#1d1e20'], [0.14, '#26272a'], [0.5, '#2c2d30'], [0.86, '#26272a'], [1, '#1d1e20']] as const) g.addColorStop(a, q); c.fillStyle = g; c.fillRect(0, 0, N, N);
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${rnd(i) < 0.5 ? '0,0,0' : '120,122,128'},${0.03 + rnd(i + 0.3) * 0.06})`; c.fillRect(rnd(i + 0.1) * N, rnd(i + 0.2) * N, 1 + rnd(i + 0.4) * 2, 6 + rnd(i + 0.5) * 60); }
    if (k === 3) { c.fillStyle = '#08090a'; for (const x of [0.30, 0.50, 0.70]) c.fillRect(x * N - 13, 0, 26, N); for (let i = -1; i < 9; i++) for (const s of [1, -1]) { c.save(); c.translate(N / 2, (i + 0.5) * N / 8); c.beginPath(); c.moveTo(s * 0.20 * N, 0); c.lineTo(s * 0.5 * N, -s * 0 + 52); c.lineTo(s * 0.5 * N, 78); c.lineTo(s * 0.20 * N, 20); c.fill(); c.beginPath(); c.moveTo(s * 0.02 * N, 30); c.lineTo(s * 0.17 * N, 6); c.lineTo(s * 0.17 * N, 18); c.lineTo(s * 0.02 * N, 42); c.fill(); c.restore(); } }
    c.restore();
  }
}
/** Wheels of every car: instances carry the band's colour and `spin` (x: 0 still .. 1 a blur, y: 1 on rain tyres). */
export function rubber(): THREE.MeshStandardMaterial {
  const t = paint(2048, 512, drawWheel, { flip: false, aniso: 8 }); t.wrapT = THREE.RepeatWrapping; const m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.80, metalness: 0.0 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 spin; varying vec4 vSpin;').replace('#include <color_vertex>', 'vColor = vec4(1.); vColor.rgb *= color.rgb;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvSpin = vec4(1., 1., 1., spin.x); vSpin.rgb = instanceColor.rgb; if (uv.x > .5) vMapUv.x += .25 * spin.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vSpin;').replace('#include <map_fragment>', 'vec4 tk = texture2D(map, vMapUv); bool facing = vMapUv.x < .25; if (facing) tk = mix(tk, texture2D(map, vMapUv + vec2(.25, 0.)), vSpin.a); float bn = clamp((tk.g - max(tk.r, tk.b)) * 1.3, 0., 1.); diffuseColor.rgb = mix(tk.rgb, vSpin.rgb, bn); float rimmed = facing ? smoothstep(.312, .300, length(vec2(vMapUv.x * 4. - .5, vMapUv.y - .5))) : 0.;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .34, rimmed);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = .55 * rimmed;');
  };
  m.customProgramCacheKey = () => 'ps-rubber'; return m;
}

// ------------------------------------------------------------------ the steering wheel's face and display

/** The front of the steering wheel: 0.30 m × 0.16 m; rings and small signs round the buttons (tools/…/cabin.py has their places). */
export const wheelFace = (): THREE.CanvasTexture => paint(1024, 546, (c, W, H) => {
  const X = (x: number): number => W / 2 - (x / 0.30) * W, Y = (y: number): number => H / 2 - (y / 0.16) * H, k = W / 0.30; c.fillStyle = '#0e0f12'; c.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) { c.fillStyle = ((x + y) / 8) % 4 < 2 ? '#17181c' : '#101115'; c.fillRect(x, y, 8, 8); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; const say = (s: string, x: number, y: number, size: number, col: string): void => { c.fillStyle = col; c.font = `800 ${size}px ${FACE}`; c.fillText(s, X(x), Y(y)); };
  c.lineWidth = 3; const box = (x: number, y: number, r: number, col: string): void => { c.strokeStyle = col; c.beginPath(); c.arc(X(x), Y(y), r * k, 0, 7); c.stroke(); };
  for (const [x, y, s, col] of [[0.0735, 0.0430, 'PIT', '#ff5a5a'], [0.0775, 0.0245, '+1', '#ffd34d'], [0.0775, 0.0070, '−1', '#ffffff'], [0.0720, -0.0115, 'N', '#6aa8ff'], [-0.0735, 0.0430, 'R', '#53e08a'], [-0.0775, 0.0245, '+', '#b98cff'], [-0.0775, 0.0070, '−', '#ff9b4a'], [-0.0720, -0.0115, 'OK', '#ffffff']] as const) { box(x, y, 0.0098, col); say(s, x - Math.sign(x) * 0.0002, y - 0.0118, 11, col); }
  for (const [x, y, r, col, n] of [[0.0510, -0.0360, 0.0125, '#ffd34d', 9], [0, -0.0370, 0.0145, '#ff5a5a', 11], [-0.0510, -0.0360, 0.0125, '#6aa8ff', 9]] as const) for (let i = 0; i < n; i++) { const a = -Math.PI * 0.80 + (i / (n - 1)) * Math.PI * 1.60, q = r + 0.0060; say(String(i + 1), x - Math.sin(a) * q, y + Math.cos(a) * q, 12, i === (n >> 1) ? '#ffffff' : col); }
  say('AYVAGO', 0, -0.0095, 17, '#d9cfff');
}, { aniso: 8, flip: false });
