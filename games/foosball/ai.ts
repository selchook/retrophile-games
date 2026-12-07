// The CPU team: it plays through the same Pad as a player (where its men stand across the table,
// hold and release the kick), so it can do nothing a player cannot. Its skill (0..1) sets how
// quickly it reads the ball, how exactly it lines its men up, how fast its rods slide, how often it
// winds up a hard shot and how well it aims for the open side of the goal.
import { Sim, type Pad, type Team, fwdOf, HW, HL, BALL_R, FOOT_HW, GOAL_HW } from './sim';

export interface AiSkill {
  /** 0 (level 1) … 1 (level 5). */
  skill: number;
  /** Seconds between fresh reads of the ball. */
  react: number;
  /** How far off (table units) its lining up may be. */
  noise: number;
  /** Rod speed share. */
  speed: number;
  /** Chance to wind up a slow ball into a hard shot. */
  power: number;
  /** Chance to aim for the open side instead of straight on. */
  aim: number;
}

/** The ball's x when it reaches line z, bouncing off the side walls (or null if it never will). */
export function predictX(x: number, z: number, vx: number, vz: number, lineZ: number): number | null {
  if (Math.abs(vz) < 0.3) return null;
  const t = (lineZ - z) / vz;
  if (t < 0 || t > 2.5) return null;
  const span = HW - BALL_R;
  let px = x + vx * t;
  // fold the straight path back into the table
  const w = span * 2;
  px = ((px + span) % (w * 2) + w * 2) % (w * 2);
  px = px > w ? w * 2 - px : px;
  return px - span;
}

export class FoosAI {
  private tx = 0;
  private think = 0;
  private noiseX = 0;
  private hold = false;
  private holdFor = 0;
  private zoneT = 0;
  private cool = 0;
  private aimX = 0;

  constructor(readonly team: Team) {}

  reset(): void {
    this.tx = 0; this.think = 0; this.noiseX = 0; this.hold = false; this.holdFor = 0; this.zoneT = 0; this.cool = 0; this.aimX = 0;
  }

  update(sim: Sim, dt: number, s: AiSkill): Pad {
    const b = sim.ball, f = fwdOf(this.team);
    const other: Team = this.team === 0 ? 1 : 0;
    const p = sim.teams[this.team].primary;
    const prim = sim.rod(this.team, p);
    this.think -= dt;
    this.cool -= dt;
    if (this.think <= 0) {
      this.think = s.react * (0.75 + Math.random() * 0.5);
      this.noiseX = (Math.random() * 2 - 1) * s.noise;
      const coming = b.vz * f < -1.5;   // heading for our goal
      if (coming) {
        // defend: stand where the ball will cross our steered rod (and the keeper's line)
        const at = predictX(b.x, b.z, b.vx, b.vz, prim.z) ?? b.x;
        this.tx = at + this.noiseX;
      } else {
        // attack: line a foot up with the ball, off its middle when aiming for a corner
        const goalZ = f * HL;   // the goal this team attacks
        const keeper = sim.rod(other, 0);
        const keeperX = keeper.off;
        let gx = 0;
        if (Math.random() < s.aim) gx = keeperX > 0 ? -GOAL_HW * 0.62 : GOAL_HW * 0.62;
        else gx = (Math.random() * 2 - 1) * GOAL_HW * 0.5;
        this.aimX = gx;
        const dz = Math.abs(goalZ - b.z) || 1;
        // kick: vx ≈ edge * 0.42 * speed, vz ≈ speed → edge ≈ (gx - bx) / dz / 0.42
        const edge = Math.max(-0.8, Math.min(0.8, (gx - b.x) / dz / 0.42));
        const off = edge * (FOOT_HW + BALL_R);
        this.tx = b.x + b.vx * 0.12 - off + this.noiseX * 0.6;
      }
    }
    // the kick: when the ball sits in front of a steered foot
    let inZone = false;
    for (const role of sim.active(this.team)) {
      const r = sim.rod(this.team, role);
      const ahead = (b.z - r.z) * f;
      if (ahead < -0.8 || ahead > 0.85) continue;
      for (let k = 0; k < r.n; k++) {
        if (Math.abs(b.x - sim.figX(r, k)) < FOOT_HW + BALL_R * 0.9) { inZone = true; break; }
      }
      if (inZone) break;
    }
    this.zoneT = inZone ? this.zoneT + dt : 0;
    const speed = Math.hypot(b.vx, b.vz);
    if (this.hold) {
      this.holdFor -= dt;
      // let go when the wind-up is done, or when the ball is about to leave
      if (this.holdFor <= 0 || (!inZone && this.zoneT === 0)) { this.hold = false; this.cool = 0.25; }
    } else if (inZone && this.cool <= 0 && this.zoneT >= s.react * 0.5 && sim.live) {
      const slow = speed < 2.5;
      this.hold = true;
      this.holdFor = slow && Math.random() < s.power ? 0.25 + 0.3 * s.skill + Math.random() * 0.1 : 0.05;
    }
    return { tx: this.tx, hold: this.hold };
  }
}
