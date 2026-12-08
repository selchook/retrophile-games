import Phaser from 'phaser';
import { hudChip, HudChip, txt, t, getBest, currentGame, HUD_MARGIN, HUD_ROW2_Y } from '@core';
import { type FieldFrame, sidePanels } from './frame';
import { BIOMES, ZONE_LEN, speedAt } from './cave';
import { slab } from './theme';

// Landscape only: the side panels beside the framed cave (frame.ts). Left: the score and distance
// chips and the zone card (the five cave zones in turn, the current one marked, a bar filling
// towards the next zone and its +100). Right: the hearts (the core's HUD), the best score and the
// flight card (the scroll speed on its way to the top speed, the stars picked up, the bonus so
// far). They only show what the run already tracks; nothing here changes the play.

const HEAD = '#ffb03a', BODY = '#f3e6d6';
const D = 20;

interface ZoneRow { y: number; name: Phaser.GameObjects.Text }

export interface SidePanels {
  scene: Phaser.Scene;
  strips: Phaser.GameObjects.TileSprite[];
  distChip: HudChip;
  zones: ZoneRow[];
  marker: Phaser.GameObjects.Graphics;
  bar: Phaser.GameObjects.Graphics;
  barX: number;
  barW: number;
  zone: number;
  speedBar: Phaser.GameObjects.Graphics;
  speedText: Phaser.GameObjects.Text;
  speedX: number;
  speedY: number;
  starsText: Phaser.GameObjects.Text;
  bonusText: Phaser.GameObjects.Text;
  stars: number;
}

/** The theme's rock slab as a texture of `w` x `h`. */
function card(scene: Phaser.Scene, w: number, h: number): string {
  const key = `cc-card-${w}x${h}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, w + 8, h + 12)!;
    slab(tex.getContext(), w, h);
    tex.refresh();
  }
  return key;
}

const ui = <T extends Phaser.GameObjects.GameObject>(o: T): T => (o as T & { setScrollFactor(n: number): T }).setScrollFactor(0).setData('ui', true);
const plain = { strokeThickness: 0, shadow: false };

/** The side panels' backdrop: the cave's back rocks in the zone's wall colour over its bed. */
export function panelLook(zone: number) {
  const b = BIOMES[zone % BIOMES.length];
  // the wall colour lifted a little towards the zone's edge glow, so the rocks read beside the cave
  const c = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(b.wall), Phaser.Display.Color.ValueToColor(b.edge), 100, 28);
  const tint = Phaser.Display.Color.GetColor(c.r, c.g, c.b);
  return { key: 'backrocks', tint, alpha: 0.9, under: b.bg, tileH: 1280, ink: 0x120a06, trim: 0xf08a24, shade: 0x000000 };
}

export function buildPanels(scene: Phaser.Scene, f: FieldFrame): SidePanels {
  const { width: W } = scene.scale;
  const strips = sidePanels(scene, f, D, panelLook(0));
  const lx = Math.round((f.x - 10) / 2), rx = Math.round((f.x + f.w + 10 + W) / 2);
  const cw = 330;

  // left: the distance under the score, then the zone card
  const distChip = hudChip(scene, HUD_MARGIN, HUD_ROW2_Y, { align: 'left', label: t('dist'), text: '0 m' });
  const zh = 440, zy = 160;
  ui(scene.add.image(lx, zy, card(scene, cw, zh)).setOrigin(0.5, 0).setDepth(D + 2));
  ui(txt(scene, lx, zy + 44, t('zones'), { title: true, size: 22, color: HEAD, ...plain }).setDepth(D + 3));
  const marker = ui(scene.add.graphics().setDepth(D + 3));
  const sw = ui(scene.add.graphics().setDepth(D + 4));
  const zones: ZoneRow[] = BIOMES.map((b, i) => {
    const y = zy + 104 + i * 58;
    sw.fillStyle(0x120a06, 1).fillRect(lx - 128, y - 20, 44, 40);
    sw.fillStyle(b.wall, 1).fillRect(lx - 125, y - 17, 38, 34);
    sw.fillStyle(b.edge, 1).fillRect(lx - 125, y - 3, 38, 6);
    const name = ui(txt(scene, lx - 70, y - 4, t('zone' + i), { title: true, size: 18, color: BODY, ...plain }).setOrigin(0, 0.5).setDepth(D + 4));
    return { y, name };
  });
  const bar = ui(scene.add.graphics().setDepth(D + 4));
  ui(txt(scene, lx, zy + zh - 50, t('zoneBonus'), { size: 20, color: BODY, ...plain }).setDepth(D + 3));

  // right: the best under the hearts, then the flight card
  hudChip(scene, W - HUD_MARGIN, HUD_ROW2_Y, { align: 'right', label: t('best'), text: String(getBest(currentGame().meta.id)) });
  const fh = 330, fy = 190;
  ui(scene.add.image(rx, fy, card(scene, cw, fh)).setOrigin(0.5, 0).setDepth(D + 2));
  ui(txt(scene, rx, fy + 44, t('flight'), { title: true, size: 22, color: HEAD, ...plain }).setDepth(D + 3));
  const rowL = rx - 125;
  ui(txt(scene, rowL, fy + 102, t('speed'), { title: true, size: 16, color: BODY, ...plain }).setOrigin(0, 0.5).setDepth(D + 3));
  const speedText = ui(txt(scene, rx + 125, fy + 102, '', { title: true, size: 16, color: '#ffd23f', ...plain }).setOrigin(1, 0.5).setDepth(D + 3));
  const speedBar = ui(scene.add.graphics().setDepth(D + 3));
  ui(scene.add.image(rowL + 16, fy + 196, 'stargold').setScale(0.8).setDepth(D + 3));
  ui(txt(scene, rowL + 44, fy + 196, t('stars'), { title: true, size: 16, color: BODY, ...plain }).setOrigin(0, 0.5).setDepth(D + 3));
  const starsText = ui(txt(scene, rx + 125, fy + 196, '0', { title: true, size: 18, color: '#ffd23f', ...plain }).setOrigin(1, 0.5).setDepth(D + 3));
  ui(txt(scene, rowL, fy + 256, t('bonus'), { title: true, size: 16, color: BODY, ...plain }).setOrigin(0, 0.5).setDepth(D + 3));
  const bonusText = ui(txt(scene, rx + 125, fy + 256, '+0', { title: true, size: 18, color: '#7dff6a', ...plain }).setOrigin(1, 0.5).setDepth(D + 3));

  const p: SidePanels = {
    scene, strips, distChip, zones, marker, bar, barX: lx - 135, barW: 270, zone: -1,
    speedBar, speedText, speedX: rowL, speedY: fy + 136, starsText, bonusText, stars: 0,
  };
  panelUpdate(p, 0, 0);
  return p;
}

/** Distance, zone progress and speed, for the cave position `camX` (px; 10 px a metre). */
export function panelUpdate(p: SidePanels, camX: number, bonus: number): void {
  p.distChip.setText(`${Math.floor(camX / 10)} m`);
  const zone = Math.floor(camX / ZONE_LEN);
  const i = zone % BIOMES.length;
  const r = p.zones[i];
  if (zone !== p.zone) {
    p.zone = zone;
    p.marker.clear();
    p.marker.fillStyle(0x120a06, 1).fillRect(p.barX - 3, r.y - 27, p.barW + 6, 58);
    p.marker.fillStyle(0xf08a24, 1).fillRect(p.barX, r.y - 24, p.barW, 52);
    p.marker.fillStyle(0x2a1a10, 1).fillRect(p.barX + 3, r.y - 21, p.barW - 6, 46);
    p.zones.forEach((z, k) => z.name.setAlpha(k === i ? 1 : 0.55));
    const look = panelLook(zone);
    for (const s of p.strips) s.setTint(look.tint);
  }
  p.bar.clear();
  p.bar.fillStyle(0x5b3d29, 1).fillRect(p.barX + 65, r.y + 14, p.barW - 80, 6);
  p.bar.fillStyle(0xf08a24, 1).fillRect(p.barX + 65, r.y + 14, (p.barW - 80) * ((camX % ZONE_LEN) / ZONE_LEN), 6);
  const sp = speedAt(camX);
  p.speedText.setText(`${Math.round(sp / 10)} m/s`);
  p.speedBar.clear();
  p.speedBar.fillStyle(0x120a06, 1).fillRect(p.speedX, p.speedY - 10, 250, 20);
  p.speedBar.fillStyle(0x5b3d29, 1).fillRect(p.speedX + 3, p.speedY - 7, 244, 14);
  p.speedBar.fillStyle(0xff7a3d, 1).fillRect(p.speedX + 3, p.speedY - 7, 244 * ((sp - 300) / 340), 14);
  p.bonusText.setText(`+${bonus}`);
}

/** A star picked up. */
export function panelStar(p: SidePanels): void {
  p.stars++;
  p.starsText.setText(String(p.stars));
  p.scene.tweens.add({ targets: p.starsText, scale: { from: 1.5, to: 1 }, duration: 260, ease: 'Back.easeOut' });
}

/** The side backdrop scrolls with the cave's back rocks. */
export function scrollPanels(p: SidePanels, camX: number): void {
  for (const s of p.strips) s.tilePositionX = camX * 0.3 / s.tileScaleX + s.x / s.tileScaleX;
}
