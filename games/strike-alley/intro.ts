// Strike Alley's boot intro (src/core/intro-kit.ts `sceneIntro`): the glossy neon lane at night,
// seen from behind the foul line. The ball swings up into view, rolls out along the oiled maple
// boards with its finger holes turning, hooks late into the pocket and blows the rack apart: a
// flash, a shake, pins tumbling every way, a gold starburst and neon confetti over the pin deck;
// then the Strike Alley logo lands while the neon hums.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const PINK = '#ff3fa4', CYAN = '#34e7ff', GOLD = '#ffd23f', INK = '#2a0b3e';
const K = 2.6;                         // the perspective's strength
const RELEASE = 1.12, HIT = 2.25;      // the ball leaves the hand; it reaches the pins
const HEAD_Z = 0.9, ROW_DZ = 0.034;    // the head pin's depth and the rows' spacing
// the rack: [board offset (lane half-widths), row]
const RACK: Array<[number, number]> = [[0, 0], [-0.29, 1], [0.29, 1], [-0.58, 2], [0, 2], [0.58, 2], [-0.87, 3], [-0.29, 3], [0.29, 3], [0.87, 3]];
const sc = (z: number) => 1 / (1 + K * z);
const ballB = (z: number) => 0.55 - 0.55 * Math.pow(z / HEAD_Z, 3) * 0.73;
const ballZ = (t: number) => Math.min(HEAD_Z + 0.02, 0.02 + (HEAD_Z) * seg(t, RELEASE, HIT));

// how each pin flies once the ball hits: sideways and back, up, and its spin
const FLY = (() => {
  const r = introRng(424242);
  r();
  return RACK.map(([b, row]) => {
    const side = b === 0 ? (r() < 0.5 ? -1 : 1) * 0.4 : Math.sign(b);
    return {
      vb: side * (0.9 + r() * 1.4),
      vz: 0.12 + r() * 0.18 + row * 0.02,
      vy: 0.9 + r() * 1.3,
      spin: (r() < 0.5 ? -1 : 1) * (6 + r() * 10),
      delay: row * 0.045 + Math.abs(b - 0.15) * 0.05,
    };
  });
})();

function pinPath(c: CanvasRenderingContext2D, H: number): void {
  const u = H / 30;
  c.beginPath();
  c.moveTo(0, -15 * u);
  c.bezierCurveTo(3.2 * u, -15 * u, 3.4 * u, -10 * u, 2.2 * u, -7 * u);
  c.bezierCurveTo(1.6 * u, -5 * u, 5.6 * u, -1 * u, 5.4 * u, 5 * u);
  c.bezierCurveTo(5.2 * u, 10 * u, 3.6 * u, 13 * u, 2.6 * u, 15 * u);
  c.lineTo(-2.6 * u, 15 * u);
  c.bezierCurveTo(-3.6 * u, 13 * u, -5.2 * u, 10 * u, -5.4 * u, 5 * u);
  c.bezierCurveTo(-5.6 * u, -1 * u, -1.6 * u, -5 * u, -2.2 * u, -7 * u);
  c.bezierCurveTo(-3.4 * u, -10 * u, -3.2 * u, -15 * u, 0, -15 * u);
  c.closePath();
}

// a white pin with its red neck stripes, painted once per height (device px)
const pinCache = new Map<number, HTMLCanvasElement>();
function pinSprite(H: number): HTMLCanvasElement {
  let cv = pinCache.get(H);
  if (!cv) {
    cv = document.createElement('canvas');
    const u = H / 30;
    cv.width = Math.ceil(13 * u); cv.height = Math.ceil(32 * u);
    const c = cv.getContext('2d')!;
    c.translate(cv.width / 2, cv.height / 2);
    const g = c.createLinearGradient(-6 * u, 0, 6 * u, 0);
    g.addColorStop(0, '#c8c4d8'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(1, '#a8a2c0');
    c.fillStyle = g; pinPath(c, H); c.fill();
    c.lineWidth = Math.max(1, 1.1 * u); c.strokeStyle = INK; c.stroke();
    c.save(); pinPath(c, H); c.clip();
    c.fillStyle = '#e0182d';
    c.fillRect(-6 * u, -8.2 * u, 12 * u, 1.5 * u);
    c.fillRect(-6 * u, -5.6 * u, 12 * u, 1.5 * u);
    c.restore();
    pinCache.set(H, cv);
  }
  return cv;
}

interface Lane { cx: number; yH: number; D: number; hw: number }
const Y = (L: Lane, z: number) => L.yH + L.D * sc(z);
const X = (L: Lane, b: number, z: number) => L.cx + b * L.hw * sc(z);

// the alley round the lane (walls, neighbouring lanes, gutters, boards, arrows), painted once per size
let alleyCache: { key: string; canvas: HTMLCanvasElement } | null = null;
function alley(w: number, h: number, L: Lane, dpr: number): HTMLCanvasElement {
  const key = `${w}|${h}|${dpr}|${L.hw}|${L.yH}`;
  if (alleyCache?.key === key) return alleyCache.canvas;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * dpr); cv.height = Math.ceil(h * dpr);
  const c = cv.getContext('2d')!;
  c.scale(dpr, dpr);
  const zFar = 1.06, yFar = Y(L, zFar);
  // the back wall and the dark room
  const bg = c.createLinearGradient(0, 0, 0, yFar);
  bg.addColorStop(0, '#0d0820'); bg.addColorStop(1, '#2a1658');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  const quad = (b0: number, b1: number, z0: number, z1: number) => {
    c.beginPath();
    c.moveTo(X(L, b0, z0), Y(L, z0)); c.lineTo(X(L, b1, z0), Y(L, z0));
    c.lineTo(X(L, b1, z1), Y(L, z1)); c.lineTo(X(L, b0, z1), Y(L, z1)); c.closePath();
  };
  // the floor under everything, and the neighbouring lanes in the dark
  c.fillStyle = '#1a1030'; quad(-12, 12, -0.2, zFar); c.fill();
  for (const side of [-1, 1]) for (let n = 1; n <= 3; n++) {
    const b0 = side * (1.3 + (n - 1) * 2.6), b1 = b0 + side * 2.0;
    const g = c.createLinearGradient(0, Y(L, zFar), 0, Y(L, -0.2));
    g.addColorStop(0, '#5a3a2a'); g.addColorStop(1, '#8a5a32');
    c.fillStyle = g; c.globalAlpha = 0.55 / n;
    quad(Math.min(b0, b1), Math.max(b0, b1), -0.2, zFar); c.fill();
    c.globalAlpha = 1;
  }
  // gutters
  c.fillStyle = '#0e0a1c'; quad(-1.3, -1, -0.2, zFar); c.fill(); quad(1, 1.3, -0.2, zFar); c.fill();
  // the lane: maple boards under lacquer
  const lg = c.createLinearGradient(0, Y(L, zFar), 0, Y(L, -0.2));
  lg.addColorStop(0, '#b8783e'); lg.addColorStop(0.5, '#d99a52'); lg.addColorStop(1, '#e8b070');
  c.fillStyle = lg; quad(-1, 1, -0.2, zFar); c.fill();
  c.strokeStyle = 'rgba(120,70,30,0.35)'; c.lineWidth = 1;
  for (let i = 1; i < 20; i++) {
    const b = -1 + i * 0.1;
    c.beginPath(); c.moveTo(X(L, b, -0.2), Y(L, -0.2)); c.lineTo(X(L, b, zFar), Y(L, zFar)); c.stroke();
  }
  // the foul line, the dots and the aiming arrows
  c.fillStyle = '#2a1408'; quad(-1, 1, -0.012, 0.0); c.fill();
  for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(X(L, i * 0.25, 0.06), Y(L, 0.06), 3 * sc(0.06) * L.hw / 300, 0, TAU); c.fill(); }
  for (let i = -3; i <= 3; i++) {
    const b = i * 0.25, z0 = 0.2 + Math.abs(i) * 0.02;
    c.beginPath();
    c.moveTo(X(L, b, z0 + 0.05), Y(L, z0 + 0.05));
    c.lineTo(X(L, b + 0.045, z0), Y(L, z0)); c.lineTo(X(L, b - 0.045, z0), Y(L, z0)); c.closePath();
    c.fillStyle = '#3a1a0c'; c.fill();
  }
  // the gloss of the oil down the middle
  const og = c.createLinearGradient(X(L, -1, 0.3), 0, X(L, 1, 0.3), 0);
  og.addColorStop(0, 'rgba(255,255,255,0)'); og.addColorStop(0.5, 'rgba(255,240,220,0.22)'); og.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = og; quad(-0.7, 0.7, -0.2, 0.7); c.fill();
  // the pin deck and the dark pit behind it, under the masking unit
  c.fillStyle = 'rgba(255,235,200,0.25)'; quad(-1, 1, HEAD_Z - 0.04, zFar); c.fill();
  const my = Y(L, zFar), mh = Math.max(40, (yFar - 0) * 0.32);
  c.fillStyle = '#05030c'; c.fillRect(X(L, -1.3, zFar), my - mh, X(L, 1.3, zFar) - X(L, -1.3, zFar), mh);
  c.fillStyle = '#1d1240'; c.fillRect(0, 0, w, my - mh);
  // a band of the neighbouring lanes' masking units, and their dim lights
  for (let n = -4; n <= 4; n++) {
    if (n === 0) continue;
    const x0 = X(L, n * 2.6 - 1.3, zFar), x1 = X(L, n * 2.6 + 1.3, zFar);
    c.fillStyle = '#0a0618'; c.fillRect(x0 + 3, my - mh, x1 - x0 - 6, mh);
    c.fillStyle = 'rgba(52,231,255,0.25)'; c.fillRect(x0 + 3, my - mh, x1 - x0 - 6, 3);
  }
  alleyCache = { key, canvas: cv };
  return cv;
}

export const ALLEY_INTRO = sceneIntro({
  background: '#0d0820',
  dimColor: '10,5,24',
  scene(c, t, w, h, u, kit) {
    const land = w > h;
    const yFoul = h * (land ? 0.97 : 0.86), yPins = h * (land ? 0.36 : 0.36);
    const D = (yFoul - yPins) / (1 - sc(HEAD_Z + 0.05));
    const L: Lane = { cx: w / 2, yH: yFoul - D, D, hw: (land ? 330 : 310) * u };

    const shake = t > HIT && t < HIT + 0.35 ? (1 - (t - HIT) / 0.35) * 8 * u : 0;
    if (shake) c.translate(Math.sin(t * 95) * shake, Math.cos(t * 81) * shake * 0.6);
    c.drawImage(alley(w, h, L, kit.dpr), 0, 0, w, h);

    // neon: pink tubes along the gutters' outer edges, cyan along the masking unit; they flare on the strike
    const flare = t > HIT ? 1 - seg(t, HIT, HIT + 0.8) : 0;
    const hum = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 3.1);
    for (const side of [-1, 1]) {
      const b = side * 1.32;
      for (const [lw, a] of [[10, 0.18], [4, 0.9], [1.5, 1]] as const) {
        c.strokeStyle = lw === 1.5 ? '#ffffff' : PINK;
        c.globalAlpha = a * hum * (1 + flare);
        c.lineWidth = lw * u * (1 + flare * 0.6);
        c.beginPath(); c.moveTo(X(L, b, -0.2), Y(L, -0.2)); c.lineTo(X(L, b, 1.06), Y(L, 1.06)); c.stroke();
      }
    }
    c.globalAlpha = 1;
    const my = Y(L, 1.06), mh = Math.max(40, my * 0.32);
    for (const [lw, a] of [[12, 0.2], [5, 0.9], [2, 1]] as const) {
      c.fillStyle = lw === 2 ? '#ffffff' : CYAN;
      c.globalAlpha = Math.min(1, a * hum * (1 + flare));
      const x0 = X(L, -1.3, 1.06), x1 = X(L, 1.3, 1.06);
      c.fillRect(x0, my - mh - (lw * u) / 2, x1 - x0, lw * u);
    }
    c.globalAlpha = 1;
    // the overhead screen: the rack as ten lights that go out as the pins fall, then flash gold
    {
      const top = my - mh, sw = Math.min(w * 0.42, 340 * u), shh = Math.min(top * 0.62, 150 * u);
      if (shh > 40 * u) {
        const sx = w / 2 - sw / 2, sy = top / 2 - shh / 2;
        c.fillStyle = '#05030c'; c.beginPath(); c.roundRect(sx - 6 * u, sy - 6 * u, sw + 12 * u, shh + 12 * u, 14 * u); c.fill();
        c.fillStyle = '#140c2e'; c.beginPath(); c.roundRect(sx, sy, sw, shh, 10 * u); c.fill();
        c.strokeStyle = `rgba(52,231,255,${0.6 * hum})`; c.lineWidth = 3 * u; c.stroke();
        const gold = flare > 0 && t > HIT + 0.35 && Math.floor(t * 8) % 2 === 0;
        const dr = Math.min(shh / 11, sw / 16);
        RACK.forEach(([b, row], i) => {
          const out = t > HIT + FLY[i].delay + 0.12;
          const x = w / 2 + b * dr * 3.4, y = sy + shh * 0.5 + (1.5 - row) * dr * 2.3;
          c.fillStyle = gold ? GOLD : out ? 'rgba(255,255,255,0.12)' : '#ffffff';
          c.beginPath(); c.arc(x, y, dr, 0, TAU); c.fill();
        });
      }
    }
    // a neon starburst on the masking unit that lights up on the strike
    {
      const sx = w / 2, sy = my - mh / 2, R = Math.min(mh * 0.42, 70 * u);
      const on = flare > 0 ? 0.4 + 0.6 * flare * (Math.floor(t * 16) % 2 ? 1 : 0.6) : 0.25;
      c.strokeStyle = `rgba(255,210,63,${on})`; c.lineWidth = 3 * u; c.lineCap = 'round';
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + Math.PI / 8;
        c.moveTo(sx + Math.cos(a) * R * 0.35, sy + Math.sin(a) * R * 0.35); c.lineTo(sx + Math.cos(a) * R, sy + Math.sin(a) * R);
      }
      c.stroke();
      c.strokeStyle = `rgba(255,63,164,${on})`;
      c.beginPath(); c.arc(sx, sy, R * 0.22, 0, TAU); c.stroke();
    }

    // the pins, far to near; after the hit they tumble, fly and fade
    const zb = ballZ(t);
    const items: Array<{ z: number; draw: () => void }> = [];
    RACK.forEach(([b, row], i) => {
      const f = FLY[i];
      const e = Math.max(0, t - HIT - f.delay);
      const knocked = t > HIT + f.delay;
      const pb = b + (knocked ? f.vb * e : 0);
      const pz = HEAD_Z + row * ROW_DZ + (knocked ? f.vz * e : 0);
      const up = knocked ? Math.max(0, f.vy * e - 3.2 * e * e) : 0;
      const tilt = knocked ? Math.min(Math.PI / 2, e * 7) * Math.sign(f.spin) + (up > 0 ? f.spin * e * 0.4 : 0) : Math.sin(t * 2 + i) * 0.01;
      const fade = knocked ? 1 - seg(e, 0.55, 0.95) : 1;
      if (fade <= 0) return;
      items.push({
        z: pz,
        draw: () => {
          const s = sc(pz), H = 0.9 * L.hw * s;
          const x = X(L, pb, pz), y = Y(L, pz) - up * L.hw * s - H * 0.5;
          const spr = pinSprite(Math.max(8, Math.round((H * kit.dpr) / 4) * 4));
          c.save();
          c.globalAlpha = fade;
          // the shadow on the deck
          c.fillStyle = 'rgba(40,20,10,0.35)'; c.beginPath(); c.ellipse(x, Y(L, pz), H * 0.22, H * 0.06, 0, 0, TAU); c.fill();
          c.translate(x, y); c.rotate(tilt);
          const sw = (spr.width / kit.dpr) * (H * kit.dpr) / (Math.round((H * kit.dpr) / 4) * 4 || 1);
          const sh = (spr.height / kit.dpr) * (H * kit.dpr) / (Math.round((H * kit.dpr) / 4) * 4 || 1);
          c.drawImage(spr, -sw / 2, -sh / 2, sw, sh);
          c.restore();
        },
      });
    });
    // the ball: it swings up into view, rolls and hooks into the pocket, then carries on into the pit
    const ballShown = t > 0.85 && t < HIT + 0.35;
    if (ballShown) {
      const lift = 1 - E.outBack(seg(t, 0.85, RELEASE));
      const z = t < RELEASE ? 0.02 : t < HIT ? zb : HEAD_Z + 0.02 + (t - HIT) * 0.35;
      const b = ballB(Math.min(z, HEAD_Z));
      items.push({
        z: z - 0.001,
        draw: () => {
          const s = sc(z), r = 0.2 * L.hw * s;
          const x = X(L, b, z), y = Y(L, z) - r + lift * r * 5;
          const fadeOut = t > HIT ? 1 - seg(t, HIT, HIT + 0.3) : 1;
          c.save();
          c.globalAlpha = fadeOut;
          c.fillStyle = 'rgba(30,10,20,0.35)'; c.beginPath(); c.ellipse(x, Y(L, z), r * 1.05, r * 0.3, 0, 0, TAU); c.fill();
          const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
          g.addColorStop(0, '#ff9ad4'); g.addColorStop(0.45, '#d8247e'); g.addColorStop(1, '#5a0f3e');
          c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
          // the swirl and the finger holes turning as it rolls
          const roll = z * 60 + t * 2;
          c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
          c.strokeStyle = 'rgba(120,200,255,0.35)'; c.lineWidth = r * 0.18;
          c.beginPath(); c.arc(x + Math.cos(roll) * r * 0.2, y - r * 0.1, r * 0.75, roll, roll + 2.2); c.stroke();
          const hy = y + Math.cos(roll) * r * 0.55, vis = Math.sin(roll);
          if (vis > -0.2) {
            c.fillStyle = 'rgba(20,4,16,0.85)';
            for (const [dx, dy, hr] of [[-0.22, 0, 0.11], [0.22, 0, 0.11], [0, 0.34, 0.13]] as const) {
              c.beginPath(); c.ellipse(x + dx * r, hy + dy * r * Math.abs(Math.cos(roll)), hr * r, hr * r * Math.max(0.25, Math.abs(Math.sin(roll + 0.4))), 0, 0, TAU); c.fill();
            }
          }
          c.restore();
          c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.ellipse(x - r * 0.38, y - r * 0.45, r * 0.25, r * 0.13, -0.6, 0, TAU); c.fill();
          c.restore();
        },
      });
    }
    items.sort((a, b) => b.z - a.z).forEach((it) => it.draw());

    // the strike: a flash in the pocket, a gold burst of rays and confetti over the deck
    if (t >= HIT) {
      const e = t - HIT;
      const px = X(L, 0.15, HEAD_Z + 0.04), py = Y(L, HEAD_Z + 0.04) - 0.3 * L.hw * sc(HEAD_Z);
      const fl = 1 - seg(e, 0, 0.3);
      if (fl > 0) {
        const g = c.createRadialGradient(px, py, 0, px, py, 160 * u);
        g.addColorStop(0, `rgba(255,250,230,${fl})`); g.addColorStop(1, 'rgba(255,220,120,0)');
        c.fillStyle = g; c.fillRect(px - 160 * u, py - 160 * u, 320 * u, 320 * u);
      }
      const ray = seg(e, 0.05, 0.4) * (1 - seg(e, 0.6, 1.1));
      if (ray > 0) {
        c.save(); c.translate(px, py); c.rotate(e * 0.6);
        c.fillStyle = `rgba(255,226,120,${0.4 * ray})`;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 260 * u * (0.6 + 0.4 * ray), a, a + 0.14); c.closePath(); c.fill();
        }
        c.restore();
      }
      const r = introRng(90909);
      r();
      for (let i = 0; i < 44; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.6, v = (300 + r() * 420) * u, life = 1.2 + r() * 1.4;
        const q = e / life;
        if (q >= 1) { r(); continue; }
        const x = px + Math.cos(a) * v * e * (1 - q * 0.4), y = py + Math.sin(a) * v * e + 260 * u * e * e;
        const sz = (5 + r() * 6) * u;
        c.save(); c.translate(x, y); c.rotate(e * 8 + i);
        c.globalAlpha = Math.min(1, (1 - q) * 2);
        c.fillStyle = [PINK, CYAN, GOLD, '#ffffff'][i % 4];
        c.fillRect(-sz / 2, -sz / 4, sz, sz / 2 * (0.5 + Math.abs(Math.sin(e * 9 + i))));
        c.restore();
      }
    }
  },
});
