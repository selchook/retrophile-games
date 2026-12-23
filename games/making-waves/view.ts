// One event on screen: the harbour, the marked course with its arches, ramps, arrows, gates and
// rings, the boats or the wakeboard rider, the spray and the camera. Reads the sims, never changes
// them. A new event clears the world and builds the next one in it.
import { THREE, playerCharacter3d, miniKey, type World3D } from '@core/three';
import { archScale, course as courseOf, BUOY_OUT, FLOAT, RAMP, RAMP_WIDE_W, type Course, type Pose, type Solid, type WakeItem } from './course';
import { gustPos, type Craft } from './craft';
import type { Fleet } from './fleet';
import { CREST, CREST_H, type WakeRun } from './wake';
import { bounds, parts, waterMap } from './kit';
import { Spray, Wakes } from './sea';
import { buildPlace, type Place } from './places';
import { BoatView, HULL, nameTag } from './boats';
import { Person } from './people';
import { PLAYER_COLOR, RIVALS, clamp, damp, lerp, seeded, wrapPi, type EventKind, type HarbourId } from './defs';
import { waveY } from './waves';

const O = new THREE.Object3D(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), C = new THREE.Color();

export interface ViewOpts { boat: string; portrait: boolean; font: string; height: number; /** Names over the rivals (default true). */ tags?: boolean }

export class EventView {
  readonly place: Place;
  readonly course: Course;
  readonly boats: { c: Craft; v: BoatView; who: number; tag: THREE.Sprite | null }[] = [];
  readonly spray: Spray;
  readonly wakes: Wakes;
  private ghost: BoatView | null = null;
  private ghostCraft: Craft | null = null;
  private ghostTag: THREE.Sprite | null = null;
  private floats: THREE.InstancedMesh;
  private floatAt: { x: number; z: number }[] = [];
  private bobbers: { o: THREE.Object3D; x: number; z: number; tilt: boolean; y: number }[] = [];
  private arches: THREE.Object3D[] = [];
  /** What a boat ran into a moment ago: it is pushed along, rocks and settles. */
  private kicks: { q: Solid; t: number; x: number; z: number; k: number }[] = [];
  private pads: THREE.Group[] = [];
  private banners: THREE.Mesh[] = [];
  private marker: THREE.Group;
  private rings: { o: THREE.Mesh; i: WakeItem; gone: number }[] = [];
  private gusts: THREE.Mesh[] = [];
  private streaks: THREE.InstancedMesh | null = null;
  private streakAt: { x: number; z: number; k: number }[] = [];
  private rig: Rider | null = null;
  private crowd: { p: Person; o: number }[] = [];
  private readonly cam = { x: 0, y: 6, z: 0, h: 0, fov: 60, init: false, shake: 0, orbit: 0 };
  private sprayT = 0;
  private own = 0;
  /** Scratch vector for callers of `focus`. */
  readonly tmp = new THREE.Vector3();

  constructor(readonly world: World3D, readonly harbour: HarbourId, readonly kind: EventKind, readonly o: ViewOpts, readonly fleet: Fleet | null, readonly run: WakeRun | null, readonly t0 = 0) {
    const scene = world.scene, c = (this.course = courseOf(harbour, kind));
    this.place = buildPlace(world, harbour, c);
    const amp = this.place.sea.amp;
    this.spray = new Spray(o.portrait ? 520 : 700, o.height * 0.95);
    this.wakes = new Wakes(fleet ? fleet.entries.length + 1 : 2, this.place.look.foam, amp, fleet ? (kind === 'sail' ? 0.7 : 1) : 1.05);
    scene.add(this.spray.points, this.wakes.mesh);
    const rnd = seeded(77);

    // ---- the marked water: red and white floats along both edges
    const n = c.floats;
    const fg = new THREE.IcosahedronGeometry(FLOAT.r, 1);
    fg.scale(1, 0.8, 1);
    this.floats = new THREE.InstancedMesh(fg, new THREE.MeshLambertMaterial({ color: 0xffffff }), n * 2);
    for (let i = 0; i < n; i++) for (const side of [-1, 1]) {
      const p = c.point((i / n) * c.len, side * (c.half + FLOAT.out));
      const k = this.floatAt.length;
      this.floatAt.push({ x: p.x, z: p.z });
      this.floats.setColorAt(k, C.set(i % 2 ? 0xffffff : side > 0 ? 0xff4a3d : 0xffc928));
    }
    this.floats.frustumCulled = false;
    scene.add(this.floats);

    // ---- arches, ramps, boost arrows
    const mat = new THREE.MeshLambertMaterial({ map: waterMap() });
    c.arches.forEach((s, i) => {
      const g = this.model(i ? 'gate' : 'gate-finish', mat), p = c.at(s);
      g.scale.set(archScale(c.half), 2.7, 2.4);
      g.position.set(p.x, -1.1, p.z); g.rotation.y = p.h;
      scene.add(g);
      this.arches.push(g);
    });
    const ramp = (s: number, d: number, wide: boolean): void => {
      const nme = wide ? 'ramp-wide' : 'ramp', b = bounds(nme), g = this.model(nme, mat), p = c.point(s, d);
      g.scale.set((wide ? RAMP_WIDE_W : RAMP.w) / (b.max.x - b.min.x), RAMP.h / (b.max.y - b.min.y), RAMP.l / (b.max.z - b.min.z));
      const w = new THREE.Group();
      w.add(g); g.position.y = -0.12;
      w.position.set(p.x, 0, p.z); w.rotation.y = p.h;
      // chevrons up the slope
      const ch = new THREE.Mesh(chevrons(), new THREE.MeshBasicMaterial({ color: 0xffe14a, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
      ch.scale.set((wide ? RAMP_WIDE_W : RAMP.w) * 0.3, 1, RAMP.l * 0.42);
      ch.rotation.x = -Math.atan2(RAMP.h, RAMP.l);
      ch.position.y = RAMP.h / 2 + 0.16;
      w.add(ch);
      scene.add(w);
    };
    for (const r of c.ramps) ramp(r.s, r.d, r.wide);
    for (const p of c.pads) {
      const g = this.model('arrow', mat), q = c.point(p.s, p.d), w = new THREE.Group();
      g.scale.setScalar(1.45);
      const halo = new THREE.Mesh(new THREE.CircleGeometry(3, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.35, depthWrite: false }));
      halo.position.y = 0.05; halo.renderOrder = 2;
      w.add(g, halo);
      w.position.set(q.x, 0, q.z); w.rotation.y = q.h;
      scene.add(w);
      this.pads.push(w);
    }

    // ---- the slalom's gates: two buoys and a light ribbon between them
    for (const q of c.gates) {
      const p = c.point(q.s, q.d);
      for (const side of [-1, 1]) {
        const g = this.model(side < 0 ? 'buoy' : 'buoy-flag', mat), a = c.point(q.s, q.d + side * (q.gap + BUOY_OUT));
        g.scale.setScalar(1.5); g.position.set(a.x, 0, a.z); g.rotation.y = p.h;
        scene.add(g);
        this.bobbers.push({ o: g, x: a.x, z: a.z, tilt: true, y: 0.1 });
      }
      const b = new THREE.Mesh(new THREE.PlaneGeometry(q.gap * 2, 0.9), new THREE.MeshBasicMaterial({ color: 0x9ff3ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
      b.position.set(p.x, 1.6, p.z); b.rotation.y = p.h; b.renderOrder = 4;
      scene.add(b);
      this.banners.push(b);
    }

    // ---- the wakeboard's rings, ramps and buoys
    const ringGeo = lifebuoy();
    const ringMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const i of c.items) {
      const p = c.point(i.at, i.d);
      if (i.k === 'ramp') ramp(i.at, i.d, false);
      else if (i.k === 'buoy') {
        const g = this.model('buoy', mat);
        g.scale.setScalar(1.35); g.position.set(p.x, 0, p.z);
        scene.add(g);
        this.bobbers.push({ o: g, x: p.x, z: p.z, tilt: true, y: 0.1 });
      } else {
        const m = new THREE.Mesh(ringGeo, ringMat);
        m.position.set(p.x, i.y, p.z); m.rotation.y = p.h;
        scene.add(m);
        this.rings.push({ o: m, i, gone: 0 });
      }
    }

    // ---- sailing: gusts on the water and streaks of wind
    if (kind === 'sail') {
      for (const g of c.gusts) {
        const m = new THREE.Mesh(new THREE.CircleGeometry(g.r, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uD: { value: new THREE.Vector2(-Math.sin(c.wind), -Math.cos(c.wind)) }, uR: { value: g.r } },
          vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: 'uniform float uT, uR; uniform vec2 uD; varying vec2 vP; void main() { float r = length(vP) / uR; float a = dot(vP, uD), b = dot(vP, vec2(-uD.y, uD.x)); float w = sin(a * 2.6 - uT * 7.0 + sin(b * 0.7 + a * 0.3) * 1.3); float d = smoothstep(-0.2, 0.7, sin(b * 1.9 + sin(a * 0.4 - uT) * 2.0)); float l = smoothstep(0.72, 0.98, w) * d; gl_FragColor = vec4(mix(vec3(0.01, 0.06, 0.2), vec3(1.0), l), (0.34 + l * 0.4) * smoothstep(1.0, 0.55, r)); }',
        }));
        m.renderOrder = 2;
        scene.add(m);
        this.gusts.push(m);
      }
      this.streaks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.07, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }), 46);
      this.streaks.frustumCulled = false;
      this.streaks.renderOrder = 5;
      for (let i = 0; i < 46; i++) this.streakAt.push({ x: (rnd() - 0.5) * 70, z: (rnd() - 0.5) * 70, k: rnd() });
      scene.add(this.streaks);
    }

    // ---- who sails
    if (fleet) {
      for (const e of fleet.entries) {
        const r = RIVALS[e.who], me = e.who < 0;
        const name = kind === 'race' ? `boat-speed-${me ? o.boat : r.boat}` : kind === 'sail' ? (me || e.who % 2 ? 'boat-sail-a' : 'boat-sail-b') : 'boat-fan';
        const v = new BoatView(name, me ? playerCharacter3d() : miniKey(r.model), me ? PLAYER_COLOR : r.color);
        scene.add(v.root);
        let tag: THREE.Sprite | null = null;
        if (!me && o.tags !== false) { tag = nameTag(r.name, r.color, o.font); scene.add(tag); }
        this.boats.push({ c: e.craft, v, who: e.who, tag });
      }
      if (fleet.ghost) {
        const r = RIVALS[fleet.ghostWho];
        this.ghost = new BoatView('boat-fan', miniKey(r.model), r.color, true);
        this.ghostCraft = Object.create(fleet.me) as Craft;
        this.ghostTag = nameTag(r.name, r.color, o.font);
        scene.add(this.ghost.root, this.ghostTag);
      }
    }
    if (run) this.rig = new Rider(scene, run, amp);

    // the bouncing arrow over the next gate
    this.marker = this.model('arrow', new THREE.MeshBasicMaterial({ color: 0xffd21f, fog: false }));
    this.marker.scale.setScalar(0.8);
    this.marker.rotation.order = 'YXZ';
    this.marker.visible = false;
    scene.add(this.marker);

    // ---- people on the pontoons
    const keys = [...RIVALS.map((r) => miniKey(r.model))];
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1, s = 2 + (i - 2.5) * 3.4, q = c.point(s, side * (c.half + 6.3)), p = new Person(keys[i % keys.length]);
      p.root.position.set(q.x, 0.6, q.z);
      p.root.rotation.y = c.at(2).h + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
      scene.add(p.root);
      this.crowd.push({ p, o: rnd() * 3 });
    }
  }

  /** The player's other race boat (the harbour screen). */
  setBoat(id: string): void {
    const b = this.boats[0], v = new BoatView(`boat-speed-${id}`, playerCharacter3d(), PLAYER_COLOR);
    this.world.scene.remove(b.v.root);
    b.v.free();
    b.v = v;
    this.world.scene.add(v.root);
  }

  private model(n: string, mat: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    for (const p of parts(n)) {
      const m = new THREE.Mesh(p.geo, mat);
      p.m.decompose(m.position, m.quaternion, m.scale);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    return g;
  }

  /** Where the player is, for the sun, the camera and pop-ups. */
  focus(out: THREE.Vector3): THREE.Vector3 {
    if (this.run) return out.set(this.run.pose.x, this.rig!.y + 1, this.run.pose.z);
    const c = this.fleet!.me;
    return out.set(c.x, c.y + 1, c.z);
  }

  shake(v: number): void { this.cam.shake = Math.max(this.cam.shake, v); }

  update(dt: number): void {
    this.own += dt;
    const time = this.fleet?.clock ?? this.t0 + this.own, amp = this.place.sea.amp;
    this.boats.forEach((b, i) => {
      b.v.update(b.c, dt, time);
      this.boatFx(b.c, dt, i, b.who < 0, b.v);
      if (b.c.ev.hit !== undefined) this.kick(this.course.solids[b.c.ev.hit], b.c);
      if (b.tag) this.tag(b.tag, b.c.x, b.c.y + (this.kind === 'sail' ? 6.6 : 2.6), b.c.z);
    });
    if (this.ghost) this.sailGhost(dt, this.fleet!.time, time);
    if (this.rig) { this.rig.update(dt, time, this.spray, this.wakes, this.place.sea.amp); }
    this.wakes.update(dt, time);
    this.spray.update(dt);

    this.kicks = this.kicks.filter((q) => (q.t += dt) < 2.6);
    this.floatAt.forEach((f, i) => {
      const q = this.kicks.length ? this.rock('float', i) : null;
      O.position.set(f.x + (q?.x ?? 0), waveY(f.x, f.z, time, amp) + 0.1 - (q?.dip ?? 0), f.z + (q?.z ?? 0)); O.rotation.set(0, 0, 0); O.scale.setScalar(1); O.updateMatrix(); this.floats.setMatrixAt(i, O.matrix);
    });
    this.floats.instanceMatrix.needsUpdate = true;
    this.bobbers.forEach((b, i) => {
      const q = this.kicks.length ? this.rock('buoy', i) : null;
      b.o.position.set(b.x + (q?.x ?? 0), waveY(b.x, b.z, time, amp) + b.y - (q?.dip ?? 0), b.z + (q?.z ?? 0));
      if (b.tilt) { b.o.rotation.x = Math.sin(time * 1.7 + b.x) * 0.1 + (q?.rx ?? 0); b.o.rotation.z = Math.cos(time * 1.4 + b.z) * 0.1 + (q?.rz ?? 0); }
    });
    this.arches.forEach((g, i) => { const q = this.kicks.length ? this.rock('leg', i) : null; g.rotation.z = q?.sway ?? 0; g.position.y = -1.1 - (q?.dip ?? 0); });
    this.pads.forEach((p, i) => { p.position.y = waveY(p.position.x, p.position.z, time, amp) * 0.8 + 0.14 + Math.sin(time * 4 + i) * 0.08; const h = p.children[1]; h.scale.setScalar(0.9 + ((time * 0.9 + i * 0.3) % 1) * 0.5); ((h as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - ((time * 0.9 + i * 0.3) % 1)); });
    this.course.gusts.forEach((g, i) => { const m = this.gusts[i]; if (!m) return; const p = gustPos(this.course, g, time); m.position.set(p.x, 0.3 * amp + 0.35, p.z); (m.material as THREE.ShaderMaterial).uniforms.uT.value = time; });
    if (this.fleet && this.kind === 'slalom') this.gates(time);
    for (const r of this.rings) {
      if (this.run!.taken.has(r.i)) { r.gone += dt; r.o.scale.setScalar(Math.max(0.01, 1 + r.gone * 3) * (r.gone > 0.22 ? 0 : 1) || 0.0001); r.o.visible = r.gone < 0.22; }
      else { r.o.visible = r.i.at > this.run!.s - 1.6; r.o.rotation.y += dt * 1.6; }
    }
    for (const c of this.crowd) { c.p.cheer(time + c.o); c.p.update(dt); }
    this.camera(dt, time);
    if (this.streaks) this.wind(dt);
    this.place.update(dt, time, this.world.camera.position);
    this.world.followSun(this.focus(V));
  }

  private kick(q: Solid, c: Craft): void {
    const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz) || 1;
    this.kicks = this.kicks.filter((o) => o.q !== q);
    if (this.kicks.length < 24) this.kicks.push({ q, t: 0, x: dx / d, z: dz / d, k: clamp((c.ev.hitV ?? 0) / 14, 0.2, 1) });
  }

  /** Where the i-th float, buoy or arch is on its way back to rest, or null when it is at rest. */
  private rock(k: Solid['k'], i: number): { x: number; z: number; rx: number; rz: number; dip: number; sway: number } | null {
    const o = this.kicks.find((q) => q.q.k === k && q.q.id === i);
    if (!o) return null;
    const out = o.k * 2.6 * o.t * Math.exp(1 - o.t * 2.4) * (1 - o.t / 2.6), w = Math.exp(-o.t * 1.9) * o.k, sw = Math.sin(o.t * 9);
    const far = k === 'float' ? 1.5 : k === 'buoy' ? 0.7 : 0;
    return { x: o.x * out * far, z: o.z * out * far, rx: o.z * w * sw * 0.8, rz: -o.x * w * sw * 0.8, dip: k === 'leg' ? 0 : Math.max(0, Math.cos(o.t * 6)) * w * 0.5, sway: w * sw * 0.07 };
  }

  private tag(s: THREE.Sprite, x: number, y: number, z: number): void {
    s.position.set(x, y, z);
    const d = this.world.camera.position.distanceTo(s.position), k = clamp(d * 0.062, 1.1, 5.4) * (this.o.portrait ? 1.15 : 0.85);
    s.scale.set(k * 1.6, k * 0.525, 1);
    (s.material as THREE.SpriteMaterial).opacity = clamp((95 - d) / 25, 0, 1) * clamp((d - 4.5) / 2, 0, 1);
  }

  private gates(t: number): void {
    const f = this.fleet!, g = this.course.gates;
    this.banners.forEach((b, i) => {
      const m = b.material as THREE.MeshBasicMaterial;
      if (i === f.gate) { m.color.set(0xffe14a); m.opacity = 0.55 + Math.sin(t * 7) * 0.2; }
      else if (i < f.gate) m.opacity = damp(m.opacity, 0, 5, 0.016);
      else { m.color.set(0x9ff3ff); m.opacity = 0.28; }
    });
    const q = g[f.gate];
    this.marker.visible = !!q && !f.done;
    if (q) { const p = this.course.point(q.s, q.d); this.marker.position.set(p.x, 4.6 + Math.sin(t * 5) * 0.35, p.z); this.marker.rotation.set(Math.PI / 2, p.h, 0); }
  }

  /** A gate just passed: colour its ribbon. */
  gateFlash(i: number, ok: boolean): void { const m = this.banners[i]?.material as THREE.MeshBasicMaterial | undefined; if (m) { m.color.set(ok ? 0x5dff7a : 0xff4a4a); m.opacity = 1; } }

  private sailGhost(dt: number, t: number, time: number): void {
    const f = this.fleet!, g = f.ghost!, c = this.ghostCraft!, k = clamp(t / g.step, 0, g.n - 1.001), i = Math.floor(k), q = k - i, j = Math.min(i + 1, g.n - 1);
    const x = lerp(g.x[i], g.x[j], q), z = lerp(g.z[i], g.z[j], q);
    Object.assign(c, { x, z, y: waveY(x, z, time, this.place.sea.amp), h: g.h[i] + wrapPi(g.h[j] - g.h[i]) * q, steer: g.w[i], u: 18, air: false, vy: 0, ramp: -1, sliding: false, boosting: false, push: 0 });
    this.ghost!.update(c, dt, time);
    // gone while it sails through the player: one see-through hull inside another reads as a sunken boat
    const seen = clamp((Math.hypot(x - f.me.x, z - f.me.z) - 4.5) / 6, 0, 1);
    this.ghost!.fade(seen * 0.5);
    const show = seen > 0.03 && t > 0.2 && i < g.n - 2;
    this.ghost!.root.visible = this.ghostTag!.visible = show;
    this.tag(this.ghostTag!, x, 3, z);
  }

  private boatFx(c: Craft, dt: number, i: number, me: boolean, v: BoatView): void {
    const fx = Math.sin(c.h), fz = Math.cos(c.h), len = this.kind === 'sail' ? 1.9 : 1.8;
    this.wakes.feed(i, c.x - fx * len, c.z - fz * len, c.h, c.air ? 0 : clamp(c.u / 12, 0, 1));
    const near = Math.hypot(c.x - this.cam.x, c.z - this.cam.z) < 70;
    if (!near) return;
    const sp = this.spray;
    if (c.ev.landed && c.ev.landed > 2) for (let k = 0; k < (me ? 26 : 10); k++) { const a = Math.random() * 6.28, q = 2 + Math.random() * 5; sp.emit({ x: c.x + Math.sin(a), y: c.y + 0.2, z: c.z + Math.cos(a), vx: Math.sin(a) * q + fx * c.u * 0.45, vy: 3 + Math.random() * 6, vz: Math.cos(a) * q + fz * c.u * 0.45, life: 0.8, size: 0.35, grow: 1.1, alpha: 0.85, gravity: 13 }); }
    const rate = c.air ? 0 : clamp((c.u - 6) / 16, 0, 1) * (me ? 1 : 0.4) * (1 + Math.abs(c.w) * 0.12);
    const n = rate * dt * 130 + (this.sprayT % 1);
    for (let k = 0; k < Math.floor(n); k++) {
      const s = Math.random() < 0.5 ? -1 : 1, out = 0.95 * HULL, back = -0.3 + Math.random() * 1.6;
      const slide = clamp(-c.w * s * 0.14, 0, 1.2);
      sp.emit({ x: c.x - fz * s * out + fx * back, y: c.y + 0.1, z: c.z + fx * s * out + fz * back, vx: -fz * s * (2 + Math.random() * 3 + slide * 4) + fx * c.u * 0.55, vy: 1.6 + Math.random() * 2.4 + slide * 2.4, vz: fx * s * (2 + Math.random() * 3 + slide * 4) + fz * c.u * 0.55, life: 0.5 + Math.random() * 0.3, size: 0.12, grow: 0.42, alpha: 0.72, gravity: 11, color: this.place.look.foam });
    }
    if (me) this.sprayT = n - Math.floor(n);
    if ((c.boosting || c.push > 0) && Math.random() < dt * 80) for (const s of [-0.5, 0.5]) sp.emit({ x: c.x - fx * 2 - fz * s, y: c.y + 0.5, z: c.z - fz * 2 + fx * s, vx: fx * c.u * 0.4 + (Math.random() - 0.5) * 2, vy: 0.6 + Math.random(), vz: fz * c.u * 0.4 + (Math.random() - 0.5) * 2, life: 0.26, size: 0.6, grow: 0.1, alpha: 0.95, color: Math.random() < 0.5 ? 0xffc93a : c.boosting ? 0xff7a2a : 0x7ff0ff });
    void v;
  }

  /** Drops flying up where the player is (a splash, a fall). */
  splash(x: number, z: number, n: number, color?: number): void {
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, q = 1 + Math.random() * 5; this.spray.emit({ x, y: 0.4, z, vx: Math.sin(a) * q, vy: 4 + Math.random() * 6, vz: Math.cos(a) * q, life: 0.9, size: 0.3, grow: 0.9, alpha: 0.9, gravity: 13, color: color ?? this.place.look.foam }); }
  }

  confetti(p: THREE.Vector3, n: number): void {
    const cs = [0xffd23a, 0xff5a4a, 0x3fc8ff, 0x7be05a, 0xb98bff, 0xffffff];
    for (let k = 0; k < n; k++) this.spray.emit({ x: p.x + (Math.random() - 0.5) * 9, y: p.y + 6 + Math.random() * 4, z: p.z + (Math.random() - 0.5) * 5, vx: (Math.random() - 0.5) * 5, vy: 1 + Math.random() * 3, vz: (Math.random() - 0.5) * 5, life: 2.6, size: 0.24, grow: 0.2, gravity: 3, drag: 0.8, color: cs[k % cs.length] });
  }

  private wind(dt: number): void {
    const c = this.course, wx = -Math.sin(c.wind), wz = -Math.cos(c.wind), me = this.fleet!.me;
    this.streakAt.forEach((s, i) => {
      s.x += wx * 17 * dt; s.z += wz * 17 * dt; s.k += dt * 0.7;
      if (s.k > 1 || Math.hypot(s.x - me.x, s.z - me.z) > 46) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 38; s.x = me.x + Math.sin(a) * r; s.z = me.z + Math.cos(a) * r; s.k = 0; }
      const k = Math.sin(s.k * Math.PI);
      O.position.set(s.x, 1.1 + (i % 5) * 0.55, s.z); O.rotation.set(0, c.wind, 0); O.scale.set(1, 1, Math.max(0.01, k)); O.updateMatrix();
      this.streaks!.setMatrixAt(i, O.matrix);
    });
    this.streaks!.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- the camera

  /** Slow turn round the boat before the start (0 stops it). */
  intro(k: number): void { this.cam.orbit = k; }

  private camera(dt: number, time: number): void {
    const cam = this.cam, P = this.o.portrait, camera = this.world.camera;
    let x: number, z: number, y: number, h: number, back: number, up: number, look: number, fov: number, lookY: number;
    if (this.run) {
      const r = this.run, bp = r.boatPose, p = r.pose;
      x = p.x; z = p.z; h = bp.h + wrapPi(p.h - bp.h) * 0.4;
      y = Math.max(0, this.rig!.y) * 0.55;
      back = P ? 9.6 : 7.6; up = P ? 4.9 : 3.5; look = P ? 4.6 : 7.5; lookY = P ? 0.2 : 1.4; fov = P ? 64 : 58;
      // keep the tow boat in the picture too
      x = lerp(x, bp.x, P ? 0.2 : 0.12); z = lerp(z, bp.z, P ? 0.2 : 0.12);
      const ax = bp.x - x, az = bp.z - z;
      h += wrapPi(Math.atan2(ax, az) - h) * (P ? 0.5 : 0.22);
    } else {
      const c = this.fleet!.me, sail = this.kind === 'sail';
      x = c.x; z = c.z; y = c.y * (c.air || c.ramp >= 0 ? 0.6 : 0.35);
      const slip = clamp(Math.atan2(c.w, Math.max(6, c.u)), -0.5, 0.5);
      h = c.h - slip * 0.45;
      back = (P ? 11.4 : 9.4) + (sail ? 4.6 : 0); up = (P ? 5.7 : 4.3) + (sail ? 2.4 : 0); look = 6.5; lookY = sail ? 2.5 : 1.2;
      fov = (P ? 66 : 57) + clamp((c.u - 20) / 14, 0, 1) * 9;
    }
    if (!cam.init) { cam.h = h; cam.x = x; cam.y = y; cam.z = z; cam.fov = fov; cam.init = true; }
    cam.h += wrapPi(h - cam.h) * (1 - Math.exp(-(this.kind === 'sail' ? 2.2 : 4.4) * dt));
    cam.x = x; cam.z = z; cam.y = damp(cam.y, y, 6, dt);
    cam.fov = damp(cam.fov, fov, 3, dt);
    cam.shake = damp(cam.shake, 0, 7, dt);
    const a = cam.h + cam.orbit * 1.9, k = 1 + cam.orbit * 0.35, sn = Math.sin(a), cs = Math.cos(a);
    const jx = (Math.sin(time * 61) + Math.sin(time * 37)) * cam.shake * 0.14, jy = Math.sin(time * 53) * cam.shake * 0.16;
    const px = cam.x - sn * back * k, pz = cam.z - cs * back * k, sea = waveY(px, pz, time, this.place.sea.amp);
    camera.position.set(px + jx, Math.max(cam.y + up * (1 - cam.orbit * 0.25), sea + 1.2) + jy, pz);
    const f = look * (1 - cam.orbit);
    V2.set(cam.x + Math.sin(cam.h) * f, cam.y + lookY, cam.z + Math.cos(cam.h) * f);
    camera.lookAt(V2);
    if (Math.abs(camera.fov - cam.fov) > 0.01) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  }
}

// ------------------------------------------------------------------ the wakeboard rider

/** Heights and turns of the rider and the tow boat, from the run's numbers. */
class Rider {
  y = 0;
  readonly boat: BoatView;
  readonly me: Person;
  private group = new THREE.Group();
  private body = new THREE.Group();
  private board: THREE.Mesh;
  private rope: THREE.Mesh;
  private crest: THREE.Mesh;
  private craft: Craft;
  private squat = 0;

  constructor(scene: THREE.Scene, readonly run: WakeRun, readonly amp: number) {
    this.boat = new BoatView('boat-tow-a', miniKey(RIVALS[1].model), 0xffffff);
    this.boat.sink = 0.35;
    scene.add(this.boat.root);
    this.craft = { x: 0, y: 0, z: 0, h: 0, u: 0, w: 0, vy: 0, steer: 0, air: false, ramp: -1, waves: amp, boosting: false, push: 0, sliding: false, spinK: 0, drive: 0, course: run.course } as unknown as Craft;
    this.me = new Person(playerCharacter3d(), false, 1.08);
    this.board = new THREE.Mesh(boardGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.board.castShadow = true;
    this.body.add(this.me.root, this.board);
    this.me.root.position.y = 0.12;
    this.group.add(this.body);
    this.body.position.y = 0.75;
    this.me.root.position.y -= 0.75; this.board.position.y -= 0.68;
    scene.add(this.group);
    this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xfff6d8 }));
    this.rope.frustumCulled = false;
    scene.add(this.rope);
    this.crest = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, vertexColors: true, depthWrite: false, side: THREE.DoubleSide }));
    const N = 22, idx: number[] = [];
    this.crest.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    for (let q = 0; q < 2; q++) for (let i = 0; i < N - 1; i++) for (let e = 0; e < 2; e++) { const o = (q * N + i) * 3 + e; idx.push(o, o + 3, o + 1, o + 1, o + 3, o + 4); }
    this.crest.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 2 * 3 * 4).fill(1), 4).setUsage(THREE.DynamicDrawUsage));
    this.crest.geometry.setIndex(idx);
    this.crest.frustumCulled = false;
    this.crest.renderOrder = 1;
    scene.add(this.crest);
  }

  update(dt: number, t: number, spray: Spray, wakes: Wakes, amp: number): void {
    const r = this.run, p = r.pose, b = r.boatPose, c = this.craft;
    c.x = b.x; c.z = b.z; c.h = b.h; c.u = r.v; c.steer = clamp(-b.k * 30, -1, 1); c.y = waveY(b.x, b.z, t, amp);
    this.boat.update(c, dt, t);
    const bx = Math.sin(b.h), bz = Math.cos(b.h);
    wakes.feed(0, b.x - bx * 3, b.z - bz * 3, b.h, clamp(r.v / 12, 0, 1));
    const sea = waveY(p.x, p.z, t, amp), wet = r.down > 0;
    this.y = (r.air ? 0 : sea) + r.y + (r.air ? sea * 0.5 : 0);
    // the way the board points: into the swing
    const head = p.h - Math.atan2(r.vd, Math.max(8, r.v)) * 0.8;
    this.group.position.set(p.x, this.y, p.z);
    this.group.rotation.y = head;
    const lean = clamp(r.steer * 0.5 + r.vd * 0.02, -0.75, 0.75);
    const flip = r.flipT >= 0 ? -r.flipT * Math.PI * 2 : 0;
    this.body.rotation.set(flip + (r.air ? 0 : -0.1), r.yaw + (r.fakie && !r.air ? 0 : 0), r.air ? 0 : lean, 'YXZ');
    // sideways on the board, looking where it goes
    this.me.root.rotation.y = 1.05;
    this.me.pose.head = [0, -0.75, 0];
    this.squat = damp(this.squat, r.air ? (r.grabbing ? 1 : 0.35) : r.charge, 14, dt);
    if (wet) { this.me.play('fall', 0.1); this.me.pose.torso = [0, 0, 0]; }
    else if (r.air) { this.me.play(r.grabbing ? 'crouch' : r.airTime < 0.25 ? 'jump' : 'holding-both', 0.1); this.me.pose['arm-left'] = r.grabbing ? [0, 0, -0.5] : [0, 0, 0]; this.me.pose['arm-right'] = [0, 0, 0]; }
    else { this.me.play(r.charge > 0.06 ? 'crouch' : 'holding-both', 0.12); this.me.pose['arm-left'] = this.me.pose['arm-right'] = [0, 0, 0]; }
    this.me.update(dt);
    this.group.visible = !(r.safe > 0 && Math.floor(t * 12) % 2 === 0);
    this.board.visible = true;
    // the rope: from the boat's stern post to the hands
    this.group.updateMatrixWorld(true);
    const from = V.set(b.x - bx * 2.6, c.y + 1.9, b.z - bz * 2.6);
    this.rope.visible = !wet;
    if (!wet) { this.me.hands(V2); this.rope.position.copy(from); this.rope.lookAt(V2); this.rope.scale.z = from.distanceTo(V2); }
    if (!r.air && !wet && r.v > 6) {
      wakes.feed(1, p.x, p.z, head, 0.6 + Math.abs(r.steer) * 0.4);
      const n = (0.3 + Math.abs(r.steer)) * dt * 70, fx = Math.sin(p.h), fz = Math.cos(p.h), s = Math.sign(r.steer) || 1;
      for (let i = 0; i < n; i++) if (Math.random() < n - i) spray.emit({ x: p.x, y: this.y + 0.1, z: p.z, vx: fz * s * (2 + Math.random() * 4) + fx * r.v * 0.5, vy: 1.5 + Math.random() * 3.2 * (0.4 + Math.abs(r.steer)), vz: -fx * s * (2 + Math.random() * 4) + fz * r.v * 0.5, life: 0.55, size: 0.16, grow: 0.55, alpha: 0.75, gravity: 11 });
    } else wakes.feed(1, p.x, p.z, head, 0);
    this.crests(t, amp);
  }

  /** The two rolling crests behind the boat. */
  private crests(t: number, amp: number): void {
    const N = 22, a = this.crest.geometry.attributes.position as THREE.BufferAttribute, col = this.crest.geometry.attributes.color as THREE.BufferAttribute, r = this.run, q: Pose = { x: 0, z: 0, h: 0, k: 0 };
    const v = clamp(r.v / 12, 0, 1);
    for (let side = 0; side < 2; side++) for (let i = 0; i < N; i++) {
      const back = 2.4 + i * 1.15, k = Math.min(1, back / 7), d = (side ? 1 : -1) * lerp(1, CREST, k) , fade = clamp((N - 1 - i) / 7, 0, 1) * v;
      for (let e = 0; e < 3; e++) {
        // white on the ridge, clear at the foot, growing out of the boat's stern
        col.setW((side * N + i) * 3 + e, e === 1 ? 0.85 * fade * Math.min(1, i / 3) : 0);
        r.course.point(r.boat - back, d + (e - 1) * (0.75 + k * 0.25), q);
        a.setXYZ((side * N + i) * 3 + e, q.x, waveY(q.x, q.z, t, amp) + (e === 1 ? CREST_H * fade * k : 0.03), q.z);
      }
    }
    a.needsUpdate = col.needsUpdate = true;
    this.crest.geometry.computeVertexNormals();
  }
}

// ------------------------------------------------------------------ small shapes

function chevrons(): THREE.BufferGeometry {
  const pos: number[] = [];
  for (const z0 of [-0.75, 0, 0.75]) for (const s of [-1, 1]) { const w = 0.24; pos.push(0, 0, z0 + 0.3, s, 0, z0 - 0.3, s, 0, z0 - 0.3 - w, 0, 0, z0 + 0.3, s, 0, z0 - 0.3 - w, 0, 0, z0 + 0.3 - w); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

/** A red and white life ring, the wakeboard's pick-up. */
export function lifebuoy(): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(0.56, 0.19, 10, 32), p = g.attributes.position as THREE.BufferAttribute, c = new Float32Array(p.count * 3);
  const R = new THREE.Color(0xff4a3d), W = new THREE.Color(0xffffff);
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)); (Math.cos(a * 4) > 0.2 ? W : R).toArray(c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/** The wakeboard: a thin rounded plank with turned-up ends and a bright stripe. */
function boardGeo(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.62, 0.09, 1.9, 6, 1, 14), p = g.attributes.position as THREE.BufferAttribute, c = new Float32Array(p.count * 3);
  const A = new THREE.Color(PLAYER_COLOR), B = new THREE.Color(0xff5a3c), D = new THREE.Color(0x12406e);
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) / 0.95, x = p.getX(i), k = Math.abs(z);
    p.setXYZ(i, x * Math.sqrt(Math.max(0.05, 1 - Math.pow(k, 5))), p.getY(i) + Math.pow(k, 4) * 0.22, p.getZ(i));
    (Math.abs(z) < 0.12 ? D : Math.abs(Math.abs(z) - 0.55) < 0.12 ? B : A).toArray(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}

