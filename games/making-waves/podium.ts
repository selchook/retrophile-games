// Making Waves: the ceremony. A floating stage by the harbour's stands with the three blocks, the
// cup, the best three sailors on them and the rest cheering beside; the camera drifts past, confetti
// falls. When the player missed the podium they stand in front of it and clap.
import { THREE, miniKey, playerCharacter3d, type World3D } from '@core/three';
import { Course, course } from './course';
import { Person } from './people';
import { Spray } from './sea';
import { buildPlace, type Place } from './places';
import { nameTag } from './boats';
import { CORAL, NAVY, OCEAN, SUN, css } from './paint';
import { PLAYER_COLOR, RIVALS, type HarbourId } from './defs';

const BLOCKS: { x: number; h: number }[] = [{ x: 0, h: 1.55 }, { x: -2.5, h: 1.05 }, { x: 2.5, h: 0.7 }];

export class PodiumView {
  readonly place: Place;
  readonly course: Course;
  private people: { p: Person; o: number; cheer: boolean }[] = [];
  private stage = new THREE.Group();
  private cup = new THREE.Group();
  private spray: Spray;
  private t = 0;
  private drop = 0;

  constructor(private world: World3D, harbour: HarbourId, order: number[], private o: { portrait: boolean; height: number; font: string; youName: string }, private t0: number) {
    this.course = course(harbour, 'race');
    this.place = buildPlace(world, harbour, this.course);
    const s = this.stage, box = (x: number, y: number, z: number, w: number, h: number, d: number, col: number): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: col }));
      m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; s.add(m);
    };
    // the raft: planks, a coral edge, floats under it
    box(0, 0, 0, 15, 0.5, 8.4, 0xe2a662);
    for (let i = -7; i <= 7; i++) box(i, 0.5, 0, 0.92, 0.05, 8.3, i % 2 ? 0xf0bd7c : 0xe7ae6a);
    for (const [x, z, w, d] of [[0, 4.25, 15.4, 0.24], [0, -4.25, 15.4, 0.24], [7.6, 0, 0.24, 8.6], [-7.6, 0, 0.24, 8.6]]) box(x, 0.1, z, w, 0.52, d, CORAL);
    BLOCKS.forEach((b, i) => {
      box(b.x, 0.55, -0.6, 2.4, b.h, 2.2, i ? NAVY : OCEAN);
      box(b.x, 0.55 + b.h, -0.6, 2.5, 0.1, 2.3, 0xffffff);
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d')!;
      g.font = `900 104px ${o.font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.lineWidth = 16; g.strokeStyle = '#0a2a4a'; g.strokeText(String(i + 1), 64, 68);
      g.fillStyle = css([SUN, 0xe3ebf2, 0xf0a566][i]); g.fillText(String(i + 1), 64, 68);
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
      const q = Math.min(1.1, b.h * 0.92), m = new THREE.Mesh(new THREE.PlaneGeometry(q, q), new THREE.MeshBasicMaterial({ map: tx, transparent: true }));
      m.position.set(b.x, 0.55 + b.h / 2, 0.52); s.add(m);
    });
    // the cup on its stand
    const gold = new THREE.MeshPhongMaterial({ color: 0xffc93a, emissive: 0x7a4a00, shininess: 90, specular: 0xffffff });
    const prof = [[0.02, 0], [0.42, 0], [0.42, 0.1], [0.14, 0.2], [0.1, 0.45], [0.3, 0.62], [0.5, 0.95], [0.54, 1.3], [0.48, 1.3], [0.02, 0.85]].map(([x, y]) => new THREE.Vector2(x, y));
    this.cup.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 24), gold));
    for (const k of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 8, 16), gold); h.position.set(k * 0.56, 1, 0); this.cup.add(h); }
    this.cup.traverse((m) => { m.castShadow = true; });
    box(-5.2, 0.55, 1.4, 1.1, 0.9, 1.1, NAVY);
    this.cup.position.set(-5.2, 1.45, 1.4);
    s.add(this.cup);
    // the people: the best three up, the others beside; the player always where the camera sees them
    const key = (who: number): string => (who < 0 ? playerCharacter3d() : miniKey(RIVALS[who].model));
    order.forEach((who, i) => {
      const p = new Person(key(who), false, 1.12), top = i < 3;
      const side = [[-4.4, 2.6], [4.4, 2.6], [5.6, 0.6]][Math.max(0, i - 3)];
      const x = top ? BLOCKS[i].x : who < 0 ? 0 : side[0], z = top ? -0.6 : who < 0 ? 2.6 : side[1], y = top ? 0.65 + BLOCKS[i].h : 0.55;
      p.root.position.set(x, y, z);
      if (who < 0 && !top) p.root.rotation.y = 0.35;
      s.add(p.root);
      this.people.push({ p, o: i * 0.7, cheer: top });
      if (top || who < 0) {
        const tag = nameTag(who < 0 ? o.youName : RIVALS[who].name, who < 0 ? PLAYER_COLOR : RIVALS[who].color, o.font);
        tag.position.set(x, y + 1.95, z); tag.scale.set(2.1, 0.69, 1);
        s.add(tag);
      }
    });
    const at = this.course.point(26, 0);
    s.position.set(at.x, -0.1, at.z);
    s.rotation.y = at.h;
    world.scene.add(s);
    this.spray = new Spray(420, o.height * 0.95);
    world.scene.add(this.spray.points);
    this.update(0);
  }

  update(dt: number): void {
    this.t += dt;
    const t = this.t, time = this.t0 + t, s = this.stage, P = this.o.portrait;
    s.position.y = -0.1 + Math.sin(time * 1.1) * 0.06;
    s.rotation.z = Math.sin(time * 0.9) * 0.008;
    this.cup.rotation.y += dt * 0.9;
    for (const c of this.people) { if (c.cheer) c.p.cheer(time + c.o); else c.p.play('emote-yes'); c.p.update(dt); }
    this.drop -= dt;
    if (this.drop <= 0 && t < 9) {
      this.drop = 0.07;
      const cs = [SUN, CORAL, 0x3fc8ff, 0x7be05a, 0xb98bff, 0xffffff], a = (Math.random() - 0.5) * 13, d = (Math.random() - 0.5) * 7;
      const cx = Math.cos(s.rotation.y), sx = Math.sin(s.rotation.y);
      for (let i = 0; i < 4; i++) this.spray.emit({ x: s.position.x + cx * a + sx * d, y: 8 + Math.random() * 2, z: s.position.z - sx * a + cx * d, vx: (Math.random() - 0.5) * 3, vy: -0.5, vz: (Math.random() - 0.5) * 3, life: 3, size: 0.2, grow: 0.2, gravity: 2.2, drag: 0.9, color: cs[Math.floor(Math.random() * cs.length)] });
    }
    this.spray.update(dt);
    // the camera drifts from one side to the middle, a little above the raft
    const cam = this.world.camera, k = 1 - Math.exp(-t * 0.55), a = s.rotation.y + (0.75 - k * 0.62) + Math.sin(t * 0.3) * 0.05, R = (P ? 19.5 : 12.5) + (1 - k) * 7, y = (P ? 5 : 3.8) + (1 - k) * 3;
    cam.position.set(s.position.x + Math.sin(a) * R, y, s.position.z + Math.cos(a) * R);
    cam.lookAt(s.position.x, P ? 2.8 : 2.7, s.position.z);
    const fov = P ? 58 : 46;
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    this.place.update(dt, time, cam.position);
    this.world.followSun(s.position);
  }
}
