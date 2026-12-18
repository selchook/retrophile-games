// Couch Hop: the room as a little physics world, pure and fixed-step (no Phaser, no three.js), so the
// bot and the room check can run it headless (check-rooms.mjs) and copy it to look ahead.
//   - Every piece of furniture becomes one or more boxes (defs.ts SHAPES): a top to stand on, a
//     backrest to bump into. Beds throw the hero up, cushions give a soft bounce, rugs and the
//     doormat are safe at floor level, cardboard boxes give way a moment after a landing, rolling
//     chairs and sliding pieces carry whoever stands on them.
//   - The floor is "lava": touching it never hurts, it costs a heart and hops the hero back to the
//     last safe perch ("hot feet").
//   - Platformer feel: coyote time, a buffered jump, a lower jump when JUMP is let go early, air control.
// All the state that changes lives in `s` (a plain object) so `clone()` is a structuredClone.
import { DT, HERO_R, HERO_H, FOOT_R, STEP, PHYS, SHAPES, footprint, turn, type Kind, type Tune } from './defs';
import type { RoomDef, PieceDef } from './rooms';

export interface Input {
  /** Stick or keys: -1..1 to the right (x) and towards the camera (z). */
  x: number;
  z: number;
  /** JUMP held, and pressed this step. */
  jump: boolean;
  jumpPressed: boolean;
}
export const NO_INPUT: Input = { x: 0, z: 0, jump: false, jumpPressed: false };

export interface Solid {
  x0: number; x1: number; z0: number; z1: number;
  top: number;
  kind: Kind;
  piece: number;
}

export interface Mover { ax: number; az: number; bx: number; bz: number; period: number; phase: number }

/** A piece placed in the room (immutable). */
export interface Placed {
  def: PieceDef;
  name: string;
  kind: Kind;
  /** Centre of the footprint and the floor it stands on. */
  x: number; z: number; y: number;
  /** Footprint after turning, and the height. */
  w: number; d: number; h: number;
  scale: number;
  solids: Solid[];
  mover: Mover | null;
}

export interface Pick { x: number; y: number; z: number }

export interface Level {
  room: RoomDef;
  W: number;
  D: number;
  pieces: Placed[];
  teddies: Pick[];
  cookies: Pick[];
  start: { x: number; y: number; z: number };
  /** The goal zone (the wooden landing at the door). */
  goal: { x0: number; x1: number; z0: number; z1: number };
}

export type HeroState = 'play' | 'hot' | 'hop' | 'clear' | 'out';

export interface PieceState {
  /** Mover offset from its placed position, and its last step's motion. */
  ox: number; oz: number; dx: number; dz: number;
  /** Crumble: 0 idle, 1 shaking, 2 gone, 3 waiting to come back. */
  cr: number;
  ct: number;
}

export interface SimState {
  t: number;
  hero: {
    x: number; y: number; z: number;
    vx: number; vy: number; vz: number;
    grounded: boolean;
    support: number;
    coyote: number;
    buffer: number;
    canCut: boolean;
    face: number;
    state: HeroState;
    st: number;
    invuln: number;
    /** The last safe perch. */
    sx: number; sy: number; sz: number;
    /** Where a hot-feet hop starts. */
    hx: number; hy: number; hz: number;
    airT: number;
  };
  pieces: PieceState[];
  teddies: boolean[];
  cookies: boolean[];
  hearts: number;
  hot: number;
  clock: number;
}

export type SimEvent =
  | { e: 'jump'; bed?: boolean; soft?: boolean }
  | { e: 'land'; v: number; kind: Kind }
  | { e: 'bed'; v: number; held: boolean }
  | { e: 'soft'; v: number }
  | { e: 'cookie'; i: number }
  | { e: 'teddy'; i: number }
  | { e: 'hot' }
  | { e: 'hop' }
  | { e: 'safe' }
  | { e: 'shake'; p: number }
  | { e: 'crumble'; p: number }
  | { e: 'back'; p: number }
  | { e: 'clear' }
  | { e: 'out' };

const HOT_T = 0.5;
const HOP_T = 0.75;
const INVULN = 1.1;
const OUT_T = 1.1;
const BACK_T = 3.2;

// ------------------------------------------------------------------ building a level

/** Places one piece: its footprint, floor height and boxes (in metres). */
function place(def: PieceDef, index: number): Placed {
  const sh = SHAPES[def.m];
  const kind: Kind = def.kind ?? (def.decor ? 'decor' : sh?.kind ?? 'decor');
  const s = def.s ?? 1;
  const r = def.r ?? 0;
  const f = footprint(def.m, s);
  const odd = r % 2 === 1;
  const w = odd ? f.d : f.w, d = odd ? f.w : f.d;
  const y = typeof def.y === 'number' ? def.y : 0;
  const solids: Solid[] = [];
  if (sh && kind !== 'decor') {
    for (const [px0, px1, pz0, pz1, top] of sh.parts) {
      // the part's corners in the model's own frame (x from the left, z from the back), centred
      const lx0 = (px0 - 0.5) * f.w, lx1 = (px1 - 0.5) * f.w;
      const lz0 = (pz0 - 0.5) * f.d, lz1 = (pz1 - 0.5) * f.d;
      const a = turn(lx0, lz0, r), b = turn(lx1, lz1, r);
      solids.push({
        x0: def.x + Math.min(a[0], b[0]), x1: def.x + Math.max(a[0], b[0]),
        z0: def.z + Math.min(a[1], b[1]), z1: def.z + Math.max(a[1], b[1]),
        top: y + top * 2 * s,
        kind,
        piece: index,
      });
    }
  }
  let mover: Mover | null = null;
  if (def.move) {
    const [bx, bz] = def.move.to;
    const dist = Math.hypot(bx - def.x, bz - def.z);
    mover = { ax: def.x, az: def.z, bx, bz, period: 2 * dist / def.move.speed + 2 * (def.move.wait ?? 0.5), phase: def.move.phase ?? 0 };
  }
  return { def, name: def.m, kind, x: def.x, z: def.z, y, w, d, h: f.h, scale: s, solids, mover };
}

/** Highest top under a point among the given pieces (0: the floor). */
function topAt(pieces: Placed[], x: number, z: number): number {
  let best = 0;
  for (const p of pieces) for (const s of p.solids) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) best = Math.max(best, s.top);
  return best;
}

export function buildLevel(room: RoomDef): Level {
  const W = room.w * 2, D = room.d * 2;
  const defs = [...room.pieces];
  // the goal: a wooden landing of floor tiles at the door, with the doormat on it
  const g = goalZone(room);
  defs.push({ m: 'floorFull', x: (g.x0 + g.x1) / 2, z: (g.z0 + g.z1) / 2, r: 0, s: (g.x1 - g.x0) / 2 });
  const pieces = defs.map((d, i) => place(d, i));
  const pick = (p: [number, number, number?][], lift: number): Pick[] => p.map(([x, z, y]) => ({ x, z, y: y ?? topAt(pieces.filter((q) => !q.mover && q.kind !== 'crumble'), x, z) + lift }));
  const [sx, sz] = room.start;
  return {
    room, W, D, pieces,
    teddies: pick(room.teddies, 0),
    cookies: pick(room.cookies, 0.55),
    start: { x: sx, y: topAt(pieces, sx, sz), z: sz },
    goal: g,
  };
}

/** The wooden landing in front of the exit door (2 × 2 m, or wider on the back wall). */
export function goalZone(room: RoomDef): { x0: number; x1: number; z0: number; z1: number } {
  const W = room.w * 2, D = room.d * 2;
  const at = room.exit.at;
  if (room.exit.side === 'right') return { x0: W - 2, x1: W, z0: Math.max(0, at - 1), z1: Math.min(D, at + 1) };
  return { x0: Math.max(0, at - 1), x1: Math.min(W, at + 1), z0: 0, z1: 2 };
}

// ------------------------------------------------------------------ the sim

export class Sim {
  s: SimState;
  events: SimEvent[] = [];
  /** The room check and the menu backdrop never lose hearts. */
  god = false;

  constructor(readonly level: Level, readonly tune: Tune, hearts: number, state?: SimState) {
    if (state) { this.s = state; return; }
    const st = level.start;
    this.s = {
      t: 0,
      hero: {
        x: st.x, y: st.y, z: st.z, vx: 0, vy: 0, vz: 0, grounded: true, support: -1, coyote: 0, buffer: 0, canCut: false,
        face: 0, state: 'play', st: 0, invuln: 0, sx: st.x, sy: st.y, sz: st.z, hx: 0, hy: 0, hz: 0, airT: 0,
      },
      pieces: level.pieces.map(() => ({ ox: 0, oz: 0, dx: 0, dz: 0, cr: 0, ct: 0 })),
      teddies: level.teddies.map(() => false),
      cookies: level.cookies.map(() => false),
      hearts,
      hot: 0,
      clock: 0,
    };
    this.moveMovers(0);
  }

  clone(): Sim {
    const c = new Sim(this.level, this.tune, 0, structuredClone(this.s));
    c.god = this.god;
    return c;
  }

  get hero(): SimState['hero'] { return this.s.hero; }

  /** A solid where it is now (movers shifted), or null while it is gone (a crumbled box). */
  solidNow(sd: Solid, out: Solid): Solid | null {
    const ps = this.s.pieces[sd.piece];
    if (ps.cr === 2 || ps.cr === 3) return null;
    out.x0 = sd.x0 + ps.ox; out.x1 = sd.x1 + ps.ox; out.z0 = sd.z0 + ps.oz; out.z1 = sd.z1 + ps.oz;
    out.top = sd.top; out.kind = sd.kind; out.piece = sd.piece;
    return out;
  }

  private tmp: Solid = { x0: 0, x1: 0, z0: 0, z1: 0, top: 0, kind: 'static', piece: 0 };

  private forSolids(fn: (s: Solid) => void): void {
    for (const p of this.level.pieces) for (const sd of p.solids) { const s = this.solidNow(sd, this.tmp); if (s) fn(s); }
  }

  /** The highest top under the feet within [lo, hi], or null. */
  supportAt(x: number, z: number, lo: number, hi: number): { top: number; kind: Kind; piece: number } | null {
    let best: { top: number; kind: Kind; piece: number } | null = null;
    const r = FOOT_R;
    this.forSolids((s) => {
      if (s.top < lo || s.top > hi) return;
      if (x + r < s.x0 || x - r > s.x1 || z + r < s.z0 || z - r > s.z1) return;
      if (!best || s.top > best.top) best = { top: s.top, kind: s.kind, piece: s.piece };
    });
    return best;
  }

  private moveMovers(dt: number): void {
    const sp = this.tune.moverSpeed;
    this.level.pieces.forEach((p, i) => {
      const m = p.mover;
      if (!m) return;
      const ps = this.s.pieces[i];
      const u = ((this.s.t * sp) / m.period + m.phase) % 1;
      const tri = u < 0.5 ? u * 2 : 2 - u * 2;
      const e = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, tri)));
      const nx = (m.bx - m.ax) * e, nz = (m.bz - m.az) * e;
      ps.dx = dt > 0 ? nx - ps.ox : 0; ps.dz = dt > 0 ? nz - ps.oz : 0;
      ps.ox = nx; ps.oz = nz;
    });
  }

  private emit(ev: SimEvent): void { this.events.push(ev); }

  step(inp: Input): void {
    const s = this.s, h = s.hero, dt = DT;
    s.t += dt;
    this.moveMovers(dt);
    this.crumbles(dt);
    if (h.invuln > 0) h.invuln -= dt;
    if (h.state === 'play') {
      s.clock += dt;
      this.play(inp, dt);
    } else if (h.state === 'hot') {
      h.st += dt;
      if (h.st >= HOT_T) {
        if (s.hearts <= 0 && !this.god) { h.state = 'out'; h.st = 0; this.emit({ e: 'out' }); }
        else { h.state = 'hop'; h.st = 0; h.hx = h.x; h.hy = h.y; h.hz = h.z; this.emit({ e: 'hop' }); }
      }
    } else if (h.state === 'hop') {
      h.st += dt;
      const k = Math.min(1, h.st / HOP_T);
      h.x = h.hx + (h.sx - h.hx) * k;
      h.z = h.hz + (h.sz - h.hz) * k;
      h.y = h.hy + (h.sy - h.hy) * k + Math.sin(Math.PI * k) * 1.6;
      h.face = Math.atan2(h.sx - h.hx, h.sz - h.hz);
      if (k >= 1) {
        h.state = 'play'; h.st = 0; h.invuln = INVULN;
        h.vx = h.vy = h.vz = 0; h.grounded = true; h.coyote = 0; h.buffer = 0;
        const sup = this.supportAt(h.x, h.z, h.y - 0.3, h.y + 0.3);
        if (sup) { h.y = sup.top; h.support = sup.piece; } else h.support = -1;
        this.emit({ e: 'safe' });
      }
    } else if (h.state === 'clear') {
      h.st += dt;
      h.vx *= 0.8; h.vz *= 0.8;
    }
    this.pickups();
  }

  private crumbles(dt: number): void {
    const h = this.s.hero;
    this.level.pieces.forEach((p, i) => {
      if (p.kind !== 'crumble') return;
      const ps = this.s.pieces[i];
      if (ps.cr === 1) {
        ps.ct -= dt;
        if (ps.ct <= 0) {
          ps.cr = 2; ps.ct = BACK_T; this.emit({ e: 'crumble', p: i });
          if (h.support === i && h.grounded) { h.grounded = false; h.coyote = PHYS.coyote; h.support = -1; }
        }
      } else if (ps.cr === 2) {
        ps.ct -= dt;
        if (ps.ct <= 0) ps.cr = 3;
      } else if (ps.cr === 3) {
        // comes back once nobody stands where it was
        const over = p.solids.some((sd) => h.x + HERO_R > sd.x0 && h.x - HERO_R < sd.x1 && h.z + HERO_R > sd.z0 && h.z - HERO_R < sd.z1 && h.y < sd.top + HERO_H);
        if (!over) { ps.cr = 0; this.emit({ e: 'back', p: i }); }
      }
    });
  }

  private play(inp: Input, dt: number): void {
    const s = this.s, h = s.hero;
    // riding a mover
    if (h.grounded && h.support >= 0) {
      const ps = s.pieces[h.support];
      h.x += ps.dx; h.z += ps.dz;
    }
    // run and steer
    let ix = inp.x, iz = inp.z;
    const mag = Math.hypot(ix, iz);
    if (mag > 1) { ix /= mag; iz /= mag; }
    const tx = ix * PHYS.run, tz = iz * PHYS.run;
    const acc = (mag > 0.05 ? (h.grounded ? PHYS.accelGround : PHYS.accelAir) : (h.grounded ? PHYS.friction : PHYS.accelAir * 0.35)) * dt;
    const ddx = tx - h.vx, ddz = tz - h.vz, dd = Math.hypot(ddx, ddz);
    if (dd <= acc) { h.vx = tx; h.vz = tz; } else { h.vx += (ddx / dd) * acc; h.vz += (ddz / dd) * acc; }
    if (mag > 0.15) {
      const want = Math.atan2(ix, iz);
      let diff = want - h.face;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      h.face += diff * Math.min(1, dt * 14);
    }
    // jump: buffered, with coyote time
    if (inp.jumpPressed) h.buffer = PHYS.buffer;
    else if (h.buffer > 0) h.buffer -= dt;
    if (!h.grounded && h.coyote > 0) h.coyote -= dt;
    if (h.buffer > 0 && (h.grounded || h.coyote > 0)) {
      const sk = h.grounded && h.support >= 0 ? this.level.pieces[h.support].kind : 'static';
      const bed = sk === 'bed', soft = sk === 'soft';
      h.vy = bed ? PHYS.bedHeld : soft ? PHYS.jump * PHYS.softJump : PHYS.jump;
      h.grounded = false; h.coyote = 0; h.buffer = 0; h.canCut = !bed; h.airT = 0;
      this.emit({ e: 'jump', bed, soft });
    }
    // let go early: a lower jump
    if (!inp.jump && h.canCut && h.vy > PHYS.jumpCut) { h.vy = PHYS.jumpCut; h.canCut = false; }
    if (!h.grounded) { h.vy = Math.max(-PHYS.maxFall, h.vy - PHYS.gravity * dt); h.airT += dt; }

    // across: blocked by anything taller than a step
    h.x += h.vx * dt; h.z += h.vz * dt;
    this.forSolids((sd) => {
      if (sd.top <= h.y + STEP) return;
      const cx = Math.max(sd.x0, Math.min(h.x, sd.x1)), cz = Math.max(sd.z0, Math.min(h.z, sd.z1));
      let dx = h.x - cx, dz = h.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= HERO_R * HERO_R) return;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        dx /= d; dz /= d;
        h.x = cx + dx * HERO_R; h.z = cz + dz * HERO_R;
        const vn = h.vx * dx + h.vz * dz;
        if (vn < 0) { h.vx -= vn * dx; h.vz -= vn * dz; }
      } else {
        // inside: out the nearest side
        const l = h.x - sd.x0, r = sd.x1 - h.x, b = h.z - sd.z0, f = sd.z1 - h.z;
        const m = Math.min(l, r, b, f);
        if (m === l) h.x = sd.x0 - HERO_R; else if (m === r) h.x = sd.x1 + HERO_R; else if (m === b) h.z = sd.z0 - HERO_R; else h.z = sd.z1 + HERO_R;
      }
    });
    const W = this.level.W, D = this.level.D;
    if (h.x < HERO_R) { h.x = HERO_R; h.vx = Math.max(0, h.vx); }
    if (h.x > W - HERO_R) { h.x = W - HERO_R; h.vx = Math.min(0, h.vx); }
    if (h.z < HERO_R) { h.z = HERO_R; h.vz = Math.max(0, h.vz); }
    if (h.z > D - HERO_R) { h.z = D - HERO_R; h.vz = Math.min(0, h.vz); }

    // up and down
    const prevY = h.y;
    if (!h.grounded) {
      h.y += h.vy * dt;
      if (h.vy <= 0) {
        const sup = this.supportAt(h.x, h.z, h.y - 0.001, prevY + 0.02);
        if (sup) this.land(sup, inp);
        else if (h.y <= 0) { h.y = 0; this.hotFeet(); return; }
      }
    } else {
      // still standing on something?
      const sup = this.supportAt(h.x, h.z, h.y - 0.08, h.y + STEP);
      if (sup) {
        h.y = sup.top; h.support = sup.piece;
        if (sup.kind === 'goal') { this.clear(); return; }
      } else {
        h.grounded = false; h.coyote = PHYS.coyote; h.support = -1; h.vy = 0; h.airT = 0;
      }
    }
    if (h.grounded) this.standing();
  }

  private land(sup: { top: number; kind: Kind; piece: number }, inp: Input): void {
    const h = this.s.hero;
    const v = -h.vy;
    h.y = sup.top;
    h.support = sup.piece;
    h.canCut = false;
    if (sup.kind === 'bed' && v > 1.5) {
      const held = inp.jump || h.buffer > 0;
      h.vy = held ? PHYS.bedHeld : PHYS.bed;
      h.buffer = 0; h.airT = 0;
      this.safeHere(sup);
      this.emit({ e: 'bed', v: h.vy, held });
      return;
    }
    if (sup.kind === 'soft' && v > 5 && h.buffer <= 0) {
      h.vy = Math.min(PHYS.softMax, v * PHYS.soft);
      h.airT = 0;
      this.emit({ e: 'soft', v: h.vy });
      return;
    }
    h.vy = 0; h.grounded = true; h.coyote = 0;
    this.emit({ e: 'land', v, kind: sup.kind });
    if (sup.kind === 'goal') this.clear();
  }

  /** Called every step the hero stands on something. */
  private standing(): void {
    const s = this.s, h = s.hero;
    if (h.support < 0) return;
    const p = this.level.pieces[h.support];
    const ps = s.pieces[h.support];
    if (p.kind === 'crumble' && ps.cr === 0) { ps.cr = 1; ps.ct = this.tune.crumble; this.emit({ e: 'shake', p: h.support }); }
    if (!p.mover && p.kind !== 'crumble') {
      const sd = p.solids.find((q) => Math.abs(q.top - h.y) < 0.05 && h.x >= q.x0 - FOOT_R && h.x <= q.x1 + FOOT_R && h.z >= q.z0 - FOOT_R && h.z <= q.z1 + FOOT_R);
      if (sd) this.safeHere(sd);
    }
  }

  /** Remembers a safe perch: the hero's spot pulled a little inside the top. */
  private safeHere(sd: { top: number; piece: number }): void {
    const h = this.s.hero;
    const p = this.level.pieces[sd.piece];
    if (p.mover || p.kind === 'crumble') return;
    const box = p.solids.find((q) => Math.abs(q.top - sd.top) < 0.01) ?? p.solids[0];
    const m = 0.35;
    const cx = (box.x0 + box.x1) / 2, cz = (box.z0 + box.z1) / 2;
    h.sx = box.x1 - box.x0 > 2 * m ? Math.max(box.x0 + m, Math.min(box.x1 - m, h.x)) : cx;
    h.sz = box.z1 - box.z0 > 2 * m ? Math.max(box.z0 + m, Math.min(box.z1 - m, h.z)) : cz;
    h.sy = box.top;
  }

  private hotFeet(): void {
    const s = this.s, h = s.hero;
    h.state = 'hot'; h.st = 0;
    h.vx = h.vz = 0; h.vy = 0; h.grounded = false; h.support = -1;
    s.hot++;
    if (!this.god && h.invuln <= 0) s.hearts = Math.max(0, s.hearts - 1);
    this.emit({ e: 'hot' });
  }

  private clear(): void {
    const h = this.s.hero;
    if (h.state !== 'play') return;
    h.state = 'clear'; h.st = 0; h.grounded = true;
    this.emit({ e: 'clear' });
  }

  private pickups(): void {
    const s = this.s, h = s.hero;
    if (h.state === 'out') return;
    const cy = h.y + HERO_H * 0.5;
    this.level.cookies.forEach((c, i) => {
      if (s.cookies[i]) return;
      if (Math.hypot(c.x - h.x, c.z - h.z) < 0.6 && Math.abs(c.y - cy) < 0.85) { s.cookies[i] = true; this.emit({ e: 'cookie', i }); }
    });
    this.level.teddies.forEach((c, i) => {
      if (s.teddies[i]) return;
      if (Math.hypot(c.x - h.x, c.z - h.z) < 0.7 && cy - c.y > -0.4 && cy - c.y < 1.3) { s.teddies[i] = true; this.emit({ e: 'teddy', i }); }
    });
  }

  get teddyCount(): number { return this.s.teddies.filter(Boolean).length; }
  get cookieCount(): number { return this.s.cookies.filter(Boolean).length; }
}

/** Where a piece is now (movers shifted): for the view. */
export function pieceOffset(sim: Sim, i: number): [number, number] {
  const ps = sim.s.pieces[i];
  return [ps.ox, ps.oz];
}
