// Brick Builders: how the crew's portraits were made. Kept as a record and for a re-render; not part
// of the build. Renders the head and shoulders of each of Kenney's eighteen Blocky Characters
// (public/assets/kenney/blocky-characters, CC0) in headless Chromium with three.js from node_modules:
// a three-quarter view from the front left, soft light, a transparent background, and writes
// public/assets/kenney/blocky-characters/portraits/character-<letter>.png (192×192). The CREW tab of
// the shop, the pre-race card and the race chip in the HUD show them, so no screen draws 3D of its own.
//
//   node games/brick-builders/render-portraits.mjs
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const { chromium } = playwright;
const root = join(import.meta.dirname, '../..');
const kit = join(root, 'public/assets/kenney/blocky-characters');
const out = join(kit, 'portraits');
mkdirSync(out, { recursive: true });
const LETTERS = 'abcdefghijklmnopqr'.split('');
const S = 192;

const html = `<!doctype html><html><body style="margin:0;background:transparent">
<script type="importmap">{ "imports": { "three": "/three/build/three.module.js", "three/addons/": "/three/examples/jsm/" } }</script>
<script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(${S * 2}, ${S * 2});
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
window.render = async (letter) => {
  const gltf = await new GLTFLoader().loadAsync('/kit/models/gltf_format/character-' + letter + '.glb');
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x6a6470, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-3, 5, 5);
  scene.add(sun);
  const body = gltf.scene;
  body.traverse((o) => { if (o.isMesh) o.material = new THREE.MeshLambertMaterial({ map: o.material.map }); });
  // the idle pose's first frame (a calm stance, arms down)
  const mixer = new THREE.AnimationMixer(body);
  const idle = gltf.animations.find((a) => a.name === 'idle');
  if (idle) { mixer.clipAction(idle).play(); mixer.update(0.2); }
  body.updateMatrixWorld(true);
  scene.add(body);
  const head = body.getObjectByName('head');
  const hp = new THREE.Vector3(); head.getWorldPosition(hp);
  // the head and the top of the torso: look a little below the neck
  const look = new THREE.Vector3(0, hp.y + 0.3, 0);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  const dir = new THREE.Vector3(-0.55, 0.32, 1).normalize();
  cam.position.copy(look).addScaledVector(dir, 6.2);
  cam.lookAt(look);
  renderer.render(scene, cam);
  return renderer.domElement.toDataURL('image/png');
};
window.ready = true;
</script></body></html>`;

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: S * 2, height: S * 2 } });
await page.route('http://crew.local/**', (route) => {
  const p = new URL(route.request().url()).pathname;
  if (p === '/') return route.fulfill({ body: html, contentType: 'text/html' });
  const file = p.startsWith('/three/') ? join(root, 'node_modules', p) : join(kit, p.replace(/^\/kit\//, ''));
  const type = p.endsWith('.js') ? 'text/javascript' : p.endsWith('.png') ? 'image/png' : 'application/octet-stream';
  return route.fulfill({ body: readFileSync(file), contentType: type });
});
await page.goto('http://crew.local/');
await page.waitForFunction(() => window.ready);
for (const l of LETTERS) {
  const url = await page.evaluate((n) => window.render(n), l);
  // half size with a smooth downscale in the page (2× supersampling)
  const small = await page.evaluate(async ({ url, s }) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = s; c.height = s;
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, s, s);
    return c.toDataURL('image/png');
  }, { url, s: S });
  writeFileSync(join(out, `character-${l}.png`), Buffer.from(small.split(',')[1], 'base64'));
  console.log(l);
}
await browser.close();
