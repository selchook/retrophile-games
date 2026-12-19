// Maze Muncher's boot intro (src/core/intro-kit.ts `sceneIntro`): a stretch of the mine in the
// game's pixel look, timbered tunnels studded with teal ore. The digger robot trundles in munching
// the ore with the cave bat and spider hot on its tracks, grabs the glow crystal, and the flash
// curls every creature into a trembling stone ball as the robot turns round; then the Maze
// Muncher logo lands. The sprites are the game's own (art.ts), cached per size.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { paintGrid, ROBOT, ROBOT_PAL, CREATURES, CREATURE_COLORS, creaturePal, CURL, curlPal, CHIP, CHIP_PAL, GLOW, GLOW_PAL, INK, type Pal } from './art';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const ENTER = 0.5;     // the robot rolls in
const GRAB = 2.3;      // it takes the glow crystal
const TURN = 2.7;      // and turns on the creatures

const sprites = new Map<string, HTMLCanvasElement>();
/** A sprite grid painted once per size (with its ink rim) and kept. */
function spr(key: string, rows: string[], size: number, pal: Pal): HTMLCanvasElement {
  const k = `${key}|${size}`;
  let cv = sprites.get(k);
  if (!cv) {
    cv = document.createElement('canvas');
    const pad = Math.ceil(size / rows[0].length) + 1;
    cv.width = cv.height = size + pad * 2;
    paintGrid(cv.getContext('2d')!, rows, pad, pad, size, pal);
    sprites.set(k, cv);
  }
  return cv;
}
function draw(c: CanvasRenderingContext2D, cv: HTMLCanvasElement, x: number, y: number, flip = false): void {
  if (!flip) { c.drawImage(cv, Math.round(x - cv.width / 2), Math.round(y - cv.height / 2)); return; }
  c.save(); c.translate(Math.round(x), 0); c.scale(-1, 1); c.drawImage(cv, Math.round(-cv.width / 2), Math.round(y - cv.height / 2)); c.restore();
}

interface Mine { key: string; cv: HTMLCanvasElement; T: number; x0: number; y0: number; cols: number; rows: number; open: boolean[][]; main: number; hRows: number[] }
let mine: Mine | null = null;

/** The mine: rock with boulders and ore veins, tunnels of gravel with timber along their faces, painted once per size. */
function buildMine(w: number, h: number, u: number, land: boolean): Mine {
  const key = `${w}x${h}`;
  if (mine?.key === key) return mine;
  const T = Math.round((land ? 56 : 64) * u);
  const cols = Math.ceil(w / T) + 1, rows = Math.ceil(h / T) + 1;
  const x0 = Math.round((w - cols * T) / 2), y0 = Math.round((h - 150 * u - rows * T) / 2 + 0.5 * T);
  const open: boolean[][] = Array.from({ length: rows }, () => Array(cols).fill(false));
  // a corridor every third row, shafts between them alternating sides, two in the middle
  const main = Math.round((h * (land ? 0.46 : 0.42) - y0) / T);
  const hRows: number[] = [];
  for (let r = main % 3; r < rows; r += 3) if (r >= 1) hRows.push(r);
  for (const r of hRows) for (let cc = 1; cc < cols - 1; cc++) open[r][cc] = true;
  for (let i = 0; i < hRows.length - 1; i++) {
    const shafts = [i % 2 ? 1 : cols - 2, Math.floor(cols * (i % 2 ? 0.62 : 0.38))];
    for (const cc of shafts) for (let r = hRows[i]; r <= hRows[i + 1]; r++) open[r][cc] = true;
  }
  for (let cc = 0; cc < cols; cc++) open[main][cc] = true;     // the main drift runs off both edges
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  const rnd = introRng(5);
  const p = Math.max(2, Math.round(T / 16));
  c.fillStyle = '#4a3a2e'; c.fillRect(0, 0, w, h);
  // the rock: rounded boulders in two browns with ink edges, teal ore glints
  for (let i = 0; i < (w * h) / (T * T) * 3; i++) {
    const bx = rnd() * w, by = rnd() * h, br = (0.22 + rnd() * 0.3) * T;
    c.fillStyle = INK; c.beginPath(); c.arc(bx, by, br + p * 0.7, 0, Math.PI * 2); c.fill();
    c.fillStyle = rnd() < 0.5 ? '#5e4a3a' : '#6e5844'; c.beginPath(); c.arc(bx, by, br, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,230,200,0.12)'; c.fillRect(Math.round(bx - br * 0.5), Math.round(by - br * 0.6), p * 2, p);
    if (rnd() < 0.15) { c.fillStyle = '#3fe0c8'; c.fillRect(Math.round(bx), Math.round(by), p, p); }
  }
  // the tunnels: gravel floor, timber along every face, a post now and then
  for (let r = 0; r < rows; r++) for (let cc = 0; cc < cols; cc++) {
    if (!open[r][cc]) continue;
    const x = x0 + cc * T, y = y0 + r * T;
    c.fillStyle = '#1b130d'; c.fillRect(x, y, T, T);
    for (let k = 0; k < 6; k++) { c.fillStyle = rnd() < 0.5 ? '#2a1f16' : '#33261b'; c.fillRect(x + Math.floor(rnd() * 15) * p, y + Math.floor(rnd() * 15) * p, p, p); }
  }
  const beam = Math.max(3, Math.round(T * 0.12));
  for (let r = 0; r < rows; r++) for (let cc = 0; cc < cols; cc++) {
    if (!open[r][cc]) continue;
    const x = x0 + cc * T, y = y0 + r * T;
    const wall = (dx: number, dy: number) => !(open[r + dy]?.[cc + dx] ?? (r === main && dy === 0));
    const wood = (bx: number, by: number, bw: number, bh: number) => {
      c.fillStyle = INK; c.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      c.fillStyle = '#8f5d2e'; c.fillRect(bx, by, bw, bh);
      c.fillStyle = '#c98d4e'; c.fillRect(bx, by, bw, Math.max(1, Math.round(bh * 0.3)));
    };
    if (wall(0, -1)) wood(x, y, T, beam);
    if (wall(0, 1)) wood(x, y + T - beam, T, beam);
    if (wall(-1, 0)) wood(x, y, beam, T);
    if (wall(1, 0)) wood(x + T - beam, y, beam, T);
  }
  // rails along the main drift
  for (const ry of [0.38, 0.62]) {
    c.fillStyle = '#5c6270'; c.fillRect(0, y0 + main * T + Math.round(T * ry), w, p);
    c.fillStyle = '#b8c0cc'; c.fillRect(0, y0 + main * T + Math.round(T * ry), w, Math.max(1, p / 2));
  }
  mine = { key, cv, T, x0, y0, cols, rows, open, main, hRows };
  return mine;
}

export const MUNCHER_INTRO = sceneIntro({
  background: '#0e0906',
  dimColor: '10,6,4',
  scene(c, t, w, h, u) {
    const land = w > h;
    const M = buildMine(w, h, u, land);
    const { T, x0, y0, main } = M;
    c.drawImage(M.cv, 0, 0, w, h);
    const cy = (r: number) => y0 + r * T + T / 2, cx = (cc: number) => x0 + cc * T + T / 2;
    const p = Math.max(2, Math.round(T / 16));

    // the robot's run along the main drift: in from the left, to the crystal, then back a little
    const gx = w * (land ? 0.66 : 0.72), sx = -T;
    const run = (tt: number) => tt < GRAB ? lerp(sx, gx, Math.max(0, tt - ENTER) / (GRAB - ENTER)) : tt < TURN ? gx : gx - (tt - TURN) * 2.2 * T;
    const rx = run(t), ry = cy(main);
    const fr = Math.floor(t * 10) % 2;

    // ore chips on every open tile; those on the main drift behind the robot are eaten
    const chip = spr('chip', CHIP, Math.round(T * 0.34), CHIP_PAL);
    for (let r = 0; r < M.rows; r++) for (let cc = 0; cc < M.cols; cc++) {
      if (!M.open[r][cc]) continue;
      const x = cx(cc), y = cy(r);
      if (r === main && (x < rx + T * 0.2 || Math.abs(x - gx) < T * 0.6)) continue;
      draw(c, chip, x, y + Math.sin(t * 3 + cc + r) * p * 0.5);
    }
    // the munch: a tiny teal pop for each chip just eaten
    for (let cc = 0; cc < M.cols; cc++) {
      const x = cx(cc);
      if (Math.abs(x - gx) < T * 0.6) continue;
      const tEat = ENTER + ((x - T * 0.2 - sx) / (gx - sx)) * (GRAB - ENTER);
      const k = seg(t, tEat, tEat + 0.25);
      if (k <= 0 || k >= 1) continue;
      c.fillStyle = k < 0.5 ? '#d4fff6' : '#3fe0c8';
      for (let a = 0; a < 4; a++) {
        const ang = a * Math.PI / 2 + Math.PI / 4, d = T * 0.4 * k;
        c.fillRect(Math.round(x + Math.cos(ang) * d), Math.round(ry - T * 0.2 + Math.sin(ang) * d), p, p);
      }
    }
    // the glow crystal, pulsing until it is taken
    if (t < GRAB) {
      const g = c.createRadialGradient(gx, ry, 0, gx, ry, T * 1.2);
      g.addColorStop(0, `rgba(63,224,200,${0.4 + 0.15 * Math.sin(t * 8)})`); g.addColorStop(1, 'rgba(63,224,200,0)');
      c.fillStyle = g; c.fillRect(gx - T * 1.2, ry - T * 1.2, T * 2.4, T * 2.4);
      draw(c, spr('glow', GLOW, Math.round(T * 0.95), GLOW_PAL), gx, ry - p * (2 + Math.round(Math.sin(t * 6))));
    }

    // the creatures: the bat and spider chase the robot, a beetle and a worm roam other drifts;
    // after the flash every one is a stone ball, trembling, a sweat drop flying
    const flash = t >= GRAB;
    const size = Math.round(T * 0.92);
    const crit: { i: number; x: number; y: number; flip: boolean }[] = [
      { i: 0, x: Math.min(run(Math.min(t, GRAB)) - 2.1 * T, gx - 2.1 * T), y: ry, flip: false },
      { i: 1, x: Math.min(run(Math.min(t, GRAB)) - 3.5 * T, gx - 3.5 * T), y: ry, flip: false },
    ];
    const others = M.hRows.filter((r) => r !== main);
    const up = others.filter((r) => r < main).pop(), down = others.find((r) => r > main);
    const tc = Math.min(t, GRAB);
    if (up !== undefined) crit.push({ i: 2, x: w * 0.8 - tc * 1.6 * T, y: cy(up), flip: true });
    if (down !== undefined) crit.push({ i: 3, x: w * 0.15 + tc * 1.4 * T, y: cy(down), flip: false });
    for (const k of crit) {
      if (!flash) {
        const frames = CREATURES[k.i];
        draw(c, spr(`cr${k.i}-${fr % frames.length}`, frames[fr % frames.length], size, creaturePal(CREATURE_COLORS[k.i])), k.x, k.y - (k.i === 0 ? Math.round(Math.sin(t * 12) * p * 1.5) : 0), k.flip);
      } else {
        const sh = Math.sin(t * 50 + k.i) > 0 ? p : -p;
        const pop = E.outBack(seg(t, GRAB, GRAB + 0.25));
        const cv = spr(`curl${k.i}-${Math.floor(t * 6) % 2}`, CURL[Math.floor(t * 6) % 2], Math.round(size * (0.7 + 0.3 * pop)), curlPal(CREATURE_COLORS[k.i]));
        draw(c, cv, k.x + sh, k.y);
      }
    }

    // the robot: drill spinning, lamp on
    const lamp = c.createRadialGradient(rx, ry, T * 0.2, rx, ry, T * 2.4);
    lamp.addColorStop(0, 'rgba(255,200,58,0.28)'); lamp.addColorStop(1, 'rgba(255,200,58,0)');
    c.fillStyle = lamp; c.fillRect(rx - T * 2.4, ry - T * 2.4, T * 4.8, T * 4.8);
    const face = t >= TURN - 0.05;
    const hop = t >= TURN - 0.15 && t < TURN + 0.1 ? -Math.round(Math.sin(seg(t, TURN - 0.15, TURN + 0.1) * Math.PI) * T * 0.25) : 0;
    draw(c, spr(`robot${fr}`, ROBOT[fr], Math.round(T * 1.05), ROBOT_PAL), rx, ry + hop, face);

    // the flash: the screen goes teal, rings of pixels burst from the crystal's place
    const fl = seg(t, GRAB, GRAB + 0.35);
    if (fl > 0 && fl < 1) {
      c.fillStyle = `rgba(184,255,244,${0.45 * (1 - fl)})`; c.fillRect(-20, -20, w + 40, h + 40);
    }
    for (const [d, col] of [[0, '#ffffff'], [0.12, '#3fe0c8']] as const) {
      const k = seg(t, GRAB + d, GRAB + d + 0.7);
      if (k <= 0 || k >= 1) continue;
      c.fillStyle = col;
      const R = T * (0.6 + 4 * E.out(k));
      for (let a = 0; a < 24; a++) {
        const ang = (a / 24) * Math.PI * 2;
        c.fillRect(Math.round((gx + Math.cos(ang) * R) / p) * p, Math.round((ry + Math.sin(ang) * R) / p) * p, p * 2, p * 2);
      }
    }
    // sparkles drifting off the robot once it holds the glow
    if (flash) {
      const r = introRng(3);
      for (let i = 0; i < 8; i++) {
        const k = ((t - GRAB) * 0.9 + r()) % 1;
        c.fillStyle = i % 2 ? '#d4fff6' : '#3fe0c8';
        c.fillRect(Math.round(rx + (r() - 0.5) * T * 1.4), Math.round(ry - k * T * 1.4), p, p);
      }
    }
  },
});
