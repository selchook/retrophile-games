#!/usr/bin/env node
// Which games a change touches, so CI builds and smoke-tests only those.
// Usage: node scripts/changed-games.mjs <base-ref> [--why]
//        node scripts/changed-games.mjs --canary   (just the canary set, e.g. for npm run test:gamepad)
// Prints the slugs separated by spaces, `all` when a dependency upgrade could break any game, or
// nothing when no game is affected (docs, scripts, tools, CI). --why explains the choice on stderr.
//
//   games/<slug>/, public/games/<slug>/       -> that game (not its guide.json or GDD.md: the guide
//                                               is page text on the platform and the GDD a design
//                                               document, neither part of the game)
//   public/assets/kenney/<pack>/...           -> the games that load that pack
//   public/assets/oga/<pack>/<dir>/...        -> the games that load sounds from that folder
//   public/assets/characters/, characters.ts  -> the games with player characters
//   src/core/three/                           -> sample 3D games, one per combination of what they use
//                                               (steering, 3D people, city, matcap / environment);
//                                               three/city/ -> the games with the city generator
//   src/words/<file>                          -> the games that import that word list
//   any other shared runtime (src/core, ...)  -> the canary set: one game for every combination of
//                                               style, orientation, online, physics, pixel art and
//                                               characters (an error in shared code shows up in
//                                               every game alike; the variants catch the rest;
//                                               adaptive ones run in both orientations)
//   package.json / package-lock.json          -> all (a library upgrade can break any game)
//   a Unity game ("engine": "unity"): games/<slug>/ (not guide.json or GDD.md) or its build in
//   public/games/<slug>/                      -> that game; shared runtime changes never pick Unity
//                                               games (they do not use src/core)
//   unity/, tools/unity-*, the Unity scripts, the vendored adapter, vite.config.ts and the test
//   scripts' Unity paths                      -> `unity-fixture`: test-changed runs `npm run test:unity`
// The full suite runs every night and on demand (Actions -> ci -> Run workflow): a shared change that
// breaks only a game outside the samples shows up there, so test the games closest to it by hand.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIXTURE_SLUG, unitySlugs } from './game-list.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = process.argv[2];
const why = process.argv.includes('--why');
const canaryOnly = process.argv.includes('--canary');
if (!base) { console.error('usage: changed-games.mjs <base-ref> [--why] | --canary'); process.exit(2); }

const slugsAll = readdirSync(join(root, 'games')).filter((s) => existsSync(join(root, 'games', s, 'index.html'))).sort();
const source = (dir) => readdirSync(dir).filter((f) => /\.(ts|json)$/.test(f)).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
const gameSrc = new Map(slugsAll.map((s) => [s, source(join(root, 'games', s))]));
const coreSrc = source(join(root, 'src', 'core'));
const unityAll = unitySlugs(root);
/** Files whose change can break the Unity pipeline: test:unity runs (the fixture). */
const UNITY_INFRA = /^(unity\/|tools\/unity-|scripts\/(check-unity|build-unity-adapter|unity-fixture|unity-meta|test-unity|game-list|smoke-test|platform-harness|console-noise|orient-runs)\.mjs$|src\/core\/ayvago\/adapter\.ts$|vite\.config\.ts$)/;
const usesCharacters = (s) => /loadCharacter\(/.test(gameSrc.get(s));
const uses3d = (s) => /from '@core\/three'/.test(gameSrc.get(s));
const metaOf = (s) => JSON.parse(readFileSync(join(root, 'games', s, 'game.json'), 'utf8'));
const usesCity = (s) => /\b(CityView|CityKit|KitLayer|CityBuilder)\b/.test(gameSrc.get(s));

/** One game per combination of the properties that change how the shared runtime behaves. */
function canary() {
  const pick = new Map();
  for (const s of slugsAll) {
    const src = gameSrc.get(s);
    const meta = metaOf(s);
    const sig = [
      meta.genres.includes('retro') ? 'retro' : 'modern',
      meta.orientation,
      meta.multiplayer ? 'online' : 'solo',
      (src.match(/physics: '(\w+)'/) || [])[1] ?? 'arcade',
      /pixelArt: true/.test(src) ? 'pixel' : 'smooth',
      usesCharacters(s) ? 'characters' : 'plain',
      uses3d(s) ? '3d' : '2d',
    ].join(' ');
    if (!pick.has(sig)) pick.set(sig, s);
  }
  return [...pick.values()];
}

/** Sample 3D games: one per combination of the parts of the 3D runtime they use. */
function canary3d() {
  const pick = new Map();
  for (const s of slugsAll.filter(uses3d)) {
    const src = gameSrc.get(s);
    const sig = [
      metaOf(s).orientation,
      /CarSteering/.test(src),
      /loadCharacter3d|loadMiniCharacter/.test(src),
      usesCity(s),
      /setEnvironment\(/.test(src),
    ].join(' ');
    if (!pick.has(sig)) pick.set(sig, s);
  }
  return [...pick.values()];
}

if (canaryOnly) {
  console.log(canary().sort().join(' '));
  process.exit(0);
}
const files = execFileSync('git', ['diff', '--name-only', `${base}...HEAD`], { cwd: root, encoding: 'utf8' })
  .split('\n').filter(Boolean);

const out = new Set();
let all = false;
const say = (f, what) => { if (why) console.error(`${f} -> ${what}`); };
const add = (f, list, what) => { list.forEach((s) => out.add(s)); say(f, `${what} (${list.length})`); };

for (const f of files) {
  let m;
  if (UNITY_INFRA.test(f)) { out.add(FIXTURE_SLUG); say(f, 'unity checks (test:unity)'); }
  if (/^(unity\/|tools\/unity-|scripts\/)/.test(f)) {
    // the Unity package and the scripts are tooling: no game's code
    if (!UNITY_INFRA.test(f)) say(f, 'no game');
  } else if (/^games\/[^/]+\/(guide\.json|GDD\.md)$/.test(f)) {
    say(f, 'no game (guide or design text)');
  } else if ((m = f.match(/^games\/([^/]+)\//) || f.match(/^public\/games\/([^/]+)\//))) {
    if (slugsAll.includes(m[1]) || unityAll.includes(m[1])) add(f, [m[1]], m[1]);
  } else if (/^package(-lock)?\.json$/.test(f)) {
    all = true; say(f, 'all');
  } else if (/^public\/assets\/characters\//.test(f) || /^src\/core\/(characters\.ts|character-rig\.json)$/.test(f)) {
    add(f, slugsAll.filter(usesCharacters), 'character games');
  } else if (/^src\/core\/three\/city\//.test(f)) {
    const list = slugsAll.filter(usesCity);
    if (list.length) add(f, list, 'city games');
    else say(f, 'no game uses the city generator');
  } else if (/^src\/core\/three\//.test(f)) {
    add(f, canary3d(), 'sample 3D games');
  } else if ((m = f.match(/^src\/words\/([^/]+)\.ts$/))) {
    // shared word lists: the games that import them (`from '../../src/words/tr'`)
    const re = new RegExp(`from '[./]*src/words/${m[1]}'`);
    add(f, slugsAll.filter((s) => re.test(gameSrc.get(s))), `games using src/words/${m[1]}`);
  } else if (/^src\/words\//.test(f)) {
    add(f, slugsAll.filter((s) => /from '[./]*src\/words\//.test(gameSrc.get(s))), 'games using src/words');
  } else if ((m = f.match(/^public\/assets\/kenney\/([^/]+)\//))) {
    const key = `${m[1]}/`;
    // 2D art is loaded by path ('pack/…'); 3D kits by name (loadKenney3d(load, key, 'pack', …))
    const usesPack = (s) => gameSrc.get(s).includes(key) || gameSrc.get(s).includes(`'${m[1]}'`);
    if (coreSrc.includes(`'${key}`) || coreSrc.includes(`\`${key}`)) add(f, canary(), 'canary (the core loads it)');
    else add(f, slugsAll.filter(usesPack), `games using kenney/${m[1]}`);
  } else if ((m = f.match(/^public\/assets\/oga\/([^/]+)\/(.+)\/[^/]+$/))) {
    const key = `${m[2]}/`;
    if (coreSrc.includes(`oga/${m[1]}`)) add(f, canary(), 'canary (the core loads it)');
    else add(f, slugsAll.filter((s) => gameSrc.get(s).includes(key)), `games using oga/${m[1]}/${m[2]}`);
  } else if (/^src\/(?!generated\/)/.test(f) || /^public\/assets\//.test(f) || /^(vite\.config\.ts|tsconfig\.json)$/.test(f)) {
    add(f, canary(), 'canary');
  } else say(f, 'no game');
}
if (all) console.log('all');
else console.log([...out].sort().join(' '));
