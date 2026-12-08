import Phaser from 'phaser';
import { GROUND, H } from './field';
import type { Rect } from './frame';
import { HULL, nightPane, saucerEmblem } from './theme';

// Landscape only: the farm at night beside the framed field, painted once in the menu theme's look
// (theme.ts). The field's night sky (its gradient and a scatter of stars), the far hills and the
// grass run on to the screen's edges, and a band of the saucer's riveted hull with its chasing
// lights runs down each edge of the field, where the saucer, the animals' walk and the planes
// stop. The Play scene adds two panes of night sky (the menu's how-to card): the left one lists
// what each animal is worth (`paneLayout`: where the Play scene puts the live pieces), the right
// one shows the saucer emblem.

const RAIL = 18;

export interface Panes { left: Rect; right: Rect }

/** The two panes beside a field at `f` on a `w` × `h` screen (under the HUD chips' rows). */
export function paneLayout(w: number, h: number, f: Rect): Panes {
  const m = 24;
  return {
    left: { x: m, y: 226, w: f.x - RAIL - m * 2, h: h - 226 - 30 },
    right: { x: f.x + f.w + RAIL + m, y: 160, w: w - (f.x + f.w + RAIL) - m * 2, h: 290 },
  };
}

/**
 * The left pane's pieces: the heading at titleY, the nine animals in a 3 × 3 grid (`cells`, each
 * the icon's centre; its points under it) and the golden-animal row at goldY.
 */
export function animalGrid(r: Rect): { titleX: number; titleY: number; cells: Array<[number, number]>; goldY: number } {
  const cw = (r.w - 40) / 3, top = r.y + 92, rh = (r.h - 92 - 66) / 3;
  const cells: Array<[number, number]> = [];
  for (let i = 0; i < 9; i++) cells.push([r.x + 20 + cw * (i % 3 + 0.5), top + rh * Math.floor(i / 3) + rh * 0.32]);
  return { titleX: r.x + 34, titleY: r.y + 50, cells, goldY: r.y + r.h - 40 };
}

/** Paints the farm round the field (`f`) into a `w` × `h` canvas; `panes` adds the Play scene's panes. */
export function paintFarm(scene: Phaser.Scene, panes: boolean): (c: CanvasRenderingContext2D, w: number, h: number, f: Rect) => void {
  const grass = scene.textures.get('grass').getSourceImage() as CanvasImageSource;
  return (c, w, h, f) => {
    const z = f.h / H;
    const Y = (y: number) => f.y + y * z;
    // the sky texture's gradients (field.ts makeTextures), carried on
    let g = c.createLinearGradient(0, 0, 0, Y(H));
    g.addColorStop(0, '#0b0920'); g.addColorStop(900 / H, '#2a1f5c'); g.addColorStop(1, '#51407e');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    g = c.createLinearGradient(0, Y(900), 0, Y(H));
    g.addColorStop(0, '#2a1f5c'); g.addColorStop(1, '#51407e');
    c.fillStyle = g; c.fillRect(0, Y(900), w, h - Y(900));
    let seed = 11;
    const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 150; i++) {
      c.fillStyle = `rgba(255,255,255,${[0.3, 0.5, 0.8][Math.floor(rnd() * 3)]})`;
      const s = 1 + Math.floor(rnd() * 2);
      c.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * Y(880)), s, s);
    }
    // far hills along the grass
    c.fillStyle = '#1d3a3a';
    for (const [x, rx, ry] of [[0.06, 0.16, 0.13], [0.24, 0.2, 0.1], [0.78, 0.2, 0.12], [0.95, 0.15, 0.1]]) {
      c.beginPath(); c.ellipse(x * w, Y(1130), rx * w, ry * h, 0, 0, Math.PI * 2); c.fill();
    }
    // the grass (drawFarm's tile sprite: 0.8 scale from field x 0 and y GROUND), carried on
    const ts = 128 * 0.8 * z;
    for (let gy = Y(GROUND); gy < h; gy += ts) {
      for (let gx = f.x - Math.ceil(f.x / ts) * ts; gx < w; gx += ts) c.drawImage(grass, gx, gy, ts, ts);
    }
    // the hull band down each edge of the field
    for (const x of [f.x - RAIL, f.x + f.w]) {
      c.save();
      c.translate(x + RAIL, 0);
      c.rotate(Math.PI / 2);
      HULL.edge!(c, h, RAIL);
      c.restore();
    }
    if (!panes) return;
    const P = paneLayout(w, h, f);
    for (const r of [P.left, P.right]) { c.save(); c.translate(r.x, r.y); nightPane(c, r.w, r.h); c.restore(); }
    const size = Math.min(P.right.w - 60, P.right.h - 30);
    c.save();
    c.translate(P.right.x + (P.right.w - size) / 2, P.right.y + (P.right.h - size) / 2);
    saucerEmblem(c, size);
    c.restore();
  };
}
