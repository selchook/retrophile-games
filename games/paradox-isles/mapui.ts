// The island map: three chapter cards (Meadow, Dunes, Frost) with five islands each, their stars
// and padlocks, and END RUN (press twice) to bank the run's score. Columns side by side in
// landscape, stacked in portrait. Tap an island, or arrows + Enter; E ends the run.
import Phaser from 'phaser';
import { Button, burst, t, txt } from '@core';
import { LEVELS } from './levels';
import { PALETTES } from './builder';
import { unlocked, type Progress } from './progress';

export const CHAPTER_COLORS = [0x47a85a, 0xd9823a, 0x3f86cf];

interface Callbacks { play: (i: number) => void; select: (i: number) => void; endRun: () => void; canEnd: () => boolean }

export class MapUI {
  private root: Phaser.GameObjects.Container;
  private nodes: { c: Phaser.GameObjects.Container; x: number; y: number }[] = [];
  private focus: Phaser.GameObjects.Arc;
  private endBtn: Button;
  private armed = 0;
  private land: boolean;
  private clock = 0;
  private toastObj?: Phaser.GameObjects.Container;

  constructor(private scene: Phaser.Scene & { sfx: (k: string, c?: object) => void }, private progress: Progress, private pick: number, private cb: Callbacks) {
    const { width: W, height: H } = scene.scale;
    this.land = W > H;
    this.root = scene.add.container(0, 0).setDepth(8000);
    const title = txt(scene, W / 2, this.land ? 116 : 150, t('mapTitle'), { title: true, size: this.land ? 40 : 44, color: '#ffffff', strokeThickness: 0 });
    title.setShadow(0, 3, 'rgba(20,40,80,0.35)', 8, true, true);
    this.root.add(title);
    for (let ch = 0; ch < 3; ch++) this.card(ch);
    this.focus = scene.add.circle(0, 0, 56).setStrokeStyle(6, 0xfff3a0, 1).setFillStyle(0xffffff, 0);
    this.root.add(this.focus);
    const by = this.land ? H - 58 : H - 92;
    this.endBtn = new Button(scene, W / 2, by, t('endRun'), () => this.endPress(), { width: 320, height: 80, color: 0x7c5cc4, size: 28 });
    this.root.add(this.endBtn);
    if (!cb.canEnd()) this.endBtn.setAlpha(0.55);
    this.setPick(pick, false);
    this.root.setAlpha(0);
    scene.tweens.add({ targets: this.root, alpha: 1, duration: 300 });
  }

  private card(ch: number): void {
    const s = this.scene;
    const { width: W } = s.scale;
    const cw = this.land ? 360 : 660, chh = this.land ? 444 : 296;
    const cx = this.land ? W / 2 + (ch - 1) * 388 : W / 2;
    const cy = this.land ? 380 : 352 + ch * 316;
    const g = s.add.graphics();
    g.fillStyle(0x0b1a33, 0.2).fillRoundedRect(cx - cw / 2, cy - chh / 2 + 8, cw, chh, 34);
    g.fillStyle(0xffffff, 0.8).fillRoundedRect(cx - cw / 2, cy - chh / 2, cw, chh, 34);
    g.lineStyle(4, CHAPTER_COLORS[ch], 0.9).strokeRoundedRect(cx - cw / 2 + 6, cy - chh / 2 + 6, cw - 12, chh - 12, 28);
    this.root.add(g);
    const stars = this.progress.stars.slice(ch * 5, ch * 5 + 5).reduce((a, b) => a + b, 0);
    const nameX = this.land ? cx : cx - cw / 2 + 40, nameY = cy - chh / 2 + 44;
    const name = txt(s, nameX, nameY, t(`chapter${ch + 1}`), { title: true, size: 34, color: '#' + CHAPTER_COLORS[ch].toString(16).padStart(6, '0'), strokeThickness: 0, shadow: false });
    if (!this.land) name.setOrigin(0, 0.5);
    const starTxt = txt(s, 0, 0, `★ ${stars}/15`, { size: 22, color: '#5b6a8a', strokeThickness: 0, shadow: false });
    if (this.land) starTxt.setPosition(cx, nameY + 34);
    else starTxt.setOrigin(0, 0.5).setPosition(nameX + name.width + 18, nameY + 2);
    this.root.add([name, starTxt]);
    // a little cube islet in the chapter's blocks
    const p = PALETTES[ch];
    const em = s.add.container(cx + cw / 2 - (this.land ? 46 : 90), cy - chh / 2 + (this.land ? 8 : 56));
    for (const [x, y, z] of [[0, 0, -1], [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 1]]) {
      em.add(s.add.image((x - y) * 55.5, (x + y) * 32 - z * 64, 'iso', z < 0 ? p.fill : p.top).setOrigin(0.5, 0.25));
    }
    em.setScale(this.land ? 0.34 : 0.36);
    s.tweens.add({ targets: em, y: em.y - 6, duration: 1800 + ch * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.root.add(em);
    // the five islands
    const spots = this.land ? [[-108, -26], [0, -50], [108, -26], [-56, 96], [56, 96]] : [[-240, 28], [-120, 46], [0, 28], [120, 46], [240, 28]];
    const path = s.add.graphics();
    path.lineStyle(6, CHAPTER_COLORS[ch], 0.35);
    for (let k = 0; k < 4; k++) {
      const [ax, ay] = spots[k], [bx, by] = spots[k + 1];
      for (let f = 0.15; f < 0.86; f += 0.14) path.fillStyle(CHAPTER_COLORS[ch], 0.45).fillCircle(cx + ax + (bx - ax) * f, cy + ay + (by - ay) * f, 4);
    }
    this.root.add(path);
    spots.forEach(([dx, dy], k) => {
      const i = ch * 5 + k;
      const x = cx + dx, y = cy + dy;
      const open = unlocked(this.progress, i);
      const c = s.add.container(x, y);
      const disc = s.add.circle(0, 0, 44, open ? CHAPTER_COLORS[ch] : 0x9aa3b5).setStrokeStyle(5, 0xffffff, 1);
      c.add(s.add.circle(0, 5, 44, 0x0b1a33, 0.22));
      c.add(disc);
      if (open) c.add(txt(s, 0, 1, String(i + 1), { title: true, size: 36, color: '#ffffff', strokeThickness: 0 }));
      else c.add(s.add.image(0, 0, 'pi-padlock').setScale(0.75));
      const st = this.progress.stars[i];
      for (let j = 0; j < 3; j++) {
        c.add(s.add.image((j - 1) * 26, 58, 'pi-star').setScale(0.2).setTint(j < st ? 0xffffff : 0x8892a8).setAlpha(j < st ? 1 : 0.45));
      }
      c.setSize(100, 100).setInteractive({ useHandCursor: open });
      c.on('pointerup', () => this.choose(i));
      c.on('pointerover', () => { if (open) s.tweens.add({ targets: c, scale: 1.08, duration: 120 }); });
      c.on('pointerout', () => s.tweens.add({ targets: c, scale: 1, duration: 120 }));
      this.root.add(c);
      this.nodes.push({ c, x, y });
    });
  }

  private choose(i: number): void {
    if (!unlocked(this.progress, i)) {
      this.scene.sfx('nope', { volume: 0.5 });
      const n = this.nodes[i].c;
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
    const n = this.nodes[this.pick];
    this.focus.setPosition(n.x, n.y);
    if (sound) this.scene.sfx('ui-select', { volume: 0.5 });
    this.cb.select(this.pick);
  }

  private endPress(): void {
    if (!this.cb.canEnd()) { this.scene.sfx('nope', { volume: 0.5 }); this.toast(t('endRunNeed')); return; }
    const now = this.scene.time.now;
    if (now - this.armed < 2500) { this.cb.endRun(); return; }
    this.armed = now;
    this.endBtn.setText(t('endRunConfirm'));
    this.scene.time.delayedCall(2500, () => { if (this.endBtn.active && this.scene.time.now - this.armed >= 2400) this.endBtn.setText(t('endRun')); });
  }

  private toast(text: string): void {
    this.toastObj?.destroy();
    const { width: W, height: H } = this.scene.scale;
    // a dark pill, like the island toasts, so it reads over the chapter cards' edge
    const label = txt(this.scene, 0, 0, text, { size: 24, color: '#ffffff', strokeThickness: 0 });
    const w = label.width + 44, h = 48;
    const bg = this.scene.add.graphics();
    bg.fillStyle(0x16233f, 0.78).fillRoundedRect(-w / 2, -h / 2, w, h, 24);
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

  update(dt: number): void {
    this.clock += dt;
    this.focus.setScale(1 + Math.sin(this.clock * 4) * 0.05);
  }

  destroy(): void {
    this.toastObj?.destroy();
    this.root.destroy();
  }
}
