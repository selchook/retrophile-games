import Phaser from 'phaser';
import { hudChip, HudChip, txt, t, themeText, getBest, currentGame, HUD_MARGIN, HUD_ROW_Y, HUD_ROW2_Y, hudRightEdge } from '@core';
import { type FieldFrame, frameEdge, sideRects } from './frame';
import { skyColor, starAlpha } from './course';
import { cloud, cloudCard } from './theme';

// Landscape only: the side panels beside the framed sky (frame.ts). Their backdrop is the same sky,
// a little deeper, darkening with the altitude, its stars and slow clouds (in the Play scene and the
// menu's attract climb). In play the left panel holds the score and altitude chips and the milestone
// card (the next 500 m mark and the climb towards it); the right one the best score and the bonus
// card (carrot +20, golden carrot +100, a stomped monster +50, the jetpack's time left while it
// burns). They only show what the run already tracks; nothing here changes the play.

const INK = '#1f3a5f', ORANGE = '#e8641a';
const D = 20;

const ui = <T extends Phaser.GameObjects.GameObject>(o: T): T => (o as T & { setScrollFactor(n: number): T }).setScrollFactor(0).setData('ui', true);

/** A puffy cloud texture (the theme's cloud lobes). */
function cloudTex(scene: Phaser.Scene): string {
  const key = 'sj-side-cloud';
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, 240, 110)!;
    cloud(tex.getContext(), 10, 100, 220, 'rgba(255,255,255,0.9)');
    tex.refresh();
  }
  return key;
}

/** The theme's cloud card as a texture of `w` x `h`. */
function card(scene: Phaser.Scene, w: number, h: number): string {
  const key = `sj-card-${w}x${h}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, w + 40, h + 60)!;
    const c = tex.getContext();
    c.translate(20, 20);
    cloudCard(c, w, h);
    tex.refresh();
  }
  return key;
}

export interface SkySides {
  rects: Phaser.GameObjects.Rectangle[];
  stars: Phaser.GameObjects.TileSprite[];
  clouds: Array<{ img: Phaser.GameObjects.Image; y: number; k: number }>;
}

/** The side panels' sky (screen camera), at `depth`. */
export function skySides(scene: Phaser.Scene, f: FieldFrame, depth: number): SkySides {
  const H = scene.scale.height;
  const s: SkySides = { rects: [], stars: [], clouds: [] };
  for (const [x, w] of sideRects(scene, f)) {
    s.rects.push(ui(scene.add.rectangle(x, 0, w, H, skyColor(0)).setOrigin(0).setDepth(depth)));
    s.stars.push(ui(scene.add.tileSprite(x, 0, w, H, 'sj-stars').setOrigin(0).setAlpha(0).setDepth(depth + 1)));
    for (let i = 0; i < 3; i++) {
      const y = 120 + i * 250 + (x ? 120 : 0);
      const img = ui(scene.add.image(x + w * (0.2 + 0.3 * i + (x ? 0.1 : 0)), y, cloudTex(scene)).setAlpha(0.55).setScale(0.8 - i * 0.12).setDepth(depth + 2));
      s.clouds.push({ img, y, k: 0.05 + i * 0.03 });
    }
  }
  frameEdge(scene, f, depth + 3, 0x14305a, 0xffffff, 0x0d1a33);
  return s;
}

/** The side sky at altitude `alt` (m) with the view's top at `scrollY` (world px, falling upward). */
export function paintSides(s: SkySides, alt: number, scrollY: number): void {
  const c = Phaser.Display.Color.ValueToColor(skyColor(alt)).darken(14).color;
  for (const r of s.rects) r.fillColor = c;
  for (const st of s.stars) { st.setAlpha(starAlpha(alt)); st.tilePositionY = scrollY * 0.05; }
  const H = 720;
  for (const cl of s.clouds) {
    let y = (cl.y - scrollY * cl.k) % (H + 200);
    if (y < -100) y += H + 200;
    cl.img.y = y;
    cl.img.setAlpha(0.55 * (1 - Math.min(1, alt / 2600)));
  }
}

export interface SidePanels {
  scene: Phaser.Scene;
  sides: SkySides;
  altChip: HudChip;
  nextText: Phaser.GameObjects.Text;
  bar: Phaser.GameObjects.Graphics;
  barX: number;
  barY: number;
  barH: number;
  jetBar: Phaser.GameObjects.Graphics;
  jetY: number;
  jetX: number;
  next: number;
}

export function buildPanels(scene: Phaser.Scene, f: FieldFrame): SidePanels {
  const { width: W } = scene.scale;
  const sides = skySides(scene, f, D);
  const lx = Math.round((f.x - 10) / 2), rx = Math.round((f.x + f.w + 10 + W) / 2);
  const cw = 320;

  // left: the altitude under the score, then the milestone card
  const altChip = hudChip(scene, HUD_MARGIN, HUD_ROW2_Y, { align: 'left', label: t('alt'), text: '0 m' });
  const mh = 380, my = 180;
  ui(scene.add.image(lx, my - 20, card(scene, cw, mh)).setOrigin(0.5, 0).setDepth(D + 5));
  ui(themeText(scene, lx, my + 48, t('nextMark'), { size: 30, color: ORANGE, strokeWidth: 0 }).setDepth(D + 6));
  const nextText = ui(themeText(scene, lx + 30, my + 150, '500 m', { size: 52, color: INK, strokeWidth: 0 }).setDepth(D + 6));
  ui(txt(scene, lx + 30, my + 215, t('markBonus'), { size: 24, color: ORANGE, strokeThickness: 0, shadow: false }).setDepth(D + 6));
  const bar = ui(scene.add.graphics().setDepth(D + 6));
  ui(txt(scene, lx, my + mh - 70, t('everyMark'), { size: 20, color: INK, strokeThickness: 0, shadow: false, wrap: cw - 60 }).setDepth(D + 6));

  // right: the best left of the pause button, then the bonus card
  hudChip(scene, hudRightEdge(scene), HUD_ROW_Y, { align: 'right', label: t('best'), text: String(getBest(currentGame().meta.id)) });
  const bh = 400, by = 150;
  ui(scene.add.image(rx, by - 20, card(scene, cw, bh)).setOrigin(0.5, 0).setDepth(D + 5));
  ui(themeText(scene, rx, by + 48, t('bonusTitle'), { size: 30, color: ORANGE, strokeWidth: 0 }).setDepth(D + 6));
  const rows: Array<[string, number, string]> = [['carrot', 0.55, '+20'], ['carrot-gold', 0.55, '+100'], ['flyman', 0.42, '+50'], ['pu-jet', 0.6, '']];
  let jetY = 0;
  rows.forEach(([key, sc, val], i) => {
    const y = by + 118 + i * 72;
    ui(scene.add.image(rx - 90, y, key).setScale(sc).setDepth(D + 6));
    if (val) ui(themeText(scene, rx + 20, y, val, { size: 34, color: INK, strokeWidth: 0 }).setOrigin(0, 0.5).setDepth(D + 6));
    else jetY = y;
  });
  const jetBar = ui(scene.add.graphics().setDepth(D + 6));

  const p: SidePanels = { scene, sides, altChip, nextText, bar, barX: lx - 110, barY: my + 115, barH: 120, jetBar, jetY, jetX: rx - 40, next: -1 };
  panelUpdate(p, 0, 0, 0);
  return p;
}

/** Altitude (m), jetpack time left (s) and the view's top (world px). */
export function panelUpdate(p: SidePanels, alt: number, jet: number, scrollY: number): void {
  paintSides(p.sides, alt, scrollY);
  p.altChip.setText(`${alt} m`);
  const next = (Math.floor(alt / 500) + 1) * 500;
  if (next !== p.next) {
    p.next = next;
    p.nextText.setText(`${next} m`);
    if (next > 500) p.scene.tweens.add({ targets: p.nextText, scale: { from: 1.35, to: 1 }, duration: 320, ease: 'Back.easeOut' });
  }
  // the climb towards the next mark, as a thermometer beside it
  const k = (alt % 500) / 500;
  p.bar.clear();
  p.bar.fillStyle(0x14305a, 1).fillRoundedRect(p.barX - 13, p.barY - 6, 26, p.barH + 12, 13);
  p.bar.fillStyle(0xbfe6fa, 1).fillRoundedRect(p.barX - 8, p.barY - 1, 16, p.barH + 2, 8);
  const h = Math.max(4, p.barH * k);
  p.bar.fillStyle(0x2ecc71, 1).fillRoundedRect(p.barX - 8, p.barY + p.barH + 1 - h, 16, h, 8);
  // the jetpack's burn left
  p.jetBar.clear();
  p.jetBar.fillStyle(0x14305a, 0.25).fillRoundedRect(p.jetX, p.jetY - 9, 130, 18, 9);
  if (jet > 0) p.jetBar.fillStyle(0xe8641a, 1).fillRoundedRect(p.jetX, p.jetY - 9, Math.max(18, 130 * Math.min(1, jet / 2.6)), 18, 9);
}
