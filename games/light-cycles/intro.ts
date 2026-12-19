// Light Trails' boot intro (src/core/intro-kit.ts `sceneIntro`): the neon grid in the game's hard
// pixel look. The cyan light bike streaks in trailing its wall of light, turns hard across the
// rival's line and seals it; the orange rival rides straight into the new wall, bursts into pixel
// sparks and its trail de-rezzes, while the cyan bike carves on round the arena; then the Light
// Trails logo lands. Landscape runs the duel across the screen, an upright phone up it.
import { sceneIntro, introSeg as seg } from '@core';

const CYAN = '#3ee6ff', ORANGE = '#ff8a2a', PINK = '#ff4fa3', INK = '#05040f';
const SPEED = 15;                // cells per second
const CRASH = (40 - 1.7) / SPEED;  // the rival hits the wall (≈2.55 s)

// the paths in cells round the middle, laid out for landscape (+a right, +b down); an upright
// phone turns them a quarter so the duel runs up the screen
const CYAN_PATH: Array<[number, number]> = [[-27, 3], [1, 3], [1, -8], [14, -8], [14, 9], [-6, 9], [-6, -14]];
const ORANGE_PATH: Array<[number, number]> = [[40, -3], [1.7, -3]];
const BLOCKS: Array<[number, number]> = [[-10, -4], [-9, -4], [-10, -5], [7, 3], [8, 3], [8, 4], [20, 5], [21, 5], [-18, -9], [-17, -9], [-3, -9], [22, -6]];

/** The light bike seen from above, nose to the right (12 × 7 cells): k body, w canopy. */
const CYCLE = ['..kkkkkkk...', '.kkwwwkkkkk.', 'kkkwwwkkkkkk', 'kkkkkkkkkkkk', 'kkkwwwkkkkkk', '.kkwwwkkkkk.', '..kkkkkkk...'];

/** Where a rider is at time `t` (cells) along a path at SPEED, its heading (quarter turns) and the corners passed. */
function ride(path: Array<[number, number]>, t: number, stop = Infinity): { a: number; b: number; dir: number; done: number } {
  let left = Math.min(t, stop) * SPEED;
  for (let i = 0; i < path.length - 1; i++) {
    const [a0, b0] = path[i], [a1, b1] = path[i + 1];
    const len = Math.abs(a1 - a0) + Math.abs(b1 - b0);
    const dir = a1 > a0 ? 0 : b1 > b0 ? 1 : a1 < a0 ? 2 : 3;
    if (left <= len || i === path.length - 2) {
      const k = Math.min(1, left / len);
      return { a: a0 + (a1 - a0) * k, b: b0 + (b1 - b0) * k, dir, done: i };
    }
    left -= len;
  }
  return { a: path[0][0], b: path[0][1], dir: 0, done: 0 };
}

export const CYCLES_INTRO = sceneIntro({
  background: INK,
  dimColor: '3,2,10',
  scene(c, t, w, h, u) {
    const land = w > h;
    const g = Math.max(8, Math.round((land ? 28 : 32) * u));     // one cell
    const cx = Math.round(w / 2), cy = Math.round(h * (land ? 0.44 : 0.43));
    // landscape keeps the layout; an upright phone turns it a quarter (the duel runs upward)
    const P = (a: number, b: number): [number, number] => (land ? [cx + a * g, cy + b * g] : [cx + b * g, cy - a * g]);
    const turn = land ? 0 : -1;                                      // quarter turns added to headings

    // the arena floor: near-black with its grid, brighter every fifth line
    const sh = t > CRASH && t < CRASH + 0.3 ? Math.round((1 - (t - CRASH) / 0.3) * 6 * u) : 0;
    if (sh) c.translate(((Math.floor(t * 60) % 2) * 2 - 1) * sh, ((Math.floor(t * 47) % 2) * 2 - 1) * sh * 0.6);
    c.fillStyle = '#090720'; c.fillRect(-20, -20, w + 40, h + 40);
    const ox = ((cx % g) + g) % g, oy = ((cy % g) + g) % g;
    for (let x = ox - g * 5; x < w + g; x += g) {
      const k = Math.round((x - cx) / g);
      c.fillStyle = k % 5 === 0 ? '#3a3196' : '#251f62'; c.fillRect(x, -20, 1, h + 40);
    }
    for (let y = oy - g * 5; y < h + g; y += g) {
      const k = Math.round((y - cy) / g);
      c.fillStyle = k % 5 === 0 ? '#3a3196' : '#251f62'; c.fillRect(-20, y, w + 40, 1);
    }
    // the pink obstacle blocks
    for (const [a, b] of BLOCKS) {
      const [mx, my] = P(a + 0.5, b + 0.5), x = Math.round(mx - g / 2), y = Math.round(my - g / 2);
      c.fillStyle = 'rgba(255,79,163,0.25)'; c.fillRect(x - 2, y - 2, g + 4, g + 4);
      c.fillStyle = PINK; c.fillRect(x + 2, y + 2, g - 4, g - 4);
      c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(x + 2, y + 2, g - 4, Math.max(1, Math.round(g * 0.12)));
    }

    const tk = Math.max(2, Math.round(g * 0.17));   // half the trail's width
    /** A trail along a path up to (and including) the rider's place, its points at cell centres. */
    const trail = (path: Array<[number, number]>, at: { a: number; b: number; done: number }, col: string, alpha: number) => {
      if (alpha <= 0) return;
      const pts = path.slice(0, at.done + 1).concat([[at.a, at.b]]);
      c.globalAlpha = alpha;
      for (const [band, fill] of [[tk * 2.2, col], [tk, col], [Math.max(1, tk / 3), '#ffffff']] as const) {
        c.globalAlpha = alpha * (band === tk * 2.2 ? 0.22 : band === tk ? 1 : 0.85);
        c.fillStyle = fill;
        for (let i = 0; i < pts.length - 1; i++) {
          const [x1, y1] = P(pts[i][0] + 0.5, pts[i][1] + 0.5), [x2, y2] = P(pts[i + 1][0] + 0.5, pts[i + 1][1] + 0.5);
          const x = Math.min(x1, x2), y = Math.min(y1, y2);
          c.fillRect(Math.round(x - band), Math.round(y - band), Math.round(Math.abs(x2 - x1) + band * 2), Math.round(Math.abs(y2 - y1) + band * 2));
        }
      }
      c.globalAlpha = 1;
    };
    /** The bike at the head of its trail, nose forward. */
    const bike = (at: { a: number; b: number; dir: number }, col: string) => {
      const p = Math.max(2, Math.round(g / 5));
      const [x, y] = P(at.a + 0.5, at.b + 0.5);
      const glow = c.createRadialGradient(x, y, 0, x, y, g * 2.2);
      glow.addColorStop(0, col + '66'); glow.addColorStop(1, col + '00');
      c.fillStyle = glow; c.fillRect(x - g * 2.2, y - g * 2.2, g * 4.4, g * 4.4);
      c.save();
      c.translate(Math.round(x), Math.round(y));
      c.rotate(((at.dir + turn + 4) % 4) * Math.PI / 2);
      const x0 = -10 * p, y0 = -3.5 * p;
      c.fillStyle = INK;
      CYCLE.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') c.fillRect(x0 + i * p - p / 2, y0 + j * p - p / 2, p * 2, p * 2); }));
      CYCLE.forEach((r, j) => [...r].forEach((ch, i) => {
        if (ch === '.') return;
        c.fillStyle = ch === 'w' ? '#ffffff' : col;
        c.fillRect(x0 + i * p, y0 + j * p, p, p);
      }));
      c.restore();
    };

    // the rival: rides in, hits the cyan wall; its trail flickers and de-rezzes
    const o = ride(ORANGE_PATH, t, CRASH);
    const derez = seg(t, CRASH + 0.1, CRASH + 0.75);
    const flick = t > CRASH && t < CRASH + 0.8 ? (Math.floor(t * 30) % 2 ? 0.35 : 1) : 1;
    trail(ORANGE_PATH, o, ORANGE, (1 - derez) * flick);
    const cy1 = ride(CYAN_PATH, t);
    trail(CYAN_PATH, cy1, CYAN, 1);
    if (t < CRASH) bike(o, ORANGE);
    bike(cy1, CYAN);

    // the crash: a white flash and the bike bursting into square sparks
    if (t >= CRASH) {
      const e = t - CRASH;
      const [x, y] = P(o.a + 0.5, o.b + 0.5);
      const fl = 1 - seg(t, CRASH, CRASH + 0.25);
      if (fl > 0) {
        c.fillStyle = `rgba(255,255,255,${0.85 * fl})`;
        const r = Math.round(g * (1 + 2.5 * (1 - fl)));
        c.fillRect(x - r, y - r, r * 2, r * 2);
        c.fillStyle = `rgba(255,138,42,${0.5 * fl})`;
        c.fillRect(x - r * 2, y - Math.round(r / 3), r * 4, Math.round(r * 2 / 3));
        c.fillRect(x - Math.round(r / 3), y - r * 2, Math.round(r * 2 / 3), r * 4);
      }
      for (let i = 0; i < 26; i++) {
        const ang = i * 2.39996 + 0.4, v = g * (3 + (i % 5) * 1.6);
        const life = 0.6 + (i % 4) * 0.15;
        if (e > life) continue;
        const q = Math.max(2, Math.round(g * 0.35 * (1 - e / life)));
        c.fillStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? ORANGE : '#ffd23f';
        c.fillRect(Math.round(x + Math.cos(ang) * v * e), Math.round(y + Math.sin(ang) * v * e), q, q);
      }
    }
    // a gold pip pops over the winner when the round is won
    const pip = seg(t, CRASH + 0.25, CRASH + 0.5);
    if (pip > 0) {
      for (let i = 0; i < 3; i++) {
        const on = i === 0;
        const [px, py] = land ? [cx - g * 1.8 + i * g * 1.8, Math.round(h * 0.07)] : [cx - g * 1.8 + i * g * 1.8, Math.round(h * 0.08)];
        const s = Math.round(g * (on ? 0.5 + 0.25 * Math.sin(Math.min(1, pip) * Math.PI) : 0.4));
        c.fillStyle = INK; c.fillRect(px - s - 2, py - s - 2, s * 2 + 4, s * 2 + 4);
        c.fillStyle = on ? '#ffd23f' : '#2f2780'; c.fillRect(px - s, py - s, s * 2, s * 2);
        if (on) { c.fillStyle = '#fff6c8'; c.fillRect(px - s, py - s, s, Math.max(1, Math.round(s / 2))); }
      }
    }
    // a dark edge round the screen
    const vg = c.createRadialGradient(cx, cy, Math.min(w, h) * 0.3, cx, cy, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(3,2,10,0)'); vg.addColorStop(1, 'rgba(3,2,10,0.6)');
    c.fillStyle = vg; c.fillRect(-20, -20, w + 40, h + 40);
  },
});
