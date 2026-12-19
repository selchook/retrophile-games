// Brick Builders: the race HUD and every label the play scene shows, painted ahead in Boot under the
// boot screen (prebakePlay), and the small icons (brick shapes, studs, stars, a padlock, hearts,
// round portraits of the crew) drawn once on canvases.
//   The top row holds the run's score (core), the race badge (core level flag), the hearts (core)
//   and the purse of studs (core right slot). The race chip shows every builder's face with a bar
//   of how far their build is; the brick chip shows the brick in your hands (a tick when it fits
//   your layer, a cross when it does not) or, empty-handed, the bricks your layer still needs. All
//   chips wear the theme's HUD skin (menu.ts HUD_SKIN): blue bricks with studs on their ends.
//   On touch screens DASH (the house dash icon, its recharge drawn round it) and DROP sit bottom
//   right; the stick anywhere else.
import Phaser from 'phaser';
import {
  t, upper, isLandscape, labelAt, labelTexture, bakePara, hudChip, TouchFace, HUD_ROW_Y, HUD_ROW2_Y, HUD_MARGIN, HUD_GAP, hudRightEdge,
  type Hud, type HudChip, type LabelStyle,
} from '@core';
import { INK, css, star, coin, brickIcon, paintPower } from './paint';
import { SHAPE_IDS, LETTERS, BUILDER_COLORS, COLS, splitType, type BrickType } from './defs';
import { LEVELS, LEVEL_COUNT, WORLDS } from './levels';
import { portraitKey } from './kit';
import type { Sim } from './sim';

export const S_BANNER: LabelStyle = { size: 64, fill: ['#fffbe0', '#ffe04a', '#ff9a1a'], stroke: INK, strokeWidth: 10 };
export const S_BIG: LabelStyle = { size: 120, fill: ['#ffffff', '#ffe04a', '#ff8a1a'], stroke: INK, strokeWidth: 14 };
export const S_SUB: LabelStyle = { size: 28, color: '#ffffff', stroke: INK, strokeWidth: 7 };
export const S_TOAST: LabelStyle = { size: 25, color: '#ffffff', stroke: INK, strokeWidth: 6, body: true };
export const S_POP: LabelStyle = { size: 46, fill: ['#ffffff', '#ffe04a', '#ff9a1a'], stroke: INK, strokeWidth: 9 };
export const S_WARN: LabelStyle = { size: 30, color: '#ffb08a', stroke: INK, strokeWidth: 7 };
export const S_GOOD: LabelStyle = { size: 34, color: '#b8ffb0', stroke: INK, strokeWidth: 7 };

/** A label in the display face (Bungee draws capitals only: upper-case it the Turkish way first). */
export const cap = (s: string, o: LabelStyle): string => (o.body ? s : upper(s));
export const lbl = (scene: Phaser.Scene, x: number, y: number, s: string, o: LabelStyle, ax = 0.5): Phaser.GameObjects.Image => labelAt(scene, x, y, cap(s, o), o, ax);
export const lblTex = (scene: Phaser.Scene, s: string, o: LabelStyle): string => labelTexture(scene, cap(s, o), o);

export const LEARN = ['goal', 'dash', 'puddle', 'sprinkler', 'ball', 'car', 'belt', 'sneakers', 'magnet', 'tea'] as const;
/** Width of a toast's lines. */
export const toastW = (): number => (isLandscape() ? 760 : 620);

export const levelName = (n: number): string => t('bp' + n);
export const levelSub = (n: number): string => t('levelN', { n }) + '  ·  ' + t('w_' + LEVELS[n - 1].world);
export const crewName = (l: string): string => t('nm_' + l);

/** Paints the play scene's words ahead (Boot, under the boot screen). */
export function prebakePlay(scene: Phaser.Scene): void {
  makeArt(scene);
  for (let n = 1; n <= LEVEL_COUNT; n++) { lblTex(scene, levelName(n), S_BANNER); lblTex(scene, levelSub(n), S_SUB); }
  for (const k of ['3', '2', '1']) lblTex(scene, k, S_BIG);
  lblTex(scene, t('go'), S_BIG);
  for (let n = 1; n <= 11; n++) lblTex(scene, t('layerDone', { n }), S_POP);
  for (const k of ['fumble', 'p_sneakers', 'p_magnet', 'p_tea']) lblTex(scene, t(k), S_POP);
  lblTex(scene, t('youWin'), S_BANNER);
  lblTex(scene, t('rivalWin'), S_BANNER);
  lblTex(scene, t('heartLost'), S_WARN);
  lblTex(scene, t('lastHeart'), S_WARN);
  lblTex(scene, t('rivalLast'), S_WARN);
  for (const k of LEARN) bakePara(scene, t('l_' + k), S_TOAST, toastW());
  bakePara(scene, t('noFit'), S_TOAST, toastW());
}

// ------------------------------------------------------------------ icons

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const c = tex.getContext();
  c.lineJoin = 'round'; c.lineCap = 'round';
  draw(c);
  tex.refresh();
}

/** A round face of a crew member (from the rendered portrait), its rim in `ring`. */
export function faceKey(scene: Phaser.Scene, l: string, ring = 0xffffff, size = 96): string {
  const key = `bb-face-${l}-${ring.toString(16)}-${size}`;
  make(scene, key, size, size, (c) => {
    const src = scene.textures.exists(portraitKey(l)) ? (scene.textures.get(portraitKey(l)).getSourceImage() as HTMLImageElement) : null;
    const r = size / 2 - 3;
    c.save();
    c.beginPath(); c.arc(size / 2, size / 2, r, 0, Math.PI * 2); c.closePath();
    const g = c.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, '#dff0ff'); g.addColorStop(1, '#9cc4ec');
    c.fillStyle = g; c.fill();
    c.clip();
    if (src) c.drawImage(src, size * 0.02, size * 0.06, size * 0.96, size * 0.96);
    c.restore();
    c.lineWidth = 5; c.strokeStyle = css(ring); c.beginPath(); c.arc(size / 2, size / 2, r, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 2; c.strokeStyle = INK; c.beginPath(); c.arc(size / 2, size / 2, r + 2.2, 0, Math.PI * 2); c.stroke();
  });
  return key;
}

export function makeArt(scene: Phaser.Scene): void {
  for (const s of SHAPE_IDS) make(scene, 'bb-brick-' + s, 96, 96, (c) => brickIcon(c, s, 96));
  make(scene, 'bb-stud', 64, 64, (c) => coin(c, 32, 32, 25, true));
  make(scene, 'bb-stud-s', 64, 64, (c) => coin(c, 32, 32, 25, false));
  make(scene, 'bb-star', 64, 64, (c) => { c.fillStyle = '#ffd23a'; c.strokeStyle = INK; c.lineWidth = 4; star(c, 32, 34, 27); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,0.5)'; star(c, 28, 28, 9); c.fill(); });
  make(scene, 'bb-star-dim', 64, 64, (c) => { c.fillStyle = 'rgba(40,46,80,0.55)'; c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 3; star(c, 32, 34, 26); c.fill(); c.stroke(); });
  make(scene, 'bb-heart', 64, 64, (c) => heart(c, 32, 34, 25, '#ff4a5a'));
  make(scene, 'bb-heart-dim', 64, 64, (c) => heart(c, 32, 34, 25, 'rgba(40,46,80,0.6)'));
  make(scene, 'bb-lock', 64, 64, (c) => {
    c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.arc(32, 26, 13, Math.PI, 0); c.stroke();
    c.strokeStyle = '#d8dee8'; c.lineWidth = 5; c.stroke();
    c.fillStyle = '#ffc42e'; c.lineWidth = 4; c.strokeStyle = INK;
    c.beginPath(); c.roundRect(14, 26, 36, 28, 6); c.fill(); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.arc(32, 38, 4, 0, Math.PI * 2); c.fill(); c.fillRect(30, 38, 4, 9);
  });
  make(scene, 'bb-check', 48, 48, (c) => {
    c.fillStyle = '#2fb85a'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(24, 24, 20, 0, Math.PI * 2); c.fill(); c.stroke();
    c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.beginPath(); c.moveTo(13, 25); c.lineTo(21, 33); c.lineTo(35, 15); c.stroke();
  });
  make(scene, 'bb-cross', 48, 48, (c) => {
    c.fillStyle = '#e8402e'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(24, 24, 20, 0, Math.PI * 2); c.fill(); c.stroke();
    c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.beginPath(); c.moveTo(16, 16); c.lineTo(32, 32); c.moveTo(32, 16); c.lineTo(16, 32); c.stroke();
  });
  make(scene, 'bb-spark', 32, 32, (c) => {
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,240,170,0.85)'); g.addColorStop(1, 'rgba(255,200,80,0)');
    c.fillStyle = g; c.fillRect(0, 0, 32, 32);
  });
  for (const k of ['sneakers', 'magnet', 'tea']) make(scene, 'bb-p-' + k, 96, 96, (c) => paintPower(c, k, 96));
  for (const l of LETTERS) faceKey(scene, l);
  for (const l of LETTERS) for (const col of BUILDER_COLORS) faceKey(scene, l, col, 64);
  void WORLDS;
}

function heart(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  c.save();
  c.fillStyle = fill; c.strokeStyle = INK; c.lineWidth = 4;
  c.beginPath();
  c.moveTo(x, y + r * 0.85);
  c.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.75, y - r * 1.05, x, y - r * 0.42);
  c.bezierCurveTo(x + r * 0.75, y - r * 1.05, x + r * 1.4, y - r * 0.1, x, y + r * 0.85);
  c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(x - r * 0.42, y - r * 0.38, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2); c.fill();
  c.restore();
}

// ------------------------------------------------------------------ the touch buttons

/** A round touch button (the house icon on its disc, core TouchFace); DASH draws its recharge round it. */
export class TouchBtn {
  readonly face: TouchFace;
  private zone: Phaser.GameObjects.Zone;
  private ring: Phaser.GameObjects.Graphics;
  private presses = 0;
  private holdId = -1;
  private shownK = -1;

  constructor(private scene: Phaser.Scene, x: number, y: number, r: number, icon: 'dash' | 'drop') {
    this.face = new TouchFace(scene, x, y, { icon, radius: r, depth: 9050 });
    this.ring = scene.add.graphics().setScrollFactor(0).setDepth(9055);
    const R = r * 1.2;
    this.zone = scene.add.zone(x, y, R * 2, R * 2).setScrollFactor(0).setDepth(9060).setInteractive(new Phaser.Geom.Circle(R, R, R), Phaser.Geom.Circle.Contains);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev?.stopPropagation?.();
      this.presses++;
      this.holdId = p.id;
      this.face.setHeld(true);
    });
    const up = (p: Phaser.Input.Pointer) => { if (p.id === this.holdId) { this.holdId = -1; this.face.setHeld(false); } };
    scene.input.on('pointerup', up);
    scene.input.on('pointerupoutside', up);
  }

  take(): boolean { const n = this.presses > 0; this.presses = 0; return n; }

  /** The recharge (0 ready … 1 just used), drawn as a ring that fills back up. */
  setCharge(k: number): void {
    const q = Math.round(k * 40) / 40;
    if (q === this.shownK) return;
    this.shownK = q;
    this.ring.clear();
    this.face.setAvailable(q <= 0);
    if (q <= 0) return;
    const r = this.face.radius + 7;
    this.ring.lineStyle(9, 0x10183a, 0.55).beginPath().arc(this.face.x, this.face.y, r, 0, Math.PI * 2).strokePath();
    this.ring.lineStyle(7, 0xffe04a, 1).beginPath().arc(this.face.x, this.face.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - q)).strokePath();
  }

  setAvailable(v: boolean): void { this.face.setAvailable(v); }

  setVisible(on: boolean): void {
    this.face.setVisible(on);
    this.ring.setVisible(on);
    if (on) this.zone.setInteractive(); else { this.zone.disableInteractive(); this.holdId = -1; this.presses = 0; this.face.setHeld(false); }
  }
}

// ------------------------------------------------------------------ the chips

interface RaceRow { box: Phaser.GameObjects.Container; fill: Phaser.GameObjects.Rectangle; face: Phaser.GameObjects.Image; crown: Phaser.GameObjects.Image }

export class PlayHud {
  private race: HudChip;
  private brick: HudChip;
  private rows: RaceRow[] = [];
  private brickImgs: Phaser.GameObjects.Image[] = [];
  private mark: Phaser.GameObjects.Image;
  private shown = { purse: -1, carry: '', fits: false, need: '', prog: [] as number[], lead: -1 };
  private land = isLandscape();
  private visible = true;
  private nRows = 0;

  constructor(private scene: Phaser.Scene, private hud: Hud) {
    for (let i = 0; i < 4; i++) {
      const box = scene.add.container(0, 0);
      const face = scene.add.image(0, 0, '__DEFAULT');
      const back = scene.add.rectangle(26, 0, 52, 12, 0x0e1638, 0.6).setOrigin(0, 0.5).setStrokeStyle(2, 0xffffff, 0.7);
      const fill = scene.add.rectangle(27, 0, 50, 9, BUILDER_COLORS[i]).setOrigin(0, 0.5);
      const crown = scene.add.image(0, -22, 'bb-star').setDisplaySize(22, 22).setVisible(false);
      box.add([back, fill, face, crown]);
      box.setData('chipWidth', 82);
      box.setVisible(false);
      this.rows.push({ box, fill, face, crown });
    }
    this.race = hudChip(scene, HUD_MARGIN, HUD_ROW2_Y, { items: [] });
    for (let i = 0; i < 3; i++) {
      const img = scene.add.image(0, 0, 'bb-brick-2x2').setDisplaySize(44, 44).setVisible(false);
      img.setData('chipWidth', 44);
      this.brickImgs.push(img);
    }
    this.mark = scene.add.image(0, 0, 'bb-check').setDisplaySize(30, 30).setVisible(false);
    this.mark.setData('chipWidth', 30);
    this.brick = hudChip(scene, hudRightEdge(scene), HUD_ROW2_Y, { align: 'right', items: [], minWidth: 90 });
  }

  /** A new race: the faces in the race chip. */
  setBuilders(letters: string[]): void {
    this.nRows = letters.length;
    this.rows.forEach((r, i) => {
      r.box.setVisible(i < letters.length);
      if (i < letters.length) r.face.setTexture(faceKey(this.scene, letters[i], BUILDER_COLORS[i], 64)).setDisplaySize(40, 40);
      r.box.setData('chipWidth', 82);
    });
    this.race.setItems(this.rows.slice(0, letters.length).map((r) => r.box));
    this.shown = { purse: -1, carry: '', fits: false, need: '', prog: [], lead: -1 };
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.race.setVisible(v);
    this.brick.setVisible(v);
    this.hud.setVisible(v);
    if (v) this.shown = { ...this.shown, purse: -1, carry: '', need: '', prog: [], lead: -1 };
  }

  update(sim: Sim, purse: number): void {
    if (!this.visible) return;
    if (purse !== this.shown.purse) { this.shown.purse = purse; this.hud.setRight(String(purse), 'bb-stud'); }
    // the race: each builder's share of their build, a star over the leader
    let lead = -1, best = -1;
    for (let i = 0; i < this.nRows; i++) {
      const k = sim.progress(i);
      if (k > best + 1e-6) { best = k; lead = i; }
      if (this.shown.prog[i] !== k) { this.shown.prog[i] = k; this.rows[i].fill.setScale(Math.max(0.001, k), 1); }
    }
    if (best <= 0) lead = -1;
    if (lead !== this.shown.lead) { this.shown.lead = lead; this.rows.forEach((r, i) => r.crown.setVisible(i === lead)); }
    // the brick chip
    const h = sim.hero;
    const L = h.carry >= 0 ? sim.byId(h.carry) : undefined;
    if (L) {
      const fits = sim.carryFits(h);
      if (L.type !== this.shown.carry || fits !== this.shown.fits) {
        this.shown.carry = L.type; this.shown.fits = fits; this.shown.need = '';
        this.paintBrick(this.brickImgs[0], L.type);
        this.mark.setTexture(fits ? 'bb-check' : 'bb-cross').setDisplaySize(30, 30);
        this.brickImgs.forEach((b, i) => b.setVisible(i === 0));
        this.mark.setVisible(true);
        this.brick.setItems([this.brickImgs[0], this.mark]);
        this.scene.tweens.add({ targets: this.brick, scale: 1.15, duration: 110, yoyo: true });
      }
    } else {
      const need = [...sim.needOf(h).keys()].slice(0, 3);
      const key = need.join('|');
      if (key !== this.shown.need || this.shown.carry) {
        this.shown.need = key; this.shown.carry = '';
        need.forEach((tp, i) => this.paintBrick(this.brickImgs[i], tp));
        this.brickImgs.forEach((b, i) => b.setVisible(i < need.length));
        // the build done: a tick in the chip
        this.mark.setVisible(!need.length);
        if (!need.length) this.mark.setTexture('bb-check').setDisplaySize(30, 30);
        this.brick.setItems(need.length ? this.brickImgs.slice(0, need.length) : [this.mark]);
      }
    }
    // landscape: the race chip on the second row left, the brick chip right of it; portrait: below the top row
    if (this.land) {
      this.race.setAnchor(HUD_MARGIN, HUD_ROW2_Y, 'left');
      this.brick.setAnchor(this.race.right + HUD_GAP, HUD_ROW2_Y, 'left');
    } else {
      this.race.setAnchor(HUD_MARGIN, HUD_ROW2_Y + 64, 'left');
      this.brick.setAnchor(this.scene.scale.width - HUD_MARGIN, HUD_ROW2_Y + 64 + 64, 'right');
    }
    void HUD_ROW_Y;
  }

  private paintBrick(img: Phaser.GameObjects.Image, type: BrickType): void {
    const [s, c] = splitType(type);
    img.setTexture('bb-brick-' + s).setDisplaySize(44, 44).setTint(COLS[c].hex);
  }
}
