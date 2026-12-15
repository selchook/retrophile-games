// The island map: three chapter cards (Meadow, Dunes, Frost) with five islands each, their stars
// and padlocks, and END RUN (press twice) to bank the run's score. Columns side by side in
// landscape, stacked in portrait. Tap an island, or arrows + Enter; E ends the run.
// It wears the menu theme (theme.ts): the chapters on cloud cards, the islands as sky-stone
// pebbles in their chapter's colour, every word in Cinzel. Everything it shows is painted under
// the Ayvago intro (`prebakeMap`, from the theme's prebake), so opening it only places images.
import Phaser from 'phaser';
import {
  burst, t, upper, isLandscape, themeCard, labelTexture, bakeButton, glyphAtlas, labelAt, fitWidth, GlyphText, KitButton,
  type LabelStyle,
} from '@core';
import { LEVELS } from './levels';
import { PALETTES } from './builder';
import { unlocked, type Progress } from './progress';

export const CHAPTER_COLORS = [0x47a85a, 0xd9823a, 0x3f86cf];
const CH_INK = ['#2f7a3e', '#b5602a', '#2d6aae'];
const END_COLOR = 0x7c5cc4;
const NODE = 88, END_W = 320, END_H = 80;

/** The chapter card's size in this orientation (declared in the theme's `cards`). */
export const mapCard = (): { w: number; h: number } => (isLandscape() ? { w: 360, h: 444 } : { w: 660, h: 296 });

// the styles (shared with the prebake, so the painted keys match)
const TITLE: LabelStyle = { size: 50, fill: ['#ffffff', '#fff0c4', '#ffc98a'], stroke: '#26365e', strokeWidth: 8 };
const HEAD = (ch: number): LabelStyle => ({ size: 36, color: CH_INK[ch], stroke: null, shadow: false });
const COUNT: LabelStyle = { size: 22, color: '#5b6a8a', stroke: null, shadow: false, body: true };
const NUM: LabelStyle = { size: 38, color: '#ffffff', stroke: '#26365e', strokeWidth: 6 };
const BTN: LabelStyle = { size: 28 };
const TOAST: LabelStyle = { size: 22, color: '#ffffff', stroke: null, shadow: false, body: true };

/** Paints the map's every texture in the current language (Boot, under the Ayvago intro). */
export function prebakeMap(scene: Phaser.Scene): void {
  labelTexture(scene, upper(t('mapTitle')), TITLE);
  for (let ch = 0; ch < 3; ch++) {
    labelTexture(scene, upper(t(`chapter${ch + 1}`)), HEAD(ch));
    bakeButton(scene, 'round', NODE, NODE, CHAPTER_COLORS[ch], true, true);
  }
  for (const o of [COUNT, NUM]) glyphAtlas(scene, o);
  for (const k of ['endRun', 'endRunConfirm']) labelTexture(scene, t(k), BTN);
  bakeButton(scene, 'button', END_W, END_H, END_COLOR, true);
  for (const k of ['locked', 'endRunNeed']) labelTexture(scene, t(k), TOAST);
}

interface Callbacks { play: (i: number) => void; select: (i: number) => void; endRun: () => void; canEnd: () => boolean }

export class MapUI {
  private root: Phaser.GameObjects.Container;
  private nodes: { b: KitButton; x: number; y: number }[] = [];
  private endBtn: KitButton;
  private armed = 0;
  private land: boolean;
  private toastObj?: Phaser.GameObjects.Container;

  constructor(private scene: Phaser.Scene & { sfx: (k: string, c?: object) => void }, private progress: Progress, private pick: number, private cb: Callbacks) {
    const { width: W, height: H } = scene.scale;
    this.land = W > H;
    this.root = scene.add.container(0, 0).setDepth(8000);
    this.root.add(fitWidth(labelAt(scene, W / 2, this.land ? 114 : 148, upper(t('mapTitle')), TITLE), W - 360));
    for (let ch = 0; ch < 3; ch++) this.card(ch);
    const by = this.land ? H - 58 : H - 92;
    this.endBtn = new KitButton(scene, W / 2, by, { w: END_W, h: END_H, color: END_COLOR, label: t('endRun'), style: BTN, sfx: null, tapWhenOff: true }, () => this.endPress());
    this.endBtn.setEnabled(cb.canEnd());
    this.root.add(this.endBtn);
    this.setPick(pick, false);
    this.root.setAlpha(0);
    scene.tweens.add({ targets: this.root, alpha: 1, duration: 300 });
  }

  private card(ch: number): void {
    const s = this.scene;
    const { width: W } = s.scale;
    const { w: cw, h: chh } = mapCard();
    const cx = this.land ? W / 2 + (ch - 1) * 388 : W / 2;
    const cy = this.land ? 380 : 352 + ch * 316;
    this.root.add(themeCard(s, cx, cy, cw, chh));
    const stars = this.progress.stars.slice(ch * 5, ch * 5 + 5).reduce((a, b) => a + b, 0);
    const nameY = cy - chh / 2 + (this.land ? 46 : 44);
    const name = this.land
      ? labelAt(s, cx, nameY, upper(t(`chapter${ch + 1}`)), HEAD(ch), 0.5)
      : labelAt(s, cx - cw / 2 + 40, nameY, upper(t(`chapter${ch + 1}`)), HEAD(ch), 0);
    this.root.add(fitWidth(name, this.land ? cw - 120 : cw - 260));
    // the stars won here: a star and a painted count
    const count = new GlyphText(s, 0, 0, `${stars}/15`, COUNT, 0);
    const rowW = 26 + 8 + count.textWidth;
    const rowX = this.land ? cx - rowW / 2 : cx - cw / 2 + 40 + name.displayWidth + 20;
    const rowY = this.land ? nameY + 36 : nameY + 2;
    this.root.add(s.add.image(rowX + 13, rowY, 'pi-star').setDisplaySize(26, 26));
    count.setPosition(rowX + 34, rowY);
    this.root.add(count);
    // a little cube islet in the chapter's blocks
    const p = PALETTES[ch];
    const em = s.add.container(cx + cw / 2 - (this.land ? 46 : 90), cy - chh / 2 + (this.land ? 8 : 56));
    for (const [x, y, z] of [[0, 0, -1], [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 1]]) {
      em.add(s.add.image((x - y) * 55.5, (x + y) * 32 - z * 64, 'iso', z < 0 ? p.fill : p.top).setOrigin(0.5, 0.25));
    }
    em.setScale(this.land ? 0.34 : 0.36);
    s.tweens.add({ targets: em, y: em.y - 6, duration: 1800 + ch * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.root.add(em);
    // the five islands on a dotted path
    const spots = this.land ? [[-108, -20], [0, -44], [108, -20], [-56, 102], [56, 102]] : [[-240, 34], [-120, 52], [0, 34], [120, 52], [240, 34]];
    const path = s.add.graphics();
    for (let k = 0; k < 4; k++) {
      const [ax, ay] = spots[k], [bx, by] = spots[k + 1];
      for (let f = 0.15; f < 0.86; f += 0.14) path.fillStyle(CHAPTER_COLORS[ch], 0.45).fillCircle(cx + ax + (bx - ax) * f, cy + ay + (by - ay) * f, 4);
    }
    this.root.add(path);
    spots.forEach(([dx, dy], k) => {
      const i = ch * 5 + k;
      const x = cx + dx, y = cy + dy;
      const open = unlocked(this.progress, i);
      const b = new KitButton(s, x, y, { w: NODE, h: NODE, kind: 'round', color: CHAPTER_COLORS[ch], sfx: null, tapWhenOff: true }, () => this.choose(i));
      if (open) b.addContent(new GlyphText(s, 0, -2, String(i + 1), NUM, 0.5));
      else b.addContent(s.add.image(0, -1, 'pi-padlock').setScale(0.7));
      b.setEnabled(open);
      b.setHit(104, 112, 0, 8);
      const st = this.progress.stars[i];
      for (let j = 0; j < 3; j++) {
        b.add(s.add.image((j - 1) * 26, 58, 'pi-star').setScale(0.2).setTint(j < st ? 0xffffff : 0x8892a8).setAlpha(j < st ? 1 : 0.45));
      }
      this.root.add(b);
      this.nodes.push({ b, x, y });
    });
  }

  private choose(i: number): void {
    if (!unlocked(this.progress, i)) {
      this.scene.sfx('nope', { volume: 0.5 });
      const n = this.nodes[i].b;
      this.scene.tweens.add({ targets: n, x: n.x + 7, duration: 50, yoyo: true, repeat: 3 });
      this.toast(t('locked'));
      return;
    }
    this.setPick(i, false);
    this.scene.sfx('select');
    const n = this.nodes[i];
    burst(this.scene, n.x, n.y, [0xffffff, CHAPTER_COLORS[LEVELS[i].chapter]], 14, 160);
    this.cb.play(i);
  }

  private setPick(i: number, sound = true): void {
    this.pick = Phaser.Math.Clamp(i, 0, LEVELS.length - 1);
    this.nodes.forEach((n, k) => n.b.setSelected(k === this.pick));
    if (sound) this.scene.sfx('ui-select', { volume: 0.5 });
    this.cb.select(this.pick);
  }

  private endPress(): void {
    if (!this.cb.canEnd()) { this.scene.sfx('nope', { volume: 0.5 }); this.toast(t('endRunNeed')); return; }
    this.scene.sfx('ui-click');
    const now = this.scene.time.now;
    if (now - this.armed < 2500) { this.cb.endRun(); return; }
    this.armed = now;
    this.endBtn.setLabel(t('endRunConfirm'));
    this.scene.time.delayedCall(2500, () => { if (this.endBtn.active && this.scene.time.now - this.armed >= 2400) this.endBtn.setLabel(t('endRun')); });
  }

  private toast(text: string): void {
    this.toastObj?.destroy();
    const { width: W, height: H } = this.scene.scale;
    // a dark pill, like the island toasts, so it reads over the chapter cards' edge
    const label = labelAt(this.scene, 0, 0, text, TOAST);
    const w = label.displayWidth + 30, h = 48;
    const bg = this.scene.add.graphics();
    bg.fillStyle(0x16233f, 0.8).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    const o = this.scene.add.container(W / 2, this.land ? H - 118 : H - 168, [bg, label]).setDepth(8100);
    this.toastObj = o;
    this.scene.tweens.add({ targets: o, alpha: 0, delay: 1400, duration: 400, onComplete: () => o.destroy() });
  }

  key(code: string): void {
    const step = (d: number) => this.setPick(this.pick + d);
    if (code === 'ArrowRight' || code === 'KeyD') step(1);
    else if (code === 'ArrowLeft' || code === 'KeyA') step(-1);
    else if (code === 'ArrowDown' || code === 'KeyS') step(this.land ? 1 : 5);
    else if (code === 'ArrowUp' || code === 'KeyW') step(this.land ? -1 : -5);
    else if (code === 'Enter' || code === 'Space') this.choose(this.pick);
    else if (code === 'KeyE') this.endPress();
  }

  update(_dt: number): void { /* the selected pebble's rim shows the pick */ }

  destroy(): void {
    this.toastObj?.destroy();
    this.root.destroy();
  }
}
