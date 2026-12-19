// Frames of the games' own intros (src/core/game-intro.ts) on one contact sheet per run, to look at
// an intro without watching it: each game is opened with ?introhold (the intro's clock stands
// still), and the frames at the given times are painted through window.__ayvagoIntro.seek(t).
//
//   node scripts/intro-frames.mjs [--dev] [--lang tr|en|both] [--times 0.4,1.2,...] [slug ...]
//
// Writes reports/intro/<slug>/<landscape|portrait>-<lang>.png for every game: a 1280×720 window and
// an upright phone, 390×844 at 2× (the intro fills the page, whatever the game's orientation). Prints FAIL for a game with no own intro,
// a page error or a blank frame. Without slugs: every Phaser game.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { isUnity, servable } from './game-list.mjs';
import { testPort } from './test-port.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const dev = args.includes('--dev');
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const langs = (() => { const l = opt('--lang', 'en'); return l === 'both' ? ['en', 'tr'] : [l]; })();
const times = opt('--times', '0.3,1.0,1.6,2.2,2.8,3.4,4.0,5.0').split(',').map(Number);
const skip = new Set(['--lang', '--times'].flatMap((n) => { const i = args.indexOf(n); return i >= 0 ? [args[i + 1]] : []; }));
let slugs = args.filter((a) => !a.startsWith('--') && !skip.has(a));
if (!slugs.length) slugs = readdirSync(join(root, 'games')).filter((s) => !isUnity(root, s));
slugs = slugs.filter((s) => servable(root, s, dev) && !isUnity(root, s));
if (!slugs.length) { console.error('nothing to capture — run npm run build first (or pass --dev)'); process.exit(1); }

const PORT = testPort(4800, 400);
const server = spawn('npx', dev ? ['vite', '--port', String(PORT), '--strictPort'] : ['vite', 'preview', '--port', String(PORT), '--strictPort'],
  { cwd: root, stdio: 'pipe', detached: true, env: { ...process.env, VITE_CACHE_DIR: join(tmpdir(), `ayvago-vite-${PORT}`) } });
await new Promise((r) => { server.stdout.on('data', (d) => String(d).includes('Local') && r()); setTimeout(r, 10000); });
const BASE = `http://localhost:${PORT}`;
const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });

const RUNS = {
  landscape: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  portrait: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
};

let failed = 0;
for (const slug of slugs) {
  const meta = JSON.parse(readFileSync(join(root, 'games', slug, 'game.json'), 'utf8'));
  // the intro covers the whole page, so every game is seen both ways: a fixed landscape game's intro
  // plays upright on a phone held upright (the platform turns it only when play starts)
  const orients = ['landscape', 'portrait'];
  for (const orient of orients) for (const lang of langs) {
    const ctx = await browser.newContext(RUNS[orient]);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message).split('\n')[0]));
    page.on('console', (m) => m.type() === 'error' && !/Permissions policy/.test(m.text()) && errors.push(m.text().split('\n')[0]));
    let note = '';
    try {
      await page.goto(`${BASE}/games/${slug}/?introhold&lang=${lang}&orient=${orient}`);
      await page.waitForFunction(() => window.__ayvagoIntro, null, { timeout: dev ? 60000 : 20000 });
      // the game's fonts and loading in, so the logo is drawn in its own face
      await page.waitForFunction(() => window.__ayvagoIntro.progress() >= 1, null, { timeout: 60000 }).catch(() => (note = ' (still loading)'));
      const sheet = await page.evaluate(async (times) => {
        const src = document.querySelector('#ayvago-boot canvas');
        window.__ayvagoIntro.seek(times[0]);   // sizes the canvas to the page
        const cols = 4, rows = Math.ceil(times.length / cols);
        const land = src.width >= src.height;
        const tw = land ? 480 : 240, th = Math.round(tw * src.height / src.width);
        const out = document.createElement('canvas');
        out.width = cols * tw; out.height = rows * (th + 26);
        const c = out.getContext('2d');
        c.fillStyle = '#111'; c.fillRect(0, 0, out.width, out.height);
        let blank = 0;
        for (const [i, t] of times.entries()) {
          window.__ayvagoIntro.seek(t);
          const x = (i % cols) * tw, y = Math.floor(i / cols) * (th + 26);
          c.drawImage(src, x, y + 26, tw, th);
          // a frame of one colour is a blank frame
          const px = c.getImageData(x, y + 26, tw, th).data;
          let min = 255, max = 0;
          for (let k = 0; k < px.length; k += 4 * 97) { const v = px[k] + px[k + 1] + px[k + 2]; min = Math.min(min, v); max = Math.max(max, v); }
          if (max - min < 30) blank++;
          c.fillStyle = '#ddd'; c.font = '16px sans-serif'; c.fillText(`${t.toFixed(1)} s`, x + 8, y + 18);
        }
        return { png: out.toDataURL('image/png'), blank };
      }, times);
      const dir = join(root, 'reports', 'intro', slug);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, `${orient}-${lang}.png`), Buffer.from(sheet.png.split(',')[1], 'base64'));
      if (sheet.blank) errors.push(`${sheet.blank} blank frame(s)`);
    } catch (e) {
      errors.push(window_err(e));
    }
    const ok = errors.length === 0;
    if (!ok) failed++;
    console.log(`${ok ? 'ok  ' : 'FAIL'}  ${slug} [${orient} ${lang}]${note}${errors.length ? '  ' + [...new Set(errors)].slice(0, 4).join(' | ') : ''}`);
    await ctx.close();
  }
}
function window_err(e) {
  const m = String(e.message).split('\n')[0];
  return /__ayvagoIntro/.test(m) || /Timeout/.test(m) ? 'no game intro (window.__ayvagoIntro never appeared)' : m;
}
await browser.close();
try { process.kill(-server.pid); } catch { server.kill(); }
console.log(`\n${slugs.length} games, ${failed} failing run(s); sheets in reports/intro/`);
process.exit(failed ? 1 : 0);
