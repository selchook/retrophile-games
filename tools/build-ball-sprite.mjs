// Renders a ball model (GLB) into a sprite sheet of its spin, for 2D games that show a real ball.
//
//   node tools/build-ball-sprite.mjs <model.glb> <out.png|out.webp> [--frames 32] [--size 160] [--cols 8]
//
// A .webp output is lossy WebP (quality 0.88) with alpha, a fraction of the PNG's size. --gold
// recolours the sheet for a gold ball: the coloured leather turned from orange to gold and a
// little brighter, the dark seams left as they are.
//
// Frame k is the ball turned by k/frames of a full turn about the screen's horizontal axis, its
// top coming towards the viewer (three.js rotation.x > 0, the camera looking down -z): played
// forwards, the face the camera sees moves down. A game turns the sprite in the plane so that
// axis lies along its spin axis as the camera sees it. The light is flat and even (ambient plus a
// soft light from the camera), so the sheet is the ball's own colours and relief; a game lays its
// fixed highlight and shadow over the sprite, which stay put however the sprite turns.
//
// The model is centred on its bounding box and scaled to fill the frame. Headless Chromium
// (the pre-installed Playwright) renders it with three.js from node_modules; nothing is fetched.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const VALUED = ['--frames', '--size', '--cols'];
const [model, out] = args.filter((a, i) => !a.startsWith('--') && !VALUED.includes(args[i - 1]));
if (!model || !out) {
  console.error('usage: node tools/build-ball-sprite.mjs <model.glb> <out.png|out.webp> [--frames 32] [--size 160] [--cols 8] [--gold]');
  process.exit(1);
}
const frames = Number(opt('--frames', 32));
const size = Number(opt('--size', 160));
const cols = Number(opt('--cols', 8));
const gold = args.includes('--gold');
const rows = Math.ceil(frames / cols);
const threeDir = resolve('node_modules/three');

const page = `<!doctype html><html><head><meta charset="utf-8">
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
</head><body style="margin:0;background:transparent">
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const SIZE = ${size}, FRAMES = ${frames}, COLS = ${cols}, ROWS = ${rows};
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(SIZE, SIZE);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.add(new THREE.AmbientLight(0xffffff, 2.2));
const key = new THREE.DirectionalLight(0xffffff, 0.9);
key.position.set(0, 0, 5);
scene.add(key);
const cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.01, 10);
cam.position.set(0, 0, 3);
cam.lookAt(0, 0, 0);
const gltf = await new GLTFLoader().loadAsync('/model.glb');
const ball = gltf.scene;
const box = new THREE.Box3().setFromObject(ball);
const centre = box.getCenter(new THREE.Vector3());
const radius = Math.max(...box.getSize(new THREE.Vector3()).toArray()) / 2;
ball.position.sub(centre);
const spin = new THREE.Group();
spin.add(ball);
// a hair of margin so the antialiased edge is not cut
spin.scale.setScalar(0.5 / radius * 0.985);
ball.traverse((o) => {
  if (!o.isMesh) return;
  const m = o.material;
  // the model's volume extension asks for transmission; a sprite wants an opaque ball
  m.transmission = 0; m.thickness = 0; m.metalness = 0;
  m.needsUpdate = true;
});
scene.add(spin);
const sheet = document.createElement('canvas');
sheet.width = SIZE * COLS; sheet.height = SIZE * ROWS;
const ctx = sheet.getContext('2d');
for (let k = 0; k < FRAMES; k++) {
  spin.rotation.set((k / FRAMES) * Math.PI * 2, 0, 0);
  renderer.render(scene, cam);
  ctx.drawImage(renderer.domElement, (k % COLS) * SIZE, Math.floor(k / COLS) * SIZE);
}
if (${gold}) {
  const img = ctx.getImageData(0, 0, sheet.width, sheet.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, c = max - min;
    if (c < 0.12) continue;
    let h = max === r ? ((g - b) / c) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
    h = h * 60 + 24;
    const L = Math.min(0.92, l * 1.18), S = Math.min(1, (c / (1 - Math.abs(2 * l - 1))) * 1.05);
    const C = (1 - Math.abs(2 * L - 1)) * S, X = C * (1 - Math.abs(((h / 60) % 2) - 1)), m = L - C / 2;
    const [R, G, B] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : [C, 0, X];
    d[i] = (R + m) * 255; d[i + 1] = (G + m) * 255; d[i + 2] = (B + m) * 255;
  }
  ctx.putImageData(img, 0, 0);
}
window.__sheet = sheet.toDataURL(${JSON.stringify(out.endsWith('.webp') ? 'image/webp' : 'image/png')}, 0.88);
</script></body></html>`;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const p = await browser.newPage();
p.on('pageerror', (e) => console.error('page error:', e.message));
await p.route('http://ball.local/**', (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === '/') return route.fulfill({ body: page, contentType: 'text/html' });
  if (path === '/model.glb') return route.fulfill({ body: readFileSync(model), contentType: 'model/gltf-binary' });
  if (path.startsWith('/three/')) {
    const file = join(threeDir, path.slice('/three/'.length));
    if (!file.startsWith(threeDir)) return route.abort();
    return route.fulfill({ body: readFileSync(file), contentType: 'text/javascript' });
  }
  return route.abort();
});
await p.goto('http://ball.local/');
await p.waitForFunction(() => window.__sheet, null, { timeout: 180000 });
const url = await p.evaluate(() => window.__sheet);
await browser.close();
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
console.log(`wrote ${out}: ${frames} frames of ${size} px, ${cols} × ${rows}`);
