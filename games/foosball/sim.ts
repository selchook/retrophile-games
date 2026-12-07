// Foosball physics on the table plane. Pure TypeScript (no Phaser, no three.js), so the host, the
// guest's prediction, the AI and the tests all run the same rules.
//
// Coordinates: x runs across the table (-HW..HW), z along it (-HL..HL); one unit is about 10 cm of a
// real table. Team 0 (the solo player, the online host) defends the goal at z = +HL and attacks -z;
// team 1 (the CPU, the online guest) defends z = -HL. y (height) only matters for the looks: the
// ball rolls on the felt, a figure blocks it unless its foot is lifted.
//
// Each team has four rods (goalkeeper 1, defence 2, midfield 5, attack 3). A rod slides across the
// table and spins about its own axis. A kick is a spin: holding the kick winds the figures back,
// releasing it whips them forward, and a foot that meets the ball while it swings sends it off at a
// speed set by how fast the foot is moving (so a longer wind-up makes a harder shot) and at an angle
// set by where on the foot it lands and how fast the rod is sliding.

export const HW = 3.4;            // half width of the playfield
export const HL = 6;              // half length (goal line to goal line)
export const GOAL_HW = 1.0;       // half width of a goal mouth
export const GOAL_DEPTH = 0.8;    // how deep the goal box behind the mouth is
export const BALL_R = 0.17;
export const ROD_Y = 0.95;        // rod axis height over the felt
export const FOOT_R = 0.82;       // rod axis to the middle of the foot
export const FOOT_HW = 0.15;      // half width of a foot (along the rod)
export const FOOT_HT = 0.1;       // half thickness of a foot (along the table)
/** A foot lifted further than this (radians) lets the ball roll underneath. */
export const LIFT = 0.95;
/** How far in front of or behind its rod a foot can play the ball. */
export const REACH = 0.92;

export type Team = 0 | 1;
/** 0 goalkeeper, 1 defence, 2 midfield, 3 attack. */
export type Role = 0 | 1 | 2 | 3;
export const ROLES: readonly Role[] = [0, 1, 2, 3];
export const ROLE_N = [1, 2, 5, 3];
export const ROLE_GAP = [0, 2.3, 1.25, 2.05];
/** How far each rod may slide either way from the middle. */
export const ROLE_TRAVEL = [GOAL_HW + 0.5, HW - 0.3 - 1.15, HW - 0.25 - 2.5, HW - 0.25 - 2.05];
/** Rod positions of team 0 (team 1 is the mirror image). */
const ROLE_Z = [5.25, 3.75, 0.75, -2.25];

/** The direction (along z) a team attacks. */
export const fwdOf = (team: Team): number => (team === 0 ? -1 : 1);

// ---------------------------------------------------------------- tuning
const ROD_SPEED = 11;             // top slide speed (units/s)
const ROD_ACC = 90;               // slide acceleration
const IDLE_ROD_K = 0.5;           // rods the player is not steering follow at this share of the speed
const CHARGE_T = 0.55;            // seconds of wind-up for a full-power shot
const WIND_MIN = 0.22, WIND_MAX = 0.8;   // wind-up angle (radians back) at no and full charge
const WIND_SPEED = 11;            // how fast the figures wind back (rad/s)
const SWING_MIN = 13, SWING_MAX = 24;    // forward swing speed at no and full charge (rad/s)
const SWING_END = 1.35;           // the swing stops this far forward
const BACK_SPEED = 7;             // and comes back at this speed
export const KICK_MIN = 8.5, KICK_MAX = 17;   // ball speed off a kick: a flick to a full shot
export const MAX_BALL = 18;
const KICK_ANGLE = 0.42;          // sideways share of a kick from a hit on the foot's edge
const SLIDE_ANGLE = 0.45;         // and from the rod's own slide
const BLOCK_E = 0.38;             // bounce off a still figure
const WALL_E = 0.72;
const DRAG = 0.32;                // exponential drag per second
const ROLL = 0.55;                // rolling resistance (units/s²)
const SLOPE = 2.4;                // the raised edges push a slow ball back into play (units/s²)
const SUB = 1 / 400;
const COS_LIFT = Math.cos(LIFT);              // physics sub-step
export const NUDGE_AFTER = 4.5;   // seconds a ball may lie still before the table gives it a nudge
export const RESET_AFTER = 9;     // ... and before it is served again

export interface Ball { x: number; z: number; vx: number; vz: number; }

export interface Rod {
  team: Team;
  role: Role;
  z: number;
  n: number;
  gap: number;
  travel: number;
  /** Slide: the rod's centre offset across the table, its speed and where it is heading. */
  off: number;
  vOff: number;
  tgt: number;
  /** Spin: + is the foot swung forward (toward the other goal); w is its angular speed. */
  ang: number;
  w: number;
  state: 'idle' | 'charge' | 'swing' | 'back';
  charge: number;
  /** The kick is a loop: the feet go over the top and sweep a ball lying behind the rod. */
  loop: boolean;
  /** This swing already struck the ball (later touches only carry it along). */
  kicked: boolean;
  /** Where the swing stops. */
  end: number;
  /** Seconds since one of its figures touched the ball, and which one (for the squash). */
  hitAge: number;
  hitFig: number;
  hitPow: number;
}

/** What a team does this frame. */
export interface Pad {
  /** Where across the table (x, in table units) the team wants its men. */
  tx: number;
  /** The kick is held (winding up). */
  hold: boolean;
  /** One-shot rod switch: +1 toward the attack, -1 toward the goal. */
  shift?: number;
  /** Remote teams: the charge the player released with (overrides the local wind-up). */
  release?: number;
}

export interface TeamCtl {
  /** The rod the team steers now (0 goalkeeper … 3 attack) and whether a player picked it. */
  primary: number;
  manual: boolean;
  manualAuto: number;
  /** A remote team: its rods go where the player's own game says (offsets), not by tx. */
  remote: boolean;
  remoteOff: number[];
  remotePrimary: number;
  prevHold: boolean;
  /** Top slide speed share (the AI is slower on low levels). */
  speed: number;
}

export type SimEvent =
  | { type: 'kick'; team: Team; role: Role; fig: number; speed: number; x: number; z: number; pow: number }
  | { type: 'block'; team: Team; role: Role; fig: number; speed: number; x: number; z: number; toward: boolean }
  | { type: 'wall'; speed: number; x: number; z: number }
  | { type: 'post'; speed: number; x: number; z: number }
  | { type: 'goal'; team: Team; speed: number; x: number; z: number }
  | { type: 'stop'; team: Team; role: Role }
  | { type: 'nudge'; x: number; z: number }
  | { type: 'stall' };

export class Sim {
  readonly rods: Rod[] = [];
  readonly ball: Ball = { x: 0, z: 0, vx: 0, vz: 0 };
  readonly teams: [TeamCtl, TeamCtl];
  /** Goals only count while the ball is live (the host and solo); the guest only predicts. */
  live = false;
  authority = true;
  /** The ball is held in place (the drop of a serve). */
  held = true;
  /** Seconds the ball has crawled (nudge and reset). */
  slowT = 0;
  nudged = false;
  events: SimEvent[] = [];
  /** Which team touched the ball last, with which rod and how hard (scoring). */
  lastTeam: Team | -1 = -1;
  lastRole: Role = 0;
  lastSpeed = 0;
  private acc = 0;

  constructor() {
    for (const team of [0, 1] as Team[]) {
      for (const role of ROLES) {
        this.rods.push({
          team, role, z: team === 0 ? ROLE_Z[role] : -ROLE_Z[role], n: ROLE_N[role], gap: ROLE_GAP[role], travel: ROLE_TRAVEL[role],
          off: 0, vOff: 0, tgt: 0, ang: 0, w: 0, state: 'idle', charge: 0, loop: false, kicked: false, end: 0, hitAge: 9, hitFig: 0, hitPow: 0,
        });
      }
    }
    const ctl = (): TeamCtl => ({ primary: 2, manual: false, manualAuto: 2, remote: false, remoteOff: [0, 0, 0, 0], remotePrimary: 2, prevHold: false, speed: 1 });
    this.teams = [ctl(), ctl()];
  }

  rod(team: Team, role: number): Rod { return this.rods[team * 4 + role]; }

  /** x of figure k of a rod. */
  figX(r: Rod, k: number): number { return r.off + (k - (r.n - 1) / 2) * r.gap; }

  /** z of a rod's feet (they swing forward and back with the spin). */
  footZ(r: Rod): number { return r.z + fwdOf(r.team) * Math.sin(r.ang) * FOOT_R; }

  /** The rods a team steers now: the picked one and the one behind it. */
  active(team: Team): number[] {
    const p = this.teams[team].primary;
    return p > 0 ? [p, p - 1] : [p];
  }

  isActive(r: Rod): boolean {
    const p = this.teams[r.team].primary;
    return r.role === p || r.role === p - 1;
  }

  /**
   * The rod best placed for the ball: one whose feet reach it (a little in front of the rod is
   * best, a ball just behind it is played with a loop), else the nearest rod behind it.
   */
  autoPick(team: Team, cur = -1): number {
    const f = fwdOf(team);
    const cost = (role: number): number => {
      const d = (this.ball.z - this.rod(team, role).z) * f;   // + when the ball is in front
      if (d >= -REACH && d <= REACH) return Math.abs(d - 0.25);
      return 10 + (d > 0 ? d : 3 * -d);
    };
    let best = 0, bestCost = Infinity;
    for (let r = 0; r < 4; r++) {
      const c = cost(r);
      if (c < bestCost) { bestCost = c; best = r; }
    }
    if (cur >= 0 && cur !== best && cost(cur) < bestCost + 0.3) return cur;
    return best;
  }

  /** The offset that puts a rod's best-placed figure at x. */
  alignOff(r: Rod, x: number): number {
    let best = r.off, bestScore = Infinity;
    for (let k = 0; k < r.n; k++) {
      const local = (k - (r.n - 1) / 2) * r.gap;
      const o = Math.max(-r.travel, Math.min(r.travel, x - local));
      const score = Math.abs(x - (o + local)) + Math.abs(o - r.off) * 0.12;
      if (score < bestScore) { bestScore = score; best = o; }
    }
    return best;
  }

  /** Puts the ball down for a serve (it stays held until release()). */
  serveAt(x: number, z: number): void {
    const b = this.ball;
    b.x = x; b.z = z; b.vx = 0; b.vz = 0;
    this.held = true;
    this.live = false;
    this.slowT = 0;
    this.nudged = false;
    this.lastTeam = -1;
  }

  /** Lets the held ball go with a small roll. */
  release(vx: number, vz: number): void {
    this.held = false;
    this.live = true;
    this.ball.vx = vx; this.ball.vz = vz;
  }

  /** Advances everything by dt seconds (sub-stepped). `pads` are the two teams' inputs. */
  step(dt: number, pads: [Pad, Pad]): void {
    this.events.length = 0;
    for (const team of [0, 1] as Team[]) this.control(team, pads[team], dt);
    this.acc = Math.min(this.acc + dt, 0.06);
    while (this.acc >= SUB) {
      this.acc -= SUB;
      this.subStep(SUB);
    }
    for (const r of this.rods) r.hitAge += dt;
    this.stall(dt);
  }

  // ---------------------------------------------------------------- input → rods
  private control(team: Team, pad: Pad, dt: number): void {
    const c = this.teams[team];
    if (c.remote) {
      c.primary = c.remotePrimary;
    } else {
      const auto = this.autoPick(team, c.manual ? -1 : c.primary);
      if (pad.shift) {
        const next = c.primary + pad.shift;
        c.primary = next > 3 ? 0 : next < 0 ? 3 : next;
        c.manual = true;
        c.manualAuto = auto;
      } else if (c.manual && auto !== c.manualAuto) c.manual = false;
      if (!c.manual) c.primary = auto;
    }
    // slide
    for (let role = 0; role < 4; role++) {
      const r = this.rod(team, role);
      const act = this.isActive(r);
      r.tgt = c.remote ? Math.max(-r.travel, Math.min(r.travel, c.remoteOff[role])) : this.alignOff(r, pad.tx);
      const top = ROD_SPEED * c.speed * (c.remote ? 1.6 : act ? 1 : IDLE_ROD_K);
      const want = Math.max(-top, Math.min(top, (r.tgt - r.off) * 22));
      const dv = want - r.vOff, maxDv = ROD_ACC * (c.remote ? 2 : 1) * dt;
      r.vOff += Math.max(-maxDv, Math.min(maxDv, dv));
      const prev = r.off;
      r.off = Math.max(-r.travel, Math.min(r.travel, r.off + r.vOff * dt));
      if (r.off !== prev + r.vOff * dt) {
        // the bumper at the end of the travel
        if (Math.abs(r.vOff) > 6) this.events.push({ type: 'stop', team, role: r.role });
        r.vOff = 0;
      }
    }
    // spin: hold winds the steered rods back, letting go swings them
    const released = (c.prevHold && !pad.hold) || pad.release !== undefined;
    for (let role = 0; role < 4; role++) {
      const r = this.rod(team, role);
      const act = this.isActive(r);
      if (pad.hold && act && (r.state === 'idle' || r.state === 'charge' || (r.state === 'back' && Math.abs(r.ang) < 0.5))) {
        if (r.state !== 'charge') {
          r.state = 'charge'; r.charge = 0;
          // a ball lying behind the feet: lift them forward and loop over the top
          r.loop = (this.ball.z - r.z) * fwdOf(team) < -0.1;
        }
        r.charge = Math.min(1, r.charge + dt / CHARGE_T);
      } else if (r.state === 'charge' && (released || !act || !pad.hold)) {
        if (pad.release !== undefined) r.charge = Math.max(0, Math.min(1, pad.release));
        this.swing(r);
      } else if (released && act && r.state === 'idle' && pad.release !== undefined) {
        // a remote tap that arrived without its press: swing from where the rod is
        r.charge = Math.max(0, Math.min(1, pad.release));
        r.loop = (this.ball.z - r.z) * fwdOf(team) < -0.1;
        this.swing(r);
      }
    }
    c.prevHold = pad.hold;
  }

  private swing(r: Rod): void {
    r.state = 'swing';
    r.kicked = false;
    r.w = SWING_MIN + (SWING_MAX - SWING_MIN) * r.charge;
    r.end = r.loop ? Math.PI * 2 + SWING_END * 0.7 : SWING_END;
  }

  /** Spin of one rod for one sub-step (sets its angular speed). */
  private spin(r: Rod, h: number): void {
    const a0 = r.ang;
    switch (r.state) {
      case 'charge': {
        const wind = WIND_MIN + (WIND_MAX - WIND_MIN) * r.charge;
        const target = r.loop ? 0.45 + wind : -wind;
        const d = target - r.ang, m = WIND_SPEED * h;
        r.ang += Math.max(-m, Math.min(m, d));
        break;
      }
      case 'swing':
        r.ang += r.w * h;
        if (r.ang >= r.end) {
          r.ang = r.end - (r.end > Math.PI ? Math.PI * 2 : 0);
          r.state = 'back';
          r.w = 0;
          return;
        }
        break;
      case 'back':
        r.ang -= BACK_SPEED * h;
        if (r.ang <= 0) { r.ang = 0; r.state = 'idle'; }
        break;
      default:
        r.ang *= Math.exp(-14 * h);
    }
    r.w = (r.ang - a0) / h;
  }

  // ---------------------------------------------------------------- ball
  private subStep(h: number): void {
    for (const r of this.rods) this.spin(r, h);
    const b = this.ball;
    if (this.held) return;
    // drag, rolling resistance and the raised edges
    const sp = Math.hypot(b.vx, b.vz);
    const k = Math.exp(-DRAG * h);
    b.vx *= k; b.vz *= k;
    if (sp > 0) {
      const dec = Math.min(sp, ROLL * h);
      b.vx -= (b.vx / sp) * dec; b.vz -= (b.vz / sp) * dec;
    }
    const inBox = Math.abs(b.z) > HL;
    if (!inBox) {
      const ex = Math.abs(b.x) - (HW - 0.5);
      if (ex > 0) b.vx -= Math.sign(b.x) * SLOPE * (ex / 0.5) * h;
      const ez = Math.abs(b.z) - (HL - 0.45);
      if (ez > 0 && Math.abs(b.x) > GOAL_HW) b.vz -= Math.sign(b.z) * SLOPE * (ez / 0.45) * h;
      // the ends are dished toward the keeper, so a ball never dies out of everyone's reach
      if (Math.abs(b.z) > HL - 1.4 && Math.abs(b.x) > 1.45) b.vx -= Math.sign(b.x) * SLOPE * 0.7 * h;
      // the corner ramps
      if (Math.abs(b.x) > HW - 0.8 && Math.abs(b.z) > HL - 0.8) {
        b.vx -= Math.sign(b.x) * 3.2 * h; b.vz -= Math.sign(b.z) * 3.2 * h;
      }
    }
    b.x += b.vx * h;
    b.z += b.vz * h;
    this.walls();
    if (Math.abs(b.z) < HL + 0.2) for (const r of this.rods) this.figures(r);
  }

  private walls(): void {
    const b = this.ball, R = BALL_R;
    const inMouth = Math.abs(b.x) < GOAL_HW - R * 0.2;
    if (Math.abs(b.z) > HL - R && !inMouth && Math.abs(b.z) < HL + 0.05) {
      const s = Math.sign(b.z);
      if (b.vz * s > 0) {
        this.wallHit(Math.abs(b.vz));
        b.vz = -b.vz * WALL_E;
      }
      b.z = s * (HL - R);
    }
    if (Math.abs(b.z) >= HL) {
      // inside a goal box: its side walls and back
      const s = Math.sign(b.z);
      if (this.live && this.authority && Math.abs(b.z) > HL + R * 0.6) {
        this.live = false;
        const team: Team = s > 0 ? 1 : 0;
        this.events.push({ type: 'goal', team, speed: Math.hypot(b.vx, b.vz), x: b.x, z: b.z });
      }
      if (Math.abs(b.x) > GOAL_HW - R) { b.x = Math.sign(b.x) * (GOAL_HW - R); b.vx = -b.vx * 0.4; }
      if (Math.abs(b.z) > HL + GOAL_DEPTH - R) { b.z = s * (HL + GOAL_DEPTH - R); b.vz = -b.vz * 0.25; b.vx *= 0.6; }
      // a scored ball stays in the net (the lip of the box holds it)
      if (!this.live && Math.abs(b.z) < HL + R && b.vz * s < 0) { b.z = s * (HL + R); b.vz = -b.vz * 0.3; }
      return;
    }
    if (Math.abs(b.x) > HW - R) {
      const s = Math.sign(b.x);
      if (b.vx * s > 0) { this.wallHit(Math.abs(b.vx)); b.vx = -b.vx * WALL_E; }
      b.x = s * (HW - R);
    }
    // the goal posts (the corners of the mouths)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = sx * GOAL_HW, pz = sz * HL;
      const dx = b.x - px, dz = b.z - pz, d = Math.hypot(dx, dz);
      if (d < R + 0.05 && d > 1e-6) {
        const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz;
        b.x = px + nx * (R + 0.05); b.z = pz + nz * (R + 0.05);
        if (vn < 0) {
          b.vx -= 1.75 * vn * nx; b.vz -= 1.75 * vn * nz;
          if (-vn > 1.5) this.events.push({ type: 'post', speed: -vn, x: b.x, z: b.z });
        }
      }
    }
  }

  private wallHit(speed: number): void {
    if (speed > 1.2) this.events.push({ type: 'wall', speed, x: this.ball.x, z: this.ball.z });
  }

  /** Ball against one rod's figures (each foot a box in the table plane while it is down). */
  private figures(r: Rod): void {
    if (Math.cos(r.ang) < COS_LIFT) return;
    const b = this.ball, R = BALL_R;
    const f = fwdOf(r.team);
    const fz = this.footZ(r);
    if (Math.abs(b.z - fz) > FOOT_HT + R + 0.02) return;
    // the foot's own velocity: the spin moves it along z, the slide along x
    const vfz = f * Math.cos(r.ang) * FOOT_R * r.w;
    const vfx = r.vOff;
    for (let k = 0; k < r.n; k++) {
      const fx = this.figX(r, k);
      const cx = Math.max(fx - FOOT_HW, Math.min(fx + FOOT_HW, b.x));
      const cz = Math.max(fz - FOOT_HT, Math.min(fz + FOOT_HT, b.z));
      let nx = b.x - cx, nz = b.z - cz;
      let d = Math.hypot(nx, nz);
      if (d >= R) continue;
      if (d < 1e-6) {
        // the centre is inside the foot: out the way the foot is moving, else back where it came from
        nx = 0; nz = vfz !== 0 ? Math.sign(vfz) : (b.z >= fz ? 1 : -1); d = 0;
      } else { nx /= d; nz /= d; }
      // out of the foot
      if (d === 0) b.z = fz + nz * (FOOT_HT + R);
      else { b.x = cx + nx * R; b.z = cz + nz * R; }
      const rvx = b.vx - vfx, rvz = b.vz - vfz;
      const vn = rvx * nx + rvz * nz;
      if (vn >= 0) continue;
      const footFwd = vfz * f;   // how fast the foot moves toward the other goal
      const inSpeed = Math.hypot(b.vx, b.vz);
      // was the ball rolling toward this team's own goal (a save)?
      const toward = b.vz * -f > 1;
      if (r.state === 'swing' && r.kicked && nz * f > 0.2) {
        // the same swing again: the foot carries the ball along, no second kick
        if ((b.vz - vfz) * f < 0) b.vz = vfz + f * 0.5;
      } else if (r.state === 'swing' && footFwd > 4 && nz * f > 0.2) {
        // a kick: the speed from the foot's speed, the angle from where it landed and the slide
        const t = Math.min(1, Math.max(0, (footFwd - 8) / (SWING_MAX * FOOT_R - 8)));
        const speed = KICK_MIN + (KICK_MAX - KICK_MIN) * t;
        const edge = Math.max(-1, Math.min(1, (b.x - fx) / (FOOT_HW + R)));
        let vx = edge * KICK_ANGLE * speed + vfx * SLIDE_ANGLE;
        vx = Math.max(-speed * 0.6, Math.min(speed * 0.6, vx));
        const vz = Math.sqrt(Math.max(0.2, speed * speed - vx * vx)) * f;
        b.vx = vx; b.vz = vz;
        r.hitAge = 0; r.hitFig = k; r.hitPow = t; r.kicked = true;
        this.touch(r, speed);
        this.events.push({ type: 'kick', team: r.team, role: r.role, fig: k, speed, x: b.x, z: b.z, pow: t });
      } else {
        // a block (or a soft push from a moving foot)
        b.vx -= (1 + BLOCK_E) * vn * nx;
        b.vz -= (1 + BLOCK_E) * vn * nz;
        const out = Math.hypot(b.vx, b.vz);
        if (out > MAX_BALL) { b.vx *= MAX_BALL / out; b.vz *= MAX_BALL / out; }
        if (-vn > 1) {
          r.hitAge = 0; r.hitFig = k; r.hitPow = Math.min(1, -vn / 12);
          this.events.push({ type: 'block', team: r.team, role: r.role, fig: k, speed: inSpeed, x: b.x, z: b.z, toward });
        }
        this.touch(r, Math.hypot(b.vx, b.vz));
      }
      return;
    }
  }

  private touch(r: Rod, speed: number): void {
    this.lastTeam = r.team;
    this.lastRole = r.role;
    this.lastSpeed = speed;
  }

  // ---------------------------------------------------------------- a ball that will not move
  private stall(dt: number): void {
    const b = this.ball;
    if (this.held || !this.live || !this.authority) { this.slowT = 0; return; }
    const sp = Math.hypot(b.vx, b.vz);
    // a rod winding up next to the ball is about to play it
    const busy = this.rods.some((r) => r.state !== 'idle' && Math.abs(this.footZ(r) - b.z) < 1);
    if (sp > 1.2 || busy) { this.slowT = 0; this.nudged = false; return; }
    if (sp < 0.7) this.slowT += dt;
    if (this.slowT > NUDGE_AFTER && !this.nudged) {
      this.nudged = true;
      // a knock on the table: toward the middle line, a little sideways
      const a = Math.random() * Math.PI * 2;
      b.vx += Math.cos(a) * 1.6 - Math.sign(b.x) * 1.2;
      b.vz += Math.sin(a) * 1.6 - Math.sign(b.z) * 1.4;
      this.events.push({ type: 'nudge', x: b.x, z: b.z });
    }
    if (this.slowT > RESET_AFTER) {
      this.slowT = 0;
      this.events.push({ type: 'stall' });
    }
  }
}
