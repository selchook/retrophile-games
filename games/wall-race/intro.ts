// Wall Race's boot intro (src/core/intro-kit.ts `sceneIntro`): the 9 × 9 garden board in its honey-
// wood tray on a sunny lawn. The blue pawn hops toward the near edge, then a hedge drops into the
// groove right in front of it in a puff of leaves; it bumps and turns the long way round, while the
// coral pawn hops up the board to the far edge, which lights up gold as it jumps for joy.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const N = 9;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const INK = '#2f2112';
type Hop = [number, number, number];          // when, column, row (the square it lands on)
const CORAL: Hop[] = [[-1, 4, 4], [1.3, 4, 3], [2.0, 4, 2], [2.3, 4, 1], [2.6, 4, 0]];
const BLUE: Hop[] = [[-1, 5, 4], [0.95, 5, 5], [1.85, 4, 5], [3.9, 3, 5], [4.7, 3, 6]];
const HEDGE = { at: 1.6, row: 5, c0: 4, c1: 6 };   // planted under row 5, across columns 4–5
const BUMP = 1.72;                                 // the blue pawn bumps into it
const GOAL = 2.6;
const HOP = 0.26;

interface Geo { top: number; bot: number; cx: number; farHalf: number; nearHalf: number }
function geo(w: number, h: number, u: number): Geo {
  if (w > h) return { top: 135 * u, bot: h - 180 * u, cx: w / 2, farHalf: 300 * u, nearHalf: 420 * u };
  return { top: h * 0.2, bot: h * 0.6, cx: w / 2, farHalf: 240 * u, nearHalf: 300 * u };
}
/** A point on the board: fx, fy in 0..1 across and down (far edge at the top). */
function at(G: Geo, fx: number, fy: number): { x: number; y: number; k: number } {
  const q = fy * (0.85 + 0.15 * fy);                // a touch of perspective
  const y = lerp(G.top, G.bot, q), half = lerp(G.farHalf, G.nearHalf, fy);
  return { x: G.cx + lerp(-half, half, fx), y, k: half / G.nearHalf };
}
const cellAt = (G: Geo, col: number, row: number) => at(G, (col + 0.5) / N, (row + 0.5) / N);

// the lawn and the board, painted once per size
const boards = new Map<string, HTMLCanvasElement>();
function board(w: number, h: number, u: number, k: number, G: Geo): HTMLCanvasElement {
  const key = `${w}x${h}|${k}`;
  const hit = boards.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const c = cv.getContext('2d')!;
  c.scale(k, k);
  const lawn = c.createLinearGradient(0, 0, 0, h);
  lawn.addColorStop(0, '#8ccf5a'); lawn.addColorStop(1, '#4f9e3c');
  c.fillStyle = lawn; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = -h; x < w + h; x += 110 * u) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 55 * u, 0); c.lineTo(x + 55 * u + h * 0.3, h); c.lineTo(x + h * 0.3, h); c.closePath(); c.fill(); }
  const sun = c.createRadialGradient(w * 0.5, -40 * u, 20 * u, w * 0.5, -40 * u, Math.max(w, h) * 0.8);
  sun.addColorStop(0, 'rgba(255,240,170,0.55)'); sun.addColorStop(1, 'rgba(255,240,170,0)');
  c.fillStyle = sun; c.fillRect(0, 0, w, h);
  // flower bushes and grass tufts around the board
  const r = introRng(17);
  const tl = at(G, 0, 0), br = at(G, 1, 1);
  for (let i = 0; i < 60; i++) {
    const x = r() * w, y = r() * h, s = (16 + r() * 26) * u;
    const inside = y > tl.y - 50 * u && y < br.y + 60 * u && Math.abs(x - G.cx) < lerp(G.farHalf, G.nearHalf, Math.max(0, Math.min(1, (y - tl.y) / (br.y - tl.y)))) + 70 * u;
    if (inside) continue;
    if (r() < 0.5) {
      c.fillStyle = 'rgba(30,60,20,0.25)'; c.beginPath(); c.ellipse(x + 4 * u, y + s * 0.5, s, s * 0.4, 0, 0, Math.PI * 2); c.fill();
      const g = c.createRadialGradient(x - s * 0.3, y - s * 0.3, 2, x, y, s);
      g.addColorStop(0, '#9ad866'); g.addColorStop(1, '#3f7f2e');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fill();
      for (let n = 0; n < 5; n++) { c.fillStyle = ['#ff7aa0', '#ffe27a', '#ffffff', '#b58cff'][(i + n) % 4]; c.beginPath(); c.arc(x + (r() - 0.5) * s * 1.3, y + (r() - 0.5) * s * 1.1, 4 * u, 0, Math.PI * 2); c.fill(); }
    } else {
      c.strokeStyle = '#3f7f2e'; c.lineWidth = 3 * u; c.lineCap = 'round';
      for (let n = -2; n <= 2; n++) { c.beginPath(); c.moveTo(x + n * 4 * u, y); c.lineTo(x + n * 7 * u, y - (10 + Math.abs(2 - Math.abs(n)) * 6) * u); c.stroke(); }
    }
  }
  // the tray: honey wood with a dark rim and a front lip
  const rim = 26 * u;
  const tray = (o: number) => {
    const a = at(G, 0, 0), b = at(G, 1, 0), d = at(G, 1, 1), e = at(G, 0, 1);
    c.beginPath(); c.moveTo(a.x - o, a.y - o); c.lineTo(b.x + o, b.y - o); c.lineTo(d.x + o * 1.25, d.y + o); c.lineTo(e.x - o * 1.25, e.y + o); c.closePath();
  };
  c.fillStyle = 'rgba(30,20,10,0.3)'; c.save(); c.translate(8 * u, 22 * u); tray(rim); c.fill(); c.restore();
  c.fillStyle = '#7a4c26'; c.save(); c.translate(0, 14 * u); tray(rim); c.fill(); c.restore();
  const wood = c.createLinearGradient(0, G.top, 0, G.bot);
  wood.addColorStop(0, '#d79b5c'); wood.addColorStop(1, '#a8682f');
  c.fillStyle = wood; tray(rim); c.fill();
  c.strokeStyle = INK; c.lineWidth = 3 * u; c.stroke();
  c.fillStyle = '#4e7f32'; tray(0); c.fill();
  // the tiles, with grooves between them
  const gap = 0.07;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x0 = (i + gap) / N, x1 = (i + 1 - gap) / N, y0 = (j + gap) / N, y1 = (j + 1 - gap) / N;
    const p = [at(G, x0, y0), at(G, x1, y0), at(G, x1, y1), at(G, x0, y1)];
    c.fillStyle = (i + j) % 2 ? '#f3dfb4' : '#fbeccb';
    c.beginPath(); c.moveTo(p[0].x, p[0].y); for (const q of p.slice(1)) c.lineTo(q.x, q.y); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(p[0].x, p[0].y, p[1].x - p[0].x, 2 * u);
  }
  // the goal edges: a coral strip along the far side, a blue one along the near side
  const strip = (fy: number, col: string) => {
    const a = at(G, 0, fy), b = at(G, 1, fy);
    c.strokeStyle = col; c.lineWidth = 7 * u; c.lineCap = 'round';
    c.beginPath(); c.moveTo(a.x + 6 * u, a.y + (fy ? 10 : -10) * u); c.lineTo(b.x - 6 * u, b.y + (fy ? 10 : -10) * u); c.stroke();
  };
  strip(0, '#f2694c'); strip(1, '#4a90e8');
  boards.set(key, cv);
  return cv;
}

function pawn(c: CanvasRenderingContext2D, x: number, y: number, u: number, col: string, squash: number): void {
  c.save();
  c.translate(x, y); c.scale(1 + 0.12 * squash, 1 - 0.16 * squash);
  c.strokeStyle = INK; c.lineWidth = 1.8 * u; c.fillStyle = col;
  c.beginPath(); c.ellipse(0, 0, 8 * u, 3 * u, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.beginPath(); c.roundRect(-5.5 * u, -15 * u, 11 * u, 14 * u, 4.5 * u); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.roundRect(-4 * u, -13.5 * u, 3 * u, 10 * u, 1.5 * u); c.fill();
  c.fillStyle = '#ffe1c2';
  c.beginPath(); c.arc(0, -20 * u, 6 * u, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(-2 * u, -20.5 * u, 0.9 * u, 0, Math.PI * 2); c.arc(2 * u, -20.5 * u, 0.9 * u, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** A pawn's place along its hops: x, y, the hop's lift and the landing squash. */
function pawnAt(G: Geo, hops: Hop[], t: number): { x: number; y: number; k: number; lift: number; squash: number } {
  let i = 0;
  while (i < hops.length - 1 && t >= hops[i + 1][0]) i++;
  const [, c0, r0] = hops[i];
  const next = hops[i + 1];
  const a = cellAt(G, c0, r0);
  if (next && t > next[0] - HOP) {
    const p = seg(t, next[0] - HOP, next[0]);
    const b = cellAt(G, next[1], next[2]);
    return { x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), k: lerp(a.k, b.k, p), lift: Math.sin(p * Math.PI), squash: p < 0.15 ? p / 0.15 * 0.6 : 0 };
  }
  const land = seg(t, hops[i][0], hops[i][0] + 0.18);
  return { ...a, lift: 0, squash: land > 0 && land < 1 ? Math.sin(land * Math.PI) : 0 };
}

export const WALL_RACE_INTRO = sceneIntro({
  background: '#2f5a22',
  dimColor: '18,30,12',
  scene(c, t, w, h, u, kit) {
    const G = geo(w, h, u);
    c.drawImage(board(w, h, u, kit.dpr, G), 0, 0, w, h);
    const cell = (G.nearHalf * 2) / N;
    // the far edge glowing gold once the coral pawn is home
    const win = seg(t, GOAL, GOAL + 0.25);
    if (win > 0) {
      const pulse = 0.6 + 0.4 * Math.sin((t - GOAL) * 6);
      for (let i = 0; i < N; i++) {
        const p = [at(G, (i + 0.07) / N, 0.07 / N), at(G, (i + 0.93) / N, 0.07 / N), at(G, (i + 0.93) / N, 0.93 / N), at(G, (i + 0.07) / N, 0.93 / N)];
        const d = Math.abs(i - 4) * 0.05;
        const a = seg(t, GOAL + d, GOAL + d + 0.2) * pulse * 0.95;
        c.fillStyle = `rgba(255,214,90,${a})`;
        c.beginPath(); c.moveTo(p[0].x, p[0].y); for (const q of p.slice(1)) c.lineTo(q.x, q.y); c.closePath(); c.fill();
      }
    }
    // the cursor's soft ring on the square the coral pawn heads for next
    for (let n = 1; n < CORAL.length; n++) {
      const [tt, col, row] = CORAL[n];
      const q = seg(t, tt - 0.5, tt - HOP) * (t < tt ? 1 : 0);
      if (q <= 0) continue;
      const p = cellAt(G, col, row);
      c.strokeStyle = `rgba(242,105,76,${0.8 * q})`; c.lineWidth = 3 * u;
      c.beginPath(); c.ellipse(p.x, p.y, cell * 0.36 * p.k, cell * 0.16 * p.k, 0, 0, Math.PI * 2); c.stroke();
    }
    // the pieces, back to front: pawns and the hedge sorted by depth
    const blue = pawnAt(G, BLUE, t), coral = pawnAt(G, CORAL, t);
    const bumped = seg(t, BUMP, BUMP + 0.2);
    const nudge = bumped > 0 && bumped < 1 ? Math.sin(bumped * Math.PI) * cell * 0.15 : 0;
    const hedgeY = at(G, 0.5, (HEDGE.row + 1) / N).y;
    const items: [number, () => void][] = [
      [blue.y + nudge, () => drawPawn(blue, '#4a90e8', nudge)],
      [coral.y, () => drawPawn(coral, '#f2694c', 0)],
      [hedgeY, () => drawHedge()],
    ];
    function drawPawn(p: ReturnType<typeof pawnAt>, col: string, dy: number): void {
      const pu = cell * 0.05 * p.k;
      const joy = col === '#f2694c' ? Math.abs(Math.sin(seg(t, GOAL + 0.05, GOAL + 1.2) * Math.PI * 3)) * (1 - seg(t, GOAL + 0.8, GOAL + 1.3)) : 0;
      c.fillStyle = 'rgba(30,20,10,0.25)';
      c.beginPath(); c.ellipse(p.x, p.y + dy + 2 * pu, 9 * pu * (1 - p.lift * 0.3), 3.4 * pu, 0, 0, Math.PI * 2); c.fill();
      pawn(c, p.x, p.y + dy - (p.lift * 0.55 + joy * 0.6) * cell * p.k, pu, col, p.squash);
    }
    function drawHedge(): void {
      const dropP = seg(t, HEDGE.at - 0.3, HEDGE.at);
      if (dropP <= 0) return;
      const a = at(G, HEDGE.c0 / N + 0.01, (HEDGE.row + 1) / N), b = at(G, HEDGE.c1 / N - 0.01, (HEDGE.row + 1) / N);
      const hh = cell * 0.42 * a.k, th = cell * 0.24 * a.k;
      const fall = (1 - dropP * dropP) * cell * 2.2;
      const land = seg(t, HEDGE.at, HEDGE.at + 0.25);
      const sq = land > 0 && land < 1 ? Math.sin(land * Math.PI) * 0.25 : 0;
      c.save();
      c.globalAlpha = Math.min(1, dropP * 3);
      c.translate((a.x + b.x) / 2, a.y - fall);
      c.scale(1 + sq * 0.3, 1 - sq);
      const L = b.x - a.x;
      c.fillStyle = 'rgba(30,20,10,0.3)'; c.beginPath(); c.ellipse(0, fall * 0 + 4 * u, L * 0.52, th * 0.7, 0, 0, Math.PI * 2); c.fill();
      // the front face, then the leafy top
      const front = c.createLinearGradient(0, -hh, 0, 0);
      front.addColorStop(0, '#4f9e3c'); front.addColorStop(1, '#2c5a22');
      c.fillStyle = front; c.beginPath(); c.roundRect(-L / 2, -hh, L, hh, Math.min(hh, th) * 0.5); c.fill();
      c.strokeStyle = '#2c5a22'; c.lineWidth = 2 * u; c.stroke();
      const top = c.createLinearGradient(0, -hh - th, 0, -hh + th * 0.3);
      top.addColorStop(0, '#9ad866'); top.addColorStop(1, '#5fae44');
      c.fillStyle = top; c.beginPath(); c.roundRect(-L / 2, -hh - th * 0.6, L, th * 1.2, th * 0.6); c.fill(); c.stroke();
      const r = introRng(6);
      for (let i = 0; i < 18; i++) {
        c.fillStyle = r() < 0.5 ? 'rgba(44,90,34,0.5)' : 'rgba(200,255,160,0.45)';
        c.beginPath(); c.ellipse(-L / 2 + r() * L, -hh * r() - th * 0.2, 4 * u, 2.6 * u, r() * 3, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }
    items.sort((p, q) => p[0] - q[0]).forEach(([, f]) => f());
    // the leaves the hedge throws up as it lands
    const lv = t - HEDGE.at;
    if (lv > 0 && lv < 1) {
      const a = at(G, (HEDGE.c0 + HEDGE.c1) / 2 / N, (HEDGE.row + 1) / N), r = introRng(33);
      for (let i = 0; i < 16; i++) {
        const ang = -Math.PI / 2 + (r() - 0.5) * 2.8, v = (140 + r() * 220) * u, life = 0.6 + r() * 0.4;
        if (lv > life) continue;
        const x = a.x + Math.cos(ang) * v * lv, y = a.y - cell * 0.3 + Math.sin(ang) * v * lv + 500 * u * lv * lv;
        c.save(); c.translate(x, y); c.rotate(t * 6 + i);
        c.fillStyle = i % 3 ? '#5fae44' : '#9ad866'; c.globalAlpha = 1 - lv / life;
        c.beginPath(); c.ellipse(0, 0, 7 * u, 3.5 * u, 0, 0, Math.PI * 2); c.fill();
        c.restore();
      }
      c.globalAlpha = 1;
    }
    // home: a ring of sparkles round the coral pawn
    const sp = t - GOAL;
    if (sp > 0 && sp < 1.2) {
      const p = cellAt(G, CORAL[CORAL.length - 1][1], 0), r = introRng(44);
      for (let i = 0; i < 18; i++) {
        const a = r() * Math.PI * 2, d = (40 + r() * 170) * u * E.out(Math.min(1, sp / 0.9)), z = (8 + r() * 8) * u * (1 - sp / 1.2);
        const x = p.x + Math.cos(a) * d, y = p.y - cell * 0.5 + Math.sin(a) * d * 0.7;
        c.fillStyle = ['#ffe27a', '#ffffff', '#f2694c'][i % 3];
        c.beginPath(); c.moveTo(x, y - z); c.quadraticCurveTo(x, y, x + z, y); c.quadraticCurveTo(x, y, x, y + z); c.quadraticCurveTo(x, y, x - z, y); c.quadraticCurveTo(x, y, x, y - z); c.fill();
      }
    }
    // butterflies drifting over the lawn
    for (let i = 0; i < 3; i++) {
      const bx = ((t * (40 + i * 15) * u + i * w * 0.37) % (w + 80 * u)) - 40 * u, by = (i === 1 ? 0.12 : 0.08 + i * 0.3) * h + Math.sin(t * 2 + i * 2) * 20 * u;
      const f = Math.abs(Math.sin(t * 14 + i));
      c.fillStyle = ['#ffe27a', '#ff9ac0', '#ffffff'][i];
      c.beginPath(); c.ellipse(bx - 6 * u * f, by, 7 * u * f + 1, 9 * u, 0, 0, Math.PI * 2); c.ellipse(bx + 6 * u * f, by, 7 * u * f + 1, 9 * u, 0, 0, Math.PI * 2); c.fill();
    }
  },
});
