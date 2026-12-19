// Neon Paddle's boot intro (src/core/intro-kit.ts `sceneIntro`): the neon table in the game's hard
// pixel look. The CPU's pink paddle serves, the ball streaks off a glowing wall, the cyan paddle
// steps across and angles it back off its edge in a flash, the ball kicks off the far wall, the CPU
// lunges the wrong way and the ball bursts through its goal line in pixel sparks; a point pip
// lights up and the Neon Paddle logo lands. Landscape lays the table across, a phone stands it up.
import { sceneIntro, introEase as E, introSeg as seg } from '@core';

const CYAN = '#3ee6ff', PINK = '#ff4fa3', BALL = '#ffd23f', INK = '#0a0420';
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** The ball (8 × 8 cells): k yellow, w shine, d shade. */
const BALL_PX = ['..kkkk..', '.kwwkkk.', 'kwwkkkkk', 'kwkkkkkk', 'kkkkkkkd', 'kkkkkkdd', '.kkkkdd.', '..kkdd..'];
const SERVE = 0.35, RETURN = 1.5, GOAL = 2.55;

/** A bar with stepped pixel corners. */
function chamfer(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number): void {
  c.fillRect(x + k, y, w - 2 * k, h);
  c.fillRect(x, y + k, w, h - 2 * k);
  c.fillRect(x + k / 2, y + k / 2, w - k, h - k);
}

/** A paddle at (x, y) of size w × h (either way round): its colour, dark end caps, a white shine. */
function paddle(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string, dark: string, flash: number): void {
  const k = Math.max(2, Math.round(Math.min(w, h) * 0.22));
  x = Math.round(x - w / 2); y = Math.round(y - h / 2); w = Math.round(w); h = Math.round(h);
  // the glow band under it
  c.fillStyle = col + '33'; c.fillRect(x - k * 2, y - k * 2, w + k * 4, h + k * 4);
  c.fillStyle = INK; chamfer(c, x - 3, y - 3, w + 6, h + 6, k + 2);
  c.fillStyle = flash > 0 ? '#ffffff' : col; chamfer(c, x, y, w, h, k);
  if (flash > 0.5) return;
  const long = w > h, cap = Math.round(Math.min(w, h) * 0.42), b = Math.max(2, Math.round(Math.min(w, h) * 0.12));
  c.fillStyle = dark;
  if (long) { c.fillRect(x + k / 2, y + k / 2, cap, h - k); c.fillRect(x + w - cap - k / 2, y + k / 2, cap, h - k); }
  else { c.fillRect(x + k / 2, y + k / 2, w - k, cap); c.fillRect(x + k / 2, y + h - cap - k / 2, w - k, cap); }
  c.fillStyle = 'rgba(255,255,255,0.8)';
  if (long) c.fillRect(x + cap + b * 2, y + b, w - 2 * cap - b * 4, b); else c.fillRect(x + b, y + cap + b * 2, b, h - 2 * cap - b * 4);
}

function ballSprite(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  x = Math.round(x - 4 * p); y = Math.round(y - 4 * p);
  c.fillStyle = INK;
  const o = Math.max(1, Math.round(p / 2));
  BALL_PX.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') c.fillRect(x + i * p - o, y + j * p - o, p + o * 2, p + o * 2); }));
  BALL_PX.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'w' ? '#fff6c8' : ch === 'd' ? '#c98a10' : BALL;
    c.fillRect(x + i * p, y + j * p, p, p);
  }));
}

export const PONG_INTRO = sceneIntro({
  background: '#07041a',
  dimColor: '4,2,12',
  scene(c, t, w, h, u) {
    const land = w > h;
    const cx = w / 2, cy = h * 0.43;
    const A = (land ? 470 : 560) * u, B = (land ? 205 : 300) * u;     // half the table, along and across
    const PL = (land ? 130 : 170) * u, PT = Math.max(8, Math.round(PL * 0.24));
    const BR = (land ? 16 : 20) * u, px = Math.max(2, Math.round(BR / 4));
    // table space (a along, + toward the player; b across) to the screen
    const P = (a: number, b: number): [number, number] => (land ? [cx - a, cy + b] : [cx + b, cy + a]);

    // ---- the ball's flight: serve, wall, the player's return, wall, through the CPU's goal
    const AP = A - 60 * u - PT / 2 - BR, BW = B - BR;
    const keys: Array<[number, number, number]> = [];          // [t, a, b]
    const leg = (t0: number, a0: number, b0: number, t1: number, a1: number, b1: number, wall: number) => {
      const d0 = Math.abs(wall - b0), d1 = Math.abs(wall - b1), k = d0 / (d0 + d1);
      keys.push([t0, a0, b0], [lerp(t0, t1, k), lerp(a0, a1, k), wall]);
      return [t1, a1, b1] as [number, number, number];
    };
    leg(SERVE, -AP, -0.2 * B, RETURN, AP, 0.3 * B, BW);
    const end = leg(RETURN, AP, 0.3 * B, GOAL + 0.12, -(A + 70 * u), -0.38 * B, -BW);
    keys.push(end);
    const ballAt = (tt: number): [number, number] => {
      if (tt <= keys[0][0]) return [keys[0][1], keys[0][2]];
      for (let i = 0; i < keys.length - 1; i++) {
        const [t0, a0, b0] = keys[i], [t1, a1, b1] = keys[i + 1];
        if (tt <= t1) { const p = (tt - t0) / (t1 - t0); return [lerp(a0, a1, p), lerp(b0, b1, p)]; }
      }
      return [end[1], end[2]];
    };
    // the paddles: the player steps across to take the ball off its edge; the CPU guesses wrong
    const ball = ballAt(t);
    const meB = t < 1.1 ? 0.05 * B * Math.sin(t * 3) : t < 2.2
      ? lerp(0.05 * B * Math.sin(1.1 * 3), 0.3 * B - 0.32 * PL, E.inOut(seg(t, 1.1, 1.42)))
      : lerp(0.3 * B - 0.32 * PL, 0, E.inOut(seg(t, 2.2, 2.8)));
    const cpuB = t < 1.6 ? lerp(-0.2 * B + 0.15 * PL, 0.1 * B, E.inOut(seg(t, 0.5, 1.4)))
      : t < 2.15 ? lerp(0.1 * B, 0.5 * B, E.inOut(seg(t, 1.6, 2.1)))
        : lerp(0.5 * B, 0.2 * B, E.out(seg(t, 2.15, 2.55)));

    // ---- the floor: the violet grid over the deep purple, the table's walls, net and circle
    const sh = t > GOAL && t < GOAL + 0.35 ? Math.round((1 - (t - GOAL) / 0.35) * 7 * u) : 0;
    if (sh) c.translate(((Math.floor(t * 60) % 2) * 2 - 1) * sh, ((Math.floor(t * 50) % 2) * 2 - 1) * sh * 0.5);
    c.fillStyle = '#07041a'; c.fillRect(-20, -20, w + 40, h + 40);
    const cell = Math.round(48 * u * (land ? 0.95 : 1));
    c.fillStyle = 'rgba(43,22,96,0.85)';
    for (let x = Math.round(cx) % cell; x < w + 20; x += cell) c.fillRect(x, -20, Math.max(1, Math.round(2 * u)), h + 40);
    for (let y = Math.round(cy) % cell; y < h + 20; y += cell) c.fillRect(-20, y, w + 40, Math.max(1, Math.round(2 * u)));
    // the table's well, a little darker
    const [tx0, ty0] = P(-A, -B), [tx1, ty1] = P(A, B);
    c.fillStyle = 'rgba(7,4,26,0.55)'; c.fillRect(Math.min(tx0, tx1), Math.min(ty0, ty1), Math.abs(tx1 - tx0), Math.abs(ty1 - ty0));
    // the net (pink dashes across the middle) and the centre circle as a pixel ring
    c.fillStyle = 'rgba(255,79,163,0.5)';
    const dash = Math.round(22 * u), th = Math.max(2, Math.round(4 * u));
    for (let b = -B + 10 * u; b < B; b += dash * 2) {
      const [x, y] = P(0, b);
      if (land) c.fillRect(Math.round(x - th / 2), Math.round(y), th, dash); else c.fillRect(Math.round(x), Math.round(y - th / 2), dash, th);
    }
    c.fillStyle = 'rgba(255,79,163,0.28)';
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      c.fillRect(Math.round(cx + Math.cos(a) * 90 * u), Math.round(cy + Math.sin(a) * 90 * u), th, th);
    }
    // the two glowing walls along the table
    for (const side of [-1, 1]) {
      const [x0, y0] = P(-A, side * B), [x1, y1] = P(A, side * B);
      const x = Math.min(x0, x1), y = Math.min(y0, y1), lw = Math.abs(x1 - x0), lh = Math.abs(y1 - y0);
      // the wall flashes where the ball kicks off it
      const hit = keys.find((k) => Math.abs(k[2] - side * BW) < 1);
      const kick = hit ? 1 - seg(t, hit[0], hit[0] + 0.3) : 0;
      const on = hit && t >= hit[0] ? kick : 0;
      const wk = land ? 1 : 1.6;
      for (const [band, col] of [[16 * u, 'rgba(62,230,255,0.18)'], [7 * u, CYAN], [2 * u, '#ffffff']] as const) {
        c.fillStyle = col;
        const b2 = Math.max(1, Math.round((band * wk) / 2));
        if (land) c.fillRect(x, Math.round(y - b2), lw, b2 * 2); else c.fillRect(Math.round(x - b2), y, b2 * 2, lh);
      }
      if (on > 0 && hit) {
        const [hx, hy] = P(hit[1], side * B);
        const r = Math.round(60 * u * (1.4 - on * 0.4));
        c.fillStyle = `rgba(255,255,255,${0.8 * on})`;
        if (land) c.fillRect(Math.round(hx - r), Math.round(hy - 4 * u), r * 2, Math.round(8 * u)); else c.fillRect(Math.round(hx - 4 * u), Math.round(hy - r), Math.round(8 * u), r * 2);
      }
    }
    // the CPU's goal line flares when the ball goes through
    const gl = t >= GOAL ? 1 - seg(t, GOAL, GOAL + 0.6) : 0;
    {
      const [x0, y0] = P(-A, -B), [x1, y1] = P(-A, B);
      const x = Math.min(x0, x1), y = Math.min(y0, y1);
      const band = Math.round((4 + 18 * gl) * u);
      c.fillStyle = gl > 0 ? `rgba(255,210,63,${0.35 + 0.6 * gl})` : 'rgba(255,79,163,0.35)';
      if (land) c.fillRect(Math.round(x - band / 2), y, band, Math.abs(y1 - y0)); else c.fillRect(x, Math.round(y - band / 2), Math.abs(x1 - x0), band);
    }

    // ---- the paddles
    const meFlash = t >= RETURN && t < RETURN + 0.12 ? 1 : 0;
    const cpuFlash = t >= SERVE && t < SERVE + 0.1 ? 1 : 0;
    const squash = (at: number) => 1 - 0.18 * Math.max(0, 1 - Math.abs(t - at) / 0.12);
    const [mx, my] = P(A - 60 * u, meB), [ax, ay] = P(-(A - 60 * u), cpuB);
    const len = (at: number) => PL * (2 - squash(at)), thk = (at: number) => PT * squash(at);
    if (land) {
      paddle(c, ax, ay, thk(SERVE), len(SERVE), PINK, '#8a1f58', cpuFlash);
      paddle(c, mx, my, thk(RETURN), len(RETURN), CYAN, '#1a7a90', meFlash);
    } else {
      paddle(c, ax, ay, len(SERVE), thk(SERVE), PINK, '#8a1f58', cpuFlash);
      paddle(c, mx, my, len(RETURN), thk(RETURN), CYAN, '#1a7a90', meFlash);
    }

    // ---- the ball with its trail of squares, turning pink after the angled return
    const inPlay = t < GOAL + 0.12 || t > 3.6;
    if (t <= GOAL + 0.12) {
      for (let k = 6; k >= 1; k--) {
        const [ta, tb] = ballAt(t - k * 0.025);
        const [x, y] = P(ta, tb);
        const s = Math.max(2, Math.round(BR * (1 - k / 7) * 1.1));
        c.fillStyle = t > RETURN && k % 2 ? PINK : BALL;
        c.globalAlpha = 0.55 * (1 - k / 7);
        c.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
      }
      c.globalAlpha = 1;
      const [bx, by] = P(ball[0], ball[1]);
      // a stepped pixel glow round it
      c.fillStyle = 'rgba(255,210,63,0.16)';
      c.fillRect(Math.round(bx - BR * 1.9), Math.round(by - BR), Math.round(BR * 3.8), Math.round(BR * 2));
      c.fillRect(Math.round(bx - BR), Math.round(by - BR * 1.9), Math.round(BR * 2), Math.round(BR * 3.8));
      ballSprite(c, bx, by, px);
    } else if (inPlay) {
      // the next serve blinks in the middle
      if (Math.floor(t * 4) % 2 === 0) ballSprite(c, cx, cy, px);
    }
    // the hit sparks off the paddles
    for (const [at, a, col] of [[RETURN, AP + BR, CYAN], [SERVE, -AP - BR, PINK]] as const) {
      const e = t - at;
      if (e < 0 || e > 0.4) continue;
      const hb = at === RETURN ? 0.3 * B : -0.2 * B;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI - Math.PI / 2, v = (260 + (i % 3) * 120) * u;
        const da = -Math.sign(a) * Math.cos(ang) * v * e, db = Math.sin(ang) * v * e;
        const [x, y] = P(a + da, hb + db);
        const s = Math.max(2, Math.round(9 * u * (1 - e / 0.4)));
        c.fillStyle = i % 2 ? '#ffffff' : col;
        c.fillRect(Math.round(x), Math.round(y), s, s);
      }
    }
    // the goal: a burst of pixel sparks back out of the goal line
    if (t >= GOAL) {
      const e = t - GOAL;
      const [gx, gy] = P(-A, ballAt(GOAL)[1]);
      for (let i = 0; i < 28; i++) {
        const ang = i * 2.39996, v = (200 + (i % 6) * 90) * u, life = 0.5 + (i % 4) * 0.15;
        if (e > life) continue;
        const da = Math.abs(Math.cos(ang)) * v * e, db = Math.sin(ang) * v * e;
        const [x, y] = P(-A + da, ballAt(GOAL)[1] + db);
        const s = Math.max(2, Math.round(11 * u * (1 - e / life)));
        c.fillStyle = ['#ffd23f', '#ffffff', CYAN, PINK][i % 4];
        c.fillRect(Math.round(x), Math.round(y), s, s);
      }
      const fl = 1 - seg(t, GOAL, GOAL + 0.2);
      if (fl > 0) {
        c.fillStyle = `rgba(255,246,200,${0.7 * fl})`;
        const r = Math.round(70 * u * (1.6 - fl));
        c.fillRect(Math.round(gx - r), Math.round(gy - r), r * 2, r * 2);
      }
    }
    // the player's point pips beside the table: the first lights up after the goal
    const pip = seg(t, GOAL + 0.3, GOAL + 0.55);
    for (let i = 0; i < 7; i++) {
      const s = Math.round(10 * u * (i === 0 && pip > 0 ? 1 + 0.5 * Math.sin(pip * Math.PI) : 1));
      const [x, y] = land ? [cx - A + 20 * u + i * 28 * u, cy - B - 34 * u] : [cx - B + 20 * u + i * 30 * u, cy + A + 40 * u];
      c.fillStyle = INK; c.fillRect(Math.round(x - s - 2), Math.round(y - s - 2), s * 2 + 4, s * 2 + 4);
      c.fillStyle = i === 0 && pip > 0 ? '#ffd23f' : 'rgba(62,230,255,0.35)';
      c.fillRect(Math.round(x - s), Math.round(y - s), s * 2, s * 2);
    }
  },
});
