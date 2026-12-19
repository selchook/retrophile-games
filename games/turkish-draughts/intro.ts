// Turkish Draughts' boot intro (src/core/intro-kit.ts `sceneIntro`): the coffeehouse table under
// its lamp and the walnut board of the game. A white man lights up with its green ring, then takes
// three black men in one move, forward, sideways and forward again, each popping off the board;
// it lands on the last row and a gold crown drops onto it in a burst of brass sparks: a dama. Then
// the logo lands. The board, the pieces and the crown are the game's own painters.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { paintSquares, stud } from './board';
import { piece, crown } from './theme';

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** The capturing man's path (column, row; row 0 is the far side) and the black men it takes. */
const PATH: Array<[number, number]> = [[2, 4], [2, 2], [4, 2], [4, 0]];
const TAKEN: Array<[number, number]> = [[2, 3], [3, 2], [4, 1]];
const HOPS = [1.4, 1.78, 2.16], HOP = 0.3;
const CROWN = 2.58;
/** The other men on the board. */
const WHITES: Array<[number, number]> = [[0, 5], [1, 6], [3, 6], [5, 5], [6, 6], [7, 5], [0, 6], [5, 6]];
const BLACKS: Array<[number, number]> = [[0, 1], [1, 2], [6, 1], [7, 2], [6, 2], [1, 1], [7, 1]];

// the pieces painted once per size (their soft shadow included)
const sprites = new Map<string, HTMLCanvasElement>();
function man(white: boolean, r: number): HTMLCanvasElement {
  const rp = Math.max(4, Math.round(r));
  const key = `${white ? 'w' : 'b'}|${rp}`;
  const hit = sprites.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = cv.height = Math.ceil(rp * 2.8);
  piece(cv.getContext('2d')!, cv.width / 2, cv.width / 2 - rp * 0.1, rp, white);
  sprites.set(key, cv);
  return cv;
}
const crowns = new Map<number, HTMLCanvasElement>();
function crownSprite(wd: number): HTMLCanvasElement {
  const k = Math.max(6, Math.round(wd));
  const hit = crowns.get(k);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(k * 1.4); cv.height = Math.ceil(k * 1.1);
  crown(cv.getContext('2d')!, cv.width / 2, cv.height * 0.85, k);
  crowns.set(k, cv);
  return cv;
}

// the table and the board, painted once per size
let room: { key: string; canvas: HTMLCanvasElement } | null = null;
function roomLayer(w: number, h: number, u: number, bx: number, by: number, bs: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}|${Math.round(bs)}`;
  if (room?.key === key) return room.canvas;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const r = introRng(1717);
  // planks of dark walnut
  const plank = 100 * u;
  for (let y = -20 * u, i = 0; y < h; y += plank, i++) {
    const g = c.createLinearGradient(0, y, 0, y + plank);
    const base = i % 2 ? ['#3b2313', '#2c190c'] : ['#432817', '#311c0e'];
    g.addColorStop(0, base[0]); g.addColorStop(1, base[1]);
    c.fillStyle = g; c.fillRect(0, y, w, plank);
    c.strokeStyle = '#160b04';
    for (let k = 0; k < 12; k++) {
      c.globalAlpha = 0.08 + r() * 0.14; c.lineWidth = 0.6 + r() * 1.4;
      const y0 = y + r() * plank, amp = (0.6 + r() * 2.2) * u, ph = r() * 6, f = (0.006 + r() * 0.02) / u;
      c.beginPath();
      for (let x = -4; x <= w + 8; x += 8) { const yy = y0 + Math.sin(x * f + ph) * amp; if (x < 0) c.moveTo(x, yy); else c.lineTo(x, yy); }
      c.stroke();
    }
    c.globalAlpha = 1;
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, y + plank - 2, w, 2);
  }
  // the lamp's warm light over the board, dark corners
  const cx = bx + bs / 2, cy = by + bs / 2;
  const lamp = c.createRadialGradient(cx, cy, bs * 0.2, cx, cy, Math.max(w, h) * 0.75);
  lamp.addColorStop(0, 'rgba(255,196,120,0.18)'); lamp.addColorStop(0.5, 'rgba(255,170,90,0.04)'); lamp.addColorStop(1, 'rgba(0,0,0,0.5)');
  c.fillStyle = lamp; c.fillRect(0, 0, w, h);
  // the lacquered walnut frame with its brass inlay
  const cell = bs / 8, m = Math.round(cell * 0.32), fx = bx - m, fy = by - m, fs = bs + 2 * m;
  const frame = new Path2D(); frame.roundRect(fx, fy, fs, fs, 14 * u);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.65)'; c.shadowBlur = 30 * u; c.shadowOffsetY = 14 * u;
  c.fillStyle = '#5a3215'; c.fill(frame);
  c.restore();
  c.save(); c.clip(frame);
  const fg = c.createLinearGradient(fx, fy, fx, fy + fs);
  fg.addColorStop(0, '#8a5226'); fg.addColorStop(0.5, '#6a3a18'); fg.addColorStop(1, '#4a260c');
  c.fillStyle = fg; c.fillRect(fx, fy, fs, fs);
  const gl = c.createLinearGradient(0, fy, 0, fy + m);
  gl.addColorStop(0, 'rgba(255,230,190,0.35)'); gl.addColorStop(1, 'rgba(255,230,190,0)');
  c.fillStyle = gl; c.fillRect(fx, fy, fs, m);
  c.restore();
  c.lineWidth = 3 * u; c.strokeStyle = '#2a1406'; c.stroke(frame);
  c.lineWidth = 2.5 * u; c.strokeStyle = 'rgba(224,176,80,0.85)';
  c.strokeRect(bx - m * 0.45, by - m * 0.45, bs + m * 0.9, bs + m * 0.9);
  paintSquares(c, bx, by, cell, 8, r);
  c.lineWidth = 2.5 * u; c.strokeStyle = '#2a1406'; c.strokeRect(bx, by, bs, bs);
  for (const [x, y] of [[fx, fy], [fx + fs, fy], [fx, fy + fs], [fx + fs, fy + fs]]) stud(c, x + Math.sign(cx - x) * m * 0.5, y + Math.sign(cy - y) * m * 0.5, m * 0.28);
  room = { key, canvas: cv };
  return cv;
}

export const TURKISH_DRAUGHTS_INTRO = sceneIntro({
  background: '#1c0f06',
  dimColor: '20,10,4',
  scene(c, t, w, h, u, kit) {
    const portrait = h > w;
    const dpr = kit.dpr;
    const bs = Math.round((portrait ? 620 : 470) * u);
    const bottom = h - (portrait ? 420 : 200) * u;
    const bx = Math.round(w / 2 - bs / 2), by = Math.round(bottom - bs);
    c.drawImage(roomLayer(w, h, u, bx, by, bs), 0, 0, w, h);
    const cell = bs / 8, R = cell * 0.4;
    const at = (col: number, row: number) => ({ x: bx + (col + 0.5) * cell, y: by + (row + 0.5) * cell });
    const put = (white: boolean, x: number, y: number, k = 1, a = 1) => {
      const sp = man(white, R * k * dpr);
      const sw = sp.width / dpr;
      c.globalAlpha = a;
      c.drawImage(sp, x - sw / 2, y - sw / 2 + R * k * 0.1, sw, sw);
      c.globalAlpha = 1;
    };

    // the last move's squares and the landing dots along the path
    if (t > 1.05 && t < CROWN + 0.4) {
      const a = Math.min(1, (t - 1.05) * 5) * (1 - seg(t, CROWN, CROWN + 0.4));
      for (let i = 1; i < PATH.length; i++) {
        if (t > HOPS[i - 1] + HOP) continue;
        const p = at(PATH[i][0], PATH[i][1]);
        c.fillStyle = `rgba(80,220,120,${0.75 * a})`;
        c.beginPath(); c.arc(p.x, p.y, cell * 0.13, 0, TAU); c.fill();
      }
      // the men about to be taken wear a red ring
      TAKEN.forEach(([col, row], i) => {
        if (t > HOPS[i] + HOP / 2) return;
        const p = at(col, row);
        c.strokeStyle = `rgba(230,70,50,${0.9 * a})`; c.lineWidth = 3 * u;
        c.beginPath(); c.arc(p.x, p.y, R * 1.12, 0, TAU); c.stroke();
      });
    }

    // the still men
    for (const [col, row] of WHITES) { const p = at(col, row); put(true, p.x, p.y); }
    for (const [col, row] of BLACKS) { const p = at(col, row); put(false, p.x, p.y); }
    // the taken men: they pop as the white man flies over them
    TAKEN.forEach(([col, row], i) => {
      const p = at(col, row), q = seg(t, HOPS[i] + HOP * 0.5, HOPS[i] + HOP * 0.5 + 0.18);
      if (q >= 1) return;
      put(false, p.x, p.y, 1 + 0.3 * q, 1 - q);
    });
    // bursts where they were taken
    TAKEN.forEach(([col, row], i) => {
      const q = t - (HOPS[i] + HOP * 0.5);
      if (q < 0 || q > 0.6) return;
      const p = at(col, row), r = introRng(60 + i);
      const ring = seg(q, 0, 0.3);
      if (ring < 1) {
        c.strokeStyle = `rgba(255,240,200,${1 - ring})`; c.lineWidth = 4 * u * (1 - ring) + 1;
        c.beginPath(); c.arc(p.x, p.y, R * (0.8 + ring * 1.2), 0, TAU); c.stroke();
      }
      for (let k = 0; k < 10; k++) {
        const a = r() * TAU, v = (90 + r() * 160) * u, life = 0.35 + r() * 0.25;
        if (q > life) continue;
        c.fillStyle = k % 2 ? '#3a3330' : '#e0b050';
        c.globalAlpha = 1 - q / life;
        c.beginPath(); c.arc(p.x + Math.cos(a) * v * q, p.y + Math.sin(a) * v * q, (3 + r() * 3) * u, 0, TAU); c.fill();
        c.globalAlpha = 1;
      }
    });

    // the capturing man: hops along the path, lifted and bigger at the top of each hop
    let seg0 = 0;
    for (let i = 0; i < HOPS.length; i++) if (t >= HOPS[i]) seg0 = i;
    const hp = E.inOut(seg(t, HOPS[seg0], HOPS[seg0] + HOP));
    const from = at(PATH[seg0][0], PATH[seg0][1]), to = at(PATH[seg0 + 1][0], PATH[seg0 + 1][1]);
    const started = t >= HOPS[0];
    const x = started ? lerp(from.x, to.x, hp) : from.x;
    const yb = started ? lerp(from.y, to.y, hp) : from.y;
    const lift = started ? Math.sin(Math.PI * hp) : 0;
    const land = seg(t, CROWN, CROWN + 0.2);
    // the selection ring before it moves
    if (t > 1.0 && t < HOPS[0] + 0.1) {
      const a = Math.min(1, (t - 1.0) * 6);
      c.strokeStyle = `rgba(80,220,120,${a})`; c.lineWidth = 4 * u;
      c.beginPath(); c.arc(from.x, from.y, R * (1.15 + 0.06 * Math.sin(t * 14)), 0, TAU); c.stroke();
    }
    // its shadow, then the man
    c.fillStyle = `rgba(0,0,0,${0.25 * lift})`;
    c.beginPath(); c.ellipse(x + 6 * u * lift, yb + 8 * u * lift, R, R * 0.8, 0, 0, TAU); c.fill();
    const k = 1 + 0.22 * lift;
    const sq = t >= CROWN ? 1 - 0.1 * Math.sin(Math.PI * land) : 1;
    put(true, x, yb - cell * 0.35 * lift, k * sq);

    // the crown drops onto it on the last row, with a brass flash and sparks
    if (t >= CROWN - 0.2) {
      const p = at(PATH[3][0], PATH[3][1]);
      const cq = E.outBack(seg(t, CROWN - 0.2, CROWN + 0.15));
      const cw = R * 1.6;
      const cs = crownSprite(cw * dpr);
      const sw = cs.width / dpr, sh = cs.height / dpr;
      const cy = lerp(p.y - cell * 2.2, p.y - R * 0.05, cq);
      c.globalAlpha = Math.min(1, seg(t, CROWN - 0.2, CROWN - 0.05) * 1.5);
      c.drawImage(cs, p.x - sw / 2, cy - sh * 0.78, sw, sh);
      c.globalAlpha = 1;
      const fl = seg(t, CROWN + 0.1, CROWN + 0.7);
      if (fl > 0 && fl < 1) {
        const rg = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, cell * (0.6 + 2 * fl));
        rg.addColorStop(0, `rgba(255,220,130,${0.7 * (1 - fl)})`); rg.addColorStop(1, 'rgba(255,220,130,0)');
        c.fillStyle = rg; c.fillRect(p.x - cell * 3, p.y - cell * 3, cell * 6, cell * 6);
        const r = introRng(9);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU + r() * 0.3, d = cell * (0.5 + 1.6 * E.out(fl));
          c.fillStyle = `rgba(255,${200 + Math.round(r() * 55)},110,${1 - fl})`;
          const sx = p.x + Math.cos(a) * d, sy = p.y + Math.sin(a) * d;
          c.beginPath();
          c.moveTo(sx, sy - 7 * u); c.lineTo(sx + 2.5 * u, sy); c.lineTo(sx, sy + 7 * u); c.lineTo(sx - 2.5 * u, sy); c.closePath(); c.fill();
        }
      }
    }
  },
});
