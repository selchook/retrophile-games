// The island on screen: every cube of a level as a sprite in one container, sorted by depth
// (x + y + z, nearer drawn later) every time something moves, the items on the tops, the crank
// and slider knobs, the seams of the visual joins, and the hero. The play scene drives it; the
// menu uses one as its floating backdrop.
import Phaser from 'phaser';
import { CHARACTER_FRAME } from '@core';
import {
  DIRS, HH, HW, VH, blockPos, cellOf, depthOf, facing, ladderDir, ladderFace, layout, project, rotate, rotorAngle, screenDir,
  type DoorJoin, type Geometry, type LadderJoin, type Level, type RotorDef, type TrackDef, type Vec,
} from './model';
import { ACCENTS } from './art';

const KNOB_PX = 92;
/** How far above the face's top corner a ladder's rails reach (its texture's origin y). */
export const LADDER_TOP = 10 / 106;
/** Depth step per unit of x + y + z (room for the overlays between two depths). */
const D = 10;
export const GEM_TEX = ['pi-gem-green', 'pi-gem-yellow', 'pi-gem-blue', 'pi-gem-red', 'pi-gem-green', 'pi-gem-purple', 'pi-gem-rose', 'pi-gem-star'];
/** Display scale of each gem texture (the 128 px platformer gems and the smaller puzzle and physics ones). */
const GEM_SCALE: Record<string, number> = { 'pi-gem-purple': 0.66, 'pi-gem-rose': 0.66, 'pi-gem-star': 1 };
/** How faint a sun or moon stone of the other layer is drawn. */
const GHOST = 0.2;
export const KEY_TEX: Record<string, string> = { yellow: 'pi-key-yellow', green: 'pi-key-green', blue: 'pi-key-blue', orange: 'pi-key-orange' };

interface ItemView { obj: Phaser.GameObjects.Image; kind: 'gem' | 'key' | 'pad' | 'plate' | 'sail' | 'bell'; base: number }

export interface Rect { x: number; y: number; w: number; h: number }

/** Hero pose per screen direction (DIRS index): idle and the two walking frames, and the flip. */
const FACING: { idle: string; walk: [string, string]; flip: boolean }[] = [
  { idle: 'back', walk: ['walkup1', 'walkup2'], flip: false },     // up-right
  { idle: 'stand', walk: ['walk1', 'walk2'], flip: false },        // down-right
  { idle: 'stand', walk: ['walk1', 'walk2'], flip: true },         // down-left
  { idle: 'back', walk: ['walkup1', 'walkup2'], flip: true },      // up-left
];

export class IslandView {
  readonly root: Phaser.GameObjects.Container;
  /** Display values of the mechanisms (fractional while one moves). */
  mech: number[];
  opened = 0;
  heroBlock: number;
  facing = 2;
  readonly blockImg = new Map<number, Phaser.GameObjects.Image>();
  private items = new Map<number, ItemView>();
  private gone = new Set<number>();
  private plateOn = new Set<number>();
  readonly knobs = new Map<number, Phaser.GameObjects.Container>();
  private knobFace = new Map<number, 'r' | 'l' | 't'>();
  private seams: Phaser.GameObjects.Image[] = [];
  private visualJoins: { a: number; b: number }[] = [];
  hero?: Phaser.GameObjects.Image;
  /** A soft silhouette over everything, shown while the view hides the hero's top. */
  private heroGhost?: Phaser.GameObjects.Image;
  private heroHidden = false;
  private shadow?: Phaser.GameObjects.Image;
  private heroWalk: { from: number; to: number; t: number; visual: boolean; climb?: LadderJoin; door?: DoorJoin } | null = null;
  /** Ladder images per ladder (one per block of its length). */
  private ladderImgs: Phaser.GameObjects.Image[][] = [];
  /** Rail beads per track mechanism. */
  private rails = new Map<number, Phaser.GameObjects.Image[]>();
  /** The arches of the moon gates (two per pair). */
  private arches: { door: number; block: number; dir: Vec; arch: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image }[] = [];
  private openDoors = new Set<number>();
  /** The totem's painted eyes (on its head) and where they look. */
  private eyes = new Map<number, Phaser.GameObjects.Image>();
  /** A totem's display offset while it walks (world units, from its new place back to the old). */
  private totemShift = new Map<number, Vec>();
  heroPose = 'stand';
  private heroLift = 0;
  private pos = new Map<number, Vec>();
  private dirty = true;
  private clock = 0;
  private heroScale: number;
  /** While true the hero sprite is left to the caller. */
  heroFree = false;
  /** The level-opening rise: 0 → 1 (blocks fly up into place in depth order). */
  private riseT = 1;
  private riseOrder = new Map<number, number>();

  constructor(readonly scene: Phaser.Scene, readonly level: Level, o: { hero?: boolean; heroScale?: number; knobs?: boolean } = {}) {
    this.root = scene.add.container(0, 0);
    this.mech = level.mechs.map((m) => m.start);
    this.heroBlock = level.start;
    this.heroScale = o.heroScale ?? 0.56;
    for (const b of level.blocks) {
      const [atlas, frame] = ['iso', b.tile];
      const img = scene.add.image(0, 0, atlas, frame).setOrigin(0.5, HH / 128);
      this.blockImg.set(b.id, img);
      this.root.add(img);
      const it = b.item;
      if (!it) continue;
      if (it.kind === 'gem') {
        const gi = level.gems.indexOf(b.id);
        const tex = GEM_TEX[level.chapter] ?? GEM_TEX[0];
        this.addItem(b.id, scene.add.image(0, 0, tex).setScale(GEM_SCALE[tex] ?? 0.46).setOrigin(0.5, 0.75), 'gem', gi);
      } else if (it.kind === 'key') {
        this.addItem(b.id, scene.add.image(0, 0, KEY_TEX[it.color]).setScale(0.5).setOrigin(0.5, 0.8), 'key', 0);
      } else if (it.kind === 'goal') {
        const pad = scene.add.image(0, 0, 'pi-pad').setOrigin(0.5).setTint(ACCENTS[level.chapter]).setBlendMode(Phaser.BlendModes.ADD);
        this.addItem(b.id, pad, 'pad', 0);
      } else if (it.kind === 'plate') {
        const look = level.plates[it.plate].look ?? 'plate';
        if (look === 'plate') this.addItem(b.id, scene.add.image(0, 0, 'pi-plate').setOrigin(0.5), 'plate', it.plate);
        else this.addItem(b.id, scene.add.image(0, 0, look === 'sail' ? 'pi-sail' : 'pi-bell').setOrigin(0.5, 0.86), look, it.plate);
      }
    }
    if (o.knobs !== false) {
      level.mechs.forEach((m, i) => {
        if (m.handle === undefined) return;
        const tex = m.kind === 'slider' ? 'pi-slide' : m.kind === 'track' ? 'pi-wheel' : m.kind === 'phase' ? 'pi-dial' : m.kind === 'rotor' && m.world ? 'pi-turn' : 'pi-crank';
        // a pillar knob sits on the pillar's narrow side: drawn a little smaller (its tap area stays)
        const px = m.kind === 'slider' ? 76 : KNOB_PX;
        const face = scene.add.image(0, 0, tex).setDisplaySize(px, px);
        const ring = scene.add.image(0, 0, 'pi-glow').setDisplaySize(KNOB_PX * 1.6, KNOB_PX * 1.6).setTint(0xfff3b0).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
        const c = scene.add.container(0, 0, [ring, face]);
        c.setData('ring', ring).setData('face', face);
        if (m.kind === 'slider') {
          const v = project(m.axis);
          face.setRotation(Math.atan2(v.y, v.x) + Math.PI / 2);
        }
        this.knobs.set(i, c);
        this.root.add(c);
      });
    }
    // ladders: one painted segment per block of their length, on the side they hang from
    for (const l of level.ladders) {
      const imgs: Phaser.GameObjects.Image[] = [];
      for (let k = 0; k < l.len; k++) { const img = scene.add.image(0, 0, 'pi-ladder-r'); imgs.push(img); this.root.add(img); }
      this.ladderImgs.push(imgs);
    }
    // rails: a string of beads along each raft's track
    level.mechs.forEach((m, i) => {
      if (m.kind !== 'track') return;
      const beads: Phaser.GameObjects.Image[] = [];
      const n = m.loop ? m.stops.length : m.stops.length - 1;
      for (let k = 0; k < n; k++) {
        const a = m.stops[k], b2 = m.stops[(k + 1) % m.stops.length];
        const len = Math.abs(b2[0] - a[0]) + Math.abs(b2[1] - a[1]) + Math.abs(b2[2] - a[2]);
        const per = Math.max(2, Math.round(len * 3));
        for (let j = 0; j < per; j++) {
          const img = scene.add.image(0, 0, 'pi-bead').setData('v', k + j / per);
          beads.push(img);
          this.root.add(img);
        }
      }
      if (!m.loop) { const img = scene.add.image(0, 0, 'pi-bead').setData('v', n); beads.push(img); this.root.add(img); }
      this.rails.set(i, beads);
    });
    // moon gates: an arch on each of a pair's two tops, glowing while the pair is open
    level.doors.forEach((d, i) => {
      for (const [block, dir] of [[d.a, d.dirA], [d.b, d.dirB]] as const) {
        const arch = scene.add.image(0, 0, 'pi-arch-r').setOrigin(0.5, 120 / 136).setScale(1.2);
        const glow = scene.add.image(0, 0, 'pi-arch-glow-r').setOrigin(0.5, 120 / 136).setScale(1.2).setBlendMode(Phaser.BlendModes.ADD).setTint(ACCENTS[level.chapter]);
        this.root.add([glow, arch]);
        this.arches.push({ door: i, block, dir, arch, glow });
      }
    });
    // a totem's head gets a calm painted face that blinks now and then
    level.mechs.forEach((m, i) => {
      if (m.kind !== 'totem') return;
      const img = scene.add.image(0, 0, 'pi-eyes').setOrigin(0.5, 0);
      this.eyes.set(i, img);
      this.root.add(img);
      scene.time.addEvent({
        delay: 2600 + i * 900, loop: true,
        callback: () => { if (img.active) scene.tweens.add({ targets: img, scaleY: 0.15, duration: 90, yoyo: true, ease: 'Quad.easeIn' }); },
      });
    });
    if (o.hero !== false) {
      this.shadow = scene.add.image(0, 0, 'pi-shadow').setOrigin(0.5);
      this.hero = scene.add.image(0, 0, 'pc-stand').setOrigin(0.5, CHARACTER_FRAME.originY).setScale(this.heroScale);
      this.heroGhost = scene.add.image(0, 0, 'pc-stand').setOrigin(0.5, CHARACTER_FRAME.originY).setTintFill(0xffffff).setAlpha(0);
      this.heroGhost.depth = 1e6 - 10;
      this.root.add([this.shadow, this.hero, this.heroGhost]);
    }
    this.refresh();
  }

  private addItem(block: number, obj: Phaser.GameObjects.Image, kind: ItemView['kind'], base: number): void {
    this.items.set(block, { obj, kind, base });
    this.root.add(obj);
  }

  /** Marks the layout as changed; refresh() then runs on the next update. */
  touch(): void { this.dirty = true; }

  /** Top-face centre of a block in the container's coordinates (current display layout). */
  topOf(id: number): { x: number; y: number } {
    const p = this.pos.get(id) ?? this.level.blocks[id].pos;
    return project(p);
  }

  /** A container point in scene coordinates. */
  toScene(x: number, y: number): { x: number; y: number } {
    return { x: this.root.x + x * this.root.scaleX, y: this.root.y + y * this.root.scaleY };
  }

  /** A scene point in container coordinates. */
  fromScene(x: number, y: number): { x: number; y: number } {
    return { x: (x - this.root.x) / this.root.scaleX, y: (y - this.root.y) / this.root.scaleY };
  }

  /** Bounding box (container coordinates) of every block for mechanism values. */
  bounds(mech: number[], opened: number): Rect {
    const ps = layout(this.level, mech, opened, false);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of ps.values()) {
      const s = project(p);
      x0 = Math.min(x0, s.x - HW); x1 = Math.max(x1, s.x + HW);
      y0 = Math.min(y0, s.y - HH - 70); y1 = Math.max(y1, s.y + HH + VH);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  /** Places and scales the container so the box fits the screen rectangle. */
  fit(box: Rect, area: Rect, maxScale = 1.1): void {
    const s = Math.min(area.w / box.w, area.h / box.h, maxScale);
    this.root.setScale(s);
    this.root.setPosition(area.x + area.w / 2 - (box.x + box.w / 2) * s, area.y + area.h / 2 - (box.y + box.h / 2) * s);
    this.dirty = true;
  }

  get scale(): number { return this.root.scaleX; }

  update(dt: number, geo?: Geometry): void {
    this.clock += dt;
    if (this.dirty) this.refresh(geo);
    // bobbing items, pulsing goal and seams, knob counter-scale
    for (const [id, it] of this.items) {
      if (this.gone.has(id)) continue;
      if (it.kind === 'gem' || it.kind === 'key') {
        const top = this.topOf(id);
        it.obj.y = top.y - 8 - Math.sin(this.clock * 2.4 + id) * 6;
        if (it.kind === 'key') it.obj.setAngle(Math.sin(this.clock * 1.7 + id) * 10);
      } else if (it.kind === 'pad') {
        it.obj.setAlpha(0.65 + Math.sin(this.clock * 2.2) * 0.3).setScale(1 + Math.sin(this.clock * 2.2) * 0.05);
      }
    }
    for (const s of this.seams) s.setAlpha(0.45 + Math.sin(this.clock * 3 + s.x * 0.01) * 0.35);
    for (const a of this.arches) if (a.glow.visible) a.glow.setAlpha(this.openDoors.has(a.door) ? 0.7 + Math.sin(this.clock * 2.6 + a.door) * 0.25 : 0);
    // knobs keep their size on screen, and fade while the hero is behind one
    const hx = this.hero?.x ?? 1e9, hy = (this.hero?.y ?? 1e9) - 40;
    for (const k of this.knobs.values()) {
      k.setScale(1 / this.root.scaleX);
      if (this.riseT >= 1) k.setAlpha(Math.hypot(k.x - hx, k.y - hy) * this.root.scaleX < 70 ? 0.3 : 1);
    }
    if (this.hero && !this.heroFree && !this.heroWalk) {
      this.hero.setScale(this.heroScale * (this.hero.flipX ? 1 : 1), this.heroScale * (1 + Math.sin(this.clock * 2.6) * 0.012));
    }
    const ghost = this.heroGhost;
    if (ghost && this.hero) {
      const want = this.heroHidden && !this.heroWalk && this.riseT >= 1 ? 0.42 : 0;
      ghost.setAlpha(ghost.alpha + (want - ghost.alpha) * Math.min(1, dt * 6));
      ghost.setVisible(ghost.alpha > 0.01);
      if (ghost.visible) {
        ghost.setTexture(this.hero.texture.key).setFlipX(this.hero.flipX).setPosition(this.hero.x, this.hero.y).setScale(this.hero.scaleX, this.hero.scaleY);
      }
    }
  }

  /** Positions every sprite for the display values and sorts the container by depth. */
  refresh(geo?: Geometry): void {
    this.dirty = false;
    this.pos = layout(this.level, this.mech, this.opened, false);
    // a walking totem: shown between its old floor top and its new one
    if (this.totemShift.size) {
      const w = this.level.mechs.findIndex((m) => m.kind === 'rotor' && m.world);
      for (const [i, off] of this.totemShift) {
        const d = w >= 0 ? rotate(off, 'z', rotorAngle(this.level.mechs[w] as RotorDef, this.mech[w])) : off;
        for (const b of this.level.mechs[i].blocks) {
          const p = this.pos.get(b);
          if (p) this.pos.set(b, [p[0] + d[0], p[1] + d[1], p[2] + d[2]]);
        }
      }
    }
    for (const [id, img] of this.blockImg) {
      let p = this.pos.get(id);
      // a sun or moon stone of the other layer: a faint ghost in its place (fading while the dial turns)
      const b = this.level.blocks[id];
      let ghost = 1;
      if (b.phase !== undefined) {
        const v = Phaser.Math.Clamp(this.mech[b.group!], 0, 1);
        ghost = GHOST + (1 - GHOST) * (b.phase ? v : 1 - v);
        if (!p) p = blockPos(this.level, id, this.mech);
      }
      if (!p) { img.setVisible(false); continue; }
      const s = project(p);
      img.setPosition(s.x, s.y).setVisible(true);
      img.depth = depthOf(p) * D;
      if (this.riseT < 1) {
        const k = Phaser.Math.Clamp((this.riseT - (this.riseOrder.get(id) ?? 0) * 0.62) / 0.38, 0, 1);
        img.y += (1 - Phaser.Math.Easing.Back.Out(k)) * 320;
        img.setAlpha(Math.min(1, k * 2.5) * ghost);
      } else img.setAlpha(ghost);
    }
    const late = this.riseT < 1 ? Phaser.Math.Clamp((this.riseT - 0.8) / 0.2, 0, 1) : 1;
    for (const [id, it] of this.items) {
      const p = this.pos.get(id);
      if (!p || this.gone.has(id)) { it.obj.setVisible(false); continue; }
      const s = project(p);
      it.obj.setVisible(true).setPosition(s.x, s.y).setAlpha(late);
      if (it.kind === 'pad' || it.kind === 'plate') it.obj.depth = depthOf(p) * D + 1;
      else if (it.kind === 'sail' || it.kind === 'bell') it.obj.depth = (depthOf(p) + 1) * D + 2;
      else it.obj.depth = (depthOf(p) + 1) * D + 3;
      if (it.kind === 'plate') {
        const on = this.plateOn.has(it.base);
        it.obj.setTint(on ? 0x9df0a0 : 0xffffff).setScale(1, on ? 0.86 : 1);
        it.obj.y += on ? 3 : 0;
      }
    }
    this.level.mechs.forEach((m, i) => {
      const k = this.knobs.get(i);
      if (!k || m.handle === undefined) return;
      const p = this.pos.get(m.handle);
      if (!p) return;
      const s = project(p);
      if (m.kind === 'slider') {
        // on the middle of the handle's own face that shows most (it moves to the other side
        // when a neighbour hides one), so the knob reads as part of its pillar
        if (geo) this.knobFace.set(i, this.visibleFace(geo, m.handle));
        const f = this.knobFace.get(i) ?? 'r';
        if (f === 't') k.setPosition(s.x, s.y);
        else k.setPosition(s.x + (f === 'r' ? 1 : -1) * HW * 0.5, s.y + HH * 0.5 + VH * 0.5);
      } else k.setPosition(s.x, s.y - 26);
      k.depth = 1e6 + i;
      k.setAlpha(late);
    });
    this.placeLadders(late);
    this.placeRails(late);
    this.placeArches(late, geo);
    for (const [i, img] of this.eyes) {
      const head = this.level.mechs[i].blocks[this.level.mechs[i].blocks.length - 1];
      const p = this.pos.get(head);
      if (!p) { img.setVisible(false); continue; }
      const s = project(p);
      img.setVisible(true).setPosition(s.x, s.y + HH + 6).setAlpha(late);
      img.depth = depthOf(p) * D + 1;
    }
    this.placeHero();
    if (geo) this.heroHidden = !geo.tiles.has(this.heroBlock);
    if (geo) this.setSeams(geo);
    this.root.sort('depth');
  }

  /** The beads of every raft's rail, where its raft's middle passes (they turn with the island). */
  private placeRails(alpha: number): void {
    for (const [i, beads] of this.rails) {
      const m = this.level.mechs[i] as TrackDef;
      const mech = this.mech.slice();
      for (const img of beads) {
        mech[i] = img.getData('v') as number;
        let x = 0, y = 0, z = 0;
        for (const b of m.blocks) { const p = blockPos(this.level, b, mech); x += p[0]; y += p[1]; z += p[2]; }
        const c: Vec = [x / m.blocks.length, y / m.blocks.length, z / m.blocks.length - 0.5];
        const s = project(c);
        img.setPosition(s.x, s.y).setAlpha(alpha * 0.9);
        img.depth = depthOf(c) * D + 1;
      }
    }
  }

  /** The arches of the moon gates on their tops, facing their way (after the island turn). */
  private placeArches(alpha: number, geo?: Geometry): void {
    if (geo) this.openDoors = new Set(geo.doors.map((d) => this.level.doors.findIndex((x) => (x.a === d.a && x.b === d.b))));
    const settled = this.level.mechs.every((m, i) => m.kind !== 'rotor' || Math.abs(this.mech[i] - Math.round(this.mech[i])) < 1e-6);
    for (const a of this.arches) {
      const p = this.pos.get(a.block);
      if (!p || !settled) { a.arch.setVisible(false); a.glow.setVisible(false); continue; }
      const f = screenDir(facing(this.level, a.block, a.dir, this.mech.map(Math.round)));
      // an arch facing ±x stands in the y-z plane (drawn like a right face), one facing ±y like a left face
      const key = f === 1 || f === 3 ? 'r' : 'l';
      const s = project(p);
      a.arch.setTexture(`pi-arch-${key}`).setPosition(s.x, s.y).setVisible(true).setAlpha(alpha);
      a.glow.setTexture(`pi-arch-glow-${key}`).setPosition(s.x, s.y).setVisible(true);
      a.arch.depth = (depthOf(p) + 1) * D + 1;
      a.glow.depth = a.arch.depth + 0.5;
    }
  }

  /** Ladder segments down the face they hang on; hidden while their block moves or faces away. */
  private placeLadders(alpha: number): void {
    // a turning group swings its ladder round: hidden until it settles (a pillar or a walking totem
    // only carries it, so it follows them)
    const settled = this.level.mechs.every((m, i) => m.kind !== 'rotor' || Math.abs(this.mech[i] - Math.round(this.mech[i])) < 1e-6);
    this.level.ladders.forEach((l, i) => {
      const imgs = this.ladderImgs[i];
      const p = this.pos.get(l.block);
      const face = settled && p ? ladderFace(ladderDir(this.level, l, this.mech.map(Math.round))) : -1;
      imgs.forEach((img, k) => {
        if (face < 0 || !p) { img.setVisible(false); return; }
        const s = project([p[0], p[1], p[2] - k]);
        img.setTexture(face === 1 ? 'pi-ladder-r' : 'pi-ladder-l').setOrigin(face === 1 ? 0 : 1, LADDER_TOP).setPosition(s.x, s.y).setVisible(true).setAlpha(alpha);
        img.depth = (depthOf(p) - k) * D + 4;
      });
    });
  }

  /** Where the hero is on a ladder climb at progress t (0..1): a point, its depth and its phase. */
  private climbAt(w: { from: number; to: number; t: number; climb: LadderJoin }): { x: number; y: number; depth: number; phase: 0 | 1 | 2 } {
    const l = w.climb;
    const top = this.pos.get(l.a)!, foot = this.pos.get(l.b)!;
    const st = project(top), sf = project(foot);
    const edge = { x: st.x + (l.face === 1 ? 1 : -1) * HW / 2, y: st.y + HH / 2 };
    const low = { x: edge.x, y: edge.y + l.len * VH };
    const down = w.from === l.a;
    const pts = down ? [st, edge, low, sf] : [sf, low, edge, st];
    const lens = [Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y), l.len * VH, Math.hypot(pts[3].x - pts[2].x, pts[3].y - pts[2].y)];
    const total = lens[0] + lens[1] + lens[2];
    let d = w.t * total, seg = 0;
    while (seg < 2 && d > lens[seg]) { d -= lens[seg]; seg++; }
    const f = lens[seg] ? Math.min(1, d / lens[seg]) : 1;
    const a = pts[seg], b = pts[seg + 1];
    // the climbing voxel beside the ladder, from its top (k 0) down
    const along = down ? (seg === 0 ? 0 : seg === 1 ? f : 1) : (seg === 0 ? 1 : seg === 1 ? 1 - f : 0);
    // on the rungs the hero is in front of the whole ladder (his body reaches over the upper rungs)
    const climbDepth = Math.max((depthOf(top) + 1 - along * l.len) * D + 5, depthOf(top) * D + 4.6);
    const topDepth = (depthOf(top) + 1) * D + 5, footDepth = (depthOf(foot) + 1) * D + 5;
    const depth = seg === 1 ? climbDepth : (seg === 0) === down ? topDepth : footDepth;
    const phase: 0 | 1 | 2 = seg === 1 ? 1 : seg === 0 ? 0 : 2;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, depth, phase };
  }

  private placeHero(): void {
    if (!this.hero || !this.shadow) return;
    if (this.heroFree) return;
    let x: number, y: number, depth: number;
    const pa = this.pos.get(this.heroBlock) ?? this.level.blocks[this.heroBlock].pos;
    if (this.heroWalk?.door) {
      // into one arch and out of its twin: a few steps in, a fade, a few steps out
      const { from, to, t } = this.heroWalk;
      const d = this.heroWalk.door;
      const out = t >= 0.5;
      const id = out ? to : from;
      const face = (d.a === id ? d.faceA : d.faceB);
      const [du, dv] = DIRS[face] ?? [0, 0];
      const k = out ? 1 - (t - 0.5) * 2 : t * 2;
      const p = this.pos.get(id) ?? this.level.blocks[id].pos;
      const s = project(p);
      x = s.x + (du - dv) * HW * 0.32 * k;
      y = s.y + (du + dv) * HH * 0.32 * k;
      depth = depthOf(p);
      this.hero.setAlpha(1 - k * 0.95);
      this.shadow.setPosition(x, y).setVisible(true).setAlpha(1 - k);
      this.shadow.depth = depth * D + 2;
    } else if (this.heroWalk?.climb) {
      const c = this.climbAt(this.heroWalk as { from: number; to: number; t: number; climb: LadderJoin });
      x = c.x; y = c.y; depth = c.depth;
      this.shadow.setVisible(c.phase !== 1).setPosition(x, y);
      this.shadow.depth = depth - 3;
    } else if (this.heroWalk) {
      const { from, to, t, visual } = this.heroWalk;
      const a = this.pos.get(from)!, b = this.pos.get(to)!;
      const sa = project(a), sb = project(b);
      x = sa.x + (sb.x - sa.x) * t;
      y = sa.y + (sb.y - sa.y) * t;
      const da = depthOf(a), db = depthOf(b);
      depth = visual ? (t < 0.5 ? da : db) : Math.max(da, db);
      this.shadow.setPosition(x, y).setVisible(true);
      this.shadow.depth = depth * D + 2;
      y -= Math.abs(Math.sin(t * Math.PI)) * 7;
    } else {
      const s = project(pa);
      x = s.x; y = s.y; depth = depthOf(pa);
      this.shadow.setPosition(x, y).setVisible(true);
      this.shadow.depth = depth * D + 2;
    }
    if (!this.heroWalk?.door) { this.hero.setAlpha(1); this.shadow.setAlpha(1); }
    this.hero.setPosition(x, y - this.heroLift);
    this.hero.depth = this.heroWalk?.climb ? depth : (depth + 1) * D + 5;
  }

  setPose(pose: string, dir = this.facing): void {
    if (!this.hero) return;
    this.heroPose = pose;
    this.facing = dir;
    this.hero.setTexture('pc-' + pose).setFlipX(pose.startsWith('climb') ? false : FACING[dir].flip);
  }

  idle(dir = this.facing): void { this.setPose(FACING[dir].idle, dir); }

  /** Walks the hero one step (a real or a visual join, or a ladder climb) over `ms`. */
  walk(from: number, to: number, dir: number, visual: boolean, ms: number, frame: number, climb?: LadderJoin, door?: DoorJoin): Promise<void> {
    const f = FACING[dir];
    this.setPose(f.walk[frame % 2], dir);
    this.heroWalk = { from, to, t: 0, visual, climb, door };
    return new Promise((done) => {
      this.scene.tweens.addCounter({
        from: 0, to: 1, duration: ms, ease: 'Linear',
        onUpdate: (tw) => {
          if (!this.heroWalk) return;
          this.heroWalk.t = tw.getValue() ?? 0;
          if (door) {
            // out of the twin gate the hero walks back the way it faces
            const out = (door.a === to ? door.faceA : door.faceB);
            const want = this.heroWalk.t < 0.5 ? dir : (out + 2) % 4;
            const pose = FACING[want].walk[Math.floor(this.heroWalk.t * 8) % 2];
            if (pose !== this.heroPose || want !== this.facing) this.setPose(pose, want);
          } else if (climb) {
            // on the rungs the hero climbs with his back to us, hand over hand
            const c = this.climbAt(this.heroWalk as { from: number; to: number; t: number; climb: LadderJoin });
            const pose = c.phase === 1 ? (Math.floor(this.heroWalk.t * climb.len * 4) % 2 ? 'climb2' : 'climb1') : f.walk[Math.floor(this.heroWalk.t * 6) % 2];
            if (pose !== this.heroPose) this.setPose(pose, dir);
          } else if (this.heroWalk.t > 0.5 && this.heroPose === f.walk[frame % 2]) this.setPose(f.walk[(frame + 1) % 2], dir);
          this.dirty = true;
        },
        onComplete: () => {
          this.heroWalk = null;
          this.heroBlock = to;
          this.heroHidden = false;
          this.dirty = true;
          done();
        },
      });
    });
  }

  /** Moves the mechanisms' display values to `to` over `ms` (rotors wrap forwards). */
  animate(to: number[], ms: number, ease = 'Sine.easeInOut'): Promise<void> {
    const from = this.mech.slice();
    const target = to.map((v, i) => {
      const m = this.level.mechs[i];
      if (m.kind === 'rotor' && m.steps === 4 && v < from[i]) return v + 4;
      if (m.kind === 'track' && m.loop && v < from[i]) return v + m.stops.length;
      return v;
    });
    if (target.every((v, i) => v === from[i])) { this.mech = to.slice(); this.dirty = true; return Promise.resolve(); }
    // a totem jumps to its new floor top at once and is shown sliding there with a little hop
    const totems: [number, Vec][] = [];
    this.level.mechs.forEach((m, i) => {
      if (m.kind !== 'totem' || from[i] === to[i]) return;
      const a = m.cells[Math.round(from[i])], b = m.cells[to[i]];
      totems.push([i, [a[0] - b[0], a[1] - b[1], a[2] - b[2]]]);
      from[i] = target[i] = to[i];
    });
    const shift = (k: number) => {
      for (const [i, d] of totems) this.totemShift.set(i, [d[0] * (1 - k), d[1] * (1 - k), d[2] * (1 - k) + Math.sin(k * Math.PI) * 0.18]);
    };
    shift(0);
    return new Promise((done) => {
      this.scene.tweens.addCounter({
        from: 0, to: 1, duration: ms, ease,
        onUpdate: (tw) => {
          const k = tw.getValue() ?? 0;
          this.mech = from.map((v, i) => v + (target[i] - v) * k);
          shift(k);
          this.dirty = true;
        },
        onComplete: () => { this.mech = to.slice(); for (const [i] of totems) this.totemShift.delete(i); this.dirty = true; done(); },
      });
    });
  }

  /** Snaps everything to a state (undo, restart, test hooks). */
  snap(mech: number[], opened: number, hero: number, gone: Iterable<number>, plates: Iterable<number>): void {
    this.mech = mech.slice();
    this.totemShift.clear();
    this.heroWalk = null;
    this.heroBlock = hero;
    this.gone = new Set(gone);
    this.plateOn = new Set(plates);
    if (opened !== this.opened) this.opened = opened;
    this.dirty = true;
  }

  /** The level-opening animation: every block rises into place, nearest last. */
  rise(ms: number): Promise<void> {
    const ds = [...this.pos.entries()].map(([id, p]) => [id, depthOf(p) + (id % 5) * 0.15] as const);
    const lo = Math.min(...ds.map((d) => d[1])), hi = Math.max(...ds.map((d) => d[1]));
    for (const [id, d] of ds) this.riseOrder.set(id, hi > lo ? (d - lo) / (hi - lo) : 0);
    this.riseT = 0;
    this.dirty = true;
    return new Promise((done) => {
      this.scene.tweens.addCounter({
        from: 0, to: 1, duration: ms, ease: 'Linear',
        onUpdate: (tw) => { this.riseT = tw.getValue() ?? 1; this.dirty = true; },
        onComplete: () => { this.riseT = 1; this.dirty = true; done(); },
      });
    });
  }

  /** Hides the seam glows while something moves. */
  hideSeams(): void { for (const s of this.seams) s.setVisible(false); }

  setOpened(opened: number): void { this.opened = opened; this.dirty = true; }

  setPlate(plate: number, on: boolean): void {
    if (on) this.plateOn.add(plate); else this.plateOn.delete(plate);
    const look = this.level.plates[plate].look;
    if (look === 'sail' || look === 'bell') {
      // a sail fills, a bell swings
      const obj = this.items.get(this.level.plates[plate].block)?.obj;
      if (obj) this.scene.tweens.add(look === 'bell'
        ? { targets: obj, angle: { from: -22, to: 22 }, duration: 120, yoyo: true, repeat: 2, ease: 'Sine.easeInOut', onComplete: () => obj.setAngle(0) }
        : { targets: obj, scaleX: { from: 1.25, to: 1 }, duration: 380, ease: 'Back.easeOut' });
    }
    this.dirty = true;
  }

  /** Hides a picked-up item (the scene plays the burst). */
  take(block: number): void { this.gone.add(block); this.dirty = true; }

  itemObj(block: number): Phaser.GameObjects.Image | undefined { return this.items.get(block)?.obj; }

  /** The glows along the shared edges of the visual joins. */
  setSeams(geo: Geometry): void {
    const joins = geo.joins.filter((j) => j.visual);
    const same = joins.length === this.visualJoins.length && joins.every((j, i) => j.a === this.visualJoins[i].a && j.b === this.visualJoins[i].b);
    if (!same) {
      this.seams.forEach((s) => s.destroy());
      this.seams = joins.map(() => {
        const s = this.scene.add.image(0, 0, 'pi-seam').setTint(ACCENTS[this.level.chapter]).setBlendMode(Phaser.BlendModes.ADD);
        this.root.add(s);
        return s;
      });
      this.visualJoins = joins.map((j) => ({ a: j.a, b: j.b }));
    }
    this.visualJoins.forEach((j, i) => {
      const s = this.seams[i];
      const pa = this.pos.get(j.a), pb = this.pos.get(j.b);
      if (!pa || !pb) { s.setVisible(false); return; }
      const m = this.seamPoint(j.a, j.b);
      s.setVisible(true).setPosition(m.x, m.y).setRotation(m.angle);
      s.depth = Math.max(depthOf(pa), depthOf(pb)) * D + 2;
    });
  }

  /** Midpoint and angle of the shared edge between two joined tops (container coordinates). */
  seamPoint(a: number, b: number): { x: number; y: number; angle: number } {
    const sa = this.topOf(a), sb = this.topOf(b);
    const dx = sb.x - sa.x, dy = sb.y - sa.y;
    // neighbours down-right / up-left share an edge running at -30°, the others at +30°
    const angle = Math.sign(dx) === Math.sign(dy) ? Math.atan2(HH, -HW) : Math.atan2(HH, HW);
    return { x: (sa.x + sb.x) / 2, y: (sa.y + sb.y) / 2, angle };
  }

  /** The visual joins on screen now (pairs of block ids). */
  get liveJoins(): { a: number; b: number }[] { return this.visualJoins; }

  /** The face of a block that shows the most on screen: its right or left side, or its top. */
  private visibleFace(geo: Geometry, id: number): 'r' | 'l' | 't' {
    const p = geo.pos.get(id);
    if (!p) return 'r';
    const [u, v] = cellOf(p);
    const mine = (uu: number, vv: number, h: 0 | 1, top: boolean) => {
      const c = geo.halves.get(`${uu},${vv},${h}`);
      return c && c[0] === id && c[1] === top ? 1 : 0;
    };
    const r = mine(u + 1, v, 0, false) + mine(u + 1, v + 1, 1, false);
    const l = mine(u, v + 1, 1, false) + mine(u + 1, v + 1, 0, false);
    const t = mine(u, v, 0, true) + mine(u, v, 1, true);
    if (r >= l && r > 0) return 'r';
    if (l > 0) return 'l';
    return t > 0 ? 't' : 'r';
  }

  /** The mechanism whose knob is under a scene point, or -1. */
  knobAt(x: number, y: number): number {
    let best = -1, bestD = (KNOB_PX / 2) * 1.15;
    for (const [i, k] of this.knobs) {
      if (!k.visible) continue;
      const p = this.toScene(k.x, k.y);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  knobScene(i: number): { x: number; y: number } | null {
    const k = this.knobs.get(i);
    return k ? this.toScene(k.x, k.y) : null;
  }

  /** Highlights a knob (keyboard selection, hint). */
  setKnobGlow(i: number, alpha: number): void {
    const ring = this.knobs.get(i)?.getData('ring') as Phaser.GameObjects.Image | undefined;
    ring?.setAlpha(alpha);
  }

  /** The block whose face is under a container point (nearest first): [id, top?] or null. */
  pick(geo: Geometry, x: number, y: number): [number, boolean] | null {
    const a = x / HW, bb = y / HH;
    const u = (a + bb) / 2, v = (bb - a) / 2;
    const U = Math.round(u), V = Math.round(v);
    const h = (u - U) - (v - V) < 0 ? 0 : 1;
    return geo.halves.get(`${U},${V},${h}`) ?? null;
  }

  /** The standable top nearest a container point within `radius`, or -1. */
  nearestTile(geo: Geometry, x: number, y: number, radius: number): number {
    let best = -1, bestD = radius;
    for (const t of geo.tiles.values()) {
      const s = project(t.pos);
      const d = Math.hypot((s.x - x) * 0.85, s.y - y);
      if (d < bestD) { bestD = d; best = t.id; }
    }
    return best;
  }

  /** Lifts the hero sprite (the drop-in). */
  setHeroLift(px: number): void { this.heroLift = px; this.dirty = true; }

  destroy(): void { this.root.destroy(); }
}

/** Screen direction (DIRS index) for keyboard arrows: ↑ up-right, → down-right, ↓ down-left, ← up-left. */
export const KEY_DIRS = { up: 0, right: 1, down: 2, left: 3 } as const;
export { DIRS };
