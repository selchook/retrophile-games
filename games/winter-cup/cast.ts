// Who competes in the Ayvago Winter Cup: the player as their ayvago.com character in 3D (the closest
// Kenney Mini Character, CHARACTER_MODELS in @core/three) and three rivals, each a different male
// Mini Character the player's model is not. Online, the second human (their own ayvago.com
// character) takes one rival's place and two rivals remain; their models come from the round's
// shared seed, so both screens show the same field.
import type Phaser from 'phaser';
import { CHARACTER_MODELS, MINI_MALES, miniKey, loadCharacter3d, loadMiniCharacter, playerCharacter3d } from '@core/three';
import { playerCharacter, peerCharacter, net } from '@core';

/** The rivals' names on the boards (first names, the same in Turkish and English). */
export const RIVAL_NAMES: Record<(typeof MINI_MALES)[number], string> = {
  'character-male-a': 'Aksel',
  'character-male-b': 'Timo',
  'character-male-c': 'Lars',
  'character-male-d': 'Mika',
  'character-male-e': 'Emil',
  'character-male-f': 'Oskar',
  'character-male-g': 'Viktor',
};

/** The officials and helpers at the venues (a starter, a coach at the hack). */
export const OFFICIAL_MODEL = 'character-worker';

/** File name of the player's model. */
export const playerModel = (): string => CHARACTER_MODELS[playerCharacter()];
/** File name of the online opponent's model. */
export const peerModel = (): string => CHARACTER_MODELS[peerCharacter()];

/** Model key of the player's athlete. */
export const playerKey = (): string => playerCharacter3d();
/** Model key of the online opponent's athlete. */
export const peerKey = (): string => miniKey(peerModel());

/** Queues every model the cup may show: the player's, the opponent's, all male rivals, the official. */
export function loadCast(load: Phaser.Loader.LoaderPlugin): void {
  loadCharacter3d(load);
  loadCharacter3d(load, peerCharacter());
  for (const m of MINI_MALES) loadMiniCharacter(load, m);
  loadMiniCharacter(load, OFFICIAL_MODEL);
}

/**
 * `n` distinct rival models, never the player's (nor the opponent's online), in an order drawn
 * from `rand` (Math.random solo, the round's seed online so both screens agree).
 */
export function pickRivals(n: number, rand: () => number = Math.random): { model: string; key: string; name: string }[] {
  const taken = new Set([playerModel()]);
  if (net.active) taken.add(peerModel());
  const pool = MINI_MALES.filter((m) => !taken.has(m)).sort();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n).map((m) => ({ model: m, key: miniKey(m), name: RIVAL_NAMES[m] }));
}
