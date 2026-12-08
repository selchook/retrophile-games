import Phaser from 'phaser';
import { hudChip, HudChip, txt, t, getBest, currentGame, HUD_MARGIN, HUD_ROW_Y, HUD_ROW2_Y, hudRightEdge } from '@core';
import { type FieldFrame, sidePanels } from './frame';
import { BIOMES, MEDALS } from './world';
import { parchment } from './theme';

// Landscape only: the side panels beside the framed field (frame.ts). Left: the score and gaps
// chips and the medal board (bronze 10, silver 25, gold 50 gaps, lit as they are won). Right: the
// best score and the route card (the four biomes, a new one every 12 gaps, with the progress to
// the next). They only show what the run already tracks; nothing here changes the play.

const HEAD = '#b8322e', BODY = '#3a2412';
const D = 20;

interface MedalRow { kind: string; img: Phaser.GameObjects.Image; text: Phaser.GameObjects.Text; bonus: Phaser.GameObjects.Text; tick: Phaser.GameObjects.Graphics; won: boolean }
interface RouteRow { y: number; rock: Phaser.GameObjects.Image; name: Phaser.GameObjects.Text }

export interface SidePanels {
  scene: Phaser.Scene;
  strips: Phaser.GameObjects.TileSprite[];
  gapsChip: HudChip;
  medals: MedalRow[];
  route: RouteRow[];
  marker: Phaser.GameObjects.Graphics;
  bar: Phaser.GameObjects.Graphics;
  barX: number;
  barW: number;
  biome: number;
}

/** The pack's parchment panel as a texture of `w` x `h`. */
function card(scene: Phaser.Scene, w: number, h: number): string {
  const key = `tp-card-${w}x${h}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, w + 8, h + 12)!;
    parchment(tex.getContext(), w, h);
    tex.refresh();
  }
  return key;
}

const ui = <T extends Phaser.GameObjects.GameObject>(o: T): T => (o as T & { setScrollFactor(n: number): T }).setScrollFactor(0).setData('ui', true);

export function buildPanels(scene: Phaser.Scene, f: FieldFrame): SidePanels {
  const { width: W } = scene.scale;
  const strips = sidePanels(scene, f, D, 0x9fbfd2);
  const lx = Math.round((f.x - 10) / 2), rx = Math.round((f.x + f.w + 10 + W) / 2);

  // left: the gaps under the score
  const gapsChip = hudChip(scene, HUD_MARGIN, HUD_ROW2_Y, { align: 'left', label: t('gaps'), text: '0' });

  // the medal board
  const cw = 330, mh = 360, my = 160;
  ui(scene.add.image(lx, my, card(scene, cw, mh)).setOrigin(0.5, 0).setDepth(D + 2));
  ui(txt(scene, lx, my + 44, t('medals'), { title: true, size: 22, color: HEAD, strokeThickness: 0, shadow: false }).setDepth(D + 3));
  const medals: MedalRow[] = MEDALS.map(([n, kind, bonus], i) => {
    const y = my + 118 + i * 90;
    const img = ui(scene.add.image(lx - 105, y, 'medal-' + kind).setScale(0.56).setDepth(D + 3));
    const text = ui(txt(scene, lx - 60, y - 14, `${n} ${t('gaps')}`, { title: true, size: 18, color: BODY, strokeThickness: 0, shadow: false }).setOrigin(0, 0.5).setDepth(D + 3));
    const bonusT = ui(txt(scene, lx - 60, y + 18, `+${bonus}`, { title: true, size: 15, color: HEAD, strokeThickness: 0, shadow: false }).setOrigin(0, 0.5).setDepth(D + 3));
    const tick = ui(scene.add.graphics({ x: lx + 120, y }).setDepth(D + 4));
    tick.lineStyle(8, 0x2a1a12, 1).beginPath().moveTo(-12, 0).lineTo(-3, 10).lineTo(14, -12).strokePath();
    tick.lineStyle(4, 0x5f9a2a, 1).beginPath().moveTo(-12, 0).lineTo(-3, 10).lineTo(14, -12).strokePath();
    tick.setVisible(false);
    return { kind, img, text, bonus: bonusT, tick, won: false };
  });

  // right: the best score, left of the pause button
  hudChip(scene, hudRightEdge(scene), HUD_ROW_Y, { align: 'right', label: t('best'), text: String(getBest(currentGame().meta.id)) });

  // the route card: the four biomes in turn
  const rh = 400, ry = 140;
  ui(scene.add.image(rx, ry, card(scene, cw, rh)).setOrigin(0.5, 0).setDepth(D + 2));
  ui(txt(scene, rx, ry + 44, t('route'), { title: true, size: 22, color: HEAD, strokeThickness: 0, shadow: false }).setDepth(D + 3));
  const marker = ui(scene.add.graphics().setDepth(D + 3));
  const route: RouteRow[] = BIOMES.map((b, i) => {
    const y = ry + 112 + i * 64;
    const rock = ui(scene.add.image(rx - 112, y, b.rock).setDisplaySize(26, 52).setDepth(D + 4));
    const name = ui(txt(scene, rx - 80, y, t('biome' + i), { title: true, size: 18, color: BODY, strokeThickness: 0, shadow: false }).setOrigin(0, 0.5).setDepth(D + 4));
    return { y, rock, name };
  });
  const barX = rx - 120, barW = 240;
  const bar = ui(scene.add.graphics().setDepth(D + 4));
  ui(txt(scene, rx, ry + rh - 52, t('every12'), { size: 20, color: BODY, strokeThickness: 0, shadow: false }).setDepth(D + 3));

  const p: SidePanels = { scene, strips, gapsChip, medals, route, marker, bar, barX, barW, biome: -1 };
  paintMedals(p, 0);
  return p;
}

/** Lights the medals won so far and pulses the next one. */
function paintMedals(p: SidePanels, gaps: number): void {
  let next = true;
  for (const [i, [n]] of MEDALS.entries()) {
    const m = p.medals[i];
    const won = gaps >= n;
    m.won = won;
    m.img.clearTint().setAlpha(won ? 1 : 0.55);
    if (!won) m.img.setTint(0x8a8a8a);
    m.text.setAlpha(won ? 1 : next ? 0.9 : 0.5);
    m.bonus.setAlpha(won ? 1 : next ? 0.9 : 0.5);
    m.tick.setVisible(won);
    const pulse = !won && next;
    if (pulse && !p.scene.tweens.isTweening(m.img)) {
      p.scene.tweens.add({ targets: m.img, scale: 0.64, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (!pulse && p.scene.tweens.isTweening(m.img)) {
      p.scene.tweens.killTweensOf(m.img);
      m.img.setScale(0.56);
    }
    if (!won) next = false;
  }
}

/** The gaps chip, the medal board and the route's progress. */
export function panelGaps(p: SidePanels, gaps: number): void {
  p.gapsChip.setText(String(gaps));
  paintMedals(p, gaps);
  const biome = Math.floor(gaps / 12) % BIOMES.length;
  const r = p.route[biome];
  if (biome !== p.biome) {
    p.biome = biome;
    p.marker.clear();
    p.marker.fillStyle(0x2a1a12, 1).fillRect(p.barX - 8, r.y - 32, p.barW + 16, 64);
    p.marker.fillStyle(0xf5d657, 1).fillRect(p.barX - 5, r.y - 29, p.barW + 10, 58);
    p.route.forEach((row, i) => row.name.setAlpha(i === biome ? 1 : 0.6));
  }
  // the progress to the next biome along the bottom of the current row
  p.bar.clear();
  p.bar.fillStyle(0x97714a, 1).fillRect(p.barX + 40, r.y + 17, p.barW - 50, 7);
  p.bar.fillStyle(0xd24343, 1).fillRect(p.barX + 40, r.y + 17, (p.barW - 50) * ((gaps % 12) / 12), 7);
}

/** A medal just won: its row pops. */
export function panelMedal(p: SidePanels, kind: string): void {
  const m = p.medals.find((r) => r.kind === kind);
  if (!m) return;
  p.scene.tweens.killTweensOf(m.img);
  m.img.clearTint().setAlpha(1).setScale(1.1);
  p.scene.tweens.add({ targets: m.img, scale: 0.56, duration: 450, ease: 'Back.easeOut' });
}

/** The side skies drift with the flight (the field's sky parallax). */
export function scrollPanels(p: SidePanels, dx: number, _gaps: number): void {
  for (const s of p.strips) s.tilePositionX += dx * 0.15 / s.tileScaleX;
}
