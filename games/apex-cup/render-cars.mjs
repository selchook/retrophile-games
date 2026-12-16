// Apex Cup: how the garage's vehicle pictures were made. Kept as a record and for a re-render; not
// part of the build. Renders each vehicle of Kenney Car Kit 3.1 (public/assets/kenney/car-kit-3,
// CC0) in headless Chromium with three.js from node_modules, three-quarter view from the front left,
// soft light, transparent background, and writes public/assets/kenney/car-kit-3/icons/<model>.png
// (320×200). The garage's VEHICLE screen shows them (vehicles.ts), so it draws no 3D of its own.
//
//   node games/apex-cup/render-cars.mjs
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const { chromium } = playwright;
const root = join(import.meta.dirname, '../..');
const kit = join(root, 'public/assets/kenney/car-kit-3');
const out = join(kit, 'icons');
mkdirSync(out, { recursive: true });
const MODELS = ['race', 'sedan-sports', 'race-future', 'tractor', 'firetruck'];
const W = 320, H = 200;

const html = `<!doctype html><html><body style="margin:0;background:transparent">
<script type="importmap">{ "imports": { "three": "/three/build/three.module.js", "three/addons/": "/three/examples/jsm/" } }</script>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(${W * 2}, ${H * 2});
renderer.setClearColor(0x000000, 0);
document.body.appendChild(renderer.domElement);
window.render = async (name) => {
  const gltf = await new GLTFLoader().loadAsync('/kit/models/gltf_format/' + name + '.glb');
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x5a5a66, 2.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-3, 6, 4);
  scene.add(sun);
  const car = gltf.scene;
  car.traverse((o) => {
    if (!o.isMesh) return;
    const old = o.material;
    o.material = new THREE.MeshLambertMaterial({ map: old.map });
  });
  const box = new THREE.Box3().setFromObject(car);
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  car.position.sub(c);
  scene.add(car);
  const cam = new THREE.PerspectiveCamera(24, ${W / H}, 0.1, 100);
  const dir = new THREE.Vector3(1.25, 0.95, 1.55).normalize();
  const r = s.length() * 0.5;
  cam.position.copy(dir.multiplyScalar(r / Math.sin((24 * Math.PI) / 360) * 0.82));
  cam.lookAt(0, -s.y * 0.04, 0);
  renderer.render(scene, cam);
  return renderer.domElement.toDataURL('image/png');
};
window.ready = true;
</script></body></html>`;

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W * 2, height: H * 2 } });
await page.route('http://cars.local/**', (route) => {
  const p = new URL(route.request().url()).pathname;
  if (p === '/') return route.fulfill({ body: html, contentType: 'text/html' });
  const file = p.startsWith('/three/') ? join(root, 'node_modules', p) : join(kit, p.replace(/^\/kit\//, ''));
  const type = p.endsWith('.js') ? 'text/javascript' : p.endsWith('.png') ? 'image/png' : 'application/octet-stream';
  return route.fulfill({ body: readFileSync(file), contentType: type });
});
await page.goto('http://cars.local/');
await page.waitForFunction(() => window.ready);
for (const name of MODELS) {
  const url = await page.evaluate((n) => window.render(n), name);
  const png = Buffer.from(url.split(',')[1], 'base64');
  // half size with a smooth downscale in the page (2× supersampling)
  const small = await page.evaluate(async ({ url, w, h }) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/png');
  }, { url, w: W, h: H });
  writeFileSync(join(out, name + '.png'), Buffer.from(small.split(',')[1], 'base64'));
  console.log(name, png.length);
}
await browser.close();
