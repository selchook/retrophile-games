// Skate Street: the play HUD, the touch buttons and every label the play scene shows, painted ahead
// in Boot under the boot screen (prebakePlay).
//   Chips (themed by HUD_SKIN): the score (core, top left), the boards left (core hearts), the course
//   (core flag badge) or, on the endless street, the metres rolled (core centre text), the stickers
//   (core right slot with a sticker icon); the course's progress bar with a little rider on it
//   (second row); the combo while one is running (its multiplier and value) with the tricks in it
//   written under it as painted labels; a manual's balance bar.
//   Touch (any touch device, both orientations): the floating stick (core Controls) on the left for
//   lanes (up ollies, down manuals too); on the right the house buttons, symbols only: JUMP (ollie),
//   SPECIAL (flip trick), USE as a hand (grab, held) and MANUAL (held). Each answers its own finger.
import Phaser from 'phaser';
import {
  t, isLandscape, HUD_MARGIN, labelTexture, labelAt, fitWidth, glyphAtlas, hudChip, TouchFace, HUD_ROW2_Y, GlyphText,
  type Hud, type HudChip, type LabelStyle, type TouchIcon,
} from '@core';
import { COURSES, COURSE_COUNT, DISTRICT_ORDER, TRICK_IDS } from './defs';
import { INK } from './paint';
import { makeArt } from './screens';

export const S_BANNER: LabelStyle = { size: 64, fill: ['#fffbd0', '#ffe14a', '#ff9a1f'], stroke: INK, strokeWidth: 10 };
export const S_SUB: LabelStyle = { size: 30, color: '#26d0ff', stroke: INK, strokeWidth: 6 };
export const S_PRAISE: LabelStyle = { size: 72, fill: ['#ffffff', '#ff8ec0', '#ff3e8a'], stroke: INK, strokeWidth: 11 };
export const S_BAIL: LabelStyle = { size: 64, fill: ['#ffffff', '#ffb0a0', '#ff5a4a'], stroke: INK, strokeWidth: 10 };
export const S_CALL: LabelStyle = { size: 34, color: '#ffffff', stroke: INK, strokeWidth: 7 };
export const S_TRICK: LabelStyle = { size: 26, color: '#ffffff', stroke: INK, strokeWidth: 6 };
export const S_PLUSSIGN: LabelStyle = { size: 26, color: '#ffd21f', stroke: INK, strokeWidth: 6 };
export const S_POP: LabelStyle = { size: 40, fill: ['#ffffff', '#fff0a0', '#ffd21f'], stroke: INK, strokeWidth: 8 };
export const S_PTS: LabelStyle = { size: 30, color: '#8ae234', stroke: INK, strokeWidth: 6 };
export const POP_GLYPHS = '0123456789+-×,. m';

/** The line under a course's name: its number and district. */
export const courseLine = (n: number): string => t('courseN', { n }) + '  ·  ' + t('d_' + COURSES[n - 1].district);

const CALLS = ['go', 'ready', 'finishLine', 'comboLost', 'lastBoard', 'pop', 'sketchy', 'passBy', 'newDistrict', 'revived', 'speedUp'];

/** Paints the play scene's words ahead (Boot, under the boot screen). */
export function prebakePlay(scene: Phaser.Scene): void {
  makeArt(scene);
  for (let n = 1; n <= COURSE_COUNT; n++) { labelTexture(scene, t('c' + n), S_BANNER); labelTexture(scene, courseLine(n), S_SUB); }
  labelTexture(scene, t('endlessName'), S_BANNER);
  for (const d of DISTRICT_ORDER) labelTexture(scene, t('d_' + d), S_SUB);
  for (const k of ['pr1', 'pr2', 'pr3', 'pr4', 'pr5']) labelTexture(scene, t(k), S_PRAISE);
  for (const k of ['bail', 'bailFlip']) labelTexture(scene, t(k), S_BAIL);
  labelTexture(scene, t('finishLine'), S_BANNER);
  for (const k of CALLS) labelTexture(scene, t(k), S_CALL);
  labelTexture(scene, t('go'), S_BANNER);
  labelTexture(scene, t('pop'), S_POP);
  for (const id of [...TRICK_IDS, 'ollie']) { labelTexture(scene, t('t_' + id), S_TRICK); labelTexture(scene, t('t_' + id), S_POP); }
  labelTexture(scene, '+', S_PLUSSIGN);
  labelTexture(scene, '…', S_PLUSSIGN);
  for (const o of [S_PTS, S_POP]) glyphAtlas(scene, o, POP_GLYPHS);
}

// ------------------------------------------------------------------ touch buttons

/** One round house button that follows its own finger (multi-touch): pressed and held. */
export class PadButton {
  readonly face: TouchFace;
  private pid = -1;
  private wasDown = false;
  private tapped = false;
  pressed = false;
  held = false;

  constructor(private scene: Phaser.Scene, x: number, y: number, r: number, icon: TouchIcon) {
    this.face = new TouchFace(scene, x, y, { icon, radius: r, depth: 9050 });
    const R = r * 1.18;
    const zone = scene.add.zone(x, y, R * 2, R * 2).setScrollFactor(0).setDepth(9060).setInteractive(new Phaser.Geom.Circle(R, R, R), Phaser.Geom.Circle.Contains);
    zone.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev?.stopPropagation?.();
      if (!this.face.root.visible) return;
      this.pid = p.id;
      // a tap shorter than a frame still counts
      this.tapped = true;
    });
    this.zone = zone;
  }
  private zone: Phaser.GameObjects.Zone;

  /** Once per frame: which finger is still down on it. */
  update(): void {
    if (this.pid >= 0) {
      const p = this.scene.input.manager.pointers.find((q) => q.id === this.pid);
      if (!p || !p.isDown) this.pid = -1;
    }
    this.held = this.pid >= 0 && this.face.root.visible;
    this.pressed = (this.held && !this.wasDown) || (this.tapped && !this.wasDown);
    this.wasDown = this.held;
    if (this.tapped && !this.held) this.held = true;
    this.tapped = false;
    this.face.setHeld(this.held);
  }

  setVisible(v: boolean): void {
    this.face.setVisible(v);
    if (v) this.zone.setInteractive(); else { this.zone.disableInteractive(); this.pid = -1; }
  }
}

export class TouchPad {
  readonly jump: PadButton;
  readonly flip: PadButton;
  readonly grab: PadButton;
  readonly manual: PadButton;

  constructor(scene: Phaser.Scene) {
    const W = scene.scale.width, H = scene.scale.height, land = isLandscape();
    // the right thumb: JUMP in the corner, FLIP left of it, GRAB above it, MANUAL between
    if (land) {
      this.jump = new PadButton(scene, W - 118, H - 118, 78, 'jump');
      this.flip = new PadButton(scene, W - 290, H - 90, 60, 'special');
      this.grab = new PadButton(scene, W - 112, H - 288, 56, 'use');
      this.manual = new PadButton(scene, W - 268, H - 254, 54, 'manual');
    } else {
      this.jump = new PadButton(scene, W - 112, H - 140, 78, 'jump');
      this.flip = new PadButton(scene, W - 266, H - 92, 54, 'special');
      this.grab = new PadButton(scene, W - 98, H - 306, 52, 'use');
      this.manual = new PadButton(scene, W - 236, H - 252, 52, 'manual');
    }
  }

  all(): PadButton[] { return [this.jump, this.flip, this.grab, this.manual]; }
  update(): void { for (const b of this.all()) b.update(); }
  setVisible(v: boolean): void { for (const b of this.all()) b.setVisible(v); }
}

// ------------------------------------------------------------------ the HUD

export class PlayHud {
  readonly progress: HudChip;
  readonly combo: HudChip;
  private bar: Phaser.GameObjects.Rectangle;
  private fill: Phaser.GameObjects.Rectangle;
  private marker: Phaser.GameObjects.Image;
  private tricks: Phaser.GameObjects.Container;
  private trickSig = '';
  private balance: Phaser.GameObjects.Container;
  private balFill: Phaser.GameObjects.Rectangle;
  private comboSig = '';
  readonly comboY: number;

  constructor(private scene: Phaser.Scene, private hud: Hud) {
    const W = scene.scale.width;
    const BW = isLandscape() ? 260 : 300;
    this.bar = scene.add.rectangle(0, 0, BW, 10, 0x120e1c, 0.85).setStrokeStyle(2, 0xffffff, 0.35);
    this.fill = scene.add.rectangle(-BW / 2, 0, 1, 10, 0xffd21f, 1).setOrigin(0, 0.5);
    this.marker = scene.add.image(-BW / 2, -1, 'ss-sticker').setDisplaySize(26, 26);
    const box = scene.add.container(0, 0, [this.bar, this.fill, this.marker]);
    box.setSize(BW + 20, 28);
    this.progress = isLandscape()
      ? hudChip(scene, W / 2, HUD_ROW2_Y, { align: 'center', items: [box], minWidth: BW + 36 })
      : hudChip(scene, HUD_MARGIN, HUD_ROW2_Y, { align: 'left', items: [box], minWidth: BW + 36 });
    this.comboY = HUD_ROW2_Y + 64;
    this.combo = hudChip(scene, W / 2, this.comboY, { align: 'center', label: t('hComboCap'), text: '×1 0', minWidth: 160 });
    this.combo.setVisible(false);
    this.tricks = scene.add.container(W / 2, this.comboY + 50).setScrollFactor(0).setDepth(9000);
    const bal = scene.add.rectangle(0, 0, 160, 12, 0x120e1c, 0.8).setStrokeStyle(2, 0xffffff, 0.5);
    this.balFill = scene.add.rectangle(-80, 0, 160, 12, 0x8ae234, 1).setOrigin(0, 0.5);
    this.balance = scene.add.container(W / 2, this.comboY + 92, [bal, this.balFill]).setScrollFactor(0).setDepth(9000).setVisible(false);
  }

  setVisible(on: boolean): void {
    this.hud.setVisible(on);
    this.progress.setVisible(on && this.progressOn);
    if (!on) { this.combo.setVisible(false); this.tricks.setVisible(false); this.balance.setVisible(false); }
  }

  private progressOn = true;
  /** The course's bar (tour) or nothing (endless). */
  showProgress(on: boolean): void { this.progressOn = on; this.progress.setVisible(on && this.hud.scoreChip.visible); }

  setProgress(k: number): void {
    const BW = this.bar.width;
    this.fill.width = Math.max(1, BW * k);
    this.marker.x = -BW / 2 + BW * k;
  }

  /** The combo chip and the tricks in it (painted labels). */
  setCombo(mult: number, value: number, tricks: string[]): void {
    const on = value > 0;
    if (on) {
      const sig = mult + ':' + value;
      if (sig !== this.comboSig) {
        this.comboSig = sig;
        this.combo.setText(`×${mult}  ${value.toLocaleString('en-US')}`);
        this.combo.setTextColor(mult >= 6 ? '#ff8ec0' : mult >= 3 ? '#ffd21f' : '#ffffff');
      }
    }
    if (on !== this.combo.visible) {
      this.combo.setVisible(on);
      if (on) { this.combo.setScale(0.6); this.scene.tweens.add({ targets: this.combo, scale: 1, duration: 160, ease: 'Back.easeOut' }); }
      else this.comboSig = '';
    }
    const sig = on ? tricks.join('|') : '';
    if (sig !== this.trickSig) {
      this.trickSig = sig;
      this.tricks.removeAll(true);
      this.tricks.setVisible(on);
      if (on) this.layoutTricks(tricks);
    }
  }

  private layoutTricks(tricks: string[]): void {
    const s = this.scene;
    const room = isLandscape() ? 760 : 640;
    const last = tricks.slice(-4);
    const parts: Phaser.GameObjects.Image[] = [];
    if (tricks.length > last.length) parts.push(labelAt(s, 0, 0, '…', S_PLUSSIGN));
    last.forEach((id, i) => {
      if (i > 0 || parts.length) parts.push(labelAt(s, 0, 0, '+', S_PLUSSIGN));
      parts.push(labelAt(s, 0, 0, t('t_' + id), S_TRICK));
    });
    let w = 0;
    for (const p of parts) w += p.width * 0.82 + 2;
    const k = Math.min(1, room / Math.max(1, w));
    let x = -w * k / 2;
    for (const p of parts) {
      p.setScale(k * 0.82 + 0.0);
      p.x = x + (p.width * p.scaleX) / 2;
      x += p.width * p.scaleX + 2;
      this.tricks.add(p);
    }
    const lastImg = parts[parts.length - 1];
    if (lastImg) { const sc = lastImg.scale; lastImg.setScale(sc * 1.35); this.scene.tweens.add({ targets: lastImg, scale: sc, duration: 180, ease: 'Back.easeOut' }); }
  }

  /** The manual's balance: how long it still holds (0..1), or null when not manualling. */
  setBalance(k: number | null): void {
    this.balance.setVisible(k !== null);
    if (k !== null) { this.balFill.width = Math.max(1, 160 * k); this.balFill.fillColor = k < 0.3 ? 0xff5a4a : k < 0.6 ? 0xffd21f : 0x8ae234; }
  }

  /** Pulses a chip (a sticker taken, a board lost). */
  pulse(c: Phaser.GameObjects.Container): void {
    this.scene.tweens.killTweensOf(c);
    c.setScale(1);
    this.scene.tweens.add({ targets: c, scale: 1.18, duration: 90, yoyo: true });
  }

  /** A painted number flying up (points). */
  points(x: number, y: number, n: number): void {
    const g = new GlyphText(this.scene, x, y, '+' + n.toLocaleString('en-US'), S_PTS, 0.5, POP_GLYPHS).setScrollFactor(0).setDepth(9150);
    this.scene.tweens.add({ targets: g, y: y - 60, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => g.destroy() });
  }
}

export { fitWidth };
