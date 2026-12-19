// Color Wheel's boot intro (src/core/intro-kit.ts `sceneIntro`): the wheel in its storm of dots.
// Rays in the ring's colours turn behind it; coloured dots fly in on their faint guide lines from
// every side and the ring snaps round a segment at a time to meet each one with its own colour:
// a white flash, a burst, a kick of the ring, and on the fourth hit in a row a rainbow halo; then
// the Color Wheel logo lands while the dots keep coming.
import { sceneIntro, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const PALETTE = ['#e8433a', '#3b6fe0', '#ffd83a', '#35b85a', '#9b4fd8'];
const N = 5, A = TAU / N;
const R0 = -Math.PI / 2 - A / 2;      // segment 0 (red) faces up at the start
const FLY = 0.9;                      // s a dot is in flight
const STREAK = 2.8;                   // the fourth hit in a row

// the dots: when they reach the ring, the direction they come from (in segment steps from the top)
// and their colour
const DOTS: Array<{ at: number; m: number; k: number }> = [
  { at: 1.45, m: 4, k: 1 },
  { at: 1.9, m: 1, k: 3 },
  { at: 2.35, m: 0, k: 0 },
  { at: STREAK, m: 1, k: 2 },
  { at: 3.55, m: 3, k: 4 },
  { at: 4.15, m: 2, k: 1 },
  { at: 4.75, m: 4, k: 3 },
];
// the ring's turn (in segment steps, the shortest way) before each arrival
const TURNS: number[] = (() => {
  let cur = 0;
  return DOTS.map((d) => {
    let s = (((d.m - d.k - cur) % N) + N) % N;
    if (s > N / 2) s -= N;
    cur += s;
    return s;
  });
})();

function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** One of the game's symbols, white with a dark rim. */
function symbol(c: CanvasRenderingContext2D, id: number, x: number, y: number, r: number, a = 1): void {
  c.beginPath();
  switch (id) {
    case 0: c.arc(x, y, r, 0, TAU); break;
    case 1: c.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7); break;
    case 2: c.moveTo(x, y - r * 1.05); c.lineTo(x + r * 1.05, y + r * 0.8); c.lineTo(x - r * 1.05, y + r * 0.8); c.closePath(); break;
    case 3: c.moveTo(x, y - r * 1.15); c.lineTo(x + r * 0.9, y); c.lineTo(x, y + r * 1.15); c.lineTo(x - r * 0.9, y); c.closePath(); break;
    default: {
      const w = r * 0.4;
      const pts = [[-w, -r], [w, -r], [w, -w], [r, -w], [r, w], [w, w], [w, r], [-w, r], [-w, w], [-r, w], [-r, -w], [-w, -w]];
      pts.forEach(([px, py], i) => (i ? c.lineTo(x + px, y + py) : c.moveTo(x + px, y + py)));
      c.closePath();
    }
  }
  c.save();
  c.globalAlpha = a; c.lineJoin = 'round';
  c.lineWidth = Math.max(1.5, r * 0.3); c.strokeStyle = 'rgba(0,0,0,0.7)'; c.stroke();
  c.fillStyle = '#ffffff'; c.fill();
  c.restore();
}

/** A dot as it flies in: its colour, a white rim, a highlight and its symbol. */
function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, k: number): void {
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(x, y + r * 0.15, r * 1.12, 0, TAU); c.fill();
  c.fillStyle = PALETTE[k]; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.lineWidth = Math.max(1.5, r * 0.16); c.strokeStyle = 'rgba(255,255,255,0.92)'; c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.35, r * 0.27, 0, TAU); c.fill();
  symbol(c, k, x, y, r * 0.42);
}

/** The ring's rotation at t: the idle drift, then a snappy segment turn before each arrival. */
function ringRot(t: number): number {
  let r = R0 + 0.12 * Math.sin(t * 1.3) * (1 - seg(t, 0.8, 1.0));
  DOTS.forEach((d, i) => { r += TURNS[i] * A * E.outBack(seg(t, d.at - FLY * 0.42, d.at - FLY * 0.42 + 0.2)); });
  return r;
}

export const WHEEL_INTRO = sceneIntro({
  background: '#0d0a1c',
  dimColor: '8,6,20',
  scene(c, t, w, h, u) {
    const land = w > h;
    const cx = w / 2, cy = h * (land ? 0.44 : 0.41);
    const R = (land ? 158 : 205) * u;            // the ring's outer edge
    const band = R * 0.4, mid = R - band / 2;
    const dotR = R * 0.2;

    // the night: deep violet, lighter round the wheel, rays in the ring's colours turning slowly
    const bg = c.createRadialGradient(cx, cy, R * 0.5, cx, cy, Math.max(w, h) * 0.75);
    bg.addColorStop(0, '#2a1f52'); bg.addColorStop(0.45, '#17112e'); bg.addColorStop(1, '#0a0716');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    const far = Math.max(w, h) * 1.2;
    for (let i = 0; i < 12; i++) {
      const a = t * 0.12 + (i * TAU) / 12;
      c.fillStyle = rgba(PALETTE[i % 5], 0.07);
      c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, far, a, a + 0.22); c.closePath(); c.fill();
    }
    // a scatter of small far dots drifting in, ambient
    for (let i = 0; i < 18; i++) {
      const a = i * 2.39996, sp = 0.18 + (i % 5) * 0.04;
      const d = (1 - ((t * sp + i * 0.137) % 1)) * far * 0.7 + R * 1.6;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      c.fillStyle = rgba(PALETTE[i % 5], 0.28);
      c.beginPath(); c.arc(x, y, dotR * 0.32, 0, TAU); c.fill();
    }

    const rot = ringRot(t);
    // the hits so far: which segment flashes, how hard the ring kicks
    let kick = 0, flashK = -1, flash = 0;
    for (const d of DOTS) {
      const e = t - d.at;
      if (e >= 0 && e < 0.4) { kick = Math.max(kick, (1 - e / 0.4) * Math.sin(Math.min(1, e / 0.08) * Math.PI / 2)); flashK = d.k; flash = 1 - e / 0.3; }
    }

    // the guide lines and the dots in flight
    for (const d of DOTS) {
      const p = seg(t, d.at - FLY, d.at);
      if (p <= 0 || p >= 1) continue;
      const a = -Math.PI / 2 + d.m * A;
      const hit = R + dotR * 0.6;
      const start = Math.hypot(w, h) * 0.55;
      const dist = start + (hit - start) * (p * (0.6 + 0.4 * p));
      const x = cx + Math.cos(a) * dist, y = cy + Math.sin(a) * dist;
      c.save();
      c.setLineDash([8 * u, 10 * u]);
      c.lineWidth = 3 * u; c.strokeStyle = rgba(PALETTE[d.k], 0.35);
      c.beginPath(); c.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); c.lineTo(x, y); c.stroke();
      c.restore();
      // the landing mark on the ring's edge
      c.strokeStyle = rgba(PALETTE[d.k], 0.5 + 0.4 * p); c.lineWidth = 5 * u;
      c.beginPath(); c.arc(cx, cy, R + 8 * u, a - 0.14, a + 0.14); c.stroke();
      // a short trail
      for (let k = 1; k <= 3; k++) {
        const td = dist + k * dotR * 0.7;
        c.fillStyle = rgba(PALETTE[d.k], 0.18 / k);
        c.beginPath(); c.arc(cx + Math.cos(a) * td, cy + Math.sin(a) * td, dotR * (1 - k * 0.15), 0, TAU); c.fill();
      }
      dot(c, x, y, dotR, d.k);
    }

    // the rainbow halo of the streak
    const halo = seg(t, STREAK, STREAK + 0.7);
    if (halo > 0 && halo < 1) {
      for (let i = 0; i < N; i++) {
        c.strokeStyle = rgba(PALETTE[i], 0.55 * (1 - halo));
        c.lineWidth = 10 * u * (1 - halo) + 2;
        const rr = R * (1.05 + halo * 0.9) + i * 9 * u * halo;
        c.beginPath(); c.arc(cx, cy, rr, rot + i * A, rot + (i + 1) * A); c.stroke();
      }
    }

    // the wheel
    const k = 1 + 0.07 * kick;
    c.save();
    c.translate(cx, cy); c.scale(k, k);
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(0, R * 0.06, R * 1.05, 0, TAU); c.fill();
    for (let i = 0; i < N; i++) {
      const a0 = rot + i * A + 0.02, a1 = rot + (i + 1) * A - 0.02;
      c.strokeStyle = i === flashK && flash > 0 ? mixWhite(PALETTE[i], flash) : PALETTE[i];
      c.lineWidth = band;
      c.beginPath(); c.arc(0, 0, mid, a0, a1); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = band * 0.12;
      c.beginPath(); c.arc(0, 0, R - band * 0.14, a0, a1); c.stroke();
      const am = (a0 + a1) / 2;
      symbol(c, i, Math.cos(am) * mid, Math.sin(am) * mid, band * 0.2);
    }
    c.lineWidth = Math.max(1, R * 0.035); c.strokeStyle = 'rgba(0,0,0,0.6)';
    c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke();
    c.beginPath(); c.arc(0, 0, R - band, 0, TAU); c.stroke();
    // the core, filling with the colour of the last hit
    c.fillStyle = '#1c1830'; c.beginPath(); c.arc(0, 0, R - band - R * 0.05, 0, TAU); c.fill();
    if (flashK >= 0 && flash > -0.3) {
      c.fillStyle = rgba(PALETTE[flashK], Math.max(0, 0.55 * (flash + 0.3) / 1.3));
      c.beginPath(); c.arc(0, 0, R - band - R * 0.05, 0, TAU); c.fill();
    }
    c.lineWidth = Math.max(1, R * 0.03); c.strokeStyle = 'rgba(255,255,255,0.25)';
    c.beginPath(); c.arc(0, 0, R - band - R * 0.05, 0, TAU); c.stroke();
    // the streak's pips round the core, one per hit in a row
    const hits = DOTS.filter((d) => t >= d.at).length;
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2 + (i - 1.5) * 0.42;
      const on = i < hits;
      c.fillStyle = on ? '#ffd23f' : 'rgba(255,255,255,0.14)';
      c.beginPath(); c.arc(Math.cos(a) * R * 0.3, Math.sin(a) * R * 0.3 + R * 0.1, R * 0.045 * (on ? 1.15 : 1), 0, TAU); c.fill();
    }
    c.restore();

    // bursts and impact rings at each hit
    for (const d of DOTS) {
      const e = t - d.at;
      if (e < 0 || e > 0.6) continue;
      const a = -Math.PI / 2 + d.m * A;
      const ix = cx + Math.cos(a) * (R + dotR * 0.3), iy = cy + Math.sin(a) * (R + dotR * 0.3);
      const q = e / 0.6;
      c.strokeStyle = `rgba(255,255,255,${0.9 * (1 - q)})`; c.lineWidth = 4 * u * (1 - q) + 1;
      c.beginPath(); c.arc(ix, iy, dotR * (0.8 + q * 2.4), 0, TAU); c.stroke();
      for (let n = 0; n < 12; n++) {
        const b = a + (n / 12 - 0.5) * 2.6, v = (220 + (n % 4) * 90) * u;
        const pr = dotR * 0.28 * (1 - q);
        c.fillStyle = n % 3 ? PALETTE[d.k] : '#ffffff';
        c.beginPath(); c.arc(ix + Math.cos(b) * v * e, iy + Math.sin(b) * v * e, pr, 0, TAU); c.fill();
      }
    }
  },
});

/** A palette colour blended toward white by `k` (0..1). */
function mixWhite(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const m = (v: number) => Math.round(v + (255 - v) * Math.max(0, Math.min(1, k)));
  return `rgb(${m((n >> 16) & 255)},${m((n >> 8) & 255)},${m(n & 255)})`;
}
