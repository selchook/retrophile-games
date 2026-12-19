// Sky Jumper's boot intro (src/core/intro-kit.ts `sceneIntro`): a breezy morning sky full of
// floating grass platforms. A little jumper bounces up from platform to platform as the view climbs
// with them, lands on a spring, which squashes and fires them spinning skyward through speed lines,
// snatches a golden carrot in a burst of sparkles and lands high above, still bouncing.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { cloud } from './theme';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const G = 2400;                                    // gravity (design units / s²)
// the landings: [time, x, altitude]; the hop after a spring landing is the launch
const LAND: [number, number, number][] = [
  [-0.4, -250, -170], [0.15, -120, 0], [0.7, 90, 170], [1.25, -70, 340], [1.8, 60, 500],
  [2.95, -40, 1300], [3.5, 110, 1470], [4.05, -90, 1640], [4.6, 70, 1810], [5.15, -60, 1980], [5.7, 80, 2150],
];
const SPRING = 4;                                  // the landing on the spring
const SPRING_H = 44;                               // the spring's height over its platform
const LAUNCH = LAND[SPRING][0] + 0.12;             // it fires after a short squash
const CARROT_T = 2.42;                             // when the golden carrot is grabbed

/** The jumper's place: x, altitude, and its pose (0 crouch .. 1 stretched) and spin. */
function hero(t: number): { x: number; a: number; squash: number; spin: number; rising: boolean } {
  let i = 0;
  while (i < LAND.length - 2 && t >= LAND[i + 1][0]) i++;
  const [t0, x0, a0] = LAND[i], [t1, x1, a1] = LAND[i + 1];
  // the spring holds the jumper down a moment before the launch
  const start = i === SPRING ? LAUNCH : t0 + 0.04;
  if (t < start) return { x: x0, a: a0, squash: i === SPRING ? 1 - seg(t, t0, start) * 0.5 : 0.5, spin: 0, rising: false };
  const T = t1 - start, s = t - start;
  const v0 = (a1 - a0) / T + (G * T) / 2;
  const a = a0 + v0 * s - (G / 2) * s * s;
  const p = s / T;
  const land = 1 - seg(t1 - t, 0, 0.06);
  return { x: lerp(x0, x1, E.inOut(p)), a, squash: 1 - 0.5 * land, spin: i === SPRING ? E.inOut(seg(p, 0.05, 0.7)) * Math.PI * 2 : 0, rising: v0 - G * s > 0 };
}
const CARROT = (() => { const h = hero(CARROT_T); return { x: h.x, a: h.a + 20 }; })();

/** The camera's altitude: it follows each landing, and the spring's climb. */
const CAM: [number, number][] = [[0, 0], [0.7, 170], [1.25, 340], [1.8, 500], [2.3, 980], [2.95, 1300], [3.5, 1470], [4.05, 1640], [4.6, 1810], [5.15, 1980], [5.7, 2150]];
function cam(t: number): number {
  if (t <= CAM[0][0]) return CAM[0][1];
  for (let i = 1; i < CAM.length; i++) {
    if (t < CAM[i][0]) return lerp(CAM[i - 1][1], CAM[i][1], E.inOut(seg(t, CAM[i - 1][0], CAM[i][0])));
  }
  return CAM[CAM.length - 1][1];
}

// a few extra platforms beside the path, for a fuller sky
const EXTRA: [number, number][] = (() => {
  const r = introRng(3), out: [number, number][] = [];
  for (let a = -100; a < 2400; a += 150) out.push([(r() < 0.5 ? -1 : 1) * (240 + r() * 300), a + r() * 60]);
  return out;
})();

// sprites painted once per size
const cache = new Map<string, HTMLCanvasElement>();
function once(key: string, w: number, h: number, k: number, draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const id = `${key}|${Math.round(w)}x${Math.round(h)}|${k}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const c = cv.getContext('2d')!;
  c.scale(k, k);
  draw(c);
  cache.set(id, cv);
  return cv;
}

/** A floating platform: a grass cap with a wavy edge over a tapering soil body with strata. */
function platform(c: CanvasRenderingContext2D, w: number, h: number): void {
  const r = h * 0.28, inset = w * 0.08;
  const p = new Path2D();
  p.moveTo(r, 2); p.lineTo(w - r, 2); p.quadraticCurveTo(w, 2, w, r + 2);
  p.lineTo(w - inset, h - r * 0.8); p.quadraticCurveTo(w - inset - 2, h, w - inset - r, h);
  p.lineTo(inset + r, h); p.quadraticCurveTo(inset + 2, h, inset, h - r * 0.8);
  p.lineTo(0, r + 2); p.quadraticCurveTo(0, 2, r, 2); p.closePath();
  c.fillStyle = '#d29353'; c.fill(p);
  c.save(); c.clip(p);
  c.fillStyle = '#ad7741';
  for (const y of [0.62, 0.8]) c.fillRect(0, h * y, w, h * 0.06);
  c.fillStyle = '#2ecc71';
  c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, h * 0.38);
  for (let i = 6; i >= 0; i--) c.quadraticCurveTo((w * i) / 6 + w / 12, h * 0.5, (w * i) / 6, h * (0.36 + 0.06 * Math.sin(i * 1.7)));
  c.closePath(); c.fill();
  c.fillStyle = '#7deaa6'; c.fillRect(0, 2, w, h * 0.1);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = '#5a3a18'; c.stroke(p);
}

function carrot(c: CanvasRenderingContext2D, x: number, y: number, s: number, angle: number): void {
  c.save();
  c.translate(x, y); c.rotate(angle);
  c.fillStyle = '#e5b700';
  for (const a of [-0.5, 0, 0.5]) { c.save(); c.rotate(a); c.beginPath(); c.ellipse(0, -s * 0.62, s * 0.1, s * 0.2, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
  c.fillStyle = '#ffcc00';
  c.beginPath(); c.moveTo(-s * 0.2, -s * 0.42); c.quadraticCurveTo(0, -s * 0.52, s * 0.2, -s * 0.42); c.lineTo(s * 0.03, s * 0.5); c.lineTo(-s * 0.03, s * 0.5); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,240,160,0.8)';
  c.beginPath(); c.moveTo(-s * 0.12, -s * 0.4); c.lineTo(-s * 0.02, -s * 0.4); c.lineTo(-s * 0.01, s * 0.3); c.closePath(); c.fill();
  c.restore();
}

/** The spring: an orange cap over steel coils, squashed by `q` (0..1). */
function spring(c: CanvasRenderingContext2D, x: number, y: number, s: number, q: number): void {
  const coil = s * 0.16 * (1 - 0.55 * q);
  for (let i = 0; i < 3; i++) {
    const ww = s * (0.62 - i * 0.08);
    c.fillStyle = ['#98b6b8', '#82a0a2', '#6c8a8c'][i];
    c.beginPath(); c.roundRect(x - ww / 2, y - coil * (i + 1), ww, coil * 0.9, coil * 0.45); c.fill();
  }
  c.fillStyle = '#f5873f';
  c.beginPath(); c.roundRect(x - s * 0.4, y - coil * 3 - s * 0.14, s * 0.8, s * 0.16, s * 0.08); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(x - s * 0.3, y - coil * 3 - s * 0.12, s * 0.6, s * 0.04);
}

/** The little jumper: round head, shirt, arms up while rising and out while falling. */
function jumper(c: CanvasRenderingContext2D, x: number, y: number, s: number, squash: number, spin: number, rising: boolean): void {
  c.save();
  c.translate(x, y);
  const sy = 0.75 + 0.25 * squash + (rising ? 0.08 : 0), sx = 1 / Math.sqrt(sy);
  c.scale(sx, sy);
  c.translate(0, -s * 0.5);
  c.rotate(spin);
  const ink = '#14305a';
  c.lineCap = 'round'; c.lineJoin = 'round';
  // legs
  c.strokeStyle = ink; c.lineWidth = s * 0.15;
  const legs = rising ? 0.06 : 0.16;
  c.beginPath(); c.moveTo(-s * 0.1, s * 0.2); c.lineTo(-s * legs - s * 0.04, s * 0.5); c.moveTo(s * 0.1, s * 0.2); c.lineTo(s * legs + s * 0.04, s * 0.5); c.stroke();
  c.strokeStyle = '#34495e'; c.lineWidth = s * 0.1;
  c.beginPath(); c.moveTo(-s * 0.1, s * 0.2); c.lineTo(-s * legs - s * 0.04, s * 0.5); c.moveTo(s * 0.1, s * 0.2); c.lineTo(s * legs + s * 0.04, s * 0.5); c.stroke();
  // arms
  const ay = rising ? -0.42 : -0.02, ax = rising ? 0.26 : 0.4;
  c.strokeStyle = ink; c.lineWidth = s * 0.13;
  c.beginPath(); c.moveTo(-s * 0.16, -s * 0.05); c.lineTo(-s * ax, s * ay); c.moveTo(s * 0.16, -s * 0.05); c.lineTo(s * ax, s * ay); c.stroke();
  c.strokeStyle = '#f2c193'; c.lineWidth = s * 0.08;
  c.beginPath(); c.moveTo(-s * 0.16, -s * 0.05); c.lineTo(-s * ax, s * ay); c.moveTo(s * 0.16, -s * 0.05); c.lineTo(s * ax, s * ay); c.stroke();
  // body
  c.fillStyle = '#f5873f'; c.strokeStyle = ink; c.lineWidth = s * 0.05;
  c.beginPath(); c.roundRect(-s * 0.2, -s * 0.14, s * 0.4, s * 0.4, s * 0.12); c.fill(); c.stroke();
  // head with hair
  c.fillStyle = '#f2c193';
  c.beginPath(); c.arc(0, -s * 0.34, s * 0.22, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#5a3a22';
  c.beginPath(); c.arc(0, -s * 0.38, s * 0.21, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fill();
  c.fillStyle = ink;
  c.beginPath(); c.arc(-s * 0.07, -s * 0.32, s * 0.03, 0, Math.PI * 2); c.arc(s * 0.07, -s * 0.32, s * 0.03, 0, Math.PI * 2); c.fill();
  c.restore();
}

export const SKY_JUMPER_INTRO = sceneIntro({
  background: '#2f5aa8',
  dimColor: '16,32,70',
  scene(c, t, w, h, u, kit) {
    const land = w > h, k = u * (land ? 1 : 1.3);
    const camA = cam(t);
    const baseY = land ? h * 0.66 : h * 0.62;
    const sy = (a: number) => baseY - (a - camA) * k;
    const cx = w / 2;
    // the sky deepens as the view climbs; clouds drift past in two layers
    const hgt = Math.min(1, camA / 2200);
    const top = `rgb(${Math.round(lerp(90, 52, hgt))},${Math.round(lerp(165, 98, hgt))},${Math.round(lerp(224, 184, hgt))})`;
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, top); sky.addColorStop(1, '#a9defa');
    c.fillStyle = sky; c.fillRect(-20, -20, w + 40, h + 40);
    const sun = c.createRadialGradient(w * 0.82, h * 0.12, 10 * u, w * 0.82, h * 0.12, 260 * u);
    sun.addColorStop(0, 'rgba(255,250,210,0.75)'); sun.addColorStop(1, 'rgba(255,250,210,0)');
    c.fillStyle = sun; c.fillRect(0, 0, w, h);
    for (const [layer, speed, alpha, size] of [[0, 0.25, 0.55, 150], [1, 0.6, 0.85, 230]] as const) {
      const r = introRng(11 + layer * 7);
      const span = h + 400 * u;
      for (let i = 0; i < 9; i++) {
        const x = r() * (w + 200 * u) - 100 * u, y0 = r() * span;
        const y = ((y0 + camA * speed * k + t * 6 * u) % span) - 200 * u;
        c.drawImage(once('cl' + layer, size * u, size * 0.45 * u, kit.dpr, (g) => cloud(g, 0, size * 0.42 * u, size * u, `rgba(255,255,255,${alpha})`)), x, y, size * u, size * 0.45 * u);
      }
    }
    // the platforms: the path's, the extras, and the spring on its platform
    const pw = 150 * k, ph = 44 * k;
    const plat = once('pl', pw, ph, kit.dpr, (g) => platform(g, pw, ph));
    const drawPlat = (x: number, a: number, bounce: number) => {
      const y = sy(a) + bounce;
      if (y < -ph * 2 || y > h + ph) return;
      c.drawImage(plat, cx + x * k - pw / 2, y - 4 * k, pw, ph);
    };
    EXTRA.forEach(([x0, a], i) => {
      const x = x0 * (land ? 1.2 : 0.62);
      if (!land && i % 2) return;
      if (LAND.some(([, lx, la]) => Math.abs(lx - x) < 190 && Math.abs(la - a) < 90)) return;
      drawPlat(x, a, 0);
    });
    LAND.forEach(([lt, x, a0], i) => {
      const b = seg(t, lt, lt + 0.25);
      const a = i === SPRING ? a0 - SPRING_H : a0;
      drawPlat(x, a, b > 0 && b < 1 ? Math.sin(b * Math.PI) * 8 * k : 0);
      if (i === SPRING) {
        const q = t < lt ? 0 : t < LAUNCH ? seg(t, lt, LAUNCH) : Math.max(0, 1 - seg(t, LAUNCH, LAUNCH + 0.08)) - 0.25 * Math.sin(seg(t, LAUNCH, LAUNCH + 0.4) * Math.PI * 3) * (1 - seg(t, LAUNCH, LAUNCH + 0.4));
        spring(c, cx + x * k, sy(a), 76 * k, Math.max(-0.4, q));
      }
    });
    // the golden carrot, bobbing until it is snatched
    if (t < CARROT_T) {
      const bob = Math.sin(t * 4) * 6 * k;
      const gl = c.createRadialGradient(cx + CARROT.x * k, sy(CARROT.a) + bob, 4, cx + CARROT.x * k, sy(CARROT.a) + bob, 50 * k);
      gl.addColorStop(0, 'rgba(255,236,120,0.7)'); gl.addColorStop(1, 'rgba(255,236,120,0)');
      c.fillStyle = gl; c.fillRect(cx + CARROT.x * k - 50 * k, sy(CARROT.a) + bob - 50 * k, 100 * k, 100 * k);
      carrot(c, cx + CARROT.x * k, sy(CARROT.a) + bob, 46 * k, 0.5 + Math.sin(t * 3) * 0.2);
    }
    // the jumper, with speed lines on the spring's climb
    const p = hero(t);
    const hx = cx + p.x * k;
    const hy = sy(p.a) + (t >= LAND[SPRING][0] && t < LAUNCH ? seg(t, LAND[SPRING][0], LAUNCH) * 20 * k : 0);
    if (t > LAUNCH && t < LAND[SPRING + 1][0] && p.rising) {
      c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineCap = 'round'; c.lineWidth = 5 * k;
      for (const [dx, l] of [[-34, 70], [34, 70], [-18, 110], [18, 110]]) {
        c.beginPath(); c.moveTo(hx + dx * k, hy + 20 * k); c.lineTo(hx + dx * k, hy + (20 + l) * k); c.stroke();
      }
    }
    jumper(c, hx, hy, 74 * k, p.squash, p.spin, p.rising);
    // the spring's puff and the carrot's sparkle burst
    const puff = seg(t, LAUNCH, LAUNCH + 0.4);
    if (puff > 0 && puff < 1) {
      const sx = cx + LAND[SPRING][1] * k, syy = sy(LAND[SPRING][2]) - 10 * k;
      c.strokeStyle = `rgba(255,255,255,${1 - puff})`; c.lineWidth = 6 * k * (1 - puff) + 1;
      c.beginPath(); c.ellipse(sx, syy, 30 * k + 60 * k * puff, 10 * k + 20 * k * puff, 0, 0, Math.PI * 2); c.stroke();
    }
    const sp = t - CARROT_T;
    if (sp > 0 && sp < 0.9) {
      const x0 = cx + CARROT.x * k, y0 = sy(CARROT.a);
      const fl = 1 - seg(sp, 0, 0.2);
      if (fl > 0) { c.fillStyle = `rgba(255,250,210,${0.9 * fl})`; c.beginPath(); c.arc(x0, y0, 40 * k * (1.6 - fl), 0, Math.PI * 2); c.fill(); }
      const r = introRng(21);
      for (let i = 0; i < 14; i++) {
        const a = r() * Math.PI * 2, d = (60 + r() * 140) * k * E.out(sp / 0.9), s = (10 + r() * 10) * k * (1 - sp / 0.9);
        const x = x0 + Math.cos(a) * d, y = y0 + Math.sin(a) * d;
        c.fillStyle = i % 2 ? '#ffcc00' : '#ffffff';
        c.beginPath(); c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s); c.fill();
      }
    }
  },
});
