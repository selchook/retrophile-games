// Penalty Kick's boot intro (src/core/intro-kit.ts `sceneIntro`): cup night under the floodlights,
// the game's own stadium painting (view.ts). The keeper bounces on the line; a swipe curls up the
// screen, the ball follows it and bends into the top corner while the keeper dives the other way,
// the net bulges, flash bulbs pop all round the stands and confetti rains; then the logo lands.
// Painted on a 2D canvas, nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { paintStadium, GL, GR, GT, GB, SPOT_X, SPOT_Y, BALL_R } from './view';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const TAU = Math.PI * 2;

const SWIPE = [1.02, 1.42];   // the swipe draws its curl
const KICK = 1.58;            // the ball leaves the spot
const NET = 1.98;             // it hits the net
const DIVE = 1.7;             // the keeper guesses wrong
// the ball's flight (game units): from the spot, curling round to the top right corner
// (in landscape the camera stops short of the spot, so the ball comes up from under the screen)
let P0: readonly [number, number] = [SPOT_X, SPOT_Y];
let P1: readonly [number, number] = [175, 720];
const P2 = [GR - 62, GT + 52] as const;
/** The swipe's curl on the screen (game units): start, end and how far it bows left. */
let SW: readonly [number, number, number, number, number] = [SPOT_X, SPOT_Y + 40, SPOT_X + 60, 760, 120];
const bez = (p: number): [number, number] => {
  const a = (1 - p) * (1 - p), b = 2 * p * (1 - p), d = p * p;
  return [a * P0[0] + b * P1[0] + d * P2[0], a * P0[1] + b * P1[1] + d * P2[1]];
};

const cache = new Map<string, HTMLCanvasElement>();
/** The stadium (the game's painting) seen through the intro's camera: painted once per size. */
function stadium(w: number, h: number, k: number, ox: number, oy: number, dpr: number): HTMLCanvasElement {
  const key = `${Math.round(w)}|${Math.round(h)}|${dpr}`;
  let s = cache.get(key);
  if (!s) {
    s = document.createElement('canvas');
    s.width = Math.ceil(w * dpr); s.height = Math.ceil(h * dpr);
    const c = s.getContext('2d')!;
    c.fillStyle = '#060a16'; c.fillRect(0, 0, s.width, s.height);
    c.scale(dpr, dpr);
    c.translate(ox, oy); c.scale(k, k);
    const x0 = Math.floor(-ox / k) - 20, x1 = Math.ceil((w - ox) / k) + 20;
    paintStadium(c, x0, x1, Math.max(0, Math.ceil(oy / k)) + 20);
    cache.set(key, s);
  }
  return s;
}

/** A football: white with black patches, turned by `rot`. */
function ball(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  c.save();
  c.translate(x, y); c.rotate(rot);
  c.fillStyle = '#f7f7f2'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  c.save();
  c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip();
  const pent = (px: number, py: number, s: number, a0: number) => {
    c.beginPath();
    for (let i = 0; i < 5; i++) { const a = a0 + (i / 5) * TAU; c.lineTo(px + Math.cos(a) * s, py + Math.sin(a) * s); }
    c.closePath(); c.fill();
  };
  c.fillStyle = '#1c1c22';
  pent(0, 0, r * 0.32, -Math.PI / 2);
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i / 5) * TAU + Math.PI / 5; pent(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, r * 0.24, a + Math.PI); }
  c.restore();
  c.restore();
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.arc(x - r * 0.32, y - r * 0.35, r * 0.26, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(20,20,30,0.8)'; c.lineWidth = Math.max(1, r * 0.07);
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
}

/** The keeper, front on, feet at (0, 0) in game units: green kit, big orange gloves, arms out. */
function keeper(c: CanvasRenderingContext2D, crouch: number, reach: number): void {
  c.lineCap = 'round'; c.lineJoin = 'round';
  const hip = -78 + crouch * 14;
  // legs with socks and boots
  c.strokeStyle = '#1b1f2a'; c.lineWidth = 20;
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 12, hip); c.lineTo(s * (22 + crouch * 6), hip * 0.45); c.lineTo(s * 20, -8); c.stroke(); }
  c.strokeStyle = '#1f9d55'; c.lineWidth = 16;
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * (21 + crouch * 5), hip * 0.3); c.lineTo(s * 20, -10); c.stroke(); }
  c.fillStyle = '#111'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 22, -4, 13, 7, 0, 0, TAU); c.fill(); }
  // shorts and shirt
  c.fillStyle = '#1b1f2a'; c.beginPath(); c.roundRect(-26, hip - 14, 52, 28, 8); c.fill();
  c.fillStyle = '#2fd06a'; c.beginPath(); c.roundRect(-30, hip - 74, 60, 66, 16); c.fill();
  c.fillStyle = '#1f9d55'; c.fillRect(-30, hip - 44, 60, 10);
  c.fillStyle = '#ffffff'; c.fillRect(-4, hip - 66, 8, 16);
  // arms out and the gloves, high when it reaches
  c.strokeStyle = '#2fd06a'; c.lineWidth = 15;
  for (const s of [-1, 1]) {
    const hx = s * lerp(62, 70, reach), hy = hip - lerp(52, 110, reach);
    c.beginPath(); c.moveTo(s * 24, hip - 64); c.lineTo(s * lerp(46, 40, reach), hip - lerp(52, 92, reach)); c.lineTo(hx, hy); c.stroke();
    c.fillStyle = '#ff8a1f'; c.beginPath(); c.roundRect(hx - 12, hy - 13, 24, 26, 8); c.fill();
    c.fillStyle = '#ffffff'; c.fillRect(hx - 12, hy + 6, 24, 6);
  }
  // the head
  const hy = hip - 98;
  c.fillStyle = '#e0ac69'; c.beginPath(); c.arc(0, hy, 22, 0, TAU); c.fill();
  c.fillStyle = '#3a2416'; c.beginPath(); c.arc(0, hy - 6, 23, Math.PI * 1.05, Math.PI * 1.95); c.fill();
  c.fillStyle = '#1a1020'; c.beginPath(); c.arc(-8, hy, 3, 0, TAU); c.arc(8, hy, 3, 0, TAU); c.fill();
}

export const PENALTY_INTRO = sceneIntro({
  background: '#060a16',
  dimColor: '6,10,22',
  scene(c, t, w, h, u, kit) {
    const dpr = kit.dpr;
    const portrait = h > w;
    // the camera: in landscape, 1 game unit = u, the goal a little above the middle; on an upright
    // phone the whole pitch picture fills the height (as the game shows it)
    const k = portrait ? h / 1270 : u;
    const ox = w / 2 - 360 * k, oy = portrait ? 0 : -150 * k;
    if (portrait) { P0 = [SPOT_X, SPOT_Y]; P1 = [175, 720]; SW = [SPOT_X, SPOT_Y + 40, SPOT_X + 60, 760, 120]; }
    else { P0 = [SPOT_X + 30, 930]; P1 = [190, 690]; SW = [110, 830, 170, 610, 90]; }
    c.drawImage(stadium(w, h, k, ox, oy, dpr), 0, 0, w, h);
    c.save();
    c.translate(ox, oy); c.scale(k, k);

    // flash bulbs popping in the stands, many after the goal
    const fb = introRng(3);
    const goal = t >= NET;
    for (let i = 0; i < 70; i++) {
      const x = lerp(-ox / k, (w - ox) / k, fb()), y = 120 + fb() * 170, ph = fb();
      const rate = goal ? 5 : 1.2;
      const f = ((t * rate + ph * 7) % 1);
      if (f > (goal ? 0.25 : 0.06) || (!goal && i % 4)) continue;
      const a = 1 - f / (goal ? 0.25 : 0.06);
      c.fillStyle = `rgba(255,255,240,${a})`;
      c.beginPath(); c.arc(x, y, 3 + a * 4, 0, TAU); c.fill();
      c.fillStyle = `rgba(255,255,240,${a * 0.25})`;
      c.beginPath(); c.arc(x, y, 14 * a, 0, TAU); c.fill();
    }

    // the net, bulging round the ball's spot once it hits
    const hitS = goal ? (1 - seg(t, NET, NET + 0.9)) * 1 + 0.25 : 0;
    const bx = P2[0], by = P2[1];
    c.fillStyle = 'rgba(11,19,36,0.45)'; c.fillRect(GL, GT, GR - GL, GB - GT);
    const bulge = (x: number, y: number): [number, number] => {
      if (!hitS) return [x, y];
      const kk = Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / (2 * 60 ** 2)) * hitS;
      const wob = goal ? Math.sin((t - NET) * 30) * 0.15 * (1 - seg(t, NET, NET + 0.6)) : 0;
      return [x + (x - bx) * kk * (0.35 + wob), y + (y - by) * kk * (0.35 + wob)];
    };
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1.6;
    c.beginPath();
    for (let x = GL; x <= GR + 0.1; x += 20) for (let y = GT; y <= GB + 0.1; y += 8) { const [px, py] = bulge(x, y); if (y === GT) c.moveTo(px, py); else c.lineTo(px, py); }
    for (let y = GT; y <= GB + 0.1; y += 20) for (let x = GL; x <= GR + 0.1; x += 8) { const [px, py] = bulge(x, y); if (x === GL) c.moveTo(px, py); else c.lineTo(px, py); }
    c.stroke();

    // the keeper: bounces on the line, then dives the wrong way and lands on the grass
    const dv = seg(t, DIVE, DIVE + 0.45);
    const bounce = dv > 0 ? 0 : Math.abs(Math.sin(t * 5)) * 10;
    const sway = dv > 0 ? 0 : Math.sin(t * 2.2) * 26;
    const kx = 360 + sway - 125 * E.out(dv);
    const ky = GB - bounce - Math.sin(Math.PI * Math.min(1, dv * 1.25)) * 70;
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath(); c.ellipse(kx, GB + 4, 60, 10, 0, 0, TAU); c.fill();
    c.save();
    c.translate(kx, ky);
    c.scale(0.95, 0.95);
    c.rotate(-1.25 * E.out(seg(t, DIVE, DIVE + 0.3)));
    keeper(c, dv > 0 ? 0 : 0.5 + 0.5 * Math.sin(t * 5), dv > 0 ? 1 : 0);
    c.restore();

    // the ball: in the net behind the posts after the goal, in flight in front of them before
    const flight = seg(t, KICK, NET);
    const drawBall = () => {
      if (t < NET) {
        const [x, y] = bez(E.out(flight) * 0.15 + flight * 0.85);
        const r = lerp(portrait ? BALL_R : 40, 15, flight);
        if (flight > 0) {
          // its trail, curling
          for (let i = 1; i <= 6; i++) {
            const q = Math.max(0, flight - i * 0.04);
            const [tx, ty] = bez(E.out(q) * 0.15 + q * 0.85);
            c.fillStyle = `rgba(255,255,255,${0.32 - i * 0.045})`;
            c.beginPath(); c.arc(tx, ty, lerp(BALL_R, 15, q) * (1 - i * 0.08), 0, TAU); c.fill();
          }
        }
        c.fillStyle = 'rgba(0,0,0,0.3)';
        c.beginPath(); c.ellipse(x + 6, lerp(P0[1] + BALL_R, GB, flight), r, r * 0.3, 0, 0, TAU); c.fill();
        ball(c, x, y, r, t * (flight > 0 ? 18 : 0));
      } else {
        const d = seg(t, NET + 0.15, NET + 0.7);
        ball(c, bx + 18 * d, lerp(by + 10, GB - 14, E.out(d) ** 2), 14, (t - NET) * 4);
      }
    };
    if (goal) drawBall();
    // posts and bar
    c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 16;
    c.beginPath(); c.moveTo(GL + 5, GB + 4); c.lineTo(GL + 5, GT + 5); c.lineTo(GR + 5, GT + 5); c.lineTo(GR + 5, GB + 4); c.stroke();
    c.strokeStyle = '#eef1f6'; c.lineWidth = 14; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(GL, GB); c.lineTo(GL, GT); c.lineTo(GR, GT); c.lineTo(GR, GB); c.stroke();
    if (!goal) drawBall();

    // the swipe: a white curl drawn up the screen with a fingertip at its head
    const sw = seg(t, SWIPE[0], SWIPE[1]);
    const swFade = 1 - seg(t, KICK - 0.05, KICK + 0.3);
    if (sw > 0 && swFade > 0) {
      const pt = (p: number): [number, number] => [lerp(SW[0], SW[2], p) - Math.sin(p * Math.PI) * SW[4], lerp(SW[1], SW[3], p)];
      c.lineCap = 'round';
      for (const [lw, a] of [[22, 0.18], [10, 0.6]] as const) {
        c.strokeStyle = `rgba(255,255,255,${a * swFade})`; c.lineWidth = lw;
        c.beginPath();
        for (let i = 0; i <= 24; i++) { const [x, y] = pt((i / 24) * E.out(sw)); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke();
      }
      const [fx, fy] = pt(E.out(sw));
      c.fillStyle = `rgba(255,255,255,${0.85 * swFade})`; c.beginPath(); c.arc(fx, fy, 16, 0, TAU); c.fill();
      c.strokeStyle = `rgba(255,210,63,${swFade})`; c.lineWidth = 4; c.beginPath(); c.arc(fx, fy, 24, 0, TAU); c.stroke();
    }

    // the goal: a white flash and a ring off the net, confetti over everything
    if (goal) {
      const fl = 1 - seg(t, NET, NET + 0.35);
      if (fl > 0) {
        c.strokeStyle = `rgba(255,236,150,${fl})`; c.lineWidth = 8 * fl + 1;
        c.beginPath(); c.arc(bx, by, 30 + 140 * (1 - fl), 0, TAU); c.stroke();
      }
      const cr = introRng(41);
      const s = t - NET;
      const left = -ox / k, right = (w - ox) / k;
      for (let i = 0; i < 70; i++) {
        const x0 = lerp(left, right, cr()), delay = cr() * 0.5, sp = 260 + cr() * 220;
        const a = s - delay;
        if (a < 0) continue;
        const y = -oy / k - 20 + a * sp;
        const x = x0 + Math.sin(a * 4 + i) * 30;
        c.save();
        c.translate(x, y); c.rotate(a * 6 + i);
        c.scale(1, Math.cos(a * 9 + i));
        c.fillStyle = ['#ec3013', '#2d6cdf', '#ffd23f', '#ffffff', '#2fd06a'][i % 5];
        c.fillRect(-7, -4, 14, 8);
        c.restore();
      }
    }
    c.restore();
    if (goal) {
      const fl = 1 - seg(t, NET, NET + 0.2);
      if (fl > 0) { c.fillStyle = `rgba(255,255,255,${0.35 * fl})`; c.fillRect(0, 0, w, h); }
    }
  },
});
