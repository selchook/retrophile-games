// Adaptive difficulty: `difficulty: 'adaptive'` in a game's definition replaces NORMAL on the menu's
// switch with ADAPTIVE. The game then fits its levels to the player, so a beginner is not thrown out
// at once and a good player is not bored.
//
// The core keeps one number per game, the player's skill from -1 (needs help) through 0 (the
// designed curve) to 1 (wants more), remembered between rounds in the browser. The game reports how
// each level went with `adaptSkill(delta)` and reads `playerSkill()` when it builds the next one;
// what it changes (a target, a speed, a gift) is its own business.
//
// Rules for a game (new-game skill §7c):
// - an adaptive run is ranked like Normal (GHA_END says 'normal'), so help never pays points
//   by itself and a harder round is worth more points than an easier one;
// - it adapts to keep the round close, never to make the player lose at a chosen moment;
// - help the player can see (a gift, extra moves) is announced on screen.
import { storage } from './storage';
import { currentGame } from './registry';
import { offersDifficulty, isEasy } from './difficulty';

const key = (gameId: string) => `adaptive:${gameId}`;
const clamp = (v: number): number => Math.max(-1, Math.min(1, v));

/** True when this run adapts: the game opted in, the player is on ADAPTIVE, and it is not online. */
export function isAdaptiveRun(): boolean {
  return offersDifficulty() && currentGame().difficulty === 'adaptive' && !isEasy();
}

/** The player's skill at this game, -1..1; 0 (the designed curve) for a new player or a run that does not adapt. */
export function playerSkill(): number {
  if (!isAdaptiveRun()) return 0;
  const v = Number(storage.get<number>(key(currentGame().meta.id), 0));
  return Number.isFinite(v) ? clamp(v) : 0;
}

/** Moves the player's skill by `delta` (a level went well or badly) and returns it. Only in an adaptive run. */
export function adaptSkill(delta: number): number {
  if (!isAdaptiveRun() || !Number.isFinite(delta)) return playerSkill();
  const v = Math.round(clamp(playerSkill() + delta) * 1000) / 1000;
  storage.set(key(currentGame().meta.id), v);
  return v;
}
