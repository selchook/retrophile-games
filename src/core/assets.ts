import Phaser from 'phaser';

// All shared art/audio lives in public/assets; games are served from games/<slug>/.
export const ASSET_ROOT = new URL('../../assets/', document.baseURI).href;

/**
 * A content tag for every folder of our own or converted files (vite.config.ts, `assetTags`), e.g.
 * { 'ayvago/purple-sector': '3fa92c1b' }. Browsers keep /assets/ files for a week (vercel.json), so a
 * file that changed under its old name would meet the new code as its old self: a cached car model
 * without the new parts left Purple Sector's loading bar at 100% for good. With the tag in the URL a
 * changed folder is a new address. Kenney's and OpenGameArt's files never change and carry none.
 */
declare const __ASSET_TAGS__: Record<string, string>;
const TAGS: Record<string, string> = typeof __ASSET_TAGS__ === 'undefined' ? {} : __ASSET_TAGS__;

/** URL of a file under public/assets, e.g. asset('kenney/space-shooter/png/laserblue01.png'). */
export const asset = (path: string): string => {
  const tag = TAGS[path.split('/').slice(0, -1).slice(0, 2).join('/')];
  return ASSET_ROOT + path + (tag ? '?v=' + tag : '');
};

/** Kenney shortcut: kenney('space-shooter/png/laserblue01.png'). */
export const kenney = (path: string): string => ASSET_ROOT + 'kenney/' + path;

/** Loads an audio file that exists as both .ogg and .mp3 (path without extension). */
export function loadAudio(load: Phaser.Loader.LoaderPlugin, key: string, pathNoExt: string): void {
  load.audio(key, [asset(pathNoExt + '.ogg'), asset(pathNoExt + '.mp3')]);
}

/** Shortcut for Kenney audio: loadSfx(load, 'laser', 'sfx-digital/audio/laser1'). */
export function loadSfx(load: Phaser.Loader.LoaderPlugin, key: string, kenneyPathNoExt: string): void {
  loadAudio(load, key, 'kenney/' + kenneyPathNoExt);
}
