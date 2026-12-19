// Tank Arena's boot intro (src/core/intro-kit.ts `sceneIntro`): the desert arena from above in the
// game's pixel look, sandbags and crates on the sand. The blue tank rolls in leaving tread marks,
// swings its turret and shells a red barrel beside the red tank: the barrel goes up in a pixel
// blast, the red tank spins away dizzy with stars round it, and a star power-up pops out of the
// broken crate for the blue tank to scoop up.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const INK = '#14130c';
const ROLL = [0.85, 1.5];           // the blue tank rolls in
const AIM = [1.35, 1.7];            // its turret swings onto the barrel
const FIRE = 1.75, HIT = 1.98;      // the shell flies; the barrel blows
const GRAB = [2.45, 2.95];          // it drives to the star and takes it

// the tank in two parts (rows of keys): the hull with its treads, the turret with its gun (up)
const HULL = ['ttt.......ttt', 'ttthhhhhhhttt', 'ttthhhhhhhttt', 'ttthhhhhhhttt', 'ttthhhhhhhttt', 'ttthhhhhhhttt', 'ttthhhhhhhttt', 'ttthhhhhhhttt', 'ttthhhhhhhttt', 'ttthhhhhhhttt', 'ttt.......ttt'];
const TURRET = ['..g..', '..g..', '..g..', '..g..', '..g..', '.cgc.', 'ccgcc', 'cclcc', 'ccccb', '.cbb.'];
const BLUE = { t: '#2b2b2b', h: '#2ea3dd', c: '#5cc8f0', g: '#1c5d80', l: '#d8f4ff', b: '#1f7fb0' };
const RED = { t: '#2b2b2b', h: '#d8482a', c: '#f08060', g: '#7a1e10', l: '#ffe0d0', b: '#a83018' };
const STAR = ['...y...', '...y...', '..yyy..', 'yyyyyyy', '.yyyyy.', '..yyy..', '.yy.yy.', 'y.....y'];

// sprites painted once per colour set and pixel size (hard edges)
const sprites = new Map<string, HTMLCanvasElement>();
function sprite(rows: string[], cols: Record<string, string>, p: number, key: string): HTMLCanvasElement {
  const k = `${key}|${p}`;
  const hit = sprites.get(k);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = (rows[0].length + 2) * p; cv.height = (rows.length + 2) * p;
  const c = cv.getContext('2d')!;
  // an ink outline: every cell grown by one
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (cols[ch]) { c.fillStyle = INK; c.fillRect(i * p, j * p, 3 * p, 3 * p); } }));
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (cols[ch]) { c.fillStyle = cols[ch]; c.fillRect((i + 1) * p, (j + 1) * p, p, p); } }));
  sprites.set(k, cv);
  return cv;
}

/** A sprite centred at (x, y) turned by `a` (radians), pixel-sharp. */
function put(c: CanvasRenderingContext2D, cv: HTMLCanvasElement, x: number, y: number, a: number, oy = 0): void {
  c.save();
  c.translate(Math.round(x), Math.round(y)); c.rotate(a);
  c.imageSmoothingEnabled = false;
  c.drawImage(cv, -cv.width / 2, -cv.height / 2 + oy);
  c.restore();
}

// the sand, painted once per size
const grounds = new Map<string, HTMLCanvasElement>();
function sand(w: number, h: number, p: number): HTMLCanvasElement {
  const key = `${Math.round(w)}|${Math.round(h)}|${p}`;
  const hit = grounds.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  c.fillStyle = '#d8c48e'; c.fillRect(0, 0, cv.width, cv.height);
  const r = introRng(3);
  for (let i = 0; i < (w * h) / (p * p * 9); i++) {
    c.fillStyle = r() < 0.6 ? '#c8b27a' : '#e6d6a4';
    c.fillRect(Math.floor((r() * w) / p) * p, Math.floor((r() * h) / p) * p, p, p);
  }
  // darker dirt patches and a faint cell grid
  for (let i = 0; i < 10; i++) {
    const x = Math.floor((r() * w) / p) * p, y = Math.floor((r() * h) / p) * p, n = 3 + Math.floor(r() * 5);
    c.fillStyle = '#bfa46a';
    for (let k = 0; k < n * 3; k++) c.fillRect(x + Math.floor((r() - 0.5) * n) * p, y + Math.floor((r() - 0.5) * n) * p, p, p);
  }
  c.fillStyle = 'rgba(120,96,50,0.12)';
  const cell = p * 16;
  for (let x = cell; x < w; x += cell) c.fillRect(Math.round(x), 0, 1, h);
  for (let y = cell; y < h; y += cell) c.fillRect(0, Math.round(y), w, 1);
  grounds.set(key, cv);
  return cv;
}

function sandbags(c: CanvasRenderingContext2D, x: number, y: number, n: number, p: number, vertical = false): void {
  const bw = 6 * p, bh = 3 * p;
  for (let i = 0; i < n; i++) {
    const bx = vertical ? x : x + i * bw, by = vertical ? y + i * (bh + p) : y;
    c.fillStyle = INK; c.fillRect(bx - p, by - p, bw + p, bh + 2 * p);
    c.fillStyle = '#a8865a'; c.fillRect(bx, by, bw - p, bh);
    c.fillStyle = '#c8a678'; c.fillRect(bx, by, bw - p, p);
    c.fillStyle = '#7a6040'; c.fillRect(bx, by + bh - p, bw - p, p);
  }
}

function crate(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  const s = 10 * p;
  c.fillStyle = INK; c.fillRect(x - s / 2 - p, y - s / 2 - p, s + 2 * p, s + 2 * p);
  c.fillStyle = '#c98a4a'; c.fillRect(x - s / 2, y - s / 2, s, s);
  c.fillStyle = '#8a5a2a';
  c.fillRect(x - s / 2, y - s / 2, s, p); c.fillRect(x - s / 2, y + s / 2 - p, s, p); c.fillRect(x - s / 2, y - s / 2, p, s); c.fillRect(x + s / 2 - p, y - s / 2, p, s);
  for (let k = 1; k < 9; k++) c.fillRect(x - s / 2 + k * p, y - s / 2 + k * p, p, p);
}

function barrel(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  const rows = ['.kkkk.', 'krrrrk', 'krwwrk', 'krrrrk', 'kddddk', 'krrrrk', '.kkkk.'];
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'k' ? INK : ch === 'r' ? '#d8482a' : ch === 'w' ? '#ffd23f' : '#8a2a14';
    c.fillRect(Math.round(x + (i - 3) * p), Math.round(y + (j - 3.5) * p), p, p);
  }));
}

export const TANK_INTRO = sceneIntro({
  background: '#3a3020',
  dimColor: '20,16,8',
  scene(c, t, w, h, u) {
    const tall = h > w * 1.4;
    const p = Math.max(2, Math.round((tall ? 7 : 8) * u));
    // the shake of the blast
    const sh = t > HIT ? (1 - seg(t, HIT, HIT + 0.45)) : 0;
    c.save();
    c.translate(Math.round(Math.sin(t * 80) * 8 * u * sh), Math.round(Math.cos(t * 70) * 6 * u * sh));
    c.drawImage(sand(w + 40, h + 40, p), -20, -20);
    const cx = w / 2;
    const top = tall ? h * 0.22 : h * 0.12, bot = tall ? h * 0.66 : h - 200 * u;
    const sx = tall ? 0.42 : 1;           // an upright screen packs the arena in
    // the pieces' places
    const blue0 = { x: cx - 280 * u * sx, y: h + 80 * u }, blue1 = { x: cx - 280 * u * sx, y: bot - 50 * u };
    const barrelP = { x: cx + 120 * u * sx, y: lerp(top, bot, 0.4) };
    const enemyP = { x: cx + 300 * u * sx, y: lerp(top, bot, 0.2) };
    const crateP = { x: cx + 230 * u * sx, y: lerp(top, bot, 0.62) };
    // walls
    sandbags(c, Math.round(cx - 90 * u * sx), Math.round(lerp(top, bot, 0.66)), 3, p);
    sandbags(c, Math.round(cx - 60 * u * sx - 200 * u * sx), Math.round(lerp(top, bot, 0.1)), 2, p);
    sandbags(c, Math.round(cx + 40 * u * sx), Math.round(lerp(top, bot, 0.05)), 2, p, true);
    sandbags(c, Math.round(cx - 520 * u * sx), Math.round(lerp(top, bot, 0.45)), 3, p, true);
    sandbags(c, Math.round(cx + 420 * u * sx), Math.round(lerp(top, bot, 0.75)), 2, p);
    crate(c, cx - 420 * u * sx, lerp(top, bot, 0.25), p);
    barrel(c, cx - 120 * u * sx, lerp(top, bot, 0.08), p);

    // the tread marks the blue tank leaves
    const roll = E.out(seg(t, ROLL[0], ROLL[1]));
    const grab = E.inOut(seg(t, GRAB[0], GRAB[1]));
    const starP = { x: crateP.x - 70 * u * sx, y: crateP.y + 20 * u };
    const bx = lerp(lerp(blue0.x, blue1.x, roll), starP.x, grab), by = lerp(lerp(blue0.y, blue1.y, roll), starP.y, grab);
    const heading = Math.atan2(starP.y - blue1.y, starP.x - blue1.x) + Math.PI / 2;
    c.fillStyle = 'rgba(120,96,50,0.45)';
    for (let k = 0; k < 18; k++) {
      const q = k / 18;
      const y = lerp(blue1.y, h + 40 * u, q);
      if (y < by + 30 * u || t < ROLL[0]) continue;
      for (const s of [-1, 1]) c.fillRect(Math.round(blue1.x + s * 4.5 * p - p), Math.round(y), 2 * p, p);
    }

    // the red barrel, then its blast
    if (t < HIT) barrel(c, barrelP.x, barrelP.y, Math.round(p * 1.5));
    // the crate, broken by the blast into a star power-up
    if (t < HIT + 0.08) crate(c, crateP.x, crateP.y, p);

    // the red tank: knocked away by the blast, spinning to a stop, dizzy
    const knock = E.out(seg(t, HIT, HIT + 0.8));
    const ex = enemyP.x + 60 * u * sx * knock, ey = enemyP.y - 30 * u * knock;
    const spin = knock * Math.PI * 2.5 + Math.PI;
    put(c, sprite(HULL, RED, p, 'rh'), ex, ey, spin);
    const enemyAim = t < HIT ? Math.PI + Math.sin(t * 1.5) * 0.4 : spin + Math.sin(t * 6) * 0.5;
    put(c, sprite(TURRET, RED, p, 'rt'), ex, ey, enemyAim, -2 * p);
    if (t > HIT + 0.3) {
      // cartoon stars circling its turret
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + (i / 3) * Math.PI * 2;
        const x = ex + Math.cos(a) * 9 * p, y = ey - 9 * p + Math.sin(a) * 3 * p;
        c.fillStyle = INK; c.fillRect(Math.round(x - 1.5 * p), Math.round(y - 1.5 * p), 3 * p, 3 * p);
        c.fillStyle = '#ffd23f'; c.fillRect(Math.round(x - p), Math.round(y - 0.5 * p), 2 * p, p); c.fillRect(Math.round(x - 0.5 * p), Math.round(y - p), p, 2 * p);
      }
    }

    // the star power-up: pops out of the crate, bounces, and is scooped up
    if (t > HIT + 0.1 && t < GRAB[1]) {
      const pp = seg(t, HIT + 0.1, HIT + 0.55);
      const x = lerp(crateP.x, starP.x, pp), y = lerp(crateP.y, starP.y, pp) - Math.sin(pp * Math.PI) * 70 * u;
      const bob = pp >= 1 ? Math.sin(t * 10) * 3 * u : 0;
      const glow = c.createRadialGradient(x, y, 2, x, y, 40 * u);
      glow.addColorStop(0, 'rgba(255,230,120,0.7)'); glow.addColorStop(1, 'rgba(255,230,120,0)');
      c.fillStyle = glow; c.fillRect(x - 40 * u, y - 40 * u, 80 * u, 80 * u);
      put(c, sprite(STAR, { y: '#ffd23f' }, p, 'st'), x, y + bob, 0);
    }

    // the blue tank: rolls in, aims, fires (recoil), then drives to the star
    const aimTo = Math.atan2(barrelP.y - blue1.y, barrelP.x - blue1.x) + Math.PI / 2;
    const aimP = E.inOut(seg(t, AIM[0], AIM[1]));
    const turret = grab > 0 ? lerp(aimTo, heading, E.inOut(seg(t, GRAB[0], GRAB[0] + 0.3))) : lerp(0, aimTo, aimP);
    const recoil = Math.sin(seg(t, FIRE, FIRE + 0.18) * Math.PI) * 2 * p;
    if (t > ROLL[0] - 0.05) {
      const hd = grab > 0 ? lerp(0, heading, E.inOut(seg(t, GRAB[0], GRAB[0] + 0.25))) : 0;
      put(c, sprite(HULL, BLUE, p, 'bh'), bx, by, hd);
      put(c, sprite(TURRET, BLUE, p, 'bt'), bx - Math.sin(turret) * recoil, by + Math.cos(turret) * recoil, turret, -2 * p);
    }
    // the muzzle flash and the shell
    const gunTip = { x: blue1.x + Math.sin(aimTo) * 9 * p, y: blue1.y - Math.cos(aimTo) * 9 * p };
    const mf = seg(t, FIRE, FIRE + 0.12);
    if (mf > 0 && mf < 1) {
      c.fillStyle = '#ffd23f';
      const s = Math.round(3 * p * (1 - mf) + p);
      c.fillRect(Math.round(gunTip.x - s), Math.round(gunTip.y - s), 2 * s, 2 * s);
      c.fillStyle = '#ffffff'; c.fillRect(Math.round(gunTip.x - s / 2), Math.round(gunTip.y - s / 2), s, s);
    }
    if (t > FIRE && t < HIT) {
      const q = seg(t, FIRE, HIT);
      const x = lerp(gunTip.x, barrelP.x, q), y = lerp(gunTip.y, barrelP.y, q);
      c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(aimTo);
      c.fillStyle = INK; c.fillRect(-1.5 * p, -2.5 * p, 3 * p, 5 * p);
      c.fillStyle = '#5cc8f0'; c.fillRect(-0.5 * p, -1.5 * p, p, 3 * p);
      c.restore();
      c.fillStyle = 'rgba(255,255,255,0.5)';
      for (let k = 1; k < 4; k++) c.fillRect(Math.round(lerp(gunTip.x, x, 1 - k * 0.12) - p / 2), Math.round(lerp(gunTip.y, y, 1 - k * 0.12) - p / 2), p, p);
    }

    // the blast: a flash, an expanding ring of pixel fire, sparks, then smoke puffs rising
    const b = t - HIT;
    if (b > 0) {
      const fl = 1 - seg(t, HIT, HIT + 0.12);
      if (fl > 0) { c.fillStyle = `rgba(255,250,220,${0.5 * fl})`; c.fillRect(-20, -20, w + 40, h + 40); }
      const r = introRng(5);
      for (let i = 0; i < 26; i++) {
        const a = r() * Math.PI * 2, v = (80 + r() * 260) * u, life = 0.5 + r() * 0.5;
        if (b > life) continue;
        const q = Math.max(1, Math.round(p * 2 * (1 - b / life)));
        c.fillStyle = ['#ffd23f', '#e0702a', '#ffffff', '#d8482a'][i % 4];
        c.fillRect(Math.round(barrelP.x + Math.cos(a) * v * b - q / 2), Math.round(barrelP.y + Math.sin(a) * v * b - q / 2), q, q);
      }
      for (let i = 0; i < 9; i++) {
        const born = i * 0.05, age = b - born;
        if (age < 0 || age > 1.6) continue;
        const a = (i / 9) * Math.PI * 2, d = (20 + 60 * E.out(Math.min(1, age * 2))) * u;
        const s = Math.round((9 + 9 * Math.min(1, age * 3)) * p * (1 - age / 1.6) / 3) * 2 + p;
        const x = barrelP.x + Math.cos(a) * d, y = barrelP.y + Math.sin(a) * d - age * 40 * u;
        c.fillStyle = age < 0.25 ? '#ffb030' : age < 0.5 ? '#e0702a' : `rgba(110,100,90,${0.8 * (1 - age / 1.6)})`;
        c.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
      }
      // crate splinters
      if (b < 0.9) {
        const r2 = introRng(9);
        c.fillStyle = '#c98a4a';
        for (let i = 0; i < 8; i++) {
          const a = r2() * Math.PI * 2, v = (80 + r2() * 120) * u;
          c.fillRect(Math.round(crateP.x + Math.cos(a) * v * b), Math.round(crateP.y + Math.sin(a) * v * b + 200 * u * b * b), 2 * p, p);
        }
      }
    }
    // the grab: a gold ring round the blue tank
    const g = seg(t, GRAB[1], GRAB[1] + 0.45);
    if (g > 0 && g < 1) {
      c.strokeStyle = `rgba(255,210,63,${1 - g})`; c.lineWidth = p;
      c.strokeRect(Math.round(bx - (8 + 10 * g) * p), Math.round(by - (8 + 10 * g) * p), Math.round((16 + 20 * g) * p), Math.round((16 + 20 * g) * p));
    }
    c.restore();
  },
});
