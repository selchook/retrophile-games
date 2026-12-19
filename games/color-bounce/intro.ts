// Color Bounce's boot intro (src/core/intro-kit.ts `sceneIntro`): the candy tower at dusk. The red
// ball waits on the start pad, then hops up the tower by itself; in every flight it swaps colour
// with a pop to match the bar under the white marker (blue, the yellow half of a split bar,
// purple) and lands in a splash of its colour while the view climbs with it.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { PALETTE } from './symbols';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const shade = (c: number, k: number): number => {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
};

/** One of the game's symbols (circle, square, triangle, diamond, plus), white with a dark rim. */
function symbol(c: CanvasRenderingContext2D, id: number, x: number, y: number, r: number): void {
  const p = new Path2D();
  if (id === 0) p.arc(x, y, r, 0, Math.PI * 2);
  else if (id === 1) p.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
  else if (id === 2) { p.moveTo(x, y - r * 1.05); p.lineTo(x + r * 1.05, y + r * 0.8); p.lineTo(x - r * 1.05, y + r * 0.8); p.closePath(); }
  else if (id === 3) { p.moveTo(x, y - r * 1.15); p.lineTo(x + r * 0.9, y); p.lineTo(x, y + r * 1.15); p.lineTo(x - r * 0.9, y); p.closePath(); }
  else {
    const w = r * 0.4;
    [[-w, -r], [w, -r], [w, -w], [r, -w], [r, w], [w, w], [w, r], [-w, r], [-w, w], [-r, w], [-r, -w], [-w, -w]]
      .forEach(([px, py], i) => (i ? p.lineTo(x + px, y + py) : p.moveTo(x + px, y + py)));
    p.closePath();
  }
  c.lineJoin = 'round';
  c.lineWidth = Math.max(1.5, r * 0.28); c.strokeStyle = 'rgba(0,0,0,0.7)'; c.stroke(p);
  c.fillStyle = '#ffffff'; c.fill(p);
}

const balls = new Map<string, HTMLCanvasElement>();
/** The ball in colour `i` with its glow, rim, highlight and symbol, `px` device px across its body (cached). */
function ballSprite(i: number, px: number): HTMLCanvasElement {
  const key = `${i}|${px}`;
  const hit = balls.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = cv.height = px * 2;
  const c = cv.getContext('2d')!;
  const col = PALETTE[i], x = px, y = px, r = px / 2;
  const glow = c.createRadialGradient(x, y, r * 0.8, x, y, r * 2);
  glow.addColorStop(0, rgba(col, 0.55)); glow.addColorStop(1, rgba(col, 0));
  c.fillStyle = glow; c.fillRect(0, 0, px * 2, px * 2);
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, rgba(shade(col, 0.35))); g.addColorStop(0.7, rgba(col)); g.addColorStop(1, rgba(shade(col, -0.25)));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.lineWidth = r * 0.2; c.strokeStyle = '#ffffff'; c.beginPath(); c.arc(x, y, r * 0.9, 0, Math.PI * 2); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.38, r * 0.3, 0, Math.PI * 2); c.fill();
  symbol(c, i, x, y, r * 0.4);
  balls.set(key, cv);
  return cv;
}

// the tower in world units (y up is negative): [x, y, width, colours, split at (share), landing x]
interface Bar { x: number; y: number; w: number; cols: number[]; split?: number; land: number; target: number }
const BARS: Bar[] = [
  { x: 0, y: 0, w: 300, cols: [-1], land: 0, target: 0 },
  { x: 120, y: -190, w: 250, cols: [1], land: 120, target: 1 },
  { x: -100, y: -380, w: 300, cols: [2, 3], split: 0.5, land: -170, target: 2 },
  { x: 100, y: -570, w: 240, cols: [4], land: 100, target: 4 },
  { x: -110, y: -760, w: 280, cols: [0, 1], split: 0.45, land: -60, target: 1 },
  { x: 90, y: -950, w: 250, cols: [3], land: 90, target: 3 },
  { x: -90, y: -1140, w: 240, cols: [2], land: -90, target: 2 },
  { x: 100, y: -1330, w: 260, cols: [4, 0], split: 0.5, land: 150, target: 0 },
];
const HOP0 = 1.0, HOP = 0.56, GAP = 0.1;        // each flight; the next starts after a short touch
const hopStart = (k: number) => HOP0 + (k - 1) * (HOP + GAP);
const ARC = 165;

export const COLOR_BOUNCE_INTRO = sceneIntro({
  background: '#1a1230',
  dimColor: '16,10,32',
  scene(c, t, w, h, u0, kit) {
    const u = u0 * (h > w ? 1 : 1.15);
    // where the ball is: resting on bar k, or in flight to it
    let k = 0, p = 1;
    for (let i = 1; i < BARS.length; i++) if (t >= hopStart(i)) { k = i; p = seg(t, hopStart(i), hopStart(i) + HOP); }
    const from = BARS[k - 1] ?? BARS[0], to = BARS[k];
    const bx = k === 0 ? 0 : lerp(from.land, to.land, p);
    const by = k === 0 ? 0 : lerp(from.y, to.y, p) - Math.sin(p * Math.PI) * ARC;
    // the view climbs with each landing
    const cam = k === 0 ? 0 : lerp(from.y, to.y, E.inOut(p));
    const anchor = h * (h > w ? 0.6 : 0.66);
    const ox = w / 2, sy = (wy: number) => anchor + (wy - cam) * u;
    const sx = (wx: number) => ox + wx * u;

    // dusk: violet sky going rose at the foot, stars that drift down as the view climbs
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#120c26'); sky.addColorStop(0.55, '#2e1f52'); sky.addColorStop(1, '#6a2f6a');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    const r = introRng(9);
    for (let i = 0; i < 70; i++) {
      const x = r() * w, y = ((r() * h * 1.2 - cam * u * 0.18) % (h * 1.2) + h * 1.2) % (h * 1.2) - h * 0.1;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (1 + r() * 2) + i));
      c.fillStyle = `rgba(255,240,255,${0.25 + 0.5 * tw * r()})`;
      const s = (1 + r() * 2) * u;
      c.fillRect(x, y, s, s);
    }
    // a soft glow behind the tower
    const halo = c.createRadialGradient(w / 2, anchor - 120 * u, 20 * u, w / 2, anchor - 120 * u, 520 * u);
    halo.addColorStop(0, 'rgba(155,79,216,0.32)'); halo.addColorStop(1, 'rgba(155,79,216,0)');
    c.fillStyle = halo; c.fillRect(0, 0, w, h);

    // far candy towers on both sides, faint and slower (parallax)
    for (const [fx, seed] of [[-0.36, 3], [0.36, 5], [-0.6, 7], [0.6, 11]] as Array<[number, number]>) {
      if (h > w) break;
      const rr = introRng(seed);
      const depth = Math.abs(fx) > 0.5 ? 0.35 : 0.55;
      c.globalAlpha = Math.abs(fx) > 0.5 ? 0.12 : 0.2;
      const cx = w / 2 + fx * 1100 * u;
      for (let i = -6; i < 30; i++) {
        const y = anchor + 120 * u + (-i * 150 - cam) * u * depth;
        const bw = (120 + rr() * 80) * u * depth, x = cx + (rr() - 0.5) * 80 * u * depth, col = PALETTE[Math.floor(rr() * 5)];
        if (y < -40 || y > h + 40) continue;
        c.fillStyle = rgba(col);
        c.beginPath(); c.roundRect(x - bw / 2, y, bw, 26 * u * depth, 8 * u * depth); c.fill();
      }
      c.globalAlpha = 1;
    }

    // the bars
    const BH = 34 * u;
    BARS.forEach((b, i) => {
      const y0 = sy(b.y);
      if (y0 < -60 * u || y0 > h + 60 * u) return;
      // a landing pushes the bar down a touch
      const hit = i > 0 ? seg(t, hopStart(i) + HOP, hopStart(i) + HOP + 0.25) : 0;
      const dip = hit > 0 && hit < 1 ? Math.sin(hit * Math.PI) * 9 * u : 0;
      const x0 = sx(b.x - b.w / 2), bw = b.w * u, y = y0 + dip;
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.beginPath(); c.roundRect(x0 + 4 * u, y + 8 * u, bw, BH, 10 * u); c.fill();
      const body = new Path2D(); body.roundRect(x0, y, bw, BH, 10 * u);
      c.save(); c.clip(body);
      if (b.cols[0] < 0) {
        c.fillStyle = '#d8d4f0'; c.fillRect(x0, y, bw, BH);
        c.fillStyle = 'rgba(46,31,82,0.35)';
        for (let s = 0; s < 6; s++) c.fillRect(x0 + bw * (s + 0.5) / 6 - 2 * u, y + 8 * u, 4 * u, BH - 16 * u);
      } else {
        const cut = b.split === undefined ? bw : bw * b.split;
        const fill = (col: number, xa: number, wa: number) => {
          const g = c.createLinearGradient(0, y, 0, y + BH);
          g.addColorStop(0, rgba(shade(col, 0.25))); g.addColorStop(0.5, rgba(col)); g.addColorStop(1, rgba(shade(col, -0.3)));
          c.fillStyle = g; c.fillRect(xa, y, wa, BH);
        };
        fill(PALETTE[b.cols[0]], x0, cut);
        if (b.split !== undefined) { fill(PALETTE[b.cols[1]], x0 + cut, bw - cut); c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(x0 + cut - 2 * u, y, 4 * u, BH); }
      }
      c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x0 + 10 * u, y + 4 * u, bw - 20 * u, 4 * u);
      c.restore();
      c.lineWidth = 2 * u; c.strokeStyle = 'rgba(0,0,0,0.55)'; c.stroke(body);
      // symbol studs along the bar
      if (b.cols[0] >= 0) {
        const n = Math.max(2, Math.round(b.w / 70));
        for (let s = 0; s < n; s++) {
          const fx = (s + 0.5) / n;
          const col = b.split !== undefined && fx > b.split ? b.cols[1] : b.cols[0];
          symbol(c, col, x0 + bw * fx, y + BH / 2, 7 * u);
        }
      }
      // the white landing marker bobs over the next bar's landing spot
      if (i === (p < 1 ? k : k + 1)) {
        const bob = Math.sin(t * 7) * 4 * u;
        const lx = sx(b.land);
        c.fillStyle = '#ffffff'; c.strokeStyle = 'rgba(0,0,0,0.8)'; c.lineWidth = 3 * u;
        c.beginPath(); c.moveTo(lx - 13 * u, y - 34 * u + bob); c.lineTo(lx + 13 * u, y - 34 * u + bob); c.lineTo(lx, y - 14 * u + bob); c.closePath();
        c.fill(); c.stroke();
      }
    });

    // the ball's colour: red on the pad, then it swaps to the target colour mid-flight
    const SWAP = 0.42;
    const colour = k === 0 ? 0 : p < SWAP ? (BARS[k - 1].target) : to.target;
    const R = 30 * u;
    const ballX = sx(bx), ballY = sy(by) - R;
    // squash on touch-down, stretch in the air, a crouch before take-off
    const land = k > 0 ? seg(t, hopStart(k) + HOP, hopStart(k) + HOP + 0.18) : 1;
    const next = Math.min(BARS.length - 1, k + 1);
    const crouch = seg(t, hopStart(next) - 0.1, hopStart(next));
    let sxk = 1, syk = 1;
    if (p < 1 && k > 0) { const s = Math.sin(p * Math.PI); sxk = 1 - 0.1 * (1 - s); syk = 1 + 0.12 * (1 - s); }
    else if (land < 1) { const s = Math.sin(land * Math.PI); sxk = 1 + 0.28 * s; syk = 1 - 0.25 * s; }
    else if (crouch > 0 && crouch < 1) { sxk = 1 + 0.15 * crouch; syk = 1 - 0.15 * crouch; }
    const swapP = k > 0 ? seg(t, hopStart(k) + HOP * SWAP, hopStart(k) + HOP * SWAP + 0.25) : 0;
    const pop = swapP > 0 && swapP < 1 ? 1 + 0.25 * Math.sin(swapP * Math.PI) : 1;
    const px = Math.max(8, Math.round(R * 2 * kit.dpr));
    c.save();
    c.translate(ballX, ballY + R * (1 - syk));
    c.scale(sxk * pop, syk * pop);
    c.drawImage(ballSprite(colour, px), -R * 2, -R * 2, R * 4, R * 4);
    c.restore();
    // the swap: a white ring bursting off the ball
    if (swapP > 0 && swapP < 1) {
      c.strokeStyle = `rgba(255,255,255,${1 - swapP})`; c.lineWidth = 5 * u * (1 - swapP) + 1;
      c.beginPath(); c.arc(ballX, ballY, R * (1.1 + 1.3 * E.out(swapP)), 0, Math.PI * 2); c.stroke();
    }
    // landings: a splash of the bar's colour and white
    for (let i = 1; i <= k; i++) {
      const s = t - (hopStart(i) + HOP);
      if (s < 0 || s > 0.7) continue;
      const b = BARS[i], x = sx(b.land), y = sy(b.y);
      const rr = introRng(i * 31);
      for (let j = 0; j < 16; j++) {
        const a = Math.PI + rr() * Math.PI, v = (140 + rr() * 260) * u, life = 0.4 + rr() * 0.3;
        if (s > life) continue;
        c.fillStyle = j % 3 ? rgba(PALETTE[b.target]) : '#ffffff';
        const q = (4 + rr() * 6) * u * (1 - s / life);
        c.beginPath(); c.arc(x + Math.cos(a) * v * s, y + Math.sin(a) * v * s + 500 * u * s * s, q, 0, Math.PI * 2); c.fill();
      }
      const ring = E.out(Math.min(1, s / 0.4));
      c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - ring)})`; c.lineWidth = 4 * u;
      c.beginPath(); c.ellipse(x, y, 30 * u + 90 * u * ring, 10 * u + 22 * u * ring, 0, 0, Math.PI * 2); c.stroke();
    }
  },
});
