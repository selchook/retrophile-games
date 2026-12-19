// Moon Rover's boot intro (src/core/intro-kit.ts `sceneIntro`): the grey lunar plain under a black
// sky and the Earth, from the side. The six-wheeled rover rolls in, hits the hazard-striped kicker,
// floats over a crater in a long low-gravity arc, snatches a glowing crystal at the top and lands in
// a puff of moon dust by the base dome and its blinking beacon; then the Moon Rover logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { roverSide, crystal, hazard, ORANGE } from './paint';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const TAU = Math.PI * 2;
const ENTER = 0.9, LAUNCH = 1.72, LAND = 2.86;

let skyCache: { key: string; cv: HTMLCanvasElement } | null = null;
/** The black sky, its stars and the Earth (cached per size). */
function skyLayer(w: number, h: number, u: number, land: boolean): HTMLCanvasElement {
  const key = `${w}x${h}`;
  if (skyCache?.key === key) return skyCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#04060d'); g.addColorStop(0.55, '#0a1226'); g.addColorStop(1, '#16223e');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = introRng(19);
  for (let i = 0; i < 160; i++) {
    const x = r() * w, y = r() * h * 0.8, z = (r() < 0.1 ? 2.4 : 1.2) * Math.max(1, u * 1.4);
    c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`;
    c.fillRect(x, y, z, z);
  }
  // the Earth, high on the right, with its glow
  const ex = land ? w * 0.8 : w * 0.72, ey = land ? h * 0.2 : h * 0.17, er = (land ? 62 : 80) * u;
  const halo = c.createRadialGradient(ex, ey, er * 0.8, ex, ey, er * 2.4);
  halo.addColorStop(0, 'rgba(120,190,255,0.35)'); halo.addColorStop(1, 'rgba(120,190,255,0)');
  c.fillStyle = halo; c.fillRect(ex - er * 2.4, ey - er * 2.4, er * 4.8, er * 4.8);
  const eg = c.createRadialGradient(ex - er * 0.35, ey - er * 0.35, er * 0.1, ex, ey, er);
  eg.addColorStop(0, '#9adcff'); eg.addColorStop(0.65, '#2a6ac8'); eg.addColorStop(1, '#10306a');
  c.fillStyle = eg; c.beginPath(); c.arc(ex, ey, er, 0, TAU); c.fill();
  c.save(); c.beginPath(); c.arc(ex, ey, er, 0, TAU); c.clip();
  c.fillStyle = '#3a9a4a';
  for (const [dx, dy, rx, ry, a] of [[-0.3, -0.25, 0.35, 0.22, 0.5], [0.25, 0.2, 0.28, 0.4, -0.3], [-0.1, 0.55, 0.3, 0.12, 0]]) {
    c.beginPath(); c.ellipse(ex + dx * er, ey + dy * er, rx * er, ry * er, a, 0, TAU); c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,0.55)';
  for (const [dx, dy, rx] of [[0.1, -0.5, 0.4], [-0.4, 0.25, 0.3], [0.45, -0.05, 0.2]]) {
    c.beginPath(); c.ellipse(ex + dx * er, ey + dy * er, rx * er, er * 0.07, -0.2, 0, TAU); c.fill();
  }
  // the night side
  const sh = c.createLinearGradient(ex - er, ey - er, ex + er, ey + er);
  sh.addColorStop(0.45, 'rgba(4,6,13,0)'); sh.addColorStop(1, 'rgba(4,6,13,0.75)');
  c.fillStyle = sh; c.fillRect(ex - er, ey - er, er * 2, er * 2);
  c.restore();
  skyCache = { key, cv };
  return cv;
}

export const ROVER_INTRO = sceneIntro({
  background: '#04060d',
  dimColor: '3,5,12',
  scene(c, t, w, h, u) {
    const land = w > h;
    c.drawImage(skyLayer(w, h, u, land), 0, 0, w, h);
    const gy = land ? h * 0.72 : h * 0.66;               // the plain's level
    const S = (land ? 136 : 132) * u;                    // the rover's size
    const rampA = w * (land ? 0.25 : 0.1), rampB = w * (land ? 0.35 : 0.25), rampH = 50 * u;
    const crA = w * (land ? 0.43 : 0.33), crB = w * (land ? 0.63 : 0.56);   // the crater
    const landX = w * (land ? 0.71 : 0.64), stopX = w * (land ? 0.79 : 0.7);
    const ground = (x: number): number => {
      if (x > crA && x < crB) {
        const p = (x - crA) / (crB - crA);
        return gy + Math.sin(p * Math.PI) * 46 * u - Math.sin(p * Math.PI * 2) * 4 * u;
      }
      const rim = Math.min(Math.abs(x - crA), Math.abs(x - crB));
      return gy - Math.max(0, 1 - rim / (40 * u)) * 10 * u;
    };

    // far hills, drifting a little
    const hr = introRng(6);
    c.fillStyle = '#2c3346';
    c.beginPath(); c.moveTo(-10, gy);
    for (let x = -10; x <= w + 40; x += 40 * u) c.lineTo(x - t * 6 * u, gy - (40 + hr() * 70) * u);
    c.lineTo(w + 40, gy); c.closePath(); c.fill();
    c.fillStyle = '#3a4256';
    c.beginPath(); c.moveTo(-10, gy);
    for (let x = -10; x <= w + 40; x += 28 * u) c.lineTo(x - t * 12 * u, gy - (14 + hr() * 30) * u);
    c.lineTo(w + 40, gy); c.closePath(); c.fill();

    // the base dome on the right and its beacon
    const dx = w * (land ? 0.9 : 0.92), dr = (land ? 60 : 56) * u;
    c.fillStyle = '#dfe6f0'; c.strokeStyle = '#0b1020'; c.lineWidth = 3 * u;
    c.beginPath(); c.arc(dx, gy, dr, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#' + ORANGE.toString(16); c.fillRect(dx - dr, gy - dr * 0.32, dr * 2, dr * 0.14);
    c.fillStyle = '#9fd8ff'; c.beginPath(); c.arc(dx - dr * 0.35, gy - dr * 0.55, dr * 0.16, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#5a6578'; c.fillRect(dx - 2 * u, gy - dr - 26 * u, 4 * u, 26 * u);
    const blink = Math.sin(t * 6) > 0.2;
    c.fillStyle = blink ? '#ff5a3a' : '#7a2a20';
    c.beginPath(); c.arc(dx, gy - dr - 28 * u, 6 * u, 0, TAU); c.fill();
    if (blink) {
      const bg = c.createRadialGradient(dx, gy - dr - 28 * u, 0, dx, gy - dr - 28 * u, 30 * u);
      bg.addColorStop(0, 'rgba(255,90,58,0.6)'); bg.addColorStop(1, 'rgba(255,90,58,0)');
      c.fillStyle = bg; c.fillRect(dx - 30 * u, gy - dr - 58 * u, 60 * u, 60 * u);
    }

    // the ground: grey regolith with the crater and small pits
    c.beginPath(); c.moveTo(-10, h + 10);
    for (let x = -10; x <= w + 10; x += 6 * u) c.lineTo(x, ground(x));
    c.lineTo(w + 10, h + 10); c.closePath();
    const gg = c.createLinearGradient(0, gy - 20 * u, 0, h);
    gg.addColorStop(0, '#b8bcc8'); gg.addColorStop(0.25, '#8a909e'); gg.addColorStop(1, '#3e4352');
    c.fillStyle = gg; c.fill();
    c.strokeStyle = '#d8dce6'; c.lineWidth = 2 * u;
    c.beginPath();
    for (let x = -10; x <= w + 10; x += 6 * u) c.lineTo(x, ground(x));
    c.stroke();
    const pr = introRng(23);
    for (let i = 0; i < 14; i++) {
      const x = pr() * w, y = gy + (20 + pr() * (h - gy - 40)) , rx = (10 + pr() * 26) * u;
      if (x > crA - 20 * u && x < crB + 20 * u && y < gy + 60 * u) continue;
      c.fillStyle = 'rgba(40,44,58,0.35)'; c.beginPath(); c.ellipse(x, y, rx, rx * 0.3, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(230,234,242,0.25)'; c.beginPath(); c.ellipse(x, y + rx * 0.12, rx * 0.8, rx * 0.18, 0, 0, Math.PI); c.fill();
    }

    // a few boulders on the plain in front
    const rr = introRng(52);
    for (let i = 0; i < (land ? 4 : 6); i++) {
      const bx = (0.08 + 0.84 * rr()) * w, by = gy + 60 * u + rr() * Math.max(40 * u, h - gy - 260 * u);
      const br = (14 + rr() * 24) * u * (1 + (by - gy) / (300 * u) * 0.4);
      if (by > h - 150 * u) continue;
      c.fillStyle = 'rgba(20,22,32,0.35)'; c.beginPath(); c.ellipse(bx + br * 0.2, by + br * 0.35, br * 1.1, br * 0.3, 0, 0, TAU); c.fill();
      const bg2 = c.createLinearGradient(bx - br, by - br, bx + br, by + br);
      bg2.addColorStop(0, '#c8ccd6'); bg2.addColorStop(1, '#5a6070');
      c.fillStyle = bg2;
      c.beginPath(); c.moveTo(bx - br, by + br * 0.3); c.lineTo(bx - br * 0.7, by - br * 0.5); c.lineTo(bx + br * 0.1, by - br * 0.8);
      c.lineTo(bx + br * 0.9, by - br * 0.3); c.lineTo(bx + br, by + br * 0.3); c.closePath(); c.fill();
    }
    // the kicker ramp: brushed steel with a hazard band on its lip
    c.fillStyle = '#6a7484'; c.strokeStyle = '#0b1020'; c.lineWidth = 3 * u;
    c.beginPath(); c.moveTo(rampA, gy); c.lineTo(rampB, gy - rampH); c.lineTo(rampB, gy); c.closePath(); c.fill(); c.stroke();
    c.save();
    c.translate(rampA, gy); c.rotate(Math.atan2(-rampH, rampB - rampA));
    hazard(c, 0, -8 * u, Math.hypot(rampB - rampA, rampH), 8 * u, 8 * u);
    c.restore();

    // where the rover is: rolling in, up the ramp, a long floating arc over the crater, the landing
    const rampLen = rampB - rampA, slope = Math.atan2(rampH, rampLen);
    let x: number, y: number, ang = 0, spin = 0, squash = 0;
    if (t < LAUNCH) {
      const p = seg(t, ENTER, LAUNCH);
      x = lerp(-S, rampB, p * p * 0.35 + p * 0.65);
      if (x > rampA) { y = gy - ((x - rampA) / rampLen) * rampH; ang = -slope * Math.min(1, (x - rampA) / (S * 0.5)); } else y = ground(x);
      spin = x / (S * 0.15);
    } else if (t < LAND) {
      const p = seg(t, LAUNCH, LAND);
      x = lerp(rampB, landX, p);
      const H = (land ? 190 : 260) * u;
      y = lerp(gy - rampH, gy, p) - 4 * H * p * (1 - p);
      const dy = rampH - 4 * H * (1 - 2 * p), ddx = landX - rampB;
      ang = Math.max(-0.45, Math.min(0.4, Math.atan2(dy, ddx) * 0.6));
      spin = rampB / (S * 0.15) + (t - LAUNCH) * 9;
    } else {
      const p = E.out(seg(t, LAND, LAND + 1.4));
      x = lerp(landX, stopX, p) + Math.max(0, t - LAND - 1.4) * 8 * u;
      y = ground(x);
      const b = seg(t, LAND, LAND + 0.5);
      squash = Math.sin(b * Math.PI * 2) * (1 - b) * 8 * u;
      ang = Math.sin(b * Math.PI * 2) * (1 - b) * 0.12;
      spin = x / (S * 0.15);
    }

    // the crystal over the crater, taken at the top of the jump
    const kx = lerp(rampB, landX, 0.5), ky = gy - (land ? 190 : 260) * u + 4 * u - S * 0.45;
    const take = LAUNCH + (LAND - LAUNCH) * 0.5;
    if (t < take) {
      const bob = Math.sin(t * 3) * 6 * u;
      const cg = c.createRadialGradient(kx, ky + bob, 0, kx, ky + bob, 46 * u);
      cg.addColorStop(0, 'rgba(69,224,255,0.55)'); cg.addColorStop(1, 'rgba(69,224,255,0)');
      c.fillStyle = cg; c.fillRect(kx - 46 * u, ky + bob - 46 * u, 92 * u, 92 * u);
      crystal(c, kx, ky + bob, 20 * u * (1 + 0.06 * Math.sin(t * 5)));
    }
    const tp = seg(t, take, take + 0.6);
    if (tp > 0 && tp < 1) {
      c.strokeStyle = `rgba(150,240,255,${1 - tp})`; c.lineWidth = 4 * u * (1 - tp) + 1;
      c.beginPath(); c.arc(kx, ky, (20 + 80 * E.out(tp)) * u, 0, TAU); c.stroke();
      const r = introRng(14);
      c.fillStyle = `rgba(160,245,255,${1 - tp})`;
      for (let i = 0; i < 14; i++) {
        const a = r() * TAU, d = (30 + r() * 90) * u * E.out(tp), z = (3 + r() * 5) * u * (1 - tp);
        c.fillRect(kx + Math.cos(a) * d - z / 2, ky + Math.sin(a) * d - z / 2, z, z);
      }
    }

    // dust: a trail behind the wheels on the ground, a big puff on landing
    const dr2 = introRng(33);
    for (let i = 0; i < 26; i++) {
      const born = ENTER + dr2() * 3.8, life = 0.6 + dr2() * 0.6, q = t - born;
      if (q < 0 || q > life || (born > LAUNCH - 0.05 && born < LAND)) continue;
      // where the rover was when this puff was kicked up
      const bx = born < LAUNCH ? lerp(-S, rampB, seg(born, ENTER, LAUNCH)) : lerp(landX, stopX, E.out(seg(born, LAND, LAND + 1.4)));
      const f = q / life;
      c.fillStyle = `rgba(200,204,214,${0.45 * (1 - f)})`;
      c.beginPath(); c.arc(bx - S * 0.45 - q * 40 * u, ground(bx) - q * 30 * u, (6 + f * 18) * u, 0, TAU); c.fill();
    }
    const lp = seg(t, LAND, LAND + 1.1);
    if (lp > 0 && lp < 1) {
      const r = introRng(44);
      for (let i = 0; i < 22; i++) {
        const a = Math.PI + r() * Math.PI, v = (60 + r() * 160) * u;
        const px = landX + Math.cos(a) * v * lp * 1.4, py = gy + Math.sin(a) * v * lp * 0.7 + 30 * u * lp * lp;
        c.fillStyle = `rgba(210,214,224,${0.6 * (1 - lp)})`;
        c.beginPath(); c.arc(px, py, (8 + r() * 14) * u * (0.5 + lp), 0, TAU); c.fill();
      }
    }

    // the rover: a soft shadow on the ground, the body tilted with the jump, the wheels turning
    if (x > -S) {
      const shy = ground(x), hgt = Math.max(0, shy - y);
      c.fillStyle = `rgba(10,12,20,${0.35 * Math.max(0.2, 1 - hgt / (300 * u))})`;
      c.beginPath(); c.ellipse(x, shy + 2 * u, S * 0.55 * Math.max(0.4, 1 - hgt / (500 * u)), 6 * u, 0, 0, TAU); c.fill();
      c.save();
      c.translate(x, y - S * 0.09 + squash);
      c.rotate(ang);
      roverSide(c, 0, 0, S, ORANGE);
      // the spokes, turning
      c.strokeStyle = '#0b1020'; c.lineWidth = Math.max(1.5, S * 0.03);
      for (const wx of [-0.38, 0, 0.38]) {
        for (let k = 0; k < 2; k++) {
          const a = spin + k * Math.PI / 2;
          c.beginPath();
          c.moveTo(wx * S - Math.cos(a) * S * 0.13, -S * 0.06 - Math.sin(a) * S * 0.13);
          c.lineTo(wx * S + Math.cos(a) * S * 0.13, -S * 0.06 + Math.sin(a) * S * 0.13);
          c.stroke();
        }
      }
      // a headlight beam
      const hl = c.createLinearGradient(S * 0.55, 0, S * 1.4, 0);
      hl.addColorStop(0, 'rgba(255,240,190,0.45)'); hl.addColorStop(1, 'rgba(255,240,190,0)');
      c.fillStyle = hl;
      c.beginPath(); c.moveTo(S * 0.55, -S * 0.36); c.lineTo(S * 1.4, -S * 0.5); c.lineTo(S * 1.4, -S * 0.1); c.lineTo(S * 0.55, -S * 0.28); c.closePath(); c.fill();
      c.restore();
    }
  },
});
