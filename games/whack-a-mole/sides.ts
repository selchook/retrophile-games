import Phaser from 'phaser';
import { GRASS } from './view';
import { FW, type Rect } from './frame';
import { FENCE_BORDER, gardenSign, moleEmblem } from './theme';

// Landscape only: the garden beside the framed field, painted once in the menu theme's look
// (theme.ts). The field's sky, hedge, tree line and lighter grass stripes run on to the screen's
// edges, with a few flowers on the side lawns, and a white picket fence (the menu frame's fence)
// stands along each edge of the field. The Play scene adds two wooden garden signs: the left one
// carries the round and its target bar over the mole emblem, the right one what each critter is
// worth (`signLayout`: where the Play scene puts the live pieces).

const RAIL = 18;

export interface Signs { left: Rect; right: Rect }

/** The two signs beside a field at `f` on a `w` × `h` screen (under the HUD chips' rows). */
export function signLayout(w: number, h: number, f: Rect): Signs {
  const m = 24, top = 132;
  return {
    left: { x: m, y: top, w: f.x - RAIL - m * 2, h: 440 },
    right: { x: f.x + f.w + RAIL + m, y: top, w: w - (f.x + f.w + RAIL) - m * 2, h: 300 },
  };
}

/** The round block on the left sign. */
export function roundLayout(r: Rect): { titleY: number; barX: number; barY: number; barW: number; countY: number; emblem: number; emblemY: number } {
  const emblem = Math.min(r.w - 120, r.h - 230, 210);
  return { titleY: r.y + 50, barX: r.x + 44, barY: r.y + 104, barW: r.w - 88, countY: r.y + 148, emblem, emblemY: r.y + r.h - emblem - 24 };
}

/** The legend rows on the right sign: icon at iconX, its worth from textX. */
export function legendLayout(r: Rect): { iconX: number; textX: number; rows: number[] } {
  const t0 = r.y + 22, t1 = r.y + r.h - 22, n = 4, step = (t1 - t0) / n;
  return { iconX: r.x + 62, textX: r.x + 112, rows: Array.from({ length: n }, (_, i) => t0 + step * (i + 0.5)) };
}

/** Paints the garden round the field (`f`) into a `w` × `h` canvas; `signs` adds the Play scene's signs. */
export function paintGarden(scene: Phaser.Scene, signs: boolean): (c: CanvasRenderingContext2D, w: number, h: number, f: Rect) => void {
  const img = (k: string) => scene.textures.get(k).getSourceImage() as HTMLImageElement;
  return (c, w, h, f) => {
    const z = f.h / 1280;
    const Y = (y: number) => f.y + y * z;
    const hex = (n: number, a = 1) => `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
    // buildScenery's lawn, sky and hedge, carried on
    c.fillStyle = hex(GRASS); c.fillRect(0, 0, w, h);
    c.fillStyle = hex(0x9ed8f5); c.fillRect(0, 0, w, Y(280));
    c.fillStyle = hex(0x5aa83f); c.fillRect(0, Y(270), w, 60 * z);
    // the tree line along the hedge (field x beyond both edges)
    const trees: Array<[string, number]> = [['wm-f010', 1], ['wm-f038', 0.85], ['wm-f041', 1], ['wm-f007', 0.9], ['wm-f010', 0.95], ['wm-f041', 0.85]];
    const left = -f.x / z, right = (w - f.x) / z;
    let i = 0;
    for (let fx = -60; fx > left - 120; fx -= 125) tree(trees[i++ % trees.length], fx);
    i = 3;
    for (let fx = FW + 60; fx < right + 120; fx += 125) tree(trees[i++ % trees.length], fx);
    function tree([k, s]: [string, number], fx: number): void {
      const t = img(k), tw = t.width * s * z, th = t.height * s * z;
      c.drawImage(t, f.x + fx * z - tw / 2, Y(300) - th, tw, th);
    }
    // stripes of lighter grass
    c.fillStyle = hex(0x76c958, 0.5);
    for (let y = 330; y < 1280; y += 120) c.fillRect(0, Y(y), w, 60 * z);
    // a few flowers and bushes on the side lawns
    const deco: Array<[string, number, number]> = [
      ['wm-f001', -120, 560], ['wm-f062', -330, 860], ['wm-f053', -560, 1180], ['wm-f050', -240, 1240], ['wm-f003', -700, 700],
      ['wm-f062', 840, 600], ['wm-f001', 1060, 900], ['wm-f051', 900, 1200], ['wm-f049', 1250, 1150], ['wm-f003', 1400, 760],
    ];
    for (const [k, fx, fy] of deco) {
      const t = img(k), tw = t.width * 1.1 * z, th = t.height * 1.1 * z;
      c.drawImage(t, f.x + fx * z - tw / 2, Y(fy) - th, tw, th);
    }
    // the picket fence down each edge of the field
    for (const x of [f.x - RAIL, f.x + f.w]) {
      c.save();
      c.translate(x + RAIL, 0);
      c.rotate(Math.PI / 2);
      if (x > f.x) { c.translate(0, RAIL); c.scale(1, -1); }
      FENCE_BORDER.edge!(c, h, RAIL);
      c.restore();
    }
    if (!signs) return;
    const S = signLayout(w, h, f);
    for (const r of [S.left, S.right]) {
      c.save(); c.translate(r.x, r.y); gardenSign(c, r.w, r.h); c.restore();
    }
    const R = roundLayout(S.left);
    c.save();
    c.translate(S.left.x + (S.left.w - R.emblem) / 2, R.emblemY);
    moleEmblem(c, R.emblem);
    c.restore();
  };
}
