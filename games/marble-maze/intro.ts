// Marble Maze's boot intro (src/core/intro-kit.ts `sceneIntro`): the polished wooden labyrinth
// on a warm workshop table, seen a little from above. The board tips, the glass marble rolls out
// of its corner and along the maze's channels, round each bend as the board leans after it, and
// spirals into the brass cup in a burst of confetti.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { marble } from './theme';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const N = 6;                                   // the maze's cells a side
// the marble's road (cell coordinates) from its corner to the cup
const ROAD: [number, number][] = [[0.5, 0.5], [4.5, 0.5], [4.5, 2.5], [1.5, 2.5], [1.5, 4.5], [4.5, 4.5]];
const GOAL = ROAD[ROAD.length - 1];
// the walls, on grid lines (the outer frame is the board's rim)
const WALLS: [number, number, number, number][] = [
  [0, 1, 4, 1], [5, 1, 5, 3], [1, 2, 4, 2], [2, 3, 5, 3], [1, 2, 1, 5], [2, 3, 2, 4], [2, 4, 5, 4], [1, 5, 5, 5],
  [3, 1, 3, 2], [5, 4, 5, 6], [0, 3, 1, 3], [3, 5, 3, 6], [5, 0, 5, 0.6],
];
const HOLES: [number, number][] = [[2.5, 1.5], [0.5, 4.5], [5.5, 2.5]];
const ROLL = [1.0, 2.6];                     // the marble rolls the road
const SINK = [2.6, 2.88];                     // it spirals into the cup

const lengths = ROAD.slice(1).map((p, i) => Math.hypot(p[0] - ROAD[i][0], p[1] - ROAD[i][1]));
const TOTAL = lengths.reduce((a, b) => a + b, 0);
/** The point `d` cells along the road, and the direction it is going. */
function along(d: number): { x: number; y: number; dx: number; dy: number } {
  let rest = Math.max(0, Math.min(TOTAL, d));
  for (let i = 0; i < lengths.length; i++) {
    const [x0, y0] = ROAD[i], [x1, y1] = ROAD[i + 1];
    if (rest <= lengths[i] || i === lengths.length - 1) {
      const k = Math.min(1, rest / lengths[i]);
      return { x: lerp(x0, x1, k), y: lerp(y0, y1, k), dx: (x1 - x0) / lengths[i], dy: (y1 - y0) / lengths[i] };
    }
    rest -= lengths[i];
  }
  return { x: GOAL[0], y: GOAL[1], dx: 0, dy: 0 };
}

// the board's top (maple field, walls, holes, cup), painted once per size
const boards = new Map<number, HTMLCanvasElement>();
function boardTop(S: number): HTMLCanvasElement {
  const key = Math.round(S);
  const hit = boards.get(key);
  if (hit) return hit;
  const pad = S * 0.06, cell = S / N;
  const cv = document.createElement('canvas');
  cv.width = cv.height = Math.ceil(S + pad * 2);
  const c = cv.getContext('2d')!;
  c.translate(pad, pad);
  // the rim: lacquered walnut round the field
  const rim = new Path2D(); rim.roundRect(-pad, -pad, S + pad * 2, S + pad * 2, pad * 0.9);
  const rg = c.createLinearGradient(0, -pad, 0, S + pad);
  rg.addColorStop(0, '#8a5a32'); rg.addColorStop(1, '#4a2d18');
  c.fillStyle = rg; c.fill(rim);
  c.lineWidth = Math.max(1, S * 0.004); c.strokeStyle = '#2a160a'; c.stroke(rim);
  // the field: honey maple with grain
  const fg = c.createLinearGradient(0, 0, S, S);
  fg.addColorStop(0, '#f3dcae'); fg.addColorStop(1, '#d6b37a');
  c.fillStyle = fg; c.fillRect(0, 0, S, S);
  const r = introRng(5);
  for (let i = 0; i < 40; i++) {
    const y0 = r() * S, amp = 2 + r() * 4, f = 0.01 + r() * 0.02, ph = r() * 6;
    c.strokeStyle = `rgba(150,100,50,${0.08 + r() * 0.1})`; c.lineWidth = 1 + r() * 1.5;
    c.beginPath();
    for (let x = 0; x <= S; x += 8) { const y = y0 + Math.sin(x * f + ph) * amp; x ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
  }
  // the holes (traps) and the brass cup
  for (const [hx, hy] of HOLES) {
    c.fillStyle = '#c9a227'; c.beginPath(); c.arc(hx * cell, hy * cell, cell * 0.34, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#140904'; c.beginPath(); c.arc(hx * cell, hy * cell + cell * 0.02, cell * 0.28, 0, Math.PI * 2); c.fill();
  }
  const gx = GOAL[0] * cell, gy = GOAL[1] * cell;
  const cg = c.createRadialGradient(gx - cell * 0.1, gy - cell * 0.1, 2, gx, gy, cell * 0.42);
  cg.addColorStop(0, '#fff3b0'); cg.addColorStop(0.6, '#ffd36b'); cg.addColorStop(1, '#a87a1a');
  c.fillStyle = cg; c.beginPath(); c.arc(gx, gy, cell * 0.42, 0, Math.PI * 2); c.fill();
  const hg = c.createRadialGradient(gx, gy + cell * 0.05, 1, gx, gy, cell * 0.3);
  hg.addColorStop(0, '#000000'); hg.addColorStop(1, '#3a2408');
  c.fillStyle = hg; c.beginPath(); c.arc(gx, gy, cell * 0.3, 0, Math.PI * 2); c.fill();
  // the walls: a shadow, a dark side, a maple top
  c.lineCap = 'round';
  const wall = (x0: number, y0: number, x1: number, y1: number, col: string, width: number, dy: number) => {
    c.strokeStyle = col; c.lineWidth = width;
    c.beginPath(); c.moveTo(x0 * cell, y0 * cell + dy); c.lineTo(x1 * cell, y1 * cell + dy); c.stroke();
  };
  const ww = cell * 0.16;
  for (const [x0, y0, x1, y1] of WALLS) wall(x0, y0, x1, y1, 'rgba(60,30,10,0.35)', ww * 1.5, ww * 0.9);
  for (const [x0, y0, x1, y1] of WALLS) wall(x0, y0, x1, y1, '#4a2d18', ww, ww * 0.45);
  for (const [x0, y0, x1, y1] of WALLS) wall(x0, y0, x1, y1, '#c48a4a', ww * 0.8, 0);
  c.strokeStyle = 'rgba(255,240,210,0.5)'; c.lineWidth = ww * 0.18;
  for (const [x0, y0, x1, y1] of WALLS) { c.beginPath(); c.moveTo(x0 * cell, y0 * cell - ww * 0.2); c.lineTo(x1 * cell, y1 * cell - ww * 0.2); c.stroke(); }
  boards.set(key, cv);
  return cv;
}

export const MAZE_INTRO = sceneIntro({
  background: '#2b1d14',
  dimColor: '20,12,6',
  scene(c, t, w, h, u) {
    const tall = h > w * 1.4;
    // the workshop table: warm wood under a lamp's pool of light
    const tg = c.createLinearGradient(0, 0, 0, h);
    tg.addColorStop(0, '#3a2618'); tg.addColorStop(1, '#1e130b');
    c.fillStyle = tg; c.fillRect(-20, -20, w + 40, h + 40);
    const r0 = introRng(9);
    for (let i = 0; i < 22; i++) {
      const y0 = r0() * h, amp = 6 + r0() * 10, ph = r0() * 6;
      c.strokeStyle = `rgba(0,0,0,${0.08 + r0() * 0.1})`; c.lineWidth = (2 + r0() * 3) * u;
      c.beginPath();
      for (let x = -10; x <= w + 10; x += 30 * u) { const y = y0 + Math.sin(x * 0.004 / u + ph) * amp * u; x < 0 ? c.moveTo(x, y) : c.lineTo(x, y); }
      c.stroke();
    }
    const cx = w / 2, cy = tall ? h * 0.42 : h * 0.4;
    const lamp = c.createRadialGradient(cx, cy, 20 * u, cx, cy, Math.max(w, h) * 0.6);
    lamp.addColorStop(0, 'rgba(255,214,140,0.28)'); lamp.addColorStop(1, 'rgba(255,214,140,0)');
    c.fillStyle = lamp; c.fillRect(0, 0, w, h);

    // the board's size and its lean toward where the marble goes
    const S = tall ? Math.min(w * 0.78, 600 * u) : Math.min(500 * u, h * 0.66);
    const squash = 0.8;
    const rollP = seg(t, ROLL[0], ROLL[1]);
    const d = TOTAL * (rollP < 1 ? E.inOut(rollP) : 1);
    const pos = along(d);
    // the lean eases toward the road's direction (looking a little ahead), and settles at the cup
    const ahead = along(d + 0.6);
    const live = seg(t, 0.75, 1.05) * (1 - seg(t, 2.9, 3.4));
    const lx = (ahead.dx * 0.6 + pos.dx * 0.4) * live, ly = (ahead.dy * 0.6 + pos.dy * 0.4) * live;
    const lean = 0.05;
    const bob = Math.sin(t * 1.3) * 0.006;
    // the board's side: a walnut edge under the top, deeper on the side it leans down to
    const top = boardTop(S);
    const T = top.width;
    const thick = 26 * u * (tall ? 1.1 : 1);
    const ma = 1 + bob, mb = ly * lean * 0.6, mc = lx * lean, md = squash;
    /** A point on the board's top (its own px, centred) on the screen. */
    const onScreen = (x: number, y: number) => ({ x: cx + ma * x + mc * y, y: cy + mb * x + md * y });
    c.save();
    c.translate(cx, cy);
    c.transform(ma, mb, mc, md, 0, 0);
    c.fillStyle = 'rgba(0,0,0,0.4)';
    c.beginPath(); c.roundRect(-T / 2 + 14 * u + lx * 10 * u, -T / 2 + thick + 24 * u + ly * 10 * u, T, T, 26 * u); c.fill();
    const side = c.createLinearGradient(0, T / 2, 0, T / 2 + thick);
    side.addColorStop(0, '#5a3820'); side.addColorStop(1, '#2a160a');
    c.fillStyle = side;
    c.beginPath(); c.roundRect(-T / 2, -T / 2 + thick * (1 + ly * 0.3), T, T, 22 * u); c.fill();
    c.drawImage(top, -T / 2, -T / 2, T, T);
    // the marble's trail of glints along the channels
    const pad = (T - S) / 2, cell = S / N;
    const toLocal = (x: number, y: number) => ({ x: -T / 2 + pad + x * cell, y: -T / 2 + pad + y * cell });
    for (let k = 1; k <= 6; k++) {
      const p = along(d - k * 0.28);
      if (d - k * 0.28 < 0 || rollP <= 0) break;
      const q = toLocal(p.x, p.y);
      c.fillStyle = `rgba(255,255,255,${0.22 * (1 - k / 7) * (1 - seg(t, SINK[0], SINK[1]))})`;
      c.beginPath(); c.arc(q.x, q.y, cell * 0.12 * (1 - k / 9), 0, Math.PI * 2); c.fill();
    }
    c.restore();
    // the marble, drawn round over the squashed board; rolling, then spiralling down into the cup
    const sink = seg(t, SINK[0], SINK[1]);
    const goal = toLocal(GOAL[0], GOAL[1]);
    if (sink < 1) {
      let local = toLocal(pos.x, pos.y);
      if (sink > 0) {
        const ang = sink * Math.PI * 3, rad = cell * 0.25 * (1 - sink);
        local = { x: goal.x + Math.cos(ang) * rad, y: goal.y + Math.sin(ang) * rad * squash };
      }
      const p = onScreen(local.x, local.y);
      const mr = cell * 0.3 * (1 - 0.6 * E.inOut(sink));
      c.save();
      c.translate(p.x, p.y - mr * 0.35);
      c.rotate(d * 2.2);
      c.globalAlpha = 1 - sink * 0.4;
      marble(c, 0, 0, mr, '#e8402f');
      c.restore();
    }

    // the goal: a flash from the cup and a burst of confetti
    const gp = onScreen(goal.x, goal.y), gx = gp.x, gy = gp.y;
    const fl = seg(t, SINK[1], SINK[1] + 0.35);
    if (fl > 0 && fl < 1) {
      const g = c.createRadialGradient(gx, gy, 2, gx, gy, 140 * u * E.out(fl) + 4);
      g.addColorStop(0, `rgba(255,236,160,${0.85 * (1 - fl)})`); g.addColorStop(1, 'rgba(255,236,160,0)');
      c.fillStyle = g; c.fillRect(gx - 160 * u, gy - 160 * u, 320 * u, 320 * u);
    }
    const cf = t - SINK[1];
    if (cf > 0) {
      const r = introRng(21);
      const cols = ['#e8402f', '#ffd36b', '#3c9a4a', '#2f8de0', '#7a4fb0', '#ffffff', '#ff8a3a'];
      for (let i = 0; i < 64; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.6, v = (260 + r() * 420) * u;
        const x = gx + Math.cos(a) * v * cf * 0.9 + Math.sin(cf * 4 + i) * 14 * u;
        const y = gy + Math.sin(a) * v * cf + 260 * u * cf * cf;
        if (y > h + 20) continue;
        c.save();
        c.translate(x, y); c.rotate(cf * (3 + r() * 6) + i);
        c.fillStyle = cols[i % cols.length];
        const fw = (10 + r() * 8) * u;
        c.fillRect(-fw / 2, -fw * 0.3 * Math.abs(Math.cos(cf * 8 + i)), fw, fw * 0.6 * Math.abs(Math.cos(cf * 8 + i)) + 1);
        c.restore();
      }
    }
  },
});
