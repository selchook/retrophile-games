// The boot screen's stills (src/core/boot-screen.ts): one frame of each game's live menu backdrop
// with no menu on it, shown while the game loads and crossfaded into the live scene once it has.
//
//   node scripts/menu-backdrops.mjs [--dev] [--at 1.2] [slug ...]
//
// Opens each game with ?nointro&menubackdrop (the Menu scene builds only its backdrop: menuDecor,
// the theme's vignette and frame) in every orientation it plays in, waits `--at` seconds after the
// menu opened, and writes public/games/<slug>/menu-backdrop-<landscape|portrait>.webp (960×540 or
// 540×960, at most 110 KB). A game with several scenes (game.json `menuScenes`, src/core/menu-scene.ts)
// gets one per scene: the first under the plain name, the others as menu-backdrop-<…>-<scene>.webp.
// Without slugs: every Phaser game. `npm run validate:platform` checks
// they exist at their size.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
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
const at = Number(opt('--at', '1.2'));
const skip = new Set(['--at'].flatMap((n) => { const i = args.indexOf(n); return i >= 0 ? [args[i + 1]] : []; }));
let slugs = args.filter((a) => !a.startsWith('--') && !skip.has(a));
if (!slugs.length) slugs = readdirSync(join(root, 'games')).filter((s) => !isUnity(root, s));
slugs = slugs.filter((s) => servable(root, s, dev) && !isUnity(root, s));
if (!slugs.length) { console.error('nothing to capture — run npm run build first (or pass --dev)'); process.exit(1); }

const BUDGET = 110 * 1024;
const SIZE = { landscape: [1280, 720], portrait: [720, 1280] };
const OUT = { landscape: [960, 540], portrait: [540, 960] };

const PORT = testPort(4900, 400);
const server = spawn('npx', dev ? ['vite', '--port', String(PORT), '--strictPort'] : ['vite', 'preview', '--port', String(PORT), '--strictPort'],
  { cwd: root, stdio: 'pipe', detached: true, env: { ...process.env, VITE_CACHE_DIR: join(tmpdir(), `ayvago-vite-${PORT}`) } });
await new Promise((r) => { server.stdout.on('data', (d) => String(d).includes('Local') && r()); setTimeout(r, 10000); });
const BASE = `http://localhost:${PORT}`;
const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });

let failed = 0;
for (const slug of slugs) {
  const meta = JSON.parse(readFileSync(join(root, 'games', slug, 'game.json'), 'utf8'));
  const o = meta.orientation ?? 'adaptive';
  const orients = o === 'adaptive' ? ['landscape', 'portrait'] : [o];
  const scenes = meta.menuScenes?.length ? meta.menuScenes : [''];
  for (const [orient, scene] of orients.flatMap((q) => scenes.map((s) => [q, s]))) {
    const name = `menu-backdrop-${orient}${scene && scene !== scenes[0] ? `-${scene}` : ''}`;
    const [w, h] = SIZE[orient];
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message).split('\n')[0]));
    try {
      await page.goto(`${BASE}/games/${slug}/?nointro&menubackdrop=${scene}&orient=${orient}&lang=en`);
      await page.waitForFunction(() => window.__ayvago?.game.scene.isActive('Menu'), null, { timeout: dev ? 90000 : 45000 });
      await page.waitForTimeout(at * 1000);
      const png = await page.locator('canvas').first().screenshot();
      const [ow, oh] = OUT[orient];
      const webp = await page.evaluate(async ({ src, ow, oh, budget }) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = ow; c.height = oh;
        const g = c.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, ow, oh);
        for (let q = 0.74; q > 0.3; q -= 0.06) {
          const url = c.toDataURL('image/webp', q);
          if ((url.length - 23) * 0.75 <= budget) return url;
        }
        return c.toDataURL('image/webp', 0.3);
      }, { src: 'data:image/png;base64,' + png.toString('base64'), ow, oh, budget: BUDGET });
      const buf = Buffer.from(webp.split(',')[1], 'base64');
      mkdirSync(join(root, 'public', 'games', slug), { recursive: true });
      writeFileSync(join(root, 'public', 'games', slug, `${name}.webp`), buf);
      if (errors.length) { failed++; console.log(`FAIL  ${slug} ${name.slice(14)}  ${errors[0]}`); }
      else console.log(`ok    ${slug} ${name.slice(14)}  ${Math.round(buf.length / 1024)} KB`);
    } catch (e) {
      failed++;
      console.log(`FAIL  ${slug} ${name.slice(14)}  ${String(e.message).split('\n')[0]}`);
    }
    await ctx.close();
  }
}
await browser.close();
try { process.kill(-server.pid); } catch { /* gone */ }
console.log(failed ? `\n${failed} failed` : '\nall written');
process.exit(failed ? 1 : 0);
