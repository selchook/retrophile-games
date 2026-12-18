// Couch Hop: an autopilot that hops a room along its `route` (rooms.ts), for the room check
// (check-rooms.mjs: every room must be clearable with all three teddies) and the store-art stage.
// It walks towards the next waypoint and jumps when a look-ahead copy of the sim says the jump lands
// on the waypoint's piece; when walking on would drop it in the lava it waits (for a mover to come).
import { HERO_R, PHYS } from './defs';
import { Sim, type Input } from './sim';

const LOOK_STEPS = 140;

export class Bot {
  i = 0;
  private wait = 0;
  private holdT = 0;
  private plan: 'full' | 'short' | null = null;
  private check = 0;
  stuck = false;
  private recover = false;
  constructor(private sim: Sim) {}

  get route(): [number, number][] { return this.sim.level.room.route; }

  /** The piece under a waypoint (where movers are now), or -1 for the floor. */
  private targetPiece(wp: [number, number]): number {
    const L = this.sim.level;
    let best = -1, top = -1;
    L.pieces.forEach((p, i) => {
      if (p.kind === 'decor') return;
      const ps = this.sim.s.pieces[i];
      // a mover's waypoint is where it starts
      for (const s of p.solids) {
        if (wp[0] >= s.x0 && wp[0] <= s.x1 && wp[1] >= s.z0 && wp[1] <= s.z1 && s.top > top) { top = s.top; best = i; }
      }
      void ps;
    });
    return best;
  }

  private targetPos(wp: [number, number], piece: number): [number, number] {
    if (piece < 0) return wp;
    const ps = this.sim.s.pieces[piece];
    return [wp[0] + ps.ox, wp[1] + ps.oz];
  }

  input(): Input {
    const sim = this.sim, h = sim.hero;
    if (h.state === 'hop') this.recover = true;
    if (h.state !== 'play' || this.i >= this.route.length) return { x: 0, z: 0, jump: false, jumpPressed: false };
    if (this.recover) {
      // back on a safe perch after hot feet: go on from the last waypoint on it
      this.recover = false;
      for (let k = this.i; k >= 0; k--) if (this.targetPiece(this.route[k]) === h.support) { this.i = k + 1; break; }
      this.wait = 0;
      if (this.i >= this.route.length) return { x: 0, z: 0, jump: false, jumpPressed: false };
    }
    const wp = this.route[this.i];
    const piece = this.targetPiece(wp);
    const [tx, tz] = this.targetPos(wp, piece);
    const dx = tx - h.x, dz = tz - h.z, dist = Math.hypot(dx, dz);
    const near = dist < 0.45;
    const wpTop = piece >= 0 ? (sim.supportAt(tx, tz, -1, 10)?.top ?? 0) : 0;
    const isBed = piece >= 0 && sim.level.pieces[piece].kind === 'bed';
    const bounced = isBed && !h.grounded && h.support === piece && h.vy > 4 && dist < 1.4;
    if (bounced && this.i + 1 < this.route.length) {
      // off a bed: go on only if this bounce reaches the next waypoint, else bounce here again
      const nwp = this.route[this.i + 1];
      const np = this.targetPiece(nwp);
      const save = this.i;
      this.i++;
      const ok = this.lands(0, 0, 'full', np, false);
      if (ok) { this.wait = 0; this.plan = 'full'; return this.input(); }
      this.i = save;
      const [ax, az] = airSteer(sim, tx, tz, wpTop);
      return { x: ax, z: az, jump: true, jumpPressed: false };
    }
    if (bounced || (h.grounded && (near || (h.support === piece && dist < 0.8 && Math.abs(h.y - wpTop) < 0.12)))) {
      this.i++; this.wait = 0; this.plan = null;
      return this.input();
    }
    const nx = dist > 1e-3 ? dx / dist : 0, nz = dist > 1e-3 ? dz / dist : 0;
    if (!h.grounded) {
      // in the air: steer to arrive over the target, hold for a full jump (let go for a short one)
      this.holdT += 1 / 60;
      const hold = this.plan !== 'short' || this.holdT < 0.1;
      const [ax, az] = airSteer(sim, tx, tz, this.topOf(piece));
      return { x: ax, z: az, jump: hold, jumpPressed: false };
    }
    // on the target piece but not at the waypoint yet: walk there
    if (h.support === piece) return { x: nx, z: nz, jump: false, jumpPressed: false };
    // try a jump now (not every step: the look-ahead is costly)
    if (this.check-- <= 0) {
      this.check = 2;
      for (const plan of ['full', 'short'] as const) {
        if (this.lands(nx, nz, plan, piece)) {
          this.plan = plan; this.holdT = 0;
          return { x: nx, z: nz, jump: true, jumpPressed: true };
        }
      }
    }
    // walk on unless that drops into the lava
    if (this.safeAhead(nx, nz)) { this.wait = 0; return { x: nx, z: nz, jump: false, jumpPressed: false }; }
    this.wait += 1 / 60;
    if (this.wait > 8) this.stuck = true;
    return { x: 0, z: 0, jump: false, jumpPressed: false };
  }

  /** Would jumping now (full or short) land on `piece` (or, for the floor target, anywhere safe near it)? */
  private lands(nx: number, nz: number, plan: 'full' | 'short', piece: number, press = true): boolean {
    const c = this.sim.clone();
    c.god = true;
    c.events = [];
    let t = 0;
    for (let k = 0; k < LOOK_STEPS; k++) {
      const h = c.hero;
      const wp = this.route[this.i];
      const ps = piece >= 0 ? c.s.pieces[piece] : null;
      const tx = wp[0] + (ps?.ox ?? 0), tz = wp[1] + (ps?.oz ?? 0);
      const dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz);
      let sx = nx, sz = nz;
      if ((k > 0 || !press) && !h.grounded) [sx, sz] = airSteer(c, tx, tz, this.topOf(piece));
      else if (k > 0) { sx = d > 0.05 ? dx / d : 0; sz = d > 0.05 ? dz / d : 0; }
      const hold = plan === 'full' || t < 0.1;
      c.step({ x: sx, z: sz, jump: hold, jumpPressed: press && k === 0 });
      t += 1 / 60;
      if (c.events.some((e) => e.e === 'hot')) return false;
      if (c.events.some((e) => e.e === 'clear')) return true;
      if (c.events.some((e) => e.e === 'bed') && h.support === piece) return true;
      c.events.length = 0;
      if ((k > 3 || !press) && h.grounded) return h.support === piece;
    }
    return false;
  }

  private topOf(piece: number): number {
    if (piece < 0) return 0;
    return Math.max(...this.sim.level.pieces[piece].solids.map((q) => q.top));
  }

  private safeAhead(nx: number, nz: number): boolean {
    const c = this.sim.clone();
    c.god = true;
    for (let k = 0; k < 8; k++) {
      c.step({ x: nx, z: nz, jump: false, jumpPressed: false });
      if (!c.hero.grounded || c.hero.state !== 'play') return false;
    }
    return true;
  }
}

void HERO_R;

/** Stick input in the air that brings the hero over (tx, tz) by the time it is down at `top`. */
function airSteer(sim: Sim, tx: number, tz: number, top: number): [number, number] {
  const h = sim.hero;
  const g = PHYS.gravity;
  const dy = h.y - top;
  const disc = h.vy * h.vy + 2 * g * Math.max(0, dy);
  const tLand = Math.max(0.12, (h.vy + Math.sqrt(disc)) / g);
  const wx = (tx - h.x) / tLand, wz = (tz - h.z) / tLand;
  // the velocity we want, as a stick push (the sim accelerates towards stick × run)
  let ix = wx / PHYS.run, iz = wz / PHYS.run;
  const m = Math.hypot(ix, iz);
  if (m > 1) { ix /= m; iz /= m; }
  return [ix, iz];
}
