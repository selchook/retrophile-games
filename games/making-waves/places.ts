// The three harbours. Each builds the land round (and inside) an event's loop, dresses it with models
// and sets the light, the sky and the sea. Land is made here: low, faceted islands whose outline
// follows the course, so there is always shore beside the water and never land in it.
import { THREE, miniKey, type World3D } from '@core/three';
import type { Course } from './course';
import { Scenery, at as matAt, bounds } from './kit';
import { frozen } from './people';
import { Sea, clouds, skyDome, MAP_R, type SeaLook } from './sea';
import { HARBOURS, RIVALS, clamp, lerp, seeded, type HarbourId } from './defs';

export interface Look extends SeaLook {
  light: { sky: number; ground: number; ambient: number; sun: number; intensity: number };
  cloud: [number, number]; fog: [number, number];
  sand: number; grass: number; grass2: number; rock: number;
  moon?: boolean;
}
export const LOOKS: Record<HarbourId, Look> = {
  sunny: {
    deep: 0x0b7fc4, mid: 0x17a6d8, shallow: 0x5fe3d6, foam: 0xffffff, low: 0xc6ecff, high: 0x3d9df0, glow: 0xfff3c4, sun: [-0.55, 0.62, 0.5], glint: 1,
    light: { sky: 0xe6f6ff, ground: 0xc9b48a, ambient: 1.9, sun: 0xfff1d0, intensity: 2.5 }, cloud: [0xffffff, 0xbfdcf2], fog: [150, 430],
    sand: 0xf5d9a0, grass: 0x6cc24a, grass2: 0x4fa83c, rock: 0xc79a6b,
  },
  port: {
    deep: 0x1f6f8f, mid: 0x2f93a8, shallow: 0x74c9bf, foam: 0xf6fbf6, low: 0xf6dcc0, high: 0x86b7cf, glow: 0xffdf9e, sun: [0.6, 0.42, 0.45], glint: 0.9,
    light: { sky: 0xfff0dd, ground: 0x8a8f90, ambient: 1.85, sun: 0xffdfae, intensity: 2.4 }, cloud: [0xfff4e4, 0xd9c6bd], fog: [120, 390],
    sand: 0xb9b4a6, grass: 0x8aa05a, grass2: 0x728a4c, rock: 0x8f8d88,
  },
  fjord: {
    deep: 0x1b2c78, mid: 0x3a4fa8, shallow: 0x6d8fe0, foam: 0xe9ecff, low: 0xff9d7a, high: 0x33307e, glow: 0xffd9a0, sun: [-0.35, 0.2, 0.85], glint: 1.2,
    light: { sky: 0xb7a8ff, ground: 0x5a4a78, ambient: 1.9, sun: 0xffb27a, intensity: 2.3 }, cloud: [0xffc3a6, 0x8b6bb0], fog: [140, 420],
    sand: 0x9a8fb0, grass: 0x3f8a76, grass2: 0x2f6f6a, rock: 0x6f6796, moon: true,
  },
};

interface Isle { x: number; z: number; r: (a: number) => number; max: number; h: number; kind: 'sand' | 'quay' | 'peak' | 'wood' }

export interface Place {
  look: Look;
  sea: Sea;
  update(dt: number, t: number, cam: THREE.Vector3): void;
}

export function buildPlace(world: World3D, id: HarbourId, course: Course): Place {
  const look = LOOKS[id], scene = world.scene, rnd = seeded(course.kind.length * 97 + HARBOURS.findIndex((h) => h.id === id) * 31 + 5);
  const waves = HARBOURS.find((h) => h.id === id)!.waves * (course.kind === 'wake' ? 0.55 : 1);
  scene.fog = new THREE.Fog(look.low, look.fog[0], look.fog[1]);
  const l = look.light;
  world.addLights({ sky: l.sky, ground: l.ground, ambient: l.ambient, sun: l.sun, intensity: l.intensity, dir: [look.sun[0], Math.max(look.sun[1], 0.45), look.sun[2]], extent: 26 });

  // ---- the land: one island inside the loop, others all round it
  const isles: Isle[] = [];
  const keep = course.half + (id === 'port' ? 9 : 11);
  const inner: number[] = [];
  const A = 72;
  for (let i = 0; i < A; i++) {
    const a = (i / A) * Math.PI * 2;
    let r = 4;
    while (r < 200 && course.dist(Math.sin(a) * r, Math.cos(a) * r) > keep) r += 1.5;
    inner.push(r);
  }
  const wob = (k: number): number => 1 - 0.07 * (1 + Math.sin(k * 5 + 1)) * 0.5 - 0.05 * (1 + Math.sin(k * 9)) * 0.5;
  const at = (a: number): number => { const f = (((a / (Math.PI * 2)) % 1) + 1) % 1 * A, i = Math.floor(f); return lerp(inner[i % A], inner[(i + 1) % A], f - i) * wob(a); };
  const most = Math.max(...inner);
  if (most > 12) isles.push({ x: 0, z: 0, r: at, max: most, h: id === 'fjord' ? 20 : id === 'port' ? 1.5 : 8, kind: id === 'port' ? 'quay' : id === 'fjord' ? 'peak' : 'sand' });
  let tries = 0;
  const want = id === 'fjord' ? 13 : 11;
  while (isles.length < want && tries++ < 700) {
    const a = rnd() * Math.PI * 2, R = 60 + rnd() * 190, r = 13 + rnd() * (R > 170 ? 40 : 18);
    const x = Math.sin(a) * R, z = Math.cos(a) * R;
    if (course.dist(x, z) < course.half + r * 1.25 + 8) continue;
    if (Math.hypot(x, z) < most + r) continue;
    if (isles.some((q) => Math.hypot(q.x - x, q.z - z) < (q.max + r) * 1.15 + 6)) continue;
    const p1 = rnd() * 6, p2 = rnd() * 6;
    const kind = id === 'fjord' ? 'peak' : id === 'port' ? (rnd() < 0.7 ? 'quay' : 'wood') : 'sand';
    isles.push({ x, z, r: (q) => r * (1 + 0.14 * Math.sin(q * 2 + p1) + 0.1 * Math.sin(q * 3 + p2)), max: r * 1.24, h: kind === 'peak' ? r * (0.8 + rnd() * 0.7) : kind === 'quay' ? 1.5 : r * 0.28 + 1.4, kind });
  }
  const height = (q: Isle, x: number, z: number): number => {
    const dx = x - q.x, dz = z - q.z, a = Math.atan2(dx, dz), k = Math.hypot(dx, dz) / q.r(a);
    return rise(q, k, a);
  };
  scene.add(landMesh(isles, look, rnd));

  // ---- what stands on it
  const sc = new Scenery();
  const onLand = (q: Isle, k0: number, k1: number): { x: number; z: number; y: number; a: number } => {
    const a = rnd() * Math.PI * 2, k = lerp(k0, k1, Math.sqrt(rnd())), r = q.r(a) * k, x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r;
    return { x, z, y: rise(q, k, a), a };
  };
  const cell = new Map<string, boolean>();
  const free = (x: number, z: number, g: number): boolean => { const k = `${Math.round(x / g)},${Math.round(z / g)}`; if (cell.has(k)) return false; cell.set(k, true); return true; };
  const glow: { x: number; y: number; z: number; c: number; s: number }[] = [];

  for (const q of isles) {
    const area = q.max * q.max;
    if (q.kind === 'sand') {
      for (let i = 0; i < Math.min(46, 6 + area / 34); i++) {
        const p = onLand(q, 0.3, 0.86);
        if (!free(p.x, p.z, 4)) continue;
        const n = rnd();
        if (n < 0.62) sc.put(`pirate-kit/${['palm-bend', 'palm-detailed-bend', 'palm-straight'][Math.floor(rnd() * 3)]}`, p.x, p.y - 0.15, p.z, rnd() * 6.3, 1.25 + rnd() * 0.7);
        else if (n < 0.78) sc.put(`pirate-kit/rocks-sand-${rnd() < 0.5 ? 'a' : 'b'}`, p.x, p.y - 0.4, p.z, rnd() * 6.3, 0.7 + rnd() * 0.8);
        else sc.put('nature-kit/plant_bushlarge', p.x, p.y - 0.1, p.z, rnd() * 6.3, 3 + rnd() * 2.5);
      }
      // a holiday village on the big islands
      if (q.max > 26) for (let i = 0; i < 8; i++) {
        const p = onLand(q, 0.2, 0.62);
        if (!free(p.x, p.z, 11)) continue;
        sc.put(`city-kit-suburban/building-type-${['a', 'c', 'k'][Math.floor(rnd() * 3)]}`, p.x, p.y - 0.4, p.z, Math.atan2(p.x - q.x, p.z - q.z), 5.2);
      }
    } else if (q.kind === 'quay') {
      const n = Math.min(30, 5 + area / 45);
      for (let i = 0; i < n; i++) {
        const p = onLand(q, 0, 0.8);
        if (!free(p.x, p.z, 9)) continue;
        const rot = Math.floor(rnd() * 4) * (Math.PI / 2) + (q.max < 40 ? 0.3 : 0), w = rnd();
        if (w < 0.58) {
          for (let c = 0; c < 3; c++) for (let hgt = 0; hgt < 1 + Math.floor(rnd() * 3.4); hgt++) {
            const nme = `cargo-container-${'abc'[Math.floor(rnd() * 3)]}`, b = bounds(nme), ch = (b.max.y - b.min.y) * 1.7, cw = (b.max.x - b.min.x) * 1.7 + 0.15;
            sc.put(nme, p.x + Math.cos(rot) * (c - 1) * cw, p.y + hgt * ch, p.z - Math.sin(rot) * (c - 1) * cw, rot, 1.7);
          }
        } else if (w < 0.82) sc.put(`city-kit-industrial/building-${['a', 'g', 's'][Math.floor(rnd() * 3)]}`, p.x, p.y, p.z, rot, 5.4);
        else if (w < 0.92) sc.put('city-kit-industrial/chimney-medium', p.x, p.y, p.z, rot, 6);
        else crane(sc, p.x, p.y, p.z, p.a);
      }
      // a crane at the water's edge of every quay
      const p = onLand(q, 0.8, 0.8);
      crane(sc, p.x, p.y, p.z, p.a);
    } else if (q.kind === 'wood') {
      for (let i = 0; i < Math.min(36, area / 14); i++) {
        const p = onLand(q, 0, 0.8);
        if (!free(p.x, p.z, 3.6)) continue;
        sc.put('nature-kit/tree_pinerounda', p.x, p.y - 0.2, p.z, rnd() * 6.3, 4 + rnd() * 2.5);
      }
    } else {
      for (let i = 0; i < Math.min(64, 10 + area / 20); i++) {
        const p = onLand(q, 0.28, 0.9);
        if (!free(p.x, p.z, 3.4) || p.y > q.h * 0.72) continue;
        if (rnd() < 0.82) sc.put(`nature-kit/tree_pinetall${rnd() < 0.5 ? 'a' : 'b'}_detailed`, p.x, p.y - 0.5, p.z, rnd() * 6.3, 4.4 + rnd() * 3);
        else sc.put(`pirate-kit/rocks-${rnd() < 0.5 ? 'a' : 'b'}`, p.x, p.y - 0.7, p.z, rnd() * 6.3, 0.7 + rnd() * 0.7);
      }
      if (q.max > 20) for (let i = 0; i < 6; i++) {
        const p = onLand(q, 0.72, 0.86);
        if (!free(p.x, p.z, 10) || p.y > 7) continue;
        sc.put(`city-kit-suburban/building-type-${['a', 'c', 'k'][Math.floor(rnd() * 3)]}`, p.x, p.y - 0.6, p.z, Math.atan2(p.x - q.x, p.z - q.z), 4.6);
        glow.push({ x: p.x + Math.sin(p.a) * 3, y: p.y + 2.4, z: p.z + Math.cos(p.a) * 3, c: 0xffc46b, s: 5 });
      }
    }
    // rocks in the shallows
    if (q.kind !== 'quay') for (let i = 0; i < 5; i++) {
      const p = onLand(q, 0.97, 1.04);
      sc.put(`pirate-kit/rocks-${q.kind === 'sand' ? 'sand-' : ''}${rnd() < 0.5 ? 'a' : 'b'}`, p.x, -0.9, p.z, rnd() * 6.3, 0.5 + rnd() * 0.5);
    }
  }
  // a lighthouse on the island nearest the start line, outside the loop
  const start = course.at(0);
  const outer = isles.filter((q) => q.x || q.z).sort((a, b) => Math.hypot(a.x - start.x, a.z - start.z) - Math.hypot(b.x - start.x, b.z - start.z));
  if (outer[0]) { const q = outer[0]; lighthouse(sc, q.x, height(q, q.x, q.z) - 0.6, q.z); glow.push({ x: q.x, y: height(q, q.x, q.z) + 13.2, z: q.z, c: 0xfff0b0, s: id === 'fjord' ? 16 : 8 }); }

  grandstand(sc, course, id, glow, rnd);

  // ---- ships at anchor, well clear of the course
  const fleetOf: Record<HarbourId, [string, number][]> = {
    sunny: [['boat-house-a', 1.3], ['boat-fishing-small', 1.2], ['boat-sail-a', 1.4], ['boat-row-large', 1.1], ['boat-house-c', 1.3], ['boat-sail-b', 1.4], ['ship-ocean-liner', 1.5], ['boat-fishing-small', 1.2]],
    port: [['ship-cargo-a', 2.6], ['ship-cargo-b', 2.6], ['boat-tug-a', 1.5], ['ship-cargo-c', 2.6], ['boat-tug-b', 1.5], ['boat-tug-c', 1.5], ['ship-ocean-liner', 1.6], ['boat-fishing-small', 1.2]],
    fjord: [['ship-ocean-liner', 1.7], ['boat-house-b', 1.4], ['boat-house-d', 1.4], ['boat-fishing-small', 1.2], ['boat-house-a', 1.4], ['boat-row-small', 1.1], ['boat-sail-a', 1.4]],
  };
  const moored: { o: THREE.Object3D; x: number; z: number; k: number }[] = [];
  for (const [n, s] of fleetOf[id]) {
    const b = bounds(n), len = (b.max.z - b.min.z) * s;
    for (let k = 0; k < 60; k++) {
      const a = rnd() * Math.PI * 2, R = 40 + rnd() * (len > 20 ? 190 : 130), x = Math.sin(a) * R, z = Math.cos(a) * R;
      const cd = course.dist(x, z);
      if (cd < course.half + len * 0.6 + 5 || cd > course.half + 70) continue;
      if (isles.some((q) => Math.hypot(q.x - x, q.z - z) < q.r(Math.atan2(x - q.x, z - q.z)) + len * 0.62 + 2)) continue;
      if (moored.some((m) => Math.hypot(m.x - x, m.z - z) < len + 8)) continue;
      const g = new THREE.Group(), part = new Scenery().put(n, 0, -0.35 * s, 0, 0, s);
      part.build(g, { flat: false });
      for (const m of g.children) m.matrixAutoUpdate = false;
      g.position.set(x, 0, z);
      g.rotation.y = rnd() * 6.3;
      scene.add(g);
      moored.push({ o: g, x, z, k: clamp(6 / len, 0.12, 1) });
      if (id === 'fjord') glow.push({ x, y: (b.max.y - b.min.y) * s * 0.55, z, c: 0xffcf86, s: 4 + len * 0.4 });
      break;
    }
  }
  sc.build(scene, { cast: false, receive: false });

  // ---- sea, sky, clouds
  const shore = (x: number, z: number): number => {
    let d = 1e9;
    for (const q of isles) { const dx = x - q.x, dz = z - q.z, h = Math.hypot(dx, dz); if (h - q.max > d) continue; d = Math.min(d, h - q.r(Math.atan2(dx, dz))); }
    return d;
  };
  const lane = (x: number, z: number): number => { const r = Math.hypot(x, z); return r > MAP_R * 0.75 ? 0 : 1 - clamp((course.dist(x, z) - course.half + 2) / 5, 0, 1); };
  const sea = new Sea(waves, look, shore, lane, { near: look.fog[0], far: look.fog[1] });
  scene.add(sea.mesh);
  const dome = skyDome(look, look.moon);
  scene.add(dome);
  const cl = clouds(look.cloud[0], look.cloud[1], rnd, id === 'fjord' ? 11 : 17);
  scene.add(cl);
  scene.add(mountains(look, id, rnd));
  const lamps = glowPoints(glow);
  if (lamps) scene.add(lamps);
  const gulls = id === 'fjord' ? null : new Gulls(rnd);
  if (gulls) scene.add(gulls.mesh);

  return {
    look, sea,
    update(dt, t, cam) {
      sea.update(t, cam.x, cam.z);
      cl.position.set(cam.x * 0.8, 0, cam.z * 0.8);
      cl.rotation.y += dt * 0.0016;
      for (const m of moored) {
        m.o.position.y = Math.sin(t * 0.9 + m.x) * 0.28 * waves * m.k * 2;
        m.o.rotation.z = Math.sin(t * 0.8 + m.z) * 0.09 * m.k * waves * 2;
        m.o.rotation.x = Math.cos(t * 0.67 + m.x) * 0.05 * m.k * waves * 2;
      }
      gulls?.update(t, cam);
    },
  };
}

/** Height of an island at k (0 middle, 1 shoreline) in direction a. */
function rise(q: Isle, k: number, a: number): number {
  if (q.kind === 'quay') return k < 0.97 ? q.h : k < 1 ? lerp(q.h, -1.2, (k - 0.97) / 0.03) : -1.2;
  const bump = 0.5 + 0.5 * Math.sin(a * 3 + q.x) * Math.cos(a * 2 + q.z + k * 4);
  if (q.kind === 'peak') return lerp(-1.4, 0.9, clamp((1 - k) / 0.12, 0, 1)) + q.h * Math.pow(clamp((0.9 - k) / 0.9, 0, 1), 1.35) * (0.68 + 0.42 * bump);
  return lerp(-1.3, 0.75, clamp((1 - k) / 0.2, 0, 1)) + q.h * smooth((0.78 - k) / 0.78) * (0.55 + 0.5 * bump);
}
const smooth = (k: number): number => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

function landMesh(isles: Isle[], look: Look, rnd: () => number): THREE.Mesh {
  const pos: number[] = [], col: number[] = [];
  const C = { sand: new THREE.Color(look.sand), grass: new THREE.Color(look.grass), grass2: new THREE.Color(look.grass2), rock: new THREE.Color(look.rock) }, c = new THREE.Color();
  for (const q of isles) {
    const N = q.max > 40 ? 56 : 30, ks = q.kind === 'quay' ? [0, 0.5, 0.94, 0.97, 1, 1.02] : [0, 0.14, 0.28, 0.42, 0.56, 0.68, 0.78, 0.86, 0.93, 1, 1.06];
    const V: [number, number, number][][] = ks.map((k, i) => Array.from({ length: N }, (_, j) => {
      const a = ((j + (i % 2) * 0.5) / N) * Math.PI * 2, kk = i && i < ks.length - 2 && q.kind !== 'quay' ? k + (rnd() - 0.5) * 0.05 : k, r = q.r(a) * kk;
      const y = rise(q, kk, a) + (q.kind === 'quay' || i > ks.length - 4 ? 0 : (rnd() - 0.5) * q.h * 0.1);
      return [q.x + Math.sin(a) * r, y, q.z + Math.cos(a) * r];
    }));
    // the middle ring is one point
    const mid = V[0][0]; for (let j = 0; j < N; j++) V[0][j] = [q.x, mid[1], q.z];
    const tri = (a: number[], b: number[], d: number[]): void => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, L = Math.hypot(nx, ny, nz);
      if (L < 1e-5) return;
      const slope = Math.abs(ny) / L, y = (a[1] + b[1] + d[1]) / 3;
      if (q.kind === 'quay') c.copy(slope > 0.7 ? C.sand : C.rock);
      else if (y < 1.05) c.copy(C.sand);
      else if (slope < (q.kind === 'peak' ? 0.74 : 0.6) || (q.kind === 'peak' && y > q.h * 0.74)) c.copy(C.rock);
      else c.copy(C.grass).lerp(C.grass2, rnd());
      c.multiplyScalar(0.94 + rnd() * 0.12);
      for (const p of [a, b, d]) { pos.push(p[0], p[1], p[2]); c.toArray(col, col.length); }
    };
    for (let i = 0; i < ks.length - 1; i++) for (let j = 0; j < N; j++) {
      const j2 = (j + 1) % N, [a, b] = [V[i][j], V[i][j2]], [d, e] = [V[i + 1][j], V[i + 1][j2]];
      if (i % 2 === 0) { tri(a, d, b); tri(b, d, e); } else { tri(a, d, e); tri(a, e, b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}

function crane(sc: Scenery, x: number, y: number, z: number, a: number): void {
  // a harbour crane of plain beams: legs, cabin, and a long arm out over the water
  const Y = 0xf2b233, D = 0x3c4657;
  const add = (ox: number, oy: number, oz: number, w: number, h: number, d: number, c: number, tilt = 0): void => {
    const b = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeTranslation(ox, oy, oz)).multiply(new THREE.Matrix4().makeRotationX(tilt));
    sc.add(b, m, null, new THREE.Color(c));
    b.dispose();
  };
  for (const sx of [-2, 2]) for (const sz of [-2, 2]) add(sx, 5, sz, 0.5, 10, 0.5, Y);
  add(0, 10, 0, 5, 0.7, 5, Y);
  add(0, 11.4, -0.6, 2.4, 2.2, 2.6, D);
  add(0, 12.8, 4.5, 0.8, 0.8, 17, Y);
  add(0, 15.4, 0, 0.45, 5.4, 0.45, Y);
  add(0, 15.4, 5.6, 0.16, 0.16, 12.4, D, 0.42);
  add(0, 9.6, 10.6, 0.1, 6, 0.1, D);
  add(0, 6.4, 10.6, 1.5, 0.5, 1.5, D);
}

function lighthouse(sc: Scenery, x: number, y: number, z: number): void {
  const W = new THREE.Color(0xfdf8ee), R = new THREE.Color(0xe04438), D = new THREE.Color(0x3a4256), G = new THREE.Color(0xffe9a0);
  const cyl = (r0: number, r1: number, h: number, oy: number, c: THREE.Color): void => { const g = new THREE.CylinderGeometry(r1, r0, h, 12); sc.add(g, new THREE.Matrix4().makeTranslation(x, y + oy + h / 2, z), null, c); g.dispose(); };
  for (let i = 0; i < 5; i++) cyl(2.4 - i * 0.2, 2.2 - i * 0.2, 2.3, i * 2.3, i % 2 ? R : W);
  cyl(2, 2, 0.4, 11.5, D); cyl(1.05, 1.05, 1.9, 11.9, G); cyl(1.7, 0.1, 1.5, 13.8, R);
}

/** The start: floating pontoons with a stand full of people, tents and flags, both sides of the line. */
function grandstand(sc: Scenery, course: Course, id: HarbourId, glow: { x: number; y: number; z: number; c: number; s: number }[], rnd: () => number): void {
  // spectators, each frozen in a cheer of their own
  const crowd = RIVALS.flatMap((r, i) => [frozen(miniKey(r.model), i % 2 ? 'emote-yes' : 'sit', 0.2 + i * 0.13), frozen(miniKey(r.model), i % 2 ? 'sit' : 'emote-yes', 0.45)]);
  for (const side of [-1, 1]) {
    const p = course.point(2, side * (course.half + 8.6)), rot = p.h + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
    const put = (n: string, along: number, out: number, y: number, r = 0, s: number | [number, number, number] = 1): void => {
      const q = course.point(2, side * (course.half + 8.6 + out));
      sc.put(n, q.x + Math.sin(p.h) * along, y, q.z + Math.cos(p.h) * along, rot + r, s);
    };
    // deck planks
    const c = course.point(2, side * (course.half + 8.8));
    sc.box(c.x, -0.3, c.z, 7.4, 0.75, 25, 0xb98a55, p.h);
    sc.box(c.x, 0.45, c.z, 7.7, 0.16, 25.4, 0xd9ab6e, p.h);
    for (const k of [-6.2, 0, 6.2]) put('racing-kit/grandstandawning', k, 1, 0.6, 0, 5.2);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
      if (rnd() < 0.18) continue;
      const along = (i - 4) * 2.05 + rnd() * 0.5, out = -0.75 + row * 1.35, q = course.point(2, side * (course.half + 8.6 + out)), who = crowd[Math.floor(rnd() * crowd.length)];
      for (const g of who) sc.add(g.geo, matAt(q.x + Math.sin(p.h) * along, 1.55 + row * 0.98, q.z + Math.cos(p.h) * along, rot + Math.PI, 0.8), g.map, null);
    }
    for (const k of [-11.4, 11.4]) { put('racing-kit/flagred', k, -2.8, 0.6, 0, 4.4); if (id === 'fjord') { const q = course.point(2 + k, side * (course.half + 5.6)); sc.put('holiday-kit/lantern', q.x, 0.6, q.z, 0, 2.6); glow.push({ x: q.x, y: 2, z: q.z, c: 0xffb45e, s: 5 }); } }
  }
  for (const w of crowd) for (const x of w) x.geo.dispose();
}

/** Far hills all round, washed out by the haze. */
function mountains(look: Look, id: HarbourId, rnd: () => number): THREE.Mesh {
  const pos: number[] = [], col: number[] = [], N = 90, R = 440, c = new THREE.Color(), low = new THREE.Color(look.low), high = new THREE.Color(id === 'port' ? 0x9fb0b6 : id === 'fjord' ? 0x6a4f98 : 0x7fc4c8);
  const hs = Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2; return Math.max(0, (id === 'fjord' ? 48 : 22) * (0.45 + 0.5 * Math.sin(a * 3 + 1) + 0.35 * Math.sin(a * 7 + 2)) * (0.8 + rnd() * 0.4)); });
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2, h0 = hs[i], h1 = hs[(i + 1) % N];
    const A = [Math.sin(a) * R, -2, Math.cos(a) * R], B = [Math.sin(b) * R, -2, Math.cos(b) * R], C = [A[0], h0, A[2]], D = [B[0], h1, B[2]];
    for (const [p, k] of [[A, 0], [B, 0], [C, 1], [B, 0], [D, 1], [C, 1]] as [number[], number][]) { pos.push(p[0], p[1], p[2]); c.copy(low).lerp(high, 0.25 + k * 0.4).toArray(col, col.length); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
  m.renderOrder = -2;
  return m;
}

/** Soft lights: lamps, windows, the lighthouse. */
function glowPoints(list: { x: number; y: number; z: number; c: number; s: number }[]): THREE.Points | null {
  if (!list.length) return null;
  const g = new THREE.BufferGeometry(), col: number[] = [], c = new THREE.Color();
  for (const l of list) c.set(l.c).toArray(col, col.length);
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((l) => [l.x, l.y, l.z]), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('s', new THREE.Float32BufferAttribute(list.map((l) => l.s), 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: 'attribute float s; varying vec3 vC; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vC = color; gl_PointSize = min(s * 620.0 / max(-p.z, 1.0), 300.0); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 vC; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = max(0.0, 1.0 - r); gl_FragColor = vec4(vC, a * a * 0.62); }',
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 4;
  return p;
}

/** A handful of gulls circling near the camera. */
class Gulls {
  readonly mesh: THREE.InstancedMesh;
  private seeds: number[];
  private o = new THREE.Object3D();
  constructor(rnd: () => number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, 0, 0, -0.35, 1.3, 0.42, -0.2, 0, 0, 0.5, -1.3, 0.42, -0.2, 0, 0, -0.35], 3));
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), 9);
    this.mesh.frustumCulled = false;
    this.seeds = Array.from({ length: 9 }, () => rnd());
  }
  update(t: number, cam: THREE.Vector3): void {
    this.seeds.forEach((s, i) => {
      const a = t * (0.16 + s * 0.1) + s * 40, r = 24 + s * 30, o = this.o;
      o.position.set(cam.x + Math.sin(a) * r + Math.sin(s * 50) * 30, 13 + s * 12 + Math.sin(t * 0.7 + s * 9), cam.z + Math.cos(a) * r + Math.cos(s * 50) * 30);
      o.rotation.set(0, a + Math.PI / 2, -0.35);
      o.scale.set(1, 0.4 + Math.sin(t * 7 + s * 30) * 0.9, 1);
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
