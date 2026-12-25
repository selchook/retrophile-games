// Which scene plays behind the menu, for a game that has several (game.json `menuScenes`, e.g. the
// circuits of Purple Sector). The boot screen shows a still of it before the game has loaded, so the
// pick is made here, once per visit to the menu, and both read the same one.

import { currentGame } from './registry';
import { storage } from './storage';

let picked: string | null = null;
let stale = false;

/** The scene behind this menu (null: the game has just one). Another one after every round, never the same twice in a row. */
export function menuScene(): string | null {
  const { id, menuScenes: ids } = currentGame().meta;
  if (!ids?.length) return null;
  if (picked && !stale) return picked;
  stale = false;
  // the stills are captured one by one (scripts/menu-backdrops.mjs)
  const asked = new URLSearchParams(location.search).get('menubackdrop');
  if (asked !== null) return (picked = ids.includes(asked) ? asked : ids[0]);
  const key = `menuscene:${id}`, last = picked ?? storage.get<string>(key, '');
  const others = ids.filter((s) => s !== last);
  picked = others[Math.floor(Math.random() * others.length)] ?? ids[0];
  storage.set(key, picked);
  return picked;
}

/** A round has begun: the next menu gets another scene (a menu drawn anew for a language keeps its own). */
export function nextMenuScene(): void {
  stale = true;
}

/** The file of a scene's still: the first one's is the game's plain `menu-backdrop-<orientation>.webp`. */
export function menuStill(orient: string, scene: string | null): string {
  const first = currentGame().meta.menuScenes?.[0];
  return `menu-backdrop-${orient}${scene && scene !== first ? `-${scene}` : ''}.webp`;
}
