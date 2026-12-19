// Backgammon's boot intro (src/core/intro-kit.ts `sceneIntro`): the walnut tavla box open under a
// warm lamp, ivory and ebony checkers at their starting points. An ivory and a red die tumble
// across the felt and settle on şeşbeş (6-5) with a pop; an ivory checker then takes the lover's
// leap, 24 to 18 to 13 over the bar, and lands on its stack in a burst of brass sparkles.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

// the board in its own units: 1000 × 640, a 34-unit walnut frame, the bar in the middle
const BW = 1000, BH = 640, FR = 34, BAR0 = 480, BAR1 = 520, PW = (BAR0 - FR) / 6, TRI = 250, R = 33;

/** The centre x of point `v` (1–24, white's numbering) and whether it is on the top row. */
function pointAt(v: number): { x: number; top: boolean } {
  if (v <= 6) return { x: BW - FR - (v - 0.5) * PW, top: false };
  if (v <= 12) return { x: BAR0 - (v - 6.5) * PW, top: false };
  if (v <= 18) return { x: FR + (v - 12.5) * PW, top: true };
  return { x: BAR1 + (v - 18.5) * PW, top: true };
}
/** Where the `i`-th checker of a stack of `n` on point `v` sits. */
function stackAt(v: number, i: number, n: number): [number, number] {
  const { x, top } = pointAt(v);
  const step = Math.min(2 * R, (TRI + 20 - 2 * R) / Math.max(1, n - 1));
  return [x, top ? FR + R + i * step : BH - FR - R - i * step];
}

function rng(seed: number) { return introRng(seed); }

/** Wavy walnut grain over a box. */
function grain(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, vertical = false): void {
  const r = rng(seed);
  c.lineWidth = 1.6;
  const across = vertical ? w : h;
  for (let k = 0; k < across; k += 4 + r() * 5) {
    c.strokeStyle = `rgba(30,12,3,${0.12 + r() * 0.18})`;
    c.beginPath();
    if (vertical) { c.moveTo(x + k, y); c.bezierCurveTo(x + k + r() * 6 - 3, y + h * 0.33, x + k - r() * 6 + 3, y + h * 0.66, x + k, y + h); }
    else { c.moveTo(x, y + k); c.bezierCurveTo(x + w * 0.33, y + k + r() * 6 - 3, x + w * 0.66, y + k - r() * 6 + 3, x + w, y + k); }
    c.stroke();
  }
}

let boardCv: HTMLCanvasElement | null = null;
let boardPx = 0;
/** The open box: walnut frame, two felt fields, 24 inlaid points and the bar, painted once per size. */
function board(px: number): HTMLCanvasElement {
  if (boardCv && boardPx === px) return boardCv;
  boardPx = px;
  boardCv = document.createElement('canvas');
  boardCv.width = px; boardCv.height = Math.round((px * BH) / BW);
  const c = boardCv.getContext('2d')!;
  c.scale(px / BW, boardCv.height / BH);
  const frame = new Path2D(); frame.roundRect(0, 0, BW, BH, 22);
  const wood = c.createLinearGradient(0, 0, 0, BH);
  wood.addColorStop(0, '#7a4422'); wood.addColorStop(0.5, '#4e2a12'); wood.addColorStop(1, '#7a4422');
  c.fillStyle = wood; c.fill(frame);
  c.save(); c.clip(frame); grain(c, 0, 0, BW, BH, 7); c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,214,150,0.35)'; c.beginPath(); c.roundRect(2, 2, BW - 4, BH - 4, 20); c.stroke();
  for (const [x0, x1] of [[FR, BAR0], [BAR1, BW - FR]]) {
    const fw = x1 - x0, fh = BH - FR * 2;
    const felt = c.createRadialGradient(x0 + fw / 2, BH / 2, 30, x0 + fw / 2, BH / 2, fw * 0.75);
    felt.addColorStop(0, '#2a7a4e'); felt.addColorStop(1, '#14462c');
    c.fillStyle = felt; c.fillRect(x0, FR, fw, fh);
    const r = rng(x0);
    for (let i = 0; i < 1600; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)'; c.fillRect(x0 + r() * fw, FR + r() * fh, 2, 2); }
    const edge = c.createLinearGradient(0, FR, 0, FR + 14);
    edge.addColorStop(0, 'rgba(0,0,0,0.5)'); edge.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = edge; c.fillRect(x0, FR, fw, 14);
  }
  for (let v = 1; v <= 24; v++) {
    const { x, top } = pointAt(v), half = PW / 2 - 4;
    const base = top ? FR : BH - FR, tip = top ? FR + TRI : BH - FR - TRI;
    const dark = v % 2 === 0;
    const g = c.createLinearGradient(0, base, 0, tip);
    g.addColorStop(0, dark ? '#b23a28' : '#f4e2bb'); g.addColorStop(1, dark ? '#7e2318' : '#d9be88');
    c.beginPath(); c.moveTo(x - half, base); c.lineTo(x + half, base); c.lineTo(x, tip); c.closePath();
    c.fillStyle = g; c.fill();
    c.lineWidth = 1.5; c.strokeStyle = dark ? 'rgba(60,10,4,0.55)' : 'rgba(120,85,40,0.45)'; c.stroke();
    c.beginPath(); c.moveTo(x, base + (top ? 6 : -6)); c.lineTo(x, base + (tip - base) * 0.78);
    c.strokeStyle = dark ? 'rgba(255,190,150,0.18)' : 'rgba(255,255,255,0.35)'; c.lineWidth = 2; c.stroke();
  }
  const bar = c.createLinearGradient(BAR0, 0, BAR1, 0);
  bar.addColorStop(0, '#43230c'); bar.addColorStop(0.5, '#6e3d1d'); bar.addColorStop(1, '#43230c');
  c.fillStyle = bar; c.fillRect(BAR0, 0, BAR1 - BAR0, BH);
  grain(c, BAR0, 0, BAR1 - BAR0, BH, 11, true);
  for (const y of [BH * 0.22, BH * 0.78]) {
    const g = c.createLinearGradient(0, y - 30, 0, y + 30);
    g.addColorStop(0, '#8a6a2a'); g.addColorStop(0.5, '#f1d48a'); g.addColorStop(1, '#7a5a20');
    c.fillStyle = g; c.fillRect(BAR0 + 6, y - 30, BAR1 - BAR0 - 12, 60);
    c.fillStyle = '#5a3d10'; c.fillRect(BAR0 + 6, y - 1, BAR1 - BAR0 - 12, 2);
  }
  c.lineWidth = 3; c.strokeStyle = '#1e0d03'; c.stroke(frame);
  return boardCv;
}

const checkers = new Map<string, HTMLCanvasElement>();
/** An ivory or ebony checker seen from above, painted once per pixel size. */
function checker(ivory: boolean, px: number): HTMLCanvasElement {
  const key = `${ivory}|${px}`;
  const hit = checkers.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = cv.height = px;
  const c = cv.getContext('2d')!;
  const r = px / 2 - 1, x = px / 2, y = px / 2;
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, ivory ? '#fff8e8' : '#5a5450'); g.addColorStop(1, ivory ? '#cbb688' : '#141110');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, r * 0.07); c.strokeStyle = ivory ? 'rgba(120,90,40,0.6)' : 'rgba(0,0,0,0.7)';
  c.beginPath(); c.arc(x, y, r * 0.72, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.arc(x, y, r * 0.42, 0, Math.PI * 2); c.stroke();
  c.lineWidth = Math.max(1, r * 0.05); c.strokeStyle = ivory ? '#6a5030' : '#000';
  c.beginPath(); c.arc(x, y, r - 0.5, 0, Math.PI * 2); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.28)';
  c.beginPath(); c.ellipse(x - r * 0.25, y - r * 0.38, r * 0.42, r * 0.2, -0.4, 0, Math.PI * 2); c.fill();
  checkers.set(key, cv);
  return cv;
}

const PIPS: Record<number, Array<[number, number]>> = {
  1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
/** A die of side `s` (board units) showing `n`, turned by `a`; `squash` flattens it as it tumbles. */
function die(c: CanvasRenderingContext2D, x: number, y: number, s: number, a: number, n: number, red: boolean, squash = 1, dim = 0): void {
  c.save();
  c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath(); c.roundRect(-s / 2 + 5, -s / 2 + 8, s, s, s * 0.2); c.fill();
  c.rotate(a); c.scale(1, squash);
  const g = c.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  g.addColorStop(0, red ? '#e0503c' : '#fffaf0'); g.addColorStop(1, red ? '#8e2218' : '#d8c9a8');
  c.fillStyle = g; c.beginPath(); c.roundRect(-s / 2, -s / 2, s, s, s * 0.2); c.fill();
  c.lineWidth = 2; c.strokeStyle = red ? '#4a0e08' : '#6a5030'; c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.roundRect(-s / 2 + s * 0.08, -s / 2 + s * 0.06, s * 0.84, s * 0.3, s * 0.12); c.fill();
  c.fillStyle = red ? '#fff4e0' : '#2a1407';
  const q = s * 0.26;
  for (const [px, py] of PIPS[n]) { c.beginPath(); c.arc(px * q, py * q, s * 0.085, 0, Math.PI * 2); c.fill(); }
  if (dim > 0) { c.fillStyle = `rgba(20,10,4,${0.45 * dim})`; c.beginPath(); c.roundRect(-s / 2, -s / 2, s, s, s * 0.2); c.fill(); }
  c.restore();
}

// the opening position: [point, count, ivory]
const START: Array<[number, number, boolean]> = [
  [24, 2, true], [13, 5, true], [8, 3, true], [6, 5, true],
  [1, 2, false], [12, 5, false], [17, 3, false], [19, 5, false],
];
const ROLL0 = 0.95, ROLL1 = 1.75;                  // the dice tumble, then settle on 6-5
const HOP1: [number, number] = [1.98, 2.42];      // 24 → 18
const HOP2: [number, number] = [2.55, 3.0];       // 18 → 13

export const BACKGAMMON_INTRO = sceneIntro({
  background: '#140a04',
  dimColor: '12,6,2',
  scene(c, t, w, h, u, kit) {
    // the room: a dark table top lit by a warm lamp
    const room = c.createRadialGradient(w / 2, h * 0.42, 40 * u, w / 2, h * 0.45, Math.max(w, h) * 0.75);
    room.addColorStop(0, '#4a2a14'); room.addColorStop(0.6, '#25140a'); room.addColorStop(1, '#0c0603');
    c.fillStyle = room; c.fillRect(0, 0, w, h);

    // the board fits the screen above the lockup
    const k = Math.min((w * 0.92) / BW, ((h - 150 * u) * 0.97) / BH);
    const bx = w / 2 - (BW * k) / 2, by = Math.max(12 * u, (h - 150 * u) / 2 - (BH * k) / 2 + (h > w ? -h * 0.04 : 0));
    // a soft drop shadow, then the box
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.beginPath(); c.roundRect(bx + 8 * u, by + 14 * u, BW * k, BH * k, 22 * k); c.fill();
    c.drawImage(board(Math.max(64, Math.round(BW * k * kit.dpr))), bx, by, BW * k, BH * k);

    c.save();
    c.translate(bx, by); c.scale(k, k);
    const cpx = Math.max(8, Math.round(2 * R * k * kit.dpr));
    const put = (ivory: boolean, x: number, y: number, s = 1, lift = 0) => {
      if (lift > 0) {
        c.fillStyle = `rgba(0,0,0,${0.3 * lift})`;
        c.beginPath(); c.arc(x + 10 * lift, y + 16 * lift, R * s, 0, Math.PI * 2); c.fill();
      } else {
        c.fillStyle = 'rgba(0,0,0,0.35)';
        c.beginPath(); c.arc(x + 3, y + 5, R, 0, Math.PI * 2); c.fill();
      }
      c.drawImage(checker(ivory, cpx), x - R * s, y - R * s, 2 * R * s, 2 * R * s);
    };

    // the stacks; one ivory checker leaves 24 for the leap and lands as the sixth on 13
    const moved = t >= HOP1[0] - 0.1;
    const landed = t >= HOP2[1];
    for (const [v, n, ivory] of START) {
      let count = n;
      if (v === 24 && moved) count = n - 1;
      const total = v === 13 && landed ? n + 1 : n;
      for (let i = 0; i < count; i++) { const [x, y] = stackAt(v, i, total); put(ivory, x, y); }
    }
    // the landed checker settles with a squash, then glows
    if (landed) {
      const [x, y] = stackAt(13, 5, 6);
      const p = seg(t, HOP2[1], HOP2[1] + 0.3);
      const s = 1 + 0.18 * Math.sin(p * Math.PI) * (1 - p);
      put(true, x, y, s);
      const glow = 0.35 + 0.25 * Math.sin(t * 5);
      c.strokeStyle = `rgba(241,212,138,${glow})`; c.lineWidth = 4;
      c.beginPath(); c.arc(x, y, R + 5, 0, Math.PI * 2); c.stroke();
    }

    // the dice: thrown in from the right, tumbling (random faces) and settling on six and five
    const throwP = seg(t, ROLL0, ROLL1);
    if (throwP > 0) {
      const dice: Array<[number, number, number, boolean, number]> = [
        [BAR1 + 150, BH / 2 - 4, 6, false, -0.18],
        [BAR1 + 270, BH / 2 + 8, 5, true, 0.22],
      ];
      dice.forEach(([tx, ty, n, red, rest], i) => {
        const p = seg(t, ROLL0 + i * 0.06, ROLL1 + i * 0.06);
        if (p <= 0) return;
        const q = E.out(p);
        const x = lerp(BW + 80, tx, q);
        // three bounces of shrinking height
        const bounce = Math.abs(Math.sin(p * Math.PI * 3)) * 70 * (1 - p) * (1 - p);
        const y = ty - bounce;
        const spin = (1 - q) * 9 + rest;
        const rolling = p < 1;
        const face = rolling ? 1 + Math.floor(introRng(i * 97 + Math.floor(t * 14))() * 6) : n;
        const squash = rolling ? 0.8 + 0.2 * Math.abs(Math.cos(p * Math.PI * 6)) : 1;
        const used = i === 0 ? seg(t, HOP1[1], HOP1[1] + 0.25) : seg(t, HOP2[1], HOP2[1] + 0.25);
        const pop = 1 + 0.25 * Math.sin(seg(t, ROLL1 + i * 0.06, ROLL1 + i * 0.06 + 0.25) * Math.PI);
        die(c, x, y, 78 * pop, spin, face, red, squash, used);
      });
      // the şeşbeş flash: a ring round the settled pair
      const f = seg(t, ROLL1 + 0.06, ROLL1 + 0.6);
      if (f > 0 && f < 1) {
        c.strokeStyle = `rgba(255,226,150,${0.8 * (1 - f)})`;
        c.lineWidth = 5;
        c.beginPath(); c.ellipse(BAR1 + 210, BH / 2, 110 + 90 * E.out(f), 55 + 50 * E.out(f), 0, 0, Math.PI * 2); c.stroke();
      }
    }

    // the leap: 24 → 18 over the bar, then 18 → 13; a crouch before each hop, a lift and a land
    const hop = (from: [number, number], to: [number, number], [a, b]: [number, number]) => {
      const p = seg(t, a, b);
      const q = E.inOut(p);
      const arc = Math.sin(p * Math.PI);
      put(true, lerp(from[0], to[0], q), lerp(from[1], to[1], q) - arc * 30, 1 + 0.22 * arc, arc);
    };
    const p24 = stackAt(24, 1, 2), p18 = stackAt(18, 0, 1), p13 = stackAt(13, 5, 6);
    if (moved && t < HOP1[0]) put(true, p24[0], p24[1], 1 + 0.06 * seg(t, HOP1[0] - 0.1, HOP1[0]));
    else if (t >= HOP1[0] && t < HOP1[1]) hop(p24, p18, HOP1);
    else if (t >= HOP1[1] && t < HOP2[0]) put(true, p18[0], p18[1]);
    else if (t >= HOP2[0] && t < HOP2[1]) hop(p18, p13, HOP2);

    // a click ring at each touch-down and a burst of brass sparkles on 13
    for (const [at, p, big] of [[HOP1[1], p18, false], [HOP2[1], p13, true]] as Array<[number, [number, number], boolean]>) {
      const s = t - at;
      if (s < 0 || s > 0.8) continue;
      const ring = E.out(Math.min(1, s / 0.45));
      c.strokeStyle = `rgba(255,236,190,${0.9 * (1 - ring)})`; c.lineWidth = 4;
      c.beginPath(); c.arc(p[0], p[1], R + 40 * ring, 0, Math.PI * 2); c.stroke();
      if (!big) continue;
      const r = introRng(23);
      for (let i = 0; i < 16; i++) {
        const a = r() * Math.PI * 2, v = 160 + r() * 220, life = 0.45 + r() * 0.35;
        if (s > life) continue;
        const sz = (8 + r() * 8) * (1 - s / life);
        const x = p[0] + Math.cos(a) * v * s, y = p[1] + Math.sin(a) * v * s + 120 * s * s;
        c.fillStyle = i % 3 ? '#f1d48a' : '#fff6dc';
        c.beginPath(); c.moveTo(x, y - sz); c.lineTo(x + sz * 0.35, y); c.lineTo(x, y + sz); c.lineTo(x - sz * 0.35, y); c.closePath(); c.fill();
      }
    }
    c.restore();

    // the lamp's warm pool and a vignette
    const v = c.createRadialGradient(w / 2, h * 0.4, Math.min(w, h) * 0.35, w / 2, h * 0.42, Math.max(w, h) * 0.8);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.5)');
    c.fillStyle = v; c.fillRect(0, 0, w, h);
    // motes drifting in the lamp light
    const r = introRng(3);
    c.fillStyle = 'rgba(255,220,160,0.35)';
    for (let i = 0; i < 18; i++) {
      const x = (r() * w + t * (8 + r() * 12) * u) % w, y = (r() * h - t * (6 + r() * 10) * u + h) % h;
      c.fillRect(x, y, 2 * u, 2 * u);
    }
  },
});
