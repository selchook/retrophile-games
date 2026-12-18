// Couch Hop: the play HUD and every label the play scene shows, painted ahead in Boot under the Ayvago
// intro (prebakePlay), and the small icons (a teddy, a cookie, a clock, a padlock, a spark) drawn once
// on canvases.
//   The top row holds the score (core), the room badge (core level flag), the hearts (core) and the
//   room's clock (core right slot, a clock icon; it turns coral past par). The teddies found in the
//   room sit in their own chip: after the score in landscape, on the second row in portrait. Every
//   chip wears the theme's HUD skin (menu.ts HUD_SKIN): little plum cushions with gold piping.
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, bakePara, hudChip, TouchFace, HUD_ROW_Y, HUD_ROW2_Y, HUD_MARGIN, HUD_GAP,
  type Hud, type HudChip, type LabelStyle,
} from '@core';
import { INK, css, teddy, cookie, star } from './paint';
import { ROOM_COUNT, HOMES, homeOf } from './rooms';

export const S_BANNER: LabelStyle = { size: 60, fill: ['#fffbe0', '#ffd860', '#ff9a3a'], stroke: INK, strokeWidth: 10 };
export const S_BIG: LabelStyle = { size: 78, fill: ['#ffffff', '#ffe08a', '#ff8a3a'], stroke: INK, strokeWidth: 12 };
export const S_SUB: LabelStyle = { size: 28, color: '#fff2e0', stroke: INK, strokeWidth: 6 };
export const S_TOAST: LabelStyle = { size: 25, color: '#fff6ea', stroke: INK, strokeWidth: 6 };
export const S_HOT: LabelStyle = { size: 50, fill: ['#ffffff', '#ffd07a', '#ff6a3a'], stroke: INK, strokeWidth: 10 };
export const S_WARN: LabelStyle = { size: 30, color: '#ffb08a', stroke: INK, strokeWidth: 6 };
export const S_GOOD: LabelStyle = { size: 30, color: '#b8ffb0', stroke: INK, strokeWidth: 6 };

export const LEARN = ['bed', 'soft', 'rug', 'crumble', 'mover', 'pillow', 'chair', 'basket'] as const;
/** Width of a learn toast's lines. */
export const toastW = (): number => (isLandscape() ? 760 : 620);

export const roomLabel = (n: number): string => t('roomN', { n }) + '  ·  ' + t('h_' + homeOf(n));

/** Paints the play scene's words ahead (Boot, under the intro). */
export function prebakePlay(scene: Phaser.Scene): void {
  makeArt(scene);
  for (let n = 1; n <= ROOM_COUNT; n++) { labelTexture(scene, t('r' + n), S_BANNER); labelTexture(scene, roomLabel(n), S_SUB); }
  for (const h of HOMES) labelTexture(scene, t('h_' + h), S_SUB);
  labelTexture(scene, t('roomClear'), S_BIG);
  labelTexture(scene, t('hotFeet'), S_HOT);
  labelTexture(scene, t('lastHeart'), S_WARN);
  labelTexture(scene, t('heartBack'), S_GOOD);
  labelTexture(scene, t('allTeddies'), S_GOOD);
  bakePara(scene, t('goalHint'), S_TOAST, toastW());
  for (const k of LEARN) bakePara(scene, t('l_' + k), S_TOAST, toastW());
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

export function makeArt(scene: Phaser.Scene): void {
  make(scene, 'ch-teddy', 96, 96, (c) => teddy(c, 48, 54, 30));
  make(scene, 'ch-teddy-dim', 96, 96, (c) => teddy(c, 48, 54, 30, false));
  make(scene, 'ch-cookie', 64, 64, (c) => cookie(c, 32, 32, 24));
  make(scene, 'ch-clock', 64, 64, (c) => {
    c.fillStyle = '#fff6ea'; c.strokeStyle = INK; c.lineWidth = 5;
    c.beginPath(); c.arc(32, 34, 24, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#f06a3c'; c.beginPath(); c.roundRect(24, 2, 16, 8, 3); c.fill(); c.stroke();
    c.lineWidth = 4.5; c.beginPath(); c.moveTo(32, 34); c.lineTo(32, 18); c.moveTo(32, 34); c.lineTo(43, 38); c.stroke();
  });
  make(scene, 'ch-lock', 64, 64, (c) => {
    c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.arc(32, 26, 13, Math.PI, 0); c.stroke();
    c.strokeStyle = '#d8b060'; c.lineWidth = 5; c.stroke();
    c.fillStyle = '#f2b43a'; c.lineWidth = 4; c.strokeStyle = INK;
    c.beginPath(); c.roundRect(14, 26, 36, 28, 6); c.fill(); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.arc(32, 38, 4, 0, Math.PI * 2); c.fill(); c.fillRect(30, 38, 4, 9);
  });
  make(scene, 'ch-spark', 32, 32, (c) => {
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,230,160,0.8)'); g.addColorStop(1, 'rgba(255,180,80,0)');
    c.fillStyle = g; c.fillRect(0, 0, 32, 32);
  });
  make(scene, 'ch-star', 64, 64, (c) => { c.fillStyle = '#ffd860'; c.strokeStyle = INK; c.lineWidth = 4; star(c, 32, 33, 27); c.fill(); c.stroke(); });
  make(scene, 'ch-dot', 12, 12, (c) => { c.fillStyle = css(0xffe0b0, 0.85); c.beginPath(); c.arc(6, 6, 5, 0, Math.PI * 2); c.fill(); });
}

// ------------------------------------------------------------------ the touch button

/** JUMP on touch screens: the house jump icon on its disc (core TouchFace), held for a higher jump. */
export class JumpButton {
  private face: TouchFace;
  private zone: Phaser.GameObjects.Zone;
  private holdId = -1;
  private presses = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, r: number) {
    this.face = new TouchFace(scene, x, y, { icon: 'jump', radius: r, depth: 9050 });
    const R = r * 1.25;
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

  get held(): boolean { return this.holdId >= 0; }
  take(): boolean { const n = this.presses > 0; this.presses = 0; return n; }

  setVisible(on: boolean): void {
    this.face.setVisible(on);
    if (on) this.zone.setInteractive(); else { this.zone.disableInteractive(); this.holdId = -1; this.presses = 0; this.face.setHeld(false); }
  }
}

// ------------------------------------------------------------------ the chips

export class PlayHud {
  private teddies: HudChip;
  private teddyImgs: Phaser.GameObjects.Image[] = [];
  private shown = { got: -1, clock: '', over: false };
  private land = isLandscape();
  private visible = true;

  constructor(private scene: Phaser.Scene, private hud: Hud) {
    for (let i = 0; i < 3; i++) {
      const img = scene.add.image(0, 0, 'ch-teddy-dim').setDisplaySize(36, 36);
      img.setData('chipWidth', 30);
      this.teddyImgs.push(img);
    }
    this.teddies = hudChip(scene, HUD_MARGIN, HUD_ROW2_Y, { items: this.teddyImgs, minWidth: 110 });
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.teddies.setVisible(v);
    this.hud.setVisible(v);
    if (v) this.shown = { got: -1, clock: '', over: false };
  }

  /** The teddies found, the clock against par. */
  update(got: boolean[], clock: number, par: number, time: number): void {
    if (!this.visible) return;
    const n = got.filter(Boolean).length;
    if (n !== this.shown.got) {
      const more = this.shown.got >= 0 && n > this.shown.got;
      this.shown.got = n;
      this.teddyImgs.forEach((img, i) => img.setTexture(got[i] ? 'ch-teddy' : 'ch-teddy-dim').setDisplaySize(36, 36).setPosition(i * 30, 0));
      this.teddies.setItems(this.teddyImgs);
      if (more) this.scene.tweens.add({ targets: this.teddies, scale: 1.25, duration: 120, yoyo: true });
    }
    const s = fmtTime(clock);
    if (s !== this.shown.clock) { this.shown.clock = s; this.hud.setRight(s, 'ch-clock'); }
    const over = clock > par;
    if (over !== this.shown.over) { this.shown.over = over; this.hud.rightChip.setTextColor(over ? '#ffb08a' : '#fff6ea'); }
    // landscape: right after the score; portrait: the second row, left
    if (this.land) this.teddies.setAnchor(this.hud.scoreChip.right + HUD_GAP, HUD_ROW_Y, 'left');
    else this.teddies.setAnchor(HUD_MARGIN, HUD_ROW2_Y, 'left');
    void time;
  }
}

export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
