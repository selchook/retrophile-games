// The biathlon stadium on a crisp, clear morning: a flat stadium floor with the laser range (ten
// numbered lanes, their blue mats, the target line 26 m away under a banner, a snow berm in front
// of it and the hill rising behind it as the backstop, wind flags on tall poles), the groomed lap
// round it (a climb on the east side past benches of spectators, a rolling crest along the back,
// a descent on the west side), the penalty loop beside the range, the finish lane in front of two
// stands with its arch and boards, course markers along every trail, a wax-cabin village and a
// team tent camp to the west, cabins to the east, rocks, snowmen and a ring of snowy pines.
// Everything stands on the ground mesh through the venue's Placer (the ground check walks it).
// The target plates: five black discs each, and a white flap that rises over a disc when it is
// hit (instanced, two draw calls for all ten lanes).
import { THREE } from '@core/three';
import { t } from '@core';
import { batchBoxes, box, canvasTex, lambert, mesh, prop, type Placement } from './look';
import { Bake, cabin, benchRow, rockPile, pine } from './scenery';
import { GridGround, Placer, rectPts, type GroundFn } from './ground';
import {
  Crowd, MOODS, asGround, bannerTex, boards, fitText, flagRow, forest, mountains, seeded, snowTex, stand, standProp, corduroy,
  type VenueBase,
} from './venue';
import {
  LANES, laneX, MAT_Z, TARGET_Z, PLATE_Y, CORRIDOR_Z, FINISH_X, FINISH_Z, DISC_X, DISC_R, START,
  Path, rangeH, lapPoints, penaltyPoints, finishPoints, type P2,
} from './biathlon';

// ------------------------------------------------------------------ the target plates

/** The ten lanes' target plates: black discs and the white flaps that cover them when hit. */
export class Plates {
  private discs: THREE.InstancedMesh;
  private flaps: THREE.InstancedMesh;
  /** Per lane: the discs' radius (prone or standing), each flap's rise (0..1) and whether it is up. */
  private size: number[] = [];
  private rise: number[][] = [];
  private up: boolean[][] = [];
  private m = new THREE.Matrix4();
  private dirty = true;

  constructor(g: THREE.Group) {
    const circle = new THREE.CircleGeometry(1, 28);
    const n = LANES * DISC_X.length;
    this.discs = new THREE.InstancedMesh(circle, lambert(0x0c111c), n);
    // the flaps unlit, so a hit reads bright white on the plate in any light
    this.flaps = new THREE.InstancedMesh(circle.clone(), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    for (const im of [this.discs, this.flaps]) {
      im.userData.ownMaterial = true;
      im.castShadow = false;
      im.receiveShadow = false;
      im.frustumCulled = false;
      g.add(im);
    }
    for (let i = 0; i < LANES; i++) {
      this.size.push(DISC_R[0]);
      this.rise.push(DISC_X.map(() => 0));
      this.up.push(DISC_X.map(() => false));
    }
    this.update(0);
  }

  /** The middle of lane i's plate (venue coordinates). */
  center(i: number): THREE.Vector3 {
    return new THREE.Vector3(laneX(i), PLATE_Y, TARGET_Z);
  }

  /** Lane i's plate for a new bout: every disc open, the prone (small) or standing size. */
  reset(i: number, standing: boolean): void {
    this.size[i] = DISC_R[standing ? 1 : 0];
    for (let k = 0; k < DISC_X.length; k++) { this.up[i][k] = false; this.rise[i][k] = 0; }
    this.dirty = true;
  }

  /** Every lane at once (the start). */
  resetAll(standing = false): void {
    for (let i = 0; i < LANES; i++) this.reset(i, standing);
  }

  /** Disc k of lane i is hit: its flap rises over it. Returns false when it was already closed. */
  hit(i: number, k: number): boolean {
    if (this.up[i][k]) return false;
    this.up[i][k] = true;
    this.dirty = true;
    return true;
  }

  isHit(i: number, k: number): boolean {
    return this.up[i][k];
  }

  /** The discs of lane i closed, as a bit mask (the online state). */
  mask(i: number): number {
    return this.up[i].reduce((m, u, k) => (u ? m | (1 << k) : m), 0);
  }

  /** Sets lane i's closed discs from a mask (the online opponent's plate). */
  setMask(i: number, mask: number, standing: boolean): void {
    const r = DISC_R[standing ? 1 : 0];
    if (r !== this.size[i]) { this.size[i] = r; this.dirty = true; }
    for (let k = 0; k < DISC_X.length; k++) {
      const on = (mask & (1 << k)) !== 0;
      if (on !== this.up[i][k]) {
        this.up[i][k] = on;
        if (!on) this.rise[i][k] = 0;
        this.dirty = true;
      }
    }
  }

  /** The flaps rise quickly with a little overshoot. */
  update(dt: number): void {
    for (let i = 0; i < LANES; i++) {
      for (let k = 0; k < DISC_X.length; k++) {
        const want = this.up[i][k] ? 1 : 0, r = this.rise[i][k];
        if (r !== want) {
          this.rise[i][k] = want ? Math.min(1, r + dt * 9) : 0;
          this.dirty = true;
        }
      }
    }
    if (!this.dirty) return;
    this.dirty = false;
    const m = this.m;
    for (let i = 0; i < LANES; i++) {
      const r = this.size[i], x0 = laneX(i);
      for (let k = 0; k < DISC_X.length; k++) {
        const n = i * DISC_X.length + k, x = x0 + DISC_X[k];
        this.discs.setMatrixAt(n, m.makeScale(r, r, 1).setPosition(x, PLATE_Y, TARGET_Z + 0.012));
        // the flap: a white disc a little bigger than the black one, rising from below it
        const f = this.rise[i][k], e = f < 1 ? 1 - (1 - f) * (1 - f) : 1;
        const fr = r * 1.12;
        const sy = Math.max(0.0001, fr * e);
        this.flaps.setMatrixAt(n, m.makeScale(fr, sy, 1).setPosition(x, PLATE_Y - fr + sy, TARGET_Z + 0.02));
      }
    }
    this.discs.instanceMatrix.needsUpdate = true;
    this.flaps.instanceMatrix.needsUpdate = true;
  }
}

/** The wind flags over the range: small pennants on tall poles that flutter. */
class WindFlags {
  private flags: { m: THREE.Mesh; ph: number }[] = [];

  constructor(g: THREE.Group, placer: Placer, at: P2[]) {
    const cloth = [lambert(0xe8453c, { side: THREE.DoubleSide }), lambert(0xffc233, { side: THREE.DoubleSide })];
    at.forEach(([x, z], i) => {
      const h = 3.8;
      const y = placer.post('windflag', x, z, 0.05, h, 0.15);
      g.add(box(0.06, h + 0.15, 0.06, 0xdfe6f0, x, y + (h + 0.15) / 2, z, 'cast'));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.18, 0, 0, -0.18, 0, 0.75, 0, 0], 3));
      geo.computeVertexNormals();
      const m = mesh(geo, cloth[i % 2], 'cast');
      m.position.set(x, y + h - 0.2, z);
      g.add(m);
      this.flags.push({ m, ph: i * 1.7 });
    });
  }

  /** The breeze: from the west, gusting. */
  update(time: number): void {
    for (const f of this.flags) {
      const gust = Math.sin(time * 0.7 + f.ph) * 0.35 + Math.sin(time * 4.3 + f.ph * 2) * 0.12;
      f.m.rotation.y = -0.2 + gust;
      f.m.rotation.z = -0.12 + Math.sin(time * 6 + f.ph) * 0.05;
    }
  }
}

export interface Range extends VenueBase {
  /** The snow as drawn (the trails and the athletes follow it). */
  ground: GroundFn;
  plates: Plates;
  /** Flutters the wind flags (every frame). */
  wave(time: number): void;
}

// ------------------------------------------------------------------ building it

/** A groomed ribbon along a path, `w` wide, just over the snow under it. */
function ribbon(g: THREE.Group, path: Path, w: number, ground: GroundFn, lift: number, from = 0, to = path.len): void {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const J = 4;
  let rows = 0;
  for (let s = from; s <= to + 0.01; s += 1, rows++) {
    const p = path.at(Math.min(s, to));
    const nx = -Math.sin(p.a), nz = Math.cos(p.a);
    for (let j = 0; j <= J; j++) {
      const o = (j / J - 0.5) * w;
      const x = p.x + nx * o, z = p.z + nz * o;
      pos.push(x, ground(x, z) + lift, z);
      uv.push(s / 8, (o + w / 2) / 8);
    }
  }
  for (let r = 0; r < rows - 1; r++) for (let j = 0; j < J; j++) {
    const a = r * (J + 1) + j, b = a + 1, c = a + J + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const tex = corduroy().clone();
  tex.needsUpdate = true;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  g.add(mesh(geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), 'receive'));
}

/** The lane numbers 1–10 on one strip (white on navy), for the target signs and the mats. */
function laneNumbers(): THREE.Texture {
  return canvasTex('lanenums', 1280, 128, (c) => {
    for (let i = 0; i < LANES; i++) {
      c.fillStyle = '#16325c';
      c.fillRect(i * 128, 0, 128, 128);
      c.fillStyle = '#ffd23f';
      c.fillRect(i * 128, 118, 128, 10);
      c.fillStyle = '#ffffff';
      fitText(c, String(i + 1), i * 128 + 64, 62, 92, 112);
    }
  });
}

/** One plane per lane cut from the number strip, merged: w × h, standing (facing +z) or lying flat. */
function numberSigns(g: THREE.Group, at: { x: number; y: number; z: number }[], w: number, h: number, flat: boolean): void {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  at.forEach((p, i) => {
    const u0 = i / LANES, u1 = (i + 1) / LANES, b = i * 4;
    if (flat) pos.push(p.x - w / 2, p.y, p.z + h / 2, p.x + w / 2, p.y, p.z + h / 2, p.x - w / 2, p.y, p.z - h / 2, p.x + w / 2, p.y, p.z - h / 2);
    else pos.push(p.x - w / 2, p.y - h / 2, p.z, p.x + w / 2, p.y - h / 2, p.z, p.x - w / 2, p.y + h / 2, p.z, p.x + w / 2, p.y + h / 2, p.z);
    uv.push(u0, 0, u1, 0, u0, 1, u1, 1);
    idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  g.add(mesh(geo, new THREE.MeshLambertMaterial({ map: laneNumbers(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 'none'));
}

export function buildRange(cup: string): Range {
  const mood = MOODS.crisp;
  const rnd = seeded(211);
  const g = new THREE.Group();
  const crowds: Crowd[] = [];
  // ---- the terrain: fine over the stadium and the lap, coarse beyond
  const xs: number[] = [], zs: number[] = [];
  for (let x = -176; x <= 176.01; x += Math.abs(x) < 64 ? 2 : 8) xs.push(x);
  for (let z = -184; z <= 168.01; z += z > -66 && z < 50 ? 2 : 8) zs.push(z);
  const geo = new THREE.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uvs = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let k = 0; k < pos.count; k++) {
    const x = xs[k % xs.length], z = zs[Math.floor(k / xs.length)];
    pos.setXYZ(k, x, rangeH(x, z), z);
    uvs.setXY(k, x / 10, z / 10);
  }
  geo.computeVertexNormals();
  const st = snowTex().clone();
  st.needsUpdate = true;
  st.wrapS = st.wrapT = THREE.RepeatWrapping;
  g.add(asGround(mesh(geo, new THREE.MeshLambertMaterial({ map: st, side: THREE.DoubleSide }), 'receive')));
  const ground = GridGround.fromGeometry(geo, xs.length, zs.length);
  const gy = ground.y;
  const placer = new Placer(gy);

  // ---- the trails: the stadium floor (the range, the corridor), the lap, the penalty loop, the finish lane
  const floor = mesh(new THREE.PlaneGeometry(56, 14.5), new THREE.MeshLambertMaterial({ map: (() => { const c = corduroy().clone(); c.needsUpdate = true; c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(7, 1.8); return c; })(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 'receive');
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.025, 2.6 + 14.5 / 2);
  g.add(floor);
  const lap = new Path(lapPoints(), gy), pen = new Path(penaltyPoints(), gy), fin = new Path(finishPoints(), gy);
  ribbon(g, lap, 7, gy, 0.05);
  ribbon(g, pen, 4.6, gy, 0.065);
  ribbon(g, fin, 7, gy, 0.08);
  // the start line across the corridor and the finish line across the finish lane
  const startTex = canvasTex('startline', 32, 256, (c) => { c.fillStyle = '#e8453c'; c.fillRect(0, 0, 32, 256); });
  const finishTex = canvasTex('finishline', 64, 256, (c) => {
    for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#16325c' : '#ffffff'; c.fillRect(j * 16, i * 16, 16, 16); }
  });
  for (const [x, z, tex, w, l] of [[START[0] + 1.2, CORRIDOR_Z, startTex, 0.25, 7], [FINISH_X, FINISH_Z, finishTex, 0.6, 7.2]] as const) {
    const m = mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95, depthWrite: false }), 'none');
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, gy(x, z) + 0.1, z);
    g.add(m);
  }
  // where the dressing must not stand: every trail, the range, the stands
  const keep: P2[] = [];
  for (const p of [lap, pen, fin]) for (let k = 0; k < p.x.length; k += 4) keep.push([p.x[k], p.z[k]]);
  const clear = (x: number, z: number, r: number): boolean => {
    if (x > -30 && x < 30 && z > -27 && z < 18) return false;
    if (x > -38 && x < 38 && z > 26 && z < 46) return false;
    for (const [px, pz] of keep) if ((px - x) ** 2 + (pz - z) ** 2 < (r + 3.6) ** 2) return false;
    return true;
  };

  // ---- the range: mats, lane rails, the target line, the berm, the banner, wind flags
  const matTop = 0.025 + 0.05;
  for (let i = 0; i < LANES; i++) {
    const x = laneX(i);
    g.add(box(1.7, 0.05, 2.9, 0x2f62c8, x, 0.025 + 0.025, MAT_Z + 0.1, 'receive'));
    g.add(box(1.5, 0.012, 0.08, 0xffffff, x, matTop + 0.004, MAT_Z - 1.2, 'none'));
    placer.rec('mat', 0.025, 0.05, rectPts(x, MAT_Z + 0.1, 1.7, 2.9, 0), 0.05);
  }
  numberSigns(g, Array.from({ length: LANES }, (_, i) => ({ x: laneX(i), y: matTop + 0.006, z: MAT_Z - 0.85 })), 0.42, 0.42, true);
  // low rails between the lanes, red and white
  for (let i = 0; i <= LANES; i++) {
    const x = laneX(i) - 1.35;
    g.add(box(0.07, 0.22, 2.6, i % 2 ? 0xe8453c : 0xffffff, x, 0.11 - 0.04, MAT_Z + 0.05, 'cast'));
    placer.rec('rail', -0.04, 0.22, rectPts(x, MAT_Z + 0.05, 0.07, 2.6, 0), 0.06);
  }
  // the target line: a navy frame on posts, the plates on its face, the lane numbers over them,
  // the cup's banner on a beam above, and a snow berm in front hiding the posts
  const tz = TARGET_Z, half = (LANES * 2.7) / 2 + 0.6;
  g.add(box(half * 2, 0.36, 0.22, 0x16325c, 0, 0.42, tz - 0.12, 'both'));
  for (let i = 0; i < LANES; i++) {
    const x = laneX(i);
    g.add(box(1.28, 0.5, 0.14, 0x16325c, x, PLATE_Y, tz - 0.08, 'both'));
  }
  // the plates' faces: pale grey-blue, unlit (so the white flaps stand out on them)
  const face = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.14, 0.36), new THREE.MeshBasicMaterial({ color: 0xc9d3df }), LANES);
  face.userData.ownMaterial = true;
  for (let i = 0; i < LANES; i++) face.setMatrixAt(i, new THREE.Matrix4().makeTranslation(laneX(i), PLATE_Y, tz + 0.005));
  g.add(face);
  numberSigns(g, Array.from({ length: LANES }, (_, i) => ({ x: laneX(i), y: PLATE_Y + 0.47, z: tz + 0.005 })), 0.36, 0.36, false);
  for (let i = 0; i < LANES; i++) g.add(box(0.4, 0.4, 0.06, 0x16325c, laneX(i), PLATE_Y + 0.47, tz - 0.035, 'cast'));
  for (let x = -half; x <= half + 0.01; x += (half * 2) / 6) {
    const y = placer.post('targetPost', x, tz - 0.2, 0.08, 2.2, 0.2);
    g.add(box(0.16, 2.2 - y + 0.2, 0.16, 0x2b3a5c, x, (y + 2.2) / 2, tz - 0.25, 'cast'));
  }
  const bannerMat = new THREE.MeshLambertMaterial({ map: bannerTex('rangebanner', cup, 1024, 64) });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 0.6, 0.62, 0.16), [lambert(0x16325c), lambert(0x16325c), lambert(0x16325c), lambert(0x16325c), bannerMat, lambert(0x16325c)]);
  beam.position.set(0, 2.05, tz - 0.25);
  beam.castShadow = true;
  beam.userData.ownMaterial = true;
  g.add(beam);
  g.add(box(half * 2 + 1.2, 0.5, 1.1, 0xf2f6fb, 0, 0.25 - 0.1, tz + 1.05, 'receive'));
  placer.rec('berm', -0.1, 0.5, rectPts(0, tz + 1.05, half * 2 + 1.2, 1.1, 0), 0.12);
  const plates = new Plates(g);
  const flags = new WindFlags(g, placer, [[-15.5, -4], [15.5, -4], [-15.5, -14], [15.5, -14], [-6.75, -9], [6.75, -9], [0, -16]]);

  // ---- the penalty loop's sign, the finish arch, the stands, the boards, the course markers
  const penTex = canvasTex('pensign:' + t('penaltyLoop'), 512, 96, (c) => {
    c.fillStyle = '#e8453c'; c.fillRect(0, 0, 512, 96);
    c.fillStyle = '#ffffff'; c.fillRect(0, 86, 512, 10);
    fitText(c, t('penaltyLoop'), 256, 48, 58, 480);
  });
  const sx = 27.5, sz = 0.5;
  const sy = placer.post('signPost', sx, sz, 0.08, 2.4, 0.1);
  g.add(box(0.12, 2.5 - sy, 0.12, 0xdfe6f0, sx, (sy + 2.5) / 2, sz, 'cast'));
  const sign = mesh(new THREE.PlaneGeometry(2.6, 0.5), new THREE.MeshLambertMaterial({ map: penTex, side: THREE.DoubleSide }), 'cast');
  sign.position.set(sx, 2.35, sz);
  sign.rotation.y = -Math.PI / 2;
  g.add(sign);
  // the finish: banner towers on both sides of the lane and the arch between them
  let towerTop = Infinity;
  for (const s of [-1, 1]) towerTop = Math.min(towerTop, standProp(g, placer, prop(s > 0 ? 'towerRed' : 'towerGreen', 6, FINISH_X, FINISH_Z + s * 5.0, Math.PI / 2), 'tower') + 1.25 * 6);
  const red = lambert(0xe8453c), finMat = new THREE.MeshLambertMaterial({ map: bannerTex('rangefinish', cup, 512, 64, '#e8453c') });
  const arch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.4, 10.6), [finMat, finMat, red, red, red, red]);
  arch.castShadow = true;
  arch.userData.ownMaterial = true;
  arch.position.set(FINISH_X, towerTop - 0.75, FINISH_Z);
  g.add(arch);
  // two stands along the finish lane, the crowd looking south at the stadium
  for (const [x0, x1] of [[-38, -16], [-4, 34]]) {
    const seats = stand(g, x0, x1, FINISH_Z + 4.4, 7, 1, 0, 0.78, placer);
    crowds.push(new Crowd(g, seats, Math.PI));
  }
  for (const [x0, x1] of [[-38, FINISH_X - 3], [FINISH_X + 3, 36]]) boards(g, x0, x1, FINISH_Z + 3.9, cup, gy, -1, placer);
  for (const [x0, x1] of [[-30, FINISH_X - 3], [FINISH_X + 3, 22]]) boards(g, x0, x1, FINISH_Z - 3.9, cup, gy, 1, placer);
  flagRow(g, placer, [-26, -16, -6, 4, 14], FINISH_Z - 5.4, 3.2, Math.PI / 2);
  // course markers: a little flag on a stick at both edges of the lap and the finish lane
  const sticks: { x: number; y: number; z: number; c: number }[] = [];
  for (const [p, w] of [[lap, 7], [fin, 7]] as const) {
    for (let s = 6; s < p.len - 4; s += 9) {
      const q = p.at(s);
      if (q.x > -30 && q.x < 30 && q.z > 2 && q.z < 18) continue;
      for (const side of [-1, 1]) {
        const x = q.x - Math.sin(q.a) * side * (w / 2 + 0.5), z = q.z + Math.cos(q.a) * side * (w / 2 + 0.5);
        if (x > FINISH_X - 6 && x < FINISH_X + 6 && z > FINISH_Z - 6) continue;
        const y = placer.post('marker', x, z, 0.03, 1.25, 0.12);
        sticks.push({ x, y, z, c: side > 0 ? 0xe8453c : 0x2f62c8 });
      }
    }
  }
  const stickMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 1.25, 0.045), lambert(0xf4f6fa), sticks.length);
  const flagMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.24, 0.34), lambert(0xffffff), sticks.length);
  const mm = new THREE.Matrix4(), cc = new THREE.Color();
  sticks.forEach((k, i) => {
    stickMesh.setMatrixAt(i, mm.makeTranslation(k.x, k.y + 0.625, k.z));
    flagMesh.setMatrixAt(i, mm.makeTranslation(k.x, k.y + 1.1, k.z + 0.17));
    flagMesh.setColorAt(i, cc.setHex(k.c));
  });
  for (const im of [stickMesh, flagMesh]) { im.userData.ownMaterial = true; im.castShadow = true; g.add(im); }

  // ---- the dressing (one mesh): spectators' benches on the climbs, villages, a tent camp, rocks
  const b = new Bake(placer);
  // benches and lanterns beside the climb (east) and the descent (west), facing the trail
  benchRow(b, 52.5, -26, -Math.PI / 2, 6, 4.2, true, 1.6);
  benchRow(b, -52.5, -26, Math.PI / 2, 5, 4.2, true, 1.6);
  // a standing crowd on the crest behind the range, looking down at the stadium
  const fans: { x: number; y: number; z: number }[] = [];
  for (let k = 0; k < 46; k++) {
    const x = -34 + (k % 23) * 3 + rnd() * 1.4, z = -52.5 - Math.floor(k / 23) * 1.6 - rnd() * 0.6;
    const y = Math.min(gy(x - 0.25, z), gy(x + 0.25, z), gy(x, z - 0.2), gy(x, z + 0.2)) - 0.03;
    fans.push({ x, y, z });
    placer.rec('spectator', y, 1.1, [[x, z]], 0.06);
  }
  crowds.push(new Crowd(g, fans, 0));
  for (const x of [-38, -20, 0, 20, 38]) b.put('lamp', x, -55.5, 0, 2.3);
  // the wax-cabin village west of the stadium, and a team tent camp beside it
  const cabins: [number, number, number, number, number][] = [[-64, 6, -Math.PI / 2, 3, 1], [-66, 22, -Math.PI / 2, 2, 1], [-70, -10, -Math.PI / 2, 2, 2], [64, 30, Math.PI / 2, 2, 1], [70, 14, Math.PI / 2, 2, 1]];
  cabins.forEach(([x, z, r, w, d], k) => cabin(b, x, z, r, 3.1, w, d, 900 + k));
  for (let k = 0; k < 4; k++) {
    const x = -58 + (k % 2) * 6, z = 34 + Math.floor(k / 2) * 6.5;
    b.put('fTent', x, z, Math.PI / 2 + (k % 2) * 0.3, 2.6, { snow: 0.55, cool: 0.3, tint: [0xff8a80, 0x9ec5ff, 0xffe08a, 0xb8f0c8][k] });
  }
  b.put('fFlag', -50, 30, 0.4, 2.6, { cool: 0.2 });
  b.put('sledL', -60, 14, 0.4, 2.4);
  b.put('snowmanH', -40, 40, 0.9, 2.4);
  b.put('snowmanH', 40.5, 40, -0.8, 2.2);
  b.put('deer', 82, -64, -0.7, 2.6);
  b.put('deer', -88, -58, 0.6, 2.8);
  for (const [x, z] of [[-60, 40], [60, 42], [72, 26], [-72, 26]] as const) b.put('cfence', x, z, Math.PI / 2, 3);
  for (const [x, z, s, k] of [[58, -42, 2.4, 1], [-58, -40, 2.6, 2], [62, 4, 2.0, 3], [-62, -20, 2.2, 4], [30, -62, 2.6, 5], [-30, -64, 2.4, 6]] as const) {
    if (clear(x, z, s * 2)) rockPile(b, x, z, s, 300 + k, k % 2 === 0);
  }
  for (let k = 0; k < 70; k++) {
    const a = rnd() * Math.PI * 2, r = 62 + rnd() * 70;
    const x = Math.cos(a) * r * 1.1, z = Math.sin(a) * r - 6;
    if (!clear(x, z, 4)) continue;
    pine(b, x, z, 5 + rnd() * 3, k);
  }
  b.build(g);
  // the forest round the valley
  const trees: Placement[] = [];
  for (let k = 0; k < 260; k++) {
    const a = rnd() * Math.PI * 2, r = 72 + rnd() * 110;
    const x = Math.cos(a) * r * 1.15, z = Math.sin(a) * r - 10;
    if (!clear(x, z, 4) || (x < -48 && x > -80 && z > -18 && z < 46) || (x > 54 && x < 80 && z > 6 && z < 40)) continue;
    trees.push({ x, z, s: 7 + rnd() * 5, r: rnd() * 6 });
  }
  // a few pines on the backstop behind the targets
  for (let k = 0; k < 12; k++) {
    const x = -26 + k * 4.6 + rnd() * 1.5, z = -31 - rnd() * 3;
    trees.push({ x, z, s: 5.5 + rnd() * 2.5, r: rnd() * 6 });
  }
  forest(g, placer, trees);
  mountains(g, 0, -30, 0, 53, mood);
  batchBoxes(g);
  return {
    group: g, crowds, mood, placer, name: 'range', ground: gy, plates,
    wave: (time: number) => { flags.update(time); },
  };
}
