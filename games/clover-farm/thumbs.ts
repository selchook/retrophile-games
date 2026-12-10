// Clover Farm: the UI's pictures. Every good, animal, building, decor piece and upgrade is rendered
// once from 3D (the real models and a few small props) with the shared three.js renderer into
// Phaser canvas textures; the HUD's small icons (a coin, the XP star, the barn, a lock, a hammer …)
// are painted on canvas.
import Phaser from 'phaser';
import { THREE, model } from '@core/three';
import { BEASTS, flat, matte, partGeometry, posedBox } from './kit';
import { buildingGeometry, decorGeometry, duckGeometry, saleSignGeometry } from './props';
import { ITEM_IDS, ANIMAL_KINDS, BUILDING_KINDS, DECOR_KINDS, UPGRADE_IDS, type ItemId, type AnimalKind, type BuildingKind, type DecorKind, type UpgradeId } from './defs';
import { clover } from './theme';

export const itemThumb = (it: ItemId): string => 'cf-item-' + it;
export const animalThumb = (k: AnimalKind): string => 'cf-animal-' + k;
export const buildingThumb = (k: BuildingKind): string => 'cf-bld-' + k;
export const decorThumb = (k: DecorKind): string => 'cf-decor-' + k;
export const DUCK_THUMB = 'cf-decor-duck';
export const upgradeThumb = (id: UpgradeId): string => 'cf-up-' + id;
export const LAND_THUMB = 'cf-land';
export const PATH_THUMB = 'cf-paths';
export const ICON = {
  coin: 'cf-coin', star: 'cf-star', barn: 'cf-barnicon', value: 'cf-value', alert: 'cf-alert', clover: 'cf-clover', paw: 'cf-paw',
  lock: 'cf-lock', hammer: 'cf-hammer', check: 'cf-check', clock: 'cf-clock', heart: 'cf-heart', sun: 'cf-sun',
} as const;

const vc = (): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ vertexColors: true });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material = flat()) => new THREE.Mesh(g, m);
const ball = (r: number, c: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, detail = 2) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), matte(c)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m; };
const cyl = (rt: number, rb: number, h: number, c: number, y = 0, seg = 18, x = 0, z = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), matte(c)); m.position.set(x, y, z); return m; };
const box = (w: number, h: number, d: number, c: number, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matte(c)); m.position.set(x, y, z); return m; };
const group = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };

function cornCob(): THREE.Object3D {
  const g = new THREE.Group();
  const cob = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.5, 4, 10), matte(0xf2c230, { flat: true }));
  cob.rotation.z = 0.5;
  g.add(cob);
  for (const s of [-1, 1]) {
    const husk = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.7, 6, 1, true), matte(0x7ab43a, { flat: true }));
    husk.position.set(s * 0.1 - 0.12, -0.22, 0.05 * s);
    husk.rotation.z = 0.5 + Math.PI + s * 0.35;
    g.add(husk);
  }
  return g;
}

function fruit(c: number): THREE.Object3D {
  const leaf = ball(0.1, 0x4fa83a, 0.1, 0.36, 0, 1.4, 0.4, 0.8, 1);
  leaf.rotation.z = -0.5;
  return group(ball(0.32, c, 0, 0, 0, 1, 0.92, 1), cyl(0.025, 0.03, 0.16, 0x5a3a1e, 0.33, 6), leaf);
}

function sack(color: number, extra: THREE.Object3D[]): THREE.Object3D {
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.3, 4, 12), matte(color, { flat: true }));
  body.position.y = 0.42;
  body.scale.set(1, 1, 0.72);
  const neck = cyl(0.12, 0.2, 0.16, color, 0.82, 10);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 6, 12), matte(0x6a4426));
  tie.position.y = 0.78;
  tie.rotation.x = Math.PI / 2;
  return group(body, neck, tie, ...extra);
}

function bottle(body: number, cap: number, band: number): THREE.Object3D {
  return group(cyl(0.2, 0.22, 0.5, body, 0.25, 14), cyl(0.1, 0.2, 0.2, body, 0.6, 14), cyl(0.11, 0.11, 0.08, cap, 0.74, 14), cyl(0.205, 0.215, 0.18, band, 0.24, 14));
}

const ITEMS: Record<ItemId, () => THREE.Object3D> = {
  wheat: () => group(...[-0.12, 0, 0.12].map((x, i) => { const m = mesh(partGeometry('nt:Wheat')); m.position.x = x; m.rotation.z = (i - 1) * -0.25; return m; })),
  carrot: () => { const m = mesh(partGeometry('crop_carrot'), vc()); m.rotation.z = -0.5; return m; },
  corn: cornCob,
  pumpkin: () => mesh(partGeometry('crop_pumpkin'), vc()),
  tomato: () => mesh(partGeometry('fk:tomato'), vc()),
  cabbage: () => mesh(partGeometry('fk:cabbage'), vc()),
  melon: () => mesh(partGeometry('crop_melon'), vc()),
  apple: () => fruit(0xd8302a),
  orange: () => fruit(0xff9a1c),
  egg: () => {
    const nest = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.12, 6, 14), matte(0xc89a52, { flat: true }));
    nest.rotation.x = Math.PI / 2;
    return group(nest, ball(0.16, 0xfff4e0, -0.08, 0.14, 0, 1, 1.3, 1), ball(0.15, 0xf2dcb8, 0.14, 0.12, 0.06, 1, 1.3, 1));
  },
  milk: () => bottle(0xfbfbf6, 0x3a7ad0, 0x4aa3e8),
  wool: () => group(...([[0, 0.2, 0, 0.24], [0.2, 0.14, 0.08, 0.18], [-0.2, 0.14, 0.06, 0.18], [0.05, 0.36, -0.05, 0.16], [0, 0.12, 0.2, 0.16]] as const).map(([x, y, z, r]) => ball(r, 0xf6f0e2, x, y, z, 1, 1, 1, 1))),
  fertiliser: () => sack(0x8a6a42, [ball(0.1, 0x4fba3a, 0, 0.42, 0.21, 1, 1.5, 0.3, 1)]),
  flour: () => sack(0xf4efe2, [box(0.3, 0.06, 0.02, 0xd8b04a, 0, 0.42, 0.21), box(0.06, 0.3, 0.02, 0xd8b04a, 0, 0.42, 0.215)]),
  feed: () => sack(0x6aa84a, [ball(0.06, 0xf2c230, -0.08, 0.44, 0.21, 1, 1, 0.5, 1), ball(0.06, 0xf2c230, 0.08, 0.4, 0.21, 1, 1, 0.5, 1), ball(0.06, 0xf2c230, 0, 0.32, 0.21, 1, 1, 0.5, 1)]),
  bread: () => mesh(partGeometry('fk:bread'), vc()),
  cake: () => group(cyl(0.42, 0.42, 0.04, 0xffffff, 0.02, 20), cyl(0.34, 0.34, 0.22, 0xf2c890, 0.15, 20), cyl(0.35, 0.35, 0.06, 0xffb0c8, 0.29, 20), cyl(0.3, 0.3, 0.18, 0xf2c890, 0.41, 20), cyl(0.31, 0.31, 0.06, 0xfff4f4, 0.52, 20), ball(0.07, 0xd8202a, 0, 0.6, 0)),
  pie: () => {
    const g = group(cyl(0.42, 0.36, 0.16, 0xd89a52, 0.08, 20), cyl(0.38, 0.38, 0.04, 0xf08a1c, 0.17, 20));
    for (const a of [-0.16, 0, 0.16]) { g.add(box(0.06, 0.04, 0.66, 0xe8b070, a, 0.2, 0)); g.add(box(0.66, 0.04, 0.06, 0xe8b070, 0, 0.21, a)); }
    return g;
  },
  cheese: () => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16, 1, false, 0, Math.PI * 0.55), matte(0xf6c838, { flat: true }));
    w.position.y = 0.15;
    w.rotation.y = -0.9;
    return group(w, ball(0.05, 0xd8a420, 0.15, 0.2, 0.17), ball(0.04, 0xd8a420, 0.28, 0.08, 0.1));
  },
  butter: () => group(cyl(0.42, 0.38, 0.05, 0xeef4fa, 0.025, 20), box(0.5, 0.22, 0.3, 0xfbe28a, 0, 0.16, 0), box(0.18, 0.2, 0.28, 0xf6d870, 0.33, 0.15, 0.02)),
  yarn: () => {
    const g = group(ball(0.32, 0x9a5ad0));
    for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 4, 24), matte(0xb886e8)); t.rotation.set(k * 0.7, k * 1.1, 0.3); g.add(t); }
    return g;
  },
  sweater: () => {
    const g = group(box(0.6, 0.6, 0.18, 0xd84a3a, 0, 0.3, 0), box(0.62, 0.1, 0.19, 0xffffff, 0, 0.32, 0), box(0.3, 0.06, 0.2, 0xb83a2e, 0, 0.62, 0));
    for (const s of [-1, 1]) { const a = box(0.18, 0.5, 0.16, 0xd84a3a, s * 0.4, 0.33, 0); a.rotation.z = s * 0.35; g.add(a); }
    return g;
  },
  juice: () => group(cyl(0.2, 0.18, 0.56, 0xffb03a, 0.28, 14), cyl(0.205, 0.19, 0.18, 0xffffff, 0.3, 14), cyl(0.12, 0.12, 0.06, 0x3aa84a, 0.6, 12), ball(0.08, 0xff9a1c, 0, 0.3, 0.2, 1, 1, 0.4)),
  jam: () => group(cyl(0.24, 0.24, 0.42, 0xc8202e, 0.21, 16), cyl(0.25, 0.25, 0.12, 0xfff4e8, 0.3, 16), cyl(0.27, 0.27, 0.06, 0xd8a030, 0.45, 16), cyl(0.33, 0.27, 0.06, 0xe8f0ff, 0.49, 8)),
};

/** An animal's model, standing, its own material (the hens' texture, the others' flat colours). */
function beast(kind: AnimalKind): THREE.Object3D {
  const def = BEASTS[kind];
  const o = model(def.key, { shadows: false });
  o.traverse((m) => {
    const me = m as THREE.Mesh;
    if (!me.isMesh) return;
    if (def.textured) {
      const src = me.material as THREE.MeshStandardMaterial;
      if (src.map) src.map.colorSpace = THREE.SRGBColorSpace;
      me.material = new THREE.MeshLambertMaterial({ map: src.map ?? null });
    } else me.material = flat();
  });
  o.rotation.y = -0.5;
  return o;
}

function plotProp(): THREE.Object3D {
  const g = group(box(1, 0.14, 1, 0x6a4426, 0, 0.07, 0));
  for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
    const sp = mesh(partGeometry('crops_leafsstageb'), vc());
    sp.scale.setScalar(1.3);
    sp.position.set(x, 0.14, z);
    g.add(sp);
  }
  return g;
}

function boots(): THREE.Object3D {
  const g = new THREE.Group();
  for (const s of [-1, 1]) g.add(box(0.2, 0.5, 0.22, 0x3f8a4a, s * 0.16, 0.3, 0), box(0.22, 0.14, 0.4, 0x3f8a4a, s * 0.16, 0.09, 0.1), box(0.24, 0.04, 0.42, 0x2a2a2a, s * 0.16, 0.02, 0.1));
  g.rotation.y = 0.5;
  return g;
}

/** Renders every picture the game needs that is not in the texture cache yet. */
export function makeThumbs(scene: Phaser.Scene, renderer: THREE.WebGLRenderer): void {
  paintIcons(scene);
  const jobs: { key: string; make: () => THREE.Object3D; fill: number; view?: THREE.Vector3 }[] = [];
  const shoot = (key: string, make: () => THREE.Object3D, fill = 1, view?: THREE.Vector3) => { if (!scene.textures.exists(key)) jobs.push({ key, make, fill, view }); };
  for (const it of ITEM_IDS) shoot(itemThumb(it), ITEMS[it], 1.12);
  const side = new THREE.Vector3(1, 0.42, 0.25);
  for (const a of ANIMAL_KINDS) shoot(animalThumb(a), () => beast(a), 1.15, side);
  const bview = new THREE.Vector3(0.75, 0.6, 1.4);
  for (const b of BUILDING_KINDS) shoot(buildingThumb(b), () => mesh(buildingGeometry(b)), 1.12, bview);
  for (const d of DECOR_KINDS) shoot(decorThumb(d), () => mesh(decorGeometry(d)), 1.1);
  shoot(DUCK_THUMB, () => { const w = mesh(duckGeometry(false)); w.rotation.y = 0.9; const m = mesh(duckGeometry(true)); m.position.set(0.42, 0, -0.28); m.rotation.y = 1.3; return group(cyl(0.62, 0.62, 0.03, 0x4aa3c8, -0.01, 28, 0.2, -0.12), w, m); }, 1.1);
  const up: Record<UpgradeId, () => THREE.Object3D> = {
    plots: plotProp,
    barn: () => mesh(partGeometry('fb:Barn')),
    coop: () => group(mesh(partGeometry('fb:ChickenCoop')), ball(0.28, 0xfff4e0, 1.0, 0.3, 1.0, 1, 1.3, 1)),
    boots,
  };
  for (const id of UPGRADE_IDS) shoot(upgradeThumb(id), up[id], 1.08, id === 'barn' || id === 'coop' ? bview : undefined);
  shoot(LAND_THUMB, () => {
    const sign = mesh(saleSignGeometry());
    sign.scale.setScalar(0.32);
    sign.position.set(0.1, 0.2, 0.25);
    return group(mesh(partGeometry('hx:grass-forest')), sign);
  }, 1.1, new THREE.Vector3(0.6, 0.9, 1.2));
  // a square of grass with a winding path across it, seen from above
  shoot(PATH_THUMB, () => {
    const g = group(box(1.7, 0.16, 1.7, 0x6fae46, 0, -0.08, 0), box(1.72, 0.12, 1.72, 0x7a5434, 0, -0.2, 0));
    const at = (t: number): [number, number] => [-0.6 + t * 1.2, Math.sin(t * Math.PI * 1.6 + 0.4) * 0.38];
    for (let k = 0; k <= 34; k++) { const [x, z] = at(k / 34); g.add(cyl(0.25, 0.25, 0.02, 0xa98656, 0.01, 16, x, z)); }
    for (let k = 0; k <= 34; k++) { const [x, z] = at(k / 34); g.add(cyl(0.17, 0.17, 0.02, 0xc2a06a, 0.025, 16, x, z)); }
    return g;
  }, 1.05, new THREE.Vector3(0.25, 1.3, 1.0));
  if (!jobs.length) return;

  const ts = new THREE.Scene();
  ts.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.3);
  sun.position.set(-2, 4, 3);
  ts.add(sun);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.01, 100);
  const canvas = renderer.domElement;
  const prevVp = renderer.getViewport(new THREE.Vector4());
  const prevClear = renderer.getClearColor(new THREE.Color());
  const prevAlpha = renderer.getClearAlpha();
  const prevShadow = renderer.shadowMap.enabled;
  const prevFog = ts.fog;
  renderer.shadowMap.enabled = false;
  const S = 112;
  const cols = Math.max(1, Math.floor(canvas.width / S)), rowsMax = Math.max(1, Math.floor(canvas.height / S));
  const perPage = cols * rowsMax;
  for (let start = 0; start < jobs.length; start += perPage) {
    const page = jobs.slice(start, start + perPage);
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, canvas.width, canvas.height);
    renderer.setViewport(0, 0, canvas.width, canvas.height);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    page.forEach(({ make, fill, view }, i) => {
      const obj = make();
      const cx = (i % cols) * S, cy = Math.floor(i / cols) * S;
      ts.add(obj);
      obj.updateMatrixWorld(true);
      const bx = posedBox(obj);
      const c = bx.getCenter(new THREE.Vector3());
      const r = bx.getSize(new THREE.Vector3()).length() / 2;
      const dist = (r / Math.sin(THREE.MathUtils.degToRad(13))) / fill;
      cam.position.copy(c).addScaledVector((view ?? new THREE.Vector3(0.7, 0.75, 1.8)).clone().normalize(), dist);
      cam.lookAt(c);
      cam.near = dist / 20;
      cam.far = dist * 4;
      cam.updateProjectionMatrix();
      renderer.setViewport(cx, cy, S, S);
      renderer.setScissor(cx, cy, S, S);
      renderer.render(ts, cam);
      ts.remove(obj);
      // the props' own geometries (the models' and the cached parts' stay)
      obj.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && m.geometry.type !== 'BufferGeometry') m.geometry.dispose();
      });
    });
    const rows = Math.ceil(page.length / cols);
    const sheet = document.createElement('canvas');
    sheet.width = cols * S;
    sheet.height = rows * S;
    // GL rows count from the bottom of the canvas
    sheet.getContext('2d')!.drawImage(canvas, 0, canvas.height - rows * S, cols * S, rows * S, 0, 0, cols * S, rows * S);
    page.forEach(({ key }, i) => {
      const cx = (i % cols) * S, row = Math.floor(i / cols);
      const cv = document.createElement('canvas');
      cv.width = cv.height = S;
      cv.getContext('2d')!.drawImage(sheet, cx, (rows - 1 - row) * S, S, S, 0, 0, S, S);
      scene.textures.addCanvas(key, cv);
    });
  }
  ts.fog = prevFog;
  renderer.setScissorTest(false);
  renderer.setViewport(prevVp);
  renderer.setClearColor(prevClear, prevAlpha);
  renderer.shadowMap.enabled = prevShadow;
}

/** The HUD's small icons, painted on canvas (64 px). */
function paintIcons(scene: Phaser.Scene): void {
  const paint = (key: string, draw: (c: CanvasRenderingContext2D, s: number) => void) => {
    if (scene.textures.exists(key)) return;
    const S = 64;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const c = cv.getContext('2d')!;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    draw(c, S);
    scene.textures.addCanvas(key, cv);
  };
  const coin = (c: CanvasRenderingContext2D, s: number) => {
    const g = c.createRadialGradient(s * 0.4, s * 0.38, 2, s / 2, s / 2, s * 0.45);
    g.addColorStop(0, '#fff4a8'); g.addColorStop(0.6, '#ffc531'); g.addColorStop(1, '#d88a10');
    c.fillStyle = g; c.beginPath(); c.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2); c.fill();
    c.lineWidth = 3.5; c.strokeStyle = '#7a4a08'; c.stroke();
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(122,74,8,0.6)'; c.beginPath(); c.arc(s / 2, s / 2, s * 0.31, 0, Math.PI * 2); c.stroke();
    clover(c, s / 2, s / 2 - 2, 6.5, '#d89a20', '#7a4a08');
  };
  paint(ICON.coin, coin);
  const star = (c: CanvasRenderingContext2D, s: number, fill: string, rim: string) => {
    c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? s * 0.19 : s * 0.42; c.lineTo(s / 2 + Math.cos(a) * r, s / 2 + 2 + Math.sin(a) * r); }
    c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = 3.5; c.strokeStyle = rim; c.stroke();
  };
  paint(ICON.star, (c, s) => star(c, s, '#7ad8ff', '#1a5a8a'));
  paint(ICON.barn, (c, s) => {
    c.fillStyle = '#c8402e'; c.strokeStyle = '#3a1206'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(10, 58); c.lineTo(10, 28); c.lineTo(18, 16); c.lineTo(32, 8); c.lineTo(46, 16); c.lineTo(54, 28); c.lineTo(54, 58); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fbf6ea'; c.fillRect(22, 36, 20, 22);
    c.strokeStyle = '#c8402e'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(22, 36); c.lineTo(42, 58); c.moveTo(42, 36); c.lineTo(22, 58); c.stroke();
    c.fillStyle = '#fbf6ea'; c.fillRect(28, 20, 8, 7);
  });
  paint(ICON.value, (c, s) => {
    // a gold rosette with a clover: the farm's worth
    c.fillStyle = '#3a8ad8';
    c.beginPath(); c.moveTo(20, 34); c.lineTo(12, 60); c.lineTo(22, 54); c.lineTo(28, 62); c.lineTo(32, 38); c.closePath(); c.fill();
    c.fillStyle = '#d8402e';
    c.beginPath(); c.moveTo(44, 34); c.lineTo(52, 60); c.lineTo(42, 54); c.lineTo(36, 62); c.lineTo(32, 38); c.closePath(); c.fill();
    c.fillStyle = '#ffc531'; c.strokeStyle = '#8a5a08'; c.lineWidth = 3;
    c.beginPath();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r = i % 2 ? 19 : 23; c.lineTo(s / 2 + Math.cos(a) * r, 27 + Math.sin(a) * r); }
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fff4c0'; c.beginPath(); c.arc(s / 2, 27, 14, 0, Math.PI * 2); c.fill();
    clover(c, s / 2, 26, 5.5);
  });
  paint(ICON.alert, (c, s) => {
    c.fillStyle = '#e2412f';
    c.beginPath(); c.roundRect(s / 2 - 7, 8, 14, 32, 7); c.fill();
    c.beginPath(); c.arc(s / 2, 52, 7.5, 0, Math.PI * 2); c.fill();
  });
  paint(ICON.clover, (c, s) => clover(c, s / 2, s / 2 - 4, 12));
  paint(ICON.paw, (c, s) => {
    c.fillStyle = '#ffffff';
    c.beginPath(); c.ellipse(s / 2, s * 0.64, 14, 12, 0, 0, Math.PI * 2); c.fill();
    for (const [x, y] of [[0.26, 0.4], [0.42, 0.26], [0.58, 0.26], [0.74, 0.4]]) { c.beginPath(); c.ellipse(s * x, s * y, 6, 8, 0, 0, Math.PI * 2); c.fill(); }
  });
  paint(ICON.lock, (c) => {
    c.strokeStyle = '#5a6470'; c.lineWidth = 7; c.beginPath(); c.arc(32, 28, 12, Math.PI, 0); c.lineTo(44, 34); c.moveTo(20, 34); c.lineTo(20, 28); c.stroke();
    const g = c.createLinearGradient(0, 30, 0, 60); g.addColorStop(0, '#ffd04a'); g.addColorStop(1, '#d8901a');
    c.fillStyle = g; c.beginPath(); c.roundRect(12, 30, 40, 28, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = '#7a4a08'; c.stroke();
    c.fillStyle = '#7a4a08'; c.beginPath(); c.arc(32, 41, 4.5, 0, Math.PI * 2); c.fill(); c.fillRect(30, 42, 4, 9);
  });
  paint(ICON.hammer, (c) => {
    c.save(); c.translate(32, 32); c.rotate(-0.7);
    c.fillStyle = '#a0703c'; c.strokeStyle = '#4a2a12'; c.lineWidth = 3;
    c.beginPath(); c.roundRect(-4, -6, 8, 34, 3); c.fill(); c.stroke();
    c.fillStyle = '#8a96a4'; c.beginPath(); c.roundRect(-16, -18, 32, 13, 3); c.fill(); c.stroke();
    c.restore();
  });
  paint(ICON.check, (c) => {
    c.fillStyle = '#2fae5a'; c.beginPath(); c.arc(32, 32, 26, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.beginPath(); c.moveTo(19, 33); c.lineTo(28, 42); c.lineTo(45, 23); c.stroke();
  });
  paint(ICON.clock, (c) => {
    c.fillStyle = '#fff8e8'; c.strokeStyle = '#4a2c14'; c.lineWidth = 4;
    c.beginPath(); c.arc(32, 32, 24, 0, Math.PI * 2); c.fill(); c.stroke();
    c.lineWidth = 4; c.beginPath(); c.moveTo(32, 32); c.lineTo(32, 16); c.moveTo(32, 32); c.lineTo(43, 38); c.stroke();
  });
  paint(ICON.heart, (c) => {
    c.fillStyle = '#ff6a8a'; c.strokeStyle = '#8a1a3a'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(32, 54); c.bezierCurveTo(4, 34, 10, 10, 32, 22); c.bezierCurveTo(54, 10, 60, 34, 32, 54); c.fill(); c.stroke();
  });
  paint(ICON.sun, (c, s) => {
    c.fillStyle = '#ffc531';
    for (let k = 0; k < 8; k++) { c.save(); c.translate(s / 2, s / 2); c.rotate((k * Math.PI) / 4); c.beginPath(); c.moveTo(-5, -18); c.lineTo(5, -18); c.lineTo(0, -29); c.closePath(); c.fill(); c.restore(); }
    const g = c.createRadialGradient(s * 0.44, s * 0.42, 2, s / 2, s / 2, 16);
    g.addColorStop(0, '#fff6b0'); g.addColorStop(1, '#ffb020');
    c.fillStyle = g; c.beginPath(); c.arc(s / 2, s / 2, 15, 0, Math.PI * 2); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = '#b06a08'; c.stroke();
  });
}
