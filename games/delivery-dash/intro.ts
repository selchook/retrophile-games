// Delivery Dash's boot intro (src/core/intro-kit.ts `sceneIntro`): a toy town street in warm
// late-afternoon light. The orange van zips in with speed lines, brakes by the house with the
// glowing drop beacon, tosses a taped parcel onto the doorstep, the door lights up and tip coins
// pop; then the van zooms off in a puff of smoke and the Delivery Dash logo lands. Canvas only.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const ORANGE = '#ff8a1a', INK = '#3a2410', YELLOW = '#ffd23f';
const ARRIVE0 = 0.95, ARRIVE1 = 1.62;   // the van drives in and brakes
const TOSS0 = 1.78, TOSS1 = 2.2;        // the parcel's arc to the doorstep
const LEAVE = 2.62;                     // the van zooms off

function house(c: CanvasRenderingContext2D, x: number, base: number, s: number, body: string, roof: string, door: string, lit: number): void {
  const w = 150 * s, h = 120 * s;
  c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(x - w / 2 + 6 * s, base - h + 6 * s, w, h);
  c.fillStyle = body; c.beginPath(); c.roundRect(x - w / 2, base - h, w, h, 8 * s); c.fill();
  c.strokeStyle = INK; c.lineWidth = 3 * s; c.stroke();
  c.fillStyle = roof;
  c.beginPath(); c.moveTo(x - w * 0.62, base - h + 6 * s); c.lineTo(x, base - h - 70 * s); c.lineTo(x + w * 0.62, base - h + 6 * s); c.closePath(); c.fill(); c.stroke();
  // windows with a warm glow
  for (const dx of [-0.3, 0.3]) {
    c.fillStyle = '#ffe9a8'; c.beginPath(); c.roundRect(x + dx * w - 17 * s, base - h + 22 * s, 34 * s, 30 * s, 5 * s); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x + dx * w, base - h + 22 * s); c.lineTo(x + dx * w, base - h + 52 * s); c.stroke();
  }
  // the door; the drop house's door lights up when the parcel lands
  c.fillStyle = door; c.beginPath(); c.roundRect(x - 20 * s, base - 62 * s, 40 * s, 62 * s, [14 * s, 14 * s, 0, 0]); c.fill(); c.stroke();
  if (lit > 0) {
    c.fillStyle = `rgba(255,236,150,${0.85 * lit})`;
    c.beginPath(); c.roundRect(x - 16 * s, base - 58 * s, 32 * s, 58 * s, [12 * s, 12 * s, 0, 0]); c.fill();
  }
  c.fillStyle = YELLOW; c.beginPath(); c.arc(x + 11 * s, base - 30 * s, 3 * s, 0, Math.PI * 2); c.fill();
}

function parcel(c: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number): void {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.fillStyle = '#c99158'; c.strokeStyle = INK; c.lineWidth = 3 * s; c.lineJoin = 'round';
  c.beginPath(); c.roundRect(-24 * s, -20 * s, 48 * s, 40 * s, 4 * s); c.fill(); c.stroke();
  c.fillStyle = '#e8c48a'; c.fillRect(-6 * s, -20 * s, 12 * s, 40 * s);
  c.fillStyle = '#fbf6ea'; c.fillRect(-20 * s, 2 * s, 12 * s, 12 * s);
  c.fillStyle = ORANGE; c.fillRect(-20 * s, 2 * s, 12 * s, 3 * s);
  c.restore();
}

function van(c: CanvasRenderingContext2D, x: number, ground: number, s: number, tilt: number, spin: number, doorOpen: number): void {
  c.save(); c.translate(x, ground);
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(0, 4 * s, 120 * s, 12 * s, 0, 0, Math.PI * 2); c.fill();
  c.save(); c.translate(0, -30 * s); c.rotate(tilt);
  c.strokeStyle = INK; c.lineWidth = 4 * s; c.lineJoin = 'round';
  // the body: a tall box at the back, the cab in front (facing right)
  c.fillStyle = ORANGE;
  c.beginPath(); c.moveTo(-110 * s, 0); c.lineTo(-110 * s, -104 * s); c.lineTo(40 * s, -104 * s); c.lineTo(52 * s, -80 * s);
  c.lineTo(92 * s, -64 * s); c.quadraticCurveTo(110 * s, -58 * s, 110 * s, -36 * s); c.lineTo(110 * s, 0); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(-104 * s, -98 * s, 140 * s, 12 * s);
  c.fillStyle = '#d9661a'; c.fillRect(-110 * s, -20 * s, 220 * s, 20 * s);
  // the windscreen and the side window
  c.fillStyle = '#9fdcff';
  c.beginPath(); c.moveTo(46 * s, -76 * s); c.lineTo(86 * s, -60 * s); c.lineTo(86 * s, -40 * s); c.lineTo(46 * s, -40 * s); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.moveTo(52 * s, -72 * s); c.lineTo(60 * s, -69 * s); c.lineTo(52 * s, -48 * s); c.closePath(); c.fill();
  // the parcel badge on the box: a little winged parcel in a white circle
  c.fillStyle = '#fbf6ea'; c.beginPath(); c.arc(-36 * s, -56 * s, 30 * s, 0, Math.PI * 2); c.fill(); c.stroke();
  parcel(c, -36 * s, -56 * s, 0.6 * s, -0.12);
  c.fillStyle = '#ffffff';
  for (const d of [-1, 1]) { c.beginPath(); c.ellipse(-36 * s + d * 26 * s, -66 * s, 12 * s, 5 * s, d * -0.4, 0, Math.PI * 2); c.fill(); }
  // the back door swings open for the toss
  if (doorOpen > 0) {
    c.fillStyle = '#e07414';
    c.beginPath(); c.rect(-110 * s - 34 * s * doorOpen, -100 * s, 34 * s * doorOpen, 96 * s); c.fill(); c.stroke();
  }
  // lights
  c.fillStyle = YELLOW; c.beginPath(); c.roundRect(100 * s, -36 * s, 10 * s, 12 * s, 3 * s); c.fill();
  c.fillStyle = '#e8433a'; c.fillRect(-110 * s, -40 * s, 6 * s, 14 * s);
  c.restore();
  // the wheels, turning
  for (const wx of [-66, 66]) {
    c.save(); c.translate(wx * s, -14 * s); c.rotate(spin);
    c.fillStyle = '#2a2a30'; c.beginPath(); c.arc(0, 0, 22 * s, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#c0c6cc'; c.beginPath(); c.arc(0, 0, 10 * s, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#7a8088'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(-10 * s, 0); c.lineTo(10 * s, 0); c.moveTo(0, -10 * s); c.lineTo(0, 10 * s); c.stroke();
    c.restore();
  }
  c.restore();
}

function coin(c: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number): void {
  const sx = Math.max(0.15, Math.abs(Math.cos(spin)));
  c.save(); c.translate(x, y); c.scale(sx, 1);
  c.fillStyle = '#b8860b'; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = YELLOW; c.beginPath(); c.arc(0, 0, r * 0.82, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff1a0'; c.beginPath(); c.arc(-r * 0.25, -r * 0.25, r * 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
}

export const DELIVERY_INTRO = sceneIntro({
  background: '#3a2410',
  dimColor: '28,16,6',
  scene(c, t, w, h, u) {
    const land = w > h, cx = w / 2, k = land ? 1.3 : 1.65;
    const road0 = h * (land ? 0.6 : 0.62), roadH = (land ? 110 : 120) * u * k;
    // the sky: warm late afternoon, a big sun, soft clouds, the town's far skyline
    const sky = c.createLinearGradient(0, 0, 0, road0);
    sky.addColorStop(0, '#ff9a3d'); sky.addColorStop(1, '#ffe3a0');
    c.fillStyle = sky; c.fillRect(-20, -20, w + 40, road0 + 20);
    c.fillStyle = 'rgba(255,250,220,0.9)'; c.beginPath(); c.arc(cx + (land ? 330 : 170) * u, road0 * 0.32, 60 * u * k, 0, Math.PI * 2); c.fill();
    const r0 = introRng(3);
    c.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 4; i++) {
      const x = ((r0() * w + t * 14 * u * (1 + i * 0.4)) % (w + 200 * u)) - 100 * u, y = road0 * (0.12 + r0() * 0.3), s = (24 + r0() * 16) * u * k;
      c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.arc(x + s, y + s * 0.2, s * 0.8, 0, Math.PI * 2); c.arc(x - s, y + s * 0.25, s * 0.7, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = 'rgba(160,80,40,0.35)';
    for (let x = -20 * u, i = 0; x < w; i++) {
      const bw = (50 + r0() * 50) * u, bh = (60 + r0() * 110) * u * k;
      c.fillRect(x, road0 - 150 * u * k - bh * 0.6, bw, bh + 150 * u * k);
      x += bw + 8 * u;
    }
    // the sidewalk and the houses along it; the middle one is the drop
    const walk = road0 - 4 * u;
    c.fillStyle = '#e0cfb0'; c.fillRect(-20, walk - 24 * u, w + 40, 28 * u);
    c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(-20, walk, w + 40, 4 * u);
    const hs = 0.95 * u * k, gap = 190 * u * k;
    const dropX = land ? cx + 40 * u : cx - 90 * u;
    const homes = land ? [-3, -2, -1, 0, 1, 2] : [-1, 0, 1];
    const cols = [['#8fd3ff', '#3e6fb0', '#6a4426'], ['#ffd1e0', '#c8402e', '#4f9a3a'], ['#c8f0b0', '#6a4426', '#c8402e'], ['#fff0c0', '#5b2a86', '#3e6fb0'], ['#ffcfa0', '#3e6fb0', '#6a4426'], ['#d9c8ff', '#c8402e', '#4f9a3a']];
    const lit = E.out(seg(t, TOSS1, TOSS1 + 0.2));
    homes.forEach((n, i) => {
      const [b, r, d] = cols[(i + 1) % cols.length];
      house(c, dropX + n * gap, walk - 24 * u, hs, b, r, d, n === 0 ? lit : 0);
    });
    // the drop beacon: a glowing ring on the doorstep and a bouncing arrow over it
    const doorY = walk - 24 * u;
    const beacon = 1 - seg(t, TOSS1 + 0.1, TOSS1 + 0.5);
    if (beacon > 0) {
      const pulse = (t * 1.6) % 1;
      c.strokeStyle = `rgba(80,255,140,${(1 - pulse) * beacon})`; c.lineWidth = 5 * u;
      c.beginPath(); c.ellipse(dropX, doorY + 10 * u, (40 + 50 * pulse) * u * k, (12 + 14 * pulse) * u * k, 0, 0, Math.PI * 2); c.stroke();
      const ay = doorY - 170 * u * k + Math.sin(t * 6) * 10 * u;
      c.fillStyle = `rgba(80,255,140,${beacon})`; c.strokeStyle = INK; c.lineWidth = 3 * u;
      c.beginPath(); c.moveTo(dropX - 20 * u * k, ay); c.lineTo(dropX + 20 * u * k, ay); c.lineTo(dropX + 20 * u * k, ay + 20 * u * k);
      c.lineTo(dropX + 34 * u * k, ay + 20 * u * k); c.lineTo(dropX, ay + 50 * u * k); c.lineTo(dropX - 34 * u * k, ay + 20 * u * k); c.lineTo(dropX - 20 * u * k, ay + 20 * u * k); c.closePath();
      c.globalAlpha = beacon; c.fill(); c.stroke(); c.globalAlpha = 1;
    }
    // the road with its lane dashes and the kerb
    c.fillStyle = '#4a4a52'; c.fillRect(-20, road0, w + 40, roadH);
    c.fillStyle = '#c0c6cc'; c.fillRect(-20, road0, w + 40, 8 * u);
    c.fillStyle = '#5a5a62'; c.fillRect(-20, road0 + roadH - 10 * u, w + 40, 10 * u);
    c.fillStyle = '#ffffff';
    for (let x = 0; x < w + 80 * u; x += 110 * u) c.fillRect(x, road0 + roadH * 0.62, 60 * u, 7 * u);
    c.fillStyle = '#6c9a4a'; c.fillRect(-20, road0 + roadH, w + 40, h);
    // the near sidewalk and a hedge with flowers along it
    const near = road0 + roadH;
    c.fillStyle = '#e0cfb0'; c.fillRect(-20, near, w + 40, 22 * u * k);
    c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(-20, near, w + 40, 4 * u);
    const br = introRng(27);
    for (let x = -30 * u; x < w + 30 * u; x += 46 * u * k) {
      const r = (26 + br() * 12) * u * k, y = near + 22 * u * k + r * 0.9;
      c.fillStyle = '#3f8a3a'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#58a84a'; c.beginPath(); c.arc(x - r * 0.25, y - r * 0.3, r * 0.6, 0, Math.PI * 2); c.fill();
      c.fillStyle = ['#ff8fb8', '#ffd23f', '#ffffff'][Math.floor(br() * 3)];
      c.beginPath(); c.arc(x + r * 0.3, y - r * 0.4, 4 * u * k, 0, Math.PI * 2); c.fill();
    }
    // traffic cones at the kerb
    for (const fx of land ? [0.08, 0.92] : [0.08, 0.92]) {
      const x = w * fx, y = road0 + 6 * u, s = u * k;
      c.fillStyle = ORANGE; c.strokeStyle = INK; c.lineWidth = 2.5 * s;
      c.beginPath(); c.moveTo(x - 6 * s, y - 44 * s); c.lineTo(x + 6 * s, y - 44 * s); c.lineTo(x + 16 * s, y); c.lineTo(x - 16 * s, y); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#ffffff'; c.fillRect(x - 9 * s, y - 26 * s, 18 * s, 7 * s);
    }

    // the van: drives in, brakes (nose dips), tosses the parcel, zooms off
    const vs = 0.85 * u * k, ground = road0 + roadH * 0.5;
    const stopX = Math.min(dropX + 150 * u * k, w - 135 * vs);
    const inP = E.out(seg(t, ARRIVE0, ARRIVE1)), outP = seg(t, LEAVE, LEAVE + 0.6);
    const vx = t < LEAVE ? lerp(-260 * u * k, stopX, inP) : stopX + (w + 400 * u) * outP * outP;
    const brake = Math.sin(Math.PI * seg(t, ARRIVE1 - 0.15, ARRIVE1 + 0.25));
    const launch = Math.sin(Math.PI * seg(t, LEAVE - 0.05, LEAVE + 0.3));
    const tilt = brake * 0.06 - launch * 0.05;
    const spin = (vx / (22 * vs));
    // speed lines and smoke puffs behind it while it moves fast
    const fast = Math.max(1 - inP, outP > 0 ? 1 : 0) * (t > ARRIVE0 ? 1 : 0);
    if (fast > 0.05 && vx < w + 200 * u) {
      c.strokeStyle = `rgba(255,255,255,${0.8 * Math.min(1, fast * 1.5)})`; c.lineCap = 'round';
      for (const [dy, len] of [[-90, 120], [-60, 170], [-30, 110], [-110, 80]]) {
        c.lineWidth = 4 * u;
        c.beginPath(); c.moveTo(vx - 120 * vs, ground + dy * vs); c.lineTo(vx - (120 + len) * vs, ground + dy * vs); c.stroke();
      }
    }
    for (let i = 0; i < 6; i++) {
      const t0 = LEAVE + i * 0.06, q = seg(t, t0, t0 + 0.7);
      if (q <= 0 || q >= 1) continue;
      const px = stopX + (w + 400 * u) * Math.pow(seg(t0, LEAVE, LEAVE + 0.6), 2) - 110 * vs;
      c.fillStyle = `rgba(240,240,240,${0.7 * (1 - q)})`;
      c.beginPath(); c.arc(px - q * 40 * u, ground - 10 * u - q * 30 * u, (10 + q * 26) * u * k, 0, Math.PI * 2); c.fill();
    }
    const door = Math.sin(Math.PI * seg(t, TOSS0 - 0.15, TOSS1 + 0.1));
    van(c, vx, ground, vs, tilt, spin, door);
    // the parcel's arc from the van's back door to the doorstep
    const toss = seg(t, TOSS0, TOSS1);
    if (toss > 0) {
      const sx = stopX - 110 * vs, sy = ground - 70 * vs;
      const land0 = seg(t, TOSS1, TOSS1 + 0.2);
      const px = lerp(sx, dropX + 30 * u * k, E.inOut(toss)), py = lerp(sy, doorY - 18 * u * k, toss) - Math.sin(Math.PI * toss) * 150 * u * k;
      const sq = 1 - 0.2 * Math.sin(Math.PI * land0);
      c.save(); c.translate(px, py + (1 - sq) * 20 * u); c.scale(1 + (1 - sq), sq);
      parcel(c, 0, 0, u * k, toss < 1 ? -toss * Math.PI * 2 : 0);
      c.restore();
    }
    // the drop: a star burst at the door and tip coins popping up
    const s = t - TOSS1;
    if (s > 0) {
      const ring = seg(t, TOSS1, TOSS1 + 0.5);
      if (ring < 1) {
        c.strokeStyle = `rgba(255,210,63,${1 - ring})`; c.lineWidth = 6 * u * (1 - ring) + 1;
        c.beginPath(); c.arc(dropX + 30 * u * k, doorY - 20 * u, 110 * u * k * E.out(ring), 0, Math.PI * 2); c.stroke();
      }
      for (let i = 0; i < 4; i++) {
        const t0 = TOSS1 + 0.05 + i * 0.07, q = seg(t, t0, t0 + 0.8);
        if (q <= 0 || q >= 1) continue;
        const x = dropX + (i - 1.5) * 44 * u * k, y = doorY - 60 * u * k - Math.sin(Math.PI * Math.min(1, q * 1.6) / 2) * 150 * u * k;
        c.globalAlpha = 1 - seg(q, 0.7, 1);
        coin(c, x, y, 16 * u * k, t * 10 + i);
        c.globalAlpha = 1;
      }
      const r = introRng(19);
      for (let i = 0; i < 16; i++) {
        const a = -Math.PI * r(), v = (150 + r() * 260) * u, life = 0.6 + r() * 0.5;
        if (s > life) continue;
        c.globalAlpha = 1 - s / life;
        c.fillStyle = i % 2 ? YELLOW : '#ffffff';
        c.beginPath(); c.arc(dropX + 30 * u * k + Math.cos(a) * v * s, doorY - 20 * u + Math.sin(a) * v * s + 200 * u * s * s, 5 * u, 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;
    }
  },
});
