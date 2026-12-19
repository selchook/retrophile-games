// Ultimate Tic-Tac-Toe's boot intro (src/core/intro-kit.ts `sceneIntro`): the board of boards in its
// violet night room, mid-match. Pink X takes the glowing centre board with a diagonal, a big X
// stamps over it, and the gold frame jumps to the board that move sends the rival to, where cyan O
// answers and sends play on again. Canvas only, in the game's own colours (board.ts, theme.ts).
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const PINK = '#ff4fa3', CYAN = '#3ee6ff', GOLD = '#ffc42e', PURPLE = '139,92,255';
/** Marks from the start, per small board: cell -> 1 X, 2 O. */
const START: Array<Record<number, number>> = [
  {}, { 0: 2, 4: 1, 8: 2 }, { 3: 1, 5: 2 },
  { 1: 2, 4: 1 }, { 4: 1, 6: 1, 0: 2, 8: 2 }, { 2: 1, 6: 2, 7: 2 },
  { 4: 2, 8: 1 }, { 1: 1, 3: 2 }, { 0: 2, 5: 1 },
];
/** Board 0 is already won by X (drawn with a big X). */
const WON0 = 0;
/** The beat: X plays cell 2 of the centre board (completing 2-4-6), wins it, play goes to board 2; O plays its cell 1, play goes to board 1. */
const X_AT = 1.15, LINE_AT = 1.45, BIG_AT = 1.65, JUMP1 = 2.05, O_AT = 2.35, JUMP2 = 2.75;

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** An X drawn stroke by stroke (`p` 0..1), with a dark outline. */
function xMark(c: CanvasRenderingContext2D, x: number, y: number, r: number, p = 1, col = PINK): void {
  if (p <= 0) return;
  const a = Math.min(1, p * 2), b = Math.max(0, p * 2 - 1);
  c.lineCap = 'round';
  for (const [lw, s] of [[r * 0.62, 'rgba(0,0,0,0.5)'], [r * 0.42, col]] as const) {
    c.lineWidth = lw; c.strokeStyle = s;
    c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x - r + 2 * r * a, y - r + 2 * r * a);
    if (b > 0) { c.moveTo(x + r, y - r); c.lineTo(x + r - 2 * r * b, y - r + 2 * r * b); }
    c.stroke();
  }
}
/** An O swept round (`p` 0..1), with a dark outline. */
function oMark(c: CanvasRenderingContext2D, x: number, y: number, r: number, p = 1, col = CYAN): void {
  if (p <= 0) return;
  c.lineCap = 'round';
  for (const [lw, s] of [[r * 0.62, 'rgba(0,0,0,0.5)'], [r * 0.42, col]] as const) {
    c.lineWidth = lw; c.strokeStyle = s;
    c.beginPath(); c.arc(x, y, r * 0.95, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); c.stroke();
  }
}

// the room and the empty big board, painted once per size (device px)
let roomCache: { key: string; cv: HTMLCanvasElement } | null = null;
function roomSprite(w: number, h: number, bx: number, by: number, W: number, sb: number, gap: number): HTMLCanvasElement {
  const key = [w, h, bx, by, W].map(Math.round).join('|');
  if (roomCache?.key === key) return roomCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.round(w); cv.height = Math.round(h);
  const c = cv.getContext('2d')!;
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#1a1640'); bg.addColorStop(1, '#0b0920');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  const step = W / 7.5;
  c.lineWidth = step * 0.04; c.lineCap = 'round';
  for (let y = step / 2, k = 0; y < h + step; y += step, k++) for (let x = (k % 2) * step / 2 + step / 2, j = 0; x < w + step; x += step, j++) {
    const m = step * 0.11;
    if ((j + k) % 2) {
      c.strokeStyle = 'rgba(255,79,163,0.07)';
      c.beginPath(); c.moveTo(x - m, y - m); c.lineTo(x + m, y + m); c.moveTo(x + m, y - m); c.lineTo(x - m, y + m); c.stroke();
    } else {
      c.strokeStyle = 'rgba(62,230,255,0.065)';
      c.beginPath(); c.arc(x, y, m * 1.1, 0, Math.PI * 2); c.stroke();
    }
  }
  const cx = bx + W / 2, cy = by + W / 2;
  const glow = c.createRadialGradient(cx, cy, W * 0.05, cx, cy, W * 0.95);
  glow.addColorStop(0, `rgba(${PURPLE},0.25)`); glow.addColorStop(1, `rgba(${PURPLE},0)`);
  c.fillStyle = glow; c.fillRect(0, 0, w, h);
  const k = sb / 222, fr = 10 * k * 1.6;
  const f = new Path2D(); f.roundRect(bx - fr, by - fr, W + 2 * fr, W + 2 * fr, 18 * k * 1.6);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 24 * k * 1.6; c.shadowOffsetY = 10 * k * 1.6;
  c.fillStyle = '#221d44'; c.fill(f);
  c.restore();
  const fg = c.createLinearGradient(0, by, 0, by + W);
  fg.addColorStop(0, '#2a2454'); fg.addColorStop(1, '#1b1738');
  c.fillStyle = fg; c.fill(f);
  c.save();
  c.shadowColor = `rgba(${PURPLE},0.8)`; c.shadowBlur = 14 * k * 1.6;
  c.lineWidth = 4 * k * 1.6; c.strokeStyle = `rgba(${PURPLE},0.9)`; c.stroke(f);
  c.restore();
  const cell = sb / 3;
  for (let b = 0; b < 9; b++) {
    const x0 = bx + (b % 3) * (sb + gap), y0 = by + Math.floor(b / 3) * (sb + gap);
    const p = new Path2D(); p.roundRect(x0, y0, sb, sb, 10 * k);
    const g = c.createLinearGradient(0, y0, 0, y0 + sb);
    g.addColorStop(0, '#332c6a'); g.addColorStop(1, '#2a2458');
    c.fillStyle = g; c.fill(p);
    c.lineWidth = 1.5 * k; c.strokeStyle = 'rgba(255,255,255,0.06)'; c.stroke(p);
    c.strokeStyle = 'rgba(108,100,184,0.85)'; c.lineWidth = 4 * k;
    for (let q = 1; q < 3; q++) {
      c.beginPath(); c.moveTo(x0 + q * cell, y0 + 10 * k); c.lineTo(x0 + q * cell, y0 + sb - 10 * k); c.stroke();
      c.beginPath(); c.moveTo(x0 + 10 * k, y0 + q * cell); c.lineTo(x0 + sb - 10 * k, y0 + q * cell); c.stroke();
    }
  }
  roomCache = { key, cv };
  return cv;
}

export const UTTT_INTRO = sceneIntro({
  background: '#0b0920',
  dimColor: '7,6,22',
  scene(c, t, w, h, u, kit) {
    const land = w > h;
    const W = land ? Math.min(h * 0.78, 560 * u) : Math.min(w * 0.9, 650 * u);
    const gap = W * 0.035, sb = (W - 2 * gap) / 3, cell = sb / 3, mr = cell * 0.3;
    const cx = w / 2, cy = land ? h * 0.46 : Math.min(h * 0.45, (h - 170 * u) / 2 + 10 * u);
    const bx = cx - W / 2, by = cy - W / 2;
    const d = Math.min(kit.dpr, 2);
    c.save(); c.scale(1 / d, 1 / d);
    c.drawImage(roomSprite(w * d, h * d, bx * d, by * d, W * d, sb * d, gap * d), 0, 0);
    c.restore();
    const ox = (b: number) => bx + (b % 3) * (sb + gap), oy = (b: number) => by + Math.floor(b / 3) * (sb + gap);
    const at = (b: number, k: number): [number, number] => [ox(b) + (k % 3) * cell + cell / 2, oy(b) + Math.floor(k / 3) * cell + cell / 2];
    const wonDim = (b: number, a = 1) => {
      c.fillStyle = `rgba(11,10,26,${0.55 * a})`;
      c.beginPath(); c.roundRect(ox(b), oy(b), sb, sb, sb * 0.05); c.fill();
    };
    // the marks already on the board
    for (let b = 0; b < 9; b++) for (const [k, m] of Object.entries(START[b])) {
      const [x, y] = at(b, Number(k));
      if (m === 1) xMark(c, x, y, mr); else oMark(c, x, y, mr);
    }
    wonDim(WON0);
    xMark(c, ox(WON0) + sb / 2, oy(WON0) + sb / 2, sb * 0.32);
    // the board to play: a gold frame that pulses, then jumps on
    const frameOf = (b: number, a: number) => {
      if (a <= 0) return;
      const pul = 0.7 + 0.3 * Math.sin(t * 7), e = 4 * u;
      c.strokeStyle = `rgba(255,196,46,${0.28 * a * pul})`; c.lineWidth = 12 * u;
      c.beginPath(); c.roundRect(ox(b) - e, oy(b) - e, sb + 2 * e, sb + 2 * e, sb * 0.07); c.stroke();
      c.strokeStyle = GOLD; c.globalAlpha = a; c.lineWidth = 4 * u;
      c.beginPath(); c.roundRect(ox(b) - e, oy(b) - e, sb + 2 * e, sb + 2 * e, sb * 0.07); c.stroke();
      c.globalAlpha = 1;
    };
    frameOf(4, seg(t, 0.6, 0.9) * (1 - seg(t, BIG_AT, BIG_AT + 0.15)));
    frameOf(2, seg(t, JUMP1 + 0.15, JUMP1 + 0.3) * (1 - seg(t, O_AT + 0.25, O_AT + 0.35)));
    frameOf(1, seg(t, JUMP2 + 0.15, JUMP2 + 0.3));
    // X's move in the centre: a hover cursor first, then the mark drawn
    const [xx, xy] = at(4, 2);
    const hov = seg(t, X_AT - 0.35, X_AT - 0.15);
    if (hov > 0 && t < X_AT) {
      c.fillStyle = `rgba(255,79,163,${0.18 * hov})`;
      c.beginPath(); c.roundRect(xx - cell / 2 + 3 * u, xy - cell / 2 + 3 * u, cell - 6 * u, cell - 6 * u, 6 * u); c.fill();
    }
    xMark(c, xx, xy, mr * (1 + 0.25 * (1 - E.outBack(seg(t, X_AT, X_AT + 0.25)))), seg(t, X_AT, X_AT + 0.22));
    // the line through 2-4-6, then the board is won: dimmed, a big X stamped over it, a burst
    const ln = seg(t, LINE_AT, LINE_AT + 0.18);
    const big = seg(t, BIG_AT, BIG_AT + 0.25);
    if (ln > 0) {
      const [x0, y0] = at(4, 2), [x1, y1] = at(4, 6);
      c.lineCap = 'round';
      c.strokeStyle = `rgba(255,255,255,${0.9 * (1 - big)})`; c.lineWidth = mr * 0.32;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(lerp(x0, x1, ln), lerp(y0, y1, ln)); c.stroke();
    }
    if (big > 0) {
      wonDim(4, big);
      xMark(c, ox(4) + sb / 2, oy(4) + sb / 2, sb * 0.32 * lerp(1.6, 1, E.outBack(big)), Math.min(1, big * 1.5));
      const s = t - BIG_AT, r = introRng(4);
      for (let i = 0; i < 30 && s < 1.1; i++) {
        const a = r() * Math.PI * 2, v = (90 + r() * 260) * u, life = 0.55 + r() * 0.5;
        if (s > life) continue;
        const f = 1 - s / life, q = Math.max(2, 7 * u * f);
        c.fillStyle = i % 3 === 0 ? `rgba(255,255,255,${f})` : i % 3 === 1 ? `rgba(255,79,163,${f})` : `rgba(255,196,46,${f})`;
        c.fillRect(ox(4) + sb / 2 + Math.cos(a) * v * s - q / 2, oy(4) + sb / 2 + Math.sin(a) * v * s - q / 2, q, q);
      }
      const fl = 1 - seg(t, BIG_AT, BIG_AT + 0.3);
      if (fl > 0) { c.fillStyle = `rgba(255,190,230,${0.18 * fl})`; c.fillRect(-20, -20, w + 40, h + 40); }
    }
    // the jump: a gold spark from the played cell to the board it sends play to
    const hop = (b0: number, k: number, at0: number) => {
      const p = seg(t, at0, at0 + 0.3);
      if (p <= 0 || p >= 1) return;
      const [sx, sy] = at(b0, k), tx = ox(k) + sb / 2, ty = oy(k) + sb / 2;
      const e = E.inOut(p), x = lerp(sx, tx, e), y = lerp(sy, ty, e) - Math.sin(Math.PI * p) * sb * 0.35;
      c.fillStyle = 'rgba(255,196,46,0.35)';
      c.beginPath(); c.arc(x, y, 16 * u, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff3c4';
      c.beginPath(); c.arc(x, y, 7 * u, 0, Math.PI * 2); c.fill();
    };
    hop(4, 2, JUMP1);
    // O's answer in board 2, cell 7, and play goes on to board 7
    const [qx, qy] = at(2, 1);
    const qh = seg(t, O_AT - 0.3, O_AT - 0.1);
    if (qh > 0 && t < O_AT) {
      c.fillStyle = `rgba(62,230,255,${0.18 * qh})`;
      c.beginPath(); c.roundRect(qx - cell / 2 + 3 * u, qy - cell / 2 + 3 * u, cell - 6 * u, cell - 6 * u, 6 * u); c.fill();
    }
    oMark(c, qx, qy, mr * (1 + 0.25 * (1 - E.outBack(seg(t, O_AT, O_AT + 0.25)))), seg(t, O_AT, O_AT + 0.22));
    hop(2, 1, JUMP2);
  },
});
