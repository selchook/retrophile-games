// Scans games/*/game.json, validates it and writes src/generated/registry.json for the portal.
// A Phaser game needs games/<slug>/index.html and main.ts. A Unity game ("engine": "unity") has
// neither: its WebGL build must be in public/games/<slug>/ (index.html and Build/). The registry
// records each game's engine ("phaser" or "unity").
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const gamesDir = join(root, 'games');
const GENRES = ['arcade', 'action', 'casual', 'puzzle', 'retro', 'sports', 'strategy', 'card', 'word'];
const errors = [];
const games = [];

for (const slug of readdirSync(gamesDir).sort()) {
  const dir = join(gamesDir, slug);
  const metaPath = join(dir, 'game.json');
  if (!existsSync(metaPath)) continue;
  let m;
  try {
    m = JSON.parse(readFileSync(metaPath, 'utf8'));
  } catch (e) {
    errors.push(`${slug}: game.json is not valid JSON (${e.message})`);
    continue;
  }
  const need = (cond, msg) => cond || errors.push(`${slug}: ${msg}`);
  need(m.id === slug, `id "${m.id}" must equal folder name`);
  for (const k of ['title', 'description', 'howTo']) need(m[k]?.tr && m[k]?.en, `${k}.tr and ${k}.en are required`);
  need(Array.isArray(m.genres) && m.genres.length && m.genres.every((g) => GENRES.includes(g)), `genres must be a subset of ${GENRES.join(',')}`);
  need(['adaptive', 'portrait', 'landscape'].includes(m.orientation), 'orientation must be adaptive|portrait|landscape');
  // the scenes behind the menu (src/core/menu-scene.ts): their names go into file names
  if (m.menuScenes) need(Array.isArray(m.menuScenes) && m.menuScenes.length > 1 && new Set(m.menuScenes).size === m.menuScenes.length && m.menuScenes.every((s) => /^[a-z0-9-]{1,24}$/.test(s)), 'menuScenes must be two or more different names of a-z, 0-9 and -');
  const engine = m.engine ?? 'phaser';
  need(['phaser', 'unity'].includes(engine), 'engine must be phaser (the default) or unity');
  if (engine === 'unity') {
    const build = join(root, 'public', 'games', slug);
    for (const f of ['index.html', 'Build']) need(existsSync(join(build, f)), `Unity build missing public/games/${slug}/${f} (Ayvago → Build WebGL… in Unity)`);
    for (const f of ['index.html', 'main.ts']) need(!existsSync(join(dir, f)), `a Unity game has no games/${slug}/${f}`);
    // its themed logo (store art and the game's menu title): tools/unity-logo/, docs/unity/AYVAGO_UNITY_SDK.md §7
    need(existsSync(join(dir, 'logo.ts')), `a Unity game needs games/${slug}/logo.ts (its themed logo; see games/luna-survey/logo.ts)`);
  } else {
    for (const f of ['index.html', 'main.ts']) need(existsSync(join(dir, f)), `missing ${f}`);
    // the themed HUD (rule): the game's menuTheme gives its chips and pause button a `hud` skin
    const themeSrc = readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(join(dir, f), 'utf8')).filter((s) => /\bmenuTheme\b|\bMenuTheme\b/.test(s));
    need(themeSrc.length > 0, 'needs a menuTheme (CLAUDE.md: every game is dressed like a 3D game)');
    need(themeSrc.some((s) => /(^\s*|[{,]\s*)hud\s*:\s*(\{|[A-Za-z_$][\w$.]*\s*(,|\}|$))/m.test(s)), 'its menuTheme needs a `hud` skin (HudSkin: the HUD chips and pause button in the game\'s own look; see games/crater-colony/menu.ts)');
  }
  games.push({ ...m, engine, thumb: existsSync(join(root, 'public', 'thumbs', `${slug}.png`)) ? `thumbs/${slug}.png` : null });
}

mkdirSync(join(root, 'src', 'generated'), { recursive: true });
writeFileSync(join(root, 'src', 'generated', 'registry.json'), JSON.stringify({ count: games.length, games }, null, 2));
if (errors.length) {
  console.error('Registry errors:\n  ' + errors.join('\n  '));
  process.exit(1);
}
console.log(`registry: ${games.length} games`);
