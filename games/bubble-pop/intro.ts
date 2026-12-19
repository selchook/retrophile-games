// Bubble Pop's boot intro (src/core/intro-kit.ts `sceneIntro`): the fairground bubble booth over
// the green hills. The cannon swings to aim, the dotted guide shows the way and a green bubble flies
// up beside two greens: all three pop in sparks and the bubbles hanging under them drop away; the
// yellow comes next and pops a yellow group. Canvas only, in the theme's colours.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

/** The bubbles: red, blue, green, yellow, pink, orange (board.ts TINTS). */
const COLS = ['#ff4f4f', '#3ea8ff', '#5dd65d', '#ffd23f', '#ff79c6', '#ff9a3c'];
const GREEN = 2, YELLOW = 3;
const FIRE1 = 1.5, FLY = 0.3, FIRE2 = 2.4;
const WOOD = '#8a5a2e';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** Lighter / darker shade of a #rrggbb colour (k -1..1). */
function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// a glossy bubble per colour and size (device px), as theme.ts paints them
const bubbleCache = new Map<string, HTMLCanvasElement>();
function bubbleSprite(col: string, r: number): HTMLCanvasElement {
  const key = `${col}|${Math.round(r)}`;
  let cv = bubbleCache.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = cv.height = Math.ceil(r * 2 + 4);
  const c = cv.getContext('2d')!, x = cv.width / 2;
  const body = c.createRadialGradient(x - r * 0.35, x - r * 0.4, r * 0.1, x, x, r);
  body.addColorStop(0, shade(col, 0.55)); body.addColorStop(0.55, col); body.addColorStop(1, shade(col, -0.35));
  c.fillStyle = body; c.beginPath(); c.arc(x, x, r, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1.5, r * 0.12); c.strokeStyle = shade(col, -0.45);
  c.beginPath(); c.arc(x, x, r - c.lineWidth / 2, 0, Math.PI * 2); c.stroke();
  c.lineWidth = Math.max(1.5, r * 0.14); c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,0.85)';
  c.beginPath(); c.arc(x, x, r * 0.66, Math.PI * 1.08, Math.PI * 1.42); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.9)';
  c.beginPath(); c.arc(x + r * 0.32, x - r * 0.42, r * 0.09, 0, Math.PI * 2); c.fill();
  bubbleCache.set(key, cv);
  return cv;
}

// the hills backdrop (the game's grass board), painted once per size
let skyCache: { key: string; cv: HTMLCanvasElement } | null = null;
function skySprite(w: number, h: number, hy: number): HTMLCanvasElement {
  const key = [w, h, hy].map(Math.round).join('|');
  if (skyCache?.key === key) return skyCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.round(w); cv.height = Math.round(h);
  const c = cv.getContext('2d')!;
  const k = Math.min(w, h) / 720;
  c.fillStyle = '#d2f4f8'; c.fillRect(0, 0, w, h);
  const r = introRng(5);
  for (const [col, y0] of [['#e0fbfd', hy - 200 * k], ['#ebfdfe', hy - 120 * k]] as const) {
    c.fillStyle = col;
    for (let x = -40 * k; x < w + 80 * k; x += (90 + r() * 70) * k) {
      const rr = (60 + r() * 50) * k;
      c.beginPath(); c.arc(x, y0 + r() * 30 * k, rr, Math.PI, 0); c.fill();
    }
    c.fillRect(0, y0 + 20 * k, w, h);
  }
  const hill = (y: number) => hy + Math.sin(y / w * 6 + 0.8) * 26 * k;
  c.fillStyle = '#80bc20';
  for (const [bx, bw, bh] of [[0.12, 46, 60], [0.33, 56, 130], [0.4, 54, 60], [0.72, 86, 200], [0.85, 86, 130]]) {
    const x = bx * w, ww = bw * k, hh = bh * k, y = hill(x);
    c.beginPath(); c.roundRect(x - ww / 2, y - hh, ww, hh + 20 * k, [ww / 2, ww / 2, 0, 0]); c.fill();
  }
  c.beginPath(); c.moveTo(0, h);
  for (let x = 0; x <= w + 10; x += 10) c.lineTo(x, hill(x));
  c.lineTo(w, h); c.closePath();
  c.fillStyle = '#a0dc44'; c.fill();
  c.lineWidth = 7 * k; c.strokeStyle = '#c8f08a';
  c.beginPath(); for (let x = 0; x <= w + 10; x += 10) { if (x === 0) c.moveTo(x, hill(x)); else c.lineTo(x, hill(x)); } c.stroke();
  skyCache = { key, cv };
  return cv;
}

interface Cell { r: number; c: number; col: number; x: number; y: number }

/** The grid for a screen shape: colours from a seed, a green and a yellow group stamped in, the two shots' landing cells. */
function makeGrid(cols: number, rows: number, R: number) {
  const rowH = R * Math.sqrt(3);
  const rnd = introRng(41), pool = [0, 1, 4, 5];
  const cells: Cell[] = [];
  const cc = Math.floor(cols / 2) - 2;
  const len = (r: number) => (r % 2 ? cols - 1 : cols);
  const at = (r: number, c: number) => ({ x: R + c * 2 * R + (r % 2 ? R : 0), y: R + r * rowH });
  const set = new Map<string, number>();
  for (let r = 0; r < rows; r++) for (let c = 0; c < len(r); c++) {
    if (r === 4 && (c === cc - 1 || c === cc + 1 || c === cc + 3)) continue;
    if (r === 5 && !(c === cc - 1 || c === cc || c < 2)) continue;
    let col = pool[Math.floor(rnd() * pool.length)];
    // no accidental group of three: avoid the colour of the left neighbour twice running
    if (c > 0 && set.get(`${r},${c - 1}`) === col) col = pool[(pool.indexOf(col) + 1) % pool.length];
    set.set(`${r},${c}`, col);
  }
  set.set(`3,${cc - 1}`, GREEN); set.set(`3,${cc}`, GREEN);
  set.set(`3,${cc + 2}`, YELLOW); set.set(`3,${cc + 3}`, YELLOW);
  for (const [k, col] of set) { const [r, c] = k.split(',').map(Number); cells.push({ r, c, col, ...at(r, c) }); }
  const t1: Cell = { r: 4, c: cc - 1, col: GREEN, ...at(4, cc - 1) };
  const t2: Cell = { r: 4, c: cc + 3, col: YELLOW, ...at(4, cc + 3) };
  return { cells, t1, t2, rowH };
}

/** After a shot lands: the group it pops and the bubbles left hanging from nothing. */
function resolve(cells: Cell[], shot: Cell, R: number): { pop: Set<Cell>; fall: Set<Cell> } {
  const all = [...cells, shot];
  const near = (a: Cell, b: Cell) => Math.hypot(a.x - b.x, a.y - b.y) < R * 2.1;
  const pop = new Set<Cell>([shot]);
  const stack = [shot];
  while (stack.length) {
    const a = stack.pop()!;
    for (const b of all) if (!pop.has(b) && b.col === shot.col && near(a, b)) { pop.add(b); stack.push(b); }
  }
  if (pop.size < 3) return { pop: new Set(), fall: new Set() };
  const left = all.filter((b) => !pop.has(b));
  const held = new Set<Cell>(left.filter((b) => b.r === 0));
  const q = [...held];
  while (q.length) {
    const a = q.pop()!;
    for (const b of left) if (!held.has(b) && near(a, b)) { held.add(b); q.push(b); }
  }
  return { pop, fall: new Set(left.filter((b) => !held.has(b))) };
}

let gridCache: { key: string; g: ReturnType<typeof makeGrid>; r1: ReturnType<typeof resolve>; r2: ReturnType<typeof resolve> } | null = null;

export const BUBBLE_INTRO = sceneIntro({
  background: '#1a1236',
  dimColor: '12,8,32',
  scene(c, t, w, h, u, kit) {
    const land = w > h, d = Math.min(kit.dpr, 2);
    // the booth: rails left and right, a wooden ceiling bar, the launcher deck at the foot
    const R = land ? 30 * u : 32 * u;
    const cols = land ? 9 : 10, rows = 6;
    const fw = cols * 2 * R, fx = w / 2 - fw / 2;
    const top = land ? 34 * u : Math.max(90 * u, h * 0.1);
    const deckY = land ? h - 215 * u : h - 300 * u;
    c.save(); c.scale(1 / d, 1 / d);
    c.drawImage(skySprite(w * d, h * d, (land ? h * 0.66 : h * 0.62) * d), 0, 0);
    c.restore();
    const key = `${cols}|${Math.round(R * 100)}`;
    if (gridCache?.key !== key) {
      const g = makeGrid(cols, rows, R);
      const r1 = resolve(g.cells, g.t1, R);
      const rest = g.cells.filter((b) => !r1.pop.has(b) && !r1.fall.has(b));
      gridCache = { key, g, r1, r2: resolve(rest, g.t2, R) };
    }
    const { g, r1, r2 } = gridCache;
    const gx = fx, gy = top + 14 * u;
    // the booth's glass behind the bubbles
    c.fillStyle = 'rgba(26,18,54,0.18)';
    c.beginPath(); c.roundRect(fx - 12 * u, top, fw + 24 * u, deckY - top + 20 * u, 14 * u); c.fill();
    // the rails
    for (const x of [fx - 22 * u, fx + fw + 10 * u]) {
      c.fillStyle = WOOD; c.fillRect(x, top - 8 * u, 12 * u, deckY - top + 40 * u);
      c.fillStyle = 'rgba(255,220,170,0.35)'; c.fillRect(x, top - 8 * u, 3 * u, deckY - top + 40 * u);
    }
    c.fillStyle = WOOD; c.beginPath(); c.roundRect(fx - 30 * u, top - 4 * u, fw + 60 * u, 18 * u, 5 * u); c.fill();
    c.fillStyle = 'rgba(255,220,170,0.4)'; c.fillRect(fx - 30 * u, top - 4 * u, fw + 60 * u, 4 * u);
    // the bubbles, bobbing a hair; popped and fallen ones as the beat goes
    const hit1 = FIRE1 + FLY, hit2 = FIRE2 + FLY;
    const bob = (b: Cell) => Math.sin(t * 2 + b.c * 0.7 + b.r) * 1.2 * u;
    const draw = (b: Cell, x: number, y: number, s = 1, a = 1) => {
      const sp = bubbleSprite(COLS[b.col], R * d), k = sp.width / d * s;
      c.globalAlpha = a;
      c.drawImage(sp, x - k / 2, y - k / 2, k, k);
      c.globalAlpha = 1;
    };
    const popAnim = (b: Cell, at: number, i: number) => {
      const p = seg(t, at + i * 0.05, at + i * 0.05 + 0.18);
      const x = gx + b.x, y = gy + b.y;
      if (p < 1) draw(b, x, y, 1 + 0.35 * E.out(p), 1 - p);
      const s = t - at - i * 0.05;
      if (s > 0 && s < 0.5) {
        c.strokeStyle = `rgba(255,255,255,${0.9 * (1 - s / 0.5)})`; c.lineWidth = 3 * u; c.lineCap = 'round';
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + i, r0 = R * (0.7 + s * 3), r1_ = r0 + R * 0.35;
          c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r1_, y + Math.sin(a) * r1_); c.stroke();
        }
        c.fillStyle = COLS[b.col];
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + 0.4 + i, v = R * 5;
          c.globalAlpha = 1 - s / 0.5;
          c.beginPath(); c.arc(x + Math.cos(a) * v * s, y + Math.sin(a) * v * s + 300 * u * s * s, R * 0.18, 0, Math.PI * 2); c.fill();
          c.globalAlpha = 1;
        }
      }
    };
    const fallAnim = (b: Cell, at: number, i: number) => {
      const s = Math.max(0, t - at - 0.05 - i * 0.04);
      const y = gy + b.y + 900 * u * s * s - 60 * u * s, x = gx + b.x + (i % 2 ? 1 : -1) * 40 * u * s;
      if (y < h + R) draw(b, x, y, 1, 1 - seg(s, 0.4, 0.8));
    };
    const pop1 = [...r1.pop], pop2 = [...r2.pop], fall1 = [...r1.fall], fall2 = [...r2.fall];
    for (const b of g.cells) {
      const i1 = pop1.indexOf(b), f1 = fall1.indexOf(b), i2 = pop2.indexOf(b), f2 = fall2.indexOf(b);
      if (i1 >= 0 && t >= hit1) popAnim(b, hit1 + 0.06, i1);
      else if (f1 >= 0 && t >= hit1 + 0.2) fallAnim(b, hit1 + 0.2, f1);
      else if (i2 >= 0 && t >= hit2) popAnim(b, hit2 + 0.06, i2);
      else if (f2 >= 0 && t >= hit2 + 0.2) fallAnim(b, hit2 + 0.2, f2);
      else draw(b, gx + b.x, gy + b.y + bob(b));
    }
    // the launcher deck: dark violet glass with a gold rim
    c.fillStyle = '#1a1236';
    c.beginPath(); c.roundRect(fx - 30 * u, deckY, fw + 60 * u, 120 * u, 18 * u); c.fill();
    c.strokeStyle = '#ffd23f'; c.lineWidth = 4 * u;
    c.beginPath(); c.roundRect(fx - 30 * u, deckY, fw + 60 * u, 120 * u, 18 * u); c.stroke();
    // the cannon: aims at the first landing cell (with an overshoot), then at the second
    const cx = w / 2, cy = deckY + 52 * u;
    const ang = (b: Cell) => Math.atan2(gy + b.y - cy, gx + b.x - cx);
    const a0 = -Math.PI / 2, a1 = ang(g.t1), a2 = ang(g.t2);
    let aim = lerp(a0, a1, E.outBack(seg(t, 0.85, 1.3)));
    if (t > FIRE1 + 0.5) aim = lerp(a1, a2, E.outBack(seg(t, FIRE1 + 0.5, FIRE2 - 0.25)));
    const kick = (Math.max(0, 1 - (t - FIRE1) / 0.15) * (t > FIRE1 ? 1 : 0) + Math.max(0, 1 - (t - FIRE2) / 0.15) * (t > FIRE2 ? 1 : 0)) * 10 * u;
    // the dotted aim guide (before each shot)
    for (const [b, a, s0, s1] of [[g.t1, a1, 1.0, FIRE1], [g.t2, a2, FIRE2 - 0.3, FIRE2]] as const) {
      const p = seg(t, s0, s0 + 0.2);
      if (p <= 0 || t >= s1) continue;
      const tx = gx + b.x, ty = gy + b.y, dist = Math.hypot(tx - cx, ty - cy);
      for (let k = 1; k * 28 * u < dist - R; k++) {
        const s = k * 28 * u + ((t * 60 * u) % (28 * u));
        if (s > dist - R) break;
        c.fillStyle = `rgba(255,255,255,${0.85 * p})`;
        c.beginPath(); c.arc(cx + Math.cos(a) * s, cy + Math.sin(a) * s, 4.5 * u, 0, Math.PI * 2); c.fill();
      }
    }
    c.save();
    c.translate(cx, cy); c.rotate(aim + Math.PI / 2);
    const bl = 92 * u;
    const bg = c.createLinearGradient(-15 * u, 0, 15 * u, 0);
    bg.addColorStop(0, '#3a6ea8'); bg.addColorStop(0.5, '#8ec4f0'); bg.addColorStop(1, '#2a5080');
    c.fillStyle = bg; c.fillRect(-15 * u, -bl + kick, 30 * u, bl);
    c.fillRect(-19 * u, -bl - 4 * u + kick, 38 * u, 10 * u);
    c.restore();
    c.fillStyle = '#5f6f86'; c.beginPath(); c.arc(cx, cy, 36 * u, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#7f90a8'; c.beginPath(); c.arc(cx - 6 * u, cy - 6 * u, 24 * u, 0, Math.PI * 2); c.fill();
    // the loaded bubble in the hub, the next one in its holder
    const loaded = t < FIRE1 ? GREEN : t < FIRE2 ? YELLOW : 1;
    const reload = t < FIRE1 ? 1 : t < FIRE2 ? E.outBack(seg(t, FIRE1 + 0.1, FIRE1 + 0.4)) : E.outBack(seg(t, FIRE2 + 0.1, FIRE2 + 0.4));
    const hx = cx - 150 * u, hy = cy + 8 * u;
    const lb = { col: loaded } as Cell;
    draw(lb, lerp(hx, cx, reload), lerp(hy, cy, reload), 0.8);
    draw({ col: t < FIRE1 ? YELLOW : 1 } as Cell, hx, hy, 0.7);
    // the shots in flight
    for (const [b, f] of [[g.t1, FIRE1], [g.t2, FIRE2]] as const) {
      const p = seg(t, f, f + FLY);
      if (p <= 0) continue;
      const tx = gx + b.x, ty = gy + b.y;
      const popped = (b === g.t1 ? r1 : r2).pop.has(b);
      if (p < 1) {
        const x = lerp(cx, tx, p), y = lerp(cy, ty, p);
        for (let k = 1; k <= 4; k++) {
          c.fillStyle = `rgba(255,255,255,${0.18 * (5 - k) / 4})`;
          c.beginPath(); c.arc(lerp(cx, tx, Math.max(0, p - k * 0.05)), lerp(cy, ty, Math.max(0, p - k * 0.05)), R * 0.8, 0, Math.PI * 2); c.fill();
        }
        draw(b, x, y);
      } else if (!popped) draw(b, tx, ty);
      else if (t < f + FLY + 0.06) draw(b, tx, ty, 1 + 0.12 * Math.sin(Math.PI * seg(t, f + FLY, f + FLY + 0.06)));
      else popAnim(b, f + FLY + 0.06, 0);
    }
  },
});
