// The island on screen: every cube of a level as a sprite in one container, sorted by depth
// (x + y + z, nearer drawn later) every time something moves, the items on the tops, the crank
// and slider knobs, the seams of the visual joins, and the hero. The play scene drives it; the
// menu uses one as its floating backdrop.
import Phaser from 'phaser';
import { CHARACTER_FRAME } from '@core';
import {
  DIRS, HH, HW, VH, cellOf, depthOf, layout, project,
  type Geometry, type Level, type Vec,
} from './model';
import { ACCENTS } from './art';

const KNOB_PX = 92;
/** Depth step per unit of x + y + z (room for the overlays between two depths). */
const D = 10;
const GEM_TEX = ['pi-gem-green', 'pi-gem-yellow', 'pi-gem-blue'];
export const KEY_TEX: Record<string, string> = { yellow: 'pi-key-yellow', green: 'pi-key-green', blue: 'pi-key-blue', orange: 'pi-key-orange' };

interface ItemView { obj: Phaser.GameObjects.Image; kind: 'gem' | 'key' | 'pad' | 'plate'; base: number }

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
  private heroWalk: { from: number; to: number; t: number; visual: boolean } | null = null;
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
        this.addItem(b.id, scene.add.image(0, 0, GEM_TEX[level.chapter] ?? GEM_TEX[0]).setScale(0.46).setOrigin(0.5, 0.75), 'gem', gi);
      } else if (it.kind === 'key') {
        this.addItem(b.id, scene.add.image(0, 0, KEY_TEX[it.color]).setScale(0.5).setOrigin(0.5, 0.8), 'key', 0);
      } else if (it.kind === 'goal') {
        const pad = scene.add.image(0, 0, 'pi-pad').setOrigin(0.5).setTint(ACCENTS[level.chapter]).setBlendMode(Phaser.BlendModes.ADD);
        this.addItem(b.id, pad, 'pad', 0);
      } else if (it.kind === 'plate') {
        this.addItem(b.id, scene.add.image(0, 0, 'pi-plate').setOrigin(0.5), 'plate', it.plate);
      }
    }
    if (o.knobs !== false) {
      level.mechs.forEach((m, i) => {
        if (m.handle === undefined) return;
        const tex = m.kind === 'slider' ? 'pi-slide' : m.world ? 'pi-turn' : 'pi-crank';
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
    for (const [id, img] of this.blockImg) {
      const p = this.pos.get(id);
      if (!p) { img.setVisible(false); continue; }
      const s = project(p);
      img.setPosition(s.x, s.y).setVisible(true);
      img.depth = depthOf(p) * D;
      if (this.riseT < 1) {
        const k = Phaser.Math.Clamp((this.riseT - (this.riseOrder.get(id) ?? 0) * 0.62) / 0.38, 0, 1);
        img.y += (1 - Phaser.Math.Easing.Back.Out(k)) * 320;
        img.setAlpha(Math.min(1, k * 2.5));
      } else img.setAlpha(1);
    }
    const late = this.riseT < 1 ? Phaser.Math.Clamp((this.riseT - 0.8) / 0.2, 0, 1) : 1;
    for (const [id, it] of this.items) {
      const p = this.pos.get(id);
      if (!p || this.gone.has(id)) { it.obj.setVisible(false); continue; }
      const s = project(p);
      it.obj.setVisible(true).setPosition(s.x, s.y).setAlpha(late);
      if (it.kind === 'pad' || it.kind === 'plate') it.obj.depth = depthOf(p) * D + 1;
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
    this.placeHero();
    if (geo) this.heroHidden = !geo.tiles.has(this.heroBlock);
    if (geo) this.setSeams(geo);
    this.root.sort('depth');
  }

  private placeHero(): void {
    if (!this.hero || !this.shadow) return;
    if (this.heroFree) return;
    let x: number, y: number, depth: number;
    const pa = this.pos.get(this.heroBlock) ?? this.level.blocks[this.heroBlock].pos;
    if (this.heroWalk) {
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
    this.hero.setPosition(x, y - this.heroLift);
    this.hero.depth = (depth + 1) * D + 5;
  }

  setPose(pose: string, dir = this.facing): void {
    if (!this.hero) return;
    this.heroPose = pose;
    this.facing = dir;
    this.hero.setTexture('pc-' + pose).setFlipX(FACING[dir].flip);
  }

  idle(dir = this.facing): void { this.setPose(FACING[dir].idle, dir); }

  /** Walks the hero one step (a real or a visual join) over `ms`. */
  walk(from: number, to: number, dir: number, visual: boolean, ms: number, frame: number): Promise<void> {
    const f = FACING[dir];
    this.setPose(f.walk[frame % 2], dir);
    this.heroWalk = { from, to, t: 0, visual };
    return new Promise((done) => {
      this.scene.tweens.addCounter({
        from: 0, to: 1, duration: ms, ease: 'Linear',
        onUpdate: (tw) => {
          if (!this.heroWalk) return;
          this.heroWalk.t = tw.getValue() ?? 0;
          if (this.heroWalk.t > 0.5 && this.heroPose === f.walk[frame % 2]) this.setPose(f.walk[(frame + 1) % 2], dir);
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
      return v;
    });
    if (target.every((v, i) => v === from[i])) { this.mech = to.slice(); this.dirty = true; return Promise.resolve(); }
    return new Promise((done) => {
      this.scene.tweens.addCounter({
        from: 0, to: 1, duration: ms, ease,
        onUpdate: (tw) => {
          const k = tw.getValue() ?? 0;
          this.mech = from.map((v, i) => v + (target[i] - v) * k);
          this.dirty = true;
        },
        onComplete: () => { this.mech = to.slice(); this.dirty = true; done(); },
      });
    });
  }

  /** Snaps everything to a state (undo, restart, test hooks). */
  snap(mech: number[], opened: number, hero: number, gone: Iterable<number>, plates: Iterable<number>): void {
    this.mech = mech.slice();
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
