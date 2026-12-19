// Pixel Runner's boot intro (src/core/intro-kit.ts `sceneIntro`): the run in the game's chunky
// pixel look under the banded blue sky. The runner sprints along the grass, leaps a pit through an
// arc of coins with a gem at its top (each one pops as it is taken), hops clean over a bouncing pink
// slime and dashes past the checkpoint, whose flag shoots up the pole in a shower of sparkles; then
// the Pixel Runner logo lands while the run keeps scrolling.
import { sceneIntro, introSeg as seg } from '@core';

const INK = '#1b1410';
const SPEED = 7;                          // tiles per second
const JUMPS: Array<{ at: number; dur: number; hgt: number }> = [
  { at: 1.45, dur: 0.6, hgt: 3 },        // over the pit, through the coins
  { at: 2.45, dur: 0.56, hgt: 2.3 },     // over the slime
];
const PIT: [number, number] = [11, 14];  // world tiles with no ground
const SLIME_X = 19.1;
const FLAG_X = 20.6;
const COIN_Q = [0.12, 0.3, 0.5, 0.7, 0.88];   // where the coins sit along the first jump

// the runner, 10 × 13 pixels facing right: r cap, s skin, k ink, b shirt, d trousers, w shoes
const HEAD = ['...rrrr...', '..rrrrrrrr', '..sssss...', '..ssskss..', '..sssss...'];
const RUN_A = [...HEAD, '...bbbb...', '..bbbbbs..', '.sbbbbb...', '..bbbbb...', '..ddddd...', '.dd...dd..', '.d.....dd.', 'ww......ww'];
const RUN_B = [...HEAD, '...bbbb...', '..bbbbb...', '..sbbbbs..', '..bbbbb...', '..ddddd...', '...ddd....', '...dd.....', '...www....'];
const JUMP = [...HEAD, '.s.bbbb.s.', '..bbbbbbs.', '..bbbbb...', '..bbbbb...', '..ddddd...', '..dd..dd..', '.ww....dd.', '........ww'];
const RUNNER_PAL: Record<string, string> = { r: '#e8433a', s: '#ffcf9e', k: INK, b: '#3b6fe0', d: '#2a3a6a', w: '#f0f0f0' };
// the slime, 12 × 8: p pink, l light, k eyes
const SLIME = ['....pppp....', '..pppppppp..', '.pllppppppp.', 'pllppppppppp', 'ppppkppkpppp', 'ppppkppkpppp', 'pppppppppppp', '.pppppppppp.'];
const SLIME_PAL: Record<string, string> = { p: '#e98af4', l: '#f6c9fa', k: INK };

/** A pixel sprite with a one-pixel ink outline; (x, y) is its bottom centre. */
function sprite(c: CanvasRenderingContext2D, rows: string[], pal: Record<string, string>, x: number, y: number, p: number, sx = 1, sy = 1): void {
  const W = rows[0].length, H = rows.length;
  const pw = Math.max(1, Math.round(p * sx)), ph = Math.max(1, Math.round(p * sy));
  const x0 = Math.round(x - (W * pw) / 2), y0 = Math.round(y - H * ph);
  c.fillStyle = INK;
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillRect(x0 + (i - 1) * pw, y0 + j * ph, pw * 3, ph);
    c.fillRect(x0 + i * pw, y0 + (j - 1) * ph, pw, ph * 3);
  }));
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = pal[ch]; c.fillRect(x0 + i * pw, y0 + j * ph, pw, ph);
  }));
}

/** A pixel coin, face on (`squash` 1) or turning. */
function coin(c: CanvasRenderingContext2D, cx: number, cy: number, px: number, squash: number): void {
  const rows = [[3, 4], [2, 6], [1, 8], [1, 8], [1, 8], [1, 8], [2, 6], [3, 4]];
  const ox = cx - (10 * squash * px) / 2, oy = Math.round(cy - 4 * px);
  rows.forEach(([a, n], r) => {
    c.fillStyle = INK;
    c.fillRect(Math.round(ox + a * squash * px - px), oy + r * px - (r === 0 ? px : 0), Math.round((n * squash + 2) * px), px * (r === 0 || r === 7 ? 2 : 1));
  });
  rows.forEach(([a, n], r) => {
    c.fillStyle = r < 2 ? '#fee481' : r > 5 ? '#caa000' : '#ffcc00';
    c.fillRect(Math.round(ox + a * squash * px), oy + r * px, Math.max(px, Math.round(n * squash * px)), px);
  });
  if (squash > 0.6) { c.fillStyle = '#ffffff'; c.fillRect(Math.round(ox + 3 * squash * px), oy + px * 2, px, px); }
}

function gem(c: CanvasRenderingContext2D, x: number, y: number, px: number): void {
  x = Math.round(x); y = Math.round(y);
  c.fillStyle = INK; c.fillRect(x - px * 4, y - px * 3, px * 8, px * 6); c.fillRect(x - px * 3, y - px * 4, px * 6, px * 8);
  c.fillStyle = '#3ee6ff'; c.fillRect(x - px * 3, y - px * 2, px * 6, px * 4); c.fillRect(x - px * 2, y - px * 3, px * 4, px * 6);
  c.fillStyle = '#c8fbff'; c.fillRect(x - px * 2, y - px * 2, px * 2, px * 2);
  c.fillStyle = '#1b9fc0'; c.fillRect(x, y + px, px * 2, px * 2);
}

/** A plus-shaped pixel sparkle. */
function twinkle(c: CanvasRenderingContext2D, x: number, y: number, px: number, k: number, col = '#ffffff'): void {
  if (k <= 0) return;
  const n = Math.max(1, Math.round(3 * k));
  c.fillStyle = col;
  c.fillRect(Math.round(x - px * n), Math.round(y - px / 2), px * (2 * n + 1), px);
  c.fillRect(Math.round(x - px / 2), Math.round(y - px * n), px, px * (2 * n + 1));
}

// the sky and the hills, painted once per size
let skyCache: { key: string; canvas: HTMLCanvasElement } | null = null;
function sky(w: number, h: number, gy: number, p: number, dpr: number): HTMLCanvasElement {
  const key = `${w}|${h}|${gy}|${p}|${dpr}`;
  if (skyCache?.key === key) return skyCache.canvas;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * dpr); cv.height = Math.ceil(h * dpr);
  const c = cv.getContext('2d')!;
  c.scale(dpr, dpr);
  const bands = ['#4a8fd6', '#5a9ddd', '#6aabe3', '#7cb9e8', '#8fc6ec', '#a3d2ef', '#b7ddf1', '#c9e7f3', '#d6eef4'];
  const bh = Math.ceil(gy / bands.length / p) * p;
  bands.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, i * bh, w, bh + 1); });
  c.fillStyle = bands[bands.length - 1]; c.fillRect(0, bands.length * bh, w, h);
  // the sun with its ring of light
  const sx = Math.round(w * 0.78), sy = Math.round(gy * 0.22), s = p * 4;
  c.fillStyle = 'rgba(255,240,180,0.35)'; c.fillRect(sx - s * 2.5, sy - s * 1.5, s * 5, s * 3); c.fillRect(sx - s * 1.5, sy - s * 2.5, s * 3, s * 5);
  c.fillStyle = '#fff3b0'; c.fillRect(sx - s * 1.5, sy - s, s * 3, s * 2); c.fillRect(sx - s, sy - s * 1.5, s * 2, s * 3);
  c.fillStyle = '#ffffff'; c.fillRect(sx - s * 0.8, sy - s, s * 0.8, s * 0.6);
  skyCache = { key, canvas: cv };
  return cv;
}

export const RUNNER_INTRO = sceneIntro({
  background: '#1d2a3a',
  dimColor: '10,14,24',
  scene(c, t, w, h, u, kit) {
    const land = w > h;
    const p = Math.max(2, Math.round((w > h ? 7 : 6) * u));       // one art pixel
    const T = p * 10;                                              // one tile
    const gy = Math.round((h * (land ? 0.72 : 0.62)) / p) * p;   // the top of the ground
    const rx = Math.round(w * (land ? 0.3 : 0.28));                // the runner's place on screen
    const cam = SPEED * t;                                         // the runner's world x (tiles)
    const SX = (wx: number) => Math.round(rx + (wx - cam) * T);

    c.drawImage(sky(w, h, gy, p, kit.dpr), 0, 0, w, h);
    // clouds and two rows of hills drifting by at their own depths
    const cloud = (x: number, y: number, n: number) => {
      c.fillStyle = '#ffffff';
      c.fillRect(x, y + p * 3, n * p, p * 4); c.fillRect(x + p * 2, y + p, (n - 6) * p, p * 3); c.fillRect(x + p * 4, y, (n - 12) * p, p * 2);
      c.fillStyle = '#dceef6'; c.fillRect(x + p, y + p * 6, (n - 2) * p, p);
    };
    for (let i = 0; i < 6; i++) {
      const span = w + 60 * p;
      const x = Math.round((((i * 0.37 * span - cam * T * 0.08) % span) + span) % span - 30 * p);
      cloud(Math.round(x / p) * p, Math.round(gy * (0.12 + (i % 3) * 0.12) / p) * p, 22 + (i % 3) * 6);
    }
    for (const [k, col, top, period] of [[0.18, '#8cc7a0', 0.5, 44], [0.35, '#5fae6e', 0.66, 30]] as const) {
      const base = gy, peak = Math.round((gy * (1 - top)) / p) * p;
      c.fillStyle = col;
      const off = (cam * T * k) / p;
      for (let x = 0; x < w; x += p) {
        const q = ((x / p + off) % period) / period;
        const hh = Math.round((Math.abs(Math.sin(q * Math.PI)) ** 0.6 * peak * (0.6 + 0.4 * Math.sin((x / p + off) * 0.013))) / p) * p;
        c.fillRect(x, base - hh, p, hh);
      }
    }

    // the ground: grass-capped dirt tiles, none over the pit
    const first = Math.floor(cam - rx / T) - 1, last = Math.ceil(cam + (w - rx) / T) + 1;
    for (let i = first; i <= last; i++) {
      if (i >= PIT[0] && i < PIT[1]) continue;
      const x = SX(i);
      c.fillStyle = '#c58f5c'; c.fillRect(x, gy, T, h - gy);
      // speckles in the dirt, the same for every tile
      c.fillStyle = '#9f6f43';
      for (let k = 0; k < 6; k++) c.fillRect(x + ((k * 37 + i * 13) % 9) * p, gy + p * 5 + ((k * 23) % 14) * p * 2, p, p);
      c.fillStyle = '#e0aa76'; c.fillRect(x + ((i * 7) % 8) * p, gy + p * 9, p, p);
      // grass cap with a stepped edge
      c.fillStyle = '#80be1f'; c.fillRect(x, gy, T, p * 3);
      for (let k = 0; k < 10; k += 2) if ((k + i) % 3 !== 1) c.fillRect(x + k * p, gy + p * 3, p * 2, p);
      c.fillStyle = '#a5dc4a'; c.fillRect(x, gy, T, p);
      c.fillStyle = '#5d8f12'; c.fillRect(x + p * 4, gy + p * 2, p, p);
      // the pit's walls
      if (i === PIT[0] - 1) { c.fillStyle = INK; c.fillRect(x + T - p, gy, p, h - gy); }
      if (i === PIT[1]) { c.fillStyle = INK; c.fillRect(x, gy, p, h - gy); }
      // a tuft now and then
      if ((i * 7) % 5 === 0) { c.fillStyle = '#5d8f12'; c.fillRect(x + p * 3, gy - p * 2, p, p * 2); c.fillRect(x + p * 5, gy - p * 3, p, p * 3); c.fillRect(x + p * 7, gy - p * 2, p, p * 2); }
    }
    // the pit's dark depth
    {
      const x0 = SX(PIT[0]), x1 = SX(PIT[1]);
      if (x1 > 0 && x0 < w) {
        c.fillStyle = '#1d2a3a'; c.fillRect(x0, gy + p * 4, x1 - x0, h - gy);
        c.fillStyle = '#2b3d52'; c.fillRect(x0, gy + p * 4, x1 - x0, p * 2);
      }
    }

    // the runner's height above the ground at t (tiles) and whether it is in the air
    let air = 0, inAir = false;
    for (const j of JUMPS) {
      const q = (t - j.at) / j.dur;
      if (q > 0 && q < 1) { air = 4 * j.hgt * q * (1 - q); inAir = true; }
    }
    const land1 = JUMPS.map((j) => j.at + j.dur);

    // the coins and the gem in an arc over the pit
    const j0 = JUMPS[0];
    COIN_Q.forEach((q, n) => {
      const wx = SPEED * (j0.at + q * j0.dur);
      const wy = 4 * j0.hgt * q * (1 - q) + 0.7;
      const taken = j0.at + q * j0.dur;
      const x = SX(wx), y = gy - wy * T;
      if (t < taken) {
        if (n === 2) gem(c, x, y + Math.sin(t * 6) * p, p);
        else coin(c, x, y, p * 0.8, Math.abs(Math.cos(t * 5 + n)) * 0.6 + 0.4);
      } else {
        const e = t - taken;
        if (e < 0.4) {
          twinkle(c, x, y - e * T * 1.5, p, 1 - e / 0.4, n === 2 ? '#c8fbff' : '#fee481');
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + 0.6;
            c.fillStyle = n === 2 ? '#3ee6ff' : '#ffcc00';
            c.fillRect(Math.round(x + Math.cos(a) * T * 1.4 * e * 2), Math.round(y + Math.sin(a) * T * 1.4 * e * 2), p, p);
          }
        }
      }
    });
    // a trail of coins further on, after the checkpoint
    for (let k = 0; k < 8; k++) {
      const wx = 25 + k * 1.2;
      coin(c, SX(wx), gy - T * (1.1 + 0.6 * Math.sin(k * 0.8)), p * 0.8, Math.abs(Math.cos(t * 5 + k)) * 0.6 + 0.4);
    }

    // the slime bounces in place and squashes as the runner sails over it
    {
      const x = SX(SLIME_X);
      const over = 1 - Math.min(1, Math.abs(t - (JUMPS[1].at + JUMPS[1].dur / 2)) / 0.25);
      const b = Math.abs(Math.sin(t * 7));
      sprite(c, SLIME, SLIME_PAL, x, gy - Math.round(b * p * 2), p, 1 + 0.1 * (1 - b) + 0.15 * over, 1 - 0.12 * (1 - b) - 0.2 * over);
    }
    // the checkpoint: the flag shoots up the pole as the runner passes
    {
      const x = SX(FLAG_X), top = gy - T * 3.2;
      const passed = FLAG_X / SPEED;
      const up = seg(t, passed, passed + 0.3);
      c.fillStyle = INK; c.fillRect(x - p, top - p, p * 3, gy - top + p);
      c.fillStyle = '#c7d5d5'; c.fillRect(x, top, p, gy - top);
      c.fillStyle = '#ffcc00'; c.fillRect(x - p, top - p * 2, p * 3, p * 2);
      const fy = Math.round(gy - T * 0.9 - (gy - T * 0.9 - top - p) * (up * up * (3 - 2 * up)));
      c.fillStyle = INK; c.fillRect(x + p, fy - p, p * 9, p * 7);
      c.fillStyle = up >= 1 ? '#73cd4b' : '#e8433a'; c.fillRect(x + p, fy, p * 8, p * 5);
      c.fillStyle = up >= 1 ? '#b1e39b' : '#ff8a7a'; c.fillRect(x + p, fy, p * 8, p);
      const e = t - passed - 0.3;
      if (e > 0 && e < 0.9) {
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2;
          const d = T * (0.6 + e * 2.4);
          twinkle(c, x + p * 5 + Math.cos(a) * d, top + p * 3 + Math.sin(a) * d * 0.8, p, (1 - e / 0.9) * (0.6 + 0.4 * Math.sin(t * 20 + k)), k % 2 ? '#fee481' : '#ffffff');
        }
      }
    }

    // the runner: its shadow, dust on take-off and landing, the sprite
    {
      const feet = gy - Math.round(air * T);
      if (!(cam > PIT[0] && cam < PIT[1] && !inAir)) {
        c.fillStyle = 'rgba(0,0,0,0.25)';
        const sw = Math.round(T * (0.8 - Math.min(0.5, air * 0.12)));
        c.fillRect(rx - sw / 2, gy - p, sw, p);
      }
      for (const at of [...JUMPS.map((j) => j.at), ...land1]) {
        const e = t - at;
        if (e < 0 || e > 0.3) continue;
        c.fillStyle = `rgba(255,255,255,${0.8 * (1 - e / 0.3)})`;
        for (let k = 0; k < 3; k++) c.fillRect(Math.round(rx - p * 4 - k * p * 3 - e * T * 2), gy - p * (2 + k % 2), p * 2, p * 2);
      }
      // speed lines behind it
      c.fillStyle = 'rgba(255,255,255,0.55)';
      for (let k = 0; k < 3; k++) {
        const ly = feet - T * (0.35 + k * 0.35), lx = rx - T * (1.2 + ((t * 4 + k * 0.4) % 1) * 1.6);
        c.fillRect(Math.round(lx), Math.round(ly), Math.round(T * 0.6), p);
      }
      const frame = inAir ? JUMP : Math.floor(t * 10) % 2 ? RUN_A : RUN_B;
      const squash = land1.some((l) => t > l && t < l + 0.1) ? 0.85 : 1;
      sprite(c, frame, RUNNER_PAL, rx, feet, p, 2 - squash, squash);
    }
  },
});
