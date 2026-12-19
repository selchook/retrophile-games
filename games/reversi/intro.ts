// Reversi's boot intro (src/core/intro-kit.ts `sceneIntro`): the games club's walnut board on
// green felt under a warm lamp, mid-game. A brass cursor weighs two squares, a black disc drops on
// the second and six white discs turn over in waves along three lines, the board shakes and brass
// sparks fly; then the Reversi logo lands. The theme's own disc painter, canvas only.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { disc } from './theme';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

// the position: b black, w white, X where black plays
const BOARD = [
  '........',
  '...w....',
  '..wwb...',
  '.bwwbw..',
  '.wwbwb..',
  '.Xwwwb..',
  '....w...',
  '........',
];
const MOVE: [number, number] = [5, 1];
const LANDS = 1.42;                      // the disc lands
const FLIP0 = 1.6, FLIP_STEP = 0.16;     // the first wave of flips and the gap between waves

// the discs, painted once per size with their soft shadow
const sprites = new Map<string, HTMLCanvasElement>();
function discSprite(r: number, white: boolean, dpr: number): HTMLCanvasElement {
  const key = `${white}|${Math.round(r * dpr)}`;
  const hit = sprites.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = cv.height = Math.ceil(r * 2.8 * dpr);
  const c = cv.getContext('2d')!;
  c.scale(dpr, dpr);
  disc(c, r * 1.4, r * 1.4, r, white);
  sprites.set(key, cv);
  return cv;
}

export const REVERSI_INTRO = sceneIntro({
  background: '#08170f',
  dimColor: '6,14,9',
  scene(c, t, w, h, u, kit) {
    const land = w > h, cx = w / 2;
    // the club room: deep green with faint diamonds and the lamp's warm pool
    c.fillStyle = '#0b1d13'; c.fillRect(-20, -20, w + 40, h + 40);
    c.fillStyle = 'rgba(255,255,255,0.025)';
    const dd = 46 * u;
    for (let y = 0, k = 0; y < h + dd; y += dd, k++) for (let x = (k % 2) * dd / 2; x < w + dd; x += dd) {
      c.beginPath(); c.moveTo(x, y - dd * 0.3); c.lineTo(x + dd * 0.3, y); c.lineTo(x, y + dd * 0.3); c.lineTo(x - dd * 0.3, y); c.fill();
    }
    const cell = (land ? 58 : 78) * u, n = 8, side = cell * n;
    const by = h * (land ? 0.44 : 0.42);
    const lamp = c.createRadialGradient(cx, by - side * 0.3, 0, cx, by, Math.max(w, h) * 0.6);
    lamp.addColorStop(0, 'rgba(255,200,120,0.28)'); lamp.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = lamp; c.fillRect(0, 0, w, h);

    // the move shakes the board a little
    const shake = seg(t, FLIP0, FLIP0 + 0.5);
    const jig = shake > 0 && shake < 1 ? Math.sin(shake * 40) * (1 - shake) * 5 * u : 0;
    c.save();
    c.translate(jig, jig * 0.4);
    const x0 = cx - side / 2, y0 = by - side / 2;
    const fr = 22 * u;
    // the walnut frame with its grain and brass corner caps
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.roundRect(x0 - fr + 5 * u, y0 - fr + 12 * u, side + fr * 2, side + fr * 2, 14 * u); c.fill();
    const wood = c.createLinearGradient(0, y0 - fr, 0, y0 + side + fr);
    wood.addColorStop(0, '#7a4a22'); wood.addColorStop(1, '#4e2a10');
    c.fillStyle = wood; c.beginPath(); c.roundRect(x0 - fr, y0 - fr, side + fr * 2, side + fr * 2, 14 * u); c.fill();
    c.strokeStyle = 'rgba(30,14,4,0.35)'; c.lineWidth = 1.5 * u;
    const gr = introRng(3);
    for (let k = 0; k < 14; k++) {
      const yy = y0 - fr + gr() * (side + fr * 2);
      c.beginPath(); c.moveTo(x0 - fr, yy); c.bezierCurveTo(x0 + side * 0.3, yy + 6 * u, x0 + side * 0.7, yy - 6 * u, x0 + side + fr, yy + 2 * u); c.stroke();
    }
    // the felt with its fibres and a lit middle
    const felt = c.createRadialGradient(cx, by - side * 0.2, side * 0.1, cx, by, side * 0.8);
    felt.addColorStop(0, '#2aa05c'); felt.addColorStop(1, '#16683a');
    c.fillStyle = felt; c.fillRect(x0, y0, side, side);
    c.strokeStyle = 'rgba(8,40,20,0.85)'; c.lineWidth = Math.max(1.5, 2 * u);
    for (let k = 0; k <= n; k++) {
      c.beginPath(); c.moveTo(x0 + k * cell, y0); c.lineTo(x0 + k * cell, y0 + side); c.stroke();
      c.beginPath(); c.moveTo(x0, y0 + k * cell); c.lineTo(x0 + side, y0 + k * cell); c.stroke();
    }
    c.fillStyle = 'rgba(8,40,20,0.95)';
    for (const [a, b] of [[2, 2], [6, 2], [2, 6], [6, 6]]) { c.beginPath(); c.arc(x0 + a * cell, y0 + b * cell, 4 * u, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#d9a441';
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const qx = x0 - fr + a * (side + fr), qy = y0 - fr + b * (side + fr);
      c.beginPath(); c.arc(qx + fr / 2, qy + fr / 2, fr * 0.34, 0, Math.PI * 2); c.fill();
    }

    const R = cell * 0.4;
    const centre = (row: number, col: number) => ({ x: x0 + col * cell + cell / 2, y: y0 + row * cell + cell / 2 });
    // the brass cursor weighs a square, then settles on the move
    const cur = seg(t, 0.85, 1.0);
    if (t < LANDS + 0.1) {
      const from = centre(2, 5), to = centre(MOVE[0], MOVE[1]);
      const mid = centre(6, 5);
      const p1 = E.inOut(seg(t, 0.85, 1.02)), p2 = E.inOut(seg(t, 1.06, 1.22));
      const qx = lerp(lerp(from.x, mid.x, p1), to.x, p2), qy = lerp(lerp(from.y, mid.y, p1), to.y, p2);
      c.globalAlpha = Math.min(1, cur * 3) * (0.75 + 0.25 * Math.sin(t * 14));
      c.strokeStyle = '#ffd23f'; c.lineWidth = 4 * u;
      c.strokeRect(qx - cell / 2 + 3 * u, qy - cell / 2 + 3 * u, cell - 6 * u, cell - 6 * u);
      c.globalAlpha = 1;
    }
    const black = discSprite(R, false, kit.dpr), white = discSprite(R, true, kit.dpr);
    const dw = black.width / kit.dpr;
    for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) {
      const ch = BOARD[row][col];
      if (ch === '.') continue;
      const { x, y } = centre(row, col);
      if (ch === 'X') {
        // the new disc drops in from above and settles
        const d = seg(t, LANDS - 0.3, LANDS);
        if (d <= 0) continue;
        const sc = lerp(1.6, 1, E.out(d)) * (1 + 0.1 * Math.sin(Math.PI * seg(t, LANDS, LANDS + 0.15)));
        c.globalAlpha = Math.min(1, d * 2);
        c.drawImage(black, x - dw * sc / 2, y - dw * sc / 2 - (1 - d) * 30 * u, dw * sc, dw * sc);
        c.globalAlpha = 1;
        continue;
      }
      // a white disc on one of the move's lines turns over in its wave
      const dr = row - MOVE[0], dc = col - MOVE[1];
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      const onLine = ch === 'w' && (dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc)) && flips(row, col);
      let f = 0;
      if (onLine) f = seg(t, FLIP0 + (dist - 1) * FLIP_STEP, FLIP0 + (dist - 1) * FLIP_STEP + 0.24);
      const sx = Math.abs(Math.cos(Math.PI * f)), lift = Math.sin(Math.PI * f);
      const img = ch === 'b' || f >= 0.5 ? black : white;
      c.drawImage(img, x - dw * sx / 2, y - dw / 2 - lift * 12 * u, dw * sx, dw);
      // a brass spark ring where a disc has turned
      const ring = onLine ? seg(t, FLIP0 + (dist - 1) * FLIP_STEP + 0.12, FLIP0 + (dist - 1) * FLIP_STEP + 0.5) : 0;
      if (ring > 0 && ring < 1) {
        c.strokeStyle = `rgba(255,210,63,${0.9 * (1 - ring)})`; c.lineWidth = 3 * u;
        c.beginPath(); c.arc(x, y, R * (1 + 0.8 * E.out(ring)), 0, Math.PI * 2); c.stroke();
      }
    }
    // the landing ring
    const land0 = seg(t, LANDS, LANDS + 0.4);
    if (land0 > 0 && land0 < 1) {
      const { x, y } = centre(MOVE[0], MOVE[1]);
      c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - land0)})`; c.lineWidth = 4 * u;
      c.beginPath(); c.arc(x, y, R * (1 + 1.2 * E.out(land0)), 0, Math.PI * 2); c.stroke();
    }
    c.restore();

    // brass and ivory sparks thrown off each disc as it turns
    for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) {
      if (BOARD[row][col] !== 'w' || !flips(row, col)) continue;
      const dist = Math.max(Math.abs(row - MOVE[0]), Math.abs(col - MOVE[1]));
      const t0 = FLIP0 + (dist - 1) * FLIP_STEP + 0.12, s = t - t0;
      if (s <= 0) continue;
      const o = centre(row, col), r = introRng(row * 8 + col + 1);
      for (let k = 0; k < 9; k++) {
        const a = r() * Math.PI * 2, v = (120 + r() * 260) * u, life = 0.5 + r() * 0.5;
        if (s > life) continue;
        const q = s / life;
        c.globalAlpha = 1 - q;
        c.fillStyle = k % 2 ? '#ffd23f' : '#f3efe2';
        const sz = (k % 3 ? 7 : 10) * u;
        c.save();
        c.translate(o.x + jig + Math.cos(a) * v * s, o.y + Math.sin(a) * v * s + 200 * u * s * s);
        c.rotate(s * 8 + k);
        c.fillRect(-sz / 2, -sz / 4, sz, sz / 2);
        c.restore();
      }
      c.globalAlpha = 1;
    }

    // the count: a stack of black discs and a stack of white ones beside the board (under it on
    // a phone); each turned disc hops from the white stack to the black
    let turned = 0;
    for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) {
      if (BOARD[row][col] !== 'w' || !flips(row, col)) continue;
      const dist = Math.max(Math.abs(row - MOVE[0]), Math.abs(col - MOVE[1]));
      if (t > FLIP0 + (dist - 1) * FLIP_STEP + 0.12) turned++;
    }
    const placed = t > LANDS ? 1 : 0;
    const blacks = 6 + placed + turned, whites = 13 - turned;
    const sw = cell * 0.95, sth = 8 * u * (land ? 1 : 1.1);
    const stackAt = land
      ? [{ x: x0 - fr - (cx - side / 2 - fr) / 2, y: by + side * 0.32 }, { x: x0 + side + fr + (cx - side / 2 - fr) / 2, y: by + side * 0.32 }]
      : [{ x: cx - side * 0.22, y: y0 + side + fr + 150 * u }, { x: cx + side * 0.22, y: y0 + side + fr + 150 * u }];
    ([[blacks, false], [whites, true]] as const).forEach(([count, wh], i) => {
      const { x, y } = stackAt[i];
      // the walnut tray the stack stands in
      c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(x, y + 6 * u, sw * 0.8, sw * 0.26, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#5a3114'; c.beginPath(); c.ellipse(x, y, sw * 0.75, sw * 0.24, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#d9a441'; c.lineWidth = 2 * u; c.stroke();
      for (let k = 0; k < count; k++) {
        const yy = y - k * sth;
        const top = k === count - 1;
        const hop = top && t > LANDS ? Math.sin(Math.PI * seg(t, LANDS + 0.2 + turned * 0.01, LANDS + 0.45)) : 0;
        c.fillStyle = wh ? '#cfc9bb' : '#0c0c0e';
        c.beginPath(); c.ellipse(x, yy - hop * 6 * u, sw / 2, sw * 0.16, 0, 0, Math.PI); c.lineTo(x - sw / 2, yy - sth - hop * 6 * u); c.ellipse(x, yy - sth - hop * 6 * u, sw / 2, sw * 0.16, 0, Math.PI, 0, true); c.closePath(); c.fill();
        c.fillStyle = wh ? '#f1ede2' : '#34343a';
        c.beginPath(); c.ellipse(x, yy - sth - hop * 6 * u, sw / 2, sw * 0.16, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = wh ? 'rgba(120,110,90,0.6)' : 'rgba(255,255,255,0.18)'; c.lineWidth = 1.2 * u; c.stroke();
      }
    });
  },
});

/** Whether the white disc at (row, col) lies between the move and a black disc on its line. */
function flips(row: number, col: number): boolean {
  const dr = Math.sign(row - MOVE[0]), dc = Math.sign(col - MOVE[1]);
  let rr = MOVE[0] + dr, cc = MOVE[1] + dc, seen = false;
  while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
    const ch = BOARD[rr][cc];
    if (rr === row && cc === col) seen = true;
    if (ch === 'b') return seen;
    if (ch !== 'w') return false;
    rr += dr; cc += dc;
  }
  return false;
}
