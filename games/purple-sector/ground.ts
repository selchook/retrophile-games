// Purple Sector: the circuit's ground: the road with its paint and the driving line, kerbs, run-off,
// barriers and fences, the land and the sea, the sky with the far ridge, sun and haze.
import Phaser from 'phaser';
import { THREE, type World3D } from '@core/three';
import { clamp, lerp, seeded, smooth, wrapPi } from './defs';
import { CELL, type Land } from './land';
import { LOOKS, skyKey, type Look } from './looks';
import { owns, paint, tex } from './kit';
import { MIRRORED } from './rain';
import { PIT_IN, PIT_OUT, STEP, type Track } from './track';

const R = Math.PI / 180;
export const sunDir = (l: Look): THREE.Vector3 => new THREE.Vector3(Math.sin(l.sun.az * R) * Math.cos(l.sun.el * R), Math.sin(l.sun.el * R), Math.cos(l.sun.az * R) * Math.cos(l.sun.el * R));
export const rgb = (c: [number, number, number]): THREE.Color => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);

/** A finer walk along the centre line: every 2 m, rounded between the samples. */
export interface Fine { n: number; x: Float32Array; y: Float32Array; z: Float32Array; cx: Float32Array; cz: Float32Array; s: Float32Array }
export function fineLine(t: Track, sub = 2): Fine {
  const n = t.n * sub, f: Fine = { n, x: new Float32Array(n + 1), y: new Float32Array(n + 1), z: new Float32Array(n + 1), cx: new Float32Array(n + 1), cz: new Float32Array(n + 1), s: new Float32Array(n + 1) };
  const cr = (a: number, b: number, c: number, d: number, u: number): number => b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
  for (let i = 0; i <= n; i++) { const k = Math.floor(i / sub), u = (i % sub) / sub, p = [t.at(k - 1), t.at(k), t.at(k + 1), t.at(k + 2)]; f.x[i] = cr(t.x[p[0]], t.x[p[1]], t.x[p[2]], t.x[p[3]], u); f.y[i] = cr(t.y[p[0]], t.y[p[1]], t.y[p[2]], t.y[p[3]], u); f.z[i] = cr(t.z[p[0]], t.z[p[1]], t.z[p[2]], t.z[p[3]], u); const h = t.h[p[1]] + wrapPi(t.h[p[2]] - t.h[p[1]]) * u; f.cx[i] = Math.cos(h); f.cz[i] = -Math.sin(h); f.s[i] = i * (STEP / sub); }
  return f;
}

/** Joins rows of points (each row across the road) into a strip. */
export function strip(rows: number, cols: number, pos: Float32Array, up = true): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), idx = new Uint32Array((rows - 1) * (cols - 1) * 6); let q = 0;
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1; if (up) { idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; } else { idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c; } }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}

export interface RoadU { uCar: { value: THREE.Vector4 }; uAid: { value: number }; uWet: { value: number }; uRain: { value: number }; uTime: { value: number }; /** The cars in the wet road (rain.ts, Sheen). */ uRef: { value: THREE.Texture | null }; uRefM: { value: THREE.Matrix4 }; uRefA: { value: number } }

/** A strip whose rows run along the lap (`s`, metres) or across the map (`z`): the mirrors draw only the rows they can see. */
export interface Rows { g: THREE.BufferGeometry; cols: number; by: 's' | 'z'; at: ArrayLike<number> }

export class Ground {
  readonly rows: Rows[] = [];
  readonly u: RoadU = { uCar: { value: new THREE.Vector4(0, 0, 0, 0) }, uAid: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uTime: { value: 0 }, uRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefA: { value: 0 } };
  readonly look: Look; readonly fine: Fine; readonly sun: THREE.DirectionalLight; private hemi: THREE.HemisphereLight;
  private domes: THREE.Mesh[] = []; private stormy = 0; private dir: THREE.Vector3;

  constructor(private w: World3D, private game: Phaser.Game, readonly track: Track, readonly land: Land, low: boolean) {
    const l = this.look = LOOKS[track.def.id], sc = w.scene; this.fine = fineLine(track); this.dir = sunDir(l);
    w.renderer.toneMapping = THREE.ACESFilmicToneMapping; w.renderer.toneMappingExposure = l.exposure * 1.12;
    sc.fog = new THREE.Fog(l.haze, l.hazeNear, l.hazeFar);
    this.hemi = new THREE.HemisphereLight(l.sky, new THREE.Color(l.bounce).lerp(new THREE.Color(0x77736c), 0.55), l.ambient * 1.5); this.hemi.layers.enable(MIRRORED); sc.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(l.sun.color, l.sun.power), e = 34; sun.position.copy(this.dir).multiplyScalar(90); sun.castShadow = true; sun.layers.enable(MIRRORED);
    Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 10, far: 200 }); sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.018; sun.shadow.radius = 3; sc.add(sun, sun.target); w.sun = sun;
    this.sky(); this.terrain(); this.buildRoad(); this.verges(); this.barriers();
    if (land.sea !== null) this.water(land.sea);
    this.reflections();
  }

  // ---------------------------------------------------------------- sky

  private sky(): void {
    // a dome with its own map coordinates (round, height, elevation), finer towards the horizon; the
    // clear sky is drawn after everything solid, so that only the pixels left free are painted
    const sc = this.w.scene, N = 72, V = 22, pos: number[] = [], at: number[] = [], idx: number[] = [];
    for (let j = -3; j <= V; j++) for (let i = 0; i <= N; i++) { const v = Math.max(0, j / V), el = j < 0 ? [-1, -0.08, -0.008][j + 3] : v ** (1 / 0.6), f = el * Math.PI / 2, a = (i / N) * Math.PI * 2; pos.push(Math.sin(a) * Math.cos(f) * 10, Math.sin(f) * 10, Math.cos(a) * Math.cos(f) * 10); at.push(i / N, v, el); }
    for (let j = 0; j < V + 3; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(idx);
    const mk = (key: string, over: boolean): THREE.Mesh => {
      const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthWrite: false, fog: false, transparent: over, uniforms: { map: { value: tex(this.game, key, { repeatX: true }) }, haze: { value: new THREE.Color(this.look.haze) }, a: { value: over ? 0 : 1 } },
        vertexShader: 'attribute vec3 aS; varying vec3 v; void main(){ v=aS; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
        fragmentShader: 'uniform sampler2D map; uniform vec3 haze; uniform float a; varying vec3 v; void main(){ vec3 c=mix(haze,texture2D(map,vec2(v.x,clamp(v.y,.004,.996))).rgb,smoothstep(-.01,.035,v.z)); gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}' });
      const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = over ? -19 : 30; sc.add(q); this.domes.push(q); return q;
    };
    mk(skyKey(this.track.def.sky), false); if (this.track.def.rain > 0) mk(skyKey('storm'), true).visible = false;
    this.ridge();
  }
  /** The far horizon: a painted band of hills, towers or cranes that always stays as far away. */
  private ridge(): void {
    const l = this.look, [near, far] = l.ridgeColor.map((c) => '#' + c.toString(16).padStart(6, '0')), rnd = seeded(this.track.def.seed * 77), W = 2048, H = 256;
    const map = paint(W, H, (c) => {
      const wave = (ks: [number, number][]): ((x: number) => number) => { const p = ks.map(([k, a]) => [k, a, rnd() * 6.28]); return (x) => p.reduce((s, [k, a, f]) => s + Math.sin((x / W) * 6.2832 * k + f) * a, 0); };
      const fill = (col: string, f: (x: number) => number): void => { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 2) c.lineTo(x, H - f(x)); c.lineTo(W, H); c.fill(); };
      const mixc = (k: number): string => { const a = new THREE.Color(near), b = new THREE.Color(far); return '#' + a.lerp(b, k).getHexString(); };
      for (const [k, base, amp] of [[1, 88, 1], [0.5, 58, 0.8], [0, 30, 0.6]] as const) {
        if (l.ridge === 'mountains') { const a = wave([[3, 20], [7, 15], [13, 10], [29, 5], [61, 2.5]]), f = (x: number): number => base * 1.35 + Math.abs(a(x)) * 1.5 * amp + a(x) * 0.4; fill(mixc(k), f); if (k > 0.2) { c.fillStyle = k > 0.8 ? '#eef4fb' : '#d8e3f0'; for (let x = 0; x < W; x += 2) { const h = f(x), sn = 120 + 14 * Math.sin(x * 0.09) + 8 * Math.sin(x * 0.31); if (h > sn) c.fillRect(x, H - h, 2, h - sn); } } }
        else if (l.ridge === 'mesas') { const a = wave([[4, 1], [9, 0.7], [17, 0.4]]), b = wave([[40, 1.5], [90, 1]]); fill(mixc(k), (x) => base * 0.62 + (smooth(0.1, 0.22, a(x)) * 34 + smooth(0.9, 1.0, a(x)) * 24) * amp + b(x)); }
        else if (l.ridge === 'city') { c.fillStyle = mixc(k); for (let x = 0; x < W;) { const w = 10 + rnd() * 30, h = base * 0.5 + rnd() ** 2.2 * 105 * amp; c.fillRect(x, H - h, w, h); if (k < 0.8) { for (let y = H - h + 4; y < H; y += 5) for (let q = x + 2; q < x + w - 2; q += 4) if (rnd() < 0.24) { c.fillStyle = ['#ffd58a', '#ffe9c0', '#9ec8ff', '#ff9ac8'][Math.floor(rnd() * 4)]; c.globalAlpha = 0.25 + rnd() * 0.55; c.fillRect(q, y, 2, 2.4); } c.globalAlpha = 1; c.fillStyle = mixc(k); } x += w + (rnd() < 0.3 ? rnd() * 14 : 0); } }
        else if (l.ridge === 'cranes') { const a = wave([[5, 5], [23, 2]]); fill(mixc(k), (x) => base * 0.5 + a(x)); c.strokeStyle = c.fillStyle = mixc(k); for (let i = 0; i < 9; i++) { const x = rnd() * W, h = base * 0.5 + 40 + rnd() * 46 * amp; c.lineWidth = 4; c.beginPath(); c.moveTo(x, H); c.lineTo(x, H - h); c.moveTo(x + 16, H); c.lineTo(x + 16, H - h); c.moveTo(x - 34, H - h + 8); c.lineTo(x + 62, H - h - 6); c.moveTo(x + 8, H - h - 20); c.lineTo(x + 50, H - h - 5); c.stroke(); } for (let i = 0; i < 26; i++) { const x = rnd() * W; c.fillRect(x, H - base * 0.5 - rnd() * 22, 30 + rnd() * 50, 80); } }
        else { const hi = l.ridge === 'low' || l.ridge === 'islands' ? 0.45 : 1, a = wave([[2, 14], [5, 9], [11, 5]]), b = wave([[70, 1.6], [130, 1.4], [211, 1]]); fill(mixc(k), (x) => base * hi * 0.8 + (a(x) * amp + (l.ridge === 'forest' && k < 0.8 ? Math.abs(b(x)) * 1.5 : b(x) * 0.4)) * hi); }
      }
      // the foot of the band melts into the haze
      const g = c.createLinearGradient(0, H - 70, 0, H); const hz = '#' + new THREE.Color(l.haze).getHexString(); g.addColorStop(0, hz + '00'); g.addColorStop(1, hz + 'f0'); c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(0, H - 70, W, 70);
    }, { repeat: true }); map.wrapT = THREE.ClampToEdgeWrapping;
    const g = new THREE.CylinderGeometry(9, 9, 1.55, 64, 1, true); g.translate(0, 0.62, 0);
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: { map: { value: map }, haze: { value: new THREE.Color(l.haze) }, k: { value: l.night ? 0.1 : 0.2 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: 'uniform sampler2D map; uniform vec3 haze; uniform float k; varying vec2 u; void main(){ vec4 c=texture2D(map,vec2(u.x*2.,u.y)); if(c.a<.02) discard; gl_FragColor=vec4(mix(c.rgb/max(c.a,.01),haze,k),c.a);\n#include <colorspace_fragment>\n}' });
    const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = -15; this.w.scene.add(q); this.domes.push(q);
  }

  /** What shiny things mirror: the sky over a flat ground. */
  private reflections(): void {
    const room = new THREE.Scene(), c = this.domes[0].material as THREE.ShaderMaterial, m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { map: { value: tex(this.game, this.stormy > 0.5 ? skyKey('storm') : skyKey(this.track.def.sky), { repeatX: true }) }, haze: c.uniforms.haze, g: { value: rgb(this.look.asphalt).multiplyScalar(0.5) } }, vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D map; uniform vec3 haze,g; varying vec3 v; void main(){ vec3 d=normalize(v); float el=asin(d.y)/1.5707963; vec3 c=texture2D(map,vec2(atan(d.x,d.z)/6.2831853,clamp(pow(max(el,0.),.6),.004,.996))).rgb; c+=c*pow(max(max(c.r,max(c.g,c.b))-.82,0.)*5.,2.)*1.6; c=mix(c,haze,smoothstep(.06,0.,el)); c=mix(c,g,smoothstep(0.,-.08,el)); gl_FragColor=vec4(c,1.); }' });
    room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 48, 24), m)); this.w.setEnvironment(room, 0.01); this.w.scene.environmentIntensity = this.look.night ? 1.1 : 0.85;
  }

  /** The colour of the air now. */
  readonly air = new THREE.Color(); private poured = -1;
  /** The cloud comes first and takes the sun and its shadows, the rain then closes the view in, the road gets wet last: each 0..1. */
  weather(cloud: number, rain: number, wet: number): void {
    this.u.uWet.value = wet; this.u.uRain.value = rain; const l = this.look, storm = this.domes.length > 2 ? this.domes[1] : null;
    if (Math.abs(cloud - this.stormy) < 0.004 && Math.abs(rain - this.poured) < 0.004 && this.u.uTime.value > 0.2) return;
    const crossed = cloud > 0.5 !== this.stormy > 0.5; this.stormy = cloud; this.poured = rain; const dark = cloud * lerp(0.8, 1, rain);
    if (storm) { storm.visible = cloud > 0.01; (storm.material as THREE.ShaderMaterial).uniforms.a.value = smooth(0, 1, cloud) * (l.night ? 0.45 : 1); }
    const hz = this.air.set(l.haze).lerp(new THREE.Color(l.night ? 0x2c2740 : 0x8f9aa2), cloud * 0.55 + rain * 0.38), f = this.w.scene.fog as THREE.Fog; f.color.copy(hz); f.near = lerp(l.hazeNear, lerp(l.hazeNear * 0.7, 22, rain), cloud); f.far = lerp(l.hazeFar, lerp(l.hazeFar * 0.75, 470, rain), cloud);
    for (const d of this.domes) (d.material as THREE.ShaderMaterial).uniforms.haze.value.copy(hz);
    this.sun.intensity = l.sun.power * lerp(1, l.night ? 0.75 : 0.24, dark); this.sun.shadow.intensity = lerp(1, l.night ? 0.8 : 0.35, dark); this.sun.color.set(l.sun.color).lerp(new THREE.Color(0xd3dde4), cloud); this.hemi.intensity = l.ambient * 1.5 * lerp(1, l.night ? 1.05 : 1.2, dark); this.hemi.color.set(l.sky).lerp(new THREE.Color(0xa3b0bb), cloud * (l.night ? 0.2 : 1)); this.w.scene.environmentIntensity = (l.night ? 1.1 : 0.85) * lerp(1, l.night ? 1 : 1.12, dark);
    if (crossed) this.reflections();
  }

  // ---------------------------------------------------------------- land

  private terrain(): void {
    const L = this.land, l = this.look, id = this.track.def.id, N = L.nx * L.nz, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), rnd = seeded(9), g0 = rgb(l.grass), dirt = rgb(l.dirt), c = new THREE.Color(), snow = new THREE.Color(0.95, 0.97, 1), rock = new THREE.Color(0.42, 0.42, 0.44);
    for (let j = 0; j < L.nz; j++) for (let i = 0; i < L.nx; i++) {
      const q = j * L.nx + i, x = L.x0 + i * CELL, z = L.z0 + j * CELL, y = L.y[q]; pos[q * 3] = x; pos[q * 3 + 1] = y; pos[q * 3 + 2] = z;
      const a = L.y[q + (i < L.nx - 1 ? 1 : 0)] - y, b = L.y[q + (j < L.nz - 1 ? L.nx : 0)] - y, steep = Math.hypot(a, b) / CELL, patch = 0.5 + 0.5 * Math.sin(x * 0.021 + Math.sin(z * 0.017) * 2) * Math.cos(z * 0.024 - x * 0.006);
      c.copy(g0).multiplyScalar(0.86 + 0.26 * patch + (rnd() - 0.5) * 0.06);
      if (id === 'highmoor') { c.lerp(rock, Math.max(smooth(0.42, 0.75, steep), smooth(48, 70, y + (rnd() - 0.5) * 12))); c.lerp(snow, smooth(62, 88, y + (rnd() - 0.5) * 14 + (patch - 0.5) * 26) * (1 - smooth(1.0, 1.7, steep) * 0.7)); }
      else if (id === 'copper') { c.lerp(dirt, 0.35 + 0.3 * patch); if (steep > 0.35) c.multiplyScalar(0.72 + 0.14 * Math.sin(y * 0.8)); }
      else c.lerp(dirt, smooth(0.5, 1, steep));
      if (id === 'saltwind') { const beach = smooth(4.5, 0.6, y - L.sea!) * smooth(60, 10, z); c.lerp(dirt, beach); if (y < L.sea! - 1) c.multiplyScalar(0.55); }
      if (id === 'harbor' && z > 440) c.setRGB(0.32, 0.33, 0.34);
      if (id === 'lantern') c.lerp(new THREE.Color(0.15, 0.15, 0.18), smooth(8, 30, L.dist[q] - this.track.hw));
      col[q * 3] = c.r; col[q * 3 + 1] = c.g; col[q * 3 + 2] = c.b;
    }
    const g = strip(L.nz, L.nx, pos, true); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const grass = tex(this.game, id === 'copper' ? 'ps-gravel' : 'ps-grass', { repeat: true, aniso: 2 }), stripes = id === 'tulip' ? 1 : 0;
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    owns(m, grass);
    m.onBeforeCompile = (s) => { s.uniforms.uG = { value: grass }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D uG;').replace('#include <map_fragment>', `vec3 a=texture2D(uG,vW.xz*.115).rgb, b=texture2D(uG,vW.zx*.0171+.3).rgb, e=texture2D(uG,vW.xz*.0031).rgb; vec3 gg=mix(a,b,.42)*(.55+e.g*.75)*1.55; gg=mix(vec3(dot(gg,vec3(.3,.6,.1))),gg,.80); diffuseColor.rgb*=gg;
        ${stripes ? `{ vec2 f=vec2(vW.x*.94+vW.z*.34, -vW.x*.34+vW.z*.94); vec2 cell=floor(f/vec2(230.,150.)); float h=fract(sin(dot(cell,vec2(12.98,78.2)))*43758.5); vec2 r=fract(f/vec2(230.,150.)); float in1=smoothstep(.02,.03,r.x)*smoothstep(.98,.97,r.x)*smoothstep(.03,.05,r.y)*smoothstep(.97,.95,r.y); float row=floor(f.y/7.5); float hr=fract(sin(row*17.3+h*9.)*917.3); float furrow=smoothstep(.0,.12,abs(fract(f.y/1.5)-.5)-.12); vec3 t=hr<.2?vec3(.86,.05,.08):hr<.4?vec3(.95,.62,.05):hr<.58?vec3(.82,.12,.42):hr<.74?vec3(.92,.88,.80):hr<.88?vec3(.42,.10,.55):vec3(.95,.30,.06); t=mix(vec3(.10,.16,.05),t*(.55+.6*a.g/.6),furrow); if(h>.38) diffuseColor.rgb=mix(diffuseColor.rgb,t,in1*vTul); }` : ''}`);
      if (stripes) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; varying float vTul;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTul=aT;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTul;'); } };
    if (stripes) { const a = new Float32Array(N); for (let q = 0; q < N; q++) { const i = L.near[q], w = Math.max(this.track.wallL[i], this.track.wallR[i]); a[q] = smooth(w + 14, w + 24, L.dist[q]); } g.setAttribute('aT', new THREE.BufferAttribute(a, 1)); }
    const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 2; this.w.scene.add(o); this.rows.push({ g, cols: L.nx, by: 'z', at: Array.from({ length: L.nz }, (_, j) => L.z0 + j * CELL) });
  }

  private water(level: number): void {
    const L = this.land, W = L.nx * CELL + 2400, H = L.nz * CELL + 2400, m = new THREE.MeshStandardMaterial({ color: this.track.def.id === 'harbor' ? 0x2c4149 : 0x14678a, roughness: 0.2, metalness: 0 });
    m.onBeforeCompile = (s) => { s.uniforms.uTime = this.u.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uTime;').replace('#include <normal_fragment_maps>', `{ vec2 p=vW.xz; float t=uTime; vec2 g=vec2(0.); g+=vec2(.8,.6)*cos(dot(p,vec2(.8,.6))*.42+t*1.3); g+=vec2(-.5,.86)*cos(dot(p,vec2(-.5,.86))*.77+t*1.7); g+=vec2(.96,-.28)*cos(dot(p,vec2(.96,-.28))*1.31+t*2.1)*.8; g+=vec2(.2,.98)*cos(dot(p,vec2(.2,.98))*2.3-t*2.6)*.6; float f=1./(1.+length(vW-cameraPosition)*.02); vec3 nw=normalize(vec3(g.x*.10*f,1.,g.y*.10*f)); normal=normalize((viewMatrix*vec4(nw,0.)).xyz); }`); };
    const o = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), m); o.position.set(L.x0 + (L.nx * CELL) / 2, level, L.z0 + (L.nz * CELL) / 2); o.renderOrder = 3; this.w.scene.add(o);
  }

  // ---------------------------------------------------------------- road

  private buildRoad(): void {
    const t = this.track, f = this.fine, cols = 5, rows = f.n + 1, pos = new Float32Array(rows * cols * 3), a = new Float32Array(rows * cols * 4), b = new Float32Array(rows * cols * 2), nor = new Float32Array(rows * cols * 3), l = this.look;
    for (let i = 0; i < rows; i++) {
      const s = f.s[i], line = t.read(t.line, s), lim = t.limit(s, 0.93), dv = t.read(t.v, s) - t.read(t.v, s + 8), k = Math.abs(t.read(t.lk, s)), rub = clamp(dv * 0.35, 0, 1) * 0.8 + smooth(0.004, 0.02, k) * 0.5, sl = t.slope(s);
      for (let j = 0; j < cols; j++) { const d = (1 - (2 * j) / (cols - 1)) * (t.hw + 0.05), q = i * cols + j; pos[q * 3] = f.x[i] + f.cx[i] * d; pos[q * 3 + 1] = f.y[i]; pos[q * 3 + 2] = f.z[i] + f.cz[i] * d; a[q * 4] = s; a[q * 4 + 1] = d; a[q * 4 + 2] = line; a[q * 4 + 3] = lim; b[q * 2] = rub; b[q * 2 + 1] = smooth(0.0032, 0.0065, Math.max(k, Math.abs(t.read(t.lk, s + 60)), Math.abs(t.read(t.lk, s + 120)))); nor[q * 3] = f.cz[i] * sl; nor[q * 3 + 1] = 1; nor[q * 3 + 2] = -f.cx[i] * sl; }
    }
    const g = strip(rows, cols, pos, false); g.setAttribute('aR', new THREE.BufferAttribute(a, 4)); g.setAttribute('aQ', new THREE.BufferAttribute(b, 2)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }), asp = tex(this.game, 'ps-asphalt', { repeat: true, aniso: 8 }), side = -t.def.pit; owns(m, asp);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, { uA: { value: asp }, uTint: { value: rgb(l.asphalt) }, uHw: { value: t.hw }, uLen: { value: t.len }, uSide: { value: side }, uNight: { value: l.night ? 1 : 0 } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aR; attribute vec2 aQ; varying vec4 vR; varying vec2 vQ; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=aR; vQ=aQ; vW=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vR; varying vec2 vQ; varying vec3 vW; uniform sampler2D uA,uRef; uniform mat4 uRefM; uniform vec3 uTint; uniform float uHw,uLen,uSide,uAid,uWet,uRain,uNight,uTime,uRefA; uniform vec4 uCar; float gPud=0.,gDamp=0.,gFilm=0.; vec2 gRip=vec2(0.); vec3 gGlow=vec3(0.);
        vec3 h3(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
        // a drop's dark spot on dry asphalt: one to a cell, there once cover has reached its number
        float spot(vec2 p,float cover){ vec2 c=floor(p); vec3 h=h3(c); float r=length(fract(p)-.3-.4*h.xy); float R=.13+.17*h.z; return step(fract(h.x*7.7+h.y*3.1),cover)*smoothstep(R,R*.62,r); }
        // rings running out from where drops fall into standing water
        vec2 ring(vec2 p,float t){ vec2 c=floor(p); vec3 h=h3(c); float k=t*(.85+.4*h.z)+h.x*9.; vec3 g=h3(c+floor(k)*3.7); k=fract(k); vec2 d=fract(p)-.32-.36*g.xy; float r=length(d); float q=r-k*.34; float w=sin(q*62.)*smoothstep(.09,.0,abs(q))*(1.-k)*(1.-k)*step(g.z,uRain*1.1); return d/max(r,.02)*w; }
        float bar(float x,float c,float h){ float w=fwidth(x)+1e-4; return clamp((h-abs(x-c))/w+.5,0.,1.); }`)
        .replace('#include <map_fragment>', `float s=vR.x, d=vR.y; vec2 uv=vec2(d,s);
        vec3 a1=texture2D(uA,uv*.31).rgb, a2=texture2D(uA,uv.yx*.043+.2).rgb, a3=texture2D(uA,vec2(d*.021,s*.0045)).rgb; vec3 col=uTint*(.42+.62*a1.g)*(.72+.62*a2.g)*(.62+.72*a3.g);
        col*=1.-.10*bar(d+1.6,0.,.03)*step(.45,fract(s*.00171)); float q=d-vR.z; float rub=exp(-q*q*.42)*(.13+.33*vQ.x); rub+=exp(-pow(abs(q)-.78,2.)*9.)*(.06+.16*vQ.x); col*=1.-clamp(rub,0.,.6);
        if(uWet>.002){
          float eye=length(vViewPosition),near=1.-smoothstep(12.,34.,eye); float cover=clamp(uWet/.26,0.,1.); gDamp=cover;
          if(near>.01&&cover<.995){ float c2=cover*1.15; float sp=1.-(1.-spot(vW.xz*7.,c2))*(1.-spot(vW.zx*11.+5.3,c2))*(1.-spot(vW.xz*17.+1.7,c2)); gDamp=mix(cover,max(sp,smoothstep(.55,1.,cover)),near); }
          gFilm=smoothstep(.12,.85,uWet); float line=exp(-q*q*.34)*(1.-smoothstep(.0,.35,uRain))*smoothstep(.95,.35,uWet); gDamp*=1.-line*.85; gFilm*=1.-line;
          gPud=gFilm*smoothstep(.50,.62,a2.g*.55+a3.g*.45+(uWet-.6)*.20+smoothstep(uHw-2.2,uHw,abs(d))*.06-exp(-q*q*.5)*.03);
          if(uRain>.02&&eye<30.&&gFilm>.05){ float fa=1.-smoothstep(9.,30.,eye); gRip=(ring(vW.xz*3.1,uTime*2.1)+ring(vW.zx*4.7+3.1,uTime*2.6)+ring(vW.xz*7.3+8.9,uTime*3.1)*.7)*fa*(.35+.65*gPud)*gFilm; }
          gRip+=(a1.rg-a1.g*.5-.25)*.05*gFilm*(1.-gPud); col*=mix(1.,.46,gDamp*(.82+.1*gFilm)); }
        float white=bar(abs(d),uHw-.17,.085); float z=uLen-s;
        if(s<1.25){ float ch=mod(floor(d/.62)+floor(s/.625),2.); col=mix(col,vec3(ch*.86+.02),bar(s,.62,.62)); }
        if(z<104.&&z>1.){ float i=floor((z-2.)/8.2); float zz=z-(7.+8.2*i)+3.15; float sd=mod(i,2.)<.5?uSide:-uSide; float x=d-sd*3.1; if(i<12.){ white=max(white,bar(zz,0.,.09)*bar(x,0.,1.35)); white=max(white,bar(abs(x),1.30,.055)*bar(zz,.75,.8)); } }
        col=mix(col,vec3(.80,.80,.78)*(.62+.4*a1.g),white*(.92-.25*rub));
        if(uAid>.01){ float ah=s-uCar.x; ah-=uLen*floor(ah/uLen+.5); float vis=smoothstep(3.,10.,ah)*smoothstep(uCar.w,uCar.w*.55,ah); if(uAid<1.5) vis*=vQ.y;
          if(vis>.01){ float can=sqrt(max(0.,uCar.y*uCar.y-max(0.,ah-6.)*26.)); float over=can-vR.w; vec3 lc=mix(vec3(.10,.86,.38),vec3(1.,.74,.05),smoothstep(-5.,-1.5,over)); lc=mix(lc,vec3(1.,.10,.13),smoothstep(-1.,1.2,over));
            float y=fract((s+abs(q)*.9)/3.2); float ar=bar(q,0.,.40)*clamp((.56-abs(y-.42))/(fwidth(s)/3.2+.01)*.6,0.,1.); float av=smoothstep(.55,1.6,fwidth(s)); ar=mix(ar,bar(q,0.,.40)*.62,av); col=mix(col,lc*.95,ar*vis*.72); gGlow=lc*ar*vis*.20; } }
        if(uNight>.5){ float p=fract(s/46.)-.5; float pool=exp(-p*p*34.)*exp(-pow((d-uHw*sign(uSide))*.10,2.)); gGlow+=col*vec3(1.,.82,.60)*pool*1.9; }
        diffuseColor.rgb*=col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(mix(.86,.62,gDamp),.27,gFilm),.045,gPud);')
        .replace('#include <normal_fragment_maps>', 'if(gFilm>.01) normal=normalize(normal+(viewMatrix*vec4(gRip.x,0.,gRip.y,0.)).xyz*.55);')
        .replace('#include <opaque_fragment>', `if(uRefA>.01&&gFilm>.03){ vec4 q4=uRefM*vec4(vW,1.); vec2 p=q4.xy/q4.w+gRip*vec2(.05,.09); float sm=mix(.030,.007,gPud); vec4 r=vec4(0.); for(int i=0;i<6;i++){ float f=(float(i)-2.5)/2.5; r+=texture2D(uRef,p+vec2((a1.g-.5)*sm*.7*f,f*sm)); } r/=6.; float N=clamp(dot(normalize(vViewPosition),normal),0.,1.); float F=.045+.955*pow(1.-N,5.); outgoingLight+=(pow(max(r.rgb,0.),vec3(2.2))*(F*1.25+.05)-reflectedLight.indirectSpecular*r.a*.92-outgoingLight*r.a*.22)*uRefA*gFilm*mix(.62,1.,gPud); outgoingLight=max(outgoingLight,vec3(0.)); }\n#include <opaque_fragment>`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gGlow;');
    };
    const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 0; o.frustumCulled = false; this.w.scene.add(o); this.rows.push({ g, cols, by: 's', at: f.s });
  }

  /** How much the outside of a bend is trap (gravel or paint) at a point, 0..1. */
  private trapAt(s: number, side: number): number { const t = this.track; let k = 0; for (let q = -40; q <= 30; q += 10) k = Math.max(k, -side * t.read(t.k, s + q)); return smooth(0.003, 0.009, k); }

  private verges(): void {
    const t = this.track, f = this.fine, l = this.look, grass = tex(this.game, t.def.id === 'copper' ? 'ps-gravel' : 'ps-grass', { repeat: true, aniso: 4 }), grit = tex(this.game, t.def.trap === 'tarmac' ? 'ps-asphalt' : 'ps-gravel', { repeat: true, aniso: 4 });
    const m = new THREE.MeshLambertMaterial({ side: THREE.FrontSide }), [ka, kb] = l.kerb.map((c) => new THREE.Color(c)), street = t.def.id === 'lantern'; owns(m, grass, grit);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uG: { value: grass }, uP: { value: grit }, uKa: { value: ka }, uKb: { value: kb }, uGt: { value: rgb(l.grass) }, uRun: { value: new THREE.Color(l.run) }, uWet: this.u.uWet, uTar: { value: t.def.trap === 'tarmac' ? 1 : 0 }, uStreet: { value: street ? 1 : 0 } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aV; varying vec4 vV; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvV=aV; vW=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vV; varying vec3 vW; uniform sampler2D uG,uP; uniform vec3 uKa,uKb,uGt,uRun; uniform float uWet,uTar,uStreet;`)
        .replace('#include <map_fragment>', `float s=vV.x,e=vV.y,kb=vV.z,tr=vV.w; vec3 g1=texture2D(uG,vW.xz*.23).rgb,g2=texture2D(uG,vW.zx*.031).rgb; float mow=.93+.14*step(.5,fract(s/14.)); vec3 gr=mix(g1,g2,.35); gr=uGt*mix(vec3(dot(gr,vec3(.3,.6,.1))),gr,.80)*1.5*mow; vec3 p1=texture2D(uP,vW.xz*.27).rgb,p2=texture2D(uP,vW.zx*.043).rgb;
        vec3 pit=uTar>.5? uRun*(.55+.5*p1.g)*(.7+.55*p2.g)*1.25 : p1*(.72+.5*p2.g)*vec3(1.02,.98,.90);
        if(uTar>.5){ float st=step(.5,fract((s+e*1.4)/9.)); pit=mix(pit,mix(uKa*.55,vec3(.75),.12)*(.6+.5*p1.g),st*.55*smoothstep(1.4,1.6,e)*(1.-uStreet)); }
        float edge=e-1.9-(p2.g-.5)*2.6*(1.-uTar); float mt=clamp(tr*1.6-.25,0.,1.)*smoothstep(0.,.35,edge); mt=max(mt,uStreet); vec3 col=mix(gr,pit,mt);
        float kw=1.2*step(.12,kb); float w=fwidth(e)+1e-4; float on=clamp((kw-e)/w+.5,0.,1.)*step(.05,kw); float fs=fwidth(s)/2.6; float ph=abs(fract(s/5.2)-.5)*2.; float st=clamp((ph-.5)/(fs*1.2+.02)+.5,0.,1.); vec3 kc=mix(uKa,uKb,st)*(.72+.34*p1.g); col=mix(col,kc,on);
        col*=mix(1.,.64,clamp(uWet/.3,0.,1.)); diffuseColor.rgb*=col;`);
    };
    for (const side of [1, -1]) {
      const wall = side > 0 ? t.wallL : t.wallR, kerb = side > 0 ? t.kerbL : t.kerbR, room = side > 0 ? t.roomL : t.roomR, cols = 7, rows = f.n + 1, pos = new Float32Array(rows * cols * 3), at = new Float32Array(rows * cols * 4);
      for (let i = 0; i < rows; i++) {
        const s = f.s[i], w = t.read(wall, s) - t.hw, k = t.read(kerb, s), tr = this.trapAt(s, side), ext = clamp(t.read(room, s) - t.hw - w - 0.4, 0.3, 9), es = [0, 0.6, 1.2, Math.min(2.6, w), w, w + ext, w + ext + 0.4], ys = [0, 0.055 * smooth(0.1, 0.6, k), 0.015, 0, 0, 0, -2.4];
        for (let j = 0; j < cols; j++) { const q = i * cols + j, d = side * (t.hw + es[j]); pos[q * 3] = f.x[i] + f.cx[i] * d; pos[q * 3 + 1] = f.y[i] + ys[j]; pos[q * 3 + 2] = f.z[i] + f.cz[i] * d; at[q * 4] = s; at[q * 4 + 1] = es[j]; at[q * 4 + 2] = k; at[q * 4 + 3] = tr; }
      }
      const g = strip(rows, cols, pos, side > 0); g.setAttribute('aV', new THREE.BufferAttribute(at, 4)); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 1; o.frustumCulled = false; this.w.scene.add(o); this.rows.push({ g, cols, by: 's', at: f.s });
    }
  }

  // ---------------------------------------------------------------- barriers

  private barriers(): void {
    const t = this.track, f = this.fine, street = t.def.id === 'lantern' || t.def.id === 'harbor', l = this.look, kc = '#' + new THREE.Color(l.kerb[0]).getHexString();
    // upper half: steel rail on posts (or concrete in the streets); lower half: blocks outside the bends
    const map = paint(512, 256, (c) => {
      if (street) { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#d9dadd'); g.addColorStop(0.2, '#b7babf'); g.addColorStop(1, '#8b8f96'); c.fillStyle = g; c.fillRect(0, 0, 512, 128); c.fillStyle = '#6d7178'; c.fillRect(0, 0, 3, 128); c.fillRect(256, 0, 3, 128); c.fillStyle = 'rgba(0,0,0,.10)'; for (let i = 0; i < 60; i++) c.fillRect((i * 97) % 512, 20 + ((i * 53) % 100), 14, 3); }
      else { c.fillStyle = '#4c5258'; c.fillRect(0, 0, 512, 128); for (const y of [6, 48, 90]) { const g = c.createLinearGradient(0, y, 0, y + 34); g.addColorStop(0, '#eef1f4'); g.addColorStop(0.35, '#a9b0b7'); g.addColorStop(0.5, '#737b84'); g.addColorStop(0.65, '#c6ccd2'); g.addColorStop(1, '#878f97'); c.fillStyle = g; c.fillRect(0, y, 512, 34); } c.fillStyle = '#5d646c'; for (let x = 0; x < 512; x += 128) c.fillRect(x, 0, 10, 128); }
      for (let i = 0; i < 4; i++) { const x = i * 128, g = c.createLinearGradient(x, 0, x + 128, 0), b = i % 2 ? '#f2f2f0' : kc; g.addColorStop(0, '#00000055'); g.addColorStop(0.06, '#00000000'); g.addColorStop(0.94, '#00000000'); g.addColorStop(1, '#00000055'); c.fillStyle = b; c.fillRect(x, 128, 128, 128); c.fillStyle = g; c.fillRect(x, 128, 128, 128); c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x, 170, 128, 3); c.fillRect(x, 212, 128, 3); }
    }, { repeat: true, aniso: 4 });
    const mesh = paint(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.strokeStyle = 'rgba(176,184,194,.9)'; c.lineWidth = 2; for (let i = -128; i < 256; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 128, 128); c.moveTo(i + 128, 0); c.lineTo(i, 128); c.stroke(); } c.fillStyle = 'rgba(120,128,138,1)'; c.fillRect(0, 0, 5, 128); c.fillRect(0, 0, 128, 3); }, { repeat: true, aniso: 4 });
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], fp: number[] = [], fu: number[] = [], fi: number[] = [], H = 0.98;
    const quad = (P: number[], U: number[], I: number[], a: number[], b: number[], y0: number, y1: number, u0: number, u1: number, v0: number, v1: number): void => { const q = P.length / 3; P.push(a[0], a[1] + y0, a[2], b[0], b[1] + y0, b[2], a[0], a[1] + y1, a[2], b[0], b[1] + y1, b[2]); U.push(u0, v0, u1, v0, u0, v1, u1, v1); I.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); };
    for (const side of [1, -1]) {
      const wall = side > 0 ? t.wallL : t.wallR, room = side > 0 ? t.roomL : t.roomR;
      for (let i = 0; i < f.n; i += 2) {
        const s = f.s[i], ds = t.diff(0, s), pitSide = side === t.def.pit, open = pitSide && ((ds > -PIT_IN && ds < -PIT_IN + 104) || (ds > PIT_OUT - 100 && ds < PIT_OUT + 4)); if (open) continue;
        const P = (j: number, off: number): number[] => { const d = side * (t.read(wall, f.s[j]) + off); return [f.x[j] + f.cx[j] * d, f.y[j], f.z[j] + f.cz[j] * d]; };
        const a = P(i, 0.12), b = P(i + 2, 0.12), a2 = P(i, 0.5), b2 = P(i + 2, 0.5), blocks = this.trapAt(s, side) > 0.75 && !pitSide, v0 = blocks ? 0 : 0.5, v1 = v0 + 0.5, u = s / 8, u2 = (s + 4) / 8;
        const [p, q, p2, q2] = side > 0 ? [b, a, b2, a2] : [a, b, a2, b2], [ua, ub] = side > 0 ? [u2, u] : [u, u2];
        quad(pos, uv, idx, p, q, 0, H, ua, ub, v0, v1);
        // top and back
        { const k = pos.length / 3; pos.push(p[0], p[1] + H, p[2], q[0], q[1] + H, q[2], p2[0], p2[1] + H, p2[2], q2[0], q2[1] + H, q2[2]); const v = blocks ? 0.47 : 0.985; uv.push(ua, v, ub, v, ua, v, ub, v); idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
        quad(pos, uv, idx, q2, p2, 0, H, ub, ua, v0, v1);
        const near = t.read(room, s) < 60, bend = this.trapAt(s, side) > 0.3; if (street || bend || (ds > -420 && ds < 300 && !pitSide) || near) quad(fp, fu, fi, p2, q2, H - 0.1, 3.5, ua * 2, ub * 2, 0, 1);
      }
    }
    const mk = (P: number[], U: number[], I: number[], m: THREE.Material): THREE.Mesh => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.frustumCulled = false; this.w.scene.add(o); return o; };
    const o = mk(pos, uv, idx, new THREE.MeshLambertMaterial({ map })); o.receiveShadow = true; o.layers.enable(MIRRORED);
    if (fp.length) { const q = mk(fp, fu, fi, new THREE.MeshLambertMaterial({ map: mesh, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.75 })); q.renderOrder = 20; }
  }

  update(dt: number): void { this.u.uTime.value += dt; }
}
