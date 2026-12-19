// Twin Corridor's boot intro (src/core/intro-kit.ts `sceneIntro`): a calm pastel room of the
// corridor seen from above, the arch to the next room on its far wall. The mint twin pushes a crate
// onto the pressure plate, the door in the middle wall sinks open, the twins walk through it one
// after the other onto the two exit pads, and the crystal under the arch wakes in a burst of soft
// light and sparkles; then the Twin Corridor logo lands.
import { sceneIntro, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const INK = '#3d3570';
const PEACH = '#ffa77a', MINT = '#5fd6b0';
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

type Cell = [number, number];
interface Layout {
  cols: number; rows: number;
  wallRow?: number; wallCol?: number;       // the inner wall (a whole row or column) ...
  door: Cell;                               // ... with its door
  plate: Cell; crate: Cell[];               // the crate before and after each push
  mint: Cell[];                             // the mint twin before and after each push
  peachPath: Cell[]; mintPath: Cell[];      // their walks once the door is open
  mintDelay: number; step: number;
  exits: Cell[]; crystal: Cell; arch: [number, number];
}
// landscape: a wide room, the inner wall across it; an upright phone: a taller room
const WIDE: Layout = {
  cols: 11, rows: 7, wallRow: 3, door: [5, 3], plate: [8, 5],
  crate: [[6, 5], [7, 5], [8, 5]], mint: [[5, 5], [6, 5], [7, 5]],
  peachPath: [[4, 4], [5, 4], [5, 3], [5, 2], [5, 1], [4, 1], [4, 0]],
  mintPath: [[7, 5], [7, 4], [6, 4], [5, 4], [5, 3], [5, 2], [5, 1], [6, 1], [6, 0]],
  mintDelay: 0, step: 0.14,
  exits: [[4, 0], [6, 0]], crystal: [5, 0], arch: [4, 6],
};
const TALL: Layout = {
  cols: 7, rows: 9, wallRow: 4, door: [3, 4], plate: [4, 7],
  crate: [[2, 7], [3, 7], [4, 7]], mint: [[1, 7], [2, 7], [3, 7]],
  peachPath: [[2, 6], [3, 6], [3, 5], [3, 4], [3, 3], [3, 2], [3, 1], [2, 1], [2, 0]],
  mintPath: [[3, 7], [3, 6], [3, 5], [3, 4], [3, 3], [3, 2], [3, 1], [4, 1], [4, 0]],
  mintDelay: 0.24, step: 0.12,
  exits: [[2, 0], [4, 0]], crystal: [3, 0], arch: [2, 4],
};
const PUSH = [1.02, 1.28], PUSH_D = 0.2;
const DOOR: [number, number] = [1.5, 1.72];
const WALK = 1.72;

const pathEnd = (L: Layout, path: Cell[], delay: number) => WALK + delay + (path.length - 1) * L.step;
const winAt = (L: Layout) => Math.max(pathEnd(L, L.peachPath, 0), pathEnd(L, L.mintPath, L.mintDelay)) + 0.04;

/** Where a walker is on its path at t (cells), with the hop of each step. */
function walk(L: Layout, path: Cell[], t: number, delay: number): { c: number; r: number; hop: number } {
  const e = (t - WALK - delay) / L.step;
  if (e <= 0) return { c: path[0][0], r: path[0][1], hop: 0 };
  const k = Math.min(path.length - 1, Math.floor(e)), f = Math.min(1, e - k);
  if (k >= path.length - 1) return { c: path[path.length - 1][0], r: path[path.length - 1][1], hop: 0 };
  const a = path[k], b = path[k + 1], p = E.inOut(f);
  return { c: lerp(a[0], b[0], p), r: lerp(a[1], b[1], p), hop: Math.sin(f * Math.PI) };
}
/** A position that changes at each push: before, during and after. */
function pushed(cells: Cell[], t: number): { c: number; r: number; hop: number } {
  let c = cells[0][0], r = cells[0][1], hop = 0;
  PUSH.forEach((at, i) => {
    const p = seg(t, at, at + PUSH_D);
    if (p > 0) { c = lerp(cells[i][0], cells[i + 1][0], E.inOut(p)); r = lerp(cells[i][1], cells[i + 1][1], E.inOut(p)); if (p < 1) hop = Math.sin(p * Math.PI); }
  });
  return { c, r, hop };
}

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}

/** A twin seen from above-front, feet at (x, y): a rounded body in its colour, a round head. */
function twin(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string, hair: string, hop: number, t: number, blink: number): void {
  const lift = hop * s * 0.22;
  c.fillStyle = 'rgba(61,53,112,0.22)'; c.beginPath(); c.ellipse(x, y, s * 0.26 * (1 - hop * 0.2), s * 0.09, 0, 0, TAU); c.fill();
  c.strokeStyle = col; c.globalAlpha = 0.55; c.lineWidth = Math.max(1.5, s * 0.04);
  c.beginPath(); c.ellipse(x, y, s * 0.36, s * 0.13, 0, 0, TAU); c.stroke();
  c.globalAlpha = 1;
  const yy = y - lift + Math.sin(t * 3 + x) * s * 0.01;
  c.lineWidth = Math.max(1.5, s * 0.035); c.strokeStyle = INK; c.lineJoin = 'round';
  // body
  const bw = s * 0.4, bh = s * 0.4;
  c.fillStyle = col; rr(c, x - bw / 2, yy - bh, bw, bh, bw * 0.45); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.3)'; rr(c, x - bw * 0.32, yy - bh * 0.9, bw * 0.2, bh * 0.5, bw * 0.1); c.fill();
  // head
  const hr = s * 0.2, hy = yy - bh - hr * 0.8;
  c.fillStyle = '#ffe3c8'; c.beginPath(); c.arc(x, hy, hr, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = hair; c.beginPath(); c.arc(x, hy - hr * 0.1, hr * 0.98, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fill();
  c.fillStyle = INK;
  const eh = blink > 0 ? Math.max(0.6, hr * 0.12 * (1 - blink)) : hr * 0.12;
  c.beginPath(); c.ellipse(x - hr * 0.35, hy + hr * 0.15, hr * 0.1, eh, 0, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(x + hr * 0.35, hy + hr * 0.15, hr * 0.1, eh, 0, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,140,140,0.45)';
  c.beginPath(); c.arc(x - hr * 0.55, hy + hr * 0.45, hr * 0.15, 0, TAU); c.arc(x + hr * 0.55, hy + hr * 0.45, hr * 0.15, 0, TAU); c.fill();
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  if (a <= 0 || r <= 0) return;
  c.fillStyle = `rgba(255,252,230,${a})`;
  c.beginPath();
  c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}

export const CORRIDOR_INTRO = sceneIntro({
  background: '#6b62a8',
  dimColor: '40,32,90',
  scene(c, t, w, h, u) {
    const land = w > h;
    const L = land ? WIDE : TALL;
    // the room from the arch's top to the near wall fills the band above the Ayvago lockup
    const span = L.rows + 1.7 + 0.6;
    const top = h * (land ? 0.03 : 0.05), bottom = h * (land ? 0.84 : 0.85);
    const s = Math.round(Math.min((w * (land ? 0.9 : 0.98)) / (L.cols + 2), (bottom - top) / span));
    const H = s * 0.5;                                    // wall height
    const x0 = Math.round(w / 2 - (L.cols * s) / 2);
    const y0 = Math.round((top + bottom) / 2 - (span * s) / 2 + 1.7 * s);
    const CX = (col: number) => x0 + col * s, CY = (row: number) => y0 + row * s;
    const WIN = winAt(L);
    const won = t >= WIN;

    // the soft lilac room around
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#c9d3ef'); bg.addColorStop(0.55, '#a99fd8'); bg.addColorStop(1, '#6b62a8');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    // floating motes of light
    for (let i = 0; i < 14; i++) {
      const x = ((i * 0.137 + 0.05) % 1) * w + Math.sin(t * 0.6 + i) * 12 * u;
      const y = (((i * 0.311 + 0.1) - t * 0.02 * (1 + (i % 3))) % 1 + 1) % 1 * h;
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(x, y, (3 + (i % 4) * 2) * u, 0, TAU); c.fill();
    }
    // the room's base slab
    c.fillStyle = '#9b8fc4'; rr(c, CX(-1) - s * 0.1, CY(-1) - H, (L.cols + 2) * s + s * 0.2, (L.rows + 2) * s + H + s * 0.35, s * 0.3); c.fill();

    // the floor: a cream checker, the plate, the exit pads
    for (let r = 0; r < L.rows; r++) for (let col = 0; col < L.cols; col++) {
      c.fillStyle = (r + col) % 2 ? '#e9dfcc' : '#f3eadb';
      c.fillRect(CX(col), CY(r), s + 0.5, s + 0.5);
    }
    const crate = pushed(L.crate, t);
    const pressed = t >= PUSH[1] + PUSH_D;
    {
      const [pc, pr] = L.plate;
      const g = pressed ? 0.6 + 0.4 * Math.sin(t * 6) : 0;
      c.fillStyle = pressed ? '#ffd58a' : '#f4b66a'; rr(c, CX(pc) + s * 0.12, CY(pr) + s * 0.12, s * 0.76, s * 0.76, s * 0.14); c.fill();
      c.strokeStyle = `rgba(255,255,255,${0.5 + 0.5 * g})`; c.lineWidth = Math.max(1.5, s * 0.05); c.stroke();
    }
    L.exits.forEach(([ec, er]) => {
      const lit = won ? 0.6 + 0.4 * Math.sin(t * 5) : 0.25;
      c.fillStyle = `rgba(143,230,196,${0.65 + lit * 0.35})`; rr(c, CX(ec) + s * 0.08, CY(er) + s * 0.08, s * 0.84, s * 0.84, s * 0.22); c.fill();
      c.strokeStyle = `rgba(255,255,255,${0.5 + lit * 0.5})`; c.lineWidth = Math.max(1.5, s * 0.05); c.stroke();
      c.strokeStyle = 'rgba(61,150,120,0.5)';
      c.beginPath(); c.moveTo(CX(ec) + s * 0.5, CY(er) + s * 0.7); c.lineTo(CX(ec) + s * 0.5, CY(er) + s * 0.3);
      c.moveTo(CX(ec) + s * 0.36, CY(er) + s * 0.44); c.lineTo(CX(ec) + s * 0.5, CY(er) + s * 0.3); c.lineTo(CX(ec) + s * 0.64, CY(er) + s * 0.44); c.stroke();
    });

    // everything standing, drawn back to front by its foot line
    const items: Array<{ y: number; draw: () => void }> = [];
    const block = (col: number, r: number, top: string, front: string, hh = H) => {
      const x = CX(col), y = CY(r);
      c.fillStyle = front; c.fillRect(x, y + s - hh, s + 0.5, hh);
      c.fillStyle = top; c.fillRect(x, y - hh, s + 0.5, s);
      c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(x, y - hh, s + 0.5, Math.max(1, s * 0.05));
    };
    const doorOpen = E.inOut(seg(t, DOOR[0], DOOR[1]));
    for (let r = -1; r <= L.rows; r++) for (let col = -1; col <= L.cols; col++) {
      const outer = r === -1 || r === L.rows || col === -1 || col === L.cols;
      const inner = (L.wallRow === r && col >= 0 && col < L.cols) || (L.wallCol === col && r >= 0 && r < L.rows);
      if (!outer && !inner) continue;
      if (r === -1 && col >= L.arch[0] && col <= L.arch[1]) continue;   // the arch stands there
      const isDoor = col === L.door[0] && r === L.door[1];
      const near = r === L.rows;
      items.push({
        y: CY(r) + s,
        draw: () => {
          if (isDoor) {
            const hh = H * (1 - doorOpen);
            if (hh > 0.5) block(col, r, '#d9c6ff', '#b99cf0', hh);
            // the door's frame glows while it is open
            c.fillStyle = `rgba(255,241,168,${0.5 * doorOpen})`;
            c.fillRect(CX(col), CY(r) + s * 0.42, s, s * 0.16);
          } else block(col, r, '#e0d8f5', '#b4a6d8', near ? H * 0.5 : H);
        },
      });
    }
    // the arch on the far wall, the next room's light through it
    {
      const ax = CX(L.arch[0]), aw = (L.arch[1] - L.arch[0] + 1) * s, base = CY(0);
      items.push({
        y: base,
        draw: () => {
          const top = base - s * 1.7, inset = s * 0.3;
          c.fillStyle = '#f6f0ff'; rr(c, ax, top, aw, base - top, aw * 0.5); c.fill();
          c.fillRect(ax, top + aw * 0.4, aw, base - top - aw * 0.4);
          c.strokeStyle = INK; c.lineWidth = Math.max(1.5, s * 0.05);
          c.beginPath(); c.moveTo(ax, base); c.lineTo(ax, top + aw / 2); c.arc(ax + aw / 2, top + aw / 2, aw / 2, Math.PI, 0); c.lineTo(ax + aw, base); c.stroke();
          const glow = won ? 0.6 + 0.4 * E.out(seg(t, WIN, WIN + 0.5)) : 0.2;
          const ig = c.createLinearGradient(0, top + inset, 0, base);
          ig.addColorStop(0, `rgba(255,246,214,${0.6 + glow * 0.4})`); ig.addColorStop(1, `rgba(201,182,255,${0.7 + glow * 0.3})`);
          c.fillStyle = ig;
          c.beginPath(); c.moveTo(ax + inset, base); c.lineTo(ax + inset, top + aw / 2);
          c.arc(ax + aw / 2, top + aw / 2, aw / 2 - inset, Math.PI, 0); c.lineTo(ax + aw - inset, base); c.closePath(); c.fill(); c.stroke();
          if (won) {
            const g = c.createRadialGradient(ax + aw / 2, base - s * 0.8, 0, ax + aw / 2, base - s * 0.8, aw);
            g.addColorStop(0, `rgba(255,240,180,${0.55 * glow})`); g.addColorStop(1, 'rgba(255,240,180,0)');
            c.fillStyle = g; c.fillRect(ax - aw / 2, base - s * 0.8 - aw, aw * 2, aw * 2);
          }
        },
      });
    }
    // the crystal on its pedestal between the exit pads
    {
      const [kc, kr] = L.crystal;
      const x = CX(kc) + s / 2, y = CY(kr) + s * 0.75;
      items.push({
        y: y + 0.1,
        draw: () => {
          c.fillStyle = '#e7defa'; rr(c, x - s * 0.22, y - s * 0.3, s * 0.44, s * 0.32, s * 0.08); c.fill();
          c.strokeStyle = INK; c.lineWidth = Math.max(1, s * 0.035); c.stroke();
          const lit = won ? E.out(seg(t, WIN, WIN + 0.35)) : 0;
          const cy = y - s * 0.75 + Math.sin(t * 2.4) * s * 0.06;
          if (lit > 0) {
            const g = c.createRadialGradient(x, cy, 0, x, cy, s * 1.6);
            g.addColorStop(0, `rgba(255,236,170,${0.85 * lit})`); g.addColorStop(1, 'rgba(255,236,170,0)');
            c.fillStyle = g; c.fillRect(x - s * 1.6, cy - s * 1.6, s * 3.2, s * 3.2);
          }
          const k = s * 0.24;
          c.fillStyle = lit > 0 ? '#fff1a8' : '#c7a6ff';
          c.beginPath(); c.moveTo(x, cy - k * 1.5); c.lineTo(x + k, cy - k * 0.3); c.lineTo(x, cy + k * 1.1); c.lineTo(x - k, cy - k * 0.3); c.closePath(); c.fill();
          c.strokeStyle = lit > 0 ? '#b08a2a' : '#7a64b8'; c.lineWidth = Math.max(1, s * 0.035); c.stroke();
          c.fillStyle = 'rgba(255,255,255,0.6)';
          c.beginPath(); c.moveTo(x, cy - k * 1.5); c.lineTo(x - k, cy - k * 0.3); c.lineTo(x - k * 0.2, cy - k * 0.3); c.closePath(); c.fill();
        },
      });
    }
    // the crate
    items.push({
      y: CY(crate.r) + s * 0.9,
      draw: () => {
        const x = CX(crate.c) + s * 0.1, y = CY(crate.r) + s * 0.1, bw = s * 0.8, hh = s * 0.32;
        c.fillStyle = 'rgba(61,53,112,0.2)'; c.fillRect(x + s * 0.04, y + bw - s * 0.02, bw, s * 0.1);
        c.fillStyle = '#b87a40'; c.fillRect(x, y + bw - hh, bw, hh);
        c.fillStyle = '#e0a868'; c.fillRect(x, y - hh, bw, bw);
        c.strokeStyle = '#8a5428'; c.lineWidth = Math.max(1.5, s * 0.05);
        c.strokeRect(x + s * 0.06, y - hh + s * 0.06, bw - s * 0.12, bw - s * 0.12);
        c.beginPath(); c.moveTo(x + s * 0.06, y - hh + s * 0.06); c.lineTo(x + bw - s * 0.06, y - hh + bw - s * 0.06); c.stroke();
        c.strokeStyle = INK; c.lineWidth = Math.max(1, s * 0.03); c.strokeRect(x, y - hh, bw, bw + hh);
      },
    });
    // the twins
    const blinkAt = (k: number) => { const p = (t * 0.7 + k) % 1; return p < 0.06 ? Math.sin((p / 0.06) * Math.PI) : 0; };
    const cheer = (k: number) => (won ? Math.abs(Math.sin((t - WIN) * 9 + k)) * (1 - seg(t, WIN + 0.6, WIN + 0.9)) : 0);
    const pe = walk(L, L.peachPath, t, 0);
    const mPush = pushed(L.mint, t);
    const mi = t < WALK ? mPush : walk(L, L.mintPath, t, L.mintDelay);
    for (const [p, col, hair, k] of [[pe, PEACH, '#c8643c', 0], [mi, MINT, '#2f8f74', 0.5]] as const) {
      items.push({ y: CY(p.r) + s * 0.82, draw: () => twin(c, CX(p.c) + s / 2, CY(p.r) + s * 0.82, s * 1.3, col, hair, Math.max(p.hop, cheer(k)), t, blinkAt(k)) });
    }
    items.sort((a, b) => a.y - b.y).forEach((it) => it.draw());

    // dust puffs as the crate slides, a ring and sparkles on the plate, the wake of the crystal
    PUSH.forEach((at) => {
      const e = t - at - PUSH_D * 0.6;
      if (e < 0 || e > 0.4) return;
      for (let i = 0; i < 4; i++) {
        c.fillStyle = `rgba(216,200,174,${0.7 * (1 - e / 0.4)})`;
        c.beginPath(); c.arc(CX(crate.c) + s * (0.2 + i * 0.2), CY(crate.r) + s * 0.95 - e * s * 0.6, s * 0.08 * (1 + e * 3), 0, TAU); c.fill();
      }
    });
    {
      const e = t - (PUSH[1] + PUSH_D);
      if (e > 0 && e < 0.6) {
        const [pc, pr] = L.plate;
        c.strokeStyle = `rgba(255,230,150,${1 - e / 0.6})`; c.lineWidth = Math.max(2, s * 0.06);
        c.beginPath(); c.ellipse(CX(pc) + s / 2, CY(pr) + s / 2, s * (0.4 + e * 1.4), s * (0.28 + e * 0.9), 0, 0, TAU); c.stroke();
        // a line of light runs from the plate to the door
        const [dc, dr] = L.door;
        const q = E.out(Math.min(1, e / 0.25));
        c.strokeStyle = `rgba(255,214,120,${0.8 * (1 - e / 0.6)})`; c.lineWidth = Math.max(2, s * 0.07); c.lineCap = 'round';
        c.beginPath(); c.moveTo(CX(pc) + s / 2, CY(pr) + s / 2);
        c.lineTo(lerp(CX(pc) + s / 2, CX(dc) + s / 2, q), lerp(CY(pr) + s / 2, CY(dr) + s / 2, q)); c.stroke();
      }
    }
    if (won) {
      const e = t - WIN;
      const [kc, kr] = L.crystal;
      const x = CX(kc) + s / 2, y = CY(kr);
      // a soft beam rising from the crystal
      const bA = Math.min(1, e * 3) * (0.55 + 0.15 * Math.sin(t * 7));
      const bg2 = c.createLinearGradient(0, y - s * 4, 0, y);
      bg2.addColorStop(0, 'rgba(255,241,168,0)'); bg2.addColorStop(1, `rgba(255,241,168,${bA})`);
      c.fillStyle = bg2; c.fillRect(x - s * 0.18, y - s * 4, s * 0.36, s * 4);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU + 0.3, v = s * (2.2 + (i % 3) * 0.9);
        const q = Math.min(1, e / 1.2);
        sparkle(c, x + Math.cos(a) * v * E.out(q), y - s * 0.3 + Math.sin(a) * v * E.out(q) * 0.75, s * 0.16 * (1 - q) + s * 0.05, (1 - q) * 0.95);
      }
      // confetti of soft colours
      for (let i = 0; i < 24; i++) {
        const a = -Math.PI / 2 + ((i / 24) - 0.5) * 2.4, v = s * (4 + (i % 5) * 1.2);
        const q = e / 1.6;
        if (q >= 1) continue;
        c.fillStyle = ['#ffa77a', '#5fd6b0', '#fff1a8', '#c7a6ff', '#f49ab8'][i % 5];
        c.globalAlpha = 1 - q;
        c.save();
        c.translate(x + Math.cos(a) * v * e, y + Math.sin(a) * v * e + s * 3 * e * e);
        c.rotate(e * 6 + i);
        c.fillRect(-s * 0.07, -s * 0.04, s * 0.14, s * 0.08);
        c.restore();
        c.globalAlpha = 1;
      }
    }
  },
});
