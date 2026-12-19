// Hex Realm's boot intro (src/core/intro-kit.ts `sceneIntro`): the hex overworld at a tilt, under a
// violet fog of war, the dark castle a shadow on the far hills. The little hero hops from hex to
// hex, the fog peeling back round every step over woods, lakes and a village, to a chest that
// bursts open in a golden loot beam with sparkles and coins; then the Hex Realm logo lands.
// Canvas 2D only: the map is painted once per size, the fog and the hero every frame.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const HOPS = [1.05, 1.5, 1.95];    // the hero's three hops (0.32 s each)
const HOP = 0.32;
const OPEN = 2.45;                 // the chest bursts open
const SQ = 0.62;                   // the tilt: how flat a hex looks

type Kind = 'grass' | 'wood' | 'water' | 'hill' | 'village' | 'sand' | 'castle';
interface Cell { c: number; r: number; x: number; y: number; kind: Kind; seed: number }

let mapCache: { key: string; cv: HTMLCanvasElement; cells: Cell[]; path: Cell[]; chest: Cell; R: number } | null = null;

function hexPath(c: CanvasRenderingContext2D | Path2D, x: number, y: number, R: number, dy = 0): void {
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    const px = x + Math.cos(a) * R, py = y + Math.sin(a) * R * SQ + dy;
    if (i) c.lineTo(px, py); else c.moveTo(px, py);
  }
  c.closePath();
}

const TOPS: Record<Kind, [string, string]> = {
  grass: ['#86c85e', '#6aa84a'], wood: ['#5fa84a', '#4a8a3a'], water: ['#5ab4e0', '#3a8cc0'], hill: ['#a8a6b0', '#7a7884'],
  village: ['#9ccc6a', '#7aa84e'], sand: ['#ead49a', '#c8b07a'], castle: ['#6a6874', '#4a4852'],
};

function pine(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.fillStyle = '#5a3a22'; c.fillRect(x - 2 * s, y - 6 * s, 4 * s, 6 * s);
  c.fillStyle = '#2a6a34'; c.beginPath(); c.moveTo(x - 11 * s, y - 4 * s); c.lineTo(x, y - 30 * s); c.lineTo(x + 11 * s, y - 4 * s); c.fill();
  c.fillStyle = '#3c8a44'; c.beginPath(); c.moveTo(x - 11 * s, y - 4 * s); c.lineTo(x, y - 30 * s); c.lineTo(x + 1 * s, y - 4 * s); c.fill();
}

function house(c: CanvasRenderingContext2D, x: number, y: number, s: number, roof: string): void {
  c.fillStyle = '#efe2c4'; c.fillRect(x - 12 * s, y - 16 * s, 24 * s, 16 * s);
  c.fillStyle = '#c8b894'; c.fillRect(x + 4 * s, y - 16 * s, 8 * s, 16 * s);
  c.fillStyle = '#5a3a22'; c.fillRect(x - 3 * s, y - 9 * s, 6 * s, 9 * s);
  c.fillStyle = roof; c.beginPath(); c.moveTo(x - 16 * s, y - 15 * s); c.lineTo(x, y - 30 * s); c.lineTo(x + 16 * s, y - 15 * s); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.2)'; c.beginPath(); c.moveTo(x, y - 30 * s); c.lineTo(x + 16 * s, y - 15 * s); c.lineTo(x, y - 15 * s); c.fill();
}

/** The map: hexes with their sides, woods, hills, lakes, a village and the castle, painted once per size. */
function buildMap(w: number, h: number, u: number, land: boolean) {
  const key = `${w}x${h}`;
  if (mapCache?.key === key) return mapCache;
  const R = (land ? 78 : 84) * u, dx = R * Math.sqrt(3), dy = R * 1.5 * SQ;
  const cols = Math.ceil(w / dx) + 2, rows = Math.ceil(h / dy) + 3;
  const r = introRng(77);
  const cells: Cell[] = [];
  const grid: Cell[][] = [];
  for (let row = 0; row < rows; row++) {
    grid[row] = [];
    for (let col = 0; col < cols; col++) {
      const x = (col - 0.5 + (row & 1) * 0.5) * dx, y = (row - 1) * dy;
      const v = r();
      const kind: Kind = v < 0.22 ? 'wood' : v < 0.3 ? 'hill' : v < 0.37 ? 'water' : v < 0.41 ? 'sand' : v < 0.46 ? 'village' : 'grass';
      const cell = { c: col, r: row, x, y, kind, seed: Math.floor(r() * 1e6) };
      grid[row][col] = cell; cells.push(cell);
    }
  }
  const nearest = (px: number, py: number) => cells.reduce((b, k) => (Math.hypot(k.x - px, k.y - py) < Math.hypot(b.x - px, b.y - py) ? k : b));
  const step = (k: Cell, dir: string): Cell => {
    const odd = k.r & 1;
    const [cc, rr] = dir === 'E' ? [k.c + 1, k.r] : dir === 'NE' ? [k.c + odd, k.r - 1] : dir === 'NW' ? [k.c - 1 + odd, k.r - 1] : [k.c + odd, k.r + 1];
    return grid[rr]?.[cc] ?? k;
  };
  const start = nearest(land ? w * 0.3 : w * 0.4, land ? h * 0.6 : h * 0.7);
  const dirs = land ? ['E', 'NE', 'E', 'E'] : ['NE', 'NW', 'NE', 'NW'];
  const path = [start];
  for (const d of dirs) path.push(step(path[path.length - 1], d));
  const chest = path.pop()!;
  for (const k of [...path, chest]) k.kind = 'grass';
  // the dark castle far away, a village on the way
  const castle = nearest(land ? w * 0.86 : w * 0.78, land ? h * 0.16 : h * 0.14);
  castle.kind = 'castle';
  const vil = nearest(land ? w * 0.52 : w * 0.2, land ? h * 0.78 : h * 0.5);
  if (!path.includes(vil) && vil !== chest) vil.kind = 'village';

  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  c.fillStyle = '#1a1630'; c.fillRect(0, 0, w, h);
  const th = 16 * u;
  for (const k of cells) {
    const low = k.kind === 'water' ? 5 * u : 0;
    // the side: earth under the turf
    c.beginPath(); hexPath(c, k.x, k.y + th, R); c.fillStyle = '#6a4a32'; c.fill();
    c.fillStyle = '#7a5a3c';
    c.beginPath(); hexPath(c, k.x, k.y + th * 0.45, R); c.fill();
    c.beginPath(); hexPath(c, k.x, k.y + low, R * 0.98);
    const [top, edge] = TOPS[k.kind];
    const g = c.createLinearGradient(0, k.y - R * SQ, 0, k.y + R * SQ);
    g.addColorStop(0, top); g.addColorStop(1, edge);
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(20,20,10,0.35)'; c.lineWidth = 1.5 * u; c.stroke();
    const kr = introRng(k.seed);
    const s = u * 1.35;
    if (k.kind === 'wood') for (let i = 0; i < 4; i++) pine(c, k.x + (kr() - 0.5) * R * 1.1, k.y + (kr() - 0.3) * R * 0.6, s * (0.9 + kr() * 0.4));
    if (k.kind === 'hill') {
      c.fillStyle = '#8a8894'; c.beginPath(); c.moveTo(k.x - R * 0.6, k.y + 8 * u); c.lineTo(k.x - R * 0.05, k.y - R * 0.75); c.lineTo(k.x + R * 0.55, k.y + 8 * u); c.fill();
      c.fillStyle = '#6a6874'; c.beginPath(); c.moveTo(k.x - R * 0.05, k.y - R * 0.75); c.lineTo(k.x + R * 0.55, k.y + 8 * u); c.lineTo(k.x + R * 0.1, k.y + 8 * u); c.fill();
      c.fillStyle = '#f4f4fa'; c.beginPath(); c.moveTo(k.x - R * 0.22, k.y - R * 0.46); c.lineTo(k.x - R * 0.05, k.y - R * 0.75); c.lineTo(k.x + R * 0.14, k.y - R * 0.46); c.fill();
    }
    if (k.kind === 'water') {
      c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 2 * u;
      for (let i = 0; i < 2; i++) { const yy = k.y + low + (i - 0.5) * 12 * u; c.beginPath(); c.moveTo(k.x - 16 * u + i * 10 * u, yy); c.quadraticCurveTo(k.x - 6 * u + i * 10 * u, yy - 4 * u, k.x + 4 * u + i * 10 * u, yy); c.stroke(); }
    }
    if (k.kind === 'village') { house(c, k.x - 16 * u, k.y + 4 * u, s, '#c0503a'); house(c, k.x + 18 * u, k.y - 4 * u, s * 0.85, '#3a6ac0'); }
    if (k.kind === 'sand') for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(150,110,60,0.35)'; c.fillRect(k.x + (kr() - 0.5) * R, k.y + (kr() - 0.5) * R * 0.5, 2 * u, 2 * u); }
    if (k.kind === 'castle') {
      const x = k.x, y = k.y + 6 * u;
      c.fillStyle = '#2a2632';
      c.fillRect(x - 30 * u, y - 34 * u, 60 * u, 34 * u);
      for (const tx of [-30, 18]) { c.fillRect(x + tx * u, y - 58 * u, 12 * u, 58 * u); c.beginPath(); c.moveTo(x + (tx - 3) * u, y - 58 * u); c.lineTo(x + (tx + 6) * u, y - 74 * u); c.lineTo(x + (tx + 15) * u, y - 58 * u); c.fill(); }
      c.fillRect(x - 8 * u, y - 70 * u, 16 * u, 36 * u);
      for (let i = 0; i < 5; i++) c.fillRect(x - 30 * u + i * 13 * u, y - 40 * u, 7 * u, 6 * u);
      c.fillStyle = '#ff6a4a'; c.fillRect(x - 3 * u, y - 60 * u, 6 * u, 8 * u); c.fillRect(x + 21 * u, y - 46 * u, 5 * u, 6 * u);
    }
  }
  mapCache = { key, cv, cells, path, chest, R };
  return mapCache;
}

/** The hero: a little knight in a blue tunic and a crimson cape, a steel cap, a round shield. */
function hero(c: CanvasRenderingContext2D, x: number, y: number, s: number, squash: number, face: number): void {
  c.save();
  c.translate(x, y); c.scale(face * (1 + squash * 0.15), 1 - squash * 0.15);
  c.fillStyle = '#8a1c2a';
  c.beginPath(); c.moveTo(-9 * s, -30 * s); c.lineTo(9 * s, -30 * s); c.lineTo(13 * s, -6 * s); c.lineTo(-13 * s, -6 * s); c.fill();
  c.fillStyle = '#3a2a22'; c.fillRect(-7 * s, -10 * s, 5 * s, 10 * s); c.fillRect(2 * s, -10 * s, 5 * s, 10 * s);
  c.fillStyle = '#2c4a9a'; c.beginPath(); c.roundRect(-10 * s, -32 * s, 20 * s, 24 * s, 6 * s); c.fill();
  c.fillStyle = '#e0b24a'; c.fillRect(-10 * s, -18 * s, 20 * s, 3 * s);
  c.fillStyle = '#f2c79a'; c.beginPath(); c.arc(0, -42 * s, 11 * s, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#c8ccd8'; c.beginPath(); c.arc(0, -44 * s, 12 * s, Math.PI, 0); c.fill();
  c.fillStyle = '#9aa0b0'; c.fillRect(-12 * s, -45 * s, 24 * s, 3 * s);
  c.fillStyle = '#1a1420'; c.fillRect(2 * s, -40 * s, 2.5 * s, 3 * s); c.fillRect(7 * s, -40 * s, 2.5 * s, 3 * s);
  // the round shield on his arm, gold rim, blue face
  c.fillStyle = '#e0b24a'; c.beginPath(); c.arc(-11 * s, -20 * s, 9 * s, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#2c4a9a'; c.beginPath(); c.arc(-11 * s, -20 * s, 6.5 * s, 0, Math.PI * 2); c.fill();
  c.restore();
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.beginPath();
  c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s);
  c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s);
  c.fill();
}

export const REALM_INTRO = sceneIntro({
  background: '#0e0b16',
  dimColor: '10,8,20',
  scene(c, t, w, h, u) {
    const land = w > h;
    const M = buildMap(w, h, u, land);
    const { cells, path, chest, R } = M;
    c.drawImage(M.cv, 0, 0, w, h);

    // the hero's place: hopping from hex to hex
    let hx = path[0].x, hy = path[0].y, lift = 0, squash = 0, face = 1;
    for (let i = 0; i < HOPS.length; i++) {
      const p = seg(t, HOPS[i], HOPS[i] + HOP);
      if (p <= 0) break;
      const a = path[i], b = path[i + 1];
      hx = lerp(a.x, b.x, E.inOut(p)); hy = lerp(a.y, b.y, E.inOut(p));
      lift = Math.sin(Math.PI * p) * 44 * u;
      face = b.x >= a.x ? 1 : -1;
    }
    for (const at of [...HOPS.map((s) => s + HOP), OPEN]) { const k = t - at; if (k > 0 && k < 0.18) squash = Math.sin((k / 0.18) * Math.PI); }
    if (t > HOPS[0] - 0.15 && t < HOPS[0]) squash = Math.sin(((t - HOPS[0] + 0.15) / 0.15) * Math.PI) * 0.8;

    // the fog of war: violet over every hex the hero has not come near, lifting as he walks
    const seen = path.filter((_, i) => i === 0 || t >= HOPS[i - 1] + HOP * 0.5);
    const rev = R * lerp(1.6, 2.8, E.out(seg(t, 0.7, 1.3)));
    for (const k of cells) {
      let d = Math.hypot((k.x - hx) / 1.2, (k.y - hy) / SQ / 1.2);
      for (const s of seen) d = Math.min(d, Math.hypot(k.x - s.x, (k.y - s.y) / SQ));
      const a = Math.min(0.62, Math.max(0, (d - rev) / (R * 1.6)) * 0.6 + (d > rev ? 0.12 : 0));
      if (a <= 0.01) continue;
      c.beginPath(); hexPath(c, k.x, k.y + 4 * u, R * 1.02);
      c.fillStyle = `rgba(30,20,52,${a})`; c.fill();
    }
    // drifting fog wisps
    const fr = introRng(9);
    for (let i = 0; i < 14; i++) {
      const fx = ((fr() * w + t * (10 + fr() * 14) * u) % (w + 300 * u)) - 150 * u, fy = fr() * h;
      if (Math.hypot(fx - hx, (fy - hy) / SQ) < rev * 1.4) continue;
      c.fillStyle = 'rgba(80,60,120,0.18)';
      c.beginPath(); c.ellipse(fx, fy, (90 + fr() * 80) * u, (24 + fr() * 20) * u, 0, 0, Math.PI * 2); c.fill();
    }

    // the chest: shut, then bursting open
    const cx = chest.x, cy = chest.y + 4 * u, s = 1.7 * u;
    const opened = seg(t, OPEN, OPEN + 0.2);
    const pulse = t < OPEN ? 0.5 + 0.5 * Math.sin(t * 7) : 0;
    if (t > 1.6 && t < OPEN) {
      c.strokeStyle = `rgba(255,214,90,${0.35 + 0.4 * pulse})`; c.lineWidth = 3 * u;
      c.beginPath(); c.ellipse(cx, cy, 30 * u, 13 * u, 0, 0, Math.PI * 2); c.stroke();
    }
    // the loot beam, behind the chest's lid
    const beam = E.out(seg(t, OPEN, OPEN + 0.3));
    if (beam > 0) {
      const bw = 34 * u * beam * (1 + 0.08 * Math.sin(t * 9)), top = cy - h;
      const g = c.createLinearGradient(cx - bw, 0, cx + bw, 0);
      g.addColorStop(0, 'rgba(255,190,60,0)'); g.addColorStop(0.5, 'rgba(255,236,160,0.9)'); g.addColorStop(1, 'rgba(255,190,60,0)');
      c.fillStyle = g; c.fillRect(cx - bw, top, bw * 2, cy - top - 6 * u);
      c.strokeStyle = `rgba(255,220,120,${0.8 * (1 - seg(t, OPEN, OPEN + 0.8))})`; c.lineWidth = 4 * u;
      const rr = 30 + 80 * E.out(seg(t, OPEN, OPEN + 0.8));
      c.beginPath(); c.ellipse(cx, cy, rr * u, rr * 0.45 * u, 0, 0, Math.PI * 2); c.stroke();
    }
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(cx, cy + 2 * u, 22 * s, 7 * s, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#8a5228'; c.fillRect(cx - 18 * s, cy - 18 * s, 36 * s, 18 * s);
    c.fillStyle = '#6a3a18'; c.fillRect(cx + 6 * s, cy - 18 * s, 12 * s, 18 * s);
    c.fillStyle = '#e0b24a'; c.fillRect(cx - 18 * s, cy - 12 * s, 36 * s, 3 * s); c.fillRect(cx - 3 * s, cy - 14 * s, 6 * s, 7 * s);
    // the lid tips back
    const lidH = lerp(12, -14, E.outBack(opened)) * s;
    c.fillStyle = lidH > 0 ? '#a0622e' : '#5a2e10';
    c.beginPath(); c.moveTo(cx - 18 * s, cy - 18 * s); c.lineTo(cx + 18 * s, cy - 18 * s); c.lineTo(cx + 16 * s, cy - 18 * s - lidH); c.lineTo(cx - 16 * s, cy - 18 * s - lidH); c.closePath(); c.fill();
    c.fillStyle = '#e0b24a'; c.fillRect(cx - 3 * s, cy - 18 * s - lidH * 0.6, 6 * s, Math.max(2 * s, Math.abs(lidH) * 0.3));

    // the hero (in front of the chest when he stands lower on the screen)
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath(); c.ellipse(hx, hy + 2 * u, 24 * u * (1 - lift / (100 * u)), 9 * u, 0, 0, Math.PI * 2); c.fill();
    hero(c, hx, hy - lift, 1.7 * u, squash, face);
    // little dust puffs where he lands
    for (const at of HOPS.map((x) => x + HOP)) {
      const k = seg(t, at, at + 0.4);
      if (k <= 0 || k >= 1) continue;
      c.fillStyle = `rgba(240,230,200,${0.6 * (1 - k)})`;
      for (const sx of [-1, 1]) { c.beginPath(); c.arc(hx + sx * (14 + 26 * k) * u, hy - 2 * u, (6 + 4 * k) * u, 0, Math.PI * 2); c.fill(); }
    }

    // the treasure: sparkles and gold coins spraying out of the chest
    const since = t - OPEN;
    if (since > 0) {
      const fl = 1 - seg(since, 0, 0.25);
      if (fl > 0) { c.fillStyle = `rgba(255,244,200,${0.7 * fl})`; c.beginPath(); c.arc(cx, cy - 20 * u, 70 * u, 0, Math.PI * 2); c.fill(); }
      const r = introRng(12);
      for (let i = 0; i < 20; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.2, v = (160 + r() * 220) * u, life = 0.8 + r() * 0.6;
        const k = since % 2.6;
        if (k > life) continue;
        const x = cx + Math.cos(a) * v * k * 0.6, y = cy - 20 * u + Math.sin(a) * v * k + 380 * u * k * k;
        if (i % 3 === 0) {
          const spin = Math.abs(Math.cos(k * 10 + i));
          c.fillStyle = '#a8741a'; c.beginPath(); c.ellipse(x, y, 9 * u * spin + 1, 9 * u, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#ffd25a'; c.beginPath(); c.ellipse(x, y, 6.5 * u * spin + 0.5, 6.5 * u, 0, 0, Math.PI * 2); c.fill();
        } else {
          c.fillStyle = i % 2 ? '#ffffff' : '#ffe07a';
          sparkle(c, x, y, (7 + r() * 8) * u * (1 - k / life));
        }
      }
    }
  },
});
