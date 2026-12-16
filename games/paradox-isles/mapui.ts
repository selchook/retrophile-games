// The island map: five chapter cards (Meadow, Dunes, Frost, Lagoon, Ember) with five islands
// each, their stars and padlocks. Five columns side by side in landscape (the islands zig-zag down
// each card), five rows stacked in portrait (the islands in a row). Tap an island, or arrows +
// Enter; Q / E jump a chapter.
// It wears the menu theme (theme.ts): the chapters on cloud cards, the islands as sky-stone
// pebbles in their chapter's colour, every word in Cinzel. Everything it shows is painted under
// the Ayvago intro (`prebakeMap`, from the theme's prebake), so opening it only places images.
import Phaser from 'phaser';
import {
  burst, t, upper, isLandscape, themeCard, labelTexture, bakeButton, glyphAtlas, labelAt, fitWidth, GlyphText, KitButton,
  type LabelStyle,
} from '@core';
import { CHAPTERS, LEVELS } from './levels';
import { PALETTES } from './builder';
import { unlocked, type Progress } from './progress';

export const CHAPTER_COLORS = [0x47a85a, 0xd9823a, 0x3f86cf, 0x23a191, 0xcf4f57];
const CH_INK = ['#2f7a3e', '#b5602a', '#2d6aae', '#167a6e', '#a8363f'];
const NODE = 88;
const PER = 5;

/** The chapter card's size in this orientation (declared in the theme's `cards`). */
export const mapCard = (): { w: number; h: number } => (isLandscape() ? { w: 228, h: 520 } : { w: 660, h: 204 });

// the styles (shared with the prebake, so the painted keys match)
const TITLE: LabelStyle = { size: 46, fill: ['#ffffff', '#fff0c4', '#ffc98a'], stroke: '#26365e', strokeWidth: 8 };
const HEAD = (ch: number): LabelStyle => ({ size: 34, color: CH_INK[ch], stroke: null, shadow: false });
const COUNT: LabelStyle = { size: 22, color: '#5b6a8a', stroke: null, shadow: false, body: true };
const NUM: LabelStyle = { size: 38, color: '#ffffff', stroke: '#26365e', strokeWidth: 6 };
const TOAST: LabelStyle = { size: 22, color: '#ffffff', stroke: null, shadow: false, body: true };

/** Paints the map's every texture in the current language (Boot, under the Ayvago intro). */
export function prebakeMap(scene: Phaser.Scene): void {
  labelTexture(scene, upper(t('mapTitle')), TITLE);
  for (let ch = 0; ch < CHAPTERS.length; ch++) {
    labelTexture(scene, upper(t(`chapter${ch + 1}`)), HEAD(ch));
    bakeButton(scene, 'round', NODE, NODE, CHAPTER_COLORS[ch], true, true);
  }
  for (const o of [COUNT, NUM]) glyphAtlas(scene, o);
  labelTexture(scene, t('locked'), TOAST);
}

interface Callbacks { play: (i: number) => void; select: (i: number) => void }

export class MapUI {
  private root: Phaser.GameObjects.Container;
  private nodes: { b: KitButton; x: number; y: number }[] = [];
  private land: boolean;
  private toastObj?: Phaser.GameObjects.Container;

  constructor(private scene: Phaser.Scene & { sfx: (k: string, c?: object) => void }, private progress: Progress, private pick: number, private cb: Callbacks) {
    const { width: W, height: H } = scene.scale;
    this.land = W > H;
    this.root = scene.add.container(0, 0).setDepth(8000);
    this.root.add(fitWidth(labelAt(scene, W / 2, this.land ? 106 : 116, upper(t('mapTitle')), TITLE), W - 380));
    for (let ch = 0; ch < CHAPTERS.length; ch++) this.card(ch);
    this.setPick(pick, false);
    this.root.setAlpha(0);
    scene.tweens.add({ targets: this.root, alpha: 1, duration: 300 });
  }

  private card(ch: number): void {
    const s = this.scene;
    const { width: W } = s.scale;
    const { w: cw, h: chh } = mapCard();
    const land = this.land;
    const cx = land ? W / 2 + (ch - 2) * (cw + 14) : W / 2;
    const cy = land ? 150 + chh / 2 : 164 + chh / 2 + ch * (chh + 12);
    this.root.add(themeCard(s, cx, cy, cw, chh));
    const stars = this.progress.stars.slice(ch * PER, ch * PER + PER).reduce((a, b) => a + b, 0);
    const nameY = cy - chh / 2 + (land ? 42 : 40);
    const name = land
      ? labelAt(s, cx, nameY, upper(t(`chapter${ch + 1}`)), HEAD(ch), 0.5)
      : labelAt(s, cx - cw / 2 + 36, nameY, upper(t(`chapter${ch + 1}`)), HEAD(ch), 0);
    this.root.add(fitWidth(name, land ? cw - 36 : cw - 300));
    // the stars won here: a star and a painted count
    const count = new GlyphText(s, 0, 0, `${stars}/${PER * 3}`, COUNT, 0);
    const rowW = 26 + 8 + count.textWidth;
    const rowX = land ? cx - rowW / 2 : cx - cw / 2 + 36 + name.displayWidth + 20;
    const rowY = land ? nameY + 34 : nameY + 2;
    this.root.add(s.add.image(rowX + 13, rowY, 'pi-star').setDisplaySize(26, 26));
    count.setPosition(rowX + 34, rowY);
    this.root.add(count);
    // a little cube islet in the chapter's blocks: bottom-right in landscape, top-right in portrait
    const p = PALETTES[ch];
    const em = s.add.container(land ? cx + cw / 2 - 52 : cx + cw / 2 - 52, land ? cy + chh / 2 - 62 : cy - chh / 2 + 34);
    for (const [x, y, z] of [[0, 0, -1], [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 1]]) {
      em.add(s.add.image((x - y) * 55.5, (x + y) * 32 - z * 64, 'iso', z < 0 ? p.fill : p.top).setOrigin(0.5, 0.25));
    }
    em.setScale(land ? 0.3 : 0.25);
    s.tweens.add({ targets: em, y: em.y - 6, duration: 1800 + ch * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.root.add(em);
    // the five islands on a dotted path: zig-zag down the card, or a gentle wave across it
    const spots = land
      ? [[-48, -122], [48, -48], [-48, 26], [48, 100], [-48, 174]]
      : [[-248, 22], [-124, 34], [0, 22], [124, 34], [248, 22]];
    const path = s.add.graphics();
    for (let k = 0; k < PER - 1; k++) {
      const [ax, ay] = spots[k], [bx, by] = spots[k + 1];
      for (let f = 0.15; f < 0.86; f += 0.14) path.fillStyle(CHAPTER_COLORS[ch], 0.45).fillCircle(cx + ax + (bx - ax) * f, cy + ay + (by - ay) * f, 4);
    }
    this.root.add(path);
    spots.forEach(([dx, dy], k) => {
      const i = ch * PER + k;
      const x = cx + dx, y = cy + dy;
      const open = unlocked(this.progress, i);
      const b = new KitButton(s, x, y, { w: NODE, h: NODE, kind: 'round', color: CHAPTER_COLORS[ch], sfx: null, tapWhenOff: true }, () => this.choose(i));
      if (open) b.addContent(new GlyphText(s, 0, -2, String(i + 1), NUM, 0.5));
      else b.addContent(s.add.image(0, -1, 'pi-padlock').setScale(0.7));
      b.setEnabled(open);
      b.setHit(land ? 100 : 112, land ? 96 : 112, 0, land ? 4 : 8);
      const st = this.progress.stars[i];
      for (let j = 0; j < 3; j++) {
        b.add(s.add.image((j - 1) * 24, 56, 'pi-star').setScale(0.19).setTint(j < st ? 0xffffff : 0x8892a8).setAlpha(j < st ? 1 : 0.45));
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

  private toast(text: string): void {
    this.toastObj?.destroy();
    const { width: W } = this.scene.scale;
    // a dark pill, like the island toasts, so it reads over the chapter cards' edge
    const label = labelAt(this.scene, 0, 0, text, TOAST);
    const w = label.displayWidth + 30, h = 48;
    const bg = this.scene.add.graphics();
    bg.fillStyle(0x16233f, 0.8).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    // over the title, clear of the cards
    const o = this.scene.add.container(W / 2, this.land ? 106 : 116, [bg, label]).setDepth(8100);
    this.toastObj = o;
    this.scene.tweens.add({ targets: o, alpha: 0, delay: 1400, duration: 400, onComplete: () => o.destroy() });
  }

  key(code: string): void {
    // along a chapter (down a column in landscape, along a row in portrait), or to the next one
    const step = (d: number) => { const n = this.pick + d; if (n >= 0 && n < LEVELS.length) this.setPick(n); };
    const along = this.land ? ['ArrowDown', 'KeyS', 'ArrowUp', 'KeyW'] : ['ArrowRight', 'KeyD', 'ArrowLeft', 'KeyA'];
    const across = this.land ? ['ArrowRight', 'KeyD', 'ArrowLeft', 'KeyA'] : ['ArrowDown', 'KeyS', 'ArrowUp', 'KeyW'];
    if (along.slice(0, 2).includes(code)) step(1);
    else if (along.slice(2).includes(code)) step(-1);
    else if (across.slice(0, 2).includes(code) || code === 'KeyE') step(PER);
    else if (across.slice(2).includes(code) || code === 'KeyQ') step(-PER);
    else if (code === 'Enter' || code === 'Space') this.choose(this.pick);
  }

  update(_dt: number): void { /* the selected pebble's rim shows the pick */ }

  destroy(): void {
    this.toastObj?.destroy();
    this.root.destroy();
  }
}
