import Phaser from 'phaser';
import { GROUND_Y } from './view';
import { FW, type Rect } from './frame';
import { INK, WICKER, WICKER_DK, WICKER_BORDER, coinEmblem, rgba, rounded, weave } from './theme';

// Landscape only: the meadow beside the framed field, painted once in the menu theme's look
// (theme.ts). The field's own meadow picture runs on to the screen's edges (mirrored copies, so
// it never shows a seam), the grass strip and the dirt carry on along the bottom, and a twisted
// wicker band (the basket's rim, the menu frame's band) marks each edge of the field, where the
// hero stops. The Play scene adds two wicker boards with the picnic cloth: the left one carries
// the level's progress and the basket emblem, the right one what each item is worth
// (`boardLayout`: where the Play scene puts the live pieces).

const RAIL = 16;

export interface Boards { left: Rect; right: Rect }

/** The two boards beside a field at `f` on a `w` × `h` screen (clear of the HUD chips' rows). */
export function boardLayout(w: number, h: number, f: Rect): Boards {
  const m = 24, top = 160, bottom = Math.round(f.y + (GROUND_Y - 20) * (f.h / 1280));
  return {
    left: { x: m, y: top, w: f.x - RAIL - m * 2, h: bottom - top },
    right: { x: f.x + f.w + RAIL + m, y: top, w: w - (f.x + f.w + RAIL) - m * 2, h: bottom - top },
  };
}

/** A wicker board with the picnic cloth inside it (the menu's how-to card). */
function board(c: CanvasRenderingContext2D, r: Rect): void {
  const shape = rounded(r.x, r.y, r.w, r.h, 26);
  c.save();
  c.shadowColor = 'rgba(30,14,2,0.55)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  c.fillStyle = rgba(WICKER_DK); c.fill(shape);
  c.restore();
  c.save(); c.clip(shape); c.translate(r.x, r.y);
  weave(c, r.w, r.h, 12, WICKER, WICKER_DK);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = rgba(0x2a1606); c.stroke(shape);
  const pad = 12;
  const cloth = rounded(r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2, 16);
  c.fillStyle = '#fff8e6'; c.fill(cloth);
  c.save(); c.clip(cloth);
  const band = 22;
  c.fillStyle = 'rgba(232,84,62,0.08)';
  for (let x = r.x + pad; x < r.x + r.w; x += band * 2) c.fillRect(x, r.y, band, r.h);
  for (let y = r.y + pad; y < r.y + r.h; y += band * 2) c.fillRect(r.x, y, r.w, band);
  c.lineWidth = 10; c.strokeStyle = 'rgba(90,50,10,0.18)'; c.stroke(cloth);
  c.restore();
}

/**
 * Paints the meadow round the field (`f`, at `zoom`) into a `w` × `h` canvas. `boards` adds the
 * Play scene's two boards (the menu keeps to the meadow: nothing beside its buttons that looks
 * clickable).
 */
export function paintMeadow(scene: Phaser.Scene, boards: boolean): (c: CanvasRenderingContext2D, w: number, h: number, f: Rect) => void {
  const bg = scene.textures.get('cc-bg').getSourceImage() as CanvasImageSource;
  const grass = scene.textures.get('cc-grass').getSourceImage() as CanvasImageSource;
  return (c, w, h, f) => {
    const z = f.h / 1280;
    // the field's picture (drawField: 1280 × 1280, centred on x = FW / 2 and y = GROUND_Y + 30 - 640)
    const S = 1280 * z, x0 = f.x + (FW / 2 - 640) * z, y0 = f.y + (GROUND_Y + 30 - 1280) * z;
    c.fillStyle = '#d2f3f7'; c.fillRect(0, 0, w, h);
    for (let k = -2; k <= 2; k++) {
      const x = x0 + k * S;
      if (x > w || x + S < 0) continue;
      c.save();
      if (k % 2) { c.translate(x + S, y0); c.scale(-1, 1); } else c.translate(x, y0);
      c.drawImage(bg, 0, 0, S, S);
      c.restore();
    }
    // the dirt and the grass strip along the bottom (drawField's, carried on)
    c.fillStyle = '#b07c4f';
    c.fillRect(0, f.y + (GROUND_Y + 50) * z, w, h);
    const gs = 96 * z;
    for (let gx = f.x + 48 * z - gs / 2 - Math.ceil(f.x / gs) * gs; gx < w; gx += gs) c.drawImage(grass, gx, f.y + (GROUND_Y + 48) * z - gs / 2, gs, gs);
    // the wicker band down each edge of the field
    for (const x of [f.x - RAIL, f.x + f.w]) {
      c.save();
      c.translate(x + RAIL, 0);
      c.rotate(Math.PI / 2);
      WICKER_BORDER.edge!(c, h, RAIL);
      c.restore();
    }
    if (!boards) return;
    const L = boardLayout(w, h, f);
    board(c, L.left);
    board(c, L.right);
    // the left board: the basket emblem under the level's progress
    const size = Math.min(L.left.w - 80, L.left.h - 190, 220);
    c.save();
    c.translate(L.left.x + (L.left.w - size) / 2, L.left.y + L.left.h - size - 26);
    coinEmblem(c, size);
    c.restore();
    // the right board: a dotted leader on each legend row
    const R = legendLayout(L.right);
    c.fillStyle = rgba(0x8a5226, 0.35);
    for (const y of R.rows) for (let x = R.iconX + 34; x < R.textX - 14; x += 9) c.fillRect(x, y - 1, 4, 3);
    c.strokeStyle = INK;
  };
}

/** The legend rows on the right board: item icon at iconX, its worth from textX. */
export function legendLayout(r: Rect): { iconX: number; textX: number; titleY: number; rows: number[] } {
  const titleY = r.y + 46, t0 = r.y + 84, t1 = r.y + r.h - 22, n = 7, step = (t1 - t0) / n;
  return { iconX: r.x + 56, textX: r.x + 150, titleY, rows: Array.from({ length: n }, (_, i) => t0 + step * (i + 0.5)) };
}

/** The progress block on the left board. */
export function progressLayout(r: Rect): { titleY: number; barX: number; barY: number; barW: number; countY: number } {
  return { titleY: r.y + 46, barX: r.x + 40, barY: r.y + 86, barW: r.w - 80, countY: r.y + 126 };
}
