// Bug Blaster's boot intro (src/core/intro-kit.ts `sceneIntro`): the night garden's grid in the
// game's pixel look. A lime centipede snakes in over the red mushroom field; the bug wand slides
// under it and its first bolt cuts the centipede in two (a mushroom sprouts where it hit, and the
// back half bumps it, drops and turns), the next pops the new head, and the last zaps the spider.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { MUSH, SPIDER, SPIDER_PAL, INK, mushPal, sprite } from './theme';

const SEG = ['.kkkk.', 'kgggwk', 'kggggk', 'kggggk', 'kggggk', '.kkkk.'];
const HEAD = ['k......k', '.k....k.', '..kkkk..', '.kggggk.', 'kgeggegk', 'kgpggpgk', 'kggggggk', '.kkkkkk.'];
const WAND = ['....ww....', '....ww....', '...cwwc...', '...cccc...', '..cffffc..', '..cfkkfc..', '.ccffffcc.', '.cccccccc.', 'cccccccccc', 'rrrrrrrrrr'];
const WAND_PAL = { c: '#3ee6ff', w: '#ffffff', f: '#f3f2f2', k: '#0b0a1a', r: '#ec3013' };
const SEG_PAL = { k: INK, g: '#5dff7a', w: '#e8ffe8' };
const HEAD_PAL = { k: INK, g: '#8dff9f', e: '#ffffff', p: INK };

const LEN = 10;          // segments
const SPEED = 9;         // cells a second
const T_SPLIT = 1.55, T_HEAD = 2.25, T_SPIDER = 2.9;
const SPLIT_SEG = 4;     // the segment the first bolt cuts
const BOLT_V = 2200;     // design units a second

type Cell = { c: number; r: number };

/** The centipede's way across `n` columns from `from`, moving `dir`: at a wall it drops a row and turns. */
function walk(from: Cell, dir: number, steps: number, n: number, dropFirst: boolean): Cell[] {
  const out: Cell[] = [];
  let { c, r } = from, d = dir, dropped = false;
  if (dropFirst) { r++; out.push({ c, r }); dropped = true; }
  while (out.length < steps) {
    if (!dropped && ((d > 0 && c >= n - 1) || (d < 0 && c <= 0))) { r++; d = -d; dropped = true; } else { c += d; dropped = false; }
    out.push({ c, r });
  }
  return out;
}

interface Plan {
  p: number; C: number; ox: number; oy: number; n: number;
  base: Cell[];            // the head's trail (index = path coordinate + 1)
  rear: Cell[];            // the back half's trail once it bumps the first new mushroom
  rear2: Cell[];           // and once it bumps the second
  k1: number; k2: number;  // where the two mushrooms sprout (trail indices)
  wandY: number; zoneTop: number;
  mush: Cell[];
  shots: { at: number; x: number; y: number }[];
}

const coord = (t: number, i: number) => 3 + SPEED * t - i;     // a segment's path coordinate
const plans = new Map<string, Plan>();

function trailAt(trail: Cell[], s: number): Cell {
  const k = Math.floor(s), f = s - k;
  const a = trail[Math.max(0, Math.min(trail.length - 1, k + 1))] ?? trail[0];
  const b = trail[Math.max(0, Math.min(trail.length - 1, k + 2))] ?? a;
  if (s < -1) return { c: -1 + (s + 1), r: trail[0].r };
  return { c: a.c + (b.c - a.c) * f, r: a.r + (b.r - a.r) * f };
}

function plan(w: number, h: number, u: number): Plan {
  const key = `${w}x${h}`;
  const hit = plans.get(key);
  if (hit) return hit;
  const land = w > h;
  const p = Math.max(3, Math.round((land ? 8 : 9.5) * u)), C = 7 * p;
  const n = Math.floor(w / C), ox = (w - n * C) / 2;
  const R0 = land ? 1 : 5;
  const oy = Math.round(land ? 6 * u : 40 * u);
  const base = [{ c: -1, r: R0 }, ...walk({ c: -1, r: R0 }, 1, 90, n, false)];
  // the first bolt: segment SPLIT_SEG at T_SPLIT
  const k1 = Math.round(coord(T_SPLIT, SPLIT_SEG)) + 1;
  const rear = [...base.slice(0, k1), ...walk(base[k1 - 1], base[k1].c > base[k1 - 1].c ? -1 : 1, 80, n, true)];
  // the second: the back half's new head at T_HEAD
  const k2 = Math.round(coord(T_HEAD, SPLIT_SEG + 1)) + 1;
  const dir2 = rear[k2].c !== rear[k2 - 1].c ? Math.sign(rear[k2].c - rear[k2 - 1].c) : (rear[k2 + 1].c > rear[k2].c ? 1 : -1);
  const rear2 = [...rear.slice(0, k2), ...walk(rear[k2 - 1], -dir2, 80, n, true)];
  const wandY = h - (land ? 205 : 235) * u;
  const zoneTop = wandY - 2.8 * C;
  const cx = (c: number) => ox + c * C + C / 2, cy = (r: number) => oy + r * C + C / 2;
  const s1 = base[k1], s2 = rear[k2];
  const spider = spiderAt(T_SPIDER, w, zoneTop, C);
  const shots = [
    { at: T_SPLIT, x: cx(s1.c), y: cy(s1.r) },
    { at: T_HEAD, x: cx(s2.c), y: cy(s2.r) },
    { at: T_SPIDER, x: spider.x, y: spider.y },
  ];
  // the mushroom field: none on the centipede's rows or in the bolts' columns
  const rng = introRng(41);
  const mush: Cell[] = [];
  const lastRow = Math.floor((zoneTop - oy) / C) - 1;
  const wandRow = Math.floor((wandY - oy) / C);
  // the cells the centipede walks and the bolts fly through stay clear
  const busy = new Set<string>();
  for (const tr of [base, rear, rear2]) for (const q of tr.slice(0, 44)) busy.add(`${q.c},${q.r}`);
  for (const s of shots) {
    const col = Math.floor((s.x - ox) / C);
    for (let r = Math.floor((s.y - oy) / C); r <= wandRow; r++) busy.add(`${col},${r}`);
  }
  for (let r = 0; r < wandRow - 1; r++) {
    for (let c = 0; c < n; c++) {
      if (busy.has(`${c},${r}`)) continue;
      if (rng() < (r <= lastRow ? 0.15 : 0.05)) mush.push({ c, r });
    }
  }
  const pl: Plan = { p, C, ox, oy, n, base, rear, rear2, k1, k2, wandY, zoneTop, mush, shots };
  plans.set(key, pl);
  return pl;
}

function spiderAt(t: number, w: number, zoneTop: number, C: number): { x: number; y: number } {
  const x = w + 60 - (t - 1.2) * w * 0.32;
  const y = zoneTop + C * 0.9 + Math.abs(Math.sin(t * 3.4)) * C * 1.6;
  return { x, y };
}

// sprites painted once per pixel size
const sprites = new Map<string, HTMLCanvasElement>();
function spr(name: string, rows: string[], p: number, pal: Record<string, string>): HTMLCanvasElement {
  const key = `${name}|${p}`;
  const hit = sprites.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(rows[0].length * p); cv.height = Math.ceil(rows.length * p);
  sprite(cv.getContext('2d')!, rows, 0, 0, p, pal);
  sprites.set(key, cv);
  return cv;
}

function blit(c: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number, k: number, scale = 1): void {
  const sw = img.width / k * scale, sh = img.height / k * scale;
  c.drawImage(img, Math.round(x - sw / 2), Math.round(y - sh / 2), sw, sh);
}

/** Square pixel sparks bursting from (x, y), `s` seconds after the hit. */
function burst(c: CanvasRenderingContext2D, x: number, y: number, s: number, p: number, seed: number, cols: string[]): void {
  if (s < 0 || s > 0.9) return;
  const r = introRng(seed);
  for (let i = 0; i < 20; i++) {
    const a = r() * Math.PI * 2, v = (60 + r() * 220) * p / 6 * 2.2, life = 0.45 + r() * 0.45;
    if (s > life) continue;
    const q = Math.max(1, Math.round(p * 1.3 * (1 - s / life)));
    c.fillStyle = cols[i % cols.length];
    c.fillRect(Math.round(x + Math.cos(a) * v * s), Math.round(y + Math.sin(a) * v * s + 40 * s * s * p), q, q);
  }
  const fl = 1 - seg(s, 0, 0.18);
  if (fl > 0) {
    c.fillStyle = `rgba(255,255,255,${0.85 * fl})`;
    const d = Math.round(p * (3 + 4 * (1 - fl)));
    c.fillRect(Math.round(x - d), Math.round(y - p), d * 2, p * 2);
    c.fillRect(Math.round(x - p), Math.round(y - d), p * 2, d * 2);
  }
}

export const BUG_BLASTER_INTRO = sceneIntro({
  background: '#07060f',
  dimColor: '6,4,14',
  scene(c, t, w, h, u, kit) {
    const P = plan(w, h, u);
    const { p, C, ox, oy } = P, k = kit.dpr;
    const cx = (col: number) => ox + col * C + C / 2, cy = (row: number) => oy + row * C + C / 2;
    c.imageSmoothingEnabled = false;
    // the dark grid and the lit player zone
    c.fillStyle = '#07060f'; c.fillRect(-20, -20, w + 40, h + 40);
    c.fillStyle = '#15122a';
    for (let x = ox; x <= w; x += C) c.fillRect(Math.round(x), 0, 1, h);
    for (let y = oy; y <= h; y += C) c.fillRect(0, Math.round(y), w, 1);
    c.fillStyle = 'rgba(62,230,255,0.06)'; c.fillRect(0, P.zoneTop, w, h - P.zoneTop);
    c.fillStyle = 'rgba(62,230,255,0.35)'; c.fillRect(0, Math.round(P.zoneTop), w, Math.max(2, p / 2));
    // the field's mushrooms, then the ones the bolts leave
    const mimg = spr('m', MUSH, p * 0.55 * k, mushPal('#ec3013'));
    for (const m of P.mush) blit(c, mimg, cx(m.c), cy(m.r), k);
    const sprout = (cell: Cell, at: number) => {
      const g = seg(t, at + 0.04, at + 0.3);
      if (g > 0) blit(c, mimg, cx(cell.c), cy(cell.r), k, E.outBack(g));
    };
    sprout(P.base[P.k1], T_SPLIT);
    sprout(P.rear[P.k2], T_HEAD);

    // the centipede: the front half on the head's trail, the back half bumping the new mushrooms
    const segImg = spr('s', SEG, p * k, SEG_PAL), headImg = spr('h', HEAD, p * 0.75 * k, HEAD_PAL);
    for (let i = LEN - 1; i >= 0; i--) {
      if (i === SPLIT_SEG && t >= T_SPLIT) continue;
      if (i === SPLIT_SEG + 1 && t >= T_HEAD) continue;
      const s = coord(t, i);
      const back = i > SPLIT_SEG;
      const trail = back ? (t >= T_HEAD ? P.rear2 : t >= T_SPLIT ? P.rear : P.base) : P.base;
      const at = trailAt(trail, s);
      const x = cx(at.c), y = cy(at.r);
      if (x < -C || x > w + C) continue;
      // legs, scuttling
      const up = (Math.floor(t * 14) + i) % 2 ? -p : 0;
      c.fillStyle = INK; c.fillRect(Math.round(x - 4 * p), Math.round(y + up), 8 * p, p);
      c.fillStyle = '#2a9e48';
      c.fillRect(Math.round(x - 4 * p), Math.round(y + up), p, p * 2); c.fillRect(Math.round(x + 3 * p), Math.round(y - up - p), p, p * 2);
      const isHead = i === 0 || (i === SPLIT_SEG + 1 && t >= T_SPLIT) || (i === SPLIT_SEG + 2 && t >= T_HEAD);
      blit(c, isHead ? headImg : segImg, x, y, k);
    }

    // the spider bouncing through the zone until the last bolt
    const spImg = spr('sp', SPIDER, p * 0.85 * k, SPIDER_PAL);
    if (t < T_SPIDER && t > 1.0) {
      const sp = spiderAt(t, w, P.zoneTop, C);
      blit(c, spImg, sp.x, sp.y, k);
    }

    // the wand: it slides under each target in time to fire
    const wy = P.wandY;
    const fireAt = P.shots.map((s) => s.at - (wy - s.y) / (BOLT_V * u));
    const keys: [number, number][] = [[0.9, w / 2], ...P.shots.map((s, i): [number, number] => [fireAt[i] - 0.06, s.x])];
    let wx = w / 2;
    for (let i = 1; i < keys.length; i++) {
      const [t0, x0] = keys[i - 1], [t1, x1] = keys[i];
      const span = Math.min(0.45, t1 - t0);
      if (t >= t1 - span) wx = x0 + (x1 - x0) * E.inOut(seg(t, t1 - span, t1));
    }
    if (t > keys[keys.length - 1][0] + 0.3) wx += (w / 2 - wx) * E.inOut(seg(t, 3.4, 4.6));
    const wImg = spr('w', WAND, p * 0.95 * k, WAND_PAL);
    const recoil = fireAt.some((f) => t > f && t < f + 0.08) ? p : 0;
    blit(c, wImg, wx, wy + recoil, k);

    // the bolts on their way up
    P.shots.forEach((s, i) => {
      const f = fireAt[i];
      if (t < f || t >= s.at) return;
      const y = wy - 4 * p - (t - f) * BOLT_V * u;
      c.fillStyle = '#ffffff'; c.fillRect(Math.round(s.x - p / 2), Math.round(y), p, p * 4);
      c.fillStyle = '#ffd23f'; c.fillRect(Math.round(s.x - p), Math.round(y + p), p * 2, p);
    });
    // the hits
    burst(c, P.shots[0].x, P.shots[0].y, t - T_SPLIT, p, 3, ['#5dff7a', '#ffffff', '#ffd23f']);
    burst(c, P.shots[1].x, P.shots[1].y, t - T_HEAD, p, 7, ['#8dff9f', '#ffffff', '#ffd23f', '#ec3013']);
    burst(c, P.shots[2].x, P.shots[2].y, t - T_SPIDER, p, 11, ['#8b5cff', '#ffd23f', '#ffffff', '#b894ff']);
    c.imageSmoothingEnabled = true;
  },
});
