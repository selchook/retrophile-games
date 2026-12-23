// How Gem Match fits its levels to the player (ADAPTIVE on the menu). Pure numbers, shared by the
// Play scene and the balance bench (balance.ts), which chose them. The player's skill (-1..1) lives
// in the core (@core adaptive.ts).

/** Target score, moves, gem colours of the ten levels, as designed (skill 0). */
export const LEVELS: Array<[number, number, number]> = [
  [600, 18, 5], [900, 18, 5], [1200, 20, 5], [1100, 20, 6], [1400, 20, 6],
  [1700, 22, 6], [2000, 22, 6], [2300, 23, 6], [2600, 24, 6], [3000, 25, 6],
];

/** Points per move of a steady player on 5 and on 6 colours: skill is measured against these. */
export const PAR: Record<number, number> = { 5: 190, 6: 105 };

/** The numbers of the system, chosen with the bench. */
export const TUNE = {
  easy: 0.6,          // EASY: this share of every designed target, fixed
  up: 0.9, down: 0.5, // skill 1 = 90% more points per move than par, -1 = 50% fewer
  // the share of what this player usually makes in the level's moves that the target asks for
  tension: [0.24, 0.32, 0.36, 0.54, 0.6, 0.67, 0.73, 0.79, 0.85, 0.9],
  min: 0.5, max: 1.7, // the target stays within these shares of the designed one
  // how far one level moves the skill towards what it showed: the easy 5-colour levels say less
  learn: { 5: 0.12, 6: 0.35 } as Record<number, number>,
  loss: -0.12,        // a lost level eases the next run a little more
  giftFrom: 0.4,      // a gift once this share of the moves is played
  giftShort: 0.85,    // when the pace so far reaches less than this share of the target
  extraMoves: 3,      // added when the moves run out close to the target
  extraShare: 0.75,   // how close
  extraRun: 2,        // at most this often in a run
};

/** Moves a rewarded continue adds to the lost level (EASY and ADAPTIVE). */
export const CONTINUE_MOVES = 5;

export type Mode = 'easy' | 'adaptive';

/** The points per move a skill stands for, as a share of par. */
function paceOf(skill: number, tune = TUNE): number {
  return 1 + skill * (skill > 0 ? tune.up : tune.down);
}

/** The level's target for this player, in steps of 50. */
export function levelTarget(level: number, skill: number, mode: Mode, tune = TUNE): number {
  const [base, moves, colors] = LEVELS[level];
  const own = moves * PAR[colors] * paceOf(skill, tune) * tune.tension[level];
  const target = mode === 'easy' ? base * tune.easy : Math.max(base * tune.min, Math.min(base * tune.max, own));
  return Math.max(200, Math.round(target / 50) * 50);
}

/** Gifts (a special gem) a level may give: two to a struggling player, one to the others. */
export function giftsFor(skill: number): number {
  return skill <= -0.3 ? 2 : 1;
}

/** Time for a gift: enough of the level is played and the pace so far falls well short of the target. */
export function needsGift(s: { target: number; score: number; moves: number; total: number; gifts: number; skill: number }, tune = TUNE): boolean {
  const used = s.total - s.moves;
  if (s.moves <= 0 || s.score >= s.target || s.gifts >= giftsFor(s.skill)) return false;
  // the second gift waits for the later part of the level
  if (used < s.total * (tune.giftFrom + s.gifts * 0.3)) return false;
  return s.score + (s.score / used) * s.moves < s.target * tune.giftShort;
}

/** Out of moves but close: a few more, once per level and a few times per run. */
export function givesMoves(s: { target: number; score: number; usedHere: boolean; usedRun: number }, tune = TUNE): boolean {
  return !s.usedHere && s.usedRun < tune.extraRun && s.score < s.target && s.score >= s.target * tune.extraShare;
}

/** How a played level moves the skill: towards the points per move it showed, a little lower after a loss. */
export function skillDelta(skill: number, s: { score: number; used: number; colors: number; lost: boolean }, tune = TUNE): number {
  const over = s.score / Math.max(1, s.used) / PAR[s.colors] - 1;
  const shown = Math.max(-1, Math.min(1, over / (over > 0 ? tune.up : tune.down)));
  return (shown - skill) * tune.learn[s.colors] + (s.lost ? tune.loss : 0);
}
