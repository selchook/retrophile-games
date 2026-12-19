// Tower Defense's boot intro (src/core/intro-kit.ts `sceneIntro`): the battlefield from above in the
// game's pixel look, a dirt road winding over the mown lawn to the red-and-white barrier. Toy robot
// tanks trundle down the road; the cyan build cursor blinks on the grass, the gun turret drops onto
// its stone base in a ring of dust, swings round and pops the robots one after another into
// pixel bursts, bolts and gold coins; then the logo lands. Hard pixels on a 2D canvas, nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const INK = '#0d0b12', ARMY = '#4f7a28', ARMY_HI = '#7aa84a', ARMY_LO = '#33501a';
const DIRT = '#bb8044', RIM = '#7a4f27', GOLD = '#ffd23f', CYAN = '#3ee6ff';

const BUILD = 1.32;            // the turret lands
const SPEED = 4;               // robots, cells a second
/** Each robot's place along the road at t = 0 (cells); it takes two hits. */
const ROBOTS = [3, -0.6, -4.2];
/** The turret's shots: when each leaves the barrel, and which robot it is for. */
const SHOTS = [1.64, 1.9, 2.14, 2.4, 2.64, 2.9];
const FLY = 0.11;

interface Layout { cols: number; rows: number; road: Array<[number, number]>; turret: [number, number]; gate: [number, number, boolean] }
/** The road (cell centres), the turret's cell and the barrier, for each shape of screen. */
function layout(portrait: boolean, cols: number, rows: number): Layout {
  if (!portrait) return {
    cols, rows,
    road: [[-3, 3], [13, 3], [13, 8], [cols + 3, 8]],
    turret: [9, 6], gate: [cols - 2, 8, false],
  };
  return {
    cols, rows,
    road: [[3, -3], [3, 8], [8, 8], [8, 15], [cols + 3, 15]],
    turret: [6, 5], gate: [cols - 2, 15, false],
  };
}

/** A point `d` cells along the road, and the direction it runs there. */
function along(road: Array<[number, number]>, d: number): { x: number; y: number; dx: number; dy: number } {
  let left = d;
  for (let i = 1; i < road.length; i++) {
    const [ax, ay] = road[i - 1], [bx, by] = road[i];
    const len = Math.abs(bx - ax) + Math.abs(by - ay);
    if (left <= len || i === road.length - 1) {
      const p = Math.max(0, left) / len;
      return { x: lerp(ax, bx, p), y: lerp(ay, by, p), dx: Math.sign(bx - ax), dy: Math.sign(by - ay) };
    }
    left -= len;
  }
  return { x: road[0][0], y: road[0][1], dx: 1, dy: 0 };
}

const cache = new Map<string, HTMLCanvasElement>();
function sprite(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let s = cache.get(key);
  if (!s) {
    s = document.createElement('canvas');
    s.width = Math.max(1, Math.ceil(w)); s.height = Math.max(1, Math.ceil(h));
    paint(s.getContext('2d')!);
    cache.set(key, s);
  }
  return s;
}

/** The lawn in mown squares, the road with its rims and ruts, the barrier: painted once per size. */
function field(w: number, h: number, s: number, L: Layout, dpr: number): HTMLCanvasElement {
  return sprite(`bg|${Math.round(w)}|${Math.round(h)}|${dpr}`, w * dpr, h * dpr, (c) => {
    c.scale(dpr, dpr);
    for (let r = 0; r < L.rows; r++) for (let k = 0; k < L.cols; k++) {
      c.fillStyle = (r + k) % 2 ? '#3f9b4c' : '#43a251';
      c.fillRect(k * s, r * s, s, s);
    }
    const p = Math.max(2, Math.round(s / 12));
    const rnd = introRng(5);
    // tufts and flowers in pixels
    for (let i = 0; i < (L.cols * L.rows) / 2; i++) {
      const x = Math.round((rnd() * w) / p) * p, y = Math.round((rnd() * h) / p) * p;
      c.fillStyle = rnd() < 0.7 ? '#2e7a3a' : ['#ffffff', '#ffe066', '#ff9ecb'][Math.floor(rnd() * 3)];
      c.fillRect(x, y, p, p);
      if (rnd() < 0.5) c.fillRect(x + p, y - p, p, p);
    }
    // the road: the rim, the dirt, two ruts and pebbles
    const seg2 = (a: [number, number], b: [number, number], pad: number, col: string) => {
      const x0 = Math.min(a[0], b[0]) * s + s / 2 - pad, y0 = Math.min(a[1], b[1]) * s + s / 2 - pad;
      const x1 = Math.max(a[0], b[0]) * s + s / 2 + pad, y1 = Math.max(a[1], b[1]) * s + s / 2 + pad;
      c.fillStyle = col; c.fillRect(Math.round(x0), Math.round(y0), Math.round(x1 - x0), Math.round(y1 - y0));
    };
    for (let i = 1; i < L.road.length; i++) seg2(L.road[i - 1], L.road[i], s * 0.62, INK);
    for (let i = 1; i < L.road.length; i++) seg2(L.road[i - 1], L.road[i], s * 0.58, RIM);
    for (let i = 1; i < L.road.length; i++) seg2(L.road[i - 1], L.road[i], s * 0.46, DIRT);
    for (let i = 1; i < L.road.length; i++) { seg2(L.road[i - 1], L.road[i], s * 0.2, '#a87038'); seg2(L.road[i - 1], L.road[i], s * 0.12, DIRT); }
    for (let i = 0; i < L.cols * 6; i++) {
      const q = along(L.road, rnd() * 80);
      c.fillStyle = rnd() < 0.5 ? '#8a5a2a' : '#e0a868';
      c.fillRect(Math.round(((q.x + 0.5) * s + (rnd() - 0.5) * s * 0.8) / p) * p, Math.round(((q.y + 0.5) * s + (rnd() - 0.5) * s * 0.8) / p) * p, p, p);
    }
    // the red-and-white barrier across the road at the base
    const [gx, gy] = L.gate;
    const bx = gx * s + s * 0.4, by = gy * s - s * 0.2;
    c.fillStyle = INK; c.fillRect(bx - p, by - p, p * 4, s * 1.4 + 2 * p);
    for (let k = 0, y = by; y < by + s * 1.4; y += p * 3, k++) { c.fillStyle = k % 2 ? '#ffffff' : '#e8342a'; c.fillRect(bx, y, p * 2, Math.min(p * 3, by + s * 1.4 - y)); }
    // sandbags flanking it
    for (const yy of [by - s * 0.5, by + s * 1.5]) {
      c.fillStyle = INK; c.fillRect(bx - s * 0.3 - p, yy - p, s * 0.9 + 2 * p, s * 0.4 + 2 * p);
      c.fillStyle = '#c9b07a'; c.fillRect(bx - s * 0.3, yy, s * 0.9, s * 0.4);
      c.fillStyle = '#a8905a'; c.fillRect(bx + s * 0.15, yy, p, s * 0.4);
    }
  });
}

/** The game's gun turret seen from above on its stone base (the theme's), barrel at angle `a`. */
function turret(c: CanvasRenderingContext2D, cx: number, cy: number, p: number, a: number, flash: boolean): void {
  const base = ['..kkkkkkkk..', '.kssssssssk.', 'ksssllssllsk', 'kslssssssssk', 'kssssddssssk', 'ksssddddsssk', 'ksssddddsssk', 'kssssddssssk', 'kssssssssslk', 'ksllssssllsk', '.kssssssssk.', '..kkkkkkkk..'];
  const ox = Math.round(cx - 6 * p), oy = Math.round(cy - 6 * p);
  base.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'k' ? INK : ch === 's' ? '#9aa1ab' : ch === 'l' ? '#c3c9d1' : '#6b717c';
    c.fillRect(ox + i * p, oy + j * p, p, p);
  }));
  c.save();
  c.translate(Math.round(cx), Math.round(cy));
  c.rotate(a);
  c.fillStyle = INK; c.fillRect(-p * 1.5, -p * 8, p * 3, p * 7);
  c.fillStyle = '#5c6372'; c.fillRect(-p * 0.5 - 1, -p * 8 + 1, p + 2, p * 6);
  c.fillStyle = '#c3c9d1'; c.fillRect(-p * 0.5, -p * 8 + 1, p * 0.5, p * 6);
  if (flash) {
    c.fillStyle = 'rgba(255,210,80,0.95)'; c.fillRect(-p * 2, -p * 11, p * 4, p * 3);
    c.fillStyle = '#fff6c8'; c.fillRect(-p, -p * 10.5, p * 2, p * 2);
  }
  const dome = ['.kkkk.', 'kgggGk', 'kggGGk', 'kgdggk', 'kddggk', '.kkkk.'];
  dome.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'k' ? INK : ch === 'g' ? ARMY : ch === 'G' ? ARMY_HI : ARMY_LO;
    c.fillRect((i - 3) * p, (j - 3) * p, p, p);
  }));
  c.restore();
}

/** A toy robot tank from above, heading (dx, dy): treads, a round grey body, a glowing eye, an antenna. */
function robot(c: CanvasRenderingContext2D, x: number, y: number, p: number, dx: number, dy: number, t: number, white: boolean): void {
  const rows = ['tt.......tt', 'tTkkkkkkkTt', 'tkbbbbbbbkt', 'tkbBBbbbbkt', 'tkbBbbbbbkt', 'tkbbbbbbbkt', 'tkbbbbbbbkt', 'tkbbbbbbbkt', 'tTkkkkkkkTt', 'tt.......tt'];
  const pal: Record<string, string> = white
    ? { t: '#ffffff', T: '#ffffff', k: '#ffffff', b: '#ffffff', B: '#ffffff' }
    : { t: '#2a2a34', T: (Math.floor(t * 12) % 2 ? '#5a5a6a' : '#3a3a48'), k: INK, b: '#a8b0c0', B: '#e0e6f0' };
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.rotate(Math.atan2(dy, dx));
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = pal[ch];
    c.fillRect((i - 5.5) * p, (j - 5) * p, p, p);
  }));
  if (!white) {
    // the eye visor facing forward, blinking, and the antenna ball bobbing
    c.fillStyle = INK; c.fillRect(2 * p, -2 * p, 3 * p, 4 * p);
    c.fillStyle = Math.sin(t * 9) > -0.8 ? '#ff4a6a' : '#7a1a2a'; c.fillRect(3 * p, -1.5 * p, p * 1.5, 3 * p);
    c.fillStyle = '#5a5a6a'; c.fillRect(-2 * p, -p * 0.5, p * 2, p);
    c.fillStyle = GOLD; c.fillRect(-3.5 * p + Math.round(Math.sin(t * 10)) * p * 0.5, -p, 2 * p, 2 * p);
  }
  c.restore();
}

export const TD_INTRO = sceneIntro({
  background: '#2a6a34',
  dimColor: '6,10,6',
  scene(c, t, w, h, u, kit) {
    const dpr = kit.dpr;
    const portrait = h > w;
    const s = Math.round(64 * u);
    const L = layout(portrait, Math.ceil(w / s) + 1, Math.ceil(h / s) + 1);
    // centre the cells across the screen
    c.save();
    c.translate(Math.round((w - L.cols * s) / 2), 0);
    c.drawImage(field(L.cols * s, L.rows * s, s, L, dpr), 0, 0, L.cols * s, L.rows * s);
    const p = Math.max(2, Math.round(s / 9));
    const at = (cx2: number, cy2: number) => [(cx2 + 0.5) * s, (cy2 + 0.5) * s] as const;
    const [tx, ty] = at(L.turret[0], L.turret[1]);

    // robots: where each is, and when its second hit pops it
    const popAt = ROBOTS.map((_, i) => SHOTS[i * 2 + 1] + FLY);
    const pos = (i: number, tt: number) => along(L.road, ROBOTS[i] + tt * SPEED);
    // drifting cloud shadows over the field
    const cr = introRng(4);
    for (let i = 0; i < 3; i++) {
      const cx2 = ((cr() * w * 1.4 + t * 26 * u) % (w * 1.4)) - w * 0.2, cy2 = cr() * h * 0.8;
      c.fillStyle = 'rgba(10,40,20,0.12)';
      c.fillRect(Math.round(cx2), Math.round(cy2), Math.round(160 * u), Math.round(70 * u));
      c.fillRect(Math.round(cx2 + 40 * u), Math.round(cy2 - 30 * u), Math.round(90 * u), Math.round(130 * u));
    }
    // the robots trundling down the road (white for a blink when hit)
    ROBOTS.forEach((_, i) => {
      if (t >= popAt[i]) return;
      const q = pos(i, t);
      const [x, y] = at(q.x, q.y);
      const hit1 = SHOTS[i * 2] + FLY;
      robot(c, x, y + Math.round(Math.sin(t * 20 + i) * 0.5) * p, p, q.dx, q.dy, t + i, t > hit1 && t < hit1 + 0.06);
    });

    // the build cursor blinking on the grass, then the turret dropping onto its base
    if (t > 0.85 && t < BUILD + 0.1) {
      const on = Math.floor(t * 8) % 2 === 0 || t > BUILD - 0.25;
      if (on) {
        const x = Math.round(L.turret[0] * s), y = Math.round(L.turret[1] * s), b = p;
        c.fillStyle = CYAN;
        c.fillRect(x, y, s, b); c.fillRect(x, y + s - b, s, b); c.fillRect(x, y, b, s); c.fillRect(x + s - b, y, b, s);
        c.fillStyle = 'rgba(62,230,255,0.25)'; c.fillRect(x + b, y + b, s - 2 * b, s - 2 * b);
      }
    }
    const drop = seg(t, BUILD - 0.22, BUILD);
    // which robot the turret is after: the first one still rolling
    const targetI = ROBOTS.findIndex((_, i) => t < popAt[i]);
    let aim = 0.9;
    if (t > BUILD && targetI >= 0) {
      const q = pos(targetI, t);
      const [rx, ry] = at(q.x, q.y);
      const want = Math.atan2(ry - ty, rx - tx) + Math.PI / 2;
      aim = lerp(0.9, want, E.out(seg(t, BUILD + 0.05, BUILD + 0.3)));
    } else if (targetI < 0) {
      const q = pos(2, popAt[2]);
      const [rx, ry] = at(q.x, q.y);
      aim = Math.atan2(ry - ty, rx - tx) + Math.PI / 2;
    }
    if (drop > 0) {
      const lift = Math.round((1 - drop) * (1 - drop) * 220 * u);
      c.fillStyle = 'rgba(0,0,0,0.3)';
      const sw2 = Math.round(s * (0.5 + drop * 0.4));
      c.fillRect(Math.round(tx - sw2 / 2), Math.round(ty - sw2 / 2 + p * 2), sw2, sw2);
      const flash = SHOTS.some((f) => t >= f && t < f + 0.06);
      const recoil = SHOTS.some((f) => t >= f && t < f + 0.08) ? p : 0;
      turret(c, tx - Math.sin(aim) * recoil, ty - lift + Math.cos(aim) * recoil, p, aim, flash);
    }
    // the landing's dust ring
    const dr = seg(t, BUILD, BUILD + 0.45);
    if (dr > 0 && dr < 1) {
      const r0 = introRng(3);
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2, rad = s * (0.5 + dr * 0.9);
        c.fillStyle = k % 2 ? '#e6d9a8' : '#c9b07a';
        const q = Math.max(2, Math.round(p * 1.6 * (1 - dr)));
        c.fillRect(Math.round(tx + Math.cos(a) * rad + (r0() - 0.5) * p * 2), Math.round(ty + Math.sin(a) * rad * 0.8), q, q);
      }
    }

    // the shots: gold pixel bullets from the barrel to the robot
    SHOTS.forEach((f, k) => {
      const a = (t - f) / FLY;
      if (a < 0 || a > 1) return;
      const i = Math.floor(k / 2);
      const q = pos(i, f + FLY);
      const [rx, ry] = at(q.x, q.y);
      const x0 = tx + Math.sin(aim) * p * 9, y0 = ty - Math.cos(aim) * p * 9;
      const bx = lerp(x0, rx, a), by = lerp(y0, ry, a);
      c.fillStyle = '#fff6c8'; c.fillRect(Math.round(bx - p), Math.round(by - p), p * 2, p * 2);
      c.fillStyle = 'rgba(255,210,63,0.6)'; c.fillRect(Math.round(lerp(x0, rx, Math.max(0, a - 0.3)) - p / 2), Math.round(lerp(y0, ry, Math.max(0, a - 0.3)) - p / 2), p, p);
    });
    // each robot popping: an orange pixel burst, bolts flying, a gold coin rising
    ROBOTS.forEach((_, i) => {
      const a = t - popAt[i];
      if (a < 0 || a > 1.2) return;
      const q = pos(i, popAt[i]);
      const [x, y] = at(q.x, q.y);
      if (a < 0.4) {
        const r = Math.round(s * (0.3 + a * 1.6));
        const cols2 = ['#ffffff', '#fff6c8', GOLD, '#ff9a3a', '#e8342a'];
        c.fillStyle = cols2[Math.min(4, Math.floor(a * 12))];
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          const q2 = Math.max(2, Math.round(p * 3 * (1 - a / 0.4)));
          c.fillRect(Math.round(x + Math.cos(ang) * r - q2 / 2), Math.round(y + Math.sin(ang) * r - q2 / 2), q2, q2);
        }
        c.fillRect(Math.round(x - p * 2), Math.round(y - p * 2), p * 4, p * 4);
      }
      const r0 = introRng(20 + i);
      for (let k = 0; k < 7; k++) {
        const ang = r0() * Math.PI * 2, v = (90 + r0() * 120) * u, life = 0.5 + r0() * 0.3;
        if (a > life) continue;
        c.fillStyle = k % 2 ? '#a8b0c0' : '#5a5a6a';
        c.fillRect(Math.round(x + Math.cos(ang) * v * a), Math.round(y + Math.sin(ang) * v * a), p * 2, p * 2);
      }
      // the coin floats up, spinning (its width shrinks and grows)
      const cy2 = y - a * 90 * u;
      const cw = Math.max(p, Math.round(Math.abs(Math.cos(a * 10)) * p * 4));
      c.globalAlpha = 1 - seg(a, 0.7, 1.2);
      c.fillStyle = INK; c.fillRect(Math.round(x - cw / 2 - p / 2), Math.round(cy2 - p * 2.5), cw + p, p * 5);
      c.fillStyle = GOLD; c.fillRect(Math.round(x - cw / 2), Math.round(cy2 - p * 2), cw, p * 4);
      c.fillStyle = '#fff6c8'; c.fillRect(Math.round(x - cw / 2), Math.round(cy2 - p * 2), Math.max(1, Math.round(cw / 3)), p);
      c.globalAlpha = 1;
    });
    c.restore();
  },
});
