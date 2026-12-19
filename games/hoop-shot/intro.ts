// Hoop Shot's boot intro (src/core/intro-kit.ts `sceneIntro`): the arena on a three-point night,
// seen from the shooter's spot. Spotlights sweep the stands, the ball rises from the foot of the
// screen, catches fire on its arc and drops clean through the rim: the net snaps, the crowd's
// cameras flash and gold sparks burst; then the Hoop Shot logo lands. The theme's ball, painted once.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

// the theme's basketball (theme.ts `basketball`) without its blurred shadow, painted once at a
// fixed size and scaled, so no frame pays for a blur
const BALL_R = 90;
let ballCanvas: { dpr: number; cv: HTMLCanvasElement } | null = null;
function ballSprite(dpr: number): HTMLCanvasElement {
  if (ballCanvas?.dpr === dpr) return ballCanvas.cv;
  const cv = document.createElement('canvas');
  cv.width = cv.height = Math.ceil(BALL_R * 2 * dpr) + 4;
  const c = cv.getContext('2d')!;
  c.scale(dpr, dpr);
  const x = BALL_R + 1, y = BALL_R + 1, r = BALL_R;
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffb070'); g.addColorStop(0.55, '#f26b1d'); g.addColorStop(1, '#9a3a08');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.save();
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
  c.strokeStyle = '#2a1408'; c.lineWidth = r * 0.08; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.stroke();
  c.beginPath(); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke();
  c.beginPath(); c.ellipse(x - r * 1.05, y, r * 0.62, r * 1.05, 0, -Math.PI / 2, Math.PI / 2); c.stroke();
  c.beginPath(); c.ellipse(x + r * 1.05, y, r * 0.62, r * 1.05, 0, Math.PI / 2, Math.PI * 1.5); c.stroke();
  c.restore();
  c.strokeStyle = 'rgba(40,16,4,0.8)'; c.lineWidth = r * 0.06;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
  ballCanvas = { dpr, cv };
  return cv;
}
const RELEASE = 1.1, APEX = 1.72, RIM = 2.18;

// the still arena (stands, crowd, ad boards, the court), painted once per size
let arena: { key: string; cv: HTMLCanvasElement } | null = null;
function arenaLayer(w: number, h: number, u: number, dpr: number, hy: number): HTMLCanvasElement {
  const key = `${Math.round(w)}|${Math.round(h)}|${dpr}`;
  if (arena?.key === key) return arena.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * dpr); cv.height = Math.ceil(h * dpr);
  const c = cv.getContext('2d')!;
  c.scale(dpr, dpr);
  const cx = w / 2, horizon = h * 0.6;
  const sky = c.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#0b0818'); sky.addColorStop(1, '#2a2140');
  c.fillStyle = sky; c.fillRect(0, 0, w, horizon + 2);
  // the stands: tiers with a crowd of round heads
  const r = introRng(5);
  const cols = [0xb0322a, 0xc9c3d6, 0x2d5cb8, 0xc9a23a, 0x5e4aa8, 0x3a2f55, 0x45365e, 0x52466e];
  for (let y = horizon * 0.25, row = 0; y < horizon - 40 * u; y += 26 * u, row++) {
    c.fillStyle = row % 2 ? '#2a2140' : '#30264a';
    c.fillRect(0, y, w, 26 * u);
    for (let x = (row % 2) * 9 * u; x < w; x += 18 * u) {
      const col = cols[Math.floor(r() * cols.length)];
      c.fillStyle = `rgba(${(col >> 16) & 255},${(col >> 8) & 255},${col & 255},${0.55 + 0.35 * (y / horizon)})`;
      c.beginPath(); c.arc(x + r() * 4 * u, y + 9 * u, 6.5 * u, 0, Math.PI * 2); c.fill();
    }
  }
  // the ad boards along the baseline
  const ads = ['#ec3013', '#3ee6ff', '#ffd23f', '#5dff7a', '#ff4fa3'];
  const bw = 150 * u;
  for (let x = -((w / 2) % bw), i = 0; x < w; x += bw, i++) {
    c.fillStyle = i % 2 ? '#141022' : ads[(i >> 1) % ads.length];
    c.fillRect(x, horizon - 40 * u, bw, 40 * u);
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x, horizon - 40 * u, bw, 6 * u);
  }
  // the court: maple boards running to the hoop, the red key, the lines
  const floor = c.createLinearGradient(0, horizon, 0, h);
  floor.addColorStop(0, '#b9823f'); floor.addColorStop(1, '#e0a865');
  c.fillStyle = floor; c.fillRect(0, horizon, w, h - horizon);
  c.strokeStyle = 'rgba(120,70,30,0.35)'; c.lineWidth = 1.5 * u;
  for (let k = -14; k <= 14; k++) {
    c.beginPath(); c.moveTo(cx + k * 34 * u, horizon); c.lineTo(cx + k * 34 * u * 5, h); c.stroke();
  }
  const kw0 = 120 * u, kw1 = 420 * u, ky1 = Math.min(h, horizon + (h - horizon) * 0.75);
  c.fillStyle = '#b0322a';
  c.beginPath(); c.moveTo(cx - kw0, horizon); c.lineTo(cx + kw0, horizon); c.lineTo(cx + kw1, ky1); c.lineTo(cx - kw1, ky1); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(246,240,230,0.92)'; c.lineWidth = 4 * u; c.stroke();
  c.beginPath(); c.ellipse(cx, ky1, kw1, (h - horizon) * 0.16, 0, Math.PI, 0, true); c.stroke();
  // the pole and its padded base behind the basket
  c.fillStyle = '#6c7180'; c.fillRect(cx - 10 * u, hy, 20 * u, horizon - hy);
  c.fillStyle = '#2d6cdf'; c.fillRect(cx - 46 * u, horizon - 46 * u, 92 * u, 50 * u);
  c.fillStyle = '#1f4fae'; c.fillRect(cx - 46 * u, horizon - 46 * u, 92 * u, 10 * u);
  // a vignette
  const vg = c.createRadialGradient(cx, h * 0.45, Math.min(w, h) * 0.3, cx, h * 0.45, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  c.fillStyle = vg; c.fillRect(0, 0, w, h);
  arena = { key, cv };
  return cv;
}

export const HOOP_INTRO = sceneIntro({
  background: '#0b0818',
  dimColor: '10,6,18',
  scene(c, t, w, h, u, kit) {
    const land = w > h, cx = w / 2;
    const k = land ? 1.2 : 1.25;                       // the basket's scale
    const hy = h * (land ? 0.4 : 0.3);                  // the rim's height
    const apexY = hy - (land ? 180 : 240) * u * k;      // the top of the ball's arc
    const floorY = h * 0.6 + 40 * u * k;                // where it bounces after the basket
    c.drawImage(arenaLayer(w, h, u, kit.dpr, hy), 0, 0, w, h);
    // two spotlights sweeping the stands
    for (const s of [-1, 1]) {
      const a = s * (0.35 + 0.25 * Math.sin(t * 1.3 + s));
      const len = h * 0.9;
      c.save();
      c.translate(cx + s * w * 0.42, -10 * u); c.rotate(a);
      const g = c.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, 'rgba(255,243,200,0.22)'); g.addColorStop(1, 'rgba(255,243,200,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(-10 * u, 0); c.lineTo(10 * u, 0); c.lineTo(110 * u, len); c.lineTo(-110 * u, len); c.closePath(); c.fill();
      c.restore();
    }
    // the crowd's cameras flash after the basket
    const fr = introRng(31);
    for (let i = 0; i < 16; i++) {
      const at = RIM + 0.1 + fr() * 1.6, x = fr() * w, y = h * (0.15 + fr() * 0.38);
      const f = 1 - seg(t, at, at + 0.18);
      if (t < at || f <= 0) continue;
      c.fillStyle = `rgba(255,255,255,${f})`;
      c.beginPath(); c.arc(x, y, 7 * u * f + 2, 0, Math.PI * 2); c.fill();
    }

    // the backboard: a glass sheet with a white frame and the red shooter's square
    const bw = 300 * u * k, bh = 180 * u * k, by = hy - bh * 0.78;
    c.fillStyle = 'rgba(207,230,255,0.28)'; c.fillRect(cx - bw / 2, by, bw, bh);
    c.strokeStyle = '#ffffff'; c.lineWidth = 7 * u * k; c.strokeRect(cx - bw / 2, by, bw, bh);
    c.strokeStyle = '#ec3013'; c.lineWidth = 5 * u * k; c.strokeRect(cx - 60 * u * k, hy - 74 * u * k, 120 * u * k, 74 * u * k);
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.beginPath(); c.moveTo(cx - bw / 2 + 20 * u, by + 8 * u); c.lineTo(cx - bw / 2 + 70 * u, by + 8 * u); c.lineTo(cx - bw / 2 + 30 * u, by + bh - 8 * u); c.lineTo(cx - bw / 2 - 20 * u + 20 * u, by + bh - 8 * u); c.fill();

    const rr = 62 * u * k, re = 15 * u * k;            // the rim's half width and depth
    // the ball's path: from the shooter's hands up to the apex and down through the rim
    const br0 = 66 * u * k, br1 = 40 * u * k;
    const up = seg(t, RELEASE, APEX), down = seg(t, APEX, RIM), out = seg(t, RIM, RIM + 0.35);
    let bx = cx + 90 * u, byy = h + br0 * 1.4, brr = br0;
    if (t >= RELEASE) {
      if (t < APEX) {
        const e = E.out(up);
        bx = lerp(cx + 90 * u * k, cx + 18 * u * k, e); byy = lerp(h + br0, apexY, e); brr = lerp(br0, br1 * 1.05, e);
      } else if (t < RIM) {
        const e = down * down;
        bx = lerp(cx + 18 * u * k, cx, e); byy = lerp(apexY, hy, e); brr = br1;
      } else {
        // through the net, down to the court and bouncing
        const fall = t - RIM, g = 2600 * u * k, v0 = 120 * u * k;
        const tHit = (-v0 + Math.sqrt(v0 * v0 + 2 * g * (floorY - hy))) / g;
        bx = cx - 40 * u * k * fall;
        if (fall < tHit) byy = hy + v0 * fall + g * fall * fall / 2;
        else {
          const tb = fall - tHit;
          byy = floorY - 110 * u * k * Math.exp(-2.6 * tb) * Math.abs(Math.sin(Math.PI * tb / 0.42));
        }
        brr = lerp(br1, br1 * 1.3, Math.min(1, fall * 2));
      }
    }
    const held = t < RELEASE;
    // the rim's back half
    c.strokeStyle = '#b34a0c'; c.lineWidth = 6 * u * k;
    c.beginPath(); c.ellipse(cx, hy, rr, re, 0, Math.PI, 0); c.stroke();
    // a hot streak: the ball leaves a fire trail on its arc
    const fire = seg(t, RELEASE + 0.15, RELEASE + 0.45) * (1 - seg(t, RIM + 0.05, RIM + 0.4));
    if (fire > 0 && !held) {
      for (let i = 6; i >= 1; i--) {
        const tt = t - i * 0.035;
        let px = bx, py = byy;
        if (tt >= RELEASE && tt < APEX) { const e = E.out(seg(tt, RELEASE, APEX)); px = lerp(cx + 90 * u * k, cx + 18 * u * k, e); py = lerp(h + br0, apexY, e); }
        else if (tt >= APEX && tt < RIM) { const e = seg(tt, APEX, RIM) ** 2; px = lerp(cx + 18 * u * k, cx, e); py = lerp(apexY, hy, e); }
        c.fillStyle = i < 3 ? `rgba(255,226,122,${0.5 * fire})` : `rgba(255,106,16,${0.35 * fire})`;
        c.beginPath(); c.arc(px, py, brr * (1 - i * 0.08), 0, Math.PI * 2); c.fill();
      }
    }
    // the ball: in front of the rim on the way up, behind its front half on the way down
    const spin = t * 6;
    const drawBall = (): void => {
      if (held && t < 0.6) return;
      c.fillStyle = 'rgba(0,0,0,0.3)';
      c.beginPath(); c.arc(bx, byy + brr * 0.18, brr * 1.02, 0, Math.PI * 2); c.fill();
      const img = ballSprite(kit.dpr), d = img.width / kit.dpr * (brr / BALL_R);
      c.save();
      c.translate(bx, byy); c.rotate(spin);
      c.drawImage(img, -d / 2, -d / 2, d, d);
      c.restore();
    };
    if (t < APEX) drawBall();
    // the net: strings from the rim to a narrow mouth; it snaps down and sways after the swish
    const snap = seg(t, RIM - 0.02, RIM + 0.5);
    const stretch = 1 + 0.45 * Math.sin(Math.PI * snap) * (1 - snap * 0.3);
    const sway = Math.sin(t * 9) * 6 * u * k * (1 - seg(t, RIM, RIM + 1.4)) * (t > RIM ? 1 : 0);
    const nl = 88 * u * k * stretch, nw = rr * 0.55;
    const inNet = t >= APEX && t < RIM + 0.22;
    if (inNet) {
      c.save();
      c.beginPath(); c.rect(cx - rr * 2, hy - re * 0.2, rr * 4, nl * 3); c.clip();
      drawBall();
      c.restore();
      if (out <= 0) {
        c.save();
        c.beginPath(); c.rect(cx - rr * 2, hy - br1 * 3, rr * 4, br1 * 3 - re * 0.2); c.clip();
        drawBall();
        c.restore();
      }
    }
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = Math.max(1.5, 2.2 * u * k);
    const N = 12;
    for (let i = 0; i <= N; i++) {
      const a = Math.PI * (i / N);
      const x0 = cx - Math.cos(a) * rr, y0 = hy + Math.sin(a) * re;
      const x1 = cx + sway - Math.cos(a) * nw, y1 = hy + nl + Math.sin(a) * re * 0.5;
      c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + sway * 0.5, (y0 + y1) / 2 + 6 * u, x1, y1); c.stroke();
    }
    for (let j = 1; j <= 3; j++) {
      const q = j / 3.4, rw = lerp(rr, nw, q), yy = hy + nl * q;
      c.beginPath(); c.ellipse(cx + sway * q, yy, rw, re * (1 - q * 0.5), 0, 0, Math.PI); c.stroke();
    }
    // the rim's front half, glowing as the ball goes through
    const glow = 1 - seg(t, RIM, RIM + 0.6);
    c.strokeStyle = t > RIM && glow > 0 ? `rgb(255,${Math.round(106 + 120 * glow)},${Math.round(16 + 100 * glow)})` : '#ff6a10';
    c.lineWidth = 7 * u * k;
    c.beginPath(); c.ellipse(cx, hy, rr, re, 0, 0, Math.PI); c.stroke();
    // out of the net and onto the court
    if (t >= RIM + 0.22) drawBall();
    // the swish: a gold ring and sparks from the rim
    const s = t - RIM;
    if (s > 0) {
      const ring = seg(t, RIM, RIM + 0.55);
      if (ring < 1) {
        c.strokeStyle = `rgba(255,210,63,${1 - ring})`; c.lineWidth = 6 * u * (1 - ring) + 1;
        c.beginPath(); c.ellipse(cx, hy, rr * (1 + 2.2 * E.out(ring)), re * (1 + 2.2 * E.out(ring)) + 30 * u * E.out(ring), 0, 0, Math.PI * 2); c.stroke();
      }
      const r = introRng(77);
      for (let i = 0; i < 28; i++) {
        const a = -Math.PI * (0.05 + 0.9 * r()), v = (200 + r() * 420) * u * k, life = 0.7 + r() * 0.7;
        if (s > life) continue;
        const q = s / life;
        c.globalAlpha = 1 - q;
        c.fillStyle = ['#ffd23f', '#ffffff', '#ff6a10', '#f26b1d'][i % 4];
        c.save();
        c.translate(cx + Math.cos(a) * v * s, hy + Math.sin(a) * v * s + 420 * u * s * s);
        c.rotate(i + s * 9);
        c.fillRect(-6 * u, -3 * u, 12 * u, 6 * u);
        c.restore();
      }
      c.globalAlpha = 1;
    }
  },
});
