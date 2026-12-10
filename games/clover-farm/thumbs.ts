// Clover Farm: the UI's pictures. The produce and the shop's upgrades are rendered once from 3D
// (the real crop and animal models, a few small props) with the shared three.js renderer into
// Phaser canvas textures; the HUD's little icons (a water drop, the basket, hay, the sun clock)
// are painted on canvas.
import Phaser from 'phaser';
import { THREE, model } from '@core/three';
import { BEASTS, flat, matte, partGeometry, wateringCan, posedBox } from './kit';
import { ITEM_IDS, type ItemId, type UpgradeId } from './defs';
import { clover } from './theme';

export const itemThumb = (it: ItemId): string => 'cf-item-' + it;
export const upgradeThumb = (id: UpgradeId): string => 'cf-up-' + id;
export const ICON = { coin: 'cf-coin', drop: 'cf-drop', dropEmpty: 'cf-drop0', basket: 'cf-basket', hay: 'cf-hay', sun: 'cf-sun', clover: 'cf-clover', paw: 'cf-paw', alert: 'cf-alert' } as const;

const cropMat = (): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ vertexColors: true });

/** A corn cob in its husk. */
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

function milkBottle(): THREE.Object3D {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.5, 14), matte(0xfbfbf6));
  body.position.y = 0.25;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 0.2, 14), matte(0xfbfbf6));
  neck.position.y = 0.6;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), matte(0x3a7ad0));
  cap.position.y = 0.74;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.215, 0.16, 14), matte(0x4aa3e8));
  band.position.y = 0.24;
  g.add(body, neck, cap, band);
  return g;
}

function woolBall(): THREE.Object3D {
  const g = new THREE.Group();
  const m = matte(0xf6f0e2, { flat: true });
  for (const [x, y, z, r] of [[0, 0.2, 0, 0.24], [0.2, 0.14, 0.08, 0.18], [-0.2, 0.14, 0.06, 0.18], [0.05, 0.36, -0.05, 0.16], [0, 0.12, 0.2, 0.16]]) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m);
    b.position.set(x, y, z);
    g.add(b);
  }
  return g;
}

function truffles(): THREE.Object3D {
  const g = new THREE.Group();
  for (const [x, z, r, c] of [[0, 0, 0.2, 0x5a3a24], [0.24, 0.1, 0.15, 0x6a4630], [-0.2, 0.12, 0.13, 0x4a2e1c]] as const) {
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), matte(c, { flat: true }));
    b.position.set(x, r * 0.8, z);
    b.rotation.set(x * 3, z * 5, 0.4);
    g.add(b);
  }
  return g;
}

function basket3d(): THREE.Object3D {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.36, 14, 1, true), new THREE.MeshLambertMaterial({ color: 0xb8843e, side: THREE.DoubleSide }));
  body.position.y = 0.18;
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.32, 14).rotateX(-Math.PI / 2), matte(0x8a5a2a));
  bottom.position.y = 0.01;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.035, 6, 20, Math.PI), matte(0x9a6a32));
  handle.position.y = 0.34;
  g.add(body, bottom, handle);
  for (const [x, z, c] of [[-0.12, 0, 0xf08a1c], [0.12, 0.05, 0xf6f0e2], [0, -0.12, 0xf2c230]] as const) {
    const it = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), matte(c));
    it.position.set(x, 0.36, z);
    g.add(it);
  }
  return g;
}

function boots(): THREE.Object3D {
  const g = new THREE.Group();
  const m = matte(0x3f8a4a), sole = matte(0x2a2a2a);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.22), m);
    leg.position.set(s * 0.16, 0.3, 0);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.4), m);
    foot.position.set(s * 0.16, 0.09, 0.1);
    const so = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.42), sole);
    so.position.set(s * 0.16, 0.02, 0.1);
    g.add(leg, foot, so);
  }
  g.rotation.y = 0.5;
  return g;
}

function sprinkler(): THREE.Object3D {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.8, 8), matte(0x8a8f98));
  post.position.y = 0.4;
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.12, 10), matte(0x3a7ad0));
  head.position.y = 0.84;
  g.add(post, head);
  for (let k = 0; k < 7; k++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), matte(0x7fd0ff));
    const a = (k / 7) * Math.PI * 2;
    d.position.set(Math.cos(a) * 0.4, 0.75 - Math.abs(Math.sin(a * 1.5)) * 0.2, Math.sin(a) * 0.4);
    g.add(d);
  }
  return g;
}

function sack(): THREE.Object3D {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.3, 4, 10), matte(0xc8a46a, { flat: true }));
  body.position.y = 0.42;
  body.scale.set(1, 1, 0.7);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 6, 12), matte(0x6a4426));
  tie.position.y = 0.78;
  tie.rotation.x = Math.PI / 2;
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), matte(0x4fba3a, { flat: true }));
  leaf.position.set(0, 0.42, 0.2);
  leaf.scale.set(1, 1.4, 0.3);
  g.add(body, tie, leaf);
  return g;
}

function plotProp(): THREE.Object3D {
  const g = new THREE.Group();
  const soil = new THREE.Mesh(new THREE.BoxGeometry(1, 0.14, 1), matte(0x6a4426, { flat: true }));
  soil.position.y = 0.07;
  g.add(soil);
  for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
    const sp = new THREE.Mesh(partGeometry('crops_leafsstageb'), cropMat());
    sp.scale.setScalar(1.3);
    sp.position.set(x, 0.14, z);
    g.add(sp);
  }
  return g;
}

/** An animal's model, standing, in the flat material. */
function beast(kind: 'cow' | 'sheep' | 'pig' | 'alpaca'): THREE.Object3D {
  const o = model(BEASTS[kind].key, { shadows: false });
  o.traverse((m) => { if ((m as THREE.Mesh).isMesh) (m as THREE.Mesh).material = flat(); });
  o.rotation.y = -0.35;
  return o;
}

/** Renders every picture the game needs that is not in the texture cache yet (one read-back). */
export function makeThumbs(scene: Phaser.Scene, renderer: THREE.WebGLRenderer): void {
  paintIcons(scene);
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

  const jobs: { key: string; obj: THREE.Object3D; fill: number; view?: THREE.Vector3 }[] = [];
  const shoot = (key: string, make: () => THREE.Object3D, fill = 1, view?: THREE.Vector3) => {
    if (!scene.textures.exists(key)) jobs.push({ key, obj: make(), fill, view });
  };
  const item: Record<ItemId, () => THREE.Object3D> = {
    wheat: () => new THREE.Mesh(partGeometry('nt:Wheat'), flat()),
    carrot: () => { const m = new THREE.Mesh(partGeometry('crop_carrot'), cropMat()); m.rotation.z = -0.5; return m; },
    corn: cornCob,
    pumpkin: () => new THREE.Mesh(partGeometry('crop_pumpkin'), cropMat()),
    milk: milkBottle,
    wool: woolBall,
    truffle: truffles,
  };
  for (const it of ITEM_IDS) shoot(itemThumb(it), item[it], 1.12);
  const side = new THREE.Vector3(1, 0.42, 0.2);
  const up: Record<UpgradeId, () => THREE.Object3D> = {
    plots: plotProp,
    can: () => { const c = wateringCan(); c.scale.setScalar(2.2); c.rotation.y = -0.9; return c; },
    basket: basket3d,
    boots,
    sprinkler,
    grow: sack,
    cow: () => beast('cow'),
    sheep: () => beast('sheep'),
    pig: () => beast('pig'),
    alpaca: () => beast('alpaca'),
  };
  for (const [id, make] of Object.entries(up) as [UpgradeId, () => THREE.Object3D][]) {
    const beast3d = ['cow', 'sheep', 'pig', 'alpaca'].includes(id);
    shoot(upgradeThumb(id), make, beast3d ? 1.15 : 1.08, beast3d ? side : undefined);
  }
  if (!jobs.length) return;

  renderer.shadowMap.enabled = false;
  renderer.setScissorTest(true);
  const S = 112;
  const cols = Math.max(1, Math.floor(canvas.width / S));
  renderer.setScissor(0, 0, canvas.width, canvas.height);
  renderer.setViewport(0, 0, canvas.width, canvas.height);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  jobs.forEach(({ obj, fill, view }, i) => {
    const cx = (i % cols) * S, cy = Math.floor(i / cols) * S;
    ts.add(obj);
    obj.updateMatrixWorld(true);
    const box = posedBox(obj);
    const c = box.getCenter(new THREE.Vector3());
    const r = box.getSize(new THREE.Vector3()).length() / 2;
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
  const rows = Math.ceil(jobs.length / cols);
  const sheet = document.createElement('canvas');
  sheet.width = cols * S;
  sheet.height = rows * S;
  // GL rows count from the bottom of the canvas
  sheet.getContext('2d')!.drawImage(canvas, 0, canvas.height - rows * S, cols * S, rows * S, 0, 0, cols * S, rows * S);
  jobs.forEach(({ key }, i) => {
    const cx = (i % cols) * S, row = Math.floor(i / cols);
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    cv.getContext('2d')!.drawImage(sheet, cx, (rows - 1 - row) * S, S, S, 0, 0, S, S);
    scene.textures.addCanvas(key, cv);
  });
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
  const drop = (full: boolean) => (c: CanvasRenderingContext2D, s: number) => {
    const p = new Path2D();
    p.moveTo(s / 2, 6);
    p.bezierCurveTo(s * 0.5, 6, s * 0.86, s * 0.48, s * 0.82, s * 0.64);
    p.arc(s / 2, s * 0.64, s * 0.32, 0, Math.PI);
    p.bezierCurveTo(s * 0.14, s * 0.48, s * 0.5, 6, s / 2, 6);
    const g = c.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, full ? '#9fe0ff' : '#5a6470'); g.addColorStop(1, full ? '#2a7ad0' : '#3a424c');
    c.fillStyle = g; c.fill(p);
    c.lineWidth = 3.5; c.strokeStyle = '#123a62'; c.stroke(p);
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.ellipse(s * 0.38, s * 0.62, 5, 9, 0.3, 0, Math.PI * 2); c.fill();
  };
  paint(ICON.drop, drop(true));
  paint(ICON.dropEmpty, drop(false));
  paint(ICON.coin, (c, s) => {
    const g = c.createRadialGradient(s * 0.4, s * 0.38, 2, s / 2, s / 2, s * 0.45);
    g.addColorStop(0, '#fff4a8'); g.addColorStop(0.6, '#ffc531'); g.addColorStop(1, '#d88a10');
    c.fillStyle = g; c.beginPath(); c.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2); c.fill();
    c.lineWidth = 3.5; c.strokeStyle = '#7a4a08'; c.stroke();
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(122,74,8,0.6)'; c.beginPath(); c.arc(s / 2, s / 2, s * 0.31, 0, Math.PI * 2); c.stroke();
    clover(c, s / 2, s / 2 - 2, 6.5, '#d89a20', '#7a4a08');
  });
  paint(ICON.basket, (c, s) => {
    c.fillStyle = '#f08a1c'; c.beginPath(); c.arc(s * 0.36, s * 0.42, 9, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f2c230'; c.beginPath(); c.arc(s * 0.6, s * 0.4, 9, 0, Math.PI * 2); c.fill();
    c.lineWidth = 5; c.strokeStyle = '#7a4a1a'; c.beginPath(); c.arc(s / 2, s * 0.48, s * 0.3, Math.PI, 0); c.stroke();
    const p = new Path2D();
    p.moveTo(s * 0.1, s * 0.46); p.lineTo(s * 0.9, s * 0.46); p.lineTo(s * 0.78, s * 0.9); p.lineTo(s * 0.22, s * 0.9); p.closePath();
    c.fillStyle = '#c8924a'; c.fill(p);
    c.save(); c.clip(p);
    c.strokeStyle = 'rgba(90,50,16,0.55)'; c.lineWidth = 2;
    for (let y = s * 0.56; y < s; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(s, y); c.stroke(); }
    for (let x = s * 0.18; x < s; x += 10) { c.beginPath(); c.moveTo(x, s * 0.46); c.lineTo(x + 3, s); c.stroke(); }
    c.restore();
    c.lineWidth = 3; c.strokeStyle = '#5a3410'; c.stroke(p);
  });
  paint(ICON.hay, (c, s) => {
    c.fillStyle = '#e6c35a'; c.strokeStyle = '#7a5a10'; c.lineWidth = 3;
    c.beginPath(); c.roundRect(6, 16, s - 12, s - 30, 8); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(140,100,20,0.6)'; c.lineWidth = 1.5;
    for (let k = 0; k < 14; k++) { const y = 20 + (k * 7) % (s - 36); c.beginPath(); c.moveTo(10, y); c.lineTo(s - 10, y + 3); c.stroke(); }
    c.strokeStyle = '#a0461c'; c.lineWidth = 3.5;
    for (const x of [s * 0.33, s * 0.67]) { c.beginPath(); c.moveTo(x, 15); c.lineTo(x, s - 13); c.stroke(); }
  });
  paint(ICON.sun, (c, s) => {
    c.fillStyle = '#ffc531';
    for (let k = 0; k < 8; k++) { c.save(); c.translate(s / 2, s / 2); c.rotate((k * Math.PI) / 4); c.beginPath(); c.moveTo(-5, -18); c.lineTo(5, -18); c.lineTo(0, -29); c.closePath(); c.fill(); c.restore(); }
    const g = c.createRadialGradient(s * 0.44, s * 0.42, 2, s / 2, s / 2, 16);
    g.addColorStop(0, '#fff6b0'); g.addColorStop(1, '#ffb020');
    c.fillStyle = g; c.beginPath(); c.arc(s / 2, s / 2, 15, 0, Math.PI * 2); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = '#b06a08'; c.stroke();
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
}
