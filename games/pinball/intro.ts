// Pinball's boot intro (src/core/intro-kit.ts `sceneIntro`): the Neon Nights table in the game's
// chunky pixel look, under an LED dot grid. The plunger pulls back and fires the silver ball up the
// lane and round the arch; it cracks off the three pop bumpers (each flashing and lighting a
// rollover light), falls to the left flipper, which flicks it up into the target bank for a
// table-wide flash; then it keeps playing behind the logo.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const PINK = '#ff4fa3', CYAN = '#3ee6ff', GOLD = '#ffd23f', AMBER = '#ffb54d', RED = '#ff3b2a', INK = '#07040f';

// the table in its own units (400 × 600); the low-res canvas has one pixel per 3 units
const TW = 400, TH = 600, CELL = 3;
const LW = Math.ceil(TW / CELL), LH = Math.ceil(TH / CELL);
const P = (v: number) => Math.round(v / CELL);
const BALL = 13, BR = 30;
const BUMPERS: Array<[number, number]> = [[150, 190], [250, 190], [200, 272]];
const LIGHTS = [150, 200, 250];             // rollover lights along the top (x), at y 78
const FLIP_L: [number, number] = [112, 512], FLIP_R: [number, number] = [244, 512], FLEN = 66;
const REST = 0.5, UP = -0.42;               // flipper angles (rad, left flipper; the right one mirrored)

/** A filled pixel disc (rows of rects, hard edges). */
function disc(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, col: string): void {
  c.fillStyle = col;
  for (let j = -r; j <= r; j++) {
    const half = Math.round(Math.sqrt(Math.max(0, r * r - j * j + r * 0.5)));
    c.fillRect(cx - half, cy + j, half * 2 + 1, 1);
  }
}

/** A hard pixel line from (x0, y0) to (x1, y1) (px), `s` px thick. */
function line(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, s: number, col: string): void {
  c.fillStyle = col;
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) c.fillRect(Math.round(lerp(x0, x1, i / n) - s / 2), Math.round(lerp(y0, y1, i / n) - s / 2), s, s);
}

let tableCv: HTMLCanvasElement | null = null;
/** The still playfield (low-res): the arch in chrome, the violet field with its dot grid, rails, guides, slings, targets, apron. */
function table(): HTMLCanvasElement {
  if (tableCv) return tableCv;
  tableCv = document.createElement('canvas');
  tableCv.width = LW; tableCv.height = LH;
  const c = tableCv.getContext('2d')!;
  const R = LW / 2;
  const half = (y: number, inset: number) => (y >= R ? R - inset : Math.round(Math.sqrt(Math.max(0, (R - inset) ** 2 - (R - y) ** 2))));
  for (let y = 0; y < LH; y++) {
    const a = half(y, 0), b = half(y, 2), d = half(y, 3);
    if (a <= 0) continue;
    c.fillStyle = '#c9d1dc'; c.fillRect(R - a, y, a * 2, 1);
    c.fillStyle = INK; c.fillRect(R - b, y, b * 2, 1);
    // the field: deep violet, a little lighter at the top
    const k = y / LH;
    c.fillStyle = `rgb(${Math.round(lerp(40, 12, k))},${Math.round(lerp(20, 7, k))},${Math.round(lerp(100, 44, k))})`;
    c.fillRect(R - d, y, d * 2, 1);
  }
  // the LED dot grid
  c.fillStyle = 'rgba(62,230,255,0.14)';
  for (let y = 4; y < LH - 18; y += 4) for (let x = 2; x < LW; x += 4) if (Math.abs(x - R) < half(y, 4) - 1) c.fillRect(x, y, 1, 1);
  // the plunger lane's rail and the arch's inner guide
  line(c, P(352), P(250), P(352), LH - 1, 2, '#c9d1dc');
  line(c, P(352) + 1, P(250), P(352) + 1, LH - 1, 1, '#5c6472');
  // inlane guides, lit cyan, down to the flippers
  line(c, P(14), P(400), P(FLIP_L[0]) - 2, P(FLIP_L[1]) - 1, 2, CYAN);
  line(c, P(342), P(400), P(FLIP_R[0]) + 2, P(FLIP_R[1]) - 1, 2, CYAN);
  // the slingshots: pink triangles with a white kicker edge
  for (const m of [1, -1]) {
    const bx = m > 0 ? P(52) : P(304);
    for (let j = 0; j < 22; j++) { const wdt = Math.round((j / 22) * 10); c.fillStyle = PINK; c.fillRect(m > 0 ? bx : bx - wdt, P(410) + j, wdt, 1); }
    line(c, bx + m * 1, P(410) + 1, bx + m * 10, P(410) + 21, 1, '#ffffff');
  }
  // the apron and the drain
  c.fillStyle = '#2e333c'; c.fillRect(0, P(560), P(352), LH - P(560));
  c.fillStyle = '#5c6472'; c.fillRect(0, P(560), P(352), 1);
  c.fillStyle = INK; c.fillRect(P(150), P(560), P(56), LH - P(560));
  // the target bank's slot
  c.fillStyle = INK; c.fillRect(P(160), P(108), P(84), 6);
  return tableCv;
}

let gridCv: HTMLCanvasElement | null = null;
let gridKey = '';
/** The cabinet round the table: dark violet with a coarse LED grid (cached per size). */
function cabinet(w: number, h: number, u: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (gridCv && gridKey === key) return gridCv;
  gridKey = key;
  gridCv = document.createElement('canvas');
  gridCv.width = Math.round(w); gridCv.height = Math.round(h);
  const c = gridCv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#160c34'); g.addColorStop(1, '#0b0620');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const s = Math.max(6, Math.round(14 * u)), d = Math.max(2, Math.round(3 * u));
  c.fillStyle = 'rgba(255,79,163,0.09)';
  for (let y = s / 2; y < h; y += s) for (let x = s / 2; x < w; x += s) c.fillRect(Math.round(x), Math.round(y), d, d);
  // the Neon Nights skyline in big pixels along the foot, a glow on its horizon, lit windows
  const q = Math.max(3, Math.round(6 * u)), base = Math.round(h * (h > w ? 0.86 : 0.8) / q) * q;
  const glow = c.createLinearGradient(0, base - 160 * u, 0, base);
  glow.addColorStop(0, 'rgba(255,79,163,0)'); glow.addColorStop(1, 'rgba(255,79,163,0.28)');
  c.fillStyle = glow; c.fillRect(0, base - 160 * u, w, 160 * u);
  const r = introRng(31);
  for (let x = 0; x < w; ) {
    const bw = (5 + Math.floor(r() * 9)) * q, bh = (8 + Math.floor(r() * 26)) * q;
    c.fillStyle = INK; c.fillRect(x, base - bh, bw, h - base + bh);
    c.fillStyle = '#1d1048'; c.fillRect(x + q, base - bh + q, bw - 2 * q, h - base + bh);
    for (let wy = base - bh + 3 * q; wy < base - q; wy += 3 * q) for (let wx = x + 2 * q; wx < x + bw - 2 * q; wx += 2 * q) {
      const k = r();
      if (k < 0.5) continue;
      c.fillStyle = k < 0.7 ? 'rgba(62,230,255,0.75)' : k < 0.88 ? 'rgba(255,79,163,0.75)' : 'rgba(255,181,77,0.8)';
      c.fillRect(wx, wy, q, q);
    }
    x += bw + Math.floor(r() * 3) * q;
  }
  c.fillStyle = '#0b0620'; c.fillRect(0, base, w, h - base);
  c.fillStyle = PINK; c.fillRect(0, base, w, q);
  // a big pixel moon high on the left
  const mx = Math.round(w * 0.12 / q) * q, my = Math.round(h * 0.16 / q) * q, mr = 9;
  for (let j = -mr; j <= mr; j++) {
    const half = Math.round(Math.sqrt(mr * mr - j * j));
    c.fillStyle = j < -mr / 3 ? '#fff1c0' : '#ffd23f'; c.fillRect(mx - half * q, my + j * q, (half * 2 + 1) * q, q);
  }
  return gridCv;
}

// ---------------------------------------------------------------- the ball's run

const contact = (b: number, dx: number, dy: number): [number, number] => {
  const l = Math.hypot(dx, dy);
  return [BUMPERS[b][0] + (dx / l) * (BR + BALL), BUMPERS[b][1] + (dy / l) * (BR + BALL)];
};
const tipRest = (pv: [number, number], m: number, along: number): [number, number] => {
  // a point on top of a resting flipper, `along` of its length out from the pivot
  const a = REST, dx = Math.cos(a) * m, dy = Math.sin(a);
  return [pv[0] + dx * FLEN * along + dy * (BALL + 4) * m, pv[1] + dy * FLEN * along - Math.cos(a) * (BALL + 4)];
};
const LAUNCH = 1.3, ARC0 = 1.55, ARC1 = 1.92;
const HITS: Array<[number, number]> = [[2.02, 0], [2.15, 1], [2.27, 2], [3.62, 0], [3.86, 1]];
const FLIP1 = 2.7, TARGET = 3.02, FLIP2 = 4.42;
const ARC_C: [number, number] = [200, 200], ARC_R = 176;
type Key = [number, number, number, 'lin' | 'in' | 'out'];
const KEYS: Key[] = [
  [ARC1, ARC_C[0] + Math.cos(-2.8) * ARC_R, ARC_C[1] + Math.sin(-2.8) * ARC_R, 'lin'],
  [2.02, ...contact(0, -1, -0.45), 'lin'],
  [2.15, ...contact(1, -1, -0.3), 'lin'],
  [2.27, ...contact(2, 0.5, -1), 'lin'],
  [FLIP1, ...tipRest(FLIP_L, 1, 0.62), 'in'],
  [TARGET, 202, 132, 'out'],
  [3.36, 182, 330, 'in'],
  [3.62, ...contact(0, 0.35, 1), 'lin'],
  [3.86, ...contact(1, -0.2, 1), 'lin'],
  [FLIP2, ...tipRest(FLIP_R, -1, 0.62), 'in'],
  [4.78, 252, 92, 'out'],
  [5.3, 310, 260, 'in'],
];
function ballAt(t: number): [number, number] {
  if (t < LAUNCH) return [378, 548 + 16 * E.inOut(seg(t, 0.75, 1.22))];
  if (t < ARC0) { const p = seg(t, LAUNCH, ARC0); return [378, lerp(560, 200, p * (2 - p))]; }
  if (t < ARC1) { const a = lerp(0, -2.8, seg(t, ARC0, ARC1)); return [ARC_C[0] + Math.cos(a) * ARC_R, ARC_C[1] + Math.sin(a) * ARC_R]; }
  for (let i = 1; i < KEYS.length; i++) {
    const [t1, x1, y1, ease] = KEYS[i], [t0, x0, y0] = KEYS[i - 1];
    if (t <= t1) {
      const p = seg(t, t0, t1);
      const q = ease === 'in' ? p * p : ease === 'out' ? 1 - (1 - p) * (1 - p) : p;
      return [lerp(x0, x1, q), lerp(y0, y1, q)];
    }
  }
  const l = KEYS[KEYS.length - 1];
  return [l[1], l[2]];
}
/** A flipper's angle: up from its flick time for a moment, then back down. */
const flipAngle = (t: number, at: number) => {
  const up = E.out(seg(t, at - 0.04, at + 0.04)), down = E.inOut(seg(t, at + 0.22, at + 0.4));
  return lerp(REST, UP, up * (1 - down));
};

let low: HTMLCanvasElement | null = null;

export const PINBALL_INTRO = sceneIntro({
  background: '#0b0620',
  dimColor: '8,4,22',
  scene(c, t, w, h, u) {
    c.drawImage(cabinet(w, h, u), 0, 0, w, h);
    // the table's place: as big as fits above the lockup
    const k = Math.min((w * 0.9) / TW, ((h - 150 * u) * 0.98) / TH);
    const tw = TW * k, th = TH * k;
    const tx = Math.round(w / 2 - tw / 2), ty = Math.round(Math.max(8 * u, (h - 150 * u) / 2 - th / 2));

    low ??= document.createElement('canvas');
    low.width = LW; low.height = LH;
    const g = low.getContext('2d')!;
    g.clearRect(0, 0, LW, LH);
    g.drawImage(table(), 0, 0);

    // the rollover lights: one more lit with each bumper hit; all chase after the target bank
    const hitsSoFar = HITS.filter(([at]) => t >= at).length;
    const chase = t >= TARGET;
    LIGHTS.forEach((lx, i) => {
      const lit = chase ? Math.floor(t * 10 + i) % 3 !== 0 : i < hitsSoFar;
      g.fillStyle = INK; g.fillRect(P(lx) - 3, P(78) - 3, 6, 6);
      g.fillStyle = lit ? AMBER : '#4a2a10'; g.fillRect(P(lx) - 2, P(78) - 2, 4, 4);
      if (lit) { g.fillStyle = '#fff1c0'; g.fillRect(P(lx) - 1, P(78) - 1, 2, 1); }
    });
    // the target bank: three gold targets; the middle one drops when hit
    for (let i = 0; i < 3; i++) {
      const x = P(166 + i * 26), drop = i === 1 && t >= TARGET && t < TARGET + 1.6;
      if (drop) continue;
      const flash = t >= TARGET && t < TARGET + 0.2;
      g.fillStyle = INK; g.fillRect(x - 1, P(108) - 1, P(24) + 2, 6);
      g.fillStyle = flash ? '#ffffff' : GOLD; g.fillRect(x, P(108), P(24), 4);
      g.fillStyle = '#fff6c0'; g.fillRect(x, P(108), P(24), 1);
    }
    // the bumpers: pink skirt, white cap, a gold star; a hit flashes and swells them
    BUMPERS.forEach(([bx, by], i) => {
      const last = HITS.filter(([at, b]) => b === i && t >= at).map(([at]) => at).pop();
      const f = last === undefined ? 0 : 1 - seg(t, last, last + 0.28);
      const x = P(bx), y = P(by), r = P(BR) + (f > 0.5 ? 1 : 0);
      disc(g, x, y, r + 1, INK);
      disc(g, x, y, r, f > 0 ? '#ffd0ea' : '#8a1f58');
      disc(g, x, y, r - 1, f > 0 ? '#ffffff' : PINK);
      disc(g, x, y, r - 4, '#d9dde6');
      disc(g, x, y, r - 5, f > 0 ? '#fffbe0' : '#ffffff');
      g.fillStyle = f > 0 ? PINK : GOLD;
      g.fillRect(x - 1, y - 3, 2, 6); g.fillRect(x - 3, y - 1, 6, 2);
    });
    // the plunger: a spring in the lane, pulled back and let go
    const pull = t < LAUNCH ? E.inOut(seg(t, 0.75, 1.22)) : Math.max(0, 1 - seg(t, LAUNCH, LAUNCH + 0.06)) ;
    const py = P(566 + 16 * pull);
    for (let y = py + 3; y < LH; y += 2) { g.fillStyle = (y - py) % 4 === 1 ? '#c9d1dc' : '#5c6472'; g.fillRect(P(366), y, P(24), 1); }
    g.fillStyle = RED; g.fillRect(P(364), py, P(28), 3);
    g.fillStyle = '#ffb0a8'; g.fillRect(P(364), py, P(28), 1);
    // the flippers
    const flipper = (pv: [number, number], m: number, a: number) => {
      const x0 = P(pv[0]), y0 = P(pv[1]);
      const x1 = x0 + Math.cos(a) * m * P(FLEN), y1 = y0 + Math.sin(a) * P(FLEN);
      line(g, x0, y0, x1, y1, 5, INK);
      line(g, x0, y0, x1, y1, 3, RED);
      line(g, x0, y0 - 1, x1, y1 - 1, 1, '#ff9a90');
      disc(g, x0, y0, 2, '#c9d1dc');
    };
    flipper(FLIP_L, 1, flipAngle(t, FLIP1));
    flipper(FLIP_R, -1, flipAngle(t, FLIP2));

    // sparks off each bumper hit and off the target bank
    for (const [at, b] of [...HITS, [TARGET, -1] as [number, number]]) {
      const s = t - at;
      if (s < 0 || s > 0.45) continue;
      const [ox, oy] = b < 0 ? [202, 118] : ballAt(at);
      const r = introRng(Math.round(at * 100));
      for (let i = 0; i < (b < 0 ? 16 : 8); i++) {
        const a = r() * Math.PI * 2, v = (60 + r() * (b < 0 ? 160 : 90)) * s;
        g.fillStyle = [GOLD, '#ffffff', PINK, CYAN][i % 4];
        g.fillRect(P(ox + Math.cos(a) * v * CELL), P(oy + Math.sin(a) * v * CELL), 1, 1);
      }
    }
    // the ball with a short trail when it is quick
    const [bx, by] = ballAt(t);
    const [qx, qy] = ballAt(t - 0.03);
    if (Math.hypot(bx - qx, by - qy) > 8) {
      g.fillStyle = 'rgba(62,230,255,0.5)'; g.fillRect(P(qx) - 1, P(qy) - 1, 3, 3);
      const [rx, ry] = ballAt(t - 0.06);
      g.fillStyle = 'rgba(62,230,255,0.25)'; g.fillRect(P(rx) - 1, P(ry) - 1, 2, 2);
    }
    const ballRows = ['..kkk..', '.kwwgk.', 'kwwggsk', 'kwgggsk', 'kggssdk', '.ksssk.', '..kkk..'];
    const ox = P(bx) - 3, oy = P(by) - 3;
    ballRows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.') return;
      g.fillStyle = ch === 'k' ? INK : ch === 'w' ? '#ffffff' : ch === 'g' ? '#d6dce6' : ch === 's' ? '#8f98a8' : '#4d5462';
      g.fillRect(ox + i, oy + j, 1, 1);
    }));
    // the target bank's jackpot: the whole field flashes gold for a moment
    const jf = 1 - seg(t, TARGET, TARGET + 0.35);
    if (t >= TARGET && jf > 0) { g.fillStyle = `rgba(255,210,63,${0.35 * jf})`; g.fillRect(0, 0, LW, LH); }

    // neon tubes round the table, pulsing; then the table itself, pixels kept hard
    const glow = 0.55 + 0.25 * Math.sin(t * 4) + (t >= TARGET ? 0.3 * jf : 0);
    const pz = Math.max(2, Math.round(4 * u));
    c.fillStyle = `rgba(255,79,163,${Math.min(1, glow)})`;
    c.fillRect(tx - 3 * pz, ty + th * 0.33, pz, th * 0.67);
    c.fillRect(tx + tw + 2 * pz, ty + th * 0.33, pz, th * 0.67);
    c.fillStyle = `rgba(62,230,255,${Math.min(1, glow)})`;
    c.fillRect(tx - 5 * pz, ty + th * 0.4, pz, th * 0.6);
    c.fillRect(tx + tw + 4 * pz, ty + th * 0.4, pz, th * 0.6);
    c.imageSmoothingEnabled = false;
    c.drawImage(low, tx, ty, tw, th);
    c.imageSmoothingEnabled = true;
  },
});
