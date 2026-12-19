// Paint Roll's boot intro (src/core/intro-kit.ts `sceneIntro`): a small maze of the game's violet
// wall blocks on the night-violet floor. The white ball pops in and rolls slide after slide to the
// walls, laying fresh yellow paint on every tile it crosses; the last slide fills the maze, a clear
// wave bulges through the tiles and six-colour paint splashes fly; then the Paint Roll logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const WALL = '#6c5fa8', WALL_HI = '#8f82cf', WALL_LO = '#4a3f80', WALL_LINE = '#2e2752';
const FLOOR = '#2a2346', FLOOR_DOT = '#3a3260', BG = '#17122b';
const PAINTS = ['#e8433a', '#3b6fe0', '#ffd83a', '#35b85a', '#9b4fd8', '#45dcf2'];
const PAINT = '#ffd83a';

// the maze in landscape; a phone turns it over the diagonal (the same slides, turned)
const MAZE = [
  '#########',
  '#.......#',
  '#######.#',
  '#.......#',
  '#.#######',
  '#.......#',
  '#########',
];
const START: [number, number] = [1, 1];        // (col, row)
const MOVES: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, 1], [1, 0]];
const ROLL0 = 1.12, PER_CELL = 0.045, PAUSE = 0.07;

interface Slide { from: [number, number]; to: [number, number]; t0: number; t1: number }

/** The slides of the maze: each runs to the wall, timed by its length. */
function slides(): Slide[] {
  const out: Slide[] = [];
  let [x, y] = START, t = ROLL0;
  for (const [dx, dy] of MOVES) {
    let n = 0;
    while (MAZE[y + dy]?.[x + dx] === '.') { x += dx; y += dy; n++; }
    const from: [number, number] = [x - dx * n, y - dy * n];
    out.push({ from, to: [x, y], t0: t, t1: t + 0.06 + n * PER_CELL });
    t += 0.06 + n * PER_CELL + PAUSE;
  }
  return out;
}
const SLIDES = slides();
const CLEAR = SLIDES[SLIDES.length - 1].t1 + 0.12;

/** A yellow triangle, the paint's symbol. */
function tri(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.9, y + r * 0.7); c.lineTo(x - r * 0.9, y + r * 0.7); c.closePath(); c.fill();
}

export const PAINT_INTRO = sceneIntro({
  background: BG,
  dimColor: '12,8,26',
  scene(c, t, w, h, u) {
    const land = w > h, cx = w / 2;
    c.fillStyle = BG; c.fillRect(-20, -20, w + 40, h + 40);
    // paint drops drifting up through the dark
    const r0 = introRng(4);
    for (let i = 0; i < 18; i++) {
      const x = r0() * w, sp = (10 + r0() * 20) * u, y = ((r0() * h - t * sp) % h + h) % h, rr = (4 + r0() * 8) * u;
      c.globalAlpha = 0.25;
      c.fillStyle = PAINTS[i % PAINTS.length];
      c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    const glow = c.createRadialGradient(cx, h * 0.42, 0, cx, h * 0.42, Math.max(w, h) * 0.6);
    glow.addColorStop(0, 'rgba(143,130,207,0.22)'); glow.addColorStop(1, 'rgba(143,130,207,0)');
    c.fillStyle = glow; c.fillRect(0, 0, w, h);

    const cols = land ? MAZE[0].length : MAZE.length, rows = land ? MAZE.length : MAZE[0].length;
    const cs = (land ? 68 : 92) * u;
    const ox = cx - (cols * cs) / 2, oy = h * (land ? 0.43 : 0.42) - (rows * cs) / 2;
    // (col, row) of the landscape maze to the screen
    const at = (x: number, y: number) => land ? { x: ox + x * cs + cs / 2, y: oy + y * cs + cs / 2 } : { x: ox + y * cs + cs / 2, y: oy + x * cs + cs / 2 };
    // the board rises in under the opening
    const rise = E.out(seg(t, 0.2, 0.8));
    c.save();
    c.globalAlpha = rise;
    c.translate(0, (1 - rise) * 40 * u);
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.roundRect(ox - 6 * u, oy + 4 * u, cols * cs + 12 * u, rows * cs + 12 * u, 14 * u); c.fill();
    for (let y = 0; y < MAZE.length; y++) for (let x = 0; x < MAZE[0].length; x++) {
      const p = at(x, y), px = p.x - cs / 2, py = p.y - cs / 2;
      if (MAZE[y][x] === '.') {
        c.fillStyle = FLOOR; c.fillRect(px, py, cs, cs);
        c.fillStyle = FLOOR_DOT; c.beginPath(); c.arc(p.x, p.y, Math.max(2, cs * 0.07), 0, Math.PI * 2); c.fill();
      } else {
        c.fillStyle = WALL; c.fillRect(px, py, cs, cs);
        c.fillStyle = WALL_HI; c.fillRect(px, py, cs, cs * 0.18);
        c.fillStyle = WALL_LO; c.fillRect(px, py + cs * 0.82, cs, cs * 0.18);
        c.strokeStyle = WALL_LINE; c.lineWidth = Math.max(1, 2 * u); c.strokeRect(px, py, cs, cs);
      }
    }

    // where the ball is, and when each tile got its paint
    let bx = START[0], by = START[1], squash = 0, dir: [number, number] = [1, 0];
    const painted = new Map<string, number>([[`${START[0]},${START[1]}`, ROLL0]]);
    for (const s of SLIDES) {
      const n = Math.abs(s.to[0] - s.from[0]) + Math.abs(s.to[1] - s.from[1]);
      const dx = Math.sign(s.to[0] - s.from[0]), dy = Math.sign(s.to[1] - s.from[1]);
      for (let k = 1; k <= n; k++) painted.set(`${s.from[0] + dx * k},${s.from[1] + dy * k}`, lerp(s.t0, s.t1, k / n));
      if (t >= s.t0) {
        const p = E.inOut(seg(t, s.t0, s.t1));
        bx = lerp(s.from[0], s.to[0], p); by = lerp(s.from[1], s.to[1], p);
        dir = [dx, dy];
        squash = Math.sin(Math.PI * seg(t, s.t1, s.t1 + 0.14));
      }
    }
    // the clear wave: every tile bulges in turn, outward from the ball
    const ball = at(bx, by);
    for (const [key, when] of painted) {
      if (t < when) continue;
      const [x, y] = key.split(',').map(Number);
      const p = at(x, y);
      const d = Math.hypot(p.x - ball.x, p.y - ball.y) / cs;
      const pop = E.outBack(seg(t, when, when + 0.16));
      const wave = Math.sin(Math.PI * seg(t, CLEAR + d * 0.05, CLEAR + d * 0.05 + 0.25));
      const sz = (cs - 4 * u) * pop * (1 + 0.18 * wave);
      c.fillStyle = PAINT; c.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
      c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2 * u; c.strokeRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
      c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(p.x - sz / 2 + 4 * u, p.y - sz * 0.38, sz - 8 * u, 4 * u);
      c.fillStyle = wave > 0 ? `rgba(255,255,255,${0.35 + 0.4 * wave})` : 'rgba(150,110,0,0.45)';
      tri(c, p.x, p.y + 2 * u, sz * 0.2);
    }
    // the ball: white, ringed in the paint, squashed against the wall it hit
    const pin = E.outBack(seg(t, 0.85, 1.1));
    if (pin > 0) {
      const R = cs * 0.36 * pin;
      const sx = 1 - 0.22 * squash * Math.abs(dir[0]) + 0.12 * squash * Math.abs(dir[1]);
      const sy = 1 - 0.22 * squash * Math.abs(dir[1]) + 0.12 * squash * Math.abs(dir[0]);
      const ddx = land ? dir[0] : dir[1], ddy = land ? dir[1] : dir[0];
      c.save();
      c.translate(ball.x + ddx * squash * R * 0.2, ball.y + ddy * squash * R * 0.2);
      c.scale(land ? sx : sy, land ? sy : sx);
      c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.arc(3 * u, 5 * u, R, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill();
      c.strokeStyle = PAINT; c.lineWidth = Math.max(3, cs * 0.08); c.stroke();
      c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 2 * u; c.beginPath(); c.arc(0, 0, R + Math.max(2, cs * 0.04), 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#e0b800'; tri(c, 0, 2 * u, R * 0.45);
      c.restore();
      // paint flecks thrown off where it hits a wall
      for (const s of SLIDES) {
        const q = seg(t, s.t1, s.t1 + 0.35);
        if (q <= 0 || q >= 1) continue;
        const e = at(s.to[0], s.to[1]), rr = introRng(s.to[0] * 9 + s.to[1]);
        c.fillStyle = PAINT; c.globalAlpha = 1 - q;
        for (let k = 0; k < 6; k++) {
          const a = rr() * Math.PI * 2, v = (40 + rr() * 80) * u;
          c.beginPath(); c.arc(e.x + Math.cos(a) * v * q, e.y + Math.sin(a) * v * q, (3 + rr() * 3) * u, 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
      }
    }
    c.restore();

    // the clear: a flash on the board and paint splashes in all six colours
    const fl = 1 - seg(t, CLEAR, CLEAR + 0.3);
    if (t > CLEAR && fl > 0) {
      c.fillStyle = `rgba(255,255,255,${0.35 * fl})`;
      c.fillRect(ox, oy, cols * cs, rows * cs);
    }
    const s = t - CLEAR;
    if (s > 0) {
      const r = introRng(12);
      for (let k = 0; k < 30; k++) {
        const a = r() * Math.PI * 2, v = (200 + r() * 420) * u, life = 0.8 + r() * 0.6;
        if (s > life) continue;
        const q = s / life;
        c.globalAlpha = 1 - q * q;
        c.fillStyle = PAINTS[k % 6];
        const rr = (6 + (k % 4) * 3) * u * (1 - q * 0.4);
        c.beginPath(); c.arc(ball.x + Math.cos(a) * v * s, ball.y + Math.sin(a) * v * s + 300 * u * s * s, rr, 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;
    }
  },
});
