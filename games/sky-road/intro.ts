// Sky Road's boot intro (src/core/intro-kit.ts `sceneIntro`): the road of floating blocks high
// over a sea of clouds on a sunny morning, seen from the chase camera. The red race car speeds
// up the lanes, swerves to snap up a line of spinning coins, leaps a gap in the road with the
// clouds far below and lands with a squash and a puff of dust.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const ROW = 1.6;                      // a block's length (m)
const NEAR = 0.7;                     // the camera's near cut (m)
const CAR_Z = 4;                      // the car ahead of the camera (m)
const CAM_H = 2.0;                    // the camera's height (m)
const JUMP = [2.1, 2.72];             // the leap over the gap
const COINS = [1.25, 1.42, 1.59];     // when the car takes each coin
const NAVY = '#0d2a55';

/** How far the road has rolled by time `t` (m): it speeds up as the car gets going. */
const travel = (t: number) => 12 * t + 4 * Math.max(0, t - 0.8) ** 2;
/** The car's lane position (m) through the swerve for the coins and back. */
const carX = (t: number) => lerp(0, 1.6, E.inOut(seg(t, 0.95, 1.25))) * (1 - E.inOut(seg(t, 1.7, 2.05)));
/** Its height in the jump (m). */
const carY = (t: number) => {
  const p = seg(t, JUMP[0], JUMP[1]);
  return p > 0 && p < 1 ? 4 * 1.35 * p * (1 - p) : 0;
};
// the gap: the rows under the middle of the jump
const GAP_ROW0 = Math.floor((travel((JUMP[0] + JUMP[1]) / 2) + CAR_Z) / ROW) - 1;
const isGap = (row: number) => row >= GAP_ROW0 && row < GAP_ROW0 + 4;
const coinRow = (when: number) => (travel(when) + CAR_Z) / ROW;

/** A puffy cloud: white discs over a blue-grey shade (no blur). */
function cloud(c: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number, alpha = 1): void {
  const r = introRng(seed);
  const puffs: [number, number, number][] = [];
  for (let i = 0; i < 6; i++) puffs.push([(i - 2.5) * 22 * s + (r() - 0.5) * 10 * s, -Math.sin((i + 0.5) / 6 * Math.PI) * 18 * s, (16 + r() * 14) * s]);
  c.globalAlpha = alpha;
  c.fillStyle = '#c6dcf4';
  c.beginPath(); for (const [px, py, rr] of puffs) { c.moveTo(x + px + rr, y + py + 4 * s); c.arc(x + px, y + py + 4 * s, rr, 0, Math.PI * 2); } c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath(); for (const [px, py, rr] of puffs) { c.moveTo(x + px + rr * 0.92, y + py - 1 * s); c.arc(x + px, y + py - 1 * s, rr * 0.92, 0, Math.PI * 2); } c.fill();
  c.globalAlpha = 1;
}

/** The red race car from behind, its rear axle centred at (0, 0), `k` px per metre, `sq` squash. */
function car(c: CanvasRenderingContext2D, k: number, sq: number, t: number): void {
  c.save();
  c.scale(1 + sq * 0.12, 1 - sq * 0.14);
  c.lineJoin = 'round';
  const W = 1.5 * k;
  // the tyres
  c.fillStyle = '#1b1f27';
  for (const sx of [-1, 1]) { c.beginPath(); c.roundRect(sx * W * 0.5 - (sx > 0 ? W * 0.2 : 0), -0.22 * k, W * 0.2, 0.36 * k, 0.06 * k); c.fill(); }
  // the body: wide at the hips, a tapered cabin
  const body = new Path2D();
  body.moveTo(-W * 0.48, 0.02 * k); body.lineTo(-W * 0.5, -0.3 * k); body.quadraticCurveTo(-W * 0.46, -0.44 * k, -W * 0.3, -0.46 * k);
  body.lineTo(-W * 0.22, -0.72 * k); body.quadraticCurveTo(0, -0.8 * k, W * 0.22, -0.72 * k); body.lineTo(W * 0.3, -0.46 * k);
  body.quadraticCurveTo(W * 0.46, -0.44 * k, W * 0.5, -0.3 * k); body.lineTo(W * 0.48, 0.02 * k); body.closePath();
  const g = c.createLinearGradient(0, -0.8 * k, 0, 0);
  g.addColorStop(0, '#ff7a5a'); g.addColorStop(0.5, '#e8302a'); g.addColorStop(1, '#9a1414');
  c.fillStyle = g; c.fill(body);
  c.strokeStyle = NAVY; c.lineWidth = Math.max(1.5, 0.04 * k); c.stroke(body);
  // the rear window, a white stripe, the tail lights, the spoiler
  c.fillStyle = '#2a4a6e';
  c.beginPath(); c.moveTo(-W * 0.19, -0.68 * k); c.quadraticCurveTo(0, -0.75 * k, W * 0.19, -0.68 * k); c.lineTo(W * 0.24, -0.5 * k); c.lineTo(-W * 0.24, -0.5 * k); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(-W * 0.12, -0.66 * k, W * 0.06, 0.12 * k);
  c.fillStyle = '#ffffff'; c.fillRect(-W * 0.06, -0.46 * k, W * 0.12, 0.46 * k);
  const glow = 0.75 + 0.25 * Math.sin(t * 6);
  c.fillStyle = `rgba(255,60,40,${glow})`;
  for (const sx of [-1, 1]) { c.beginPath(); c.roundRect(sx * W * 0.38 - W * 0.07, -0.33 * k, W * 0.14, 0.1 * k, 0.03 * k); c.fill(); }
  c.fillStyle = '#1b1f27';
  c.fillRect(-W * 0.44, -0.9 * k, W * 0.88, 0.07 * k);
  c.fillRect(-W * 0.3, -0.86 * k, 0.04 * k, 0.2 * k); c.fillRect(W * 0.3 - 0.04 * k, -0.86 * k, 0.04 * k, 0.2 * k);
  c.restore();
}

export const SKYROAD_INTRO = sceneIntro({
  background: '#3f8fe0',
  dimColor: '8,24,52',
  scene(c, t, w, h, u) {
    const tall = h > w * 1.4;
    const cx = w / 2;
    const hy = tall ? h * 0.47 : h * 0.28;                 // the horizon
    const F = w * (tall ? 0.85 : 0.6) * CAR_Z / 4.8;      // the lens: the road is this share of the width at the car
    // the sky: a morning gradient, the sun's glow, high clouds drifting
    const sky = c.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, '#2f7fe0'); sky.addColorStop(1, '#a8d8ff');
    c.fillStyle = sky; c.fillRect(-20, -20, w + 40, hy + 20);
    const sx = w * 0.78, sy = hy * 0.35;
    const sun = c.createRadialGradient(sx, sy, 10 * u, sx, sy, 260 * u);
    sun.addColorStop(0, 'rgba(255,246,190,0.95)'); sun.addColorStop(0.15, 'rgba(255,236,150,0.55)'); sun.addColorStop(1, 'rgba(255,236,150,0)');
    c.fillStyle = sun; c.fillRect(sx - 260 * u, sy - 260 * u, 520 * u, 520 * u);
    // the sea of clouds below the road, to the horizon
    const sea = c.createLinearGradient(0, hy, 0, h);
    sea.addColorStop(0, '#e6f2ff'); sea.addColorStop(0.4, '#bcd8f5'); sea.addColorStop(1, '#8fb8e8');
    c.fillStyle = sea; c.fillRect(-20, hy, w + 40, h - hy + 20);
    const camX = carX(t) * 0.55;
    const tr = travel(t);
    // cloud banks: a row on the horizon, then far ones drifting by
    const cr = introRng(4);
    for (let i = 0; i < 9; i++) cloud(c, ((cr() * w * 1.3 - t * 10 * u * (0.5 + cr())) % (w * 1.3) + w * 1.3) % (w * 1.3) - w * 0.15, hy + 4 * u, (0.8 + cr() * 0.8) * u, 10 + i);
    for (let i = 0; i < 4; i++) cloud(c, ((cr() * w + t * 14 * u) % (w + 300 * u)) - 150 * u, hy * (0.2 + cr() * 0.5), (0.7 + cr() * 0.6) * u, 30 + i, 0.85);
    // clouds below the road rushing toward the camera
    for (let i = 0; i < 14; i++) {
      const z0 = 6 + ((cr() * 70 - tr * 0.9) % 70 + 70) % 70;
      const X = (cr() < 0.5 ? -1 : 1) * (5 + cr() * 18);
      const Y = -6 - cr() * 6;
      const px = cx + (X - camX) * F / z0, py = hy + (CAM_H - Y) * F / z0;
      if (py > h + 80 * u) continue;
      cloud(c, px, py, Math.min(3, F / z0 / 30), 50 + i, Math.min(1, (70 - z0) / 20));
    }

    // the road: rows of blocks from far to near
    const P = (X: number, Y: number, Z: number) => ({ x: cx + (X - camX) * F / Z, y: hy + (CAM_H - Y) * F / Z });
    const first = Math.floor(tr / ROW) - 1, last = first + 48;
    for (let row = last; row >= first; row--) {
      if (isGap(row)) continue;
      let z0 = row * ROW - tr, z1 = z0 + ROW;
      if (z1 < NEAR) continue;
      z0 = Math.max(z0, NEAR);
      const fog = Math.min(1, Math.max(0, (z0 - 30) / 45));
      const a = P(-2.4, 0, z0), b = P(2.4, 0, z0), cc = P(2.4, 0, z1), d = P(-2.4, 0, z1);
      // the block's front face when the row before it is missing (or it is the gap's far edge)
      if (isGap(row - 1)) {
        const a2 = P(-2.4, -1.1, z0), b2 = P(2.4, -1.1, z0);
        c.fillStyle = '#8a5a35'; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(b2.x, b2.y); c.lineTo(a2.x, a2.y); c.closePath(); c.fill();
        c.fillStyle = '#5ab84a'; c.fillRect(a.x, a.y, b.x - a.x, Math.max(2, 0.12 * F / z0));
      }
      // the top: asphalt, a shade on alternate rows
      c.fillStyle = row % 2 ? '#353c48' : '#2e3440';
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(cc.x, cc.y); c.lineTo(d.x, d.y); c.closePath(); c.fill();
      // the grass kerbs and the lane dashes
      c.fillStyle = '#5ab84a';
      for (const e of [-2.4, 2.25]) {
        const p0 = P(e, 0, z0), p1 = P(e + 0.15, 0, z0), p2 = P(e + 0.15, 0, z1), p3 = P(e, 0, z1);
        c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.lineTo(p2.x, p2.y); c.lineTo(p3.x, p3.y); c.closePath(); c.fill();
      }
      if (row % 2 === 0) {
        c.fillStyle = '#ffffff';
        for (const e of [-0.8, 0.8]) {
          const p0 = P(e - 0.05, 0, z0), p1 = P(e + 0.05, 0, z0), p2 = P(e + 0.05, 0, z1), p3 = P(e - 0.05, 0, z1);
          c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.lineTo(p2.x, p2.y); c.lineTo(p3.x, p3.y); c.closePath(); c.fill();
        }
      }
      // a block seam
      c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      if (fog > 0) {
        c.fillStyle = `rgba(214,234,255,${fog})`;
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(cc.x, cc.y); c.lineTo(d.x, d.y); c.closePath(); c.fill();
      }
      // a crate now and then on the left lane, a coin line on the right
      if (row % 9 === 4 && !isGap(row + 1) && row < GAP_ROW0 - 6 && z0 > 7) {
        const zc = z0 + 0.8, k = F / zc, p = P(-1.6, 0, zc), cs = 1.1 * k;
        c.fillStyle = '#c98a4a'; c.fillRect(p.x - cs / 2, p.y - cs, cs, cs);
        c.strokeStyle = '#6a4020'; c.lineWidth = Math.max(1, 0.08 * k); c.strokeRect(p.x - cs / 2, p.y - cs, cs, cs);
        c.beginPath(); c.moveTo(p.x - cs / 2, p.y - cs); c.lineTo(p.x + cs / 2, p.y); c.stroke();
      }
    }
    // the coins: spinning gold discs on the right lane, taken as the car passes
    for (const when of COINS) {
      const z = coinRow(when) * ROW - tr;
      if (t >= when || z < NEAR || z > 60) continue;
      const k = F / z, p = P(1.6, 0.7 + 0.1 * Math.sin(t * 5 + when * 9), z);
      const spin = Math.abs(Math.cos(t * 6 + when * 7));
      c.fillStyle = '#b07a10'; c.beginPath(); c.ellipse(p.x, p.y, 0.42 * k * spin + 1, 0.42 * k, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffd23f'; c.beginPath(); c.ellipse(p.x, p.y, 0.34 * k * spin + 0.5, 0.34 * k, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff3b0'; c.beginPath(); c.ellipse(p.x - 0.1 * k * spin, p.y - 0.1 * k, 0.08 * k * spin + 0.3, 0.12 * k, 0, 0, Math.PI * 2); c.fill();
    }

    // the car: its shadow on the road (none over the gap), then the car with a squash on landing
    const k = F / CAR_Z;
    const X = carX(t), Y = carY(t);
    const ground = P(X, 0, CAR_Z);
    const overGap = isGap(Math.floor((tr + CAR_Z) / ROW));
    if (!overGap) {
      c.fillStyle = `rgba(0,0,0,${0.35 / (1 + Y)})`;
      c.beginPath(); c.ellipse(ground.x, ground.y, 0.85 * k / (1 + Y * 0.3), 0.18 * k / (1 + Y * 0.3), 0, 0, Math.PI * 2); c.fill();
    }
    const land = seg(t, JUMP[1], JUMP[1] + 0.25);
    const sq = land > 0 && land < 1 ? Math.sin(land * Math.PI) : 0;
    const enter = E.out(seg(t, 0, 0.9));
    const pos = P(X, Y, CAR_Z);
    c.save();
    c.translate(pos.x, pos.y + (1 - enter) * 120 * u + Math.sin(t * 30) * 0.6 * u);
    c.rotate((carX(t + 0.05) - carX(t - 0.05)) * 0.12);
    car(c, k, sq, t);
    c.restore();
    // speed streaks at the sides once it is flying along
    const sp = seg(t, 0.9, 1.6);
    if (sp > 0) {
      c.strokeStyle = `rgba(255,255,255,${0.5 * sp})`; c.lineWidth = 2 * u;
      const r = introRng(12);
      for (let i = 0; i < 10; i++) {
        const side = i % 2 ? 1 : -1, ph = (t * (1.6 + r()) + r()) % 1;
        const x = cx + side * (w * 0.3 + r() * w * 0.2) * (0.6 + ph), y = hy + (h - hy) * (0.2 + r() * 0.5) * (0.6 + ph);
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + side * 40 * u * ph, y + 26 * u * ph); c.stroke();
      }
    }
    // the coins' sparkles at the car
    for (const when of COINS) {
      const a = seg(t, when, when + 0.4);
      if (a <= 0 || a >= 1) continue;
      const p = P(X, 0.8, CAR_Z);
      c.fillStyle = `rgba(255,230,120,${1 - a})`;
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + when * 5, rr = (20 + 70 * a) * u;
        const x = p.x + Math.cos(ang) * rr, y = p.y - 30 * u * a + Math.sin(ang) * rr * 0.6, s = 6 * u * (1 - a);
        c.beginPath(); c.moveTo(x, y - s * 2); c.lineTo(x + s * 0.5, y); c.lineTo(x, y + s * 2); c.lineTo(x - s * 0.5, y); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(x - s * 2, y); c.lineTo(x, y + s * 0.5); c.lineTo(x + s * 2, y); c.lineTo(x, y - s * 0.5); c.closePath(); c.fill();
      }
    }
    // the landing's dust puffs and flash
    if (land > 0 && land < 1) {
      c.fillStyle = `rgba(255,255,255,${0.75 * (1 - land)})`;
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        c.beginPath(); c.arc(ground.x + s * (0.8 + i * 0.3 + land * 0.9) * k, ground.y - (0.05 + i * 0.08) * k, (0.16 + 0.2 * land) * k, 0, Math.PI * 2); c.fill();
      }
    }
  },
});
