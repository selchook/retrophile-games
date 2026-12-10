// Clover Farm: the farm in 3D. The ground (one painted texture: grass, the field's dirt, the paths),
// the buildings, trees, rocks and flowers merged into one mesh, the pasture fence, the pond, the
// market stall, the troughs and the hay at the silo; the turning windmill; and the light of the day
// from dawn to dusk. The Play scene and the menu's backdrop both build it.
import { THREE } from '@core/three';
import { StaticBatch, colorBox, matte, partGeometry, bladesPivot, flat } from './kit';
import {
  BOUNDS, FIELD, PASTURE, GATE, BUILDINGS, POND, MARKET, FEED_TROUGH, WATER_TROUGH, SILO, PLOTS, PLOT_SIZE, type P2,
} from './layout';

export interface FarmWorld {
  root: THREE.Group;
  /** The windmill's sails (turned every frame). */
  blades: THREE.Object3D;
  bladesAxis: 'x' | 'y' | 'z';
  /** The troughs' fill (scaled by the level). */
  feedFill: THREE.Mesh;
  waterFill: THREE.Mesh;
  /** The pond's water (its shimmer). */
  water: THREE.Mesh;
  /** The stall's awning and sign: faded while the farmer works the stall behind them. */
  stallTop: THREE.Mesh[];
}

/** A tiny seeded random for the scenery (the same farm every time). */
function rnd(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/** Ground texture extent: x and z from -GX..GX, -GZ..GZ metres. */
const GX = 34, GZ = 30, PPM = 16;

function groundTexture(): THREE.CanvasTexture {
  const w = GX * 2 * PPM, h = GZ * 2 * PPM;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const r = rnd(7);
  const X = (x: number) => (x + GX) * PPM, Z = (z: number) => (z + GZ) * PPM;
  // grass with soft light and dark blotches
  g.fillStyle = '#6fae46';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    const x = r() * w, y = r() * h, rr = 20 + r() * 90;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    const light = r() < 0.5;
    gr.addColorStop(0, light ? 'rgba(160,205,90,0.32)' : 'rgba(60,120,40,0.28)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  // the pasture: mown stripes
  g.fillStyle = 'rgba(170,215,100,0.22)';
  for (let x = PASTURE.x0; x < PASTURE.x1; x += 2) if (Math.round(x) % 4 === 0) g.fillRect(X(x), Z(PASTURE.z0), 2 * PPM, (PASTURE.z1 - PASTURE.z0) * PPM);
  // paths of packed earth
  const path = (pts: P2[], width: number) => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [col, k] of [['#a98656', 1], ['#c2a06a', 0.7]] as [string, number][]) {
      g.strokeStyle = col;
      g.lineWidth = width * PPM * k;
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(X(p.x), Z(p.z)) : g.moveTo(X(p.x), Z(p.z))));
      g.stroke();
    }
  };
  path([{ x: 0, z: -7.4 }, { x: 0, z: 2 }, { x: -1.2, z: 8.6 }], 2.6);   // barn → yard → market
  path([{ x: 0, z: 1.5 }, { x: 6.2, z: 2.1 }, { x: 9.8, z: 2.1 }], 2.2);  // yard → pasture gate
  path([{ x: 0, z: -1 }, { x: -4.6, z: -1.4 }, { x: -8.4, z: -0.8 }], 2.2); // yard → well → field
  path([{ x: 2.6, z: -6 }, { x: 6.8, z: -7.6 }], 1.8);                    // yard → silo
  // the field: tilled dirt with furrows
  g.fillStyle = '#7a5434';
  g.beginPath();
  g.roundRect(X(FIELD.x0), Z(FIELD.z0), (FIELD.x1 - FIELD.x0) * PPM, (FIELD.z1 - FIELD.z0) * PPM, 18);
  g.fill();
  g.strokeStyle = 'rgba(60,38,20,0.35)';
  g.lineWidth = 3;
  for (let z = FIELD.z0 + 0.4; z < FIELD.z1; z += 0.5) { g.beginPath(); g.moveTo(X(FIELD.x0 + 0.3), Z(z)); g.lineTo(X(FIELD.x1 - 0.3), Z(z)); g.stroke(); }
  // the pond's muddy bank
  const pg = g.createRadialGradient(X(POND.x), Z(POND.z), POND.r * PPM * 0.8, X(POND.x), Z(POND.z), (POND.r + 1.2) * PPM);
  pg.addColorStop(0, '#8a7448');
  pg.addColorStop(1, 'rgba(138,116,72,0)');
  g.fillStyle = pg;
  g.fillRect(X(POND.x - POND.r - 2), Z(POND.z - POND.r - 2), (POND.r + 2) * 2 * PPM, (POND.r + 2) * 2 * PPM);
  // speckles
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,200,0.07)' : 'rgba(0,40,0,0.08)'; g.fillRect(r() * w, r() * h, 2, 2); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** A canvas texture for the stall's awning (red and white stripes) and its sign. */
function awningTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff4e2' : '#d8402e'; g.fillRect(i * 32, 0, 32, 64); }
  g.fillStyle = 'rgba(0,0,0,0.12)';
  g.fillRect(0, 52, 256, 12);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function signTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#7a4a26';
  g.beginPath();
  g.roundRect(4, 4, 504, 120, 22);
  g.fill();
  g.strokeStyle = '#4a2a12';
  g.lineWidth = 8;
  g.stroke();
  g.fillStyle = '#fff2c8';
  g.font = '800 72px "Fredoka", "Nunito", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 68, 470);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Builds the whole farm under `parent`. `marketLabel`: the stall sign (MARKET / PAZAR). */
export function buildFarm(parent: THREE.Object3D, marketLabel: string): FarmWorld {
  const root = new THREE.Group();
  parent.add(root);
  const r = rnd(11);

  // ground: the painted farm, and a plain field of grass round it to the fog
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GX * 2, GZ * 2), new THREE.MeshLambertMaterial({ map: groundTexture() }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), matte(0x5e9a3c));
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.03;
  root.add(outer);

  const st = new StaticBatch();
  const B = BUILDINGS;
  st.add('fb:Barn', B.barn.x, 0, B.barn.z, B.barn.rot);
  st.add('fb:Silo', B.silo.x, 0, B.silo.z, B.silo.rot);
  st.add('fb:Windmill', B.windmill.x, 0, B.windmill.z, B.windmill.rot);
  st.add('fb:WaterTower', B.waterTower.x, 0, B.waterTower.z, B.waterTower.rot);
  st.add('fb:ChickenCoop', B.coop.x, 0, B.coop.z, B.coop.rot);
  st.add('fb:OpenBarn', B.shed.x, 0, B.shed.z, B.shed.rot, 1);
  st.add('fb:Well', B.well.x, 0, B.well.z, B.well.rot, 1.15);

  // the pasture fence: the pack's fence piece stretched to each side (the gate left open)
  const fence = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 5.9));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      st.add('fb:Fence', x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, Math.atan2(-(z1 - z0), x1 - x0), [len / n / 5.89, 1, 1]);
    }
  };
  fence(PASTURE.x0, PASTURE.z0, PASTURE.x1, PASTURE.z0);
  fence(PASTURE.x0, PASTURE.z1, PASTURE.x1, PASTURE.z1);
  fence(PASTURE.x1, PASTURE.z0, PASTURE.x1, PASTURE.z1);
  fence(PASTURE.x0, PASTURE.z0, PASTURE.x0, GATE.z0);
  fence(PASTURE.x0, GATE.z1, PASTURE.x0, PASTURE.z1);
  // gate posts
  for (const z of [GATE.z0, GATE.z1]) st.addGeometry(colorBox(0.24, 1.5, 0.24, 0x6a4024, PASTURE.x0, 0.75, z));

  // the troughs: wooden boxes (their fill is a mesh of its own)
  const trough = (c: P2) => {
    st.addGeometry(colorBox(0.9, 0.12, 2.0, 0x7a4f2a, c.x + 0.25, 0.06, c.z));
    st.addGeometry(colorBox(0.1, 0.5, 2.0, 0x8a5a30, c.x - 0.15, 0.25, c.z));
    st.addGeometry(colorBox(0.1, 0.5, 2.0, 0x8a5a30, c.x + 0.65, 0.25, c.z));
    st.addGeometry(colorBox(0.9, 0.5, 0.1, 0x8a5a30, c.x + 0.25, 0.25, c.z - 1.0));
    st.addGeometry(colorBox(0.9, 0.5, 0.1, 0x8a5a30, c.x + 0.25, 0.25, c.z + 1.0));
  };
  trough(FEED_TROUGH);
  trough(WATER_TROUGH);
  // hay bales at the silo's foot: where the feed comes from
  for (const [dx, dz, y, rot] of [[-1.2, 0.5, 0, 0.2], [0.1, 0.8, 0, -0.1], [1.3, 0.4, 0, 0.3], [-0.5, 0.6, 0.46, 0.05]]) {
    st.addGeometry(colorBox(1.0, 0.46, 0.66, 0xe2bf55, SILO.x + dx, 0.23 + y, SILO.z + dz - 0.6, rot));
    st.addGeometry(colorBox(1.02, 0.06, 0.68, 0xb08a32, SILO.x + dx, 0.12 + y, SILO.z + dz - 0.6, rot));
  }

  // the market stall: a counter, posts, crates of produce; the awning and the sign are textured
  const M = MARKET;
  const sx = M.x - 1.2, sz = M.z + 1.0;
  st.addGeometry(colorBox(3.6, 0.95, 1.2, 0x8a5a30, sx, 0.475, sz));
  st.addGeometry(colorBox(3.8, 0.08, 1.4, 0xb07a44, sx, 0.97, sz));
  for (const dx of [-1.8, 1.8]) for (const dz of [-0.6, 0.6]) st.addGeometry(colorBox(0.14, 2.6, 0.14, 0x6a4024, sx + dx, 1.3, sz + dz));
  for (const [dx, col] of [[-1.15, 0xff8c2a], [-0.05, 0xf2c94c], [1.05, 0xd94c2e]] as [number, number][]) {
    st.addGeometry(colorBox(0.8, 0.28, 0.6, 0xb78a52, sx + dx, 1.15, sz - 0.1));
    st.addGeometry(colorBox(0.66, 0.12, 0.46, col, sx + dx, 1.33, sz - 0.1));
  }
  st.addGeometry(colorBox(0.7, 0.5, 0.6, 0xa0703c, sx + 2.6, 0.25, sz - 0.6, 0.3));
  st.addGeometry(colorBox(0.7, 0.5, 0.6, 0xa0703c, sx - 2.5, 0.25, sz - 0.4, -0.2));

  // trees round the farm, bushes, rocks, grass and flowers
  const trees = ['nt:CommonTree_1', 'nt:CommonTree_2', 'nt:CommonTree_3', 'nt:CommonTree_4', 'nt:CommonTree_5', 'nt:PineTree_1', 'nt:PineTree_2', 'nt:PineTree_3', 'nt:BirchTree_1', 'nt:BirchTree_2', 'nt:CommonTree_Autumn_1'];
  const clear = (x: number, z: number) => {
    // keep trees off the play area, the buildings and the pond
    if (x > BOUNDS.x0 - 1 && x < BOUNDS.x1 + 1 && z > BOUNDS.z0 - 1 && z < BOUNDS.z1 + 1) return false;
    return true;
  };
  const ring: P2[] = [];
  for (let x = -30; x <= 30; x += 3.1) { ring.push({ x: x + r() * 1.4, z: BOUNDS.z0 - 2.6 - r() * 2.5 }, { x: x + r() * 1.4, z: BOUNDS.z0 - 7 - r() * 3 }); }
  for (let x = -30; x <= 30; x += 3.4) { ring.push({ x: x + r() * 1.4, z: BOUNDS.z1 + 3.2 + r() * 2.5 }, { x: x + r() * 1.4, z: BOUNDS.z1 + 8 + r() * 3 }); }
  for (let z = -20; z <= 20; z += 3.0) { ring.push({ x: BOUNDS.x0 - 2.8 - r() * 2.5, z: z + r() }, { x: BOUNDS.x0 - 7 - r() * 3, z: z + r() }, { x: BOUNDS.x1 + 2.8 + r() * 2.5, z: z + r() }, { x: BOUNDS.x1 + 7 + r() * 3, z: z + r() }); }
  for (const p of ring) if (clear(p.x, p.z)) st.add(trees[Math.floor(r() * trees.length)], p.x, 0, p.z, r() * Math.PI * 2, 1.7 + r() * 0.9);
  // a few trees inside: by the barn and the pond (the ones south of the market stand past the
  // walkable edge, so none hides the farmer from the camera, which looks north)
  for (const [x, z, k] of [[-6.4, -7.4, 0], [5.2, -15.8, 1], [-18.8, 3.2, 2], [-18.6, -5.4, 5], [-9.8, 19.6, 8], [-19.4, 13.2, 3], [6.2, 19.4, 9], [19.8, 12.4, 4], [-6.8, 20.2, 10]] as [number, number, number][]) {
    st.add(trees[k], x, 0, z, r() * Math.PI * 2, 1.8 + r() * 0.5);
  }
  for (const [x, z] of [[-4.6, -7.6], [4.4, -7.4], [-6.6, 6.2], [4.6, 7.2], [3.2, 13.6], [-19.6, -9.4], [19.6, -6.6], [13.2, -15.2]]) st.add(r() < 0.5 ? 'nt:Bush_1' : 'nt:BushBerries_1', x, 0, z, r() * 6, 0.9 + r() * 0.3);
  // the pond's ring of rocks and reeds
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + r() * 0.2;
    const rr = POND.r + 0.15 + r() * 0.35;
    st.add(['nt:Rock_1', 'nt:Rock_2', 'nt:Rock_3', 'nt:Rock_Moss_2', 'nt:Grass_2'][Math.floor(r() * 5)], POND.x + Math.cos(a) * rr, 0, POND.z + Math.sin(a) * rr, r() * 6, 0.7 + r() * 0.6);
  }
  for (const [x, z, rot, s] of [[-9.4, -9.6, 0.4, 1], [-7.2, -9.2, 1.6, 0.9], [20, 4, 0, 1]]) st.add('nt:WoodLog', x, 0, z, rot, s);
  st.add('nt:TreeStump_Moss', -18.4, 0, 9, 0.4, 1.2);
  st.add('nt:TreeStump', 18.8, 0, -9.8, 1.2, 1.1);
  // flowers and tufts where nobody walks
  const free = (x: number, z: number) => !(x > FIELD.x0 - 0.6 && x < FIELD.x1 + 0.6 && z > FIELD.z0 - 0.6 && z < FIELD.z1 + 0.6)
    && !(x > -4.5 && x < 4.5 && z > -17 && z < -7) && Math.hypot(x - POND.x, z - POND.z) > POND.r + 0.8
    && !(Math.abs(x) < 2.4 && z > -8 && z < 9) && !(x > -9 && x < -3 && z > -3 && z < 0.8) && !(x > 0 && x < 10 && Math.abs(z - 2) < 1.6)
    && !(x > -4.5 && x < 3.5 && z > 8 && z < 13.5);
  for (let k = 0; k < 150; k++) {
    const x = BOUNDS.x0 + r() * (BOUNDS.x1 - BOUNDS.x0), z = BOUNDS.z0 + r() * (BOUNDS.z1 - BOUNDS.z0);
    if (!free(x, z)) continue;
    const inPasture = x > PASTURE.x0 && x < PASTURE.x1 && z > PASTURE.z0 && z < PASTURE.z1;
    st.add(inPasture || r() < 0.65 ? (r() < 0.5 ? 'nt:Grass_Short' : 'nt:Grass') : 'nt:Flowers', x, 0, z, r() * 6, 0.7 + r() * 0.5);
  }
  st.build(root);

  // the windmill's sails, turned in the wind
  const pv = bladesPivot('Windmill');
  const blades = new THREE.Mesh(partGeometry('fb:Windmill/blades'), flat());
  blades.castShadow = true;
  const bladesHolder = new THREE.Group();
  bladesHolder.position.set(B.windmill.x, 0, B.windmill.z);
  bladesHolder.rotation.y = B.windmill.rot;
  blades.position.copy(pv.pos);
  bladesHolder.add(blades);
  root.add(bladesHolder);

  // the pond: still water with lily pads
  const water = new THREE.Mesh(new THREE.CircleGeometry(POND.r, 40), new THREE.MeshPhongMaterial({ color: 0x4aa3c8, shininess: 90, specular: 0xbfe8ff, transparent: true, opacity: 0.9 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(POND.x, 0.04, POND.z);
  water.receiveShadow = true;
  root.add(water);
  const lilies = new StaticBatch();
  for (const [dx, dz, s] of [[-1, 0.6, 0.8], [0.9, -0.8, 0.6], [1.3, 1.1, 0.7], [-0.4, -1.5, 0.5]]) lilies.add('nt:Lilypad', POND.x + dx, 0.03, POND.z + dz, r() * 6, s);
  lilies.build(root, { shadows: false });

  // the stall's awning and sign
  const aw = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.9), new THREE.MeshLambertMaterial({ map: awningTexture(), side: THREE.DoubleSide, transparent: true }));
  aw.position.set(sx, 2.75, sz - 0.1);
  aw.rotation.x = -Math.PI / 2 + 0.38;
  aw.castShadow = true;
  root.add(aw);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshLambertMaterial({ map: signTexture(marketLabel), transparent: true }));
  sign.position.set(sx, 3.25, sz - 0.95);
  sign.rotation.x = -0.12;
  root.add(sign);

  // the troughs' contents
  const fill = (c: P2, color: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1, 1.86), matte(color, { flat: true }));
    m.position.set(c.x + 0.25, 0.12, c.z);
    root.add(m);
    return m;
  };
  const feedFill = fill(FEED_TROUGH, 0xe2bf55);
  const waterFill = fill(WATER_TROUGH, 0x4aa3d8);

  return { root, blades, bladesAxis: pv.axis, feedFill, waterFill, water, stallTop: [aw, sign] };
}

/** Sets a trough's fill height from its level (0..1). */
export function setFill(m: THREE.Mesh, level: number): void {
  const h = 0.02 + Math.max(0, Math.min(1, level)) * 0.34;
  m.scale.y = h;
  m.position.y = 0.12 + h / 2;
  m.visible = level > 0.01;
}

// ------------------------------------------------------------------ the light of the day

export interface DayLight { hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight }

const SKY = [
  { t: 0, sky: 0xf2c39a, sun: 0xffb07a, i: 1.4, h: 1.2 },
  { t: 0.18, sky: 0xa9d8f0, sun: 0xfff0d8, i: 2.1, h: 1.6 },
  { t: 0.5, sky: 0x95cdf2, sun: 0xffffff, i: 2.3, h: 1.75 },
  { t: 0.8, sky: 0xb9d2e6, sun: 0xffe2b8, i: 2.0, h: 1.55 },
  { t: 0.93, sky: 0xf0a27c, sun: 0xff9a5c, i: 1.5, h: 1.25 },
  { t: 1, sky: 0x8a7ab0, sun: 0xff8a6a, i: 1.0, h: 1.0 },
];
const _a = new THREE.Color(), _b = new THREE.Color();

/**
 * The day's light at `t` (0 dawn … 1 dusk): the sun swings from east to west and climbs to noon,
 * warm and low at both ends; the sky and fog follow.
 */
export function setDayLight(scene: THREE.Scene, l: DayLight, t: number, focus: THREE.Vector3): void {
  t = Math.max(0, Math.min(1, t));
  let k = 0;
  while (k < SKY.length - 2 && t > SKY[k + 1].t) k++;
  const a = SKY[k], b = SKY[k + 1], u = (t - a.t) / (b.t - a.t || 1);
  _a.setHex(a.sky).lerp(_b.setHex(b.sky), u);
  (scene.background as THREE.Color | null)?.copy(_a);
  scene.fog?.color.copy(_a);
  l.sun.color.setHex(a.sun).lerp(_b.setHex(b.sun), u);
  l.sun.intensity = a.i + (b.i - a.i) * u;
  l.hemi.intensity = a.h + (b.h - a.h) * u;
  l.hemi.color.copy(_a).lerp(_b.setHex(0xffffff), 0.55);
  const az = -1.2 + t * 2.4, el = 0.45 + Math.sin(t * Math.PI) * 0.6;
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), 0.55 * Math.cos(el)).normalize();
  l.sun.target.position.copy(focus);
  l.sun.position.copy(focus).addScaledVector(dir, 40);
}

/** Every plot's centre (for the view). */
export const PLOT_CENTRES = PLOTS;
export const PLOT_HALF = PLOT_SIZE / 2;
