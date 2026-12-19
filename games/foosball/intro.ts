// Foosball's boot intro (src/core/intro-kit.ts `sceneIntro`): the toy table from above in the warm
// games room (sideways in landscape, upright on a phone). The red striker's rod meets a pass, winds
// back and kicks the ball past the blue backs and a keeper diving the wrong way into the net;
// confetti flies and a red bead slides along the score wire; then the Foosball logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { RED, BLUE, toyBall } from './theme';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const INK = '#3a1f0a';

// the table in its own units: the attack runs along +x (red attacks the blue goal at +x)
const FL = 900, FW = 500, RIM = 44, MOUTH = 78;
const BALL_R = 15;
interface Rod { x: number; n: number; gap: number; red: boolean }
const RODS: Rod[] = [
  { x: -400, n: 1, gap: 0, red: true }, { x: -300, n: 2, gap: 190, red: true },
  { x: -175, n: 3, gap: 150, red: false }, { x: -60, n: 5, gap: 96, red: true },
  { x: 60, n: 5, gap: 96, red: false }, { x: 175, n: 3, gap: 150, red: true },
  { x: 300, n: 2, gap: 190, red: false }, { x: 400, n: 1, gap: 0, red: false },
];
const PASS = 1.05, STOP = 1.55, WIND = 1.6, KICK = 1.88, GOAL = 2.12, BEAD = 2.35;
const P0: [number, number] = [-40, 70];          // the ball at the midfield's feet
const P1: [number, number] = [198, 18];          // ... stopped in front of the striker
const P2: [number, number] = [FL / 2 + 26, -22]; // ... in the back of the net

/** Where the ball is (table units) and whether it is still in play. */
function ballAt(t: number): [number, number] {
  if (t < PASS) return P0;
  if (t < KICK) { const p = E.out(seg(t, PASS, STOP)); return [lerp(P0[0], P1[0], p), lerp(P0[1], P1[1], p)]; }
  const p = seg(t, KICK, GOAL);
  return [lerp(P1[0], P2[0], p), lerp(P1[1], P2[1], p)];
}

/** Each rod's slide (table units along y) at time t. */
function slide(i: number, t: number): number {
  const idle = Math.sin(t * 1.7 + i * 1.3) * 10;
  switch (i) {
    case 3: return lerp(-60, -26, E.inOut(seg(t, 0.4, PASS))) + idle * 0.3;   // the midfield lines up the pass
    case 5: return lerp(-40, P1[1], E.inOut(seg(t, PASS + 0.05, STOP))) + (t > STOP ? 0 : idle);  // the striker meets the ball
    case 6: return lerp(10, -45, E.inOut(seg(t, KICK + 0.02, GOAL + 0.1)));          // the blue backs, a beat late
    case 7: return lerp(-30, 85, E.out(seg(t, KICK - 0.02, GOAL + 0.12)));           // the keeper, sold a dummy, dives the wrong way
    default: return idle;
  }
}

/** How far the striker's middle player swings (−1 wound back, +1 through the kick). */
function swing(t: number): number {
  if (t < WIND) return 0;
  if (t < KICK) return -E.out(seg(t, WIND, KICK - 0.04));
  const p = seg(t, KICK - 0.02, KICK + 0.08);
  if (p < 1) return lerp(-1, 1.1, p);
  return lerp(1.1, 0, E.inOut(seg(t, KICK + 0.3, KICK + 0.8)));
}

/** A toy player seen from above at (x, y), its kick swung `s` (feet forward on +x for red). */
function player(c: CanvasRenderingContext2D, x0: number, y0: number, red: boolean, s: number): void {
  c.save();
  c.translate(x0, y0); c.scale(1.3, 1.3);
  const x = 0, y = 0;
  const dir = red ? 1 : -1, shirt = red ? RED : BLUE, dark = red ? '#a82a22' : '#1d5aa0';
  c.lineJoin = 'round'; c.lineWidth = 2.4; c.strokeStyle = INK;
  // legs and boots, swung out along the rod's turn
  const fx = s * 30 * dir;
  if (Math.abs(s) > 0.05) {
    c.fillStyle = dark; c.beginPath(); c.roundRect(x + Math.min(0, fx), y - 8, Math.abs(fx), 16, 5); c.fill(); c.stroke();
    c.fillStyle = '#2b2b30'; c.beginPath(); c.ellipse(x + fx, y, 9, 10, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  }
  // shoulders and shirt
  c.fillStyle = rgba(shirt); c.beginPath(); c.ellipse(x - s * 4 * dir, y, 13, 22, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(x - s * 4 * dir - 2, y - 18, 4, 36);
  // the head and hair
  const hx = x - s * 7 * dir;
  c.fillStyle = '#f2c49b'; c.beginPath(); c.arc(hx, y, 10, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = red ? '#6b3d1f' : '#2a1a10';
  c.beginPath(); c.arc(hx - 2 * dir, y, 8, Math.PI / 2, Math.PI * 1.5, dir > 0); c.closePath(); c.fill();
  c.restore();
}

let tableCache: { key: string; cv: HTMLCanvasElement } | null = null;
/** The table without its rods (wood, felt, lines, goals), drawn once at `px` px per unit. */
function table(px: number): HTMLCanvasElement {
  const key = px.toFixed(3);
  if (tableCache?.key === key) return tableCache.cv;
  const W = FL + RIM * 2 + 60, H = FW + RIM * 2;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W * px); cv.height = Math.ceil(H * px);
  const c = cv.getContext('2d')!;
  c.scale(px, px); c.translate(W / 2, H / 2);
  // the cabinet: varnished wood with grain
  const wg = c.createLinearGradient(0, -H / 2, 0, H / 2);
  wg.addColorStop(0, '#e0a464'); wg.addColorStop(0.5, '#c98b4e'); wg.addColorStop(1, '#8a5428');
  c.fillStyle = 'rgba(40,20,5,0.35)'; c.beginPath(); c.roundRect(-FL / 2 - RIM + 6, -H / 2 + 12, FL + RIM * 2, H, 26); c.fill();
  c.fillStyle = wg; c.beginPath(); c.roundRect(-FL / 2 - RIM, -H / 2, FL + RIM * 2, H, 26); c.fill();
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  const r = introRng(5);
  c.strokeStyle = 'rgba(90,50,15,0.25)'; c.lineWidth = 1.4;
  for (let i = 0; i < 40; i++) {
    const y = -H / 2 + r() * H, x = -FL / 2 - RIM + r() * (FL + RIM * 2);
    c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 40, y + 2, x + 80, y - 2, x + 130, y + 1); c.stroke();
  }
  // the goal mouths cut into the end walls
  for (const s of [-1, 1]) {
    c.fillStyle = '#20140a'; c.fillRect(s > 0 ? FL / 2 : -FL / 2 - 40, -MOUTH, 40, MOUTH * 2);
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1;
    for (let k = -MOUTH + 10; k < MOUTH; k += 12) { c.beginPath(); c.moveTo(s * FL / 2, k); c.lineTo(s * (FL / 2 + 40), k); c.stroke(); }
    for (let k = 8; k < 40; k += 12) { c.beginPath(); c.moveTo(s * (FL / 2 + k), -MOUTH); c.lineTo(s * (FL / 2 + k), MOUTH); c.stroke(); }
  }
  // the felt in mown stripes
  c.save();
  c.beginPath(); c.roundRect(-FL / 2, -FW / 2, FL, FW, 10); c.clip();
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i % 2 ? '#2f9a4c' : '#38a857';
    c.fillRect(-FL / 2 + (i * FL) / 10, -FW / 2, FL / 10 + 1, FW);
  }
  const sh = c.createRadialGradient(0, 0, FW * 0.2, 0, 0, FL * 0.6);
  sh.addColorStop(0, 'rgba(255,255,255,0.08)'); sh.addColorStop(1, 'rgba(0,30,10,0.3)');
  c.fillStyle = sh; c.fillRect(-FL / 2, -FW / 2, FL, FW);
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 4;
  c.strokeRect(-FL / 2 + 8, -FW / 2 + 8, FL - 16, FW - 16);
  c.beginPath(); c.moveTo(0, -FW / 2 + 8); c.lineTo(0, FW / 2 - 8); c.stroke();
  c.beginPath(); c.arc(0, 0, 62, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, 6, 0, Math.PI * 2); c.fill();
  for (const s of [-1, 1]) { c.strokeRect(s > 0 ? FL / 2 - 98 : -FL / 2 + 8, -140, 90, 280); c.strokeRect(s > 0 ? FL / 2 - 48 : -FL / 2 + 8, -84, 40, 168); }
  c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.roundRect(-FL / 2, -FW / 2, FL, FW, 10); c.stroke();
  // the score wires along the far rim, with their beads
  for (const s of [-1, 1]) {
    c.strokeStyle = '#d8dde2'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(s * 90, -FW / 2 - RIM / 2); c.lineTo(s * 330, -FW / 2 - RIM / 2); c.stroke();
  }
  tableCache = { key, cv };
  return cv;
}

let roomCache: { key: string; cv: HTMLCanvasElement } | null = null;
/** The games room: a warm wall over a plank floor and a soft lamp light. */
function roomBack(w: number, h: number): HTMLCanvasElement {
  const key = `${w}x${h}`;
  if (roomCache?.key === key) return roomCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  c.fillStyle = '#d7a874'; c.fillRect(0, 0, w, h);
  const pw = Math.max(36, Math.min(w, h) / 9);
  const r = introRng(12);
  for (let x = -pw / 2; x < w; x += pw) {
    c.fillStyle = `rgba(${r() < 0.5 ? '255,240,210' : '90,50,15'},${0.05 + r() * 0.07})`;
    c.fillRect(x, 0, pw - 2, h);
    c.fillStyle = 'rgba(80,45,15,0.25)'; c.fillRect(x + pw - 2, 0, 2, h);
  }
  const lamp = c.createRadialGradient(w / 2, h * 0.42, Math.min(w, h) * 0.1, w / 2, h * 0.45, Math.max(w, h) * 0.75);
  lamp.addColorStop(0, 'rgba(255,240,200,0.45)'); lamp.addColorStop(0.6, 'rgba(255,220,160,0)'); lamp.addColorStop(1, 'rgba(60,30,8,0.45)');
  c.fillStyle = lamp; c.fillRect(0, 0, w, h);
  roomCache = { key, cv };
  return cv;
}

export const FOOS_INTRO = sceneIntro({
  background: '#a87444',
  dimColor: '40,20,6',
  scene(c, t, w, h, u, kit) {
    const land = w > h;
    c.drawImage(roomBack(w, h), 0, 0, w, h);
    // the table's scale and place: sideways on a wide screen, upright (attacking up) on a phone
    const across = FW + RIM * 2 + 150, along = FL + RIM * 2 + 80;
    const k = land ? Math.min((w * 0.94) / along, (h * 0.9) / across) : Math.min((w * 0.98) / across, (h * 0.66) / along);
    const cx = w / 2, cy = land ? h * 0.48 : h * 0.43;
    // a jolt when the ball hits the net
    const j = 1 - seg(t, GOAL, GOAL + 0.3), shk = j > 0 && j < 1 ? j * 6 * u : 0;
    const toScreen = (x: number, y: number): [number, number] => land ? [cx + x * k, cy + y * k] : [cx + y * k, cy - x * k];

    c.save();
    c.translate(cx + Math.sin(t * 80) * shk, cy + Math.cos(t * 67) * shk);
    if (!land) c.rotate(-Math.PI / 2);
    c.scale(k, k);
    const px = k * kit.dpr;
    const tb = table(px);
    const TW = FL + RIM * 2 + 60, TH = FW + RIM * 2;
    c.drawImage(tb, -TW / 2, -TH / 2, TW, TH);
    // the score beads: four on each wire, a red one slides home after the goal
    const bead = (x: number, col: number) => {
      c.fillStyle = rgba(col); c.strokeStyle = INK; c.lineWidth = 1.6;
      c.beginPath(); c.ellipse(x, -FW / 2 - RIM / 2, 9, 8, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    };
    for (let i = 0; i < 4; i++) { bead(-320 + i * 20, RED); bead(100 + i * 20, BLUE); }
    bead(lerp(-240, -112, E.outBack(seg(t, BEAD, BEAD + 0.4))), RED);

    // the goal's glow
    const gp = seg(t, GOAL, GOAL + 0.9);
    if (gp > 0 && gp < 1) {
      const g = c.createRadialGradient(FL / 2, 0, 0, FL / 2, 0, 220);
      g.addColorStop(0, `rgba(255,230,120,${0.8 * (1 - gp)})`); g.addColorStop(1, 'rgba(255,230,120,0)');
      c.fillStyle = g; c.fillRect(FL / 2 - 220, -220, 440, 440);
    }
    // the ball (under the rods): its shadow, a streak behind a shot, the ball
    const [bx, by] = ballAt(t);
    if (t < GOAL + 0.05) {
      if (t > KICK && t < GOAL) {
        const [sx, sy] = ballAt(Math.max(KICK, t - 0.1));
        const gr = c.createLinearGradient(sx, sy, bx, by);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.85)');
        c.strokeStyle = gr; c.lineWidth = BALL_R * 1.6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(bx, by); c.stroke();
      }
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(bx + 4, by + 5, BALL_R, BALL_R * 0.8, 0, 0, Math.PI * 2); c.fill();
      toyBall(c, bx, by, BALL_R);
    }
    // the kick's burst at the striker's boot
    const kb = seg(t, KICK, KICK + 0.3);
    if (kb > 0 && kb < 1) {
      c.strokeStyle = `rgba(255,255,255,${1 - kb})`; c.lineWidth = 4;
      c.beginPath(); c.arc(P1[0], P1[1], 16 + 50 * kb, 0, Math.PI * 2); c.stroke();
    }
    // the rods, their grips (red near the player's side, blue across) and the toy players
    RODS.forEach((rod, i) => {
      const off = slide(i, t), y0 = -FW / 2 - RIM - 26 + off, y1 = FW / 2 + RIM + 26 + off;
      const g = c.createLinearGradient(rod.x - 6, 0, rod.x + 6, 0);
      g.addColorStop(0, '#5d666e'); g.addColorStop(0.4, '#ffffff'); g.addColorStop(1, '#7a838b');
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(rod.x - 2, y0 + 8, 12, y1 - y0);
      c.fillStyle = g; c.fillRect(rod.x - 6, y0, 12, y1 - y0);
      const gy = rod.red ? y1 - 6 : y0 - 38;
      c.fillStyle = rgba(rod.red ? RED : BLUE); c.strokeStyle = INK; c.lineWidth = 2.5;
      c.beginPath(); c.roundRect(rod.x - 13, gy, 26, 44, 10); c.fill(); c.stroke();
      for (let n = 0; n < rod.n; n++) {
        const py = off + (n - (rod.n - 1) / 2) * rod.gap;
        const s = i === 5 && n === 1 ? swing(t) : 0;
        player(c, rod.x, py, rod.red, s);
      }
    });
    c.restore();

    // confetti from the goal, falling down the screen
    if (t > GOAL) {
      const [gx, gy] = toScreen(FL / 2, 0);
      const r = introRng(31), q = t - GOAL;
      const cols = ['#e8483c', '#ffd23f', '#ffffff', '#ff8a1f', '#2f9a4c'];
      for (let i = 0; i < 70; i++) {
        const a = r() * Math.PI * 2, v = (220 + r() * 520) * u;
        const spin = r() * 10, life = 1.4 + r() * 1.8;
        if (q > life + 1.5) continue;
        // away from the goal: leftward from the right end, downward from the top end
        const dx = (land ? -Math.abs(Math.cos(a)) : Math.cos(a) * 0.6) * v, dy = (land ? Math.sin(a) * 0.6 : Math.abs(Math.sin(a))) * v;
        const drag = 1 - Math.exp(-q * 2.2);
        const x = gx + (dx / 2.2) * drag + Math.sin(q * 3 + i) * 12 * u;
        const y = gy + (dy / 2.2) * drag + 120 * u * q * q * 0.5;
        if (y > h + 20) continue;
        c.save();
        c.translate(x, y); c.rotate(q * spin + i);
        c.scale(1, Math.cos(q * (4 + spin)));
        c.fillStyle = cols[i % cols.length];
        c.fillRect(-5 * u, -3 * u, 10 * u, 6 * u);
        c.restore();
      }
    }
  },
});
