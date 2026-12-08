import type Phaser from 'phaser';
import type { Rect } from './frame';
import { HAZARD, INK, WHITE, YELLOW, bolt, rgba, stepRect } from './theme';

// Landscape only: the roadside beside the framed field, painted once in the menu theme's pixel
// look (theme.ts). The road's own grass runs on out to the screen edges (a shade darker, so the
// road stays the brightest thing) with the road's trees on it, and the menu frame's hazard stripes
// run down each edge of the field. The Play scene adds a green motorway sign on the left (the
// distance to the next level, as a number and a bar) and a speedometer on the right, both under
// the HUD chips and above the car pad's thumbs on a tablet (`signLayout`: where the live pieces go).

const RAIL = 16;
/** Speedometer: from 0 to this many km/h over the dial's sweep (top speed with boost is ~304). */
export const DIAL_MAX = 300;
/** The dial's sweep, in degrees, centred on straight up. */
export const DIAL_SWEEP = 240;

export interface Signs {
  /** The green motorway sign (left). */
  sign: Rect;
  /** The speedometer's centre and radius (right). */
  dial: { x: number; y: number; r: number };
}

/** The sign and the dial beside a field at `f` on a `w` × `h` screen (under the HUD's rows). */
export function signLayout(w: number, h: number, f: Rect): Signs {
  const m = 24;
  const lw = f.x - RAIL - m * 2;
  const rx = f.x + f.w + RAIL, rw = w - rx;
  return {
    sign: { x: m, y: 300, w: Math.min(360, lw), h: 168 },
    dial: { x: Math.round(rx + rw / 2), y: Math.round(h * 0.49), r: Math.min(112, Math.round(rw / 2) - 30) },
  };
}

/** The sign's live pieces: heading, distance, the bar. */
export function signParts(r: Rect): { titleY: number; distY: number; bar: Rect } {
  return { titleY: r.y + 38, distY: r.y + 84, bar: { x: r.x + 30, y: r.y + 120, w: r.w - 60, h: 20 } };
}

/** The angle (radians, 0 = right) of `kmh` on the dial. */
export function dialAngle(kmh: number): number {
  const k = Math.max(0, Math.min(1.02, kmh / DIAL_MAX));
  return ((-90 - DIAL_SWEEP / 2 + DIAL_SWEEP * k) * Math.PI) / 180;
}

/** Paints the roadside round the field (`f`) into a `w` × `h` canvas; `signs` adds the Play scene's sign and dial. */
export function paintRoadside(scene: Phaser.Scene, zoom: number, signs: boolean): (c: CanvasRenderingContext2D, w: number, h: number, f: Rect) => void {
  return (c, w, h, f) => {
    // the road's grass, at the field's scale
    const grass = scene.textures.get('grass').getSourceImage() as CanvasImageSource;
    const ts = Math.round(128 * zoom);
    for (let y = 0; y < h; y += ts) for (let x = f.x - ts * Math.ceil(f.x / ts); x < w; x += ts) c.drawImage(grass, x, y, ts, ts);
    c.fillStyle = 'rgba(10,30,12,0.28)'; c.fillRect(0, 0, w, h);
    // the road's trees, clear of the field, the HUD's rows and (in play) the sign and the dial
    const S = signLayout(w, h, f);
    const tree = scene.textures.get('tree').getSourceImage() as CanvasImageSource;
    let seed = 11;
    const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 30; i++) {
      const x = rnd() * w, y = rnd() * h, s = (0.45 + rnd() * 0.35) * zoom * 141;
      if (x > f.x - RAIL - s / 2 - 6 && x < f.x + f.w + RAIL + s / 2 + 6) continue;
      if (y < 170 + s / 2 || x < s / 2 || x > w - s / 2 || y > h - s / 3) continue;
      if (signs) {
        const sg = S.sign, d = S.dial;
        if (x > sg.x - s / 2 - 10 && x < sg.x + sg.w + s / 2 + 10 && y > sg.y - s / 2 - 10 && y < sg.y + sg.h + 40 + s / 2) continue;
        if (Math.hypot(x - d.x, y - d.y) < d.r + s / 2 + 14) continue;
      }
      c.globalAlpha = 0.95;
      c.drawImage(tree, Math.round(x - s / 2), Math.round(y - s / 2), Math.round(s), Math.round(s));
      c.globalAlpha = 1;
    }
    // the hazard stripes down each edge of the field
    for (const [x, flip] of [[f.x - RAIL, false], [f.x + f.w, true]] as Array<[number, boolean]>) {
      c.save();
      if (flip) { c.translate(x, h); c.rotate(-Math.PI / 2); } else { c.translate(x + RAIL, 0); c.rotate(Math.PI / 2); }
      HAZARD.edge!(c, h, RAIL);
      c.restore();
    }
    if (!signs) return;
    motorwaySign(c, S.sign);
    speedDial(c, S.dial.x, S.dial.y, S.dial.r);
  };
}

/** A green motorway sign on two grey posts, with a white border line and bolts. */
function motorwaySign(c: CanvasRenderingContext2D, r: Rect): void {
  const { x, y, w, h } = r;
  for (const px of [x + w * 0.24 - 9, x + w * 0.76 - 9]) {
    c.fillStyle = INK; c.fillRect(px - 2, y + h - 10, 22, 56);
    c.fillStyle = '#8a929c'; c.fillRect(px, y + h - 10, 18, 54);
    c.fillStyle = '#c4cad2'; c.fillRect(px, y + h - 10, 5, 54);
  }
  c.fillStyle = 'rgba(0,0,0,0.5)'; stepRect(c, x + 6, y + 9, w, h, 10);
  c.fillStyle = INK; stepRect(c, x - 3, y - 3, w + 6, h + 6, 12);
  c.fillStyle = '#0d5a2c'; stepRect(c, x, y, w, h, 10);
  c.fillStyle = '#167a3c'; c.fillRect(x + 10, y + 7, w - 20, h - 14);
  c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(x + 10, y + 7, w - 20, 18);
  c.fillStyle = rgba(WHITE);
  c.fillRect(x + 16, y + 9, w - 32, 4); c.fillRect(x + 16, y + h - 13, w - 32, 4);
  c.fillRect(x + 9, y + 16, 4, h - 32); c.fillRect(x + w - 13, y + 16, 4, h - 32);
  for (const [bx, by] of [[x + 20, y + 20], [x + w - 28, y + 20], [x + 20, y + h - 28], [x + w - 28, y + h - 28]]) bolt(c, bx, by, 6);
  // the bar's track
  const b = signParts(r).bar;
  c.fillStyle = INK; c.fillRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6);
  c.fillStyle = '#0a3a1c'; c.fillRect(b.x, b.y, b.w, b.h);
}

/** The speedometer's face: a dark round gauge with a yellow rim, ticks and a red zone. */
function speedDial(c: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  c.fillStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.arc(cx + 5, cy + 8, r + 8, 0, Math.PI * 2); c.fill();
  c.fillStyle = INK; c.beginPath(); c.arc(cx, cy, r + 8, 0, Math.PI * 2); c.fill();
  c.fillStyle = rgba(YELLOW); c.beginPath(); c.arc(cx, cy, r + 5, 0, Math.PI * 2); c.fill();
  c.fillStyle = INK; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#1d1f25'; c.beginPath(); c.arc(cx, cy, r - 4, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 160; i++) {
    const a = i * 2.4, d = (i * 37) % (r - 10);
    c.fillRect(Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d), 2, 2);
  }
  // the red zone
  c.strokeStyle = '#e0302a'; c.lineWidth = 8;
  c.beginPath(); c.arc(cx, cy, r - 14, dialAngle(240), dialAngle(DIAL_MAX)); c.stroke();
  // ticks every 10 km/h, long ones every 50
  for (let v = 0; v <= DIAL_MAX; v += 10) {
    const a = dialAngle(v), big = v % 50 === 0;
    const r0 = r - (big ? 26 : 18), r1 = r - 9;
    c.strokeStyle = big ? rgba(WHITE) : 'rgba(244,246,240,0.55)'; c.lineWidth = big ? 4 : 2;
    c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.stroke();
  }
}
