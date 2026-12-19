// Letter Rain's boot intro (src/core/intro-kit.ts `sceneIntro`): the rainy night and the glass
// board of the game. Letter tiles rain from a cloud into their columns and land with a squash;
// four neighbouring tiles light up one by one along a glowing link, gold tile included, pop in a
// burst of drops and gold stars, and the tile above drops into the gap; then the Letter Rain logo
// lands. The letters spell nothing: the beat is the link and the pop.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { BALOO_2 } from '@core/fonts/baloo-2';

const TAU = Math.PI * 2;
const INK = '#1b1540', CYAN = '#7df9ff';
const COLS = 7;
/** Each column's tiles, bottom up. */
const STACK = ['RTOA', 'SA', 'NELB', 'MU', 'YIE', 'PC', 'GZU'];
/** The tiles that rain in: column, letter, when it lands. */
const FALLS: Array<{ col: number; ch: string; at: number; gold?: boolean }> = [
  { col: 1, ch: 'K', at: 1.3 },
  { col: 3, ch: 'D', at: 1.55, gold: true },
  { col: 5, ch: 'H', at: 1.8 },
];
/** The link: four tiles of row 2 (columns 1–4), lit one after another, then popped. */
const LINK = [1, 2, 3, 4], LINK_ROW = 2, LINK_AT = 2.0, LINK_STEP = 0.14, POP = 2.62, REFILL = 2.82;
/** Tiles that keep raining behind the logo. */
const LATER: Array<{ col: number; ch: string; at: number; row: number }> = [
  { col: 0, ch: 'C', at: 3.6, row: 4 }, { col: 6, ch: 'F', at: 4.2, row: 3 }, { col: 5, ch: 'B', at: 4.8, row: 3 },
];

function rr(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

// tiles painted once per letter and size
const tiles = new Map<string, HTMLCanvasElement>();
function tile(ch: string, gold: boolean, px: number): HTMLCanvasElement {
  const s = Math.max(8, Math.round(px));
  const key = `${ch}|${gold ? 1 : 0}|${s}`;
  const hit = tiles.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const c = cv.getContext('2d')!;
  const r = s * 0.2, lip = s * 0.08, p = s * 0.02;
  const S = s - 2 * p;
  c.translate(p, p);
  c.fillStyle = gold ? '#b37208' : '#c7a271'; c.fill(rr(0, lip, S, S - lip, r));
  const g = c.createLinearGradient(0, 0, 0, S - lip);
  g.addColorStop(0, gold ? '#fff2a8' : '#fffaf0'); g.addColorStop(1, gold ? '#f6b42a' : '#f1ddb8');
  c.fillStyle = g; c.fill(rr(0, 0, S, S - lip, r));
  c.fillStyle = 'rgba(255,255,255,0.5)'; c.fill(rr(S * 0.08, S * 0.05, S * 0.84, S * 0.3, r * 0.7));
  c.lineWidth = Math.max(1, S * 0.03); c.strokeStyle = INK; c.stroke(rr(0, 0, S, S, r));
  c.fillStyle = gold ? '#5c3b00' : '#2b2d42';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `800 ${Math.round(S * 0.6)}px "${BALOO_2}", "Fredoka", sans-serif`;
  c.fillText(ch, S / 2, S * 0.5);
  c.font = `800 ${Math.round(S * 0.18)}px "${BALOO_2}", "Fredoka", sans-serif`;
  c.fillText(gold ? '×2' : String(1 + (ch.charCodeAt(0) % 4)), S * 0.8, S * 0.76);
  tiles.set(key, cv);
  return cv;
}

// the night sky, painted once per size
let night: { key: string; canvas: HTMLCanvasElement } | null = null;
function sky(w: number, h: number, u: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (night?.key === key) return night.canvas;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#173a5e'); g.addColorStop(0.55, '#1d1b4a'); g.addColorStop(1, '#40235f');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = introRng(8);
  for (let i = 0; i < 7; i++) {
    const x = r() * w, y = r() * h, rad = (120 + r() * 200) * u;
    const b = c.createRadialGradient(x, y, 0, x, y, rad);
    b.addColorStop(0, i % 2 ? 'rgba(125,249,255,0.12)' : 'rgba(246,180,42,0.1)'); b.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = b; c.fillRect(0, 0, w, h);
  }
  night = { key, canvas: cv };
  return cv;
}

/** A puffy rain cloud, `cw` wide, its base centred at (x, y). */
function cloud(c: CanvasRenderingContext2D, x: number, y: number, cw: number): void {
  const k = cw / 100;
  const p = new Path2D();
  p.moveTo(x - 46 * k, y);
  p.arc(x - 30 * k, y - 14 * k, 18 * k, Math.PI * 0.75, Math.PI * 1.6);
  p.arc(x - 4 * k, y - 26 * k, 25 * k, Math.PI * 1.15, Math.PI * 1.9);
  p.arc(x + 26 * k, y - 16 * k, 20 * k, Math.PI * 1.35, Math.PI * 0.2);
  p.lineTo(x + 40 * k, y);
  p.closePath();
  const g = c.createLinearGradient(0, y - 50 * k, 0, y);
  g.addColorStop(0, '#eef3ff'); g.addColorStop(1, '#9aa7d8');
  c.fillStyle = g; c.fill(p);
  c.lineWidth = Math.max(1.5, 3 * k); c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(p);
}

function star(c: CanvasRenderingContext2D, x: number, y: number, R: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rad = i % 2 ? R * 0.45 : R;
    c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  c.closePath(); c.fill();
}

export const LETTER_RAIN_INTRO = sceneIntro({
  background: '#141235',
  dimColor: '14,12,40',
  scene(c, t, w, h, u, kit) {
    const portrait = h > w;
    c.drawImage(sky(w, h, u), 0, 0, w, h);
    // the rain: thin slanted streaks
    const rn = introRng(4);
    c.strokeStyle = 'rgba(190,220,255,0.28)'; c.lineWidth = Math.max(1, 2 * u); c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i < 70; i++) {
      const x0 = rn() * (w + 200 * u), sp = (700 + rn() * 500) * u, ph = rn() * h, len = (18 + rn() * 22) * u;
      const y = ((ph + t * sp) % (h + 60 * u)) - 30 * u, x = x0 - (y / h) * 120 * u;
      c.moveTo(x, y); c.lineTo(x - len * 0.18, y + len);
    }
    c.stroke();

    // the glass board: 7 columns of slots
    const s = Math.round((portrait ? 92 : 70) * u);
    const rows = portrait ? 7 : 6;
    const pad = 10 * u;
    const bw = COLS * s + 2 * pad, bh = rows * s + 2 * pad;
    const bottom = h - (portrait ? 270 : 196) * u;
    const bx = w / 2 - bw / 2, by = bottom - bh;
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.fill(rr(bx, by + 4 * u, bw, bh, 26 * u));
    c.fillStyle = 'rgba(11,16,32,0.42)'; c.fill(rr(bx, by, bw, bh, 26 * u));
    c.lineWidth = 2.5 * u; c.strokeStyle = 'rgba(125,249,255,0.35)'; c.stroke(rr(bx, by, bw, bh, 26 * u));
    c.fillStyle = 'rgba(255,255,255,0.05)';
    for (let col = 0; col < COLS; col++) for (let row = 0; row < rows; row++) {
      c.fill(rr(bx + pad + col * s + 4 * u, by + pad + row * s + 4 * u, s - 8 * u, s - 10 * u, 14 * u));
    }
    const cellX = (col: number) => bx + pad + col * s;
    const cellY = (row: number) => by + pad + (rows - 1 - row) * s;
    const ts = s - 4 * u;
    const dpr = kit.dpr;
    const put = (ch: string, gold: boolean, x: number, y: number, sc = 1, sy = 1, a = 1) => {
      const cv = tile(ch, gold, ts * dpr);
      c.save();
      c.globalAlpha = a;
      c.translate(x + s / 2, y + s - 2 * u);
      c.scale(sc, sc * sy);
      c.drawImage(cv, -ts / 2, -ts, ts, ts);
      c.restore();
    };

    // the cloud above the board, raining the tiles
    const cloudY = by - (portrait ? 110 : -36) * u;
    const cw = (portrait ? 300 : 210) * u;
    cloud(c, w / 2 + Math.sin(t * 1.3) * 14 * u, cloudY + Math.sin(t * 2.1) * 4 * u, cw);

    // column glow under the tile on its way
    const nextFall = [...FALLS, ...LATER].find((f) => t > f.at - 0.6 && t < f.at);
    if (nextFall) {
      const gl = c.createLinearGradient(0, by, 0, bottom);
      gl.addColorStop(0, 'rgba(125,249,255,0)'); gl.addColorStop(1, 'rgba(125,249,255,0.16)');
      c.fillStyle = gl; c.fillRect(cellX(nextFall.col), by + pad, s, bh - 2 * pad);
    }

    // the stack
    const linked = (col: number, row: number) => row === LINK_ROW && LINK.includes(col);
    for (let col = 0; col < COLS; col++) {
      const letters = [...STACK[col]];
      const fall = FALLS.find((f) => f.col === col);
      if (fall && t >= fall.at) letters.push(fall.ch);
      letters.forEach((ch, row) => {
        const gold = !!fall?.gold && row === STACK[col].length;
        if (linked(col, row)) {
          // lit along the link, lifted, then popped
          const k = LINK.indexOf(col), lit = t >= LINK_AT + k * LINK_STEP;
          if (t >= POP) {
            const q = seg(t, POP + k * 0.04, POP + k * 0.04 + 0.14);
            if (q < 1) put(ch, gold, cellX(col), cellY(row), 1 + q * 0.35, 1, 1 - q);
            return;
          }
          const lift = lit ? 1.06 + 0.03 * Math.sin((t - LINK_AT) * 20) : 1;
          put(ch, gold, cellX(col), cellY(row), lift);
          if (lit) {
            c.lineWidth = 4 * u; c.strokeStyle = CYAN;
            c.stroke(rr(cellX(col) + 2 * u, cellY(row) + 2 * u, ts, ts, ts * 0.2));
          }
          return;
        }
        // the tile above the gap drops into it after the pop
        let y = cellY(row);
        let squash = 1;
        if (row > LINK_ROW && LINK.includes(col) && t >= REFILL) {
          const q = E.inOut(seg(t, REFILL, REFILL + 0.16));
          y = cellY(row) + s * q;
          squash = 1 - 0.14 * Math.sin(Math.PI * seg(t, REFILL + 0.16, REFILL + 0.34));
        }
        // a landed tile squashes
        if (fall && row === STACK[col].length) squash = 1 - 0.18 * Math.sin(Math.PI * seg(t, fall.at, fall.at + 0.2));
        put(ch, gold, cellX(col), y, 1, squash);
      });
    }
    // the tiles on their way down
    for (const f of [...FALLS, ...LATER]) {
      const q = seg(t, f.at - 0.55, f.at);
      if (q <= 0 || q >= 1) continue;
      const ty = cellY('row' in f ? f.row : STACK[f.col].length);
      const y = cloudY - s * 0.6 + (ty - cloudY + s * 0.6) * (q * q);
      put(f.ch, !!(f as { gold?: boolean }).gold, cellX(f.col), y, 0.8 + 0.2 * q);
    }
    // LATER tiles that have landed
    for (const f of LATER) {
      if (t < f.at) continue;
      put(f.ch, false, cellX(f.col), cellY(f.row), 1, 1 - 0.18 * Math.sin(Math.PI * seg(t, f.at, f.at + 0.2)));
    }

    // the link: a glowing line from tile to tile as they light
    if (t >= LINK_AT && t < POP + 0.1) {
      const cy = cellY(LINK_ROW) + s / 2;
      const n = Math.min(LINK.length, Math.floor((t - LINK_AT) / LINK_STEP) + 1);
      const grow = seg(t, LINK_AT + (n - 1) * LINK_STEP, LINK_AT + (n - 1) * LINK_STEP + 0.1);
      const x0 = cellX(LINK[0]) + s / 2;
      const x1 = cellX(LINK[Math.max(0, n - 2)]) + s / 2 + (n > 1 ? s * grow : 0);
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(125,249,255,0.35)'; c.lineWidth = 18 * u;
      c.beginPath(); c.moveTo(x0, cy); c.lineTo(x1, cy); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 5 * u;
      c.beginPath(); c.moveTo(x0, cy); c.lineTo(x1, cy); c.stroke();
      for (let i = 0; i < n; i++) {
        c.fillStyle = CYAN; c.beginPath(); c.arc(cellX(LINK[i]) + s / 2, cy, 8 * u, 0, TAU); c.fill();
      }
    }
    // the pop: rings, rain-drop sparks, and gold stars from the gold tile
    for (const col of LINK) {
      const k = LINK.indexOf(col);
      const q = t - (POP + k * 0.04);
      if (q < 0 || q > 0.8) continue;
      const x = cellX(col) + s / 2, y = cellY(LINK_ROW) + s / 2;
      const ring = seg(q, 0, 0.35);
      if (ring < 1) {
        c.strokeStyle = `rgba(255,255,255,${1 - ring})`; c.lineWidth = 5 * u * (1 - ring) + 1;
        c.beginPath(); c.arc(x, y, s * (0.3 + ring * 0.7), 0, TAU); c.stroke();
      }
      const r = introRng(40 + col);
      const gold = col === 3;
      for (let i = 0; i < (gold ? 12 : 7); i++) {
        const a = r() * TAU, v = (140 + r() * 260) * u * (portrait ? 1.3 : 1), life = 0.5 + r() * 0.3;
        if (q > life) continue;
        const px = x + Math.cos(a) * v * q, py = y + Math.sin(a) * v * q + 500 * u * q * q;
        c.globalAlpha = 1 - q / life;
        c.fillStyle = gold ? '#ffd23f' : i % 2 ? CYAN : '#fff3d6';
        if (gold) star(c, px, py, (9 + r() * 6) * u * (portrait ? 1.3 : 1));
        else { c.beginPath(); c.arc(px, py, (4 + r() * 4) * u, 0, TAU); c.fill(); }
        c.globalAlpha = 1;
      }
    }
  },
});
