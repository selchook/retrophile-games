// Asteroid Storm's boot intro (src/core/intro-kit.ts `sceneIntro`): the vector cabinet's black
// field in chunky pixels. Stars drift, the ice-blue ship rises in on its flame, a big rock tumbles
// down at it, one laser splits it in two and the ship slides under each half to shatter it into
// sparks and a shock ring; then the Asteroid Storm logo lands. Canvas only, nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const INK = '#03040a';

/** The ship, the theme's blue pixel fighter (13 × 13 cells) pointing up. */
const SHIP = [
  '......k......',
  '.....kbk.....',
  '.....kbk.....',
  '....kbwbk....',
  '....kbcbk....',
  '.k.kbbcbbk.k.',
  'kbkkbbbbbkkbk',
  'kbbbbbbbbbbbk',
  'kbbbkbbbkbbbk',
  'kk.kkbbbkk.kk',
  '....kkokk....',
  '.....kok.....',
  '......o......',
];
const SHIP_PAL: Record<string, string> = { k: INK, b: '#2a8fe0', w: '#d8f0ff', c: '#6fd8ff', o: '#ff9a3d' };

function ship(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  SHIP.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = SHIP_PAL[ch];
    c.fillRect(x + i * p, y + j * p, p, p);
  }));
}

// a jagged pixel rock, painted once per (radius in cells, seed, pixel size)
const rocks = new Map<string, HTMLCanvasElement>();
function rockSprite(cells: number, seed: number, p: number): HTMLCanvasElement {
  const key = `${cells}|${seed}|${p}`;
  const hit = rocks.get(key);
  if (hit) return hit;
  const n = 2 * cells + 3;
  const cv = document.createElement('canvas');
  cv.width = cv.height = n * p;
  const c = cv.getContext('2d')!;
  const r = introRng(seed * 97 + cells);
  const verts = Array.from({ length: 9 }, () => 0.74 + r() * 0.26);
  const reach = (a: number): number => {
    const f = ((a / (Math.PI * 2)) + 1) % 1 * verts.length, i = Math.floor(f), k = f - i;
    return cells * lerp(verts[i % verts.length], verts[(i + 1) % verts.length], k);
  };
  const inside = (i: number, j: number): boolean => {
    const dx = i - (n - 1) / 2, dy = j - (n - 1) / 2;
    return Math.hypot(dx, dy) <= reach(Math.atan2(dy, dx));
  };
  const craters = Array.from({ length: Math.max(2, Math.round(cells / 3)) }, () => [(r() - 0.5) * cells, (r() - 0.5) * cells, 0.8 + r() * cells * 0.18]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (!inside(i, j)) continue;
    const dx = i - (n - 1) / 2, dy = j - (n - 1) / 2, d = Math.hypot(dx, dy) || 1;
    const rim = !inside(i - 1, j) || !inside(i + 1, j) || !inside(i, j - 1) || !inside(i, j + 1);
    const lit = (-dx - dy) / (d * Math.SQRT2);
    let col = rim ? INK : lit > 0.5 && d > cells * 0.35 ? '#c4c4cc' : lit < -0.4 ? '#55555f' : '#8a8a96';
    if (!rim && craters.some(([cx, cy, cr]) => Math.hypot(dx - cx, dy - cy) < cr)) col = '#55555f';
    c.fillStyle = col;
    c.fillRect(i * p, j * p, p, p);
  }
  rocks.set(key, cv);
  return cv;
}

/** A rock centred on (x, y), turned in quarter turns so its pixels stay square. */
function rock(c: CanvasRenderingContext2D, x: number, y: number, cells: number, seed: number, p: number, turn: number): void {
  const s = rockSprite(cells, seed, p);
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.rotate((((Math.floor(turn) % 4) + 4) % 4) * Math.PI / 2);
  c.drawImage(s, -s.width / 2, -s.height / 2);
  c.restore();
}

/** Square sparks thrown out of a broken rock from `t0`, and a pixel shock ring. */
function burst(c: CanvasRenderingContext2D, t: number, t0: number, x: number, y: number, p: number, u: number, seed: number, big: boolean): void {
  const s = t - t0;
  if (s < 0) return;
  const r = introRng(seed);
  const n = big ? 34 : 20;
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, v = (90 + r() * (big ? 380 : 260)) * u, life = 0.6 + r() * 0.6;
    const k = r();
    if (s > life) continue;
    const q = Math.max(2, Math.round(p * (k < 0.3 ? 2 : 1) * (1 - 0.6 * s / life)));
    c.fillStyle = ['#ffd23f', '#ff9a3d', '#ffffff', '#8a8a96', '#c4c4cc'][i % 5];
    c.fillRect(Math.round(x + Math.cos(a) * v * s), Math.round(y + Math.sin(a) * v * s), q, q);
  }
  const ring = seg(t, t0, t0 + (big ? 0.55 : 0.4));
  if (ring > 0 && ring < 1) {
    const R = (big ? 150 : 90) * u * E.out(ring);
    c.fillStyle = big ? '#6fd8ff' : '#ffb000';
    c.globalAlpha = 1 - ring;
    const steps = Math.max(16, Math.round(R / (p * 1.2)));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      c.fillRect(Math.round(x + Math.cos(a) * R), Math.round(y + Math.sin(a) * R), p, p);
    }
    c.globalAlpha = 1;
  }
  const fl = 1 - seg(t, t0, t0 + 0.18);
  if (fl > 0) {
    c.fillStyle = `rgba(255,240,200,${0.75 * fl})`;
    const q = Math.round((big ? 70 : 46) * u * (1.3 - fl));
    c.fillRect(x - q, y - q / 3, q * 2, q * 2 / 3);
    c.fillRect(x - q / 3, y - q, q * 2 / 3, q * 2);
  }
}

// the beat: the big rock splits at HIT0, the ship takes the halves at HIT1 and HIT2
const HIT0 = 1.75, HIT1 = 2.42, HIT2 = 3.02;
const SHOT = 0.2;

export const STORM_INTRO = sceneIntro({
  background: '#05070f',
  dimColor: '3,4,10',
  scene(c, t, w, h, u) {
    const cx = w / 2, land = w > h;
    c.fillStyle = '#05070f'; c.fillRect(-20, -20, w + 40, h + 40);
    // two faint nebula clouds
    for (const [nx, ny, nr, col] of [[0.24, 0.3, 0.55, '42,143,224'], [0.8, 0.7, 0.5, '255,154,61']] as const) {
      const g = c.createRadialGradient(w * nx, h * ny, 0, w * nx, h * ny, Math.max(w, h) * nr);
      g.addColorStop(0, `rgba(${col},0.14)`); g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }
    // pixel stars in three layers, drifting down slowly and twinkling
    for (let layer = 0; layer < 3; layer++) {
      const r = introRng(41 + layer * 13);
      const q = Math.max(1, Math.round((1 + layer) * u * 1.6));
      const drift = t * (8 + layer * 14) * u;
      for (let i = 0; i < 55; i++) {
        const x = r() * w, y = (r() * h + drift) % h, tw = r();
        c.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * (1 + tw * 3) + tw * 9));
        c.fillStyle = ['#3a4878', '#8fa4d8', '#ffffff'][layer];
        c.fillRect(Math.round(x), Math.round(y), q, q);
      }
    }
    c.globalAlpha = 1;
    // far rocks drifting across the field behind the action
    for (let i = 0; i < 6; i++) {
      const r = introRng(300 + i);
      const x = ((r() * w + (r() - 0.5) * 90 * u * t) % w + w) % w, y = (0.08 + r() * 0.78) * h;
      c.globalAlpha = 0.3 + 0.1 * (i % 3);
      rock(c, x, y, 3 + (i % 3), 7 + i, Math.max(2, Math.round((land ? 5 : 6) * u)), t * 0.7 + i);
    }
    c.globalAlpha = 1;

    const p = Math.max(3, Math.round((land ? 8 : 10) * u));
    const k = p / 8;                                     // the beat's scale (sizes and speeds)
    const sw = 13 * p;
    const baseY = h * (land ? 0.66 : 0.64);
    const topY = h * (land ? 0.2 : 0.27);
    // the big rock tumbles down toward the ship
    const R0x = (s: number) => cx + lerp(170, 30, s) * k, R0y = (s: number) => lerp(-120 * k, topY + 30 * k, s);
    const s0 = seg(t, 0.4, HIT0);
    const sx = R0x(1), sy = R0y(1);
    // the halves fly apart from the split
    const room = w / 2 - 110 * k;                         // how far a half may fly and the ship still follow
    const v1 = Math.min(230 * k, room / (HIT1 - HIT0)), v2 = Math.min(190 * k, (room - 30 * k) / (HIT2 - HIT0));
    const m1 = (tt: number) => ({ x: sx - v1 * (tt - HIT0), y: sy - 30 * k * (tt - HIT0) + 30 * k * Math.sin((tt - HIT0) * 2) });
    const m2 = (tt: number) => ({ x: sx + v2 * (tt - HIT0), y: sy + 40 * k * (tt - HIT0) });
    const t1 = m1(HIT1).x, t2 = m2(HIT2).x;
    // the ship: rises in on its flame, then slides under each half
    const rise = E.outBack(seg(t, 0.75, 1.4));
    let fx = cx + 30 * k;
    fx = lerp(fx, t1, E.inOut(seg(t, 1.8, HIT1 - SHOT - 0.03)));
    fx = lerp(fx, t2, E.inOut(seg(t, HIT1 + 0.02, HIT2 - SHOT - 0.03)));
    const fy = lerp(h + sw, baseY, rise) + Math.sin(t * 3) * 4 * k;
    // rocks
    if (t < HIT0) rock(c, R0x(s0), R0y(s0), 11, 4, p, t * 2.2);
    else {
      if (t < HIT1) { const m = m1(t); rock(c, m.x, m.y, 7, 2, p, t * 3); }
      if (t < HIT2) { const m = m2(t); rock(c, m.x, m.y, 7, 5, p, -t * 3); }
    }
    burst(c, t, HIT0, sx, sy, p, k, 11, false);
    burst(c, t, HIT1, t1, m1(HIT1).y, p, k, 12, false);
    burst(c, t, HIT2, t2, m2(HIT2).y, p, k, 13, true);
    // the lasers: short cyan bars from the nose straight up
    const nose = fy - sw / 2;
    for (const [hit, tx, ty] of [[HIT0, sx, sy], [HIT1, t1, m1(HIT1).y], [HIT2, t2, m2(HIT2).y]]) {
      const go = seg(t, hit - SHOT, hit);
      if (go <= 0 || go >= 1) continue;
      const ly = lerp(nose, ty, go);
      c.fillStyle = INK; c.fillRect(Math.round(tx - p), Math.round(ly), p * 2, p * 6);
      c.fillStyle = '#6fd8ff'; c.fillRect(Math.round(tx - p / 2), Math.round(ly), p, p * 6);
      c.fillStyle = '#ffffff'; c.fillRect(Math.round(tx - p / 2), Math.round(ly), p, p * 2);
    }
    // the flame, brighter while it climbs or slides
    if (rise > 0) {
      const push = 1 + (t < 1.4 ? 1 : 0) + (Math.abs(fx - (cx + 30 * k)) > 2 && t < HIT2 ? 0.3 : 0);
      const fl = Math.round(p * (1.5 + Math.abs(Math.sin(t * 37)) * 1.5) * push);
      c.fillStyle = '#ff9a3d'; c.fillRect(Math.round(fx - p / 2), Math.round(fy + sw / 2), p, fl);
      c.fillStyle = '#ffd23f'; c.fillRect(Math.round(fx - p / 2), Math.round(fy + sw / 2), p, Math.round(fl / 2));
      ship(c, Math.round(fx - sw / 2), Math.round(fy - sw / 2), p);
    }
    // a muzzle blink at each shot
    for (const hit of [HIT0, HIT1, HIT2]) {
      const blink = seg(t, hit - SHOT, hit - SHOT + 0.08);
      if (blink > 0 && blink < 1) {
        c.fillStyle = '#ffffff';
        c.fillRect(Math.round(fx - p * 1.5), Math.round(nose - p * 2), p * 3, p * 2);
      }
    }
  },
});
