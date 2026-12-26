// Purple Sector: where the people are: stands with real steps, seats, aisles and rails, grass banks
// behind the barriers of the bends, the crews of the pit lane and the marshals; who sits where and what
// each one wears. The drawing is crowd.ts (people) and flags.ts (flags).
import { THREE } from '@core/three';
import { TEAMS, seeded, smooth } from './defs';
import type { Fan, Role } from './crowd';
import { DESIGNS, type Flag } from './flags';
import { rgb, strip, sunDir } from './ground';
import type { Look } from './looks';
import type { Mason, Spot } from './mason';
import type { Track } from './track';

const C = (k: string | number): THREE.Color => new THREE.Color(k), GREY = C('#b9b6b2'), pale = (k: string | number, f = 0.80): THREE.Color => C(k).lerp(GREY, 0.16).multiplyScalar(f);
/** Everyday clothes (three in five) and the colours of the teams (the others). */
const TOPS = ['#f1f1ee', '#e4e6ea', '#23262d', '#1b1d22', '#2b3a5c', '#3d4a63', '#7d8590', '#a9b0b8', '#b33a34', '#c94f3d', '#3f6fae', '#6fa3cf', '#3c7a58', '#8aa77f', '#e2c36a', '#d98a3c', '#d7b9a0', '#8d6a9c', '#c98aa6', '#5a4a40'].map((k) => pale(k));
const LEGS = ['#2f3d5a', '#3a4b6d', '#22283a', '#1c1d22', '#4a4f58', '#7a6a55', '#a39478', '#596578', '#2b2d34'].map((k) => pale(k, 0.85)), HAIR = ['#17120f', '#241912', '#3a271a', '#5b3d25', '#8a653a', '#b9955c', '#77716c', '#0f0f12'].map((k) => C(k)), CAPS = [...TEAMS.map((x) => pale(x.main)), ...TEAMS.map((x) => pale(x.second)), pale('#f1f1ee'), pale('#17181c'), pale('#8a3ff0'), pale('#2b3a5c')];
const CAPPED = [1, 3, 5], TONES = [0, 0, 6, 1, 1, 2, 2, 3, 4, 5];

export class People {
  readonly groups: Fan[][] = []; readonly flags: Flag[] = []; /** Where umbrellas go up in the rain. */ readonly dry: { x: number; y: number; z: number; color: THREE.Color; turn: number }[] = [];
  constructor(readonly rnd: () => number, readonly low: boolean) {}
  private pick<T>(a: T[]): T { return a[Math.floor(this.rnd() * a.length)]; }
  /** One more spectator; `army`: the team this block shouts for. */
  fan(g: Fan[], at: { x: number; y: number; z: number; h: number; s: number }, role: Role, sun: number, army = -1): Fan {
    const r = this.rnd, fig = Math.floor(r() * 8), t = army >= 0 && r() < 0.34 ? army : r() < 0.16 ? Math.floor(r() * 6) : -1, tm = t >= 0 ? TEAMS[t] : null;
    const e: Fan = { ...at, h: at.h + (r() - 0.5) * 0.3, role, fig, seed: 0.0005 + r() * 0.999, sun, top: tm ? pale(r() < 0.75 ? tm.main : tm.second) : this.pick(TOPS), legs: this.pick(LEGS), hair: CAPPED.includes(fig) ? (tm && r() < 0.8 ? pale(r() < 0.5 ? tm.main : tm.second) : this.pick(CAPS)) : this.pick(HAIR), skin: this.pick(TONES) };
    g.push(e);
    if (role === 'flag') this.flags.push({ x: e.x, y: e.y, z: e.z, h: e.h, hand: true, design: tm && r() < 0.8 ? t : [DESIGNS.purple, DESIGNS.mor, DESIGNS.ayvago, DESIGNS.chequer, DESIGNS.slant, DESIGNS.sectors, DESIGNS.ring, DESIGNS.bolt, DESIGNS.bands, DESIGNS.go][Math.floor(r() * 10)], size: 0.62 + r() * 0.34, seed: e.seed, tall: 1.55 + r() * 0.7, sun });
    return e;
  }
  /** Every fourth of a group in the open brought an umbrella. */
  umbrellas(g: Fan[]): void { const r = this.rnd; for (const e of g) if ((e.role === 'sit' || e.role === 'stand') && r() < 0.27) this.dry.push({ x: e.x + Math.sin(e.h) * 0.08, y: e.y + (e.role === 'sit' ? 1.56 : 1.98), z: e.z + Math.cos(e.h) * 0.08, color: r() < 0.45 ? C('#1c1e24') : this.pick(CAPS), turn: r() * 6.28 }); }
  /** Someone at work: the crew's colours, a cap or ear defenders. */
  crew(g: Fan[], at: { x: number; y: number; z: number; h: number; s: number }, top: string, legs: string, hair: string, sun: number, perch = false): void { const r = this.rnd, fig = [0, 1, 3, 5, 1, 0][Math.floor(r() * 6)]; g.push({ ...at, h: at.h + (r() - 0.5) * 0.7, role: perch ? 'perch' : 'crew', fig: fig === 3 ? 1 : fig, seed: r(), sun, top: pale(top), legs: pale(legs, 0.7), hair: fig === 0 ? this.pick(HAIR) : pale(hair), skin: this.pick(TONES) }); }
  /** A flag on a pole. */
  pole(x: number, y: number, z: number, tall: number, size: number, design: number, sun = 1): void { this.flags.push({ x, y, z, h: 0, hand: false, design, size, seed: this.rnd(), tall, sun }); }
}

export interface Site { m: Mason; t: Track; look: Look; people: People; spot: (s: number, d: number) => Spot; wall: (s: number, side: number) => number; keep: (x: number, z: number, r: number) => void; ad: (i: number) => number[] }

/** The seats of a row: painted backs with gaps between them (alpha), one every 0.56 m. */
export function seatPicture(c: CanvasRenderingContext2D, w: number, h: number): void { c.clearRect(0, 0, w, h); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#cfd1d6'); g.addColorStop(0.54, '#8d9099'); g.addColorStop(1, '#f2f3f5'); c.fillStyle = g; c.beginPath(); c.roundRect(w * 0.08, h * 0.02, w * 0.84, h * 0.98, [w * 0.2, w * 0.2, 0, 0]); c.fill(); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(w * 0.36, h * 0.12, w * 0.28, h * 0.05); }

const ROWS = 8, DEEP = 0.7125, RISE = 0.45, PITCH = 0.56;
/** The stand's front wall is raised this much, so that its boards stand clear of the barrier before them. */
const LIFT = 0.8;
/** A stand from s0 to s1 on one side: `tiers` of eight rows, its people, a back, a roof. */
export function stand(k0: Site, s0: number, s1: number, side: number, tiers: number, roof: boolean, color: number | string, full: number): void {
  const { m, t, people, look } = k0, rnd = people.rnd; let off = 0; for (let s = s0; s <= s1; s += 4) off = Math.max(off, k0.wall(s, side)); off += 4.6;
  const deep = tiers * 6.4, mid = k0.spot((s0 + s1) / 2, 0), top = 2 + LIFT + tiers * 4.1, sn = Math.sin(mid.h), cs = Math.cos(mid.h), night = look.night;
  const L = (s: number, d: number, y: number): number[] => { const p = t.point(s, side * d), dx = p.x - mid.x, dz = p.z - mid.z; return [dx * sn + dz * cs, dx * cs - dz * sn, p.y + y - mid.y]; };
  const quad = (lay: string, a: number, b: number, d0: number, y0: number, d1: number, y1: number, col: number | string, uv?: number[], low = 1): void => { m.face(lay, mid, side < 0 ? [L(b, d0, y0), L(a, d0, y0), L(a, d1, y1), L(b, d1, y1)] : [L(a, d0, y0), L(b, d0, y0), L(b, d1, y1), L(a, d1, y1)], col, uv, low); };
  const rail = (a: number, b: number, d: number, y: number): void => { for (const h of [0.45, 0.72, 0.98]) quad('thin', a, b, d, y + h - 0.02, d, y + h + 0.025, 0xd9dde2); for (let s = a; s < b; s += 2.2) quad('thin', s, s + 0.06, d, y, d, y + 1, 0xc3c8cf); };
  // the sun on a seat: the roof and the back wall stand in its way
  const sd = sunDir(look), out = side * (sd.x * cs - sd.z * sn), ceil = top + (roof ? 4 : 0.8), lit = (d: number, y: number): number => { const h = (ceil - y) / Math.max(0.05, sd.y), x = d + out * h; return (roof && x > off - 1.5 && x < off + deep + 0.5) || (out > 0 && x > off + deep) ? 0.05 : 1; };
  const nb = Math.max(1, Math.round((s1 - s0) / 9)), bl = (s1 - s0) / nb, dark = 0x7d838c, tread = 0x9aa0a8, group: Fan[] = [], army = Math.floor(rnd() * 6);
  for (let i = 0; i < nb; i++) {
    const a = s0 + i * bl, b = a + bl;
    quad('flat', a, b, off - 0.1, -0.6, off - 0.1, LIFT - 0.4, 0x8b919a); quad('ads', a, b, off - 0.1, LIFT - 0.4, off - 0.1, LIFT + 1.7, 0xffffff, k0.ad(i + Math.round(s0)));
    for (let k = 0; k < tiers; k++) {
      const d0 = off + k * 6.4, y0 = 1.9 + LIFT + k * 4.1, fans = rnd() < 0.62 ? army : Math.floor(rnd() * 9) - 3;
      if (k) { quad('flat', a, b, d0, y0 - 0.95, d0, y0 - 0.5, dark); quad('flat', a, b, d0, y0 - 0.5, d0, y0, color); } else quad('flat', a, b, off - 0.1, LIFT + 1.7, off, y0, 0xc3c8cf);
      quad('flat', a, b, d0, y0, d0 + 0.7, y0, tread); rail(a, b, d0 + 0.05, y0);
      const seats = i % 2 ? color : 0xe9ebee;
      for (let r = 0; r < ROWS; r++) {
        const d = d0 + 0.7 + r * DEEP, y = y0 + r * RISE; if (r) quad('flat', a, b, d, y - RISE, d, y, dark, undefined, 0.8); quad('flat', a, b, d, y, d + DEEP, y, tread, undefined, 1);
        quad('flat', b - 0.62, b + 0.62, d - 0.012, y - 0.06, d - 0.012, y + 0.004, 0xe3bf3a); if (r) quad('flat', b - 0.6, b + 0.6, d - 0.28, y - RISE / 2, d, y - RISE / 2, 0xb7bcc4);
        const pa = t.point(a + 0.7, side * (d + 0.4)), pb = t.point(b - 0.7, side * (d + 0.4)), n = Math.floor(Math.hypot(pa.x - pb.x, pa.z - pb.z) / PITCH); if (n < 1) continue;
        quad('seats', a + 0.7, b - 0.7, d + 0.36, y + 0.42, d + 0.60, y + 0.42, seats, [0, 0.05, n, 0.45]); quad('seats', a + 0.7, b - 0.7, d + 0.60, y + 0.42, d + 0.69, y + 0.82, seats, [0, 0.5, n, 1]);
        const sun = lit(d + 0.4, y + 1.1); for (let q = 0; q < n; q++) {
          if (rnd() > full * (0.86 + 0.16 * Math.sin(a * 0.31 + q * 0.5 + r * 0.9 + k))) continue; const s = a + 0.7 + ((q + 0.5) / n) * (bl - 1.4), p = t.point(s, side * (d + 0.34)), w = rnd();
          people.fan(group, { x: p.x, y: p.y + y, z: p.z, h: t.heading(s) - side * (Math.PI / 2), s }, w < (people.low ? 0.008 : 0.016) ? 'flag' : w < 0.2 ? 'fan' : 'sit', sun, fans);
        }
      }
      for (let q = 0; q < 2; q++) if (rnd() < 0.7 * full) { const s = a + rnd() * bl, p = t.point(s, side * (d0 + 0.34)); people.fan(group, { x: p.x, y: p.y + y0, z: p.z, h: t.heading(s) - side * (Math.PI / 2), s }, rnd() < 0.6 ? 'film' : 'stand', lit(d0 + 0.3, y0 + 1.4), fans); }
    }
    quad('flat', b, a, off + deep, -4, off + deep, top + (roof ? 4 : 0.8), 0xaeb4bd, undefined, 0.7);
    quad('flat', a, b, off + deep - 0.02, top - 0.6, off + deep - 0.02, top + (roof ? 4 : 0.8), 0x8a9099);
    if (roof) { quad('flat', a, b, off - 1.5, top + 4.3, off + deep + 0.5, top + 3.6, 0xf1f3f6); quad('glow', b, a, off - 1.5, top + 4.0, off + deep + 0.5, top + 3.3, night ? 0x4a4c60 : 0x8d929a); quad('flat', a, b, off - 1.5, top + 3.7, off - 1.5, top + 4.5, color);
      const rib = night ? 0x2c2e3c : 0x5f656e, R0 = off - 1.3, R1 = off + deep + 0.3; m.sheet('thin', mid, [L(a, R0, top + 3.5), L(a, R1, top + 2.5), L(a, R1, top + 3.32), L(a, R0, top + 4.0)], rib); for (let d = R0 + 0.6; d < R1; d += 2.4) { const y = top + 3.98 - (0.7 * (d - off + 1.5)) / (deep + 2); quad('thin', a, b, d, y - 0.24, d, y, rib); } }
  }
  people.groups.push(group); if (!roof) people.umbrellas(group);
  for (const e of [s0, s1]) { const s = k0.spot(e, side * (off + deep / 2)); m.sheet('flat', s, [[0, side * deep / 2, -4], [0, -side * deep / 2, -4], [0, -side * deep / 2, 1.9], [0, side * deep / 2, top + (roof ? 3.6 : 0.8)]], 0x9aa1ab); if (roof) m.beam(s, [0, -side * (deep / 2 - 1.2), 1.5], [0, -side * (deep / 2 - 1.2), top + 4], 0.35, 0xd6dae0); }
  if (roof) for (let s = s0 + 16; s < s1 - 6; s += 20) { const q = k0.spot(s, side * (off + deep - 0.6)); m.beam(q, [0, 0, 0], [0, 0, top + 4.2], 0.4, 0xd6dae0); m.beam(q, [0, 0, top + 7], [0, -side * deep * 0.8, top + 4], 0.22, 0xd6dae0); m.beam(q, [0, 0, top + 3], [0, 0, top + 7], 0.3, 0xd6dae0); }
  for (let s = s0 - 10; s <= s1 + 10; s += 14) { const p = k0.spot(s, side * (off + deep / 2)); k0.keep(p.x, p.z, deep / 2 + 9); }
  // flags along the front of the roof, or behind the last row
  let q = 0; for (let s = s0 + 5; s <= s1 - 4; s += roof ? 14 : 11) { const p = t.point(s, side * (roof ? off - 1.2 : off + deep - 0.2)); people.pole(p.x, p.y + (roof ? top + 4.2 : top + 0.6), p.z, roof ? 3.7 : 4.2, 1.35, [army, DESIGNS.purple, (army + 1) % 6, DESIGNS.chequer, (army + 3) % 6, DESIGNS.ayvago, (army + 4) % 6, DESIGNS.mor][q++ % 8]); }
}

/** The cross-section of a grass bank: metres behind the barrier and height. */
const HILL: [number, number][] = [[2.9, -0.35], [3.6, 0.10], [5.5, 0.75], [8, 1.85], [10.5, 3.0], [12, 3.35], [13.6, 3.2], [16.5, 1.2], [19, -2.6]];
const hillAt = (o: number): number => { for (let i = 1; i < HILL.length; i++) if (o <= HILL[i][0]) { const [a, ya] = HILL[i - 1], [b, yb] = HILL[i]; return ya + ((yb - ya) * (o - a)) / (b - a); } return HILL[HILL.length - 1][1]; };
export const BANK = 19;
/** A grass bank from s0 to s1 with people standing and sitting about on it, a rail in front and flags on top. */
export function bank(k0: Site, s0: number, s1: number, side: number, grass: THREE.Texture, scene: THREE.Scene, mat: { m: THREE.Material | null }, full: number): void {
  const { m, t, people, look } = k0, rnd = people.rnd, rows = Math.ceil((s1 - s0) / 3) + 1, cols = HILL.length, pos = new Float32Array(rows * cols * 3), uv = new Float32Array(rows * cols * 2), at = (i: number): number => s0 + ((s1 - s0) * i) / (rows - 1), end = (s: number): number => smooth(0, 9, s - s0) * smooth(0, 9, s1 - s), lump = (s: number, o: number): number => 0.16 * Math.sin(s * 0.33 + o) + 0.1 * Math.sin(s * 0.87 - o * 1.3), W = (s: number): number => k0.wall(s, side);
  const high = (s: number, o: number): number => { const y = hillAt(o); return y > 0 ? y * end(s) - 0.35 * (1 - end(s)) + lump(s, o) * end(s) * smooth(4, 7, o) : y; };
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const s = at(i), o = HILL[j][0], p = t.point(s, side * (W(s) + o)), q = i * cols + j; pos[q * 3] = p.x; pos[q * 3 + 1] = p.y + high(s, o); pos[q * 3 + 2] = p.z; uv[q * 2] = p.x * 0.23; uv[q * 2 + 1] = p.z * 0.23; }
  const g = strip(rows, cols, pos, side > 0); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals(); mat.m ??= new THREE.MeshLambertMaterial({ map: grass, color: rgb(look.grass).multiplyScalar(1.45) }); const o = new THREE.Mesh(g, mat.m); o.receiveShadow = true; o.castShadow = true; o.renderOrder = 2; scene.add(o);
  for (let s = s0 - 4; s <= s1 + 4; s += 10) { const p = t.point(s, side * (W(s) + 10)); k0.keep(p.x, p.z, 13); }
  // a rail between the people and the track
  for (let s = s0 + 2; s < s1 - 4; s += 2.5) { const a = t.point(s, side * (W(s) + 3.3)), b = t.point(s + 2.4, side * (W(s + 2.4) + 3.3)), spot: Spot = { x: a.x, y: a.y, z: a.z, h: Math.atan2(b.x - a.x, b.z - a.z) }, l = Math.hypot(b.x - a.x, b.z - a.z), dy = b.y - a.y; for (const h of [0.2, 1.05]) m.beam(spot, [0, 0, h], [l, 0, h + dy], 0.05, 0xc9ced5); for (let q = 0; q <= 4; q++) m.beam(spot, [(l * q) / 4, 0, 0.1 + (dy * q) / 4], [(l * q) / 4, 0, 1.05 + (dy * q) / 4], q % 4 ? 0.025 : 0.06, 0xb9bfc7); }
  const group: Fan[] = [], army = Math.floor(rnd() * 6);
  for (let o = 4.3; o < 13; o += 1.0) for (let s = s0 + 3 + rnd(); s < s1 - 3; s += 0.72 + rnd() * 0.9) {
    const crowd = 0.62 + 0.38 * Math.sin(s * 0.21 + o * 0.4 + side), low = o < 5 || rnd() < 0.62; if (rnd() > full * crowd * (o < 5 ? 1.25 : 1) || end(s) < 0.45) continue; const oo = o + rnd() * 0.7, p = t.point(s, side * (W(s) + oo)), y = p.y + high(s, oo), h = t.heading(s) - side * (Math.PI / 2), w = rnd();
    if (low) people.fan(group, { x: p.x, y, z: p.z, h, s }, w < 0.045 && o > 5 ? 'flag' : w < 0.13 ? 'film' : w < 0.34 ? 'fan' : 'stand', 1, rnd() < 0.7 ? army : -1);
    else { people.fan(group, { x: p.x, y: y + 0.02, z: p.z, h, s }, 'sit', 1, rnd() < 0.7 ? army : -1); const c = C(['#2f5fa8', '#b3352f', '#2d7a50', '#30343c', '#8a3ff0', '#d98a2c'][Math.floor(rnd() * 6)]).getHex(), sp: Spot = { x: p.x, y, z: p.z, h }; m.box(sp, -0.18, 0, 0.36, 0.44, 0.5, 0.05, c); m.box(sp, -0.42, 0, 0.40, 0.05, 0.5, 0.46, c); for (const a of [-1, 1]) m.box(sp, -0.18, a * 0.22, -0.2, 0.42, 0.03, 0.58, 0x8d939c, { lay: 'thin' }); }
  }
  people.groups.push(group); people.umbrellas(group);
  for (let s = s0 + 8; s < s1 - 5; s += 12 + rnd() * 6) { const p = t.point(s, side * (W(s) + 12.4)); people.pole(p.x, p.y + high(s, 12.4) - 0.1, p.z, 5.2 + rnd() * 1.2, 1.15 + rnd() * 0.4, rnd() < 0.6 ? Math.floor(rnd() * 6) : 6 + Math.floor(rnd() * 10)); }
}

/** The crews: beside the garages and on the pit wall; `face`: the front of the building, `box`: a team's place along the lane. */
export function crews(k0: Site, face: number, wallD: number): void {
  const { t, people } = k0, side = t.def.pit, r = seeded(t.def.seed + 77), group: Fan[] = [];
  TEAMS.forEach((tm, i) => { const c = t.box(i), legs = i === 2 ? '#22304e' : '#1e2026', cap = tm.second;
    for (const [l, d] of [[-7.4, 0.5], [-5.9, -3.9], [-2.6, -4.6], [0.4, -4.3], [2.9, -3.8], [5.8, -4.4], [7.9, 0.7]]) { if (r() < 0.15) continue; const s = c + l + (r() - 0.5) * 0.6, p = t.point(s, side * (face - d)); people.crew(group, { x: p.x, y: p.y + 0.02, z: p.z, h: t.heading(s) - side * (Math.PI / 2), s }, tm.main, legs, cap, 0.35); }
    for (const l of [-1.7, -0.6, 0.6, 1.7]) { const s = c + l, p = t.point(s, side * (wallD + 1.62)); people.crew(group, { x: p.x, y: p.y + 0.62, z: p.z, h: t.heading(s) - side * (Math.PI / 2), s }, tm.main, legs, cap, 0.1, true); } });
  people.groups.push(group);
}
