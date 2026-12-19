// Platform Hopper's boot intro (src/core/intro-kit.ts `sceneIntro`): a sunny meadow of the levels'
// grass-topped ground under drifting clouds. The hero runs in, hops onto a slime (it squashes flat
// in a puff of stars), bounces high through an arc of gems that pop one by one, lands on the ledge
// and touches the goal flag, which shoots up its pole in a burst of confetti; then the logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const INK = '#3b2414', GRASS = '#80be1f', DIRT = '#c58f5c', FLAG = '#e86a17';
const GEMS = ['#1ea7e1', '#73cd4b', '#ffcc00'];
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const shade = (hex: string, k: number): string => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

// the beats
const RUN_IN = [0.85, 1.35] as const, HOP = [1.35, 1.65] as const, BOUNCE = [1.65, 2.3] as const, WALK = [2.3, 2.6] as const;
const FLAG_UP = [2.6, 2.95] as const;

// the ground tile (grass cap over zigzag dirt), painted once per size
let tileCv: HTMLCanvasElement | null = null, tileKey = 0;
function groundTile(T: number): HTMLCanvasElement {
  const key = Math.round(T * 10);
  if (tileCv && tileKey === key) return tileCv;
  const cv = tileCv ?? document.createElement('canvas');
  cv.width = cv.height = Math.ceil(T);
  const c = cv.getContext('2d')!;
  c.fillStyle = DIRT; c.fillRect(0, 0, T, T);
  c.strokeStyle = shade(DIRT, -0.12); c.lineWidth = Math.max(2, T * 0.05);
  for (let yy = T * 0.35; yy < T + 10; yy += T * 0.3) {
    c.beginPath();
    for (let i = 0; i <= 8; i++) { const x = (i / 8) * T, y = yy + (i % 2 ? T * 0.08 : 0); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
    c.stroke();
  }
  tileCv = cv; tileKey = key;
  return cv;
}

/** A strip of ground from x0 to x1 with its top at y, down to `bottom`. */
function ground(c: CanvasRenderingContext2D, x0: number, x1: number, y: number, bottom: number, T: number): void {
  const tile = groundTile(T);
  for (let yy = y; yy < bottom; yy += T) for (let x = x0; x < x1; x += T) c.drawImage(tile, x, yy, Math.min(T, x1 - x), T);
  // the grass cap with its scalloped edge and a light lip
  const ch = T * 0.28;
  c.fillStyle = GRASS;
  c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.lineTo(x1, y + ch * 0.7);
  const n = Math.max(2, Math.round((x1 - x0) / (ch * 1.4)));
  for (let i = n; i > 0; i--) { const xa = x0 + (i / n) * (x1 - x0), xb = x0 + ((i - 1) / n) * (x1 - x0); c.quadraticCurveTo((xa + xb) / 2, y + ch * 1.3, xb, y + ch * 0.7); }
  c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x0, y, x1 - x0, Math.max(2, ch * 0.16));
  c.strokeStyle = INK; c.lineWidth = Math.max(2, T * 0.05); c.strokeRect(x0, y, x1 - x0, bottom - y + 10);
}

function gem(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  c.save(); c.translate(x, y);
  const body = new Path2D();
  body.moveTo(-r, -r * 0.2); body.lineTo(-r * 0.55, -r * 0.7); body.lineTo(r * 0.55, -r * 0.7); body.lineTo(r, -r * 0.2); body.lineTo(0, r * 0.85); body.closePath();
  c.fillStyle = col; c.fill(body);
  c.fillStyle = shade(col, 0.45);
  c.beginPath(); c.moveTo(-r * 0.55, -r * 0.7); c.lineTo(r * 0.55, -r * 0.7); c.lineTo(r * 0.3, -r * 0.2); c.lineTo(-r * 0.3, -r * 0.2); c.closePath(); c.fill();
  c.fillStyle = shade(col, -0.25);
  c.beginPath(); c.moveTo(r * 0.3, -r * 0.2); c.lineTo(r, -r * 0.2); c.lineTo(0, r * 0.85); c.closePath(); c.fill();
  c.strokeStyle = shade(col, -0.5); c.lineWidth = Math.max(1.5, r * 0.1); c.lineJoin = 'round'; c.stroke(body);
  c.restore();
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}

/** The hero: a cheerful kid in a cap, `s` px per unit (about 64 units tall), feet at (x, y). */
function hero(c: CanvasRenderingContext2D, x: number, y: number, s: number, pose: 'run' | 'jump' | 'cheer', phase: number): void {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const sw = Math.sin(phase), lw = 7;
  const limb = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, col: string) => {
    c.strokeStyle = INK; c.lineWidth = lw + 4; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  };
  // legs
  if (pose === 'run') {
    limb(-2, -22, -2 + sw * 9, -11, -2 + sw * 14, 0 - Math.max(0, sw) * 5, '#2d5fb4');
    limb(2, -22, 2 - sw * 9, -11, 2 - sw * 14, 0 - Math.max(0, -sw) * 5, '#2d5fb4');
  } else if (pose === 'jump') {
    limb(-3, -22, -10, -14, -6, -5, '#2d5fb4');
    limb(3, -22, 9, -15, 14, -12, '#2d5fb4');
  } else {
    limb(-3, -22, -6, -11, -8, 0, '#2d5fb4'); limb(3, -22, 6, -11, 8, 0, '#2d5fb4');
  }
  // the back arm
  if (pose === 'run') limb(0, -38, -sw * 10, -30, -sw * 14 + 3, -22, '#e2a77c');
  else if (pose === 'jump') limb(0, -38, -10, -46, -14, -54, '#e2a77c');
  else limb(-2, -38, -12, -48, -14, -60, '#e2a77c');
  // the body: a green shirt
  c.fillStyle = '#3fb04a'; c.strokeStyle = INK; c.lineWidth = 3;
  c.beginPath(); c.roundRect(-9, -42, 18, 22, 7); c.fill(); c.stroke();
  // the head, the cap
  c.fillStyle = '#f0c49a'; c.beginPath(); c.arc(1, -52, 11, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#e8352a'; c.beginPath(); c.arc(1, -54, 11, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(8, -56); c.lineTo(19, -55); c.lineTo(18, -52); c.lineTo(8, -53); c.fill(); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(6, -51, 1.8, 0, Math.PI * 2); c.fill();
  c.lineWidth = 2; c.beginPath(); c.arc(5, -47, 3.4, 0.1, Math.PI * 0.8); c.stroke();
  // the front arm
  if (pose === 'run') limb(0, -38, sw * 10, -30, sw * 14 + 3, -24, '#f0c49a');
  else if (pose === 'jump') limb(2, -38, 12, -46, 16, -56, '#f0c49a');
  else limb(2, -38, 12, -48, 14, -60, '#f0c49a');
  c.restore();
}

/** The slime: a green dome with big eyes, `sq` squashes it flat. */
function slime(c: CanvasRenderingContext2D, x: number, y: number, s: number, sq: number, t: number): void {
  const bob = Math.sin(t * 6) * 0.06 * (1 - sq);
  const wd = 24 * s * (1 + sq * 0.7 + bob), ht = 22 * s * (1 - sq * 0.75 - bob);
  c.fillStyle = '#9ad937'; c.strokeStyle = '#3d5a10'; c.lineWidth = 2.5 * s;
  c.beginPath(); c.moveTo(x - wd, y); c.quadraticCurveTo(x - wd, y - ht * 1.2, x, y - ht * 1.2); c.quadraticCurveTo(x + wd, y - ht * 1.2, x + wd, y); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.ellipse(x - wd * 0.4, y - ht * 0.8, wd * 0.18, ht * 0.15, -0.5, 0, Math.PI * 2); c.fill();
  if (sq < 0.5) {
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x - 6 * s, y - ht * 0.55, 4.5 * s, 0, Math.PI * 2); c.arc(x + 6 * s, y - ht * 0.55, 4.5 * s, 0, Math.PI * 2); c.fill();
    c.fillStyle = INK; c.beginPath(); c.arc(x - 7 * s, y - ht * 0.55, 2 * s, 0, Math.PI * 2); c.arc(x + 5 * s, y - ht * 0.55, 2 * s, 0, Math.PI * 2); c.fill();
  } else {
    // squinting, a little dizzy
    c.strokeStyle = INK; c.lineWidth = 2 * s;
    for (const ex of [-6, 6]) { c.beginPath(); c.moveTo(x + (ex - 3.5) * s, y - ht * 0.6); c.lineTo(x + (ex + 3.5) * s, y - ht * 0.6); c.stroke(); }
  }
}

export const HOPPER_INTRO = sceneIntro({
  background: '#3f8fc4',
  dimColor: '18,26,40',
  scene(c, t, w, h, u) {
    const land = w > h, cx = w / 2;
    const k = Math.min(1, w / (1280 * u));          // the course's spread across the screen
    const T = (land ? 56 : 64) * u;
    const gy = land ? h - 200 * u : h * 0.6;       // the meadow's top
    const ledgeY = gy - T * 2;
    // the sky, the sun, the far hills and the clouds drifting by
    const sky = c.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, '#3f8fc4'); sky.addColorStop(0.6, '#86ccef'); sky.addColorStop(1, '#d8f2fb');
    c.fillStyle = sky; c.fillRect(-20, -20, w + 40, h + 40);
    const sunX = land ? cx + 470 * u : cx + 200 * u, sunY = land ? 90 * u : h * 0.12;
    const sun = c.createRadialGradient(sunX, sunY, 0, sunX, sunY, 150 * u);
    sun.addColorStop(0, 'rgba(255,250,210,0.95)'); sun.addColorStop(0.3, 'rgba(255,240,170,0.6)'); sun.addColorStop(1, 'rgba(255,240,170,0)');
    c.fillStyle = sun; c.fillRect(sunX - 150 * u, sunY - 150 * u, 300 * u, 300 * u);
    for (const [col, amp, base, seed] of [['#a9dc8a', 90, 0.0, 1], ['#86c46a', 60, 0.45, 2]] as const) {
      c.fillStyle = col;
      c.beginPath(); c.moveTo(-20, gy);
      for (let x = -20; x <= w + 40; x += 40 * u) c.lineTo(x, gy - (base * 60 + 50) * u - Math.sin(x / (180 * u) + seed * 2) * amp * u * 0.6 - amp * u * 0.4);
      c.lineTo(w + 40, gy); c.closePath(); c.fill();
    }
    const rc = introRng(5);
    for (let i = 0; i < (land ? 5 : 4); i++) {
      const y = (land ? 60 : h * 0.06) + rc() * (land ? 180 : h * 0.3) * (land ? u : 1);
      const span = w + 400 * u;
      const x = ((rc() * span + t * (12 + i * 6) * u) % span) - 200 * u;
      const s = (0.7 + rc() * 0.6) * u;
      c.fillStyle = 'rgba(255,255,255,0.92)';
      c.beginPath(); c.arc(x, y, 34 * s, 0, Math.PI * 2); c.arc(x + 40 * s, y + 6 * s, 28 * s, 0, Math.PI * 2); c.arc(x - 38 * s, y + 8 * s, 24 * s, 0, Math.PI * 2); c.arc(x + 8 * s, y + 14 * s, 30 * s, 0, Math.PI * 2); c.fill();
    }

    // the course: meadow, then a raised ledge with the flag
    const ledgeX0 = cx + 60 * u * k + (land ? 0 : 20 * u), ledgeX1 = w + 20;
    ground(c, -20, w + 20, gy, h + 20, T);
    ground(c, ledgeX0, ledgeX1, ledgeY, gy + T * 0.3, T);
    // a wooden sign and some bushes on the meadow
    const bush = (x: number, y: number, s: number) => {
      c.fillStyle = '#5fa82a'; c.strokeStyle = '#2f5a10'; c.lineWidth = 2 * u;
      c.beginPath(); c.arc(x - 16 * s, y, 16 * s, Math.PI, 0); c.arc(x + 4 * s, y - 6 * s, 20 * s, Math.PI, 0); c.arc(x + 24 * s, y, 14 * s, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
    };
    bush(cx - 470 * u * k - (land ? 0 : 60 * u), gy + 2, u * 1.1);
    bush(cx + 220 * u * k + 60 * u, ledgeY + 2, u);

    const hs = (land ? 1.75 : 2) * u;            // the hero's scale
    const startX = cx - w / 2 - 60 * u, runTo = cx - 330 * u * k - (land ? 0 : 20 * u);
    const slimeX = cx - 170 * u * k - (land ? 0 : 30 * u);
    const landX = ledgeX0 + 70 * u * Math.max(k, 0.8), flagX = Math.min(w - 70 * u, landX + 210 * u * k + (land ? 0 : 20 * u));
    // the gems along the bounce's arc
    const arcPt = (p: number): [number, number] => {
      const x = lerp(slimeX, landX, p);
      const peak = Math.min(ledgeY - 200 * u, gy - 330 * u);
      const y0 = gy - 10 * u, y1 = ledgeY;
      const yb = lerp(y0, y1, p);
      return [x, yb - 4 * p * (1 - p) * (Math.min(y0, y1) - peak)];
    };
    const GEM_AT = [0.28, 0.5, 0.72];
    // where the hero is
    let hx: number, hy: number, pose: 'run' | 'jump' | 'cheer' = 'run';
    if (t < RUN_IN[1]) { hx = lerp(startX, runTo, E.out(seg(t, RUN_IN[0], RUN_IN[1]))); hy = gy; }
    else if (t < HOP[1]) {
      const p = seg(t, HOP[0], HOP[1]);
      hx = lerp(runTo, slimeX, p); hy = lerp(gy, gy - 20 * u, p) - 4 * p * (1 - p) * 130 * u; pose = 'jump';
    } else if (t < BOUNCE[1]) {
      const [x, y] = arcPt(seg(t, BOUNCE[0], BOUNCE[1])); hx = x; hy = y; pose = 'jump';
    } else if (t < WALK[1]) { hx = lerp(landX, flagX - 30 * u, E.inOut(seg(t, WALK[0], WALK[1]))); hy = ledgeY; }
    else { hx = flagX - 30 * u; hy = ledgeY - Math.abs(Math.sin((t - WALK[1]) * 7)) * 18 * u * (1 - seg(t, 3.2, 3.8)); pose = 'cheer'; }

    // the flag: lowered on its pole until the hero touches it, then it shoots up
    const poleH = 150 * u * (land ? 1 : 1.15);
    c.fillStyle = '#acc0c1'; c.strokeStyle = INK; c.lineWidth = 2.5 * u;
    c.fillRect(flagX - 3 * u, ledgeY - poleH, 6 * u, poleH); c.strokeRect(flagX - 3 * u, ledgeY - poleH, 6 * u, poleH);
    c.fillStyle = '#ffd83c'; c.beginPath(); c.arc(flagX, ledgeY - poleH - 4 * u, 7 * u, 0, Math.PI * 2); c.fill(); c.stroke();
    const up = E.outBack(seg(t, FLAG_UP[0], FLAG_UP[1]));
    const fy = lerp(ledgeY - 50 * u, ledgeY - poleH + 4 * u, up);
    const wave = Math.sin(t * 8) * 5 * u * (0.4 + up);
    c.fillStyle = up > 0 ? FLAG : '#b9a99a';
    c.beginPath(); c.moveTo(flagX + 3 * u, fy); c.quadraticCurveTo(flagX + 35 * u, fy - 10 * u + wave, flagX + 66 * u, fy + 4 * u); c.lineTo(flagX + 62 * u, fy + 40 * u); c.quadraticCurveTo(flagX + 34 * u, fy + 30 * u - wave, flagX + 3 * u, fy + 38 * u); c.closePath(); c.fill(); c.stroke();

    // the slime, squashed by the stomp, with a puff of stars
    const sq = E.out(seg(t, HOP[1] - 0.03, HOP[1] + 0.1));
    const pop = E.outBack(seg(t, 2.25, 2.55));
    slime(c, slimeX, gy + 2 * u, (land ? 1.5 : 1.8) * u, sq * (1 - pop), t);
    // dizzy stars circling the slime until it pops back up
    if (sq > 0 && pop < 1) {
      c.fillStyle = '#ffd23f';
      for (let i = 0; i < 3; i++) { const a = t * 7 + i * 2.1; sparkle(c, slimeX + Math.cos(a) * 30 * u, gy - 26 * u + Math.sin(a) * 8 * u, 7 * u); }
    }
    const pf = seg(t, HOP[1], HOP[1] + 0.5);
    if (pf > 0 && pf < 1) {
      c.fillStyle = `rgba(255,255,255,${1 - pf})`;
      for (let i = 0; i < 6; i++) { const a = Math.PI + (i / 5) * Math.PI; c.beginPath(); c.arc(slimeX + Math.cos(a) * 60 * u * pf, gy - 10 * u + Math.sin(a) * 40 * u * pf, 10 * u * (1 - pf), 0, Math.PI * 2); c.fill(); }
      c.fillStyle = `rgba(255,210,63,${1 - pf})`;
      for (let i = 0; i < 4; i++) sparkle(c, slimeX + (i - 1.5) * 28 * u, gy - 50 * u - 50 * u * pf, 9 * u);
    }
    // the gems: they bob until the hero passes, then pop with sparkles
    GEM_AT.forEach((g, i) => {
      const [x, y] = arcPt(g);
      const at = BOUNCE[0] + g * (BOUNCE[1] - BOUNCE[0]);
      const gr = 17 * u * (land ? 1 : 1.2);
      if (t < at) {
        const a = E.out(seg(t, 0.8 + i * 0.1, 1.1 + i * 0.1));
        c.globalAlpha = a;
        gem(c, x, y - 30 * u + Math.sin(t * 4 + i) * 5 * u, gr, GEMS[i]);
        c.globalAlpha = 1;
      } else {
        const p = seg(t, at, at + 0.45);
        if (p < 1) {
          c.fillStyle = '#ffffff';
          for (let q = 0; q < 5; q++) { const a = q * 1.256 + i; sparkle(c, x + Math.cos(a) * 50 * u * p, y - 30 * u + Math.sin(a) * 50 * u * p, 9 * u * (1 - p)); }
          c.strokeStyle = `rgba(255,255,255,${1 - p})`; c.lineWidth = 3 * u;
          c.beginPath(); c.arc(x, y - 30 * u, gr * (1 + p * 1.5), 0, Math.PI * 2); c.stroke();
        }
      }
    });
    // dust when the hero lands on the ledge
    const dl = seg(t, BOUNCE[1], BOUNCE[1] + 0.4);
    if (dl > 0 && dl < 1) {
      c.fillStyle = `rgba(240,225,200,${0.9 * (1 - dl)})`;
      for (const d of [-1, 1]) { c.beginPath(); c.arc(landX + d * (20 + 40 * dl) * u, ledgeY - 6 * u, 12 * u * (1 - dl * 0.5), 0, Math.PI * 2); c.fill(); }
    }
    // the hero (it appears running in from the left)
    if (t > RUN_IN[0]) hero(c, hx, hy, hs, pose, t * 16);
    // confetti from the flag
    const b = t - FLAG_UP[0] - 0.1;
    if (b > 0) {
      const r = introRng(8);
      const cols = ['#ffd23f', '#e8352a', '#1ea7e1', '#73cd4b', '#ff8fc8', '#ffffff'];
      for (let i = 0; i < 44; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.2, v = (260 + r() * 360) * u;
        const x = flagX + 30 * u + Math.cos(a) * v * b + Math.sin(t * 5 + i) * 12 * u * b;
        const y = ledgeY - poleH + Math.sin(a) * v * b + 380 * u * b * b;
        if (y > h + 20) continue;
        c.save(); c.translate(x, y); c.rotate(t * 6 + i);
        c.fillStyle = cols[i % cols.length]; c.fillRect(-6 * u, -3 * u, 12 * u, 6 * u);
        c.restore();
      }
    }
  },
});
