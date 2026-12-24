// Purple Sector: each circuit's own sights, built from simple solids: cabins and a big wheel in the
// pines, a harbour of yachts and hotels, red rock and balloons, a lit city, alpine huts and a cable
// car, windmills, containers and cranes, a glass palace in the park. And the Ayvago airship.
import Phaser from 'phaser';
import { THREE, type World3D } from '@core/three';
import { TAU, clamp } from './defs';
import type { Land } from './land';
import type { Look } from './looks';
import { paint } from './kit';
import type { Mason, Spot } from './mason';
import type { Track } from './track';

export interface SightCtx {
  m: Mason; track: Track; land: Land; look: Look; rnd: () => number; world: World3D; game: Phaser.Game;
  keep(x: number, z: number, r: number): void; spin(o: THREE.Object3D, axis: 'x' | 'y' | 'z', v: number): void; drift(f: (t: number) => void): void; spot(s: number, d: number, turn?: number): Spot;
}
type Ctx = SightCtx & { free: (n: number, r: number, d0: number, d1: number, o?: { flat?: number; fromSea?: boolean; tries?: number }) => Spot[]; taken: { x: number; z: number; r: number }[] };

export function sights(c0: SightCtx): void {
  const { land: L, track: t, rnd } = c0, taken: Ctx['taken'] = [];
  // the pit building and the stands are in the way already: they called keep() before
  const free: Ctx['free'] = (n, r, d0, d1, o = {}) => {
    const out: Spot[] = [];
    for (let k = 0; k < (o.tries ?? 500) && out.length < n; k++) {
      const s = rnd() * t.len, side = rnd() < 0.5 ? 1 : -1, d = d0 + rnd() * (d1 - d0), p = t.point(s, side * d);
      if (L.distance(p.x, p.z) < d0 * 0.97 || L.behind(p.x, p.z) < r + 5) continue;
      const y = L.height(p.x, p.z); if (L.sea !== null && y < L.sea + 1.4) continue;
      const rise = Math.max(Math.abs(L.height(p.x + r, p.z) - y), Math.abs(L.height(p.x - r, p.z) - y), Math.abs(L.height(p.x, p.z + r) - y), Math.abs(L.height(p.x, p.z - r) - y)); if (rise > (o.flat ?? 3)) continue;
      if (t.inPitZone(s) && side === t.def.pit && d < t.hw + 60) continue;
      if (taken.some((q) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < (q.r + r) ** 2)) continue;
      taken.push({ x: p.x, z: p.z, r }); c0.keep(p.x, p.z, r + 3); out.push({ x: p.x, y, z: p.z, h: t.heading(s) + (side > 0 ? -Math.PI / 2 : Math.PI / 2) });
    }
    return out;
  };
  const c: Ctx = { ...c0, free, taken };
  ({ pinewood, saltwind, copper, lantern, highmoor, tulip, harbor, crown })[t.def.id](c);
  airship(c);
}

const C = (n: number): THREE.Color => new THREE.Color(n);
/** A gable roof over a box of L (along the ridge) by W. */
function roof(m: Mason, at: Spot, l: number, w: number, y: number, L: number, W: number, H: number, col: number, wall: number): void {
  const a = L / 2 + 0.5, b = W / 2 + 0.7, e = 0.35;
  m.sheet('flat', at, [[l + a, w + b, y - e], [l - a, w + b, y - e], [l - a, w, y + H], [l + a, w, y + H]], col); m.sheet('flat', at, [[l - a, w - b, y - e], [l + a, w - b, y - e], [l + a, w, y + H], [l - a, w, y + H]], col);
  for (const k of [1, -1]) m.face('flat', at, k > 0 ? [[l + L / 2, w - W / 2, y], [l + L / 2, w + W / 2, y], [l + L / 2, w, y + H - 0.2], [l + L / 2, w, y + H - 0.2]] : [[l - L / 2, w + W / 2, y], [l - L / 2, w - W / 2, y], [l - L / 2, w, y + H - 0.2], [l - L / 2, w, y + H - 0.2]], wall);
}
function cabin(m: Mason, at: Spot, s: number, wall: number, top: number, trim = 0xf3ead6): void {
  m.box(at, 0, 0, -1.5, 8 * s, 6 * s, 1.5 + 3 * s, wall); roof(m, at, 0, 0, 3 * s, 8 * s, 6 * s, 2.6 * s, top, wall);
  for (const [l, w] of [[4.02, 1.4], [4.02, -1.4], [-4.02, 0]] as const) m.box(at, l * s, w * s, 1.1 * s, 0.12, 1.1 * s, 1.1 * s, 0x33424f, { top: trim }); for (const l of [-2.2, 2.2]) for (const w of [3.02, -3.02]) m.box(at, l * s, w * s, 1.1 * s, 1.1 * s, 0.12, 1.1 * s, 0x33424f, { top: trim }); m.box(at, 1.5 * s, 1.4 * s, 4 * s, 0.7 * s, 0.7 * s, 2.2 * s, 0x8c7a6a);
}
function mesh(c: Ctx, build: (m: { add: (g: THREE.BufferGeometry, col: number) => void }) => void): THREE.Mesh {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], add = (g0: THREE.BufferGeometry, k: number): void => { const g = g0.index ? g0.toNonIndexed() : g0, q = C(k), p = g.getAttribute('position'), n = g.getAttribute('normal'); for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(q.r, q.g, q.b); } };
  build({ add }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); c.world.scene.add(o); return o;
}
const bx = (l: number, h: number, w: number, x = 0, y = 0, z = 0): THREE.BufferGeometry => new THREE.BoxGeometry(l, h, w).translate(x, y, z);

/** A big wheel that turns slowly; lit at night. */
function bigWheel(c: Ctx, at: Spot, R: number, col: number, lit = false): void {
  const y = at.y + R + 5, o = mesh(c, ({ add }) => { for (const z of [-1.4, 1.4]) { add(new THREE.TorusGeometry(R, 0.28, 6, 40).translate(0, 0, z), col); add(new THREE.TorusGeometry(R * 0.72, 0.16, 5, 32).translate(0, 0, z), 0xe9edf2); for (let i = 0; i < 16; i++) { const g = bx(R, 0.16, 0.16, R / 2, 0, z); g.rotateZ((i / 16) * TAU); add(g, 0xe9edf2); } } for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; add(new THREE.SphereGeometry(1.25, 8, 6).scale(1, 1.1, 1).translate(Math.cos(a) * R, Math.sin(a) * R, 0), [0xf2b90f, 0x8a3ff0, 0x2bb673, 0xe2553d][i % 4]); } });
  o.position.set(at.x, y, at.z); o.rotation.order = 'YXZ'; o.rotation.y = at.h + 0.5; o.castShadow = true; if (lit) { (o.material as THREE.MeshLambertMaterial).emissive.set(0x554466); }
  c.spin(o, 'z', 0.05); const q: Spot = { ...at, h: at.h + 0.5 }; for (const l of [-2.6, 2.6]) { c.m.beam(q, [l, R * 0.45, -2], [l * 0.6, 0, R + 5], 0.6, 0xc9ced6); c.m.beam(q, [l, -R * 0.45, -2], [l * 0.6, 0, R + 5], 0.6, 0xc9ced6); } c.m.box(q, 0, 0, -1, 10, 8, 1.6, 0x8d939c);
}

function pinewood(c: Ctx): void {
  const [w] = c.free(1, 26, 70, 150, { flat: 7 }); if (w) bigWheel(c, w, 22, 0xe2553d);
  for (const s of c.free(16, 8, 34, 130, { flat: 3 })) cabin(c.m, s, 0.9 + c.rnd() * 0.5, [0x8a5a38, 0x9d6b43, 0x6f4a30][Math.floor(c.rnd() * 3)], [0x4a5a4a, 0x7d3a2c, 0x3d4a58][Math.floor(c.rnd() * 3)]);
  // log piles and a lookout tower
  for (const s of c.free(6, 5, 30, 90)) for (let i = 0; i < 6; i++) { const r = i < 3 ? 0 : i < 5 ? 1 : 2, k = i < 3 ? i - 1 : i < 5 ? i - 3.5 : 0; c.m.beam(s, [-3, k * 0.9, 0.4 + r * 0.8], [3, k * 0.9, 0.4 + r * 0.8], 0.8, 0x9a6f45); }
  for (const s of c.free(2, 6, 40, 120, { flat: 6 })) { for (const [l, w2] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) c.m.beam(s, [l * 2.6, w2 * 2.6, -1], [l * 1.6, w2 * 1.6, 15], 0.35, 0x7a5233); c.m.box(s, 0, 0, 15, 5, 5, 0.3, 0x8a5a38); c.m.box(s, 0, 0, 15.3, 3.6, 3.6, 2.2, 0x9d6b43); roof(c.m, s, 0, 0, 17.5, 4.4, 4.4, 1.6, 0x4a5a4a, 0x9d6b43); }
  tents(c, 10);
}

/** Bright tents and campers of the fans. */
function tents(c: Ctx, n: number): void {
  const cols = [0xf2b90f, 0x2f8fd0, 0xe2553d, 0x8a3ff0, 0x2bb673, 0xf4f1ec];
  for (const s of c.free(n, 9, 34, 95, { flat: 2.4 })) for (let i = 0; i < 4; i++) { const l = (i % 2) * 7 - 3.5, w = Math.floor(i / 2) * 7 - 3.5, k = cols[Math.floor(c.rnd() * 6)]; if (c.rnd() < 0.65) roof(c.m, s, l, w, 0.3, 3.4, 2.6, 1.9, k, k); else { c.m.box(s, l, w, 0.5, 5.2, 2.2, 2.2, 0xf1f2f4); c.m.box(s, l, w, 1.2, 5.25, 2.25, 0.4, k); c.m.box(s, l + 1.4, w, 1.7, 1.4, 2.3, 0.6, 0x33424f); for (const q of [-1.6, 1.6]) c.m.box(s, l + q, w, 0, 0.7, 2.0, 0.6, 0x24272d); } }
}

function saltwind(c: Ctx): void {
  const { m, land: L, rnd } = c, sea = L.sea!;
  // white hotels along the hills
  for (const s of c.free(16, 15, 58, 200, { flat: 7, tries: 900 })) { const f = 4 + Math.floor(rnd() * 5), l = 18 + rnd() * 12, w = 11, u = [0, 0.75][Math.floor(rnd() * 2)]; m.box(s, 0, 0, -5, l, w, 5 + f * 3.3, 0xffffff, { lay: 'house', uvW: 100, uvH: 53, u0: u, top: 0xf1ede2, low: 1 }); m.box(s, 0, 0, f * 3.3, l + 1, w + 1, 0.5, 0xf6f2e8); if (rnd() < 0.5) m.box(s, l * 0.2, 0, f * 3.3 + 0.5, l * 0.4, w * 0.6, 2.8, 0xf1ede2); }
  // yachts at anchor and sails out at sea
  const yacht = (x: number, z: number, k: number, h: number): void => { const s: Spot = { x, y: sea - 0.2, z, h }; m.sheet('flat', s, [[8 * k, 0, 1.6 * k], [-7 * k, 2 * k, 1.5 * k], [-7 * k, 1.5 * k, -0.4], [6 * k, 0, -0.4]], 0xffffff); m.sheet('flat', s, [[8 * k, 0, 1.6 * k], [-7 * k, -2 * k, 1.5 * k], [-7 * k, -1.5 * k, -0.4], [6 * k, 0, -0.4]], 0xffffff); m.sheet('flat', s, [[-7 * k, 2 * k, 1.5 * k], [-7 * k, -2 * k, 1.5 * k], [-7 * k, -1.5 * k, -0.4], [-7 * k, 1.5 * k, -0.4]], 0xe9edf2); m.sheet('flat', s, [[8 * k, 0, 1.6 * k], [-7 * k, 2 * k, 1.5 * k], [-7 * k, -2 * k, 1.5 * k], [8 * k, 0, 1.6 * k]], 0xcaa77a); m.box(s, -1.6 * k, 0, 1.5 * k, 7 * k, 2.6 * k, 1.3 * k, 0xf7f8fa); m.box(s, -1.4 * k, 0, 1.9 * k, 6 * k, 2.66 * k, 0.5 * k, 0x24364a); m.box(s, -2.6 * k, 0, 2.8 * k, 4 * k, 2.2 * k, 1 * k, 0xf7f8fa); };
  const sail = (x: number, z: number, k: number, col: number): void => { const s: Spot = { x, y: sea, z, h: rnd() * 6.28 }; m.box(s, 0, 0, -0.2, 6 * k, 1.6 * k, 1 * k, 0xf7f8fa); m.tube(s, 0.3, 0, 0.5, 0.08, 0.05, 10 * k, 0xcfd4da, 5, false); for (const f of [0]) { const p = [[0.2, f, 1.4 * k], [-3 * k, f, 1.4 * k], [0.2, f, 10 * k], [0.2, f, 10 * k]], q = [[0.6, f, 1.4 * k], [3 * k, f, 1.2 * k], [0.4, f, 9 * k], [0.4, f, 9 * k]]; m.sheet('flat', s, p, 0xffffff); m.sheet('flat', s, q, col); } };
  for (let i = 0; i < 26; i++) { const x = -640 + rnd() * 1200, z = -75 - rnd() * 60; if (L.height(x, z) < sea - 1.5) yacht(x, z, 0.8 + rnd() * 0.9, rnd() * 6.28); }
  for (let i = 0; i < 14; i++) sail(-900 + rnd() * 1800, -190 - rnd() * 420, 1 + rnd() * 0.6, [0xe2553d, 0x2f8fd0, 0xf2b90f, 0x8a3ff0][i % 4]);
  // umbrellas on the beach and a striped lighthouse
  for (let i = 0; i < 130; i++) { const x = -620 + rnd() * 1080, z = -8 - rnd() * 50, y = L.height(x, z); if (y < sea + 0.5 || y > sea + 5 || L.behind(x, z) < 6) continue; const s: Spot = { x, y, z, h: rnd() * 6 }; m.tube(s, 0, 0, 0, 0.05, 0.05, 2.1, 0xf4f1ec, 4, false); m.tube(s, 0, 0, 1.9, 1.5, 0.05, 0.7, [0xe2553d, 0xf2b90f, 0x2f8fd0, 0xffffff][i % 4], 8, false); m.box(s, 1.4, 0.3, 0, 1.8, 0.6, 0.35, 0xf4f1ec); }
  let best = { x: 520, z: -40, d: 1e9 }; for (let x = 420; x < 640; x += 10) for (let z = -70; z < 10; z += 6) { const y = L.height(x, z), d = Math.abs(y - sea - 1.5) + Math.abs(x - 560) * 0.02; if (d < best.d && L.behind(x, z) > 24) best = { x, z, d }; }
  const lh: Spot = { x: best.x, y: L.height(best.x, best.z) - 1, z: best.z, h: 0 }; for (let i = 0; i < 5; i++) m.tube(lh, 0, 0, i * 4.4, 3 - i * 0.28, 2.72 - i * 0.28, 4.4, i % 2 ? 0xf5f3ee : 0xd8352f, 14, false); m.tube(lh, 0, 0, 22, 2.4, 2.4, 0.4, 0x33383f, 14); m.tube(lh, 0, 0, 22.4, 1.2, 1.2, 2.4, 0xfff2b8, 10, false); m.tube(lh, 0, 0, 24.8, 1.6, 0.1, 1.6, 0xd8352f, 12, false); c.keep(lh.x, lh.z, 12);
}

function copper(c: Ctx): void {
  const { m, rnd, land: L } = c;
  // pillars of red rock: many thin layers, each a little wider or narrower than the last
  const lay = [0xb87552, 0xc4835e, 0xa9684a, 0xcd9069, 0xb06f4f];
  for (const s of c.free(34, 12, 36, 260, { flat: 9, tries: 900 })) { let y = -3, r = 5 + rnd() * 7; const H = 14 + rnd() * 24, h0 = rnd() * 6; let k = 0; while (y < H) { const h = 1.4 + rnd() * 2.6, r2 = clamp(r * (0.90 + rnd() * 0.18), 3.2, 13); m.tube({ ...s, h: h0 + k * 0.12 }, 0, 0, y, r, r2, h, lay[k % 5], 11); m.tube({ ...s, h: h0 + k * 0.12 }, 0, 0, y + h - 0.25, r2 + 0.45, r2 + 0.3, 0.5, lay[(k + 3) % 5], 11); y += h; r = r2 * (0.94 + rnd() * 0.08); k++; } m.tube({ ...s, h: h0 }, 0, 0, y, r * 1.25, r * 0.9, 1.6, lay[1], 11); }
  // an arch of stone
  for (const s of c.free(2, 22, 45, 150, { flat: 9 })) { const N = 22; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI, b2 = ((i + 1.15) / N) * Math.PI, R = 15, w = 6.6 - Math.sin(a) * 2.6 + Math.sin(i * 2.1) * 0.5; m.beam(s, [Math.sin(i * 1.3) * 0.3, Math.cos(a) * R, Math.sin(a) * 17 - 2], [Math.sin(i * 1.3 + 1.3) * 0.3, Math.cos(b2) * R, Math.sin(b2) * 17 - 2], w, lay[i % 5]); } }
  // cactus-like columns by the road
  for (const s of c.free(40, 2, 24, 80, { flat: 2, tries: 900 })) { const h = 2.4 + rnd() * 2, g = 0x5f7d4a; m.tube(s, 0, 0, -0.3, 0.34, 0.3, h, g, 7); if (rnd() < 0.7) { m.beam(s, [0, 0, h * 0.45], [0, 0.9, h * 0.5], 0.34, g); m.tube(s, 0, 0.9, h * 0.45, 0.24, 0.2, h * 0.4, g, 6); } if (rnd() < 0.5) { m.beam(s, [0, 0, h * 0.3], [0, -0.8, h * 0.36], 0.32, g); m.tube(s, 0, -0.8, h * 0.32, 0.22, 0.18, h * 0.36, g, 6); } }
  balloons(c, 9); tents(c, 7); void L;
}
function balloons(c: Ctx, n: number): void {
  const t = c.track; let cx = 0, cz = 0; for (let i = 0; i < t.n; i++) { cx += t.x[i] / t.n; cz += t.z[i] / t.n; }
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + c.rnd(), R = 200 + c.rnd() * 380, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R, y = 75 + c.rnd() * 90, k = [[0xe2553d, 0xf7e3b0], [0x8a3ff0, 0xf2b90f], [0x2f8fd0, 0xffffff], [0x2bb673, 0xf7e3b0]][i % 4]; const o = mesh(c, ({ add }) => { for (let q = 0; q < 10; q++) { const pts = [[0.05, 9], [3.6, 8.2], [6, 5.6], [6.9, 2.2], [6.2, -1.6], [4, -5.4], [1.6, -8.2]].map(([r, h]) => new THREE.Vector2(r, h)).reverse(); add(new THREE.LatheGeometry(pts, 2, (q / 10) * TAU, TAU / 10), k[q & 1]); } add(bx(1.5, 1.2, 1.5, 0, -11.2, 0), 0x9a6f45); for (const [p, q] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) add(bx(0.08, 2.6, 0.08, p * 0.7, -9.5, q * 0.7), 0x6b5a48); }); o.position.set(x, y, z); c.drift((time) => { o.position.y = y + Math.sin(time * 0.25 + i) * 3; o.position.x = x + Math.sin(time * 0.05 + i * 2) * 12; }); }
}

function lantern(c: Ctx): void {
  const { m, track: t, land: L, rnd } = c;
  // towers in blocks along the streets: they stand wherever there is room
  const put = (s: Spot, W: number, D: number, H: number): void => { const u = Math.floor(rnd() * 4) * 0.25; m.box(s, 0, 0, -3, D, W, H + 3, 0xb9b6cc, { lay: 'house', uvW: 26 * 4, uvH: 52, u0: u, top: 0x2b2836, low: 1 }); if (H > 40 && rnd() < 0.6) { m.tube(s, 0, 0, H, 0.3, 0.05, 12, 0x565263, 5, false); m.box(s, 0, 0, H + 11.6, 0.8, 0.8, 0.8, 0xff3040, { lay: 'glow' }); } if (rnd() < 0.35) m.box(s, 0, 0, H - 1.6, D + 0.3, W + 0.3, 0.6, [0xff4f8a, 0x7df9ff, 0xffc24a, 0xb06bff][Math.floor(rnd() * 4)], { lay: 'glow' }); };
  for (let row = 0; row < 3; row++) for (let s = 0; s < t.len; s += 24 + row * 6) for (const side of [1, -1]) { const w = t.read(side > 0 ? t.wallL : t.wallR, s), D = 14 + rnd() * 6, W = 15 + rnd() * 7 + row * 4, d = w + 9 + D / 2 + row * 30 + rnd() * 4, p = t.point(s, side * d); if (rnd() < 0.12 + row * 0.1) continue; const near = Math.hypot(W, D) / 2; if (L.behind(p.x, p.z) < near + 2.5) continue; if (t.inPitZone(s) && d < t.hw + 62 && side === t.def.pit) continue; if (t.inPitZone(s) && row === 0) continue; if (c.taken.some((q) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < (q.r + near * 0.82) ** 2)) continue; c.taken.push({ x: p.x, z: p.z, r: near * 0.8 }); c.keep(p.x, p.z, near + 2); put({ x: p.x, y: L.height(p.x, p.z), z: p.z, h: t.heading(s) + Math.PI / 2 }, W, D, 14 + rnd() ** 1.8 * (46 + row * 34)); }
  // strings of paper lanterns across the road
  for (let s = 260; s < t.len - 380; s += 62) { const a = t.read(t.wallL, s) + 1, b = t.read(t.wallR, s) + 1, q = c.spot(s, 0), H = 9.4; if (Math.abs(t.read(t.k, s)) > 0.03) continue; m.tube(q, 0, a, 0, 0.1, 0.08, H, 0x3a3748, 5, false); m.tube(q, 0, -b, 0, 0.1, 0.08, H, 0x3a3748, 5, false); const N = 9; for (let i = 0; i <= N; i++) { const k = i / N, w = a + (-b - a) * k, y = H - Math.sin(k * Math.PI) * 1.8; if (i < N) { const k2 = (i + 1) / N; m.beam(q, [0, w, y], [0, a + (-b - a) * k2, H - Math.sin(k2 * Math.PI) * 1.8], 0.05, 0x2a2735); } if (i > 0 && i < N) { const col = [0xff7a4a, 0xffc24a, 0xff5a7a][i % 3]; lantern3(m, q, w, y - 0.9, col); } } }
  const [w] = c.free(1, 26, 40, 160, { flat: 4, tries: 2000 }); if (w) bigWheel(c, w, 24, 0xff4f8a, true);
}
function lantern3(m: Mason, q: Spot, w: number, y: number, col: number): void { m.box(q, 0, w, y, 0.62, 0.62, 0.7, col, { lay: 'glow', low: 1.1 }); m.box(q, 0, w, y + 0.7, 0.36, 0.36, 0.12, 0x33241a); m.box(q, 0, w, y - 0.12, 0.36, 0.36, 0.12, 0x33241a); }

function highmoor(c: Ctx): void {
  const { m, rnd, land: L } = c;
  for (const s of c.free(22, 9, 34, 170, { flat: 5, tries: 900 })) { const k = 1 + rnd() * 0.5; m.box(s, 0, 0, -3, 9 * k, 7 * k, 3 + 2.6 * k, 0xefe9dc); m.box(s, 0, 0, 2.6 * k, 9.2 * k, 7.2 * k, 2 * k, 0x7a5233); roof(m, s, 0, 0, 4.6 * k, 9.6 * k, 8 * k, 2.6 * k, 0x4d3a2c, 0x7a5233); m.box(s, 4.9 * k, 0, 2.5 * k, 1, 7 * k, 0.8 * k, 0x9d6b43); for (const w of [-2, 0, 2]) m.box(s, 4.62 * k, w * k, 3.3 * k, 0.1, 1 * k, 0.9 * k, 0x33424f); }
  // a cable car over the valley
  const t = c.track; let cx = 0, cz = 0; for (let i = 0; i < t.n; i++) { cx += t.x[i] / t.n; cz += t.z[i] / t.n; } const A = { x: cx - 330, z: cz + 60 }, B = { x: cx + 560, z: cz - 330 }, N = 7, pt: number[][] = []; for (let i = 0; i <= N; i++) { const x = A.x + ((B.x - A.x) * i) / N, z = A.z + ((B.z - A.z) * i) / N; pt.push([x, L.height(x, z) + (L.behind(x, z) < 6 ? 46 : 34), z]); }
  const s0: Spot = { x: 0, y: 0, z: 0, h: 0 }; pt.forEach(([x, y, z], i) => { if (L.behind(x, z) > 6) { const g = L.height(x, z); m.tube({ x, y: g, z, h: 0 }, 0, 0, -2, 0.9, 0.5, y - g + 2, 0x9aa3ad, 8); m.box({ x, y: g, z, h: Math.atan2(B.x - A.x, B.z - A.z) }, 0, 0, y - g, 1, 5, 0.5, 0x7a828c); } if (i < N) { const [x2, y2, z2] = pt[i + 1]; for (const k of [-2, 2]) m.beam(s0, [z, x + k, y], [z2, x2 + k, y2], 0.12, 0x33383f); } });
  for (let k = 0; k < 6; k++) { const o = mesh(c, ({ add }) => { add(bx(2.6, 2.4, 2, 0, -4.4, 0), [0xe2553d, 0xf2b90f, 0x2f8fd0][k % 3]); add(bx(2.65, 0.9, 2.05, 0, -4, 0), 0x24364a); add(bx(0.14, 3.2, 0.14, 0, -1.6, 0), 0x55606b); }); c.drift((time) => { const q = (((k / 6 + time * 0.008) % 1) + 1) % 1, dir = k & 1, u = (dir ? 1 - q : q) * N, i = Math.min(N - 1, Math.floor(u)), f = u - i, a = pt[i], b = pt[i + 1]; o.position.set(a[0] + (b[0] - a[0]) * f + (dir ? 2 : -2), a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f); o.rotation.y = Math.atan2(B.x - A.x, B.z - A.z) + Math.PI / 2; }); }
  tents(c, 8);
}

function windmill(c: Ctx, s: Spot, k: number, body: number, cap: number): void {
  const { m } = c; m.box(s, 0, 0, -1, 9 * k, 9 * k, 3 * k, 0xb0603f); m.tube(s, 0, 0, 2 * k, 4.2 * k, 2.6 * k, 10 * k, body, 8); m.tube(s, 0, 0, 5 * k, 5.6 * k, 5.6 * k, 0.3 * k, 0xf3ead6, 8); m.tube(s, 0, 0, 12 * k, 2.8 * k, 0.6 * k, 2.8 * k, cap, 8); for (const a of [0, 1]) m.box(s, 3.4 * k - a, (a - 0.5) * 1.4 * k, 8 * k, 0.3, 0.8 * k, 1.2 * k, 0xf6f3ea);
  const o = mesh(c, ({ add }) => { for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU, g = [bx(0.3 * k, 9.5 * k, 0.25 * k, 0, 4.9 * k, 0), bx(1.7 * k, 7.6 * k, 0.06 * k, 1 * k, 5.6 * k, 0.05)]; g.forEach((q, j) => { q.rotateZ(a); add(q, j ? 0xf6efdc : 0x6b4a32); }); for (let j = 0; j < 6; j++) { const q = bx(1.7 * k, 0.12 * k, 0.12 * k, 1 * k, (2.2 + j * 1.35) * k, 0.1); q.rotateZ(a); add(q, 0x6b4a32); } } add(new THREE.CylinderGeometry(0.5 * k, 0.5 * k, 1.2 * k, 8).rotateX(Math.PI / 2), 0x3b2c20); });
  o.position.set(s.x + Math.sin(s.h) * 3.6 * k, s.y + 13 * k, s.z + Math.cos(s.h) * 3.6 * k); o.rotation.order = 'YXZ'; o.rotation.y = s.h; o.castShadow = true; c.spin(o, 'z', 0.5);
}
function tulip(c: Ctx): void {
  const { m, rnd } = c;
  for (const s of c.free(7, 13, 40, 150)) windmill(c, s, 1.1 + rnd() * 0.35, [0x6b4a32, 0xf1ede2, 0x3d5a4a][Math.floor(rnd() * 3)], 0x33291f);
  for (const s of c.free(16, 9, 40, 190)) { cabin(m, s, 1 + rnd() * 0.4, [0xb0603f, 0x9c4f38, 0xe9dcc0][Math.floor(rnd() * 3)], [0xc96a3a, 0x3f444c][Math.floor(rnd() * 2)]); }
  balloons(c, 4); tents(c, 6);
}

function harbor(c: Ctx): void {
  const { m, land: L, rnd, track: t } = c, sea = L.sea!, cols = [0xd8543a, 0x2f7fb8, 0x3f9a5f, 0xf0b429, 0x8b929b, 0x7a4fa8, 0xe8e6e0, 0x1f9aa0];
  const stack = (s: Spot, nl: number, nw: number, nh: number): void => { for (let i = 0; i < nl; i++) for (let j = 0; j < nw; j++) { const h = 1 + Math.floor(rnd() * nh); for (let k = 0; k < h; k++) { const col = cols[Math.floor(rnd() * cols.length)], l = (i - (nl - 1) / 2) * 12.6, w = (j - (nw - 1) / 2) * 2.7; m.box(s, l, w, k * 2.65 + (k ? 0 : -0.4), 12.2, 2.44, 2.6 + (k ? 0 : 0.4), col); m.box(s, l + 6.12, w, k * 2.65 + 0.2, 0.04, 2.1, 2.1, new THREE.Color(col).multiplyScalar(0.75).getHex()); } } };
  for (const s of c.free(46, 17, 34, 240, { flat: 2, tries: 1600 })) stack({ ...s, h: s.h + (rnd() < 0.5 ? 0 : Math.PI / 2) }, 1 + Math.floor(rnd() * 2), 2 + Math.floor(rnd() * 5), 5);
  for (const s of c.free(9, 26, 60, 240, { flat: 2, tries: 900 })) { m.box(s, 0, 0, -1, 40, 22, 10, [0x9aa7b2, 0xb8a58c, 0x7f8f86][Math.floor(rnd() * 3)]); roof(m, s, 0, 0, 9, 40, 22, 3.4, 0x6d7780, 0x9aa7b2); for (const l of [-12, 0, 12]) m.box(s, l, 11.05, 0, 7, 0.2, 6, 0x3d444d); }
  // gantry cranes and a ship along the quay behind the start straight
  const crane = (x: number, z: number, col: number): void => { const s: Spot = { x, y: Math.max(L.height(x, z), sea + 2.5), z, h: 0 }; for (const [l, w] of [[-9, -8], [-9, 8], [9, -8], [9, 8]]) m.beam(s, [l, w, -4], [l * 0.8, w * 0.8, 34], 1.3, col); for (const w of [-7, 7]) { m.beam(s, [-9, w, 14], [9, w, 14], 1, col); m.beam(s, [-8, w * 0.9, 27], [8, w * 0.9, 27], 1, col); } for (const w of [-3, 3]) m.beam(s, [-20, w, 35], [44, w, 35], 1.4, col); m.beam(s, [0, 0, 34], [0, 0, 52], 1.2, col); m.beam(s, [0, 0, 52], [40, 0, 35.5], 0.35, col); m.beam(s, [0, 0, 52], [-18, 0, 35.5], 0.35, col); m.box(s, -12, 0, 36, 8, 5, 4, 0xe8e6e0); m.box(s, 22, 0, 31, 3, 4, 3, 0x33383f); m.beam(s, [22, 0, 31], [22, 0, 18], 0.15, 0x22262c); };
  for (const x of [-520, -330, -120, 90, 300, 480]) if (L.behind(x, 440) > 24) crane(x, 440, rnd() < 0.5 ? 0xd8543a : 0x2f7fb8);
  const ship = (x: number, len: number, col: number): void => { const s: Spot = { x, y: sea, z: 500, h: Math.PI / 2 }, W = 24, D = 11; m.box(s, -len * 0.05, 0, -2, len * 0.86, W, D + 2, col); m.box(s, -len * 0.05, 0, -2, len * 0.865, W + 0.1, 4, 0x8a2c22); m.sheet('flat', s, [[len * 0.38, W / 2, -2], [len * 0.38, W / 2, D], [len * 0.52, 0, D + 2], [len * 0.46, 0, -2]], col); m.sheet('flat', s, [[len * 0.38, -W / 2, -2], [len * 0.38, -W / 2, D], [len * 0.52, 0, D + 2], [len * 0.46, 0, -2]], col); m.box(s, -len * 0.4, 0, D, 12, 20, 18, 0xf1f1ec); m.box(s, -len * 0.4 + 6.1, 0, D + 14, 0.2, 18, 2, 0x24364a); m.tube(s, -len * 0.46, 0, D + 8, 2.4, 2.2, 16, 0x2f7fb8, 10); for (let l = -len * 0.3; l < len * 0.32; l += 13) stack({ ...s, x: s.x + l, y: s.y + D }, 1, 8, 5); };
  ship(-250, 200, 0x27415c); ship(220, 180, 0x3b4a3f);
  void t; void clamp;
}

function crown(c: Ctx): void {
  const { m, rnd } = c;
  // a glass palace with a dome
  for (const s of c.free(1, 46, 62, 190, { flat: 9, tries: 3000 })) { m.box(s, 0, 0, -4, 24, 84, 5, 0xe6dcc6); for (const [w, W, H] of [[0, 30, 15], [-28, 26, 10], [28, 26, 10]]) { m.box(s, 0, w, 1, 20, W, H, 0x9cc7c4, { lay: 'glass' }); for (let q = -W / 2; q <= W / 2 + 0.1; q += W / 8) { m.box(s, 10.1, w + q, 1, 0.3, 0.35, H, 0xf4efe2); m.box(s, -10.1, w + q, 1, 0.3, 0.35, H, 0xf4efe2); } m.box(s, 0, w, 1 + H, 21, W + 1, 0.6, 0xf4efe2); } const rs = [[13, 0], [12.4, 4], [10, 8], [6, 11.4], [1, 13]]; for (let i = 0; i < 4; i++) m.tube(s, 0, 0, 16.6 + rs[i][1], rs[i][0], rs[i + 1][0], rs[i + 1][1] - rs[i][1], i % 2 ? 0x9cc7c4 : 0xb8dad6, 16, false); m.tube(s, 0, 0, 29.6, 0.6, 0.1, 6, 0xf2b90f, 6); }
  // bandstands, statues of nobody in particular (plain obelisks), park houses
  for (const s of c.free(5, 8, 36, 130, { flat: 3 })) { m.tube(s, 0, 0, -1, 5, 5, 1.8, 0xe6dcc6, 8); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; m.tube(s, Math.cos(a) * 4.2, Math.sin(a) * 4.2, 0.8, 0.14, 0.14, 3.6, 0xf4efe2, 6, false); } m.tube(s, 0, 0, 4.4, 5.2, 0.3, 2.6, 0x7a2f8f, 8); m.tube(s, 0, 0, 7, 0.2, 0.05, 1.2, 0xf2b90f, 6); }
  for (const s of c.free(5, 5, 34, 110, { flat: 3 })) { m.box(s, 0, 0, -1, 4, 4, 2.6, 0xd8cdb4); m.tube(s, 0, 0, 1.6, 1.1, 0.7, 11, 0xe6dcc6, 4); m.tube(s, 0, 0, 12.6, 0.7, 0, 1.4, 0xf2b90f, 4, false); }
  for (const s of c.free(10, 10, 60, 200, { flat: 4 })) cabin(m, s, 1.3, [0xe9dcc0, 0xc98f6a][Math.floor(rnd() * 2)], 0x5a4a55);
  const [w] = c.free(1, 24, 60, 190, { flat: 7 }); if (w) bigWheel(c, w, 20, 0x7a2f8f);
}

/** The studio's airship goes slowly round above the circuit. */
function airship(c: Ctx): void {
  const t = c.track; let cx = 0, cz = 0; for (let i = 0; i < t.n; i++) { cx += t.x[i] / t.n; cz += t.z[i] / t.n; }
  const logo = c.game.textures.get('ps-ayvago').getSourceImage() as HTMLImageElement, map = paint(1024, 256, (g, W, H) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#ffffff'); q.addColorStop(0.42, '#f4f0fb'); q.addColorStop(0.43, '#8a3ff0'); q.addColorStop(0.47, '#8a3ff0'); q.addColorStop(0.48, '#e9e4f3'); q.addColorStop(1, '#b9b2c9'); g.fillStyle = q; g.fillRect(0, 0, W, H); const k = Math.min(300 / logo.width, 84 / logo.height); for (const x of [W * 0.25, W * 0.75]) { g.fillStyle = '#1d1b22'; g.beginPath(); g.roundRect(x - 170, 118, 340, 92, 30); g.fill(); g.drawImage(logo, x - (logo.width * k) / 2, 164 - (logo.height * k) / 2, logo.width * k, logo.height * k); } });
  const g = new THREE.SphereGeometry(1, 40, 20).rotateY(Math.PI / 2); g.scale(9, 9, 26); const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, emissive: new THREE.Color(c.look.night ? 0x666070 : 0x101014), emissiveMap: map }));
  const fin = mesh(c, ({ add }) => { for (let i = 0; i < 4; i++) { const q = bx(0.5, 8, 7, 0, 8, -22); q.rotateZ((i / 4) * TAU + 0.785); add(q, 0x8a3ff0); } add(bx(3, 2.6, 9, 0, -10, 2), 0xf4f0fb); add(bx(3.05, 1, 7, 0, -9.6, 2.6), 0x24364a); }); const p = new THREE.Group(); p.add(o, fin); c.world.scene.add(p);
  c.drift((time) => { const a = time * 0.012 + 0.6; p.position.set(cx + Math.cos(a) * 330, 128 + Math.sin(time * 0.2) * 2, cz + Math.sin(a) * 330); p.rotation.y = -a; });
}
