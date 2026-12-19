// Mangala's boot intro (src/core/intro-kit.ts `sceneIntro`): the carved walnut board under the
// coffeehouse lamp, four glass stones in every pit. A pit of the player's row glows, its stones lift
// out and are sown one by one to the right, the first back into the same pit, and the last one drops
// into the player's store: it lights up gold for another turn, with a shower of eight-pointed stars.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { grain, paintMarble, paintPit, star } from './board';

// the board in its own units (the game's portrait board): stores at the ends, 2 × 6 pits
const BW = 692, BH = 460;
const PIT_W = 78, PIT_H = 184, STORE_W = 86, STORE_H = 410;
const pitX = (i: number) => 140 + i * 82.4;
const ROW_ME = 340, ROW_RIVAL = 120, MID = 230;
const STORE_ME = 632, STORE_RIVAL = 60;
const PICK = 3;                                  // the pit the player sows
const LIFT = 1.15, SOW0 = 1.5, GAP = 0.27, FLIGHT = 0.24;
const TARGETS = [{ x: pitX(3), y: ROW_ME }, { x: pitX(4), y: ROW_ME }, { x: pitX(5), y: ROW_ME }, { x: STORE_ME, y: MID }];
const LAND = TARGETS.map((_, k) => SOW0 + k * GAP + FLIGHT);
const AGAIN = LAND[3];
const R = 15;                                    // a stone's radius

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** Where the n-th of `count` stones sits in a pit or store centred at (x, y). */
function slot(x: number, y: number, n: number, count: number, tall: boolean, seed: number): { x: number; y: number } {
  const r = introRng(seed * 31 + n * 7 + 3);
  if (tall) return { x: x + (n % 2 ? 11 : -11) + (r() - 0.5) * 6, y: y + (n - (count - 1) / 2) * 24 + (r() - 0.5) * 6 };
  const cols = 2, row = Math.floor(n / cols), col = n % cols;
  return { x: x + (col - 0.5) * 30 + (r() - 0.5) * 8, y: y - 36 + row * 30 + (r() - 0.5) * 8 };
}

// the room with the board, and the six marbles, painted once per size
const cache = new Map<string, HTMLCanvasElement>();
function paintOnce(key: string, w: number, h: number, k: number, draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const id = `${key}|${Math.round(w)}x${Math.round(h)}|${k}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const c = cv.getContext('2d')!;
  c.scale(k, k);
  draw(c);
  cache.set(id, cv);
  return cv;
}

function room(c: CanvasRenderingContext2D, w: number, h: number, u: number, s: number, bx: number, by: number): void {
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#2a1a0f'); bg.addColorStop(1, '#140a05');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  grain(c, 0, 0, w, h, 41, 1.2, 10 * u);
  const st = 80 * u;
  for (let y = st / 2, row = 0; y < h + st; y += st, row++) for (let x = (row % 2) * st / 2 + st / 4; x < w + st; x += st) star(c, x, y, 12 * u, 'rgba(31,166,160,0.07)');
  const lamp = c.createRadialGradient(bx + BW * s / 2, by + BH * s * 0.3, 30 * u, bx + BW * s / 2, by + BH * s / 2, Math.max(w, h) * 0.7);
  lamp.addColorStop(0, 'rgba(255,190,110,0.22)'); lamp.addColorStop(0.5, 'rgba(255,150,70,0.05)'); lamp.addColorStop(1, 'rgba(0,0,0,0.5)');
  c.fillStyle = lamp; c.fillRect(0, 0, w, h);
  c.save();
  c.translate(bx, by); c.scale(s, s);
  const shape = new Path2D(); shape.roundRect(0, 0, BW, BH, 40);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 30 * s; c.shadowOffsetY = 12 * s;
  c.fillStyle = '#6a3a18'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const base = c.createLinearGradient(0, 0, 0, BH);
  base.addColorStop(0, '#94582c'); base.addColorStop(0.5, '#7a4520'); base.addColorStop(1, '#5e3315');
  c.fillStyle = base; c.fillRect(0, 0, BW, BH);
  grain(c, 0, 0, BW, BH, 17, 1.3, 7);
  const sheen = c.createRadialGradient(BW * 0.4, BH * 0.25, 10, BW * 0.4, BH * 0.25, BW * 0.8);
  sheen.addColorStop(0, 'rgba(255,220,170,0.16)'); sheen.addColorStop(1, 'rgba(30,10,0,0.2)');
  c.fillStyle = sheen; c.fillRect(0, 0, BW, BH);
  c.restore();
  c.lineWidth = 6; c.strokeStyle = '#3e220c'; c.stroke(shape);
  const inner = new Path2D(); inner.roundRect(9, 9, BW - 18, BH - 18, 32);
  c.lineWidth = 2; c.strokeStyle = 'rgba(217,154,90,0.4)'; c.stroke(inner);
  c.strokeStyle = 'rgba(40,18,4,0.55)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(BW * 0.16, MID); c.lineTo(BW * 0.84, MID); c.stroke();
  paintPit(c, STORE_RIVAL, MID, STORE_W, STORE_H);
  paintPit(c, STORE_ME, MID, STORE_W, STORE_H);
  for (let i = 0; i < 6; i++) for (const y of [ROW_ME, ROW_RIVAL]) paintPit(c, pitX(i), y, PIT_W, PIT_H);
  c.restore();
}

/** A tulip glass of tea on a red saucer, steam curling over it. */
function teaGlass(c: CanvasRenderingContext2D, x: number, y: number, k: number, t: number): void {
  c.save();
  c.translate(x, y); c.scale(k, k);
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(4, 8, 74, 20, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#b8282e'; c.beginPath(); c.ellipse(0, 0, 70, 18, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#f6e7c8'; c.lineWidth = 3; c.beginPath(); c.ellipse(0, -2, 62, 14, 0, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#7c1418'; c.beginPath(); c.ellipse(0, -2, 34, 8, 0, 0, Math.PI * 2); c.fill();
  // the glass: a waisted tulip, amber tea inside
  const glass = new Path2D();
  glass.moveTo(-24, -4); glass.bezierCurveTo(-30, -40, -12, -58, -18, -84); glass.bezierCurveTo(-22, -104, -30, -112, -30, -124);
  glass.lineTo(30, -124); glass.bezierCurveTo(30, -112, 22, -104, 18, -84); glass.bezierCurveTo(12, -58, 30, -40, 24, -4); glass.closePath();
  const tea = c.createLinearGradient(-26, 0, 26, 0);
  tea.addColorStop(0, '#5a1806'); tea.addColorStop(0.4, '#c2541a'); tea.addColorStop(1, '#6a2008');
  c.save(); c.clip(glass);
  c.fillStyle = tea; c.fillRect(-40, -112, 80, 112);
  c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(-40, -130, 80, 18);
  c.fillStyle = 'rgba(255,240,200,0.45)'; c.fillRect(-16, -108, 6, 96);
  c.restore();
  c.strokeStyle = 'rgba(255,240,220,0.75)'; c.lineWidth = 2.5; c.stroke(glass);
  c.strokeStyle = 'rgba(255,214,110,0.9)'; c.lineWidth = 3; c.beginPath(); c.ellipse(0, -124, 30, 5, 0, 0, Math.PI * 2); c.stroke();
  // steam
  c.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.6 + i / 3) % 1;
    c.strokeStyle = `rgba(255,240,220,${0.28 * Math.sin(ph * Math.PI)})`; c.lineWidth = 6;
    const x0 = (i - 1) * 14, y0 = -134 - ph * 60;
    c.beginPath(); c.moveTo(x0, y0); c.bezierCurveTo(x0 + 14, y0 - 18, x0 - 14, y0 - 30, x0 + 4, y0 - 48); c.stroke();
  }
  c.restore();
}

function marble(k: number, r: number, dpr: number): HTMLCanvasElement {
  return paintOnce('m' + k, r * 3, r * 3, dpr, (c) => paintMarble(c, r * 1.4, r * 1.4, r, k));
}

export const MANGALA_INTRO = sceneIntro({
  background: '#140a05',
  dimColor: '14,7,3',
  scene(c, t, w, h, u, kit) {
    const land = w > h;
    const s = land ? Math.min((w * 0.8) / BW, (h - 210 * u) / BH) : Math.min((w * 0.96) / BW, (h * 0.5) / BH);
    const bx = (w - BW * s) / 2, by = land ? (h - 150 * u - BH * s) / 2 + 8 * u : h * 0.36 - (BH * s) / 2;
    c.drawImage(paintOnce('room', w, h, kit.dpr, (g) => room(g, w, h, u, s, bx, by)), 0, 0, w, h);
    // on a phone the table has room for a glass of tea, steaming, and a few spare stones
    if (!land) {
      const gx = w * 0.28, gy = by + BH * s + 300 * u;
      teaGlass(c, gx, gy, 1.7 * u, t);
      for (const [dx, dy, k] of [[0.6, 0.0, 3], [0.7, -0.045, 1], [0.78, 0.02, 4], [0.68, 0.05, 0]] as const) {
        const r = R * s * 1.9;
        c.drawImage(marble(k, r, kit.dpr), w * dx - r * 1.4, gy - 40 * u + dy * h - r * 1.4, r * 3, r * 3);
      }
    }
    c.save();
    c.translate(bx, by); c.scale(s, s);
    const dot = (k: number, x: number, y: number, sc = 1) => {
      const img = marble(k, R * s, kit.dpr), d = (R * 3 * sc);
      c.drawImage(img, x - R * 1.4 * sc, y - R * 1.4 * sc, d, d);
    };
    const col = (seed: number) => (((seed + 7) * 2654435761) >>> 0) % 6;

    // the picked pit glows before its stones lift out
    const glow = seg(t, LIFT - 0.3, LIFT) * (1 - seg(t, SOW0 + 0.3, SOW0 + 0.7));
    if (glow > 0) {
      c.save();
      c.strokeStyle = `rgba(255,214,110,${0.9 * glow})`; c.lineWidth = 5 + 2 * Math.sin(t * 14);
      c.beginPath(); c.roundRect(pitX(PICK) - PIT_W / 2 - 6, ROW_ME - PIT_H / 2 - 6, PIT_W + 12, PIT_H + 12, PIT_W / 2 + 6); c.stroke();
      c.restore();
    }
    // the player's store, gold for another turn
    const again = seg(t, AGAIN, AGAIN + 0.2) * (1 - 0.5 * seg(t, AGAIN + 0.9, AGAIN + 1.8));
    if (again > 0) {
      const g = c.createRadialGradient(STORE_ME, MID, 10, STORE_ME, MID, 240);
      g.addColorStop(0, `rgba(255,214,110,${0.6 * again})`); g.addColorStop(1, 'rgba(255,214,110,0)');
      c.fillStyle = g; c.fillRect(STORE_ME - 240, MID - 240, 480, 480);
      c.strokeStyle = `rgba(255,226,140,${again})`; c.lineWidth = 5;
      c.beginPath(); c.roundRect(STORE_ME - STORE_W / 2 - 6, MID - STORE_H / 2 - 6, STORE_W + 12, STORE_H + 12, STORE_W / 2 + 6); c.stroke();
    }
    // the stones at rest: four in every pit; the sown pits gain one as each lands
    for (let i = 0; i < 6; i++) {
      for (const [row, side] of [[ROW_RIVAL, 1], [ROW_ME, 0]] as const) {
        let n = 4;
        if (side === 0 && i === PICK) n = t < LIFT ? 4 : 0;
        const extra = side === 0 ? TARGETS.slice(0, 3).filter((q, k) => q.x === pitX(i) && t >= LAND[k]).length : 0;
        for (let m = 0; m < n + extra; m++) {
          const p = slot(pitX(i), row, m, 6, false, i * 2 + side);
          // a stone that just landed drops in with a little bounce
          const k = m >= n ? TARGETS.findIndex((q) => q.x === pitX(i)) : -1;
          const b = k >= 0 ? seg(t, LAND[k], LAND[k] + 0.18) : 1;
          dot(k >= 0 ? col(100 + k) : col(i * 2 + side + m * 17), p.x, p.y - Math.sin(b * Math.PI) * 10);
        }
      }
    }
    // the stores: a few stones in each, and the one that lands for the extra turn
    for (let m = 0; m < 5; m++) { const p = slot(STORE_RIVAL, MID, m, 5, true, 40); dot(col(m + 40), p.x, p.y); }
    const mine = 4 + (t >= LAND[3] ? 1 : 0);
    for (let m = 0; m < mine; m++) {
      const p = slot(STORE_ME, MID, m, 6, true, 41);
      const b = m === 4 ? seg(t, LAND[3], LAND[3] + 0.2) : 1;
      dot(m === 4 ? col(103) : col(m + 50), p.x, p.y - Math.sin(b * Math.PI) * 14);
    }
    // the handful: the picked stones lift and hover, then fly one by one along an arc
    for (let k = 0; k < 4; k++) {
      if (t < LIFT || t >= LAND[k]) continue;
      const from = slot(pitX(PICK), ROW_ME, k, 6, false, PICK * 2);
      const lift = E.outBack(seg(t, LIFT, LIFT + 0.3));
      const hover = { x: pitX(PICK) + (k - 1.5) * 26, y: ROW_ME - PIT_H / 2 - 70 + Math.sin(t * 6 + k) * 4 };
      const hx = lerp(from.x, hover.x, lift), hy = lerp(from.y, hover.y, lift);
      const t0 = SOW0 + k * GAP;
      if (t < t0) { dot(col(100 + k), hx, hy, 1.15); continue; }
      const f = seg(t, t0, LAND[k]);
      const goal = TARGETS[k];
      const dest = k === 3 ? slot(STORE_ME, MID, 4, 6, true, 41) : slot(goal.x, goal.y, k === 0 ? 0 : 4, 6, false, (PICK + k) * 2);
      const x = lerp(hx, dest.x, f), y = lerp(hy, dest.y, f) - Math.sin(f * Math.PI) * 70;
      dot(col(100 + k), x, y, lerp(1.15, 1, f));
    }
    // a clink ring where each stone lands
    LAND.forEach((at, k) => {
      const q = seg(t, at, at + 0.35);
      if (q <= 0 || q >= 1) return;
      const g = TARGETS[k];
      c.strokeStyle = `rgba(255,226,170,${0.8 * (1 - q)})`; c.lineWidth = 4;
      c.beginPath(); c.ellipse(g.x, g.y + (k === 3 ? 60 : 10), 30 + 40 * q, 14 + 18 * q, 0, 0, Math.PI * 2); c.stroke();
    });
    // the extra turn: eight-pointed stars burst from the store
    const sp = t - AGAIN;
    if (sp > 0 && sp < 1.3) {
      const r = introRng(77);
      for (let n = 0; n < 16; n++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.6, v = 260 + r() * 340, life = 0.8 + r() * 0.5;
        if (sp > life) continue;
        const q = sp / life;
        const x = STORE_ME + Math.cos(a) * v * sp, y = MID + Math.sin(a) * v * sp + 260 * sp * sp;
        c.globalAlpha = 1 - q;
        star(c, x, y, (12 + r() * 10) * (1 - q * 0.4), n % 3 ? '#f2c14e' : '#17a398', '#fff1c8');
      }
      c.globalAlpha = 1;
    }
    // my row shines turquoise: it is my turn again
    const turn = seg(t, AGAIN + 0.25, AGAIN + 0.5) * (1 - seg(t, AGAIN + 1.1, AGAIN + 2));
    if (turn > 0) {
      for (let i = 0; i < 6; i++) {
        c.strokeStyle = `rgba(23,163,152,${0.85 * turn})`; c.lineWidth = 4;
        c.beginPath(); c.roundRect(pitX(i) - PIT_W / 2 - 4, ROW_ME - PIT_H / 2 - 4, PIT_W + 8, PIT_H + 8, PIT_W / 2 + 4); c.stroke();
      }
    }
    c.restore();
  },
});
