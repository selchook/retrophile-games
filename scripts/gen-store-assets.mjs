// Store art for the Ayvago platform catalog, made from the games themselves:
//   public/games/<slug>/ayvago/cover-1920x1080.jpg   catalog / game page cover
//   public/games/<slug>/ayvago/icon-512.png          square icon
//   public/games/<slug>/ayvago/screenshot.jpg        in-game frame (platform Arcade theme tiles)
//   public/games/<slug>/ayvago/card-640x360.webp     catalog card (Minimal / Modern theme tiles)
//   public/games/<slug>/ayvago/card-1280x720.webp    the same card for high-density screens
//   public/games/<slug>/ayvago/card-tr-640x360.webp, card-tr-1280x720.webp  the Turkish cards: a
//                                                    frame from a run of the game in Turkish, with the
//                                                    Turkish logo
//   public/games/<slug>/ayvago/card-portrait-360x640.webp, card-portrait-720x1280.webp and the Turkish
//                                                    card-portrait-tr-*: an adaptive game's portrait card
//                                                    (phones), a frame from its phone run (the Turkish
//                                                    one from a phone run in Turkish)
//   public/games/<slug>/ayvago/logo-en.png, logo-tr.png  the title logo on a transparent background
//   public/thumbs/<slug>.png                         thumbnail for this repo's own portal
// Each game is opened (no intro), its menu and a few seconds of play are captured, then the
// captures are composed on a branded HTML template and rendered by Chromium. The card uses the
// busiest, most colourful of several frames from the run (frameStats) with only a small title logo.
// A game with a menu theme (src/core/menu-theme.ts) gets its themed logo (the English title,
// rendered by the game itself: window.__ayvago.menuLogo) on the card and the cover instead of the
// plain title, so it looks the same on ayvago.com as on its menu; the Turkish card gets the
// Turkish one (menuLogo('tr')), a plain card the Turkish title in upper case (tr-TR).
// Every card shows the game in its own language: the English cards come from a run with
// ?lang=en, the Turkish ones from a second run with ?lang=tr (the same CARD stage and `pick`), so
// a Turkish player's card shows the game's Turkish HUD, banners and labels.
// Usage: npm run build && node scripts/gen-store-assets.mjs [--dev] [--card-only] [slug ...]
//   --card-only   regenerate just the cards, both languages, an adaptive game's portrait cards
//                 included (covers, icons, screenshots and thumbnails stay)
//   --tr-cards    regenerate just the Turkish cards (card-tr-*, an adaptive game's card-portrait-tr-*)
//                 from runs in Turkish; the English cards and everything else stay as they are
//   --logo-only   regenerate just the logos (logo-en.png, logo-tr.png); a plain logo takes its colour
//                 from the game's current card, a themed one is rendered by the game
// An adaptive game (manifest orientation 'any': landscape on desktops and tablets, portrait on phones)
// is captured with ?orient=landscape for its card (cover-fit, like a landscape game), screenshot,
// icon and thumbnail, and once more with ?orient=portrait for its portrait card (the phone tile on
// ayvago.com: the liveliest frame of that run, the small logo at the bottom) and the phone on its
// cover, which shows the desktop frame and the phone side by side. A CARD entry's `phone` object
// overrides its settings for the phone run (say another `pick`).
// A Unity game ("engine": "unity") is driven through its test hooks (docs/unity/AYVAGO_UNITY_SDK.md
// §8): the menu frame once the state says `menu`, the `play` command, then the same scripted keys
// and taps; a frame is live while the state says `play`, and a pause a tap opened is closed with
// `resume`. Its CARD entry's `stage` is a name sent as `stage <name>` (the game's own staging).
// A Unity game draws its menu in Unity, so its themed logo comes from games/<slug>/logo.ts, drawn by
// the studio's tools/unity-logo/ page (dev server only: such a game needs --dev); without that file
// it gets the plain title logo. No COVER_HERO.
//   --unity-fixture  makes the whole set for the Unity fixture (scripts/unity-fixture.mjs; implies
//                 --dev) into a temporary folder (printed), never into public/
//   AYVAGO_TEST_PORT=<n> serves the games on that port instead of a random one.
//   CARD_FRAMES=<dir> keeps the card candidate frames (an adaptive game's phone run as
//   <slug>-portrait-<n>.png, the Turkish runs as <slug>-tr-<n>.png and <slug>-tr-portrait-<n>.png);
//   with --card-only --from-frames the cards are re-composed from them without opening the games
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { deflateSync, crc32 } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { FIXTURE_SLUG, metaOf } from './game-list.mjs';
import { useUnityFixture } from './unity-fixture.mjs';
import { testPort } from './test-port.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const unityFixture = args.includes('--unity-fixture');
const dev = args.includes('--dev') || unityFixture;
if (unityFixture) useUnityFixture();
// the fixture's art goes to a temporary folder, never into public/
const fixtureOut = unityFixture ? mkdtempSync(join(tmpdir(), 'ayvago-unity-fixture-art-')) : null;
const cardOnly = args.includes('--card-only');
const logoOnly = args.includes('--logo-only');
const trCards = args.includes('--tr-cards');
const only = args.filter((a) => !a.startsWith('--'));
const slugs = unityFixture ? [FIXTURE_SLUG] : (only.length ? only : readdirSync(join(root, 'public', 'games')))
  .filter((s) => existsSync(join(root, 'public', 'games', s, 'ayvago.json')));

/** The manifest fields the art uses, for the fixture (which has no ayvago.json). */
function fixtureManifest() {
  const g = metaOf(root, FIXTURE_SLUG);
  return { id: g.id.replace(/-/g, ''), title: g.title, description: g.description, category: g.genres[0], categories: g.genres, orientation: g.orientation === 'adaptive' ? 'any' : g.orientation };
}

// Cover title size: smaller for long titles, and small enough that the longest word fits the text column.
/**
 * The cover's description size: 40 px, smaller for a long text so the column (brand, logo, text,
 * category chip) still fits the 1080 px height (a themed logo with its emblem is taller).
 */
function descSize(text) {
  return text.length <= 420 ? 40 : Math.max(24, Math.round(38 * Math.sqrt(420 / text.length)));
}

function titleSize(title) {
  const size = title.length > 14 ? 74 : 92;
  const longest = Math.max(...title.split(/[\s-]+/).map((w) => w.length));
  return longest * size > 840 ? Math.floor(760 / longest) : size;
}

const font = (pkg, file) => readFileSync(join(root, 'node_modules', '@fontsource', pkg, 'files', file)).toString('base64');
const FONTS = `
@font-face { font-family: P2P; src: url(data:font/woff2;base64,${font('press-start-2p', 'press-start-2p-latin-400-normal.woff2')}) format('woff2'); }
@font-face { font-family: P2P; src: url(data:font/woff2;base64,${font('press-start-2p', 'press-start-2p-latin-ext-400-normal.woff2')}) format('woff2'); unicode-range: U+0100-024F, U+1E00-1EFF; }
@font-face { font-family: PTR; src: url(data:font/woff;base64,${readFileSync(join(root, 'src', 'core', 'fonts', 'ayvago-pixel-tr.woff')).toString('base64')}) format('woff'); unicode-range: U+0130, U+00D6, U+00DC; }
@font-face { font-family: PX; font-weight: 700; src: url(data:font/woff2;base64,${font('pixelify-sans', 'pixelify-sans-latin-700-normal.woff2')}) format('woff2'); }
@font-face { font-family: PX; font-weight: 700; src: url(data:font/woff2;base64,${font('pixelify-sans', 'pixelify-sans-latin-ext-700-normal.woff2')}) format('woff2'); unicode-range: U+0100-024F, U+1E00-1EFF; }
@font-face { font-family: MT; font-weight: 700; src: url(data:font/woff2;base64,${font('fredoka', 'fredoka-latin-700-normal.woff2')}) format('woff2'); }
@font-face { font-family: MT; font-weight: 700; src: url(data:font/woff2;base64,${font('fredoka', 'fredoka-latin-ext-700-normal.woff2')}) format('woff2'); unicode-range: U+0100-024F, U+1E00-1EFF; }
@font-face { font-family: MT; font-weight: 700; src: url(data:font/woff;base64,${readFileSync(join(root, 'src', 'core', 'fonts', 'ayvago-fredoka-tr-700.woff')).toString('base64')}) format('woff'); unicode-range: U+011E-011F, U+0130, U+015E-015F; }
@font-face { font-family: MB; font-weight: 800; src: url(data:font/woff2;base64,${font('nunito', 'nunito-latin-800-normal.woff2')}) format('woff2'); }
@font-face { font-family: MB; font-weight: 800; src: url(data:font/woff2;base64,${font('nunito', 'nunito-latin-ext-800-normal.woff2')}) format('woff2'); unicode-range: U+0100-024F, U+1E00-1EFF; }`;

// Modern games (every genre but retro, src/core/style.ts) get the modern fonts and no scanlines.
const isModern = (m) => !(m.categories ?? [m.category]).includes('retro');
const modernCss = `
  .brand, h1, .chip, .name { font-family: MT !important; font-weight: 700 !important; letter-spacing: 1px !important; }
  h1 { line-height: 1.05 !important; }
  p, body { font-family: MB !important; font-weight: 800 !important; }
  .scan { display: none; }
  .chip { border-radius: 999px; padding: 14px 28px !important; }
  .shot { border-radius: 28px; overflow: hidden; }
  .frame { border-radius: 0; }`;
const mark = readFileSync(join(root, 'public', 'assets', 'ayvago', 'boot_mark.png')).toString('base64');

// Primary platform category (the game's first genre) shown as a chip on the cover.
/** Renders the captured frame at 540×960 (960×540 landscape) as a compact JPEG. */
async function renderScreenshot(browser, b64, land, path) {
  const [w, h] = land ? [960, 540] : [540, 960];
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(`<body style="margin:0"><img src="data:image/png;base64,${b64}" style="width:${w}px;height:${h}px;display:block">`);
  await page.screenshot({ path, type: 'jpeg', quality: 82 });
  await page.close();
}

// Games starring a player character get the character on the cover, large and in a pose from
// the game, so the art matches what players see (public/assets/characters/<id>/<pose>.png).
const COVER_HERO = {
  archery: ['explorer', 'action2'],
  'bomb-maze': ['soldier', 'cheer1'],
  'coin-catcher': ['rookie', 'cheer2'],
  'dungeon-dash': ['explorer', 'action2'],
  'head-soccer': ['adventurer', 'kick'],
  'jetpack-rush': ['soldier', 'jump'],
  'penalty-kick': ['zombie', 'kick'],
  'pixel-runner': ['rookie', 'walk1'],
  'platform-hopper': ['explorer', 'jump'],
  'rope-swing': ['adventurer', 'hang'],
  'sky-jumper': ['zombie', 'jump'],
  'tito-tank': ['soldier', 'cheer1'],
};
const heroImage = (slug) => {
  const h = COVER_HERO[slug];
  return h && readFileSync(join(root, 'public', 'assets', 'characters', h[0], `${h[1]}.png`)).toString('base64');
};

const CATEGORY = {
  arcade: 'ARCADE', action: 'ACTION', casual: 'CASUAL', puzzle: 'PUZZLE', retro: 'RETRO',
  sports: 'SPORTS', strategy: 'STRATEGY', card: 'CARD', word: 'WORD',
};

/** Whether the art is laid out as landscape: landscape games and adaptive ones ('any'). */
const landOf = (m) => m.orientation === 'landscape' || m.orientation === 'any';

function coverHtml(m, menu, play, hero, logo, phone = null) {
  const land = landOf(m);
  const shot = (b64, cls) => `<div class="shot ${cls}"><img src="data:image/png;base64,${b64}"></div>`;
  return `<!doctype html><html><head><style>${FONTS}
  * { box-sizing: border-box; margin: 0; }
  body { width: 1920px; height: 1080px; overflow: hidden; background: #201e1d; font-family: PX; color: #f3f2f2; position: relative; }
  .glow { position: absolute; inset: -200px; background: radial-gradient(circle at 75% 55%, rgba(236,48,19,.45), transparent 55%), radial-gradient(circle at 10% 90%, rgba(62,230,255,.18), transparent 45%); }
  .scan { position: absolute; inset: 0; background: repeating-linear-gradient(0deg, rgba(0,0,0,.22) 0 2px, transparent 2px 5px); z-index: 5; pointer-events: none; }
  .left { position: absolute; left: 110px; top: 0; bottom: 0; width: ${land ? 760 : 900}px; display: flex; flex-direction: column; justify-content: center; gap: 36px; z-index: 2; }
  .brand { display: flex; align-items: center; gap: 18px; font-family: P2P; font-size: 26px; letter-spacing: 4px; }
  .brand .mark { width: 58px; height: 58px; }
  .brand b { color: #ec3013; font-size: 16px; letter-spacing: 6px; font-weight: normal; }
  h1 { font-family: P2P; font-weight: normal; font-size: ${titleSize(m.title.en)}px; line-height: 1.25; color: #ffd23f; text-shadow: 0 10px 0 #000, 0 0 40px rgba(255,210,63,.35); }
  p { font-size: ${descSize(m.description.en)}px; font-weight: 700; line-height: 1.3; color: #d8d4d2; max-width: 820px; }
  .chip { align-self: flex-start; font-family: P2P; font-size: 20px; background: #ec3013; color: #fff; padding: 14px 20px; box-shadow: 0 6px 0 #000; }
  .shot { position: absolute; z-index: 3; border: 10px solid #0a0909; box-shadow: 0 30px 0 rgba(0,0,0,.5), 0 0 0 4px #ec3013; background: #000; }
  .shot img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .p1 { width: 420px; height: 747px; right: 150px; top: 166px; transform: rotate(3deg); }
  .p2 { width: 330px; height: 587px; right: 560px; top: 300px; transform: rotate(-5deg); opacity: .9; }
  .l1 { width: 900px; height: 506px; right: 90px; top: 230px; transform: rotate(2deg); }
  .a1 { width: 860px; height: 484px; right: 150px; top: 170px; transform: rotate(2deg); }
  .a2 { width: 270px; height: 480px; right: 70px; top: 500px; transform: rotate(-4deg); }
  .hero { position: absolute; z-index: 4; height: 470px; bottom: 30px; filter: drop-shadow(0 18px 0 rgba(0,0,0,.55)) drop-shadow(0 0 30px rgba(255,210,63,.25)); image-rendering: auto; }
  .hero.p { left: ${land ? 0 : 880}px; }
  .hero.l { left: 790px; }
  .logo-img { display: block; align-self: flex-start; max-width: ${land ? 740 : 820}px; max-height: 330px; margin: -10px 0 -6px -14px;
    filter: drop-shadow(0 12px 18px rgba(0,0,0,.55)); }
  ${isModern(m) ? modernCss : ''}
  </style></head><body><div class="glow"></div>
  <div class="left">
    <div class="brand"><img class="mark" src="data:image/png;base64,${mark}">AYVAGO <b>GAMES</b></div>
    ${logo ? `<img class="logo-img" src="data:image/png;base64,${logo}">` : `<h1>${m.title.en.toUpperCase()}</h1>`}
    <p>${m.description.en}</p>
    <span class="chip">${CATEGORY[m.category] ?? 'ARCADE'}</span>
  </div>
  ${phone ? shot(play, 'a1') + shot(phone, 'a2') : land ? shot(play, 'l1') : shot(menu, 'p2') + shot(play, 'p1')}
  ${hero ? `<img class="hero ${land ? 'l' : 'p'}" src="data:image/png;base64,${hero}">` : ''}
  <div class="scan"></div></body></html>`;
}

function iconHtml(m, play) {
  return `<!doctype html><html><head><style>${FONTS}
  * { margin: 0; box-sizing: border-box; }
  body { width: 512px; height: 512px; overflow: hidden; background: #201e1d; position: relative; }
  .crop { position: absolute; inset: 0; background: url(data:image/png;base64,${play}) center 72% / cover; filter: saturate(1.15); }
  .shade { position: absolute; inset: 0; background: linear-gradient(rgba(0,0,0,.85), transparent 45%); }
  .name { position: absolute; left: 28px; right: 110px; top: 34px; font-family: P2P; font-size: ${m.title.en.length > 12 ? 30 : 38}px; line-height: 1.3; color: #ffd23f; text-shadow: 0 5px 0 #000; }
  .frame { position: absolute; inset: 0; border: 14px solid #ec3013; }
  .mark { position: absolute; right: 26px; bottom: 26px; width: 64px; height: 64px; filter: drop-shadow(0 4px 0 #000); }
  ${isModern(m) ? modernCss : ''}
  </style></head><body><div class="crop"></div><div class="shade"></div>
  <img class="mark" src="data:image/png;base64,${mark}">
  <div class="name">${m.title.en.toUpperCase()}</div><div class="frame"></div></body></html>`;
}

// ---- Catalog card: a 16:9 in-game frame with a small title logo, no other text. ----
// The logo sits bottom-left: the platform tile draws its "New" / "Coming soon" badges top-left.
// Laid out at 640×360 CSS px and rendered at device scale 1 and 2, so both sizes are drawn
// natively sharp. Per-game tuning when the default capture misses the action:
//   wait    ms to let the round start (banners, countdowns) before the scripted play
//   pick    candidate frame to use (index into CAPTURES) instead of the liveliest one
//   accent  logo fill colour instead of the one taken from the frame
//   stage   source of an async function run in the page once Play is active, to set up the
//           scene the card should show through the game's own test hooks (a feature screen,
//           a busy moment). With a stage the scripted play sends no input: the captures are
//           taken of the staged scene as it runs.
//   phone   an adaptive game's overrides for the phone run (portrait card, phone on the cover),
//           e.g. { pick: 2 }; the stage itself reads the orientation (game.scale) when it differs
// The picks below were chosen by eye on the November 2026 run (frames without a round-start,
// "wrong" or game-over banner); check them when the cards are regenerated.
const CARD = {
  // a 3D tip-off that runs slowly in software WebGL: wait for the ball to be in play
  'blacktop-kings': { wait: 30000 },
  // Air Hockey's card shows a live rally: the default capture caught the serve (a still puck) or
  // a "CONCEDED!" banner, so once the countdown is over the stage strikes the puck up the table
  // from the player's mallet; the frames show it flying with its trail and the CPU going for it.
  'air-hockey': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 100 && p.phase !== 'live'; i++) await new Promise((r) => setTimeout(r, 100));
      const puck = p.pucks[0];
      p.me.x = 470; p.me.y = 1010;
      puck.x = 430; puck.y = 900; puck.vx = -620; puck.vy = -1450;
      await new Promise((r) => setTimeout(r, 120));
    }`,
    // frame 1: the puck streaking at the CPU's goal (later frames reach the goal and its replay)
    pick: 1,
  },
  // Clover Farm's card shows a grown farm at work: the default capture caught a new farm's first
  // minute (bare plots, a tutorial hint), so the stage grows the farm through the game's own test
  // hook (testFarm('mid'): four parcels, the first buildings, crops at every stage, animals and
  // orders), runs it forward on the game's own autopilot and hides the hint line.
  'clover-farm': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const g = () => window.__ayvago?.game?.scene?.getScene('Play');
      for (let i = 0; i < 300 && !(g() && g().sim && g().view); i++) await sleep(100);
      const p = g();
      p.testFarm('mid');
      p.fastForward(20);
      p.auto(true);
      p.hideHint();
      p.hideHint = () => {};
      p.showHint = () => {};
      p.hintQueue = [];
      p.hint.setVisible(false);
      p.hintIcon.setVisible(false);
      p.settle();
      await sleep(800);
    }`,
  },
  // Color Gate's card shows the ball on its way through the gates: random taps lost the lives in
  // the first ring, so the stage hops like the menu's bot (demo.ts): near the top of each hop it
  // plays the next half second forward against the turning rings and sliding bars (the course's
  // own wrongAt) and hops when its colour will meet its colour, through the game's own hop().
  'color-gate': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      const PAL = [0x3ee6ff, 0xff4fa3, 0xffd23f, 0x8b5cff];
      const clear = (hop, secs) => {
        let y = p.ball.y, v = hop ? -650 : p.vy;
        const scroll = p.cameras.main.scrollY;
        for (let t = 0; t < secs; t += 1 / 60) {
          v = Math.min(v + 1750 / 60, 1100); y += v / 60;
          if (y - scroll > 1130) return false;
          for (const g of p.course.gates) if (Math.abs(y - g.y) < 300 && p.course.wrongAt(g, 360, y, PAL[p.colorIdx], t)) return false;
        }
        return true;
      };
      let last = 0;
      p.hop();
      const id = setInterval(() => {
        if (p.dead || p.isOver || p.vy < -60 || Date.now() - last < 160) return;
        if (clear(true, 0.5) || !clear(false, 0.14)) { p.hop(); last = Date.now(); }
      }, 30);
      p.events.once('shutdown', () => clearInterval(id));
      await wait(2500);
    }`,
  },
  // Color Road's card shows a run under way: random steering soon rolled into a wrong block, so the
  // stage starts a few levels in (four lanes, a faster road) and slides the ball towards a lane of
  // its own colour before each row, like the menu's bot (demo.ts); the rows, gates, smashes and
  // colour switches are the game's own.
  'color-road': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      p.tweens.killTweensOf(p.hint); p.hint.setAlpha(0);
      p.level = 4; p.speed = 4.4; p.passedRows = 36; p.updateHud();
      const LW = 290;
      const id = setInterval(() => {
        if (p.dead || p.isOver) return;
        const row = p.rows.filter((r) => !r.done && r.z > 1).sort((a, b) => a.z - b.z)[0];
        if (!row) return;
        let c = p.colour;
        for (const g of p.gates.filter((q) => !q.done && q.z > 1 && q.z < row.z)) c = g.cols[0];
        const gate = p.gates.find((q) => !q.done && q.z > 1 && q.z < row.z);
        let lane = row.cells.findIndex((v) => v === c);
        if (lane < 0) lane = row.cells.findIndex((v) => v === 99 || v === -1);
        if (lane < 0) return;
        let x = -LW + ((lane + 0.5) * 2 * LW) / row.n;
        if (gate && gate.cols.length === 2) x = Math.min(x, -40);
        p.bx += Math.max(-26, Math.min(26, x - p.bx));
      }, 30);
      p.events.once('shutdown', () => clearInterval(id));
      await wait(2000);
    }`,
  },
  // Color Wheel's card shows a wave in full flow: random taps soon turned a wrong colour to the
  // first dot, so the stage plays a few waves in (five colours, pairs and rainbows) and taps the
  // ring round through the game's own step() to the colour of the dot that lands first, like the
  // menu's bot (demo.ts).
  'color-wheel': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 60 && p.state !== 'play'; i++) await wait(100);
      p.tweens.killTweensOf(p.hint); p.hint.setVisible(false);
      while (p.wave < 4) p.nextWave();
      const id = setInterval(() => {
        if (p.state === 'dead' || p.isOver) return;
        const next = p.dots.filter((d) => d.col >= 0).sort((a, b) => (a.dist - 163) / a.speed - (b.dist - 163) / b.speed)[0];
        if (!next) return;
        const step = p.stepDeg, k = p.cols.indexOf(next.col);
        let r = Math.round((next.ang - (k + 0.5) * step) / step) * step;
        while (r - p.rot > 180) r -= 360;
        while (p.rot - r > 180) r += 360;
        if (Math.abs(r - p.rot) > 1) p.step(Math.sign(r - p.rot));
      }, 100);
      p.events.once('shutdown', () => clearInterval(id));
      await wait(3500);
    }`,
  },
  // Color Bounce's card shows a climb in progress: random taps soon end the run and its result
  // screen's MENU sent the old capture back to the menu, so the stage starts the climb and a small
  // in-page bot steps the ball's colour to the one under the landing marker (the game's own press
  // and landing rules), and the frames show the ball hopping up the tower.
  'color-bounce': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      p.press(1);
      const id = setInterval(() => {
        if (p.dead || p.isOver || !p.flying) return;
        const to = p.bars[p.cur + 1], left = (1 - p.u) * p.flight;
        for (let c = 0; c < p.k; c++) if (p.tower.landColour(to, to.lx, c, Math.max(0, left)) === c) { if (p.colour !== c) p.press(1); break; }
      }, 110);
      p.events.once('shutdown', () => clearInterval(id));
      await wait(3000);
    }`,
  },
  // Archery's card shows a round under way: the default capture caught round 1's banner with the
  // logo over the archer. The stage moves on to round 6 through the game's own round setup (a
  // farther, smaller target swinging on its rail, wind), puts two arrows in the face, draws the
  // bow and looses the third through the game's own shot at the height the target will reach, so
  // the frames show the arrow on its arc with its trail.
  archery: {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 100 && p.phase !== 'aim'; i++) await wait(100);
      p.round = 5; p.nextRound();
      for (let i = 0; i < 100 && p.phase !== 'aim'; i++) await wait(100);
      const R = p.range;
      R.plant(-R.tr * 0.15, 0.14); R.plant(R.tr * 0.3, 0.2);
      p.arrowsLeft = 3; p.roundScore = 17; p.updatePanel();
      R.angle = -0.36;
      for (let k = 0; k <= 10; k++) { R.power = k / 10 * 0.8; await wait(40); }
      // the power that meets the face (the game's own flight: gravity 900, wind, 600-1750 px/s)
      const cross = (pow, y0) => {
        const v = 600 + 1150 * pow; let x = R.gx + Math.cos(R.angle) * 30, y = R.gy + Math.sin(R.angle) * 30;
        let vx = Math.cos(R.angle) * v, vy = Math.sin(R.angle) * v;
        for (let t = 0; t < 4; t += 1 / 180) { const px = x, py = y; vy += 900 / 180; vx += R.wind / 180; x += vx / 180; y += vy / 180;
          if (px < R.tx && x >= R.tx) return { y: py + (y - py) * (R.tx - px) / (x - px), t }; if (y > 610) return null; }
        return null;
      };
      let lo = 0.05, hi = 1, t = 0.8;
      const yAt = (s) => R.tyBase + Math.sin(R.tt + R.tspeed * s) * R.amp;
      for (let pass = 0; pass < 2; pass++) {
        lo = 0.05; hi = 1;
        for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2, c = cross(m); if (!c || c.y > yAt(t)) lo = m; else { hi = m; t = c.t; } }
      }
      R.power = (lo + hi) / 2;
      // loosed as the captures begin: the frames show it on its arc or just in the face
      setTimeout(() => p.shoot(), 800);
    }`,
    pick: 0,
  },
  // Axe Throw's card shows a log bristling with axes: the default capture caught stage 3's banner
  // with one axe in the log. The stage moves on to stage 7 through the game's own stage setup (a
  // faster spin, grey axes, apples), sticks four axes of the stage in the log and throws the next
  // through the game's own throw when the spot it will reach is clear.
  'axe-throw': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 100 && p.busy; i++) await wait(100);
      p.stage = 7; p.setupStage();
      for (let i = 0; i < 100 && p.busy; i++) await wait(100);
      const log = p.log, free = (phi) => !log.clashes(phi) && log.stuck.every((s) => Math.abs(Math.atan2(Math.sin(s.phi - phi), Math.cos(s.phi - phi))) > 0.45);
      for (let n = 0, k = 0; n < 4 && k < 80; k++) {
        const phi = (k * 2.39996) % (Math.PI * 2) - Math.PI;
        if (free(phi)) { log.addStuck(phi, true); p.thrown++; p.icons[p.thrown - 1]?.setTint(0x333333).setAlpha(0.45); n++; }
      }
      await wait(1200);
      for (let i = 0; i < 60; i++) {
        if (!log.clashes(log.bottomPhi(log.c.rotation + log.speed * 0.146))) { p.throwAxe(); break; }
        await wait(30);
      }
    }`,
  },
  // Lunar Lander's cards show the module on its final approach: the stage brings up level 2 (no wind)
  // through the game's own level setup, sets the module low over the wide x2 pad, upright, and holds
  // the engine in pulses (a stand-in for the Up key) so it sinks at about 6 px/s, flame, exhaust and dust
  // on, the speed chips green.
  'lunar-lander': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      p.level = 1; p.setScore(250); p.nextLevel();
      await wait(1900);
      const pad = [...p.pads].sort((a, b) => b.x1 - b.x0 - (a.x1 - a.x0))[0];
      Object.assign(p.craft, { x: (pad.x0 + pad.x1) / 2 - 6, y: pad.y - 120, vx: 3, vy: 20, ang: 0, fuel: 740 });
      p.upKeys = [{ get isDown() { return p.craft.vy > 6; } }];
    }`,
  },
  // Nine Men's Morris' cards show a game well under way: the stage sets both sides' stones on the
  // board (a few still in hand) and plays the player's stone that closes a mill through the game's
  // own input path, so the frames show the gold mill, the MILL! chip and the rival's stones ringed
  // for the taking. Both orientations (the layout is the game's).
  'nine-mens-morris': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 100 && p.turn !== 'player'; i++) await wait(100);
      const me = p.mine, op = 3 - me, board = new Int8Array(24), hand = [0, 0, 0];
      for (const i of [0, 3, 4, 13, 19, 22]) board[i] = me;
      for (const i of [1, 7, 9, 16, 17, 20, 11]) board[i] = op;
      hand[me] = 3; hand[op] = 2;
      p.st = { board, hand, turn: me, quiet: 0 };
      p.view.setBoard(board);
      p.updateHud();
      p.setTurn('player');
      await wait(500);
      p.cur = 5; p.act(5);                                   // 3-4-5: a mill
      p.cur = 16; p.placeCursor();                           // the cursor on a stone to take
      await wait(250);
    }`,
  },
  // Hex's cards show a round well under way: the stage plays the player's stones through the
  // game's own move path (a free cell next to the stones already down, near the middle) against the
  // first rival until both colours spread over the board, then leaves the player to move. Both
  // orientations (the layout is the game's).
  'hex-bridge': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      const N = 11, NB = [[0, -1], [1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0]];
      for (let placed = 0, i = 0; placed < 9 && i < 400; i++) {
        if (p.turn === 'player') {
          const free = [];
          for (let k = 0; k < N * N; k++) {
            if (p.board[k]) continue;
            const r = Math.floor(k / N), c = k % N;
            const near = NB.some(([dr, dc]) => r + dr >= 0 && r + dr < N && c + dc >= 0 && c + dc < N && p.board[(r + dr) * N + c + dc]);
            if ((near || placed === 0) && Math.abs(r - 5) <= 4 && Math.abs(c - 5) <= 4) free.push(k);
          }
          p.cur = free[Math.floor(Math.random() * free.length)];
          p.placeCursor(); p.playerMove(); placed++;
        }
        await wait(120);
      }
      for (let i = 0; i < 40 && p.turn !== 'player'; i++) await wait(100);
      p.cur = 60; p.placeCursor();
    }`,
  },
  // Sea Battle's cards show a battle well under way: the stage deploys the dealt fleet and fires
  // through the game's own shot path (a miss, a ship sunk, more misses, hits burning on the
  // carrier), each miss handing the rival a shot at the player's fleet, then leaves the sight on
  // the target sea for the player's next shot. Both orientations (the layout is the game's).
  'sea-battle': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      const N = 10;
      const cells = (s) => Array.from({ length: s.len }, (_, k) => s.h ? (s.y * N + s.x + k) : ((s.y + k) * N + s.x));
      p.confirmPlacement();
      for (let i = 0; i < 60 && !(p.phase === 'battle' && p.turn === 'aim'); i++) await wait(100);
      const by = (len) => p.enemy.find((s) => s.len === len);
      const water = [];
      for (let i = 0; i < N * N; i++) if (!p.enemyOcc[i] && (i % N) > 1 && (i % N) < 8 && ((i * 7) % 11) < 4) water.push(i);
      const plan = [water[0], ...cells(by(2)), water[1], ...cells(by(3)), water[2], water[3], ...cells(by(5)).slice(1, 3), water[4]];
      for (const i of plan) {
        for (let k = 0; k < 80 && p.turn !== 'aim'; k++) await wait(100);
        if (p.phase !== 'battle') break;
        p.cur = i; p.cross.setPosition(p.view.cx(p.BIG, i), p.view.cy(p.BIG, i));
        p.fire(i);
        await wait(250);
      }
      for (let k = 0; k < 80 && p.turn !== 'aim'; k++) await wait(100);
      const c = water[6] ?? 44;
      p.cur = c; p.cross.setPosition(p.view.cx(p.BIG, c), p.view.cy(p.BIG, c));
    }`,
  },
  // Connect Four's cards show a game well under way: the stage drops the player's chips through
  // the game's own move path (a column that does not end the game) against a rival that plays at
  // random, until about sixteen chips of both colours stand on the board, then leaves the player
  // to move with the chip hovering. Both orientations (the layout is the game's).
  'connect-four': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      const COLS = 7, ROWS = 6;
      const at = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS ? -1 : p.cells[c * ROWS + r]);
      const four = (c, r, w) => [[1, 0], [0, 1], [1, 1], [1, -1]].some(([dc, dr]) => {
        let n = 1;
        for (const s of [1, -1]) for (let k = 1; k < 4 && at(c + dc * k * s, r + dr * k * s) === w; k++) n++;
        return n >= 4;
      });
      const height = (c) => { let h = 0; while (h < ROWS && p.cells[c * ROWS + h]) h++; return h; };
      // a rival that plays at random for the card, so the board fills with both colours
      p.ai = () => ({ depth: 1, random: 1 });
      for (let i = 0; i < 300; i++) {
        const n = p.cells.filter((v) => v).length;
        if (n >= 16 && p.state === 'player') break;
        if (p.isOver || n > 30) break;
        if (p.state === 'player') {
          const ok = [...Array(COLS).keys()].filter((c) => height(c) < ROWS && !four(c, height(c), 1) && !(height(c) + 1 < ROWS && four(c, height(c) + 1, 2)));
          if (ok.length) { p.hoverCol = ok[Math.floor(Math.random() * ok.length)]; p.placeHover(); p.playerDrop(); }
        }
        await wait(120);
      }
      p.hoverCol = 3; p.placeHover();
      await wait(500);
    }`,
  },
  // Reversi's cards show a game well under way: the stage plays the player's discs through the
  // game's own move path (a legal square, the corners left alone) against a rival that plays at
  // random, until some thirty discs of both colours cover the board, then leaves the player to
  // move with the hints showing. Both orientations (the layout is the game's).
  reversi: {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      const DIRS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
      const legal = (i, me) => {
        if (p.board[i]) return false;
        const x = i % 8, y = Math.floor(i / 8);
        return DIRS.some(([dx, dy]) => {
          let k = 1, n = 0;
          for (;; k++) {
            const cx = x + dx * k, cy = y + dy * k;
            if (cx < 0 || cx > 7 || cy < 0 || cy > 7) return false;
            const v = p.board[cy * 8 + cx];
            if (v === 3 - me) n++; else return v === me && n > 0;
          }
        });
      };
      // a rival that plays at random for the card, so both colours spread over the board
      p.ai = () => ({ depth: 1, random: 1 });
      for (let i = 0; i < 300; i++) {
        const n = p.board.filter((v) => v).length;
        if (n >= 30 && p.state === 'player') break;
        if (p.isOver || n > 48) break;
        if (p.state === 'player') {
          const all = [...Array(64).keys()].filter((m) => legal(m, p.mine));
          const calm = all.filter((m) => ![0, 7, 56, 63].includes(m));
          const pool = calm.length ? calm : all;
          if (pool.length) { p.cur = pool[Math.floor(Math.random() * pool.length)]; p.placeCursor(); p.playerMove(p.cur); }
        }
        await wait(150);
      }
      await wait(600);
    }`,
  },
  // Five in a Row's cards show a game well under way: the stage places the player's stones through
  // the game's own move path (blocking any four the rival could make, else a point next to the
  // stones already down that makes no four of its own) against a careless rival, until about twenty stones stand in the middle of the board, then
  // leaves the player to aim. Both orientations (the layout is the game's).
  gomoku: {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      const N = 15;
      const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? -1 : p.board[y * N + x]);
      const five = (i, w) => [[1, 0], [0, 1], [1, 1], [1, -1]].some(([dx, dy]) => {
        const x = i % N, y = Math.floor(i / N);
        let n = 1;
        for (const s of [1, -1]) for (let k = 1; k < 5 && at(x + dx * k * s, y + dy * k * s) === w; k++) n++;
        return n >= 4;            // a four or more through i
      });
      // a careless rival for the card, so the stones spread and no one wins
      p.ai = () => ({ noise: 3, defW: 0.6, blunder: 0.5, look: false, vcf: 0 });
      for (let i = 0; i < 300; i++) {
        const n = p.board.filter((v) => v).length;
        if (n >= 20 && p.state === 'player') break;
        if (p.isOver || n > 40) break;
        if (p.state === 'player') {
          const free = [...Array(N * N).keys()].filter((k) => !p.board[k]);
          // block any line of four the rival could make, else a calm point next to the stones
          const block = free.filter((k) => five(k, 3 - p.mine));
          const near = free.filter((k) => !five(k, p.mine) && (n === 0
            ? k === 112
            : [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => at((k % N) + dx, Math.floor(k / N) + dy) > 0))));
          const pool = block.length ? block : near;
          if (pool.length) { p.cur = pool[Math.floor(Math.random() * pool.length)]; p.placeCursor(); p.playerMove(); }
        }
        await wait(150);
      }
      await wait(500);
    }`,
  },
  // Ultimate Tic-Tac-Toe's cards show a game well under way: the stage plays the player's X through
  // the game's own move path (a move that wins a small board when there is one, else a random legal
  // one that gives the rival no small board) until about two dozen marks stand and small boards of
  // both sides are closed, then leaves the player to move with the glowing boards lit. Both
  // orientations (the layout is the game's).
  'ultimate-tictactoe': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      const L3 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
      const legal = (s) => {
        const out = [];
        for (let m = 0; m < 81; m++) {
          const b = Math.floor(m / 9);
          if (s.cells[m] || s.macro[b] || (s.next >= 0 && s.next !== b)) continue;
          out.push(m);
        }
        return out;
      };
      // would playing m complete a small board line for side w?
      const wins = (s, m, w) => {
        const b = Math.floor(m / 9), c = m % 9;
        return L3.some((l) => l.includes(c) && l.every((k) => k === c || s.cells[b * 9 + k] === w));
      };
      // the rival sent to board c could win it at once
      const gives = (s, m) => {
        const c = m % 9;
        if (s.macro[c]) return false;
        for (let k = 0; k < 9; k++) if (!s.cells[c * 9 + k] && k !== (Math.floor(m / 9) === c ? m % 9 : -1) && wins(s, c * 9 + k, 3 - p.mine)) return true;
        return false;
      };
      for (let i = 0; i < 400; i++) {
        const s = p.st, n = s.cells.filter((v) => v).length;
        const closed = [...s.macro];
        if (n >= 24 && closed.includes(1) && closed.includes(2) && p.turn === 'player') break;
        if (p.isOver || n > 44) break;
        if (p.turn === 'player' && !s.winner) {
          const all = legal(s);
          const big = all.filter((m) => wins(s, m, p.mine));
          const safe = all.filter((m) => !gives(s, m));
          const pool = big.length ? big : safe.length ? safe : all;
          if (pool.length) { p.cur = pool[Math.floor(Math.random() * pool.length)]; p.placeCursor(); p.playerMove(); }
        }
        await wait(150);
      }
      await wait(600);
    }`,
  },
  // Dots and Boxes' cards show a round well under way: the stage plays the player's lines through
  // the game's own move path (take a box when one is open, else a line that gives none away, and
  // hand one over when well ahead) against a careless rival until boxes of both colours are on the
  // board, then leaves the player to move. Both orientations (the layout is the game's).
  'dots-and-boxes': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      const box = (b) => { const r = Math.floor(b / 5), c = b % 5; return [r * 5 + c, (r + 1) * 5 + c, 30 + r * 6 + c, 31 + r * 6 + c]; };
      const sides = (b) => box(b).filter((l) => p.lines[l]).length;
      const boxesOf = (l) => [...Array(25).keys()].filter((b) => box(b).includes(l));
      // a careless rival for the card, so both colours end up on the board
      p.ai = () => ({ take: 1, safe: 0.3, minGive: false, control: false, exact: 0 });
      for (let i = 0; i < 600; i++) {
        const mine = p.owner.filter((o) => o === 1).length, theirs = p.owner.filter((o) => o === 2).length;
        if (mine >= 6 && theirs >= 4 && p.state === 'player') break;
        if (p.lines.filter((v) => v).length > 50) break;
        if (p.state === 'player') {
          const free = [...Array(60).keys()].filter((l) => !p.lines[l]);
          const take = free.filter((l) => boxesOf(l).some((b) => sides(b) === 3));
          const safe = free.filter((l) => boxesOf(l).every((b) => sides(b) < 2));
          const gift = free.filter((l) => !take.includes(l) && boxesOf(l).some((b) => sides(b) === 2));
          // keep the score close: well ahead, hand the rival a box
          const pool = mine - theirs > 2 && gift.length ? gift : take.length ? take : safe.length ? safe : free;
          p.setHover(pool[Math.floor(Math.random() * pool.length)]);
          p.playerLine(p.hover);
        }
        await wait(90);
      }
      await wait(700);
    }`,
  },
  // Backgammon's cards show a game well under way instead of the opening position: once the
  // player's dice are down, the stage sets a middle-game position (both sides with built points
  // and a blot), lets the game work out the legal moves from it and picks up a checker, so the
  // green and cyan targets glow.
  backgammon: {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 80 && p.state !== 'move'; i++) await sleep(200);
      const a = new Array(26).fill(0), b = new Array(26).fill(0);
      a[24] = 1; a[13] = 4; a[8] = 2; a[6] = 4; a[5] = 2; a[4] = 2;
      b[13] = 3; b[8] = 3; b[6] = 4; b[4] = 2; b[3] = 2; b[22] = 1;
      p.pos = { p: p.mine === 0 ? [a, b] : [b, a] };
      p.history = [];
      p.sync(0);
      p.startPick();
      await sleep(300);
      if (p.state === 'move') p.act();
      await sleep(700);
    }`,
  },
  // Block Drop's cards show a round well under way instead of the first piece over an empty well:
  // the stage builds a level-4 stack in the 11-wide well with a deep gap down its fifth column
  // through the game's own grid and view, puts a T in STASH and lines the falling I piece up over
  // the gap, its landing sparkles and lane of light showing where it will land (its gravity held
  // off, so it stays there).
  'block-drop': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const ix = { I: 0, J: 1, L: 2, O: 3, S: 4, T: 5, Z: 6 };
      const rows = ['.....L.T...', '.S...L.TT..', 'SS...L.T.ZZ', 'ST.Z.ZOOLLZ', 'TTTJ.ZZOOLJ', 'LSSJ.IIIIZJ', 'LSSJ.OOTZZJ', 'LLJJ.OOTTZJ'];
      for (let y = 0; y < 23; y++) for (let x = 0; x < 11; x++) {
        const ch = y >= 15 ? rows[y - 15][x] : '.';
        p.grid[y][x] = ch === '.' ? -1 : ix[ch];
      }
      p.level = 4; p.lines = 34; p.setScore(12850); p.updateHud(); p.view.applyTheme(3);
      // the falling piece hangs where it is while the frames are taken (the card shows one moment)
      p.gravity = () => 1e9;
      p.holdP = 5; p.active.p = 0; p.active.rot = 1; p.active.x = 2; p.active.y = 5;
      p.renderBoard(); p.renderPreviews(); p.render();
      await new Promise((r) => setTimeout(r, 1200));
    }`,
  },
  // Merge 2048's cards show a board well under way instead of the first two tiles: the stage lays
  // out a mid-game board through the game's own tile maker (a 1024 in the corner, the run of
  // colours across it) and makes one real slide.
  'merge-2048': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const rows = [[2, 8, 4, 0], [16, 32, 64, 4], [128, 256, 512, 16], [1024, 128, 8, 2]];
      for (const row of p.grid) for (const tl of row) tl?.obj.destroy();
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) p.grid[r][c] = rows[r][c] ? p.makeTile(r, c, rows[r][c]) : null;
      p.maxTile = 1024; p.maxTxt.setText('1024'); p.view.setLadder(1024); p.setScore(10528);
      await new Promise((r) => setTimeout(r, 400));
      p.move('left');
      await new Promise((r) => setTimeout(r, 900));
    }`,
  },
  // Hex Merge's cards show a board well under way instead of the empty honeycomb: the stage fills
  // part of it through the game's own piece maker (the run of colours, a stone, a 6 next to a
  // pair of 5s) and hands the player a bomb.
  'hex-merge': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const vals = [1, 2, 3, 1, 4, 2, 5, 3, 1, 6, 2, 3, 4, 1, 2, 5];
      p.cells.forEach((c, i) => { if (i % 2 === 0 && i < 32) p.makePiece(i, vals[(i / 2) % vals.length]); });
      p.makePiece(31, -1);
      p.best = 6; p.cur = 99; p.drawPiece(p.curC, p.cur); p.updateHud(); p.setScore(4210);
      await new Promise((r) => setTimeout(r, 600));
    }`,
  },
  // Block Burst's cards show a board well under way with a line about to blast instead of the empty
  // board: the stage sets blocks through the game's own block maker, leaving one gap a tray piece
  // fills, and lets the piece land through the game's own placement (the beam sweeps the row).
  'block-blast': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const map = ['01.2..40', '33.21..5', '4402.130', '1.5.0...', '..33.24.', '5.10.2.1', '2.4..05.', '..1.3...'];
      map.forEach((row, r) => [...row].forEach((ch, c) => {
        if (ch === '.') return;
        p.board[r][c] = Number(ch); p.tiles[r][c] = p.view.block(r, c, Number(ch), false);
      }));
      p.setScore(2380); p.level = 2; p.updateHud();
      await new Promise((r) => setTimeout(r, 500));
      // the single block of the tray (or a fresh one) into the third row's gap: the row blasts
      p.tray.forEach((pc) => pc?.box.destroy());
      p.tray = [p.makePiece([[0, 0]], 0), p.makePiece([[0, 0], [1, 0], [0, 1]], 1), p.makePiece([[0, 0], [1, 0], [2, 0]], 2)];
      p.place(p.tray[0], 2, 4);
      await new Promise((r) => setTimeout(r, 160));
    }`,
  },
  // Gem Match's cards show a later level going off instead of a quiet opening board: the stage
  // loads level 4 through the game's own loader, fills the bar halfway, sets a line gem and a bomb
  // into the group the game's own next move clears, plays that swap and holds the frame as the
  // beam, the bomb and the bursts light up.
  'gem-match': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const until = async (f) => { for (let i = 0; i < 100 && !f(); i++) await wait(50); };
      p.level = 3; p.setScore(3240); p.startLevel();
      await wait(300);
      await until(() => !p.busy);
      await wait(900);
      p.levelScore = 640; p.updateUi();
      const [a, b] = p.findMove();
      const ga = p.g[a.r][a.c], gb = p.g[b.r][b.c];
      p.g[a.r][a.c] = gb; p.g[b.r][b.c] = ga;
      const cells = p.findGroups()[0].cells.map((k) => k.split(',').map(Number));
      p.g[a.r][a.c] = ga; p.g[b.r][b.c] = gb;
      const own = (r, c) => (r === a.r && c === a.c) || (r === b.r && c === b.c);
      const free = cells.filter(([r, c]) => !own(r, c));
      if (free[0]) p.setSpecial(p.g[free[0][0]][free[0][1]], free[0][0] === free[free.length - 1][0] ? 'v' : 'h');
      if (free[1]) p.setSpecial(p.g[free[1][0]][free[1][1]], 'bomb');
      await wait(400);
      p.trySwap(a, b);
      await wait(330);
      p.tweens.pauseAll();
    }`,
  },
  // Tile Triple's cards show a busy level 5 instead of the small first board: the stage builds it
  // through the game's own level setup, takes a run of tiles through the game's own pick (pairs
  // first, as a player would), leaves a few in the tray and holds the frame as a triple bursts.
  'pipe-flow': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      // a level-4 grid laid right, the water halfway down its route (the flow frozen there)
      p.level = 4; p.setScore(1840); p.buildLevel();
      await wait(1300);
      for (let i = 0; i < p.cells.length; i++) { p.cells[i].r = p.solution[i]; p.cells[i].c.setAngle(p.solution[i] * 90); }
      p.refreshLinks(false);
      await wait(400);
      p.startFlow(true);
      const route = p.cells.filter((c, i) => p.cells[i].green.visible).length;
      for (let k = 0; k < 60 && p.cells.filter((c) => c.filled).length < Math.max(4, Math.floor(route * 0.55)); k++) await wait(100);
      p.flowStep = 1e9;
      await wait(500);
      p.tweens.pauseAll();
    }`,
  },
  'sokoban': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      // level 12 (four crates round four targets) well under way: the first 21 steps of its shortest
      // solution walked through the game's own step, two crates already green on their targets
      p.level = 11; p.setScore(4860); p.loadLevel();
      await wait(900);
      const D = { u: 'up', d: 'down', l: 'left', r: 'right' };
      for (const ch of 'lllurrdlldrdrururuurd') { p.tryStep(D[ch]); await wait(150); }
      await wait(400);
      p.tweens.pauseAll();
    }`,
  },
  'tile-triple': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      p.level = 5; p.setScore(2860); p.buildLevel();
      await wait(1900);
      const inTray = (ty) => p.tray.filter((x) => x.type === ty).length;
      const choose = (wantTriple) => {
        const free = p.tiles.filter((x) => x.onBoard && x.free);
        const f = (ty) => free.filter((x) => x.type === ty).length;
        let best = null, bs = -Infinity;
        for (const tl of free) {
          const n = inTray(tl.type);
          const s = (n === 2 ? (wantTriple ? 100 : -50) : 0) + (n + f(tl.type) >= 3 ? 30 : 0) + f(tl.type) * 2 + Math.random();
          if (s > bs) { bs = s; best = tl; }
        }
        return best;
      };
      for (let i = 0; i < 12; i++) { const tl = choose(i % 3 === 2); if (!tl || p.tray.length >= 5) break; p.pick(tl); await wait(330); }
      while (p.tray.length < 4) { const tl = choose(false); if (!tl) break; p.pick(tl); await wait(330); }
      const tl = choose(true);
      if (tl) { p.pick(tl); await wait(470); }
      p.tweens.pauseAll();
    }`,
  },
  'water-sort': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      // a seven-colour level well under way, a glass tipping its run into the next tube
      const until = async (f) => { for (let i = 0; i < 100 && !f(); i++) await wait(50); };
      p.level = 9; p.mult = 3; p.setScore(4260); p.startLevel();
      await until(() => p.running && !p.busy);
      p.pointerUsed = true;
      const T = p.tubes;
      let mv = null;
      for (let a = 0; a < T.length && !mv; a++) for (let b = 0; b < T.length && !mv; b++) {
        if (a === b || !T[a].length || !T[b].length || T[b].length >= 4) continue;
        if (T[b][T[b].length - 1] === T[a][T[a].length - 1]) mv = [a, b];
      }
      if (!mv) for (let a = 0; a < T.length && !mv; a++) if (T[a].length) mv = [a, T.findIndex((t) => !t.length)];
      p.tap(mv[0]); await wait(250); p.tap(mv[1]);
      await until(() => Math.abs(p.views[mv[0]].c.rotation) > 1);
      // hold the pour mid-stream for the capture
      await wait(180);
      p.tweens.pauseAll();
    }`,
  },
  // Lights Out's cards show a 5 x 5 board of a later level instead of the first 3 x 3 one: the
  // stage builds level 6 through the game's own level setup and lets its bulbs pop in.
  'lights-out': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      p.level = 6; p.buildLevel();
      await new Promise((r) => setTimeout(r, 1200));
    }`,
  },
  // Solitaire's cards show a deal well under way instead of the opening layout: the stage plays the
  // game's own best useful move (the hint's choice) or draws, through its own move path, until
  // cards are on the foundations and columns have opened, then lets the last cards land.
  solitaire: {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 90 && !p.isOver && !p.finished; i++) {
        while (p.busy) await sleep(40);
        const m = p.usefulMoves()[0];
        if (m) p.doMove(m); else if (p.canDraw()) p.clickStock(); else break;
        await sleep(90);
        const home = p.piles.slice(2, 6).reduce((n, a) => n + a.length, 0);
        if (home >= 9 && i > 40) break;
      }
      await sleep(900);
    }`,
  },
  // Turkish Draughts' cards show a game well under way: the stage plays the player's moves
  // through the game's own move path (a capture when one is due, else any legal move) against the
  // first rival until 18 plies are on the board, then leaves the player to move (green rings on
  // the movable pieces). Both orientations (the layout is the game's).
  'turkish-draughts': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 400; i++) {
        if (p.moveNo >= 18 && p.state === 'player') break;
        if (p.state === 'player' && p.legal.length) {
          const caps = p.legal.filter((m) => m.caps.length);
          const pool = caps.length ? caps : p.legal;
          p.commit(pool[Math.floor(Math.random() * pool.length)]);
        }
        await wait(120);
      }
      await wait(700);
    }`,
  },
  // Sudoku's cards show a puzzle well under way instead of the difficulty screen: the stage picks
  // MEDIUM, enters the solution into about half the open cells through the game's own entry path,
  // pencils candidates into a few more and selects an open cell. Both orientations.
  sudoku: {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 60 && p.phase !== 'select'; i++) await sleep(100);
      p.pickDiff(1);
      await sleep(800);
      const open = [];
      for (let i = 0; i < 81; i++) if (!p.grid[i]) open.push(i);
      for (let i = open.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [open[i], open[j]] = [open[j], open[i]]; }
      const half = Math.floor(open.length * 0.45);
      for (const i of open.slice(0, half)) { p.sel = i; p.input_(p.solution[i]); await sleep(25); }
      p.notesMode = true;
      for (const i of open.slice(half, half + 5)) {
        p.sel = i;
        const d = p.solution[i];
        for (const n of [d, (d % 9) + 1, ((d + 3) % 9) + 1]) p.input_(n);
      }
      p.notesMode = false;
      p.sel = open[half + 6] ?? open[half];
      p.refresh();
      await sleep(1200);
    }`,
  },
  // Pixel Logic's cards show an 8 x 8 picture well under way instead of the first 5 x 5 one: the
  // stage builds puzzle 6 (the fish) through the game's own loader, paints about half its squares
  // through its own fill (finished lines cross themselves out) and crosses a few empty ones.
  nonogram: {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 60 && p.locked; i++) await sleep(100);
      p.idx = 5; p.buildPuzzle();
      await sleep(700);
      const cells = [];
      for (let r = 0; r < p.n; r++) for (let c = 0; c < p.n; c++) if (p.sol[r][c]) cells.push([r, c]);
      for (const [r, c] of cells.slice(0, Math.floor(cells.length * 0.55))) { p.apply(r, c, 'fill'); await sleep(15); }
      for (let r = 4; r < p.n; r++) for (let c = 0; c < p.n; c++) if (!p.sol[r][c] && (r + c) % 3 === 0) p.apply(r, c, 'mark');
      p.cursor = [4, 3]; p.drawCursor();
      await sleep(900);
    }`,
  },
  // Maze Muncher's cards show the mine well under way instead of the READY! start: the stage clears
  // the ore from the top-left quarter and the bottom row, sends the four creatures out to their own
  // stretches of tunnel (where the scatter phase keeps them clear of the robot), sets the digger
  // robot off along a row of ore and lets the level's bonus find appear in the centre shaft.
  'maze-muncher': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 100 && p.phase !== 'play'; i++) await wait(100);
      for (const [key, d] of [...p.chips]) {
        const [c, r] = key.split(',').map(Number);
        if ((c < 9 && r < 7) || r === 19) { d.destroy(); p.chips.delete(key); p.eatenOre++; }
      }
      const spots = [[13, 6], [4, 5], [17, 19], [1, 19]];
      p.creatures.forEach((g, i) => { g.state = 'active'; g.scared = false; [g.x, g.y] = spots[i]; g.dx = 0; g.dy = 0; });
      p.me.x = 12; p.me.y = 13; p.me.dx = -1; p.me.dy = 0; p.want = { x: -1, y: 0 }; p.facing = { x: -1, y: 0 };
      p.spawnFind();
      await wait(300);
    }`,
  },
  // Mine Sweeper's cards show a MEDIUM field well under way instead of the difficulty screen: the
  // stage picks MEDIUM, makes the (safe) first reveal, opens about half the safe squares through the
  // game's own flood fill and flags a few mines through its own toggle.
  'mine-sweeper': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 60 && p.phase !== 'select'; i++) await sleep(100);
      p.pickDiff(1);
      await sleep(900);
      p.reveal(p.cursor);
      await sleep(500);
      const near = (i) => [-9, -8, -7, -1, 1, 7, 8, 9].some((d) => p.open[i + d]);
      for (let k = 0; k < 40 && p.open.filter(Boolean).length < p.open.length * 0.45; k++) {
        const edge = p.mines.map((m, i) => (!m && !p.open[i] && near(i) ? i : -1)).filter((i) => i >= 0);
        if (!edge.length) break;
        p.flood([edge[Math.floor(Math.random() * edge.length)]]);
      }
      let n = 0;
      p.mines.forEach((m, i) => { if (m && n < 4 && near(i)) { p.toggleFlag(i); n++; } });
      await sleep(1400);
    }`,
  },
  // Slide Puzzle's cards show a 4 x 4 tray under way instead of the size screen: the stage starts a
  // run at 3 x 3, builds the 4 x 4 through the game's own loader (as after a solve) and pushes a few
  // tiles through its own slide.
  'slide-puzzle': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 60 && p.phase !== 'select'; i++) await sleep(100);
      p.pick(0);
      await sleep(300);
      p.phase = 'between'; p.n = 4; p.puzzle = 2; p.setScore(640); p.buildPuzzle();
      await sleep(900);
      for (const d of ['left', 'up', 'right', 'down', 'left', 'up']) { p.push(d); await sleep(160); }
      await sleep(900);
    }`,
  },
  // Mud Rally's cards show a race under way from the classic overview (the whole arena, the
  // trucks spread round the track): the first-race hints are dropped, the grid's countdown is
  // skipped and the player's truck drives on the rivals' autopilot. Both orientations.
  'mud-rally': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      p.hint?.destroy(); p.hint = null; p.camHint?.destroy(); p.camHint = null;
      if (p.view !== 'classic') p.toggleView();
      p.playerInput = (dt) => p.aiInput(p.player, dt);
      p.phaseT = 99;
      await wait(400);
      p.phaseT = 99;
      for (let i = 0; i < 20 && p.phase !== 'race'; i++) await wait(200);
      for (let i = 0; i < 240; i++) p.update(0, 1000 / 30);
      await wait(1500);
    }`,
  },
  // Sky Road's portrait card: a frame with the car mid-jump over the coins (in the liveliest one the
  // car blinks out after a crash)
  'sky-road': { phone: { pick: 3 } },
  'crypt-crawler': { wait: 2500 },
  // Crystal Keep's card shows a card draft over a built-up defence: the autopilot plays the
  // first map for a while, then a draft with one card of each rarity opens.
  'crystal-keep': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      p.testStart(0);
      await new Promise((r) => setTimeout(r, 1500));
      p.testAuto(true);
      p.testStep(75);
      p.testSync();
      p.testAuto(false);
      p.testSettle();
      p.testDraft(['goldRain', 'criticalStrikes', 'deepFreeze']);
      await new Promise((r) => setTimeout(r, 2500));
    }`,
    pick: 4,
  },
  // Star Squadron's card shows the card bar open over a live 3D fight: the autopilot flies the
  // first sector with a few cards for a while (sped up for software rendering), then a card offer
  // with a rare, an epic and the synergy they make opens in the bar while the fight runs on.
  // Star Squadron (adaptive): the portrait run opens a card draft over the fight; the landscape
  // card's logo would cover the bar's left card there, so that run shows the fight itself.
  'star-squadron': {
    stage: `async () => {
      const g = window.__ayvago.game, p = g.scene.getScene('Play');
      const land = g.scale.width > g.scale.height;
      p.testSpeed = 3;
      p.testAuto(true);
      p.testCards(['spread', 'drone', 'drone', 'homing']);
      await new Promise((r) => setTimeout(r, land ? 8000 : 9000));
      // landscape: the wide field between two waves is empty, so wait for a wave in full swing
      if (land) for (let i = 0; i < 60 && p.sim.enemies.filter((e) => !e.dead && e.z > -20).length < 6; i++) await new Promise((r) => setTimeout(r, 250));
      if (!land) p.testDraft(['homing', 'chain', 'stormMissiles']);
      await new Promise((r) => setTimeout(r, land ? 300 : 3500));
    }`,
    pick: 2,
  },
  // Kickflip Park's card shows a big air: the skater launched high over the plaza with the
  // special meter full, mid Comet Twist (the board flipping under the feet, the glow on), the
  // simulation slowed right down so every candidate frame catches the trick in the air. The
  // first-session tutorial is closed first, and the rider is on the owner's Blue Cruiser (the
  // most colourful board; the default black one reads dark this small).
  'kickflip-park': {
    // PLAY opens the session setup (1.2): START it as the button does
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      if (p.testStart?.()) await new Promise((r) => setTimeout(r, 1200));
      p.testHint(false);
      p.testTutorial?.(false);
      p.testBoard?.('blue');
      p.testSpecial();
      p.testPlace(-3, 20, Math.PI, 5);
      p.testInput({ fwd: -0.35 });
      await new Promise((r) => setTimeout(r, 1800));
      p.testCam(Math.PI / 2 + 0.4, 5.8, 1.5);
      p.sim.testAir(11.5);
      for (let i = 0; i < 100 && p.sim.y < 2.6; i++) await new Promise((r) => setTimeout(r, 50));
      p.testSpeed = 0.05;
      p.testInput({ fwd: -0.35, special: true, dir: 0 });
      await new Promise((r) => setTimeout(r, 1500));
    }`,
    pick: 4,
  },
  // Zombie Grove (adaptive) card shows the survivor at dusk amid a big horde with weapon effects: the
  // autopilot fights on with evolved weapons (blade spin, warding shields, fires, arrows, the
  // tower shield, the robot) while two hundred zombies and a few sword-carrying Hulks close in,
  // two power-ups glowing on the ground; hints off, nothing hurts the hero (sim.god).
  'zombie-grove': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      p.quiet = true;
      p.testTime(30);
      p.testKit([['blade', 5, true], ['wards', 5, true], ['torch', 5, true], ['bow', 5, true], ['shield', 4], ['robot', 4]], [['reach', 5], ['armor', 5], ['vigor', 5]]);
      p.sim.player.hp = p.sim.player.maxHp;
      p.sim.god = true;
      p.sim.player.x = 3; p.sim.player.z = 12; p.testSnap();
      // (landscape sees a wider stretch of the grove: a smaller horde fills it as densely)
      const g = window.__ayvago.game;
      p.testHorde(g.scale.width > g.scale.height ? 150 : 210);
      p.testHorde(6, ['tank']);
      p.testPower('rage', -5, -6);
      p.testPower('freeze', 6, -3);
      p.testAuto(true, true);
      await new Promise((r) => setTimeout(r, 2500));
    }`,
  },
  // Rooftop Courier's card shows a dramatic gap jump at dusk: the run jumps far ahead (deep into
  // the evening: lit windows, lamps on) to an Old Factory kicker, the autopilot launches off it with
  // the paper glider and the express ribbon on (the 1.1 power-ups) and the run is stepped on (game
  // time, however slow the renderer) to the moment the courier hangs over the alley; there it
  // stops and the camera swings out to a three-quarter view from above, the glider's wings spread.
  'rooftop-courier': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      p.testTutorial(false);
      p.testPlace(1500, 0);
      p.testFind('kicker', 14);
      p.testAuto(true);
      p.testPower('glide');
      p.testPower('express');
      const sim = p.sim;
      for (let i = 0; i < 400; i++) {
        p.testAdvance(1000 / 60);
        if (sim.state === 'air' && !sim.course.blockAt(sim.s) && sim.vy < 1.5) break;
      }
      p.testCam(0.95, 6.5, 2.6);
      p.testClearUi();
      await sleep(1500);
    }`,
    pick: 2,
  },
  // Coaster Rush's card shows the steel train plunging down Windmill Hill's first drop over the
  // town, every seat full and the riders' hands in the air, seen from the front side; the ride is
  // stepped to the moment and held there (testAdvance stops the clock), so every frame shows it.
  'coaster-rush': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      p.testTutorial(false);
      p.meta.seen = ['turbo', 'magnet', 'safety', 'slowmo', 'golden', 'balloon', 'loop', 'lean', 'fork', 'style_steel', 'style_mouse', 'style_hanging', 'style_monorail', 'style_flume'];
      p.testAuto(true);
      p.testArea(1);
      const sim = p.sim;
      sim.riders = sim.seats;
      const sec = sim.sectionAt(sim.s);
      const f = sec.features.find((q) => q.kind === 'drop' && q.s0 > sim.s);
      sim.place(f.s0 + 0.3, 3.2);
      for (let i = 0; i < 400; i++) { p.testAdvance(1000 / 60); if (sim.at(sim.s - sim.length * 0.55).ty < -0.6) break; }
      p.view.forceMood = 'thrill';
      p.testPower('golden');
      for (let i = 0; i < 12; i++) p.testAdvance(1000 / 60);
      p.testCam(Math.PI * 0.68, 5.4, 1.3, 1.2, -0.3);
      p.testAdvance(16);
      p.banners.clear();
      p.testClearUi();
      await sleep(1500);
    }`,
  },
  // Skull Isle's card (landscape since 1.3, cover-fit) shows the hero mid-combo against a skeleton
  // crew on Sandy Cove's north beach, Ernest the parrot over the fight and the crew's ship at anchor
  // behind: the training is skipped, nothing hurts the hero, the camera looks a little past them so
  // the ship shows over the fight (clear of the logo in the bottom-left corner) and comes a little
  // closer than in play, and the run is
  // slowed right down while the attack is held, so every candidate frame catches a swing.
  'skull-isle': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      p.testSkipTutorial();
      p.quiet = true;
      p.god = true;
      p.testTimeScale(5);
      p.sim.p.x = -3.2; p.sim.p.z = -8.2; p.sim.p.face = Math.PI * 0.85;
      p.testStep(1.9);
      p.testFoes('skel', 3, 2.3);
      p.testFoes('runner', 1, 3.2);
      p.testStep(1.05);
      p.testPower('fury');
      p.testPower('parrot');
      p.testClean();
      p.view.lookAhead = 1.2;
      p.view.zoom = p.view.zoomTarget = 0.84;
      p.testSnap();
      p.testInput({ attack: true }, 60);
      p.testSpeed = 0.2;
      await sleep(1500);
    }`,
  },
  // Hex Realm's card (landscape since 1.2, cover-fit; 1.3: the new scenery) shows the bandit chief's
  // fight in Willow Farms' yard: the farmhouse and the barn (Medieval Village MegaKit) with the wagon
  // behind the fence, crates round the yard, the hero (a warrior, the default) with an epic weapon
  // and a golden shield mid-combo against Bandit Chief Rask, his bandits and an archer. The class
  // choice and the training are skipped, nothing hurts the hero, the boss banners and the fade are
  // cleared and the fight is slowed right down, so every candidate frame catches a swing.
  'hex-realm': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      p.testSkipTutorial();
      p.quiet = true;
      p.god = true;
      p.camp.s.level = 9;
      p.camp.s.gear.weapon = p.camp.makeItem('weapon', 9, 'epic');
      p.camp.s.gear.armor = p.camp.makeItem('armor', 9, 'legendary');
      p.testRoom('farm', 1);
      p.testAuto(true);
      p.testStep(3.2);
      const b = p.battle, h = b.hero, boss = b.bossUp;
      h.x = -0.6; h.z = -4.2; boss.x = 0.4; boss.z = -6.4; boss.face = Math.PI; h.face = 0.2;
      b.zones.length = 0;
      b.spawn('bandit', -3.2, -6.4, 0); b.spawn('archer', 3.0, -5.2, 0);
      p.view.battle.camPos.set(0, 0, 0);
      p.testStep(1.0);
      p.children.list.filter((o) => o.depth === 9400).forEach((o) => o.destroy());
      p.hintCard?.destroy(); p.hintCard = null; p.hintQueue = [];
      p.tweens.killTweensOf(p.fade); p.fade.setAlpha(0);
      p.testSpeed = 0.2;
      await sleep(1500);
    }`,
  },
  // Snack Shack's cards (adaptive: the landscape card from the landscape run, the portrait card and
  // the phone on the cover from the portrait run) show a lunch rush on day 5: the autopilot runs the
  // shack ahead headless with its upgrades (a full bar, patties on the grill, fries in the basket,
  // order bubbles and patience bars), the day's intro card and the first-time hints off, the
  // camera settled; then the autopilot keeps cooking while the frames are taken.
  'snack-shack': {
    pick: 0,
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      // no first-time hint line over the rush (the autopilot keeps triggering new ones)
      p.showHint = () => {};
      p.testDay(5);
      p.fastForward(30);
      p.hideHint();
      p.settle();
      await sleep(400);
    }`,
  },
  // Sushi Rush's card (landscape, cover-fit) shows a busy evening at the bar on day 6: six rabbits
  // on the stools with their orders over them, the noodle pot and the steamer going, the lanterns
  // and the sakura tree in, and the chef just handing a finished dish to the customer who ordered
  // it, so the first frame catches the coins popping (picked; the critic walks in at the front).
  // The chef choice is skipped; the autopilot keeps cooking while the frames are taken.
  'sushi-rush': {
    pick: 0,
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      window.__sushi.stage('busy');
      await sleep(300);
    }`,
  },
  // Neon Ronin's card (landscape, cover-fit) shows a fight on the neon rooftops of 2-3 (Night
  // Bazaar): the hero (upgraded katana and blaster, three implants) mid-combo among walkers, a gunner
  // and drones, the signs and the rain behind. The map is skipped; the autopilot plays the level
  // ahead headless until three foes are close and a swing is out, then keeps fighting (it cannot be
  // hurt) while the frames are taken, the camera a little closer than in play.
  // Street Heat's card (landscape, cover-fit) shows a night pursuit: PLAY opens the dispatch
  // board, so the stage starts a Getaway at once, builds the whole city, lets the autopilot run
  // from the docks for a while and raises the heat to three stars; the frames show the car with
  // police cars, their beacons and the lit streets round it.
  'street-heat': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      p.testStart('getaway');
      p.testBuildAll();
      p.time.removeAllEvents();
      p.testAuto(true);
      p.testStep(9);
      p.sim.forceStars(3);
      p.testStep(6);
      await sleep(2500);
    }`,
  },
  'neon-ronin': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      window.__neon.stage('busy');
      await sleep(400);
    }`,
  },
  // Astro Crew's card (landscape, cover-fit) shows a heroic fight in the Dune Titan's lair on the
  // orange planet (1.1: planets are open worlds): the hives round the lair just broken, the Titan
  // awake and close, a ring of aliens round the crew member as it jumps into its mech (the
  // arrival's shockwave, cannon shells from its two cannons, damage numbers and the boss's bar); the
  // simulation then runs slowly so every candidate frame keeps the moment.
  'astro-crew': {
    pick: 0,
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      window.__astro.stage('busy');
      await sleep(300);
    }`,
  },
  // Last Convoy's card (landscape, cover-fit) shows a horde fight in Main Street's square: Lis with
  // her guitar in the middle of a ring of shamblers, runners and bloaters, the dog biting at her
  // side, finishers landing; the simulation then runs slowly so every candidate frame stays busy.
  'last-convoy': {
    pick: 0,
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      window.__lc.stage('busy');
      await sleep(300);
    }`,
  },
  // Trap Trail's card (landscape, cover-fit) shows Saw Meadow mid-course: the autopilot (god mode on)
  // nine seconds in, the hero between spinning saws and rising spike traps with coins ahead.
  'trap-trail': {
    pick: 0,
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      await sleep(600);
      window.__tt.stage('busy');
      await sleep(300);
    }`,
  },
  // Relic Ruins' cards (adaptive: the landscape card cover-fit from the landscape run, the portrait
  // card and the phone on the cover from the portrait run) show the heart of the Deep Hall (3-4) by
  // torchlight: the hero (god mode on, the autopilot off) in the open hall, walking up to the golden
  // relic chest glowing in its alcove, the stag guardian frozen in his light and a wisp hovering
  // beside him. The ruin is 13 cells wide, so a camera at the game's own tilt, a little closer
  // than in play and centred on the hall, has walls and floor at every edge of the frame (the old
  // follow camera at the Stacks' edge showed the void beyond the map). The simulation then runs
  // slowly so every candidate frame keeps the scene.
  // Couch Hop's cards (adaptive: the landscape card from the landscape run, the portrait card from
  // the phone run) show a high bounce in the Kids' Room (room 5: the bunk bed, beds, floor pillows,
  // boxes, teddies and the family at the door): the game's own autopilot plays the room (god mode,
  // no toasts or banners), stops near the top of its first high bounce and freezes the frame.
  'couch-hop': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 100 && !window.__ch; i++) await sleep(100);
      await sleep(600);
      window.__ch.stage(5, 0.3);
      await sleep(400);
    }`,
  },
  // Brick Builders opens on its build map: the stage starts the Windmill race in Toy Town (race 13:
  // three rivals, toy cars, conveyor strips) through the game's own hook (__bb.stage: the autopilot
  // 22 s in, then on until the hero carries a brick home), so the builds stand half done.
  'brick-builders': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 100 && !window.__bb; i++) await sleep(100);
      await sleep(600);
      window.__bb.stage(13, 22);
      await sleep(500);
    }`,
  },
  'relic-ruins': {
    pick: 0,
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 100 && !window.__rr; i++) await sleep(100);
      await sleep(600);
      const rr = window.__rr, g = window.__ayvago.game;
      const land = g.scale.width > g.scale.height;
      rr.stage(14, 0.3);
      rr.auto(false);
      rr.teleport(6, 11);
      const s = rr.play.sim;
      s.hero.yaw = Math.PI * 0.85;
      for (const t of s.things) if (t.kind === 'brazier' || t.kind === 'sconce') t.on = true;
      const put = (kind, x, z, yaw) => {
        const f = s.foes.find((q) => q.kind === kind);
        if (f) { f.x = f.hx = x; f.z = f.hz = z; if (yaw !== undefined) f.yaw = yaw; }
      };
      // a portrait frame is narrow: the creatures stand closer to the hero there
      if (land) { put('wisp', 16.6, 21.2); put('guardian', 9.2, 21.8, 0.9); }
      else { put('wisp', 13.9, 20.2); put('guardian', 10.3, 19.9, 0.6); }
      // the game's tilt and turn (view.ts CAM), closer than in play
      const look = [12, 0.4, land ? 19.8 : 20.3], d = 10, yaw = 0.24, pitch = 0.98;
      const hor = Math.cos(pitch) * d, up = Math.sin(pitch) * d;
      rr.cam([look[0] + Math.sin(yaw) * hor, look[1] + up, look[2] + Math.cos(yaw) * hor], look);
      await sleep(200);
      // no hint toast over the scene: the level's hint is a timed event (900 ms after the start),
      // dropped once the clock has taken it in
      rr.play.time.removeAllEvents();
      rr.speed(0.04);
      await sleep(300);
    }`,
  },
  // Dungeon Rescue's cards (adaptive: the landscape card cover-fit from the landscape run, the
  // portrait card and the phone on the cover from the portrait run) show the stealth up close, at
  // the game's own tilt and turn (view.ts CAM) but nearer than in play, aimed between the knight
  // and the closest watcher. Landscape: the Jailer Chief's set-piece, Cellblock Alarm (1-5), the
  // knight in the shadows with a freed prisoner behind him while the Chief's wide cone sweeps the
  // torch-lit hall, his alertness bar on top. Portrait: Hide and Seek (1-3), the knight slipping
  // past a guard whose cone lights the floor beside him, a crate and a torch on the wall. The
  // autopilot (god mode on) plays to the moment, then the game runs slowly so every candidate
  // frame keeps the scene.
  'dungeon-rescue': {
    pick: 0,
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 100 && !window.__dr; i++) await sleep(100);
      await sleep(600);
      const dr = window.__dr, g = window.__ayvago.game;
      const land = g.scale.width > g.scale.height;
      const [n, secs, d, bias] = land ? [5, 20, 13, 0.45] : [3, 12, 12, 0.5];
      dr.cam();
      await dr.stage(n, secs);
      const st = dr.state(), h = st.hero;
      let near = null, best = 1e9;
      for (const q of st.guards) { const k = Math.hypot(q.x - h.x, q.z - h.z); if (k < best) { best = k; near = q; } }
      const tx = near && best < 14 ? h.x + (near.x - h.x) * bias : h.x;
      const tz = near && best < 14 ? h.z + (near.z - h.z) * bias : h.z;
      const yaw = 0.3, pitch = 0.98, hor = Math.cos(pitch) * d, up = Math.sin(pitch) * d;
      dr.cam([tx + Math.sin(yaw) * hor, 0.4 + up, tz + Math.cos(yaw) * hor], [tx, 0.4, tz]);
      dr.speed(0.05);
      await sleep(400);
    }`,
  },
  // Monster Roundup's cards (adaptive: the landscape card from the landscape run, the portrait card
  // and the phone on the cover from the portrait run) show the roundup up close in the green
  // gardens of Fly Swatter (2-2): the mech with a dizzy mushnub on its tractor beam walking to a
  // pod's glowing ring, a charged bolt flying at a glub (the lock marker under it), a chicken dizzy
  // with stars, under a staged camera behind the mech (higher on the phone, the touch pad hidden).
  // The game runs at a crawl so every candidate frame keeps the moment.
  'monster-roundup': {
    pick: 0,
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 100 && !window.__mr; i++) await sleep(100);
      await sleep(600);
      window.__mr.card();
      await sleep(900);
    }`,
  },
  // Moon Rover's cards (adaptive: the landscape card from the landscape run, the portrait card and
  // the phone on the cover from the portrait run) show the low-gravity jump up close: the Crater
  // Hop (1-2) frozen as the rover sails over the big crater's rim with an astronaut riding on its
  // deck, crystal samples round the crater, a meteor's red warning ring beside it and the waving
  // astronaut's beacon, under a staged camera low beside the jump (closer on the phone, the touch
  // pad hidden). The game runs at a crawl so every candidate frame keeps the moment.
  'moon-rover': {
    pick: 0,
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 100 && !window.__mr; i++) await sleep(100);
      await sleep(600);
      window.__mr.card();
      await sleep(900);
    }`,
  },
  // Pirate Cove's card (landscape since 1.1, cover-fit) shows a broadside fight on the bright first
  // wave: a brig alongside to starboard, a frigate and two sloops ahead, cannonballs in the air both
  // ways. The wave card and hints are skipped, the wave's own ships held back, nothing sinks the
  // player, and the guns fire a broadside every 0.9 s (port and starboard in turn) while the ship
  // sails on, so every candidate frame catches shot in the air (picked: a brig blowing apart off
  // the starboard bow, gun smoke along both sides and red landing rings round the ship).
  'pirate-cove': {
    pick: 2,
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      p.testGo();
      p.hint.setVisible(false);
      p.pending = [];
      p.testFoe('brig', 4, 18);
      p.testFoe('frigate', 30, 22);
      p.testFoe('sloop', 34, -12);
      p.testFoe('sloop', 52, 8);
      p.testStep(1.6);
      p.invuln = 9999;
      let side = 1;
      const fire = setInterval(() => {
        if (!p.scene.isActive() || p.isOver) return clearInterval(fire);
        p.invuln = 9999;
        p.testFire(side);
        side = -side;
      }, 900);
      p.testFire(1);
      await sleep(600);
    }`,
  },
  // Fruit Slash's cards show a fruit frenzy being sliced instead of the empty board under the opening
  // hint: the stage waits for the hint to fade, throws wave 12 (a frenzy) through the game's own
  // launchWave() and keeps slicing the fruit near the top of their arcs through its own slice(), the
  // blade's trail drawn across each cut; misses are switched off for the capture so the run goes on.
  'fruit-slash': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      await wait(3900);
      p.miss = () => {};
      for (const it of [...p.items]) p.removeItem(it);
      p.setScore(2480);
      p.wave = 11; p.launchWave();
      setInterval(() => {
        if (p.dead || !p.scene.isActive()) return;
        const f = p.items.filter((it) => it.kind && it.vy > -420 && it.img.y < 900 && it.img.y > 200);
        if (!f.length) return;
        const it = f[0], ang = -0.5 + Math.random(), now = p.time.now;
        p.trail = [-1, -0.5, 0, 0.5, 1].map((k, i) => ({ x: it.img.x + Math.cos(ang) * 130 * k, y: it.img.y + Math.sin(ang) * 130 * k, t: now - 90 + i * 22 }));
        p.slice(it, ang);
      }, 360);
      await wait(1000);
    }`,
  },
  // Ayvago Winter Cup's cards (adaptive: the same stage in both runs) show the laser biathlon at
  // the range: the test hook skips to the biathlon and the game's own autopilot (__fc.auto) skis
  // it at twice the speed; when the player is on the mat for the standing bout the event is held
  // there (the shooter stays in the aim with the rifle at the cheek instead of going into the
  // scope view), the callouts are let run out, then the cup is all but frozen, the one-line hint,
  // the glide / pulse / shots / lap chips and the standings hidden, and the camera put low in front
  // of the shooter, so the athlete with the laser rifle at the cheek, the lane's mat and the crowd
  // in the stands fill the frame.
  'winter-cup': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 300 && !(window.__fc && window.__fc.panel); i++) await sleep(100);
      const fc = window.__fc;
      fc.speed = 2;
      fc.time.timeScale = fc.tweens.timeScale = 2;
      fc.auto = true;
      fc.skipTo(4);
      const ready = () => { const e = fc.event; return e?.id === 'biathlon' && e.legN === 1 && e.stage === 'ski'; };
      for (let i = 0; i < 4000 && !ready(); i++) await sleep(40);
      const e = fc.event;
      e.settle = function () { this.shooter(fc.player.athlete, this.lane, this.standing, Math.min(1, this.stageT / 0.8), 1); };
      e.rangeCam = () => {};
      for (let i = 0; i < 3000 && e.stage !== 'settle'; i++) await sleep(40);
      await sleep(4000);
      fc.auto = false;
      fc.speed = 0.0005;
      fc.time.timeScale = fc.tweens.timeScale = 0.0005;
      fc.hintText.setAlpha(0);
      fc.hintPara?.setAlpha(0);
      for (const c of [e.meter?.root, e.hrChip, e.shotChip, e.lapChip]) c?.setVisible(false);
      fc.setBoardVisible(false);
      const a = fc.player.athlete, V = a.root.position.constructor, d = new V(), p = new V();
      a.body.getWorldDirection(d);
      d.y = 0;
      d.normalize();
      a.body.getWorldPosition(p);
      const r = new V(-d.z, 0, d.x);
      fc.camPos.set(p.x + d.x * 2.6 + r.x * 1.3, p.y + 1.25, p.z + d.z * 2.6 + r.z * 1.3);
      fc.camLook.set(p.x - r.x * 0.5, p.y + 0.95, p.z - r.z * 0.5);
      fc.camPosT.copy(fc.camPos);
      fc.camLookT.copy(fc.camLook);
      await sleep(500);
    }`,
  },
  // Golden Podium's cards (adaptive: the same stage in both runs) show the 100 m in full flight:
  // the event card is closed as READY does, and after the gun the player's LEFT / RIGHT are
  // tapped in rhythm, so the field races down the track under the crowd (not the card, which
  // the old pick showed).
  'golden-podium': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 300 && !(window.__gp && window.__gp.panel); i++) await sleep(100);
      const gp = window.__gp;
      await sleep(600);
      gp.panel.armed = true;
      gp.panel.go();
      for (let i = 0; i < 400 && gp.event?.calls?.state !== 'gun'; i++) await sleep(100);
      let side = 0;
      const tap = setInterval(() => {
        if (!gp.scene.isActive() || gp.phase !== 'event') return clearInterval(tap);
        gp.pad.press(side ? 'R' : 'L');
        side ^= 1;
      }, 110);
      await sleep(3500);
    }`,
  },
  // Light Cycles' cards show a duel well under way instead of the countdown on an empty grid: the
  // stage gives the rival a sharper brain, rides the player's cycle with a simple look-ahead through
  // the arena's own turn queue until both trails are long, then slows the ticks for the captures.
  'light-cycles': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 100 && p.phase !== 'run'; i++) await wait(100);
      p.ai = () => ({ level: 2, lapse: 0, speed: 10 });
      p.tune = { ...p.tune, lapse: 0 };
      p.pts = [1, 1]; p.round = 3; p.setScore(640); p.updateHud();
      const a = p.arena, step = a.step.bind(a), DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
      a.step = () => {
        const c = a.cycles[0];
        const run = (d) => { let n = 0; while (n < 14 && a.free(c.x + DX[d] * (n + 1), c.y + DY[d] * (n + 1))) n++; return n; };
        if (c.alive && !c.q.length) {
          const fwd = run(c.d), l = (c.d + 3) % 4, r = (c.d + 1) % 4;
          if (fwd < 3 || Math.random() < 0.07) { const best = run(l) >= run(r) ? l : r; if (run(best) > fwd) a.turn(0, best); }
        }
        return step();
      };
      for (let i = 0; i < 120 && p.phase === 'run' && p.tickNo < 75; i++) await wait(100);
      p.interval = 1000 / 5;
    }`,
  },
  // Pixel Runner's cards show a run well under way: the stage moves it to 900 m with a few dozen
  // coins, turns hurts off (a fall drops the runner back on the next ledge through the game's own
  // respawn()) and keeps it jumping and double-jumping through its own press() / release(), so the
  // runner flies high over the course, clear of the card's logo.
  'pixel-runner': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      await wait(1200);
      p.meters = 900; p.nextMilestone = 1000; p.coinCount = 37; p.setScore(1830); p.updateHud();
      p.hurt = (fell) => { if (fell) p.respawn(false); };
      p.events.on('preupdate', () => {
        if (p.grounded) { p.release(); p.press(); }
        else if (p.vy > 0 && p.jumps < 2 && p.py > 400) { p.release(); p.press(); }
      });
      await wait(1500);
    }`,
  },
  // Rope Swing's card shows a swing: some 620 m into a run, a stand-in for the player holds the
  // rope over each pit and spike bed and lets go past the hook (a fall puts the hero back on the
  // next ledge), so the captures catch the hero on the rope.
  'rope-swing': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 50 && !p.started; i++) await wait(100);
      p.die = () => {};
      p.startX = p.px - 620 * 50; p.coinCount = 14;
      const bad = (x) => {
        const g = p.grounds.find((o) => x >= o.x && x <= o.x + o.w);
        return !g || (g.spikeB > g.spikeA && x > g.spikeA - 40 && x < g.spikeB + 40);
      };
      p.inputHeld = () => {
        if (p.attached) return p.px < p.ax + 50;
        if (p.grounded) return bad(p.px + 90) || bad(p.px + 170);
        return p.vy > 200 && bad(p.px + 40);
      };
      p.events.on('preupdate', () => {
        if (p.py > 640 && !p.attached) {
          const g = p.grounds.find((o) => o.x > p.px - 40 && o.w > 200);
          if (g) { p.px = g.x + 40; p.py = g.top - 46; p.vy = 0; p.grounded = true; }
        }
      });
      await wait(400);
    }`,
  },
  // Simon Says' cards show a long round being answered instead of round 1: the stage lets the game
  // play a round-7 sequence through its own playSequence, then presses three right notes through its
  // own input, lights the fourth pad and holds that moment (the answer ring part drained).
  'paint-roll': {
    // the run opens on the level select: stage a set in progress, level 13 (red paint) half painted, the ball mid-roll
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const until = async (f) => { for (let i = 0; i < 200 && !f(); i++) await wait(50); };
      await until(() => p.phase === 'select');
      p.startLevel(13);
      p.cleared = 2; p.setScore(1460); p.drawPips();
      await wait(700);
      const walk = p.lv.walk, n = Math.max(2, Math.floor(walk.length * 0.55));
      for (let k = 0; k < n; k++) { p.move(walk[k]); await until(() => !p.sliding); await wait(80); }
      p.timeLeft = p.timeMax * 0.62;
      p.move(walk[n]);
      await wait(110);
      p.tweens.pauseAll();
    }`,
  },
  'simon-says': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const until = async (f) => { for (let i = 0; i < 200 && !f(); i++) await wait(50); };
      await until(() => p.state === 'input');
      p.round = 7; p.seq = [0, 1, 3, 2, 1, 0, 2]; p.lives = 2; p.setScore(1180); p.updateHud();
      p.playSequence();
      await until(() => p.state === 'input');
      for (const pad of p.seq.slice(0, 3)) { p.press(pad); await wait(260); }
      p.timeMax = 1e6; p.timeLeft = 6.2e5;
      p.press(p.seq[3]);
      await wait(60);
      p.tweens.pauseAll();
    }`,
  },
  // Snow Express's card shows a busy evening village: a Holiday Rush on the frozen-lake board,
  // the autopilot well into the run (several trains out, five cabins lit, the fairy lights on),
  // then slowed right down so every candidate frame keeps the trains on the tracks.
  'snow-express': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      localStorage.setItem('ayvago:snow-express:meta', JSON.stringify({ mode: 'rush', level: 1, stars: {}, rushRuns: 0, tutorial: true, keysSeen: true }));
      const g = window.__ayvago.game;
      g.scene.getScene('Play').scene.restart();
      await wait(1500);
      for (let i = 0; i < 100 && !g.scene.isActive('Play'); i++) await wait(100);
      const p = g.scene.getScene('Play');
      p.testAuto(true);
      p.testStep(150);
      for (let i = 0; i < 60 && p.sim.trains.filter((t) => t.state === 'run').length < 4; i++) p.testStep(0.5);
      p.testPowers(1);
      p.testSpeed = 0.25;
      await wait(3500);
    }`,
  },
  // Delivery Dash's card shows the van mid-delivery in a busy rush-hour street of Old Town: the
  // autopilot drives until a delivery, the camera holds the delivery shot (the house, the resident
  // waving at the door, coins popping and the pay floating up, cars passing) while the simulation
  // is slowed right down so every candidate frame keeps the moment.
  'delivery-dash': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const stars = {};
      for (let i = 1; i <= 18; i++) stars[i] = 2;
      localStorage.setItem('ayvago:delivery-dash:meta', JSON.stringify({ mode: 'shift', shift: 5, stars, tutorial: true, paint: 1, paints: [0, 1] }));
      const g = window.__ayvago.game;
      const old = g.scene.getScene('Play').sim;
      g.scene.getScene('Play').constructor.forceSeed = 11;
      g.scene.getScene('Play').scene.restart();
      // wait for the new round (its own simulation), not the one the menu's Enter started
      for (let i = 0; i < 300 && !(g.scene.isActive('Play') && g.scene.getScene('Play').sim && g.scene.getScene('Play').sim !== old); i++) await wait(100);
      const p = g.scene.getScene('Play');
      // no start banners (and no "target" banner waiting to pop up) over the scene
      p.time.removeAllEvents();
      p.children.list.filter((o) => o.depth === 9350).forEach((o) => o.destroy());
      p.testAuto(true);
      p.testStep(18);
      p.testUntil('deliver', 160);
      p.testTraffic(5);
      p.testSpeed = 0.04;
      p.testSettle();
      // a three-quarter view down the street: the van in its bay, the house with the resident at
      // the door, the street with its traffic
      const o = p.sim.orders.filter((q) => q.state === 'done').pop();
      if (o) {
        const b = o.house, d = p.view.houseDoors.get(b) ?? { x: b.x, y: b.y, z: b.z };
        const n = Math.hypot(d.x - b.x, d.z - b.z) || 1, dx = (d.x - b.x) / n, dz = (d.z - b.z) / n;
        const ax = dz, az = -dx;
        p.testCam([b.x - dx * 7 + ax * 10, b.y + 10, b.z - dz * 7 + az * 10], [b.x + (d.x - b.x) * 0.3 - ax * 0.5, b.y + 0.8, b.z + (d.z - b.z) * 0.3 - az * 0.5]);
      }
      await wait(1200);
    }`,
  },
  // Letter Rain's cards show a round well under way: the default run's random keys left the opening
  // board at score 0, so the stage piles the rain up to five to seven tiles a column (a gold tile
  // and a bomb among them) at level 3 with a score, and spells one of the board's best words (the
  // game's own hint, then its own tile picks), so the frames show a lit word, its line and the
  // green bubble with its points. Both orientations (the layout is the game's).
  'letter-rain': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      await wait(1800);
      p.level = 3; p.levelWords = 4; p.words = 11; p.hud.setLevel(3); p.refreshLevelBar();
      p.setScore(2140);
      const ROWS = 9, want = [5, 6, 4, 7, 5, 6, 5];
      p.cols.forEach((col, c) => {
        while (col.length < want[c]) {
          const kind = c === 2 && col.length === 3 ? 'gold' : c === 5 && col.length === 4 ? 'bomb' : 'normal';
          col.push(p.makeTile(p.bag.draw(p.boardLetters()), kind, c, ROWS - 1 - col.length));
        }
      });
      p.hints = 3; p.useHint();
      const path = [...p.hintTiles];
      p.clearHint();
      for (const tl of path) p.addTile(tl, false);
      p.dropT = 0;
      await wait(300);
    }`,
  },
  // Fish Frenzy: the default run's random keys left the fish small under the HUD with score 0, so
  // the stage brings a level-3 round mid-growth: the fish grown in the middle of the reef, a school
  // of small fish and a few red-glowing big ones about it, a shark on the way, a score on the board.
  'fish-frenzy': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      await wait(1600);
      const { width, height } = p.scale;
      p.level = 3; p.reef.level = 3; p.target = 168; p.size = 112; p.applySize(); p.updateHud();
      p.setScore(1460);
      p.player.setPosition(width * 0.58, height * 0.5);
      for (let i = 0; i < 7; i++) p.spawnFish(i < 5, width * (0.18 + i * 0.11));
      p.sharkCd = 2.2;
    }`,
  },
  'space-blaster': { pick: 2 },
  // Wall Race's cards show a game in full swing: the default run opens on a bare board (the pawns
  // still dropping in), so the stage sets a mid-game position with six hedges from both players
  // (the game's own stage() hook), shows the player's shortest path and a green hedge ghost.
  'wall-race': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 600 && p.phase !== 'human'; i++) await wait(100);
      p.stage({ sides: [0, 2], pos: [49, 22], walls: [7, 7], turn: 0, ply: 12, winner: -1,
        placed: [100, 116, 166, 118, 199, 179], trail: [[], []] }, [0, 1, 0, 1, 0, 1]);
      for (let i = 0; i < 300 && p.phase !== 'human'; i++) await wait(100);
      p.togglePath();
      p.enterWall({ x: 5, y: 3, o: 0 });
      await wait(1500);
    }`,
  },
  // Stack Tower's cards show a tall tower instead of the first floors: the stage drops 18 blocks
  // through the game's own drop() (some perfect, most trimmed a little), so the sky has turned lilac
  // and the next block slides over a rainbow tower.
  'stack-tower': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let k = 0; k < 18; k++) {
        const top = p.stack[p.stack.length - 1];
        p.armT = 0;
        p.cur.x = top.x + (k % 3 === 0 ? 2 : (k % 2 ? 9 : -8));
        p.drop();
      }
      await new Promise((r) => setTimeout(r, 900));
    }`,
  },
  // Whack-a-Mole's cards show a busy round instead of round 1's lone critter: the stage waits for
  // GO!, moves the run to round 6 (its pop rate, four critters up at once) with a target under way,
  // and pops three critters through the game's own pop().
  'whack-a-mole': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      while (!p.playing) await new Promise((r) => setTimeout(r, 100));
      p.round = 6; p.quota = 30; p.hits = 17; p.combo = 7; p.setScore(2160); p.updateHud();
      for (let i = 0; i < 3; i++) p.pop();
      await new Promise((r) => setTimeout(r, 250));
    }`,
    pick: 3,
  },
  // Memory Match's cards show a board mid-game instead of level 1's peek: the stage deals level 4
  // through the game's own level setup, waits for play, finds four pairs through the game's own taps
  // (green cards) and turns one more card face up. Both orientations.
  'memory-match': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      p.level = 4; p.buildLevel();
      for (let i = 0; i < 100 && p.phase !== 'play'; i++) await wait(100);
      const by = {};
      for (const c of p.cards) (by[c.animal] ??= []).push(c);
      const pairs = Object.values(by).sort(() => Math.random() - 0.5);
      for (const [a, b] of pairs.slice(0, 4)) { p.tap(a); await wait(200); p.tap(b); await wait(450); }
      p.tap(pairs[5][0]);
      await wait(900);
    }`,
  },
  // Secret Word's cards show a five-letter word being cracked instead of an empty board: the stage
  // moves the run to word 4 through the game's own word setup, then types three guesses that share
  // letters with the answer through the game's own keys and submit (green and amber tiles, coloured
  // keys) and starts a fourth. Both orientations.
  'secret-word': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 50 && p.busy; i++) await wait(100);
      p.wordNum = 3; p.nextWord();
      await wait(1800);
      const ans = [...p.answer];
      const near = (w) => [...new Set(w)].filter((c) => ans.includes(c)).length + [...w].filter((c, i) => ans[i] === c).length;
      const list = (p.dict.answers.get(p.len) || []).filter((w) => w !== p.answer).sort((a, b) => near(b) - near(a)).slice(0, 12);
      for (let g = 0; g < 4 && list.length; g++) {
        const w = [...list.splice(Math.floor(Math.random() * list.length), 1)[0]];
        if (g === 3) { w.slice(0, 2).forEach((ch) => p.typeLetter(ch)); break; }
        w.forEach((ch) => p.typeLetter(ch));
        p.submit();
        for (let i = 0; i < 40 && p.busy; i++) await wait(100);
      }
      await wait(500);
    }`,
  },
  // Letter Loop's cards show a six-letter wheel mid-level instead of level 1's four letters: the
  // stage makes level 7 through the game's own level maker, finds three of its words through the
  // game's own find and leaves the next word half swiped on the wheel. Both orientations.
  'letter-loop': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 50 && p.locked; i++) await wait(100);
      p.level = 6; p.nextLevel();
      await wait(1200);
      p.words.slice(0, 3).forEach((gw) => p.foundWord(gw));
      await wait(1400);
      const w = p.words.find((x) => !x.found);
      if (w) {
        const free = [...p.view.letters];
        for (const ch of w.p.word.slice(0, Math.max(2, w.p.word.length - 1))) {
          const i = free.findIndex((l) => l.ch === ch);
          if (i >= 0) p.add_(free.splice(i, 1)[0]);
        }
        p.drawLine();
      }
      await wait(600);
    }`,
  },
  // Word Hunt's cards show a bigger grid well under way instead of level 1 with nothing found: the
  // stage builds level 5 through the game's own level setup, finds half its words through the
  // game's own selection check and leaves a selection being dragged. Both orientations.
  'word-hunt': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 50 && p.locked; i++) await wait(100);
      p.levelIdx = 4; p.buildLevel();
      await wait(1400);
      const open = p.words.filter((w) => !w.found);
      for (const w of open.slice(0, Math.ceil(open.length / 2))) { p.trySelection(w.cells[0], w.cells[w.cells.length - 1]); await wait(120); }
      const w = p.words.find((x) => !x.found);
      if (w) { p.dragStart = w.cells[0]; p.dragEnd = w.cells[Math.max(1, w.cells.length - 2)]; p.drawSelection(); }
      await wait(900);
    }`,
  },
  // Twin Corridor's cards show a light room mid-solve (room 17, Twin Crystals): the default run
  // stays in room 1, which has only walls and floor; the stored solution's first moves bend both
  // beams into the crystals while the twins head for the exit.
  'twin-corridor': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      p.startRoom(16, 2400);
      await wait(2500);
      for (const tok of p.solution().slice(0, 18)) { p.playToken(tok); await wait(200); }
      await wait(2500);
    }`,
  },  // Pinball's card shows the ball in play among the pop bumpers: the default capture caught the
  // ball resting on the plunger (or a tilt), so once the first ball is served the stage fires it
  // into the bumpers at the top of the table and lets the real physics bounce it around.
  pinball: {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 100 && !(p.inPlay && !p.picker); i++) await wait(100);
      p.saveArmed = false;
      const b = p.world.ball;
      b.x = 300; b.y = 470; b.vx = 700; b.vy = -500;
      p.camY = 0;
    }`,
  },  // Tower Defense's card shows a battle: the default capture caught the quiet build phase before
  // wave 1, so the stage builds a mixed defence beside the road through the game's own actAt() and
  // upgrade(), calls wave 7 early and waits until its soldiers, tanks and planes are under fire.
  'tower-defense': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      p.gold = 5000;
      const cells = [[2, 2], [4, 2], [4, 5], [5, 7], [7, 3], [8, 5], [10, 2], [10, 5], [11, 7], [2, 0], [5, 0], [8, 0]];
      cells.forEach(([c, r], i) => {
        p.selType = i % 3; p.selTower = null;
        p.actAt(c, r, false);
        if (i % 4 === 0) { p.selTower = p.towers.find((t) => t.c === c && t.r === r) ?? null; p.upgrade(); }
      });
      p.selTower = null;
      p.wave = 6; p.nextQueue = p.buildWave(7);
      p.startWave(true);
      p.gold = 235; p.refreshUi();
      for (let i = 0; i < 200 && p.enemies.length < 9; i++) await wait(100);
    }`,
  },
  // Tappy Plane's cards show a flight well under way instead of the first fall: the stage moves the
  // run 14 gaps in, takes off and flies the plane with a small autopilot through the game's own
  // tapInput (a flap whenever it would sink below the next gap's middle), so spires and a star fill
  // the frame.
  'tappy-plane': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      p.gaps = 14; p.updateHud(); p.setScore(165);
      p.tapInput();
      setInterval(() => {
        if (p.state !== 'fly') return;
        const o = p.obstacles.find((q) => !q.passed);
        const tg = o && o.x - p.plane.x < 560 ? o.gapY + 40 : 640;
        if (p.plane.y + p.vy * 0.07 > tg && p.vy > -150) p.tapInput();
      }, 30);
      await wait(3500);
    }`,
  },
  // Orbit Hop's cards show the ship hopping from planet to planet instead of the default play's
  // first launch into empty space: the stage flies a small autopilot through the game's own
  // launch() (it lets go when the ship's tangent line passes inside a planet's dotted ring ahead).
  'orbit-hop': {
    stage: `async () => {
      const p = window.__ayvago.game.scene.getScene('Play');
      setInterval(() => {
        if (p.mode !== 'orbit' || p.isOver) return;
        const h = p.ang + (p.dir > 0 ? Math.PI / 2 : -Math.PI / 2), c = Math.cos(h), s = Math.sin(h);
        for (const q of p.planets) {
          if (q === p.cur) continue;
          const dx = q.x - p.ship.x, dy = q.y - p.ship.y;
          if (dx * c + dy * s <= 0) continue;
          const perp = Math.abs(dx * s - dy * c);
          if (perp < q.orbit - 10 && perp > q.r + 30) { p.launch(); return; }
        }
      }, 16);
      await new Promise((r) => setTimeout(r, 600));
    }`,
  },
  // Cave Copter's cards show a flight deep in the ice zone instead of the first metres: the stage
  // takes off, moves the run 840 m in and flies the copter with a small autopilot through the
  // game's own hold input (it aims for the tunnel's middle or a spike's free side ahead).
  'cave-copter': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      p.touching = true;
      await wait(150);
      p.camX += 8400; p.bonus = 275; p.invuln = 2;
      setInterval(() => {
        const c = p.cave, w = c.wallAt(410 + c.camX);
        let tg = (w.top + w.bot) / 2;
        const s = c.spikes.find((q) => q.x - c.camX > 110 && q.x - c.camX < 600);
        if (s) { const ws = c.wallAt(s.x); tg = s.fromTop ? (s.tip + ws.bot) / 2 : (s.tip + ws.top) / 2; }
        p.touching = p.hy + p.vy * 0.22 > tg;
      }, 20);
      await wait(3500);
    }`,
  },
  // Okey's cards show a hand well under way: the stage plays the player's turns (draw from the
  // middle, sort the rack, throw the last loose tile) while the bots play theirs, and stops on a
  // bot's turn once every discard corner has tiles, the player's rack sorted into runs and sets.
  okey: {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 400 && !p.isOver && p.phase !== 'over'; i++) {
        const filled = p.discards.filter((d) => d.length).length;
        if (filled >= 4 && p.turn !== p.me && p.pile.length <= 42) break;
        if (p.turn === p.me && p.phase === 'draw') { p.humanDraw('draw'); await wait(600); }
        else if (p.turn === p.me && p.phase === 'discard') {
          p.sortRack('runs');
          await wait(250);
          const ids = p.rack.filter((x) => x !== null);
          p.select(ids[ids.length - 1]);
          p.humanDiscard();
        }
        await wait(150);
      }
      p.sortRack('runs');
    }`,
  },
  // Bomb Maze's cards show blasts: once the bots are loose the stage sets off a bomb (range 3) on
  // a free cell away from every bomber every quarter second, so every frame catches flame crosses
  // and breaking crates.
  'bomb-maze': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      await wait(1400);
      const tick = setInterval(() => {
        if (p.isOver || !p.scene.isActive()) return clearInterval(tick);
        for (let k = 0; k < 40; k++) {
          const x = 1 + Math.floor(Math.random() * 11), y = 1 + Math.floor(Math.random() * 13), i = y * 13 + x;
          if (p.grid[i] || p.bombAt[i] || p.actors.some((a) => a.alive && Math.abs(x - a.cx) + Math.abs(y - a.cy) < 4)) continue;
          const who = { player: false, cx: x, cy: y, moving: false, placed: 0, maxBombs: 9, alive: true, range: 3 };
          if (p.dropBomb(who)) { p.bombs[p.bombs.length - 1].t = 0.3; break; }
        }
      }, 260);
    }`,
  },
  // Retro Snake's cards show a run well under way instead of a four-segment snake on an empty
  // field: the stage picks CLASSIC, coils a long snake through the game's own state, drops a few
  // rocks and the golden crown, and slows the steps so the head glides to the fruit in front of it
  // across the captures. Both orientations (the layout is the game's).
  'retro-snake': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      p.start('classic');
      await wait(300);
      const L = p.L, m = L.startRow, cells = [];
      for (let x = 2; x <= 10; x++) cells.push({ x, y: m + 1 });
      for (let x = 10; x >= 2; x--) cells.push({ x, y: m });
      for (let x = 2; x <= 12; x++) cells.push({ x, y: m - 1 });
      p.snake = cells.reverse(); p.dir = { x: 1, y: 0 }; p.queue = []; p.grow = 0;
      p.rocks = [[0.2, 0.2], [0.7, 0.15], [0.55, 0.8], [0.85, 0.7], [0.15, 0.85], [0.9, 0.3]]
        .map(([fx, fy]) => ({ x: Math.floor(fx * L.cols), y: Math.floor(fy * L.rows) }));
      p.drawRocks();
      p.level = 5; p.eaten = 26; p.interval = 0.6; p.setScore(1460); p.updateHud();
      p.foodCell = { x: 15, y: m - 1 };
      const f = p.cellPos(p.foodCell);
      p.food.setPosition(f.x, f.y);
      p.placeBonus();
      p.drawSnake(); p.updatePanels();
      await wait(400);
    }`,
  },
  // Platform Hopper's cards show the last level in play instead of level 1's empty opening: the stage
  // loads level 10 (the gauntlet: bee, saw, slime, fly, spikes and lava) through the game's own
  // loadLevel(), takes its first gem through collectGem() and keeps the hero hopping on the middle
  // platform, clear of the card's logo; deaths are switched off for the capture.
  'platform-hopper': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      p.die = () => {};
      p.level = 9; p.setScore(11840); p.loadLevel();
      for (let i = 0; i < 50 && p.state !== 'play'; i++) await wait(100);
      p.collectGem(p.gems[0]);
      const pb = p.player.body;
      pb.reset(860, 380);
      p.events.on('preupdate', () => {
        if (pb.blocked.down) pb.setVelocityY(-800);
        pb.setVelocityX(Math.max(-200, Math.min(200, (860 - p.player.x) * 2)));
        p.player.setFlipX(pb.velocity.x < 0);
      });
      await wait(600);
    }`,
  },
  // Jetpack Rush's cards show the corridor at speed: past the opening hint the stage moves the run to
  // 920 m, strings zappers (one spinning) and a coin pattern ahead through the game's own addZap() and
  // spawnCoins(), queues a missile warning and keeps the hero hovering in the upper half by toggling
  // the thrust, clear of the card's logo; hits are switched off for the capture.
  'jetpack-rush': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      await wait(3700);
      p.hit = () => {};
      p.dist = 920 * 40; p.coins = 41; p.updateHud();
      p.addZap(640, 250, 280, Math.PI / 4);
      p.addZap(1060, 440, 300, 0.6, 1.4);
      p.spawnCoins(780, 470);
      p.queueMissiles();
      p.events.on('preupdate', () => { p.pointerHeld = p.hy > 280; });
      await wait(400);
    }`,
  },
  // Road Crosser: the default run's random keys lost all three frogs before the cover frame (a
  // result screen), so the stage moves the run to level 3 (its traffic through the game's own
  // Traffic.setup) with two homes filled through reachHome() and puts the next frog on the grass
  // median between the road and the river, where it waits safely while the frames are taken.
  'road-crosser': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      await wait(400);
      p.level = 3; p.traffic.setup(3, false); p.setScore(1460);
      p.reachHome(1); p.reachHome(3);
      await wait(700);
      p.fr = 6; p.fx = 4.5 * 720 / 11; p.frog.setPosition(p.fx, 104 + 6 * 72 + 36);
      p.updateHud();
      await wait(600);
    }`,
  },
  // UFO Abduction: the default run left the saucer at the top with the beam off, so the stage
  // brings it down over an animal in the middle of the field and holds the beam (the Space key of
  // the game's own controls) while the frames are taken, the hazards held back so the saucer is not
  // knocked out of it: the beam and the animals lifting in it.
  'ufo-abduction': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      await wait(2300);
      const a = p.animals.filter((a) => a.mode === 'walk' && a.img.x > 160 && a.img.x < 560).sort((x, y) => y.kind.pts - x.kind.pts)[0] ?? p.animals[0];
      p.ufo.setPosition(a.img.x, 600); p.vx = 0; p.vy = 0;
      a.vx *= 0.3;
      p.missileCd = 99; p.planeCd = 99;
      p.controls.keys.space.isDown = true;
      setTimeout(() => { p.controls.keys.space.isDown = false; }, 6000);
    }`,
    pick: 1,
  },
  // City Defender: the random clicks of the default run blew up empty sky (no trails, score 0), so
  // the stage sends a wave-6 salvo down and, while the frames are taken, keeps a few more warheads
  // coming and fires an interceptor ahead of the lowest one every 0.4 s: the frames show the red
  // trails, the fireballs and the chains they set off.
  'shooting-gallery': {
    // a round under way with shots landing: on the game's own clock (software WebGL runs it slower
    // than the page's), the crosshair snaps to a duck or target clear of the card's logo and
    // fires every 500 ms while the rows are well stocked
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      await wait(2600);
      p.time.addEvent({ delay: 500, repeat: 40, callback: () => {
        if (p.isOver) return;
        p.ammo = 6; p.reloading = 0;
        if (p.stall.items.filter((i) => !i.hit).length < 12) return;
        const all = p.stall.items.filter((i) => !i.hit && i.c.x > 460 && i.c.x < 1100);
        const it = all[Math.floor(Math.random() * all.length)];
        if (!it) return;
        p.cross.setPosition(it.c.x + it.img.x, it.c.y + it.img.y); p.fire();
      } });
      await wait(1200);
    }`,
  },
  'city-defender': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      await wait(1700);
      p.wave = 6; p.updateHud();
      for (let i = 0; i < 7; i++) p.spawnMissile();
      await wait(1800);
      let n = 0;
      const id = setInterval(() => {
        if (++n > 14 || p.isOver) { clearInterval(id); return; }
        if (n % 2) p.spawnMissile();
        const m = p.missiles.filter((m) => m.y > 300).sort((a, b) => b.y - a.y)[0];
        if (m) { const x = m.x + m.vx * 0.7, y = m.y + m.vy * 0.7; p.cross.setPosition(x, y); p.launch(x, y); }
      }, 400);
    }`,
    pick: 1,
  },
  // Bug Blaster: the default frames caught the WAVE 1 banner with the centipede still on the top
  // row, so once the banner is gone the stage walks the centipede down into the mushrooms (the
  // game's own grid clock catches up the skipped ticks) and sends the spider in.
  'bug-blaster': {
    stage: `async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      await wait(1700);
      p.acc += p.stepT * 140;
      p.spiderCd = 0.3;
    }`,
  },
  // Paradox Isles opens on its island map: the stage opens Dune Gate (island 10, the sunset
  // chapter) through the game's own loader and puts the hero six moves into its stored solution,
  // on the high ledge beside the pillar knob and the crank, with the goal pad glowing below.
  'paradox-isles': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 100 && p.mode !== 'map'; i++) await sleep(100);
      p.progress.stars.fill(1);
      p.openLevel(9, true);
      for (let i = 0; i < 100 && (p.mode !== 'level' || p.busy); i++) await sleep(100);
      await sleep(300);
      p.jumpTo(6);
      await sleep(900);
    }`,
  },
  // Castlewright opens on its island chart: the stage builds Twin Lakes (island 8) on a fixed deck
  // through the game's own staging hook (__cw.stage: the autopilot's moves until its ring closes a
  // golden courtyard, 221 of 240, the ghost of the next piece over its best cell), a little closer,
  // with the corner under the logo kept clear.
  'castlewright': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 100 && !(window.__cw && p.phase === 'chart'); i++) await sleep(100);
      await sleep(400);
      window.__cw.stage(8, 0, 26);
      p.setScore(8460);
      p.view.zoom = 1.1;
      p.closeKeyHint();
      // the logo's corner: no view / undo / guide buttons under it, and in portrait no tray either
      for (const b of p.buttons()) b.setVisible(false);
      p.undoBtn.setCount(p, null);
      if (p.scale.height > p.scale.width) p.tray.setVisible(false);
      await sleep(1400);
    }`,
  },
  // Crater Colony opens on its sector map: the stage builds Shadow Crater (sector 7) fourteen cards
  // in through the game's own staging hook (__cc.stage: the autopilot's moves, a ghost over its next
  // best cell), a little closer than in play so the moon floor fills the frame round the base.
  'crater-colony': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 100 && !(window.__cc && p.phase === 'map'); i++) await sleep(100);
      await sleep(400);
      window.__cc.stage(7, 14);
      p.view.zoom = 1.12;
      p.closeKeyHint();
      await sleep(1200);
    }`,
  },
  // Skate Street opens on its street map: the stage rides course 5 (the freight yard) on the game's
  // own staging hook (__ss.stage: the autopilot run ahead until the rider is in the air with a
  // flip or grab in a combo past metre 160), then slows the ride right down so every frame catches
  // the trick over the street with the combo chip up. The touch buttons and the key help are
  // hidden, so nothing sits under the logo's corner.
  'skate-street': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 100 && !(window.__ss && p.phase === 'map'); i++) await sleep(100);
      await sleep(400);
      window.__ss.stage(5, 'air', 160);
      p.pad?.setVisible(false);
      p.closeKeyHint();
      p.keysShown = true;
      window.__ss.speed(0.06);
      await sleep(1500);
    }`,
  },
  // Tiny Trek opens on its island map: the stage plays Button Gate (level 8) with its own solution
  // laid down, a few steps into the walk (trekkers on the path, one past the opened gate, the
  // footprints of the next), through the game's own staging hook (__tt.stage); the tray and the
  // round buttons are hidden so nothing sits under the logo.
  'tiny-trek': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 100 && !(window.__tt && p.phase === 'map'); i++) await sleep(100);
      await sleep(400);
      window.__tt.stage(8, 13, false);
      p.setScore(4380);
      p.view.zoom = 1.12;
      p.closeKeyHint();
      await sleep(1200);
    }`,
  },
  // Corner Market: a busy day 6 (flowers, VIPs, a spill) forty seconds in, the autopilot at work.
  'corner-market': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 100 && !(window.__cm && p.phase === 'map' && p.panel); i++) await sleep(100);
      await sleep(400);
      window.__cm.stage(6, 40);
      p.setScore(1460);
      // landscape: the shop to the right, clear of the logo bottom left
      if (p.scale.width > p.scale.height) p.view.shiftX = 1.9;
      await sleep(1200);
    }`,
  },  // Belt Works: level 14 (two hoppers, a scanner and a painter) running, parts on every belt; the line
  // nearly held still so the scripted play's frames all show it.
  'belt-works': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 100 && !(window.__bw && p.phase === 'map' && p.panel); i++) await sleep(100);
      await sleep(400);
      window.__bw.stage(14, 3.2);
      window.__bw.speed(0.04);
      p.setScore(9400);
      await sleep(1200);
    }`,
  },
  // Making Waves' cards (adaptive: the same stage in both runs): the speedboat race in Sunny Bay in
  // the middle of the pack, a pilot at the wheel, held almost still as the player's boat flies off
  // a ramp, with the rivals around it, the shouts and the tip cleared.
  'making-waves': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 300 && !window.__mw; i++) await sleep(100);
      await sleep(600);
      const mw = window.__mw, p = mw.scene;
      // the same race in every run: English and Turkish cards show one frame
      let seed = 42;
      const random = Math.random;
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      p.seed = 42;
      mw.event('sunny', 0, 6);
      const me = p.fleet.me;
      // the second ramp, side by side with a boosting rival
      for (let i = 0; i < 1200 && !(i > 450 && me.air && me.airTime > 0.3 && me.y > 1.6); i++) mw.adv(1 / 30);
      Math.random = random;
      p.call.clear(); p.call.clearTip();
      p.keyHint?.close();
      p.setScore(1840);
      const step = p.step.bind(p);
      p.step = (dt) => step(dt * 0.004);
      await sleep(1500);
    }`,
  },
  // the avenue before sunset: the old red saloon at the kerb, its driver on the way back to it from a café
  // with a bag in hand, guests on the terrace. The town runs a little, the driver takes a few steps, then
  // time stands still.
  'istanbul-drive': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 600 && !(window.__play && window.__play.panel); i++) await sleep(100);
      const p = window.__play, T = p.town, O = T.outing;
      await p.need('leylak');
      p.updateGame = () => {};
      p.hold(0);
      const v = T.city.venues.list.filter((q) => q.name === 'SİS & ŞEKER').sort((a, b) => Math.hypot(a.x + 336, a.z + 678) - Math.hypot(b.x + 336, b.z + 678))[0], k = p.places.kerb(v), sin = Math.sin(k.yaw), cos = Math.cos(k.yaw);
      p.go('leylak', 0xb22222, 0, k.x, k.z, 18.1, 0);
      p.keyHint?.close();
      T.enter(k.x - sin * 0.4, k.z - cos * 0.4, k.yaw, 12);
      T.ride.car.pedals.hand = 1;
      for (let i = 0; i < 20; i++) T.step(1 / 30);
      O.wait();
      const m = T.ride.racer, at = (ahead, left) => [m.x + sin * ahead + cos * left, m.z + cos * ahead - sin * left];
      const f = O.foot, yaw = m.yaw + 1.35, [x, z] = at(2.45, -2.45), y = T.ride.car.p[1] - 0.5;
      f.put(x - Math.sin(yaw) * 2, z - Math.cos(yaw) * 2, yaw);
      O.lay('bag', v.name, '#7a1218', '#d9b45a', [x, 0, z], 0);
      O.hand.push(O.ready);
      O.ready = null;
      const place = (cam) => {
        const [cx, cz] = at(5.7, 1.9), [ax, az] = at(0, -1.5);
        cam.up.set(0, 1, 0);
        cam.position.set(cx, y + 1.3, cz);
        cam.lookAt(ax, y + 1.15, az);
        cam.fov = 50;
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
      };
      T.draw(1 / 60, 40, place);
      for (let i = 0; i < 54; i++) {
        O.step(1 / 30, { x: Math.sin(yaw), z: Math.cos(yaw), run: false });
        T.step(1 / 30);
        T.draw(1 / 30, 12, place);
        if (i % 9 === 0) await sleep(0);
      }
      // the last of the houses are built, the picture is drawn once more and then kept: no frame costs anything
      let left = 8;
      p.updateGame = () => { if (left-- > 0) T.draw(0.00001, 40, place); else T.world.render = () => {}; };
      for (let i = 0; i < 600 && left > -2; i++) await sleep(100);
    }`,
  },
  // Purple Sector's cards: three seconds after the lights at Pinewood, the field ahead and the main
  // grandstand on its feet; there time all but stops and the camera swings a little to the side of
  // the player's car.
  'purple-sector': {
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 300 && !(window.__ps && p.panel); i++) await sleep(100);
      await sleep(400);
      const frame = p.updateGame.bind(p);
      let slow = 1;
      p.updateGame = (t, d) => frame(t, d * slow);
      window.__ps.full();
      window.__ps.go({ id: 'pinewood', laps: 3, tyre: 'soft', seed: 11 }, 13.6, 0.99);
      slow = 0.002;
      p.keyHint?.close();
      // the first frame of the new road sets the camera straight behind the car
      for (let i = 0; i < 200 && p.view.snap; i++) await sleep(50);
      p.radio.clear();
      p.bar.lights?.setVisible(false);
      for (let i = 0; i < 30; i++) p.bar.update(0.05);
      p.view.yaw = p.ss.me.h - 0.3;
      // no shake left over from the last touch: with time standing still it would never settle
      p.view.shakeT = 0;
      p.world.camera.position.y = p.ss.me.y + 1.95;
      await sleep(2500);
    }`,
  },
  'firefly-isle': {
    // the walker under the leaf, gliding over the farm towards Lantern Peak late in the day
    stage: `async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const p = window.__ayvago.game.scene.getScene('Play');
      for (let i = 0; i < 300 && !(p.sim && p.panel); i++) await sleep(100);
      await sleep(400);
      p.skip();
      p.keyHint?.close();
      p.give(9, 3);
      const s = p.sim, v = p.view, wide = window.__ayvago.game.scale.width > 720, PI = Math.PI;
      for (let r = 0; r < 7; r++) s.regions.add(r);
      s.time = 225 * 2 + 144; s.day0 = 3;
      s.score += 700; p.setScore(s.score);
      const cam = PI - 0.7, pitch = wide ? 0.33 : 0.36;
      const look = () => { v.yaw = cam; v.pitch = pitch; };
      s.leaveAll(); s.place(-60, 110, PI - 1.5);
      s.y = 30; s.mode = 'glide'; s.leaf = true; s.vx = Math.sin(s.yaw) * 9.6; s.vz = Math.cos(s.yaw) * 9.6; s.vy = -2;
      v.snap(s); look();
      // the leaf unfolds, the land around streams in, then time all but stands still
      const frame = p.updateGame.bind(p);
      let slow = 1;
      p.updateGame = (t, d) => { look(); s.x = Math.min(s.x, -54); s.y = Math.max(s.y, 28); frame(t, d * slow); };
      await sleep(2600);
      slow = 0.01;
      await sleep(1500);
    }`,
  },
};
// Steps of the scripted play (see the capture loop) after which a card candidate is taken.
const CAPTURES = [7, 11, 15, 19, 23];
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Colour statistics of a captured frame: how lively it is (score) and its accent hue. */
async function frameStats(lab, b64, type = 'png') {
  return lab.evaluate(async ({ src, type }) => {
    const img = new Image();
    img.src = `data:image/${type};base64,${src}`;
    await img.decode();
    const w = 96, h = Math.round((96 * img.height) / img.width);
    const ctx = new OffscreenCanvas(w, h).getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    const n = w * h, lum = new Float32Array(n), hues = new Float32Array(12);
    let rg = 0, yb = 0, rg2 = 0, yb2 = 0, l1 = 0, l2 = 0, dark = 0;
    for (let i = 0; i < n; i++) {
      const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
      const a = r - g, c = (r + g) / 2 - b, l = 0.299 * r + 0.587 * g + 0.114 * b;
      rg += a; yb += c; rg2 += a * a; yb2 += c * c; l1 += l; l2 += l * l; lum[i] = l;
      if (l < 28) dark++;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx ? (mx - mn) / mx : 0;
      if (s > 0.45 && mx > 110) {
        let hu = mx === r ? (g - b) / (mx - mn) : mx === g ? 2 + (b - r) / (mx - mn) : 4 + (r - g) / (mx - mn);
        hu = ((hu * 60) + 360) % 360;
        hues[Math.floor(hu / 30) % 12] += s * mx;
      }
    }
    const sd = (s1, s2) => Math.sqrt(Math.max(0, s2 / n - (s1 / n) ** 2));
    // Hasler–Süsstrunk colourfulness, plus edge density for busy frames, minus near-black area.
    const colourful = Math.hypot(sd(rg, rg2), sd(yb, yb2)) + 0.3 * Math.hypot(rg / n, yb / n);
    let edge = 0;
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const i = y * w + x;
      edge += Math.abs(lum[i] - lum[i + 1]) + Math.abs(lum[i] - lum[i + w]);
    }
    edge /= (w - 1) * (h - 1);
    const darkShare = dark / n;
    const score = colourful + 0.8 * edge + 0.25 * sd(l1, l2) - 160 * Math.max(0, darkShare - 0.5);
    const top = hues.indexOf(Math.max(...hues));
    const accent = hues[top] > n * 6 ? `hsl(${top * 30 + 15} 92% 64%)` : '#ffd23f';
    return { score, accent, colourful, edge, darkShare };
  }, { src: b64, type });
}

// The plain title logo (games without a menu theme), on the card and as logo-en/tr.png: the modern
// style's Fredoka with a gradient fill in the frame's accent over a dark stroke, or Press Start 2P
// (with the İ face in front) in the accent for retro games.
const plainLogoCss = (accent) => `
  .logo span { display: block; }
  .logo .front { position: absolute; inset: 0; }
  .modern-logo { font-family: MT, MB; font-weight: 700; line-height: .98; letter-spacing: .5px; }
  .modern-logo .back { color: #1a1310; -webkit-text-stroke: 8px #1a1310;
    text-shadow: 0 3px 0 #1a1310, 0 5px 12px rgba(0,0,0,.7); }
  .modern-logo .front { background: linear-gradient(#fff 0%, color-mix(in srgb, ${accent} 55%, #fff) 30%, ${accent} 75%);
    -webkit-background-clip: text; background-clip: text; color: transparent; }
  .retro-logo { font-family: PTR, P2P; line-height: 1.3; letter-spacing: 1px; }
  .retro-logo .back { color: #000; -webkit-text-stroke: 6px #000; text-shadow: 3px 3px 0 #000, 0 4px 10px rgba(0,0,0,.6); }
  .retro-logo .front { color: ${accent}; }`;

/** The card in `lang`: the frame (base64 PNG), the logo in `accent`, or the themed logo image. */
function cardHtml(m, b64, accent, logo, lang = 'en') {
  const land = landOf(m);
  const modern = isModern(m);
  const shot = `data:image/png;base64,${b64}`;
  const text = esc(title(m, lang));
  // Logo width limit: 45% of the card, or the free band left of a portrait frame.
  const maxW = land ? 270 : 192;
  return `<!doctype html><html><head><style>${FONTS}
  * { box-sizing: border-box; margin: 0; }
  body { width: 640px; height: 360px; overflow: hidden; background: #141212; position: relative; }
  .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .blur { filter: blur(10px) brightness(.55) saturate(1.3); transform: scale(1.12); }
  .vig { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 50%, transparent 40%, rgba(0,0,0,.45)); }
  .glow { position: absolute; inset: 0; mix-blend-mode: screen; opacity: .32;
    background: radial-gradient(circle at 12% 88%, ${accent}, transparent 42%), radial-gradient(circle at 90% 18%, ${accent}, transparent 40%); }
  .frame { position: absolute; left: 50%; top: 50%; height: 94%; aspect-ratio: 9 / 16; transform: translate(-50%, -50%);
    overflow: hidden; background: #000; box-shadow: 0 10px 28px rgba(0,0,0,.65), 0 2px 6px rgba(0,0,0,.5); }
  .frame img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .frame.modern { border-radius: 14px; }
  .frame.retro { border: 2px solid #f3efe9; outline: 2px solid #000; }
  .scrim { position: absolute; left: 0; bottom: 0; width: 64%; height: 50%;
    background: radial-gradient(farthest-side at 0 100%, rgba(0,0,0,.62), rgba(0,0,0,.32) 55%, transparent); }
  .logo { position: absolute; left: 18px; bottom: 14px; display: inline-block; max-width: ${maxW}px; text-wrap: balance; }
  ${plainLogoCss(accent)}
  .logo-img { position: absolute; left: 12px; bottom: 8px; max-width: ${maxW + 12}px; max-height: ${land ? 150 : 138}px;
    filter: drop-shadow(0 3px 6px rgba(0,0,0,.6)); }
  </style></head><body>
  ${land ? `<img class="bg" src="${shot}">` : `<img class="bg blur" src="${shot}"><div class="vig"></div><div class="glow"></div>
  <div class="frame ${modern ? 'modern' : 'retro'}"><img src="${shot}"></div>`}
  <div class="scrim"></div>
  ${logo ? `<img class="logo-img" src="data:image/png;base64,${logo}">` : `<div class="logo ${modern ? 'modern-logo' : 'retro-logo'}" style="font-size:${modern ? 30 : 20}px"><span class="back">${text}</span><span class="front">${text}</span></div>`}
  <script>
  // Shrink the logo until it fits its width on at most two lines (a themed logo image is fitted by CSS).
  window.fitLogo = () => {
    const img = document.querySelector('.logo-img');
    if (img) return { size: Math.round(img.getBoundingClientRect().height), lines: 1, w: Math.round(img.getBoundingClientRect().width), fits: true };
    const el = document.querySelector('.logo');
    let size = parseFloat(el.style.fontSize);
    const lh = parseFloat(getComputedStyle(el).lineHeight) / size;
    const fits = () => el.scrollWidth <= ${maxW} + 1 && el.offsetHeight <= 2 * size * lh + 2;
    while (!fits() && size > 12) el.style.fontSize = (size -= 0.5) + 'px';
    return { size, lines: Math.round(el.offsetHeight / (size * lh)), w: el.offsetWidth, fits: fits() };
  };
  </script></body></html>`;
}

// ---- Portrait card (adaptive games only: manifest cardPortrait / cardPortrait2x), the tile ayvago.com
// shows on phones: a frame from the phone run (?orient=portrait) filling a 9:16 card, with the small
// logo at the bottom, centred over a soft scrim (the platform's badges sit top-left, and a portrait
// tile has its width at the bottom for the logo). Laid out at 360×640 CSS px and rendered at device
// scale 1 and 2 (360×640 and 720×1280).
const PORTRAIT = [360, 640];

/** The portrait card in `lang`: the phone frame (base64 PNG), the logo in `accent` or the themed logo image. */
function cardPortraitHtml(m, b64, accent, logo, lang = 'en') {
  const modern = isModern(m);
  const text = esc(title(m, lang));
  const maxW = 280;
  return `<!doctype html><html><head><style>${FONTS}
  * { box-sizing: border-box; margin: 0; }
  body { width: ${PORTRAIT[0]}px; height: ${PORTRAIT[1]}px; overflow: hidden; background: #141212; position: relative; }
  .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .scrim { position: absolute; left: 0; right: 0; bottom: 0; height: 36%;
    background: linear-gradient(to top, rgba(0,0,0,.72), rgba(0,0,0,.4) 45%, transparent); }
  .logo { position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); display: inline-block; max-width: ${maxW}px;
    text-align: center; text-wrap: balance; }
  ${plainLogoCss(accent)}
  .logo-img { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); max-width: ${maxW - 20}px; max-height: 150px;
    filter: drop-shadow(0 3px 6px rgba(0,0,0,.6)); }
  </style></head><body>
  <img class="bg" src="data:image/png;base64,${b64}">
  <div class="scrim"></div>
  ${logo ? `<img class="logo-img" src="data:image/png;base64,${logo}">` : `<div class="logo ${modern ? 'modern-logo' : 'retro-logo'}" style="font-size:${modern ? 36 : 22}px"><span class="back">${text}</span><span class="front">${text}</span></div>`}
  <script>
  window.fitLogo = () => {
    const img = document.querySelector('.logo-img');
    if (img) return { size: Math.round(img.getBoundingClientRect().height), lines: 1, w: Math.round(img.getBoundingClientRect().width), fits: true };
    const el = document.querySelector('.logo');
    let size = parseFloat(el.style.fontSize);
    const lh = parseFloat(getComputedStyle(el).lineHeight) / size;
    const fits = () => el.scrollWidth <= ${maxW} + 1 && el.offsetHeight <= 2 * size * lh + 2;
    while (!fits() && size > 12) el.style.fontSize = (size -= 0.5) + 'px';
    return { size, lines: Math.round(el.offsetHeight / (size * lh)), w: el.offsetWidth, fits: fits() };
  };
  </script></body></html>`;
}

/** Draws the card at device scale `scale`: the screenshot (base64 PNG) and the logo's fit. */
async function shootCard(browser, html, scale, text, [width, height] = [640, 360]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  await page.setContent(html);
  // the faces for the title's letters: the latin-ext subsets (İ, Ş, Ğ ...) only load on demand,
  // and fonts.ready can settle before the page asks for them
  await page.evaluate((text) => Promise.all(['700 30px MT', '20px P2P', '20px PTR'].map((f) => document.fonts.load(f, text))), text);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  const fit = await page.evaluate(() => window.fitLogo());
  const png = (await page.screenshot({ type: 'png' })).toString('base64');
  await page.close();
  return { png, fit };
}

/**
 * Renders the card at device scale `scale` and encodes it as WebP no larger than `maxBytes`.
 * `size` is the card's CSS size ([640, 360] unless given; the portrait card's is PORTRAIT).
 */
async function renderCard(browser, lab, html, scale, maxBytes, text, size = undefined) {
  const { png, fit } = await shootCard(browser, html, scale, text, size);
  const webp = await lab.evaluate(async ({ src, maxBytes }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${src}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    let url;
    for (const q of [0.92, 0.88, 0.84, 0.8, 0.75, 0.7, 0.65, 0.6, 0.56, 0.52]) {
      url = c.toDataURL('image/webp', q);
      if ((url.length - 23) * 0.75 <= maxBytes) break;
    }
    return url;
  }, { src: png, maxBytes });
  if (!webp.startsWith('data:image/webp')) throw new Error('this Chromium cannot encode WebP');
  return { buf: Buffer.from(webp.split(',')[1], 'base64'), fit };
}

// ---- Game logos: logo-en.png / logo-tr.png (manifest assets.logo), the game's title art on a
// transparent background, which ayvago.com draws over a screenshot on the game page. A themed
// game's logo is its menu logo (window.__ayvago.menuLogo, rendered by the game in that language);
// any other game's is the card's plain title logo in that language. Trimmed to the art with a
// small margin, fitted into LOGO_MAX (drawn at twice the size or more, then scaled down) and
// written as a PNG compressed here (zlib level 9, the best filter per row).
const LOGO_MAX = [640, 320];
const LOGO_MARGIN = 6;
const title = (m, lang) => (lang === 'tr' ? m.title.tr.toLocaleUpperCase('tr-TR') : m.title.en.toLocaleUpperCase('en-US'));

function logoHtml(m, lang, accent) {
  const modern = isModern(m);
  const text = esc(title(m, lang));
  // the card's logo at about 1.8 times its size, at most two lines of a 300 px column
  const maxW = 300;
  return `<!doctype html><html><head><style>${FONTS}
  * { box-sizing: border-box; margin: 0; }
  html, body { background: transparent; }
  .logo { position: absolute; left: 30px; top: 30px; display: inline-block; max-width: ${maxW}px; text-wrap: balance; }
  ${plainLogoCss(accent)}
  </style></head><body>
  <div class="logo ${modern ? 'modern-logo' : 'retro-logo'}" style="font-size:${modern ? 54 : 36}px"><span class="back">${text}</span><span class="front">${text}</span></div>
  <script>
  window.fitLogo = () => {
    const el = document.querySelector('.logo');
    let size = parseFloat(el.style.fontSize);
    const lh = parseFloat(getComputedStyle(el).lineHeight) / size;
    const fits = () => el.scrollWidth <= ${maxW} + 1 && el.offsetHeight <= 2 * size * lh + 2;
    while (!fits() && size > 12) el.style.fontSize = (size -= 0.5) + 'px';
  };
  </script></body></html>`;
}

/** The plain logo in `lang`, rendered at device scale 2 on a transparent page (PNG, base64). */
async function renderPlainLogo(browser, m, lang, accent) {
  const page = await browser.newPage({ viewport: { width: 380, height: 220 }, deviceScaleFactor: 2 });
  try {
    await page.setContent(logoHtml(m, lang, accent));
    // load the faces for this title's letters first: the latin-ext subsets (Ğ, İ ...) only load on
    // demand, and fonts.ready can settle before the page asks for them
    await page.evaluate((text) => Promise.all(['700 54px MT', '800 54px MB', '36px P2P', '36px PTR'].map((f) => document.fonts.load(f, text))), title(m, lang));
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.fitLogo());
    return (await page.screenshot({ type: 'png', omitBackground: true })).toString('base64');
  } finally {
    await page.close();
  }
}

/** A themed game's menu logo in `lang`, rendered by the game itself (null without a menu theme). */
/** The URL query that pins an adaptive game to an orientation ('' for a fixed game). */
const orientQuery = (m, land) => (m.orientation === 'any' ? `&orient=${land ? 'landscape' : 'portrait'}` : '');
let manifest = null;

/** A Unity game's logo file (games/<slug>/logo.ts): its themed logo, drawn by tools/unity-logo/. */
const unityLogo = (slug) => existsSync(join(root, 'games', slug, 'logo.ts'));

async function themedLogo(browser, slug, land, lang) {
  if (unityLogo(slug)) return unityThemedLogo(browser, slug, lang);
  const page = await browser.newPage({ viewport: land ? { width: 1280, height: 720 } : { width: 720, height: 1280 } });
  try {
    await page.goto(`http://localhost:${PORT}/games/${slug}/?nointro&lang=${lang}${orientQuery(manifest, land)}`);
    await page.waitForFunction(() => window.__ayvago?.game.scene.isActive('Menu'), null, { timeout: dev ? 60000 : 20000 });
    return await page.evaluate(async (lang) => {
      const a = window.__ayvago;
      if (!a.menuLogo) return null;
      // the display face's subset for this title's letters (latin-ext: ç ğ ı İ ö ş ü) loads on demand
      await document.fonts.load(`64px "${a.def.menuTheme.font}"`, a.def.meta.title[lang]);
      return a.menuLogo(lang).split(',')[1];
    }, lang);
  } finally {
    await page.close();
  }
}

/** A Unity game's themed logo in one language, from the tools/unity-logo/ page (the dev server serves it). */
async function unityThemedLogo(browser, slug, lang) {
  if (!dev) throw new Error(`${slug}: a Unity game's logo (games/${slug}/logo.ts) is drawn by a dev page: run with --dev`);
  const page = await browser.newPage();
  try {
    await page.goto(`http://localhost:${PORT}/tools/unity-logo/?slug=${slug}`);
    await page.waitForFunction(() => !!window.__ayvagoLogo, null, { timeout: 60000 });
    return await page.evaluate((lang) => window.__ayvagoLogo.menuLogo(lang).split(',')[1], lang);
  } finally {
    await page.close();
  }
}

/**
 * Whether a game has a themed logo: its definition sets `menuTheme`, or a Unity game has
 * games/<slug>/logo.ts. A Phaser game itself has the last word (no menuLogo, no themed logo).
 */
const hasTheme = (slug) => {
  const dir = join(root, 'games', slug);
  if (unityLogo(slug)) return true;
  return existsSync(dir) && readdirSync(dir).some((f) => f.endsWith('.ts') && /\bmenuTheme\b/.test(readFileSync(join(dir, f), 'utf8')));
};

/** Both menu logos of a themed game, or null when it has no menu theme. */
async function themedLogos(browser, slug, land) {
  const en = await themedLogo(browser, slug, land, 'en');
  return en && { en, tr: await themedLogo(browser, slug, land, 'tr') };
}

/** Trims a logo to its art plus LOGO_MARGIN and scales it into LOGO_MAX; RGBA pixels back. */
async function fitLogoImage(lab, b64) {
  const r = await lab.evaluate(async ({ src, max, margin }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${src}`;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
    for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
      if (d[(y * img.width + x) * 4 + 3] <= 6) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) throw new Error('empty logo');
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const k = Math.min(1, (max[0] - 2 * margin) / w, (max[1] - 2 * margin) / h);
    const W = Math.round(w * k) + 2 * margin, H = Math.round(h * k) + 2 * margin;
    const out = new OffscreenCanvas(W, H), o = out.getContext('2d');
    o.imageSmoothingEnabled = true;
    o.imageSmoothingQuality = 'high';
    o.drawImage(c, x0, y0, w, h, margin, margin, W - 2 * margin, H - 2 * margin);
    const px = o.getImageData(0, 0, W, H).data;
    let bin = '';
    for (let i = 0; i < px.length; i += 0x8000) bin += String.fromCharCode(...px.subarray(i, i + 0x8000));
    return { W, H, rgba: btoa(bin) };
  }, { src: b64, max: LOGO_MAX, margin: LOGO_MARGIN });
  return { w: r.W, h: r.H, rgba: Buffer.from(r.rgba, 'base64') };
}

/**
 * Filtered, deflated scanlines (`bpp` bytes a pixel): every row with no filter, or the
 * smallest-sum filter per row, whichever deflates smaller.
 */
function pngData(w, h, px, bpp) {
  const stride = w * bpp, plain = Buffer.alloc((stride + 1) * h), adaptive = Buffer.alloc((stride + 1) * h);
  const row = Buffer.alloc(stride), zero = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const cur = px.subarray(y * stride, (y + 1) * stride), prev = y ? px.subarray((y - 1) * stride, y * stride) : zero;
    cur.copy(plain, y * (stride + 1) + 1);
    let best = -1, bestSum = Infinity;
    for (let f = 0; f < 5; f++) {
      let sum = 0;
      for (let i = 0; i < stride; i++) {
        const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
        let p;
        if (f === 0) p = cur[i];
        else if (f === 1) p = cur[i] - a;
        else if (f === 2) p = cur[i] - b;
        else if (f === 3) p = cur[i] - ((a + b) >> 1);
        else {
          const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c);
          p = cur[i] - (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
        }
        p &= 0xff;
        row[i] = p;
        sum += p < 128 ? p : 256 - p;
      }
      if (sum < bestSum) { bestSum = sum; best = f; row.copy(adaptive, y * (stride + 1) + 1); }
    }
    adaptive[y * (stride + 1)] = best;
  }
  const z = (raw) => deflateSync(raw, { level: 9, memLevel: 9 });
  const [x, y] = [z(plain), z(adaptive)];
  return x.length < y.length ? x : y;
}

function pngFile(w, h, colourType, chunks) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4), crc = Buffer.alloc(4), td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    len.writeUInt32BE(data.length);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = colourType;   // 8 bits: 6 RGBA, 3 indexed
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), ...chunks.map(([t, d]) => chunk(t, d)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Up to 256 RGBA colours for the pixels (median cut on a 5-bit histogram, refined by a few
 * k-means rounds, colours compared premultiplied so faint shadow pixels weigh little).
 */
function palette(rgba) {
  const hist = new Map();
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] === 0) continue;
    const key = ((rgba[i] >> 3) << 15) | ((rgba[i + 1] >> 3) << 10) | ((rgba[i + 2] >> 3) << 5) | (rgba[i + 3] >> 3);
    let e = hist.get(key);
    if (!e) hist.set(key, (e = [0, 0, 0, 0, 0]));
    e[0] += rgba[i]; e[1] += rgba[i + 1]; e[2] += rgba[i + 2]; e[3] += rgba[i + 3]; e[4]++;
  }
  // one entry a histogram cell: its mean colour (premultiplied rgb + alpha) and its pixel count
  const cells = [...hist.values()].map(([r, g, b, a, n]) => {
    const al = a / n / 255;
    return [(r / n) * al, (g / n) * al, (b / n) * al, a / n, n];
  });
  const boxes = [cells];
  const spread = (box) => {
    let best = [0, 0];
    for (let c = 0; c < 4; c++) {
      let lo = Infinity, hi = -Infinity;
      for (const e of box) { if (e[c] < lo) lo = e[c]; if (e[c] > hi) hi = e[c]; }
      const n = box.reduce((s, e) => s + e[4], 0);
      const v = (hi - lo) * Math.sqrt(n);
      if (v > best[0]) best = [v, c];
    }
    return best;
  };
  while (boxes.length < 255) {
    let pick = -1, ch = 0, top = 0;
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      const [v, c] = spread(box);
      if (v > top) { top = v; pick = i; ch = c; }
    });
    if (pick < 0) break;
    const box = boxes[pick].sort((x, y) => x[ch] - y[ch]);
    const half = box.reduce((s, e) => s + e[4], 0) / 2;
    let acc = 0, cut = 1;
    for (; cut < box.length - 1; cut++) { acc += box[cut - 1][4]; if (acc >= half) break; }
    boxes.splice(pick, 1, box.slice(0, cut), box.slice(cut));
  }
  let pal = boxes.map((box) => {
    const t = [0, 0, 0, 0, 0];
    for (const e of box) for (let c = 0; c < 4; c++) t[c] += e[c] * e[4];
    const n = box.reduce((s, e) => s + e[4], 0);
    return [t[0] / n, t[1] / n, t[2] / n, t[3] / n];
  });
  const nearest = (e) => {
    let bi = 0, bd = Infinity;
    for (let j = 0; j < pal.length; j++) {
      const p = pal[j], d = (e[0] - p[0]) ** 2 + (e[1] - p[1]) ** 2 + (e[2] - p[2]) ** 2 + (e[3] - p[3]) ** 2;
      if (d < bd) { bd = d; bi = j; }
    }
    return bi;
  };
  for (let round = 0; round < 4; round++) {
    const sums = pal.map(() => [0, 0, 0, 0, 0]);
    for (const e of cells) { const s = sums[nearest(e)]; for (let c = 0; c < 4; c++) s[c] += e[c] * e[4]; s[4] += e[4]; }
    pal = pal.map((p, j) => (sums[j][4] ? sums[j].slice(0, 4).map((v) => v / sums[j][4]) : p));
  }
  return pal;
}

/**
 * The pixels as an 8-bit RGBA PNG, or as an indexed PNG (palette() with a light Floyd–Steinberg
 * dither, index 0 fully transparent) when that saves more than a third: big themed logos with
 * their gradients, glows and emblems come out at about a third of the RGBA size.
 */
function encodePng(w, h, rgba) {
  // fully transparent pixels carry no colour (they compress to runs of zeros)
  for (let i = 0; i < rgba.length; i += 4) if (rgba[i + 3] === 0) rgba[i] = rgba[i + 1] = rgba[i + 2] = 0;
  const full = pngFile(w, h, 6, [['IDAT', pngData(w, h, rgba, 4)]]);
  const pal = palette(rgba);   // premultiplied
  const cache = new Map();
  const nearest = (r, g, b, a) => {
    let bi = 0, bd = Infinity;
    for (let j = 0; j < pal.length; j++) {
      const p = pal[j], d = (r - p[0]) ** 2 + (g - p[1]) ** 2 + (b - p[2]) ** 2 + (a - p[3]) ** 2;
      if (d < bd) { bd = d; bi = j; }
    }
    return bi;
  };
  // error diffusion in premultiplied space, at 3/4 strength so flat areas stay clean
  const idx = Buffer.alloc(w * h), err = new Float32Array((w + 2) * 2 * 4);
  for (let y = 0; y < h; y++) {
    const cur = (y & 1) * (w + 2) * 4, nxt = ((y + 1) & 1) * (w + 2) * 4;
    err.fill(0, nxt, nxt + (w + 2) * 4);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (rgba[i + 3] === 0) continue;   // index 0
      const al = rgba[i + 3] / 255, e = cur + (x + 1) * 4;
      const v = [rgba[i] * al + err[e], rgba[i + 1] * al + err[e + 1], rgba[i + 2] * al + err[e + 2], rgba[i + 3] + err[e + 3]];
      const key = v.map((q) => Math.round(Math.max(0, Math.min(255, q)) / 2)).join();
      let j = cache.get(key);
      if (j === undefined) cache.set(key, (j = nearest(v[0], v[1], v[2], v[3])));
      idx[y * w + x] = j + 1;
      for (let c = 0; c < 4; c++) {
        const d = (v[c] - pal[j][c]) * 0.75;
        err[e + 4 + c] += (d * 7) / 16;
        err[nxt + x * 4 + c] += (d * 3) / 16;
        err[nxt + (x + 1) * 4 + c] += (d * 5) / 16;
        err[nxt + (x + 2) * 4 + c] += d / 16;
      }
    }
  }
  const plte = Buffer.alloc((pal.length + 1) * 3), trns = Buffer.alloc(pal.length + 1);
  pal.forEach((p, j) => {
    const a = Math.max(1, Math.round(p[3])), k = 255 / a;
    for (let c = 0; c < 3; c++) plte[(j + 1) * 3 + c] = Math.max(0, Math.min(255, Math.round(p[c] * k)));
    trns[j + 1] = a;
  });
  const indexed = pngFile(w, h, 3, [['PLTE', plte], ['tRNS', trns], ['IDAT', pngData(w, h, idx, 1)]]);
  return indexed.length < full.length * 0.67 ? indexed : full;
}

/**
 * Writes logo-en.png and logo-tr.png. `themed` holds a themed game's menu logos ({ en, tr }, base64
 * PNG); without them the plain logo is drawn in the card's accent.
 */
async function writeLogos(browser, lab, m, out, themed, accent) {
  const sizes = [];
  for (const lang of ['en', 'tr']) {
    const src = themed?.[lang] ?? (await renderPlainLogo(browser, m, lang, accent));
    const { w, h, rgba } = await fitLogoImage(lab, src);
    const png = encodePng(w, h, rgba);
    writeFileSync(join(out, `logo-${lang}.png`), png);
    sizes.push(`${w}x${h} ${Math.round(png.length / 1024)} KB`);
  }
  return `logo ${themed ? 'themed' : 'plain'} ${sizes.join(' / ')}`;
}

// Opens a game, captures its menu and a scripted few seconds of play. The cover, icon, screenshot
// and thumbnail use the frame after step 15 (`play`); the card candidates are the frames after
// each CAPTURES step (`shots`, `live` = the round was still running).
/** One run of the game in `lang`: its menu, a few seconds of play and the card's candidate frames. */
async function capture(browser, slug, land, tune, lang = 'en') {
  const page = await browser.newPage({ viewport: land ? { width: 1280, height: 720 } : { width: 720, height: 1280 } });
  try {
    await page.goto(`http://localhost:${PORT}/games/${slug}/?nointro&lang=${lang}${orientQuery(manifest, land)}`);
    // a Phaser game's Menu scene, or a Unity game's `menu` state (its test hooks)
    await page.waitForFunction(() => {
      const a = window.__ayvago;
      return a?.engine === 'unity' ? a.ready && a.state()?.screen === 'menu' : !!a?.game?.scene.isActive('Menu');
    }, null, { timeout: dev ? 60000 : 20000 });
    const unity = await page.evaluate(() => window.__ayvago.engine === 'unity');
    const screen = () => page.evaluate(() => window.__ayvago.state()?.screen);
    // a themed menu's logo (in the run's language), and time for its entrance to finish before the menu shot
    const logo = unity ? null : await page.evaluate((lang) => window.__ayvago.menuLogo?.(lang)?.split(',')[1] ?? null, lang);
    await page.waitForTimeout(logo ? 3000 : 900);
    const canvas = page.locator('canvas').first();
    const menu = (await canvas.screenshot()).toString('base64');
    if (unity) {
      await page.evaluate(() => window.__ayvago.command('play'));
      await page.waitForFunction(() => window.__ayvago.state()?.screen === 'play', null, { timeout: 15000 });
    } else {
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => window.__ayvago.game.scene.isActive('Play'), null, { timeout: 15000 });
    }
    if (tune.wait) await page.waitForTimeout(tune.wait);
    if (tune.stage && unity) await page.evaluate((name) => window.__ayvago.command('stage', name), String(tune.stage));
    else if (tune.stage) await page.evaluate(`(${tune.stage})()`);
    const box = await canvas.boundingBox();
    let play, thumb;
    const shots = [];
    for (let i = 0; i < 24; i++) {
      const k = ['ArrowLeft', 'ArrowRight', 'Space', 'ArrowUp'][i % 4];
      if (tune.stage) await page.waitForTimeout(140);
      else {
        await page.keyboard.down(k);
        await page.mouse.click(box.x + box.width * (0.2 + 0.6 * Math.random()), box.y + box.height * (0.35 + 0.5 * Math.random()));
        await page.waitForTimeout(140);
        await page.keyboard.up(k);
      }
      if (!CAPTURES.includes(i)) continue;
      // Hide the pause overlay if a random tap opened it. A frame is live when the round runs
      // both before and after it is taken (not over, no result screen).
      const running = unity
        ? async () => {
          if ((await screen()) === 'pause') {
            await page.evaluate(() => window.__ayvago.command('resume'));
            await page.waitForTimeout(100);
          }
          return (await screen()) === 'play';
        }
        : () => page.evaluate(() => {
          const g = window.__ayvago.game;
          if (g.scene.isActive('Pause')) { g.scene.stop('Pause'); g.scene.resume('Play'); }
          return g.scene.isActive('Play') && !g.scene.isActive('GameOver') && !g.scene.getScene('Play').isOver;
        });
      const before = await running();
      await page.waitForTimeout(i === 15 ? 500 : 250);
      const b64 = (await canvas.screenshot()).toString('base64');
      shots.push({ b64, live: before && (await running()) });
      if (i === 15) {
        play = b64;
        if (!cardOnly && lang === 'en') thumb = await canvas.screenshot({ scale: 'css' });
      }
    }
    return { menu, play, thumb, shots, logo };
  } finally {
    await page.close();   // stop the game so it does not slow the rendering that follows
  }
}

// CARD_FRAMES=<dir> keeps every card candidate there; --from-frames re-composes the cards from
// the kept frames without opening the games (for tuning the layout and the CARD table).
const framesDir = process.env.CARD_FRAMES;
const fromFrames = args.includes('--from-frames');
if (fromFrames && !framesDir) throw new Error('--from-frames needs CARD_FRAMES=<dir>');
const PORT = testPort(5600, 300);
const server = fromFrames ? null : spawn('npx', dev ? ['vite', '--port', String(PORT), '--strictPort'] : ['vite', 'preview', '--port', String(PORT), '--strictPort'],
  { cwd: root, stdio: 'pipe', detached: true, env: { ...process.env, VITE_CACHE_DIR: join(tmpdir(), `ayvago-vite-${PORT}`) } });
if (server) await new Promise((r) => { server.stdout.on('data', (d) => String(d).includes('Local') && r()); setTimeout(r, 10000); });

const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const lab = await browser.newPage();   // frame statistics and WebP encoding
let made = 0;
for (const slug of slugs) {
  const m = slug === FIXTURE_SLUG ? fixtureManifest() : JSON.parse(readFileSync(join(root, 'public', 'games', slug, 'ayvago.json'), 'utf8'));
  const land = landOf(m);
  manifest = m;
  const tune = CARD[slug] ?? {};
  const out = fixtureOut ?? join(root, 'public', 'games', slug, 'ayvago');
  mkdirSync(out, { recursive: true });
  try {
    if (logoOnly) {
      const themed = hasTheme(slug) ? await themedLogos(browser, slug, land) : null;
      const card = join(out, 'card-640x360.webp');
      const accent = themed ? null : tune.accent ?? (await frameStats(lab, readFileSync(card).toString('base64'), 'webp')).accent;
      console.log(`ok    ${slug}  ${await writeLogos(browser, lab, m, out, themed, accent)}`);
      made++;
      continue;
    }
    // an adaptive game also gets a portrait card from a phone run (the phone on its cover too)
    const adaptive = m.orientation === 'any';
    const phoneTune = { ...tune, ...tune.phone };
    // the card languages: --tr-cards redoes only the Turkish ones
    const langs = trCards ? ['tr'] : ['en', 'tr'];
    // per language: the card candidates of the run in that language (and of its phone run) and the logo
    const runs = {};
    if (fromFrames) {
      const kept = (tag) => {
        const live = JSON.parse(readFileSync(join(framesDir, `${slug}${tag}.json`), 'utf8'));
        return live.map((l, n) => ({ live: l, b64: readFileSync(join(framesDir, `${slug}${tag}-${n}.png`)).toString('base64') }));
      };
      for (const lang of langs) {
        const tag = lang === 'en' ? '' : '-tr';
        const keptLogo = join(framesDir, `${slug}-logo${tag}.png`);
        runs[lang] = {
          shots: kept(tag),
          phoneShots: adaptive ? kept(`${tag}-portrait`) : null,
          logo: existsSync(keptLogo) ? readFileSync(keptLogo).toString('base64') : null,
        };
      }
    } else {
      for (const lang of langs) {
        const cap = await capture(browser, slug, land, tune, lang);
        // a Unity game's themed logo is the studio's (games/<slug>/logo.ts), not its menu's; the
        // Turkish menu logo is rendered by the game in Turkish once its theme face has the letters
        const logo = lang === 'en'
          ? cap.logo ?? (unityLogo(slug) ? await themedLogo(browser, slug, land, 'en') : null)
          : hasTheme(slug) ? await themedLogo(browser, slug, land, 'tr') : null;
        // the phone run: the portrait card's candidates (and, in English, the phone on the cover)
        const phone = adaptive ? await capture(browser, slug, false, phoneTune, lang) : null;
        runs[lang] = { shots: cap.shots, phoneShots: phone?.shots ?? null, logo };
        if (framesDir) {
          mkdirSync(framesDir, { recursive: true });
          const tag = lang === 'en' ? '' : '-tr';
          const keep = (t, list) => {
            list.forEach((f, n) => writeFileSync(join(framesDir, `${slug}${t}-${n}.png`), Buffer.from(f.b64, 'base64')));
            writeFileSync(join(framesDir, `${slug}${t}.json`), JSON.stringify(list.map((f) => f.live)));
          };
          keep(tag, cap.shots);
          if (phone) keep(`${tag}-portrait`, phone.shots);
          if (logo) writeFileSync(join(framesDir, `${slug}-logo${tag}.png`), Buffer.from(logo, 'base64'));
        }
        if (lang !== 'en' || cardOnly) continue;
        if (fixtureOut) writeFileSync(join(fixtureOut, `thumb-${slug}.png`), cap.thumb);
        else {
          mkdirSync(join(root, 'public', 'thumbs'), { recursive: true });
          writeFileSync(join(root, 'public', 'thumbs', `${slug}.png`), cap.thumb);
        }
        // Light in-game screenshot for the platform's Arcade theme tiles (manifest assets.screenshot).
        await renderScreenshot(browser, cap.play, land, join(out, 'screenshot.jpg'));
        // an adaptive game's cover: the phone beside the desktop frame
        const art = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
        await art.setContent(coverHtml(m, cap.menu, cap.play, heroImage(slug), logo, phone?.play ?? null));
        await art.evaluate(() => document.fonts.ready);
        await art.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
        await art.screenshot({ path: join(out, 'cover-1920x1080.jpg'), type: 'jpeg', quality: 86 });
        await art.setViewportSize({ width: 512, height: 512 });
        await art.setContent(iconHtml(m, cap.play));
        await art.evaluate(() => document.fonts.ready);
        await art.screenshot({ path: join(out, 'icon-512.png') });
        await art.close();
      }
    }
    // a themed game has its menu logo in both languages (the Turkish card needs the Turkish one)
    const logo = runs.en?.logo ?? null, logoTr = runs.tr.logo;
    if (logo && !logoTr) throw new Error('no Turkish menu logo');

    // Catalog card: frames during live play first, then the liveliest of them, with a small lean
    // towards later frames (past the round-start banners).
    const choose = async (list, pick) => {
      for (const [n, s] of list.entries()) Object.assign(s, await frameStats(lab, s.b64), { n });
      for (const s of list) s.rank = s.score + 3 * s.n;
      const ranked = [...list].sort((a, b) => (b.live - a.live) || (b.rank - a.rank));
      const best = pick !== undefined ? list[pick] : ranked[0];
      return { best, stats: list.map((s) => `${s.n}${s === best ? '*' : ''}:${s.live ? '' : 'x'}${Math.round(s.rank)}`).join(' ') };
    };
    // each language's card from its own run (card-*, card-tr-*), the logo in that language
    const sizes = [], statsOf = [];
    let big, accentEn;
    for (const lang of langs) {
      const { best, stats } = await choose(runs[lang].shots, tune.pick);
      if (lang === 'en') accentEn = tune.accent ?? best.accent;
      statsOf.push(`${lang} [${stats}]`);
      const html = cardHtml(m, best.b64, tune.accent ?? best.accent, lang === 'en' ? logo : logoTr, lang);
      const b = await renderCard(browser, lab, html, 2, 110_000, title(m, lang));
      const small = await renderCard(browser, lab, html, 1, 45_000, title(m, lang));
      if (!b.fit.fits || !small.fit.fits) throw new Error(`the ${lang} logo does not fit (${b.fit.size}px x${b.fit.lines})`);
      const name = lang === 'en' ? 'card' : 'card-tr';
      writeFileSync(join(out, `${name}-1280x720.webp`), b.buf);
      writeFileSync(join(out, `${name}-640x360.webp`), small.buf);
      sizes.push(`${lang} ${Math.round(small.buf.length / 1024)}+${Math.round(b.buf.length / 1024)} KB`);
      big ??= b;
    }
    // the portrait card of an adaptive game (card-portrait-*, card-portrait-tr-*): the liveliest
    // frame of the phone run in that language (or `phone.pick`), the same logo treatment
    let portrait = '';
    if (adaptive) {
      const psizes = [], pstats = [];
      for (const lang of langs) {
        const p = await choose(runs[lang].phoneShots, phoneTune.pick);
        pstats.push(`${lang} [${p.stats}]`);
        const html = cardPortraitHtml(m, p.best.b64, phoneTune.accent ?? p.best.accent, lang === 'en' ? logo : logoTr, lang);
        const b = await renderCard(browser, lab, html, 2, 140_000, title(m, lang), PORTRAIT);
        const small = await renderCard(browser, lab, html, 1, 60_000, title(m, lang), PORTRAIT);
        if (!b.fit.fits || !small.fit.fits) throw new Error(`the ${lang} portrait logo does not fit (${b.fit.size}px x${b.fit.lines})`);
        const name = lang === 'en' ? 'card-portrait' : 'card-portrait-tr';
        writeFileSync(join(out, `${name}-720x1280.webp`), b.buf);
        writeFileSync(join(out, `${name}-360x640.webp`), small.buf);
        psizes.push(`${lang} ${Math.round(small.buf.length / 1024)}+${Math.round(b.buf.length / 1024)} KB`);
      }
      portrait = `, portrait ${pstats.join(' ')} ${psizes.join(', ')}`;
    }
    // the logo files with the full set (the card's colour, the menu logo in both languages)
    const logos = cardOnly || trCards || fromFrames ? '' : `, ${await writeLogos(browser, lab, m, out, logo && { en: logo, tr: logoTr }, accentEn)}`;
    const themedLogoUsed = trCards ? logoTr : logo;
    console.log(`ok    ${slug}  card ${statsOf.join(' ')} ${sizes.join(', ')}${portrait}, logo ${themedLogoUsed ? `themed ${big.fit.w}x${big.fit.size}px` : `${big.fit.size}px x${big.fit.lines}`}${logos}`);
    made++;
  } catch (e) {
    console.log(`FAIL  ${slug}: ${String(e.message).split('\n')[0]}`);
  }
}
await browser.close();
if (server) try { process.kill(-server.pid); } catch { server.kill(); }
console.log(`\nstore assets: ${made}/${slugs.length}${fixtureOut ? ` (the Unity fixture's art: ${fixtureOut})` : ''}`);
process.exit(made === slugs.length ? 0 : 1);
