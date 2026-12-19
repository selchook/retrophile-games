// Four in a Row's boot intro (src/core/intro-kit.ts `sceneIntro`): the blue toy board in its
// toy-box room, a game nearly done. Yellow drops a chip, the red chip slides over the board, falls
// into the gap with a bounce and completes a diagonal four, which lights up in a glowing line with
// a burst of sparkles and confetti; then the logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { chip } from './theme';

const RED = 0xe8352a, YELLOW = 0xffd23f;
const COLS = 7, ROWS = 6;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

// the board before the intro's two moves: [col, row (0 = top), red?]
const PLACED: [number, number, boolean][] = [
  [0, 5, false], [1, 5, true], [2, 5, false], [2, 4, true], [3, 5, false], [3, 4, false], [3, 3, true],
  [4, 5, true], [4, 4, false], [5, 5, true], [5, 4, false], [6, 5, false], [1, 4, false],
];
const Y_DROP = { col: 4, row: 3, t0: 1.15, t1: 1.45 };
const R_DROP = { col: 4, row: 2, t0: 2.05, t1: 2.35 };
const WIN: [number, number][] = [[1, 5], [2, 4], [3, 3], [4, 2]];
const WIN_AT = 2.5;

/** A fall with two small bounces at the bottom. */
function bounce(p: number): number {
  if (p < 0.7) { const q = p / 0.7; return q * q; }
  if (p < 0.88) { const q = (p - 0.79) / 0.09; return 1 - 0.07 * (1 - q * q); }
  const q = (p - 0.94) / 0.06; return 1 - 0.02 * (1 - Math.min(1, q * q));
}

// cached chips and boards (the chip painter casts a soft shadow, so it is painted once per size)
const chips = new Map<string, HTMLCanvasElement>();
function chipSprite(r: number, col: number): HTMLCanvasElement {
  const key = `${Math.round(r * 4)}|${col}`;
  let cv = chips.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    const s = Math.ceil(r * 2.8);
    cv.width = s; cv.height = s;
    chip(cv.getContext('2d')!, s / 2, s / 2, r, col);
    chips.set(key, cv);
  }
  return cv;
}
const drawChip = (c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number) => {
  const cv = chipSprite(r, col);
  c.drawImage(cv, x - cv.width / 2, y - cv.width / 2);
};

let boardCv: HTMLCanvasElement | null = null, boardKey = '';
/** The blue frame with its holes cut through (chips are drawn behind it, so they fall inside). */
function boardSprite(cell: number, pad: number): HTMLCanvasElement {
  const key = `${Math.round(cell * 10)}|${Math.round(pad * 10)}`;
  if (boardCv && boardKey === key) return boardCv;
  const bw = COLS * cell + pad * 2, bh = ROWS * cell + pad * 2;
  const cv = boardCv ?? document.createElement('canvas');
  cv.width = Math.ceil(bw); cv.height = Math.ceil(bh);
  const c = cv.getContext('2d')!;
  c.clearRect(0, 0, cv.width, cv.height);
  const g = c.createLinearGradient(0, 0, 0, bh);
  g.addColorStop(0, '#3b6cf0'); g.addColorStop(0.55, '#2456d6'); g.addColorStop(1, '#1b45b8');
  c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, bw, bh, pad * 1.2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.roundRect(pad * 0.6, pad * 0.25, bw - pad * 1.2, pad * 0.35, pad * 0.2); c.fill();
  c.lineWidth = Math.max(2, pad * 0.22); c.strokeStyle = '#0b1f66';
  c.beginPath(); c.roundRect(1, 1, bw - 2, bh - 2, pad * 1.2); c.stroke();
  const r = cell * 0.4;
  for (let col = 0; col < COLS; col++) for (let row = 0; row < ROWS; row++) {
    const x = pad + (col + 0.5) * cell, y = pad + (row + 0.5) * cell;
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.globalCompositeOperation = 'source-over';
    c.lineWidth = Math.max(1.5, r * 0.16); c.strokeStyle = '#0b1f66';
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
    c.lineWidth = Math.max(1, r * 0.09); c.strokeStyle = 'rgba(150,185,255,0.6)';
    c.beginPath(); c.arc(x, y, r * 1.16, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
  }
  boardCv = cv; boardKey = key;
  return cv;
}

export const C4_INTRO = sceneIntro({
  background: '#0b1438',
  dimColor: '6,10,30',
  scene(c, t, w, h, u) {
    const land = w > h, cx = w / 2;
    // the toy-box room: a deep blue wall with a soft lamp light and a polka-dot wallpaper
    const wall = c.createLinearGradient(0, 0, 0, h);
    wall.addColorStop(0, '#0b1438'); wall.addColorStop(0.7, '#14246a'); wall.addColorStop(1, '#0d1846');
    c.fillStyle = wall; c.fillRect(-20, -20, w + 40, h + 40);
    const lamp = c.createRadialGradient(cx, h * 0.38, 0, cx, h * 0.38, Math.max(w, h) * 0.55);
    lamp.addColorStop(0, 'rgba(255,220,140,0.22)'); lamp.addColorStop(1, 'rgba(255,220,140,0)');
    c.fillStyle = lamp; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(120,160,255,0.09)';
    const step = 64 * u;
    for (let y = step / 2; y < h; y += step) for (let x = ((y / step) % 2) * step / 2; x < w + step; x += step) {
      c.beginPath(); c.arc(x, y, 7 * u, 0, Math.PI * 2); c.fill();
    }
    // the table top under the board
    const cell = land ? Math.min(66 * u, (h - 250 * u) / 6.9) : Math.min(92 * u, (w - 60 * u) / 7.4);
    const pad = cell * 0.28;
    const bw = COLS * cell + pad * 2, bh = ROWS * cell + pad * 2;
    const bx = cx - bw / 2, by = land ? 115 * u : h * 0.43 - bh / 2;
    const tableY = by + bh + cell * 0.25;
    c.fillStyle = '#2a1a3a'; c.fillRect(-20, tableY, w + 40, h - tableY + 20);
    c.fillStyle = '#4a2f5c'; c.fillRect(-20, tableY, w + 40, 6 * u);
    // the board's feet and their shadow
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath(); c.ellipse(cx, tableY + 4 * u, bw * 0.56, 12 * u, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1b45b8';
    for (const fx of [bx - pad * 0.6, bx + bw - pad * 1.4]) { c.beginPath(); c.roundRect(fx, by + bh - pad, pad * 2, tableY - by - bh + pad + 4 * u, pad * 0.4); c.fill(); }

    const r = cell * 0.4;
    // spare chips stacked on the table, beside the board (landscape) or under it (portrait)
    const stacks: [number, number, number, number][] = land
      ? [[bx - 110 * u, tableY + 16 * u, RED, 5], [bx + bw + 110 * u, tableY + 16 * u, YELLOW, 4]]
      : [[cx - 150 * u, tableY + 150 * u, RED, 5], [cx + 150 * u, tableY + 150 * u, YELLOW, 4], [cx, tableY + 210 * u, RED, 2]];
    for (const [sx, sy, col, n] of stacks) {
      for (let i = 0; i < n; i++) {
        c.save(); c.translate(sx, sy - i * r * 0.32); c.scale(1, 0.42);
        drawChip(c, 0, 0, r * 1.05, col);
        c.restore();
      }
    }
    const hole = (col: number, row: number): [number, number] => [bx + pad + (col + 0.5) * cell, by + pad + (row + 0.5) * cell];
    // the chips already in, then the two moves falling behind the frame
    for (const [col, row, red] of PLACED) { const [x, y] = hole(col, row); drawChip(c, x, y, r, red ? RED : YELLOW); }
    const fall = (d: typeof Y_DROP): number => {
      const [, ty] = hole(d.col, d.row);
      return lerp(by - cell * 0.75, ty, bounce(seg(t, d.t0, d.t1)));
    };
    // yellow's move: its chip appears over the column and drops
    if (t > Y_DROP.t0 - 0.25) {
      const [x] = hole(Y_DROP.col, 0);
      c.globalAlpha = Math.min(1, seg(t, Y_DROP.t0 - 0.25, Y_DROP.t0) * 2);
      drawChip(c, x, fall(Y_DROP), r, YELLOW);
      c.globalAlpha = 1;
    }
    const hoverX = (): number => {
      const [x0] = hole(1, 0), [x1] = hole(R_DROP.col, 0);
      return lerp(x0, x1, E.inOut(seg(t, 1.55, 1.95)));
    };
    const redFalling = t >= R_DROP.t0;
    if (redFalling) drawChip(c, hoverX(), fall(R_DROP), r, RED);
    c.drawImage(boardSprite(cell, pad), bx, by);
    // the red chip hovering over the board, stepping across to its column
    if (!redFalling) {
      const a = E.out(seg(t, 1.35, 1.6));
      if (a > 0) {
        const bob = Math.sin(t * 7) * 3 * u;
        const lift = 6 * u * E.out(seg(t, 1.9, 2.05));
        c.globalAlpha = a;
        drawChip(c, hoverX(), by - cell * 0.75 + bob - lift, r * 1.04, RED);
        c.globalAlpha = 1;
      }
    }
    // a small jolt of the board when each chip lands
    for (const d of [Y_DROP, R_DROP]) {
      const s = seg(t, d.t1 - 0.12, d.t1 + 0.1);
      if (s > 0 && s < 1) {
        const [x, y] = hole(d.col, d.row);
        c.strokeStyle = `rgba(255,255,255,${0.5 * (1 - s)})`; c.lineWidth = 3 * u;
        c.beginPath(); c.arc(x, y, r * (1 + s * 0.6), 0, Math.PI * 2); c.stroke();
      }
    }
    // the four lights up: rings pulse on its chips one after another and a glowing line joins them
    const wp = seg(t, WIN_AT, WIN_AT + 0.4);
    if (wp > 0) {
      const pulse = 0.7 + 0.3 * Math.sin((t - WIN_AT) * 9);
      WIN.forEach(([col, row], i) => {
        const on = seg(t, WIN_AT + i * 0.08, WIN_AT + i * 0.08 + 0.2);
        if (on <= 0) return;
        const [x, y] = hole(col, row);
        c.strokeStyle = `rgba(255,236,150,${on * pulse})`; c.lineWidth = 4 * u;
        c.beginPath(); c.arc(x, y, r * (1.05 + 0.1 * (1 - on)), 0, Math.PI * 2); c.stroke();
      });
      const [x0, y0] = hole(...WIN[0]), [x1, y1] = hole(...WIN[3]);
      const lp = E.out(seg(t, WIN_AT + 0.2, WIN_AT + 0.55));
      c.lineCap = 'round';
      for (const [lw, col] of [[16 * u, `rgba(255,220,120,${0.35 * pulse})`], [6 * u, 'rgba(255,255,255,0.9)']] as const) {
        c.strokeStyle = col; c.lineWidth = lw;
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(lerp(x0, x1, lp), lerp(y0, y1, lp)); c.stroke();
      }
      c.lineCap = 'butt';
      // the flash of the win, then sparkles and confetti from the line
      const fl = 1 - seg(t, WIN_AT + 0.45, WIN_AT + 0.8);
      if (lp >= 1 && fl > 0) {
        c.fillStyle = `rgba(255,250,220,${0.35 * fl})`; c.fillRect(bx, by, bw, bh);
      }
      const s = t - (WIN_AT + 0.45);
      if (s > 0) {
        const rr = introRng(44);
        const cols = ['#ffd23f', '#e8352a', '#3ee6ff', '#ffffff', '#7dff8a', '#ff8fc8'];
        for (let i = 0; i < 46; i++) {
          const k = rr(), a = -Math.PI / 2 + (rr() - 0.5) * 2.6, v = (220 + rr() * 380) * u;
          const x = lerp(x0, x1, k) + Math.cos(a) * v * s, y = lerp(y0, y1, k) + Math.sin(a) * v * s + 420 * u * s * s;
          if (y > h) continue;
          c.save(); c.translate(x, y); c.rotate(s * (4 + rr() * 6) * (i % 2 ? 1 : -1));
          c.fillStyle = cols[i % cols.length];
          if (i % 3 === 0) { const q = 9 * u * (1 + 0.4 * Math.sin(t * 12 + i)); c.beginPath(); c.moveTo(0, -q); c.lineTo(q * 0.35, 0); c.lineTo(0, q); c.lineTo(-q * 0.35, 0); c.closePath(); c.fill(); }
          else c.fillRect(-7 * u, -4 * u, 14 * u, 8 * u);
          c.restore();
        }
      }
    }
  },
});
