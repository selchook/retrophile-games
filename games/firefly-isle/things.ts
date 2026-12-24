// Firefly Isle: the things of the game on screen, drawn from the simulation: fireflies, lantern stones,
// the Great Tree, camps' fires, campers, animals, horses, canoes, bees, boulders, warm winds, the
// gates of the courses, chests, acorns and what the campers have lost.
import { THREE, type World3D, model, modelClips } from '@core/three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, lerp, smooth } from './defs';
import type { Isle } from './places';
import type { Sim } from './sim';
import { CHEST, camper, flat, piece } from './kit';
import { columnOf } from './decor';
import { Animal, Person, dress } from './figures';
import { Glow } from './glow';

const FIRE = new THREE.Color(0xffd84a), LIT = new THREE.Color(0xffcf5a), PALE = new THREE.Color(0x9fc4ff), BEE = new THREE.Color(0xffb81e), BEE2 = new THREE.Color(0x3a2408);
/** Slots of the glow pool: five for every firefly, then the carried ones, the stones and the tree's lights. */
const PER = 4, CARRY = 26;

/** A shape in one colour a corner, for merging. */
function tone(g: THREE.BufferGeometry, hex: number, m?: THREE.Matrix4): THREE.BufferGeometry {
  const o = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), n = o.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  o.setAttribute('color', new THREE.BufferAttribute(a, 3)); o.deleteAttribute('uv');
  if (m) o.applyMatrix4(m);
  o.computeVertexNormals();
  return o;
}
const T = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0): THREE.Matrix4 => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(sx, sy, sz));

export function acornShape(): THREE.BufferGeometry {
  return mergeGeometries([
    tone(new THREE.SphereGeometry(0.3, 9, 7), 0xf0a83a, T(0, 0.02, 0, 1, 1.25, 1)), tone(new THREE.ConeGeometry(0.09, 0.2, 6), 0xf0a83a, T(0, -0.42, 0, 1, 1, 1, Math.PI)),
    tone(new THREE.SphereGeometry(0.36, 9, 5, 0, 6.3, 0, 1.6), 0x8a5a2c, T(0, 0.12, 0, 1, 0.85, 1)), tone(new THREE.CylinderGeometry(0.04, 0.06, 0.18, 5), 0x6b4320, T(0.02, 0.5, 0)),
  ])!;
}
function hiveShape(): THREE.BufferGeometry {
  return mergeGeometries([0, 1, 2, 3].map((n) => tone(new THREE.SphereGeometry([0.26, 0.38, 0.4, 0.28][n], 9, 5), n % 2 ? 0xe9a93c : 0xf6c257, T(0, 0.45 - n * 0.26, 0, 1, 0.62, 1))).concat([tone(new THREE.CircleGeometry(0.1, 8), 0x4a2a10, T(0, -0.1, 0.4))]))!;
}

/** The Great Lantern Tree: the oak's own trunk and roots made broad, boughs, and nine crowns of the kit's trees. */
function greatTree(): THREE.BufferGeometry {
  const part = (kind: string, wood: boolean): { pos: Float32Array; mid: [number, number, number]; size: [number, number, number] } => {
    const a: number[] = []; for (const p of flat(kind).parts) if (p.mat.startsWith('wood') === wood) for (const v of p.pos) a.push(v);
    const lo = [9, 9, 9], hi = [-9, -9, -9]; a.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
    return { pos: new Float32Array(a), mid: [(lo[0] + hi[0]) / 2, wood ? lo[1] : (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], size: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]] };
  };
  const out: THREE.BufferGeometry[] = [];
  const put = (q: ReturnType<typeof part>, x: number, y: number, z: number, w: number, h: number, rot: number, hex: number): void => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.pos.slice(), 3));
    g.translate(-q.mid[0], -q.mid[1], -q.mid[2]).scale(w / q.size[0], h / q.size[1], w / q.size[2]).rotateY(rot).translate(x, y, z);
    out.push(tone(g, hex));
  };
  put(part('tree_oak', true), 0, 0, 0, 7.4, 10.5, 0.4, 0x8a6448);
  const bough = (a: number, r: number, y0: number, y1: number, w: number): void => { const p = new THREE.Vector3(Math.sin(a) * r, y1, Math.cos(a) * r), o = new THREE.Vector3(Math.sin(a) * 0.4, y0, Math.cos(a) * 0.4), d = p.clone().sub(o), g = new THREE.CylinderGeometry(w * 0.55, w, d.length(), 6); g.applyMatrix4(new THREE.Matrix4().compose(o.add(d.clone().multiplyScalar(0.5)), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1))); out.push(tone(g, 0x7a573f)); };
  const oak = part('tree_oak', false), fat = part('tree_fat', false);
  for (let n = 0; n < 6; n++) { const a = n * 1.047 + 0.3, r = 5.1 + (n % 2) * 0.7, y = 9.6 + (n % 3) * 0.9; bough(a, r - 1, 5.6 + (n % 2), y - 0.6, 0.42); put(n % 2 ? fat : oak, Math.sin(a) * r, y, Math.cos(a) * r, 6.6 - (n % 3) * 0.4, 4.9, a * 2.3, [0x4fa86a, 0x5cb96e, 0x469a6a][n % 3]); }
  put(oak, 0.3, 13.2, -0.2, 9.6, 6.6, 0.9, 0x62c274); put(fat, -2, 16.4, 1.4, 5.8, 4.4, 2, 0x74cf7c); put(oak, 2.2, 16.9, -1, 5.4, 4.2, 0.2, 0x6cc878);
  return mergeGeometries(out)!;
}

interface Stone { orb: THREE.Mesh; beam: THREE.Mesh; lit: number }
export interface Bubble { x: number; y: number; z: number; kind: '!' | '?' ; n: number }

export class Things {
  readonly glow: Glow;
  readonly people: Person[] = [];
  private beasts: Animal[] = []; private horses: Animal[] = []; private dog: Animal;
  private boats: THREE.Group[] = []; private paddles: THREE.Object3D[] = [];
  private stones: Stone[] = [];
  private fires: THREE.Mesh[] = [];
  private balls: THREE.Mesh[] = [];
  private chests: { root: THREE.Object3D; lid: THREE.AnimationMixer; act: THREE.AnimationAction | null; open: boolean }[] = [];
  private acorns: THREE.Mesh[] = [];
  private items: Record<'farm' | 'soup', THREE.Mesh[]> = { farm: [], soup: [] };
  private gates: THREE.Mesh[] = []; private gateMat: THREE.MeshBasicMaterial; private gateDim: THREE.MeshBasicMaterial;
  private bees: Glow;
  private vents: THREE.Mesh; private beamUni = { uTime: { value: 0 }, uDark: { value: 0 } };
  readonly tree: THREE.Mesh; private treeMat: THREE.MeshLambertMaterial;
  private orbMat: THREE.MeshLambertMaterial; private orbLit: THREE.MeshBasicMaterial;
  private t = 0; private f0: number; private c0: number; private s0: number; private o0 = 0; private t0: number;
  /** 0..1 while the Great Tree lights up at the end. */
  treeGlow = 0;
  /** The festival: everybody stands round the Great Tree and cheers. The way they face the walker. */
  party: number | null = null;
  /** The way the sparks of a lit stone fly from the walker to it. */
  private give: { n: number; t: number; x: number; y: number; z: number } | null = null;

  constructor(private world: World3D, readonly isle: Isle) {
    const s = world.scene, vc = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.f0 = 0; this.c0 = isle.flies.length * PER; this.s0 = this.c0 + CARRY; this.o0 = this.s0 + 12; this.t0 = this.o0 + isle.stones.length * 5;
    this.glow = new Glow(world, this.t0 + 90);
    for (const f of isle.flies) for (let q = 0; q < PER; q++) this.glow.set(f.id * PER + q, f.x, f.y, f.z, FIRE, q ? 0.2 : 0.62, q ? 0.36 : 0.1, q ? 1.4 + q * 0.3 : 1, f.id * 2.7 + q * 2.1);
    this.bees = new Glow(world, isle.hives.length * 9);

    // the lantern stones: a light in the ring, a tall beam while it is dark
    this.orbMat = new THREE.MeshLambertMaterial({ color: 0x6f86a8, flatShading: true }); this.orbLit = new THREE.MeshBasicMaterial({ color: 0xffdf6a });
    const orb = new THREE.IcosahedronGeometry(0.5, 1), beam = new THREE.CylinderGeometry(0.9, 0.9, 60, 12, 1, true).translate(0, 30, 0);
    const beamMat = this.beamMaterial(new THREE.Color(0x8fd0ff));
    for (const p of isle.stones) {
      const o = new THREE.Mesh(orb, this.orbMat), b = new THREE.Mesh(beam, beamMat);
      o.position.set(p.x, p.y + 2.35, p.z); b.position.set(p.x, p.y + 1, p.z); b.renderOrder = 5;
      s.add(o, b); this.stones.push({ orb: o, beam: b, lit: 0 });
    }
    // the Great Tree
    this.treeMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x000000 });
    this.tree = new THREE.Mesh(greatTree(), this.treeMat);
    this.tree.position.set(isle.tree.x, isle.tree.y - 0.2, isle.tree.z); this.tree.castShadow = true;
    s.add(this.tree);

    const flame = mergeGeometries([tone(new THREE.ConeGeometry(0.34, 0.95, 6).translate(0, 0.48, 0), 0xff8a2a), tone(new THREE.ConeGeometry(0.2, 0.66, 5).translate(0.03, 0.36, 0.05), 0xffd24a), tone(new THREE.ConeGeometry(0.16, 0.5, 5).translate(-0.2, 0.25, -0.1), 0xff6a2a)])!, flameMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    for (const c of isle.camps) { const m = new THREE.Mesh(flame, flameMat); m.position.set(c.x, c.y + 0.12, c.z); s.add(m); this.fires.push(m); }

    for (const n of isle.npcs) { const p = new Person(camper(n.model)); p.root.position.set(n.x, n.y, n.z); p.root.rotation.y = n.rot; s.add(p.root); this.people.push(p); }
    for (const f of isle.friends) { const a = new Animal(f.kind); s.add(a.root); this.beasts.push(a); }
    isle.horses.forEach((_h, n) => { const a = new Animal(n % 2 ? 'horse-white' : 'horse'); s.add(a.root); this.horses.push(a); });
    this.dog = new Animal('dog'); s.add(this.dog.root);

    const canoe = piece('canoe', 0, 3.4, { leafsFall: 0xf06a3c }), paddle = piece('canoe_paddle', 0, 3);
    for (let n = 0; n < isle.canoes.length; n++) {
      const g = new THREE.Group(), b = new THREE.Mesh(canoe, vc), p = new THREE.Mesh(paddle, vc);
      b.castShadow = true; g.add(b); p.position.set(0.1, 0.42, 0.1); p.rotation.set(0, 0.5, 0); g.add(p); s.add(g); this.boats.push(g); this.paddles.push(p);
    }
    const hive = hiveShape();
    isle.hives.forEach((h, n) => { const m = new THREE.Mesh(hive, vc); m.position.set(h.x + 0.95, h.y + 2.75, h.z + 0.5); m.castShadow = true; s.add(m); for (let q = 0; q < 9; q++) this.bees.set(n * 9 + q, h.x, h.y + 3, h.z, q % 3 ? BEE : BEE2, 0.17, 0.55, 3 + q * 0.4, q * 2.3, 1); });
    const rock = tone(new THREE.IcosahedronGeometry(1, 1), 0xffffff);
    isle.boulders.forEach((b, n) => { const m = new THREE.Mesh(rock, new THREE.MeshLambertMaterial({ color: n ? 0xa9b4bf : 0xc9663f, flatShading: true })); m.scale.setScalar(b.r); m.castShadow = true; s.add(m); this.balls.push(m); });

    for (const c of isle.chests) {
      const root = model(CHEST); dress(root); root.scale.multiplyScalar(0.85); root.position.set(c.x, c.y, c.z); root.rotation.y = c.rot; s.add(root);
      const lid = new THREE.AnimationMixer(root), clip = modelClips(CHEST).find((q) => q.name === 'open');
      const act = clip ? lid.clipAction(clip) : null; if (act) { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; }
      this.chests.push({ root, lid, act, open: false });
    }
    const nut = acornShape(), nutMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x5a3200 });
    for (const a of isle.acorns) { const m = new THREE.Mesh(nut, nutMat); m.position.set(a.x, a.y + 0.9, a.z); m.scale.setScalar(1.15); m.castShadow = true; s.add(m); this.acorns.push(m); }
    const pumpkin = piece('crop_pumpkin', 0, 4.4), shroom = piece('mushroom_red', 0, 5, { colorRed: 0x5ec8ff, colorTan: 0xffffff });
    const glowMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a2010 });
    for (const [k, g] of [['farm', pumpkin], ['soup', shroom]] as const) for (const p of isle.items[k]) { const m = new THREE.Mesh(g, glowMat); m.position.set(p.x, p.y, p.z); m.castShadow = true; m.visible = false; s.add(m); this.items[k].push(m); }

    // the gates of a course: the next one bright, the rest faint
    this.gateMat = new THREE.MeshBasicMaterial({ color: 0xffc93a }); this.gateDim = new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.45 });
    const ring = new THREE.TorusGeometry(1.75, 0.13, 8, 26);
    for (let n = 0; n < 11; n++) { const m = new THREE.Mesh(ring, this.gateDim); m.visible = false; s.add(m); this.gates.push(m); }

    // the warm winds
    const v = isle.vents.map((q) => new THREE.CylinderGeometry(q.r, q.r * 0.72, q.top - q.y, 14, 1, true).translate(q.x, (q.top + q.y) / 2, q.z));
    this.vents = new THREE.Mesh(mergeGeometries(v)!, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.beamUni,
      vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vU; uniform float uTime, uDark;
        void main() { float a = 0.; for (int i = 0; i < 3; i++) { float f = float(i), x = fract(vU.x * 2. + vU.y * (1.4 + f * .5) + f * .37 + uTime * .1), y = fract(vU.y * 1.6 - uTime * (.42 + f * .12) + f * .31); a += (1. - smoothstep(.0, .05, abs(x - .5))) * smoothstep(0., .5, y) * (1. - smoothstep(.5, 1., y)); }
          a *= smoothstep(0., .06, vU.y) * (1. - smoothstep(.55, 1., vU.y)); if (a < .02) discard; gl_FragColor = vec4(vec3(1., .98, .9), a * (.72 - .3 * uDark)); }`,
    }));
    this.vents.renderOrder = 5; v.forEach((g) => g.dispose());
    s.add(this.vents);
    // lamps on the six columns, and the tree's lights (hidden until they burn)
    isle.stones.forEach((_s, n) => { const c = columnOf(isle, n), y = isle.world.ground(c.x, c.z); this.glow.set(this.s0 + 6 + n, c.x, y + 3.1, c.z, LIT, 0, 0.02); });
  }

  private beamMaterial(color: THREE.Color): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...this.beamUni, uC: { value: color } },
      vertexShader: 'varying vec2 vU; varying float vN; void main() { vU = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * normal); vN = abs(dot(n, normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec2 vU; varying float vN; uniform float uTime, uDark; uniform vec3 uC; void main() { float a = pow(1. - vU.y, 1.5) * smoothstep(.0, .9, vN) * (.26 + .16 * uDark) * (.85 + .15 * sin(uTime * 1.7 + vU.y * 9.)); gl_FragColor = vec4(uC, a); }',
    });
  }

  /** The carried fireflies fly over to stone n. */
  offer(n: number, x: number, y: number, z: number): void { this.give = { n, t: 0, x, y, z }; }

  /** Marks over the campers' heads. */
  bubbles(sim: Sim, x: number, z: number): Bubble[] {
    const out: Bubble[] = [];
    this.isle.npcs.forEach((p, n) => {
      if (Math.hypot(p.x - x, p.z - z) > 46) return;
      const s = p.task ? sim.tasks[p.task] : sim.said.has('keeper1') ? 3 : 0;
      if (s === 0 || s === 2) out.push({ x: p.x, y: p.y + 2.35, z: p.z, kind: s ? '?' : '!', n });
    });
    return out;
  }

  update(dt: number, sim: Sim, hero: THREE.Vector3, dark: number): void {
    const is = this.isle, cam = this.world.camera.position, far = (x: number, z: number, r: number): boolean => Math.abs(x - cam.x) > r || Math.abs(z - cam.z) > r;
    this.t += dt;
    const t = this.t;
    this.beamUni.uTime.value = t; this.beamUni.uDark.value = dark;
    for (const f of is.flies) { const on = !sim.flies.has(f.id); for (let q = 0; q < PER; q++) this.glow.size(f.id * PER + q, on ? (q ? 0.2 : 0.62) : 0); }
    // the ones carried dance round the walker
    const carry = Math.min(CARRY - 2, sim.carried);
    for (let q = 0; q < CARRY; q++) {
      const n = this.c0 + q;
      if (this.give && q < 5) {
        const g = this.give, s = is.stones[g.n], k = smooth(0, 1, clamp(g.t * 1.25 - q * 0.09, 0, 1)), a = k * 5 + q;
        this.glow.set(n, lerp(g.x, s.x, k) + Math.sin(a) * (1 - k) * 0.8 * k * 3, lerp(g.y + 1, s.y + 2.35, k) + Math.sin(k * 3.14) * 1.4, lerp(g.z, s.z, k) + Math.cos(a) * (1 - k) * k * 2.4, FIRE, k >= 1 ? 0 : 0.5);
        continue;
      }
      if (q >= carry) { this.glow.size(n, 0); continue; }
      const a = t * (0.7 + (q % 3) * 0.16) + q * 2.399, r = 0.62 + (q % 4) * 0.17;
      this.glow.set(n, hero.x + Math.sin(a) * r, hero.y + 1.15 + Math.sin(t * 1.6 + q) * 0.35 + (q % 5) * 0.12, hero.z + Math.cos(a) * r, FIRE, 0.26, 0.05, 2, q);
    }
    if (this.give && (this.give.t += dt) > 1.6) this.give = null;
    this.stones.forEach((o, n) => {
      const lit = sim.stones.has(n) && !(this.give?.n === n && this.give.t < 0.9), p = is.stones[n];
      o.lit = lerp(o.lit, lit ? 1 : 0, Math.min(1, dt * 3));
      o.orb.material = lit ? this.orbLit : this.orbMat;
      o.orb.position.y = p.y + 2.35 + Math.sin(t * 1.4 + n) * 0.07; o.orb.rotation.y = t * 0.6; o.orb.scale.setScalar(lit ? 1 + 0.06 * Math.sin(t * 4) : 0.8);
      o.beam.visible = !lit && Math.hypot(p.x - cam.x, p.z - cam.z) > 9;
      this.glow.set(this.s0 + n, p.x, p.y + 2.35, p.z, LIT, lit ? 3.4 + dark * 1.6 : 0, 0);
      this.glow.size(this.s0 + 6 + n, lit ? 1.7 : 0);
      // the five that live in it now fly round it
      for (let q = 0; q < 5; q++) { const a = t * (0.5 + q * 0.07) * (q % 2 ? 1 : -1) + q * 1.257, r = 2.1 + 0.5 * Math.sin(t * 0.7 + q * 2); if (o.lit < 0.5) this.glow.size(this.o0 + n * 5 + q, 0); else this.glow.set(this.o0 + n * 5 + q, p.x + Math.sin(a) * r, p.y + 2 + q * 0.42 + Math.sin(t * 1.3 + q * 1.9) * 0.5, p.z + Math.cos(a) * r, FIRE, 0.42 * o.lit, 0.08, 2, q); }
    });
    // the tree's lights come on from the foot to the crown
    const g = sim.treeLit ? (this.treeGlow = Math.min(1, this.treeGlow + dt * 0.34)) : (this.treeGlow = 0);
    this.treeMat.emissive.setHex(0xffb84a).multiplyScalar(g * (0.12 + 0.13 * dark));
    for (let q = 0; q < 90; q++) {
      const n = this.t0 + q, k = q / 90, a = q * 2.399, h = 7.2 + k * 12, r = 8.7 * Math.sqrt(Math.max(0.03, 1 - ((h - 10.6) / 8.9) ** 2)) * (0.98 + 0.1 * Math.sin(q * 5.1));
      if (g <= k * 0.8) this.glow.size(n, 0); else this.glow.set(n, is.tree.x + Math.sin(a) * r, is.tree.y + h, is.tree.z + Math.cos(a) * r, q % 4 ? LIT : FIRE, 0.75 + (q % 3) * 0.3, 0.12, 1, q);
    }
    this.fires.forEach((m, n) => { const c = is.camps[n]; m.visible = !far(c.x, c.z, 130); if (m.visible) { m.scale.set(1 + 0.12 * Math.sin(t * 11 + n), 1 + 0.2 * Math.sin(t * 13 + n * 2) + 0.1 * Math.sin(t * 23), 1 + 0.12 * Math.cos(t * 9 + n)); m.rotation.y = t * 1.3; } });
    if (this.party !== null) this.celebrate(dt, this.party);
    else is.npcs.forEach((p, n) => {
      const o = this.people[n]; o.root.visible = !far(p.x, p.z, 80);
      if (!o.root.visible) return;
      const d = Math.hypot(hero.x - p.x, hero.z - p.z), want = d < 7 ? Math.atan2(hero.x - p.x, hero.z - p.z) : p.rot;
      o.root.rotation.y += Math.atan2(Math.sin(want - o.root.rotation.y), Math.cos(want - o.root.rotation.y)) * Math.min(1, dt * 5);
      const task = p.task ? sim.tasks[p.task] : 0;
      o.play(d < 9 && (task === 2 || (task === 0 && d > 3.4)) ? 'emote-yes' : 'idle'); o.update(dt);
    });
    if (this.party === null) sim.beasts.forEach((b, n) => { const o = this.beasts[n]; o.root.visible = !far(b.x, b.z, 80); if (o.root.visible) { o.root.position.set(b.x, b.y, b.z); o.root.rotation.y = b.rot; o.gait(b.speed, dt, b.mood === 'idle' && b.speed < 0.2 && n % 2 === 0); } });
    sim.horses.forEach((b, n) => { const o = this.horses[n]; o.root.visible = !far(b.x, b.z, 80); if (!o.root.visible) return; if (n === sim.onHorse) o.root.position.copy(hero).y = hero.y; else o.root.position.set(b.x, b.y, b.z); o.root.rotation.y = n === sim.onHorse ? this.heroYaw : b.rot; o.gait(b.speed, dt); });
    if (this.party === null) { const b = sim.dog, o = this.dog; o.root.visible = !far(b.x, b.z, 80); if (o.root.visible) { o.root.position.set(b.x, b.y, b.z); o.root.rotation.y = b.rot; o.gait(b.speed, dt); } }
    sim.boats.forEach((b, n) => {
      const o = this.boats[n], me = n === sim.inBoat; o.visible = me || !far(b.x, b.z, 200);
      if (me) o.position.set(hero.x, -0.08 + Math.sin(t * 1.7) * 0.05, hero.z); else o.position.set(b.x, -0.08 + Math.sin(t * 1.5 + n) * 0.05, b.z);
      o.rotation.set(Math.sin(t * 1.2 + n) * 0.025, me ? this.heroYaw : b.rot, Math.sin(t * 1.5 + n) * 0.035);
      const p = this.paddles[n];
      if (me) { const s = Math.sin(t * 5.2) * clamp(b.v / 3, 0, 1); p.position.set(0.32 * Math.sign(s || 1) * Math.abs(s) , 0.95, 0.55); p.rotation.set(1.15 - Math.abs(s) * 0.3, s * 0.6, 0.0); } else { p.position.set(0.1, 0.42, 0.1); p.rotation.set(0, 0.5, 0); }
    });
    sim.swarms.forEach((s, n) => { for (let q = 0; q < 9; q++) this.bees.move(n * 9 + q, s.x, s.y, s.z); });
    this.bees.update(dt, 0);
    sim.balls.forEach((b, n) => { const m = this.balls[n]; m.visible = b.on; if (b.on) { m.position.set(b.x, b.y, b.z); m.rotation.set(b.roll, b.rot, 0, 'YXZ'); } });
    this.chests.forEach((c, n) => { const p = is.chests[n]; c.root.visible = !far(p.x, p.z, 90); if (sim.chests.has(n) && !c.open) { c.open = true; c.act?.play(); } if (c.open) c.lid.update(dt); });
    this.acorns.forEach((m, n) => { const p = is.acorns[n]; m.visible = !sim.acorns.has(n) && !far(p.x, p.z, 110); m.position.y = p.y + 0.95 + Math.sin(t * 2 + n) * 0.12; m.rotation.y = t * 1.5 + n; });
    for (const k of ['farm', 'soup'] as const) this.items[k].forEach((m, n) => { m.visible = sim.tasks[k] === 1 && !sim.items.has(k + n) && !far(is.items[k][n].x, is.items[k][n].z, 90); m.scale.setScalar(1 + 0.06 * Math.sin(t * 4 + n)); });
    // the course that is being run, or the start of those that were promised
    let u = 0;
    for (const id of ['run', 'row', 'glide'] as const) {
      if (sim.tasks[id] !== 1) continue;
      const on = sim.course?.id === id, c = is.courses[id].gates, from = on ? sim.course!.next : 0;
      for (let q = from; q < (on ? Math.min(c.length, from + 3) : 1) && u < this.gates.length; q++) {
        const m = this.gates[u++], p = c[q]; m.visible = true; m.position.set(p.x, id === 'row' ? 1 : p.y, p.z); m.rotation.y = p.rot; m.material = q === from ? this.gateMat : this.gateDim; m.scale.setScalar(id === 'row' ? 1.7 : q === from ? 1 + 0.06 * Math.sin(t * 6) : 0.94);
      }
    }
    for (; u < this.gates.length; u++) this.gates[u].visible = false;
    this.glow.update(dt, dark);
  }
  heroYaw = 0;

  /** A half ring of friends facing the tree: the campers in front, the animals between them. */
  private celebrate(dt: number, a0: number): void {
    const tr = this.isle.tree, w = this.isle.world, put = (o: THREE.Object3D, a: number, r: number, hop: number): void => {
      let q = r;
      while (q > 3 && Math.abs(w.ground(tr.x + Math.sin(a) * q, tr.z + Math.cos(a) * q) - tr.y) > 0.6) q -= 0.4;
      o.visible = true; o.position.set(tr.x + Math.sin(a) * q, w.ground(tr.x + Math.sin(a) * q, tr.z + Math.cos(a) * q) + hop, tr.z + Math.cos(a) * q); o.rotation.y = a + Math.PI + 0.5 * Math.sin(this.t * 0.8 + a * 3);
    };
    this.people.forEach((o, n) => { put(o.root, a0 + (n < 3 ? n - 3.4 : n - 2.6) * 0.3, 7.6, 0); o.play((this.t + n * 0.7) % 3 < 1.7 ? 'emote-yes' : 'jump'); o.update(dt); });
    const all = [...this.beasts, this.dog];
    all.forEach((o, n) => { put(o.root, a0 + (n < 4 ? n - 5.1 : n - 1.4) * 0.27, 9.4, Math.max(0, Math.sin(this.t * 5 + n * 1.7)) * 0.35); o.gait(0, dt); });
  }
}
