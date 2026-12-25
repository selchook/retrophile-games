// The little side views of the five cars on the garage's tabs, and the faces of the two drivers, taken from the game's own views in
// a running dev server.
//   node tools/istanbul-drive/shoot-cars.mjs [http://localhost:5199]   (needs Pillow for the webp: PY=<python>)
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), base = process.argv[2] ?? 'http://localhost:5199', OUT = 'public/assets/ayvago/istanbul-drive', dir = mkdtempSync(join(tmpdir(), 'shots-'));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => console.log('PAGE', e.message)); await p.goto(base + '/games/istanbul-drive/?nointro&lang=en'); await p.waitForFunction(() => window.__ayvago?.game?.scene?.isActive('Menu'), null, { timeout: 90000 });
await p.evaluate(() => { const g = window.__ayvago.game; g.scene.stop('Menu'); g.scene.start('Play'); }); await p.waitForFunction(() => window.__play?.ride, null, { timeout: 90000 });
const shots = await p.evaluate(async () => {
  const [{ HERO_IDS, HeroView, hasHero, loadHero }, { Walker }, { build }, { THREE, hasModel }, { CarView, carKey, loadCar }, { CARS, CAR_IDS }, { PAINTS }] = await Promise.all([import('/games/istanbul-drive/hero.ts'), import('/games/istanbul-drive/gait.ts'), import('/games/istanbul-drive/gait.ts'), import('/src/core/three/index.ts'), import('/games/istanbul-drive/carview.ts'), import('/games/istanbul-drive/cars.ts'), import('/games/istanbul-drive/meta.ts')]);
  const s = window.__play, w = s.world, r = w.renderer, out = {}; for (const id of CAR_IDS) loadCar(s.load, id); s.load.start(); while (!CAR_IDS.every((id) => hasModel(carKey(id)))) await new Promise((q) => setTimeout(q, 200)); window.__ayvago.game.loop.sleep();
  const W = 960, H = 400, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, colorSpace: THREE.SRGBColorSpace }), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(9, W / H, 1, 100), px = new Uint8Array(W * H * 4); sc.environment = w.scene.environment;
  const sun = new THREE.DirectionalLight(0xfff2dd, 2.6); sun.position.set(-3, 6, 5); sc.add(sun, new THREE.HemisphereLight(0xcfe0f2, 0x6a6258, 1.6));
  for (const id of CAR_IDS) {
    const c = CARS[id], v = new CarView(id, PAINTS[id][0], null, null); v.root.rotation.y = Math.PI / 2; const wheels = v.wheels, off = c.base * (0.5 - c.front); v.body.position.z = off; wheels.forEach((g, i) => g.position.set((i % 2 ? -1 : 1) * c.track / 2, c.r - c.cg, (i < 2 ? c.base * (1 - c.front) : -c.base * c.front))); sc.add(v.root);
    cam.position.set(0, 1.6 - c.cg, 34); cam.lookAt(0, c.high * 0.5 - c.cg, 0); const shot = (bg) => { sc.background = new THREE.Color(bg); r.setRenderTarget(rt); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, W, H, px); r.setRenderTarget(null); return px.slice(); };
    const a = shot(0x000000), d = shot(0xffffff), k = document.createElement('canvas'); k.width = W; k.height = H; const g = k.getContext('2d'), im = g.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, o = ((H - 1 - y) * W + x) * 4, al = Math.max(0, Math.min(1, 1 - (d[i] - a[i] + d[i + 1] - a[i + 1] + d[i + 2] - a[i + 2]) / 765)); for (let q = 0; q < 3; q++) im.data[o + q] = al > 0.01 ? Math.min(255, a[i + q] / al) : 0; im.data[o + 3] = al * 255; }
    g.putImageData(im, 0, 0); out[id] = k.toDataURL('image/png'); sc.remove(v.root);
  }
  for (const id of HERO_IDS) loadHero(s.load, id); s.load.start(); while (!HERO_IDS.every((id) => hasHero(window.__ayvago.game, id))) await new Promise((q) => setTimeout(q, 200)); const w2 = 480, h2 = 500, face = new THREE.PerspectiveCamera(14, w2 / h2, 0.5, 20), rt2 = new THREE.WebGLRenderTarget(w2, h2, { samples: 4, colorSpace: THREE.SRGBColorSpace }), px2 = new Uint8Array(w2 * h2 * 4);
  for (const id of HERO_IDS) {
    const v = new HeroView(id, window.__ayvago.game), w = new Walker(build(id), 0.37); for (let i = 0; i < 60; i++) w.update(0.05, 0, 0, 0, 0, 'none', 0.28, 1, () => 0); v.root.rotation.y = -0.42; v.show(w, 1, true, 0); sc.add(v.root); const top = w.joint('head')[1]; face.position.set(0, top + 0.10, 3.1); face.lookAt(0, top + 0.015, 0); const shot = (bg) => { sc.background = new THREE.Color(bg); r.setRenderTarget(rt2); r.render(sc, face); r.readRenderTargetPixels(rt2, 0, 0, w2, h2, px2); r.setRenderTarget(null); return px2.slice(); };
    const a = shot(0x000000), d = shot(0xffffff), k = document.createElement('canvas'); k.width = w2; k.height = h2; const g = k.getContext('2d'), im = g.createImageData(w2, h2); for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const i = (y * w2 + x) * 4, o = ((h2 - 1 - y) * w2 + x) * 4, al = Math.max(0, Math.min(1, 1 - (d[i] - a[i] + d[i + 1] - a[i + 1] + d[i + 2] - a[i + 2]) / 765)); for (let q = 0; q < 3; q++) im.data[o + q] = al > 0.01 ? Math.min(255, a[i + q] / al) : 0; im.data[o + 3] = al * 255; } g.putImageData(im, 0, 0); out['face-' + id] = k.toDataURL('image/png'); sc.remove(v.root);
  }
  return out;
});
await b.close(); for (const [id, u] of Object.entries(shots)) writeFileSync(join(dir, id + '.png'), Buffer.from(u.split(',')[1], 'base64'));
execFileSync(process.env.PY ?? 'python3', ['-I', '-c', `
import sys, glob, os
from PIL import Image
for f in sorted(glob.glob(sys.argv[1] + '/*.png')):
    n = os.path.basename(f)[:-4]; face = n.startswith('face-'); im = Image.open(f).convert('RGBA'); im = im.crop(im.getbbox()); im = im.resize((round(im.width * 144 / im.height), 144) if face else (240, round(im.height * 240 / im.width)), Image.LANCZOS); o = sys.argv[2] + '/' + (n if face else 'shot-' + n) + '.webp'; im.save(o, quality=82, method=6); print(o, im.size, os.path.getsize(o))
`, dir, OUT], { stdio: 'inherit' });
