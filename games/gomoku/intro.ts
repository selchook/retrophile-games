// Five in a Row's boot intro (src/core/intro-kit.ts `sceneIntro`): the kaya board under a paper
// lantern in the dark wooden room. Stones drop in turn, black builds an open four, white blocks one
// end, the aiming ring settles on the other and the fifth black stone lands; a gold glow runs along
// the five with a burst of sparks before the logo lands. Canvas only, the stones from theme.ts.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { stone } from './theme';

const N = 15;
const STAR = [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]];
/** Stones on the board from the start: [col, row, white]. */
const START: Array<[number, number, boolean]> = [
  [5, 9, false], [6, 8, false], [4, 8, true], [7, 10, true], [6, 6, true], [8, 9, false], [9, 7, true], [5, 7, false], [3, 9, true],
];
/** The moves of the beat: [col, row, white, time]. */
const MOVES: Array<[number, number, boolean, number]> = [
  [8, 6, false, 1.05], [10, 8, true, 1.38], [7, 7, false, 1.7], [4, 10, true, 2.02], [9, 5, false, 2.42],
];
const WIN_AT = 2.6;
/** The camera's zoom on the play and the point it leans toward (board coordinates). */
const ZOOM = 1.3, FOCUS = [6.8, 7.6];
const FIVE: Array<[number, number]> = [[5, 9], [6, 8], [7, 7], [8, 6], [9, 5]];

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

// sprites painted once per size (device px)
const stoneCache = new Map<string, HTMLCanvasElement>();
function stoneSprite(r: number, white: boolean): HTMLCanvasElement {
  const key = `${Math.round(r)}|${white}`;
  let cv = stoneCache.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = cv.height = Math.ceil(r * 3);
    stone(cv.getContext('2d')!, r * 1.4, r * 1.4, r, white);
    stoneCache.set(key, cv);
  }
  return cv;
}
let boardCache: { key: string; cv: HTMLCanvasElement } | null = null;
/** The kaya board, its grain, the ink grid and the star points, `size` device px square. */
function boardSprite(size: number): HTMLCanvasElement {
  const key = String(Math.round(size));
  if (boardCache?.key === key) return boardCache.cv;
  const cv = document.createElement('canvas');
  cv.width = cv.height = Math.round(size);
  const c = cv.getContext('2d')!;
  const s = size, rad = s * 0.02;
  const g = c.createLinearGradient(0, 0, s, s);
  g.addColorStop(0, '#ebbc72'); g.addColorStop(0.5, '#d9a55a'); g.addColorStop(1, '#c48d44');
  c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, s, s, rad); c.fill();
  const r = introRng(11);
  c.save(); c.beginPath(); c.roundRect(0, 0, s, s, rad); c.clip();
  for (let i = 0; i < 46; i++) {
    const y0 = r() * s;
    c.strokeStyle = r() < 0.75 ? `rgba(140,90,30,${0.1 + r() * 0.12})` : `rgba(255,235,190,${0.08 + r() * 0.1})`;
    c.lineWidth = (0.8 + r() * 1.6) * s / 600;
    c.beginPath();
    for (let x = -4; x <= s + 4; x += s / 70) { const y = y0 + Math.sin(x * 12 / s + i * 0.7) * s * 0.005; if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); }
    c.stroke();
  }
  c.restore();
  c.lineWidth = Math.max(1, s * 0.004); c.strokeStyle = '#5a3a16';
  c.beginPath(); c.roundRect(c.lineWidth / 2, c.lineWidth / 2, s - c.lineWidth, s - c.lineWidth, rad); c.stroke();
  const gap = s / (N + 0.6), b0 = (s - gap * (N - 1)) / 2;
  c.strokeStyle = 'rgba(48,28,10,0.88)'; c.lineWidth = Math.max(1, s * 0.0022);
  for (let k = 0; k < N; k++) {
    c.beginPath(); c.moveTo(b0 + k * gap, b0); c.lineTo(b0 + k * gap, b0 + (N - 1) * gap); c.stroke();
    c.beginPath(); c.moveTo(b0, b0 + k * gap); c.lineTo(b0 + (N - 1) * gap, b0 + k * gap); c.stroke();
  }
  c.lineWidth = Math.max(1.5, s * 0.0045);
  c.strokeRect(b0, b0, gap * (N - 1), gap * (N - 1));
  c.fillStyle = 'rgba(48,28,10,0.95)';
  for (const [x, y] of STAR) { c.beginPath(); c.arc(b0 + x * gap, b0 + y * gap, gap * 0.1, 0, Math.PI * 2); c.fill(); }
  boardCache = { key, cv };
  return cv;
}

/** A paper lantern: a glowing cream oval with red caps and ribs, on a cord from the top. */
function lantern(c: CanvasRenderingContext2D, x: number, y: number, r: number, flick: number, i: number): void {
  c.strokeStyle = 'rgba(30,18,8,0.9)'; c.lineWidth = Math.max(1, r * 0.05);
  c.beginPath(); c.moveTo(x, -10); c.lineTo(x, y - r * 1.1); c.stroke();
  const halo = c.createRadialGradient(x, y, r * 0.3, x, y, r * 3.2 * flick);
  halo.addColorStop(0, 'rgba(255,190,110,0.32)'); halo.addColorStop(1, 'rgba(255,190,110,0)');
  c.fillStyle = halo; c.fillRect(x - r * 3.4, y - r * 3.4, r * 6.8, r * 6.8);
  const body = c.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.1, x, y, r * 1.1);
  body.addColorStop(0, '#fff4d8'); body.addColorStop(0.6, i ? '#ffb46a' : '#ffa060'); body.addColorStop(1, '#c8362b');
  c.fillStyle = body;
  c.beginPath(); c.ellipse(x, y, r * 0.82, r, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(160,40,30,0.5)'; c.lineWidth = Math.max(1, r * 0.035);
  for (let k = -2; k <= 2; k++) { c.beginPath(); c.ellipse(x, y, Math.abs(k) * r * 0.2 + 0.5, r * 0.98, 0, 0, Math.PI * 2); c.stroke(); }
  c.fillStyle = '#2a1608';
  c.fillRect(x - r * 0.42, y - r * 1.08, r * 0.84, r * 0.18);
  c.fillRect(x - r * 0.42, y + r * 0.9, r * 0.84, r * 0.18);
  c.strokeStyle = '#c8362b'; c.lineWidth = Math.max(1, r * 0.06);
  c.beginPath(); c.moveTo(x, y + r * 1.08); c.lineTo(x, y + r * 1.5); c.stroke();
}

export const GOMOKU_INTRO = sceneIntro({
  background: '#120a05',
  dimColor: '12,7,3',
  scene(c, t, w, h, u, kit) {
    const land = w > h;
    // the room: dark stained planks and the lantern's warm pool of light
    c.fillStyle = '#1c140c'; c.fillRect(-20, -20, w + 40, h + 40);
    const pw = 120 * u;
    for (let x = -((t * 4 * u) % pw), k = 0; x < w + pw; x += pw, k++) {
      c.fillStyle = k % 2 ? 'rgba(60,38,20,0.35)' : 'rgba(30,18,8,0.35)';
      c.fillRect(x, 0, pw - 3 * u, h);
    }
    const S = land ? Math.min(h * 0.86, 640 * u) : Math.min(w * 0.92, 660 * u);
    const cx = w / 2, cy = land ? h * 0.48 : Math.min(h * 0.45, (h - 170 * u) / 2 + 20 * u);
    const flick = 1 + 0.03 * Math.sin(t * 7) + 0.02 * Math.sin(t * 13);
    const glow = c.createRadialGradient(cx, cy - S * 0.2, S * 0.1, cx, cy, S * 0.95 * flick);
    glow.addColorStop(0, 'rgba(255,196,120,0.34)'); glow.addColorStop(1, 'rgba(255,196,120,0)');
    c.fillStyle = glow; c.fillRect(-20, -20, w + 40, h + 40);
    // the board rises a little into place under the opening dark
    const rise = E.out(seg(t, 0.1, 1.0));
    const by = cy + (1 - rise) * 30 * u;
    // paper lanterns hanging over the table, swaying a little
    const lr = 46 * u;
    const lant = land
      ? [[cx - S / 2 - 170 * u, h * 0.3], [cx + S / 2 + 170 * u, h * 0.24]]
      : [[cx - 190 * u, Math.max(150 * u, cy - S / 2 - 170 * u)], [cx + 190 * u, Math.max(120 * u, cy - S / 2 - 210 * u)]];
    lant.forEach(([lx, ly], i) => lantern(c, lx + Math.sin(t * 1.3 + i * 2) * 6 * u, ly, lr, flick, i));
    // the camera leans in on the play as the moves start
    const z = 1 + ((land ? ZOOM : 1.18) - 1) * E.inOut(seg(t, 0.9, 2.1));
    const fdx = (FOCUS[0] - 7) * (S / (N + 0.6)), fdy = (FOCUS[1] - 7) * (S / (N + 0.6));
    const zk = E.inOut(seg(t, 0.9, 2.1));
    c.save();
    c.translate(cx, by); c.scale(z, z); c.translate(-cx - fdx * zk, -by - fdy * zk);
    const dpr = kit.dpr * ZOOM;
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.beginPath(); c.roundRect(cx - S / 2 + 8 * u, by - S / 2 + 14 * u, S, S, S * 0.02); c.fill();
    c.fillStyle = '#7a4e1e';
    c.beginPath(); c.roundRect(cx - S / 2, by - S / 2 + 6 * u, S, S, S * 0.02); c.fill();
    c.drawImage(boardSprite(S * dpr), cx - S / 2, by - S / 2, S, S);
    const gap = S / (N + 0.6), b0x = cx - gap * (N - 1) / 2, b0y = by - gap * (N - 1) / 2;
    const px = (col: number) => b0x + col * gap, py = (row: number) => b0y + row * gap;
    const rs = gap * 0.45;
    const put = (col: number, row: number, white: boolean, scale = 1, alpha = 1) => {
      const sp = stoneSprite(rs * dpr, white), k = scale / dpr;
      c.globalAlpha = alpha;
      c.drawImage(sp, px(col) - rs * 1.4 * scale, py(row) - rs * 1.4 * scale, sp.width * k, sp.height * k);
      c.globalAlpha = 1;
    };
    for (const [col, row, white] of START) put(col, row, white);
    // the moves: each stone drops in from a little above, larger, with a soft landing
    let last: [number, number] | null = null;
    for (const [col, row, white, at] of MOVES) {
      const p = seg(t, at, at + 0.2);
      if (p <= 0) continue;
      const sc = lerp(1.45, 1, E.outBack(p));
      put(col, row, white, sc, Math.min(1, p * 3));
      if (p >= 1) last = [col, row];
      // the click: a small ring spreading from the stone as it lands
      const q = seg(t, at + 0.16, at + 0.5);
      if (q > 0 && q < 1) {
        c.strokeStyle = `rgba(255,236,190,${0.7 * (1 - q)})`; c.lineWidth = 2 * u;
        c.beginPath(); c.arc(px(col), py(row), rs * (1 + q * 1.2), 0, Math.PI * 2); c.stroke();
      }
    }
    // the aiming ring hovers over the last point before the winning stone (the game's tap-to-aim)
    const fin = MOVES[MOVES.length - 1];
    const aim = seg(t, fin[3] - 0.4, fin[3]);
    if (aim > 0 && t < fin[3] + 0.05) {
      const pul = 1 + 0.08 * Math.sin(t * 22);
      put(fin[0], fin[1], false, 1, 0.38 * aim);
      c.strokeStyle = `rgba(200,54,43,${0.9 * aim})`; c.lineWidth = 3 * u;
      c.beginPath(); c.arc(px(fin[0]), py(fin[1]), rs * 1.35 * pul, 0, Math.PI * 2); c.stroke();
    }
    // the last-move mark
    if (last && t < WIN_AT) {
      c.fillStyle = '#c8362b';
      c.beginPath(); c.arc(px(last[0]), py(last[1]), rs * 0.22, 0, Math.PI * 2); c.fill();
    }
    // the win: a gold glow drawn along the five, then sparks
    const wl = seg(t, WIN_AT, WIN_AT + 0.35);
    if (wl <= 0) c.restore();
    else {
      const [a0, a1] = [FIVE[0], FIVE[FIVE.length - 1]];
      const x0 = px(a0[0]), y0 = py(a0[1]);
      const x1 = lerp(x0, px(a1[0]), E.out(wl)), y1 = lerp(y0, py(a1[1]), E.out(wl));
      const pulse = 0.9 + 0.1 * Math.sin(t * 9);
      c.lineCap = 'round';
      c.strokeStyle = `rgba(255,207,106,${0.5 * pulse})`; c.lineWidth = rs * 2.6;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      c.strokeStyle = `rgba(255,240,180,${0.8 * pulse})`; c.lineWidth = rs * 0.5;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      for (const [k, [col, row]] of FIVE.entries()) {
        const on = seg(t, WIN_AT + k * 0.06, WIN_AT + k * 0.06 + 0.2);
        if (on <= 0) continue;
        c.strokeStyle = `rgba(255,214,110,${0.95 * pulse})`; c.lineWidth = rs * 0.28;
        c.beginPath(); c.arc(px(col), py(row), rs * (1.15 + 0.25 * (1 - on)), 0, Math.PI * 2); c.stroke();
        put(col, row, false, 1 + 0.12 * Math.sin(Math.PI * on) + 0.04 * Math.sin(t * 9 + col));
      }
      const sp = t - WIN_AT - 0.2;
      if (sp > 0 && sp < 1.1) {
        const r = introRng(9);
        for (let i = 0; i < 34; i++) {
          const s0 = FIVE[i % 5], a = r() * Math.PI * 2, v = (70 + r() * 220) * u, life = 0.6 + r() * 0.5;
          if (sp > life) continue;
          const f = 1 - sp / life;
          c.fillStyle = i % 3 ? `rgba(255,214,110,${f})` : `rgba(255,255,255,${f})`;
          const x = px(s0[0]) + Math.cos(a) * v * sp, y = py(s0[1]) + Math.sin(a) * v * sp + 90 * u * sp * sp;
          const q = Math.max(1.5, 4 * u * f);
          c.beginPath(); c.moveTo(x, y - q * 1.6); c.lineTo(x + q * 0.6, y); c.lineTo(x, y + q * 1.6); c.lineTo(x - q * 0.6, y); c.closePath(); c.fill();
        }
      }
      c.restore();
      const fl = 1 - seg(t, WIN_AT, WIN_AT + 0.3);
      if (fl > 0) { c.fillStyle = `rgba(255,236,190,${0.25 * fl})`; c.fillRect(-20, -20, w + 40, h + 40); }
    }
  },
});
