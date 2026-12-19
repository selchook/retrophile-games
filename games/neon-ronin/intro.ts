// Neon Ronin's boot intro (src/core/intro-kit.ts `sceneIntro`): the rain-soaked neon city at night,
// a synthwave sun sinking behind the towers. The ronin sprints across a rooftop, double-jumps the
// gap with a flip, lands in a spray of sparks, dashes at a patrol robot and cuts it in two with a
// cyan arc; the robot's halves topple in sparks and a gear spins out; then the logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { hazard } from './palette';

const INK = '#0a0614', MAG = '#ff3fa8', CYAN = '#3ff0ff', YEL = '#ffe040';
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
// the beats
const RUN = [0.8, 1.5] as const, JUMP = [1.5, 2.0] as const, DASH = [2.15, 2.35] as const, CUT = 2.32;

// the city skyline (two layers of towers with windows), painted once per size
let cityCv: HTMLCanvasElement | null = null, cityKey = '';
function city(w: number, base: number, u: number, dpr: number): HTMLCanvasElement {
  const key = `${Math.round(w)}|${Math.round(base)}|${dpr}`;
  if (cityCv && cityKey === key) return cityCv;
  const cv = cityCv ?? document.createElement('canvas');
  cv.width = Math.ceil(w * dpr); cv.height = Math.ceil(base * dpr);
  const c = cv.getContext('2d')!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, base);
  const r = introRng(41);
  for (const [layer, col, hmin, hmax, wcol] of [[0, '#1e0d3a', 0.22, 0.5, 'rgba(255,63,168,0.35)'], [1, '#120724', 0.12, 0.32, 'rgba(63,240,255,0.5)']] as const) {
    let x = -10;
    while (x < w + 10) {
      const bw = (50 + r() * 90) * u, bh = base * (hmin + r() * (hmax - hmin));
      c.fillStyle = col; c.fillRect(x, base - bh, bw, bh);
      // a spire or a sign on some
      if (r() < 0.3) c.fillRect(x + bw * 0.45, base - bh - 30 * u, 4 * u, 30 * u);
      c.fillStyle = wcol;
      for (let wy = base - bh + 10 * u; wy < base - 8 * u; wy += 14 * u) for (let wx = x + 8 * u; wx < x + bw - 8 * u; wx += 12 * u) if (r() < 0.35) c.fillRect(wx, wy, 5 * u, 6 * u);
      if (layer === 1 && r() < 0.35) { c.fillStyle = r() < 0.5 ? MAG : CYAN; c.fillRect(x + bw * 0.2, base - bh + 16 * u, bw * 0.6, 4 * u); }
      x += bw + (4 + r() * 16) * u;
    }
  }
  cityCv = cv; cityKey = key;
  return cv;
}

/** The ronin side on, facing right, feet at (x, y), `s` px per unit (about 80 units tall). */
function ronin(c: CanvasRenderingContext2D, x: number, y: number, s: number, pose: 'run' | 'air' | 'slash' | 'stand', phase: number, t: number): void {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const limb = (pts: number[], col: string, w = 8) => {
    for (const [lw, cc] of [[w + 3, INK], [w, col]] as const) {
      c.strokeStyle = cc; c.lineWidth = lw; c.beginPath(); c.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
      c.stroke();
    }
  };
  const sw = Math.sin(phase);
  const lean = pose === 'run' ? 0.25 : pose === 'slash' ? 0.35 : 0;
  // the scarf streaming behind
  c.strokeStyle = MAG; c.lineWidth = 5;
  c.beginPath(); c.moveTo(2, -60);
  for (let i = 1; i <= 4; i++) c.lineTo(2 - i * 10, -60 + Math.sin(t * 14 + i) * 4 + i * 2);
  c.stroke();
  c.save(); c.rotate(lean);
  // legs
  if (pose === 'run') { limb([0, -32, 10 * sw, -16, 6 + 12 * sw, 0], '#3a2c5c'); limb([0, -32, -10 * sw, -16, 6 - 12 * sw, 0], '#54447e'); }
  else if (pose === 'air') { limb([0, -32, 12, -24, 6, -12], '#3a2c5c'); limb([0, -32, -4, -20, -14, -16], '#54447e'); }
  else if (pose === 'slash') { limb([0, -32, 16, -18, 22, 0], '#3a2c5c'); limb([0, -32, -12, -18, -22, 0], '#54447e'); }
  else { limb([0, -32, -4, -16, -6, 0], '#3a2c5c'); limb([0, -32, 6, -16, 8, 0], '#54447e'); }
  // torso: a dark armoured coat with a neon seam
  limb([0, -32, 2, -56], '#32265a', 16);
  c.strokeStyle = CYAN; c.lineWidth = 2; c.beginPath(); c.moveTo(5, -34); c.lineTo(7, -54); c.stroke();
  // head: a helmet with a glowing visor
  c.fillStyle = '#3a2c5c'; c.strokeStyle = INK; c.lineWidth = 3;
  c.beginPath(); c.arc(4, -66, 10, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = CYAN; c.fillRect(6, -69, 9, 4);
  c.fillStyle = MAG; c.beginPath(); c.moveTo(-4, -74); c.lineTo(-10, -82); c.lineTo(0, -76); c.fill();
  // the arm and the katana: held back while running, swept forward in the slash, raised when standing
  const blade = (ax: number, ay: number, ang: number) => {
    c.save(); c.translate(ax, ay); c.rotate(ang);
    c.fillStyle = YEL; c.fillRect(-2, -4, 3, 8);
    c.fillStyle = '#2a1030'; c.fillRect(-12, -2, 10, 4);
    c.strokeStyle = 'rgba(63,240,255,0.35)'; c.lineWidth = 7; c.beginPath(); c.moveTo(2, 0); c.lineTo(44, -1); c.stroke();
    c.strokeStyle = '#d6feff'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(2, 0); c.lineTo(44, -1); c.stroke();
    c.restore();
  };
  if (pose === 'run') { limb([2, -52, -6 - 6 * sw, -42, -10, -36], '#54447e', 6); blade(-10, -36, Math.PI * 0.85); }
  else if (pose === 'air') { limb([2, -52, 12, -50, 18, -56], '#54447e', 6); blade(18, -56, -0.9); }
  else if (pose === 'slash') { limb([2, -52, 16, -46, 26, -44], '#54447e', 6); blade(26, -44, 0.15); }
  else { limb([2, -52, 10, -62, 14, -74], '#54447e', 6); blade(14, -74, -1.35); }
  c.restore();
  c.restore();
}

/** The patrol robot: a boxy little walker with one round eye, `s` px per unit; `half` draws only its top (1) or bottom (2). */
function robot(c: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, half = 0, dead = false): void {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round';
  if (half !== 1) {
    const st = Math.sin(t * 8) * 4;
    c.fillStyle = '#5a6080';
    c.beginPath(); c.roundRect(-14 + st * 0.5, -22, 8, 22, 3); c.fill(); c.stroke();
    c.beginPath(); c.roundRect(6 - st * 0.5, -22, 8, 22, 3); c.fill(); c.stroke();
    c.fillStyle = '#8a90b0'; c.beginPath(); c.roundRect(-22, -40, 44, 20, 5); c.fill(); c.stroke();
    hazard(c, -20, -28, 40, 6, 5);
  }
  if (half !== 2) {
    c.fillStyle = '#8a90b0'; c.beginPath(); c.roundRect(-24, -76, 48, 38, 9); c.fill(); c.stroke();
    c.fillStyle = '#2a2140'; c.beginPath(); c.roundRect(-16, -68, 32, 20, 6); c.fill();
    c.fillStyle = dead ? '#555a70' : (Math.sin(t * 6) > -0.6 ? '#ff4a5a' : '#802030');
    c.beginPath(); c.arc(2, -58, 6, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5a6080'; c.fillRect(-2, -88, 4, 12);
    c.fillStyle = dead ? '#555a70' : YEL; c.beginPath(); c.arc(0, -90, 4, 0, Math.PI * 2); c.fill(); c.stroke();
  }
  c.restore();
}

function gear(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = YEL; c.strokeStyle = INK; c.lineWidth = Math.max(1.5, r * 0.15);
  c.beginPath();
  for (let i = 0; i < 16; i++) { const rr = i % 2 ? r : r * 1.3, an = (i / 16) * Math.PI * 2; c.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
  c.closePath(); c.fill(); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(0, 0, r * 0.4, 0, Math.PI * 2); c.fill();
  c.restore();
}

export const RONIN_INTRO = sceneIntro({
  background: '#0a0614',
  dimColor: '6,3,14',
  scene(c, t, w, h, u, kit) {
    const land = w > h, cx = w / 2;
    const k = Math.min(1, w / (1280 * u));
    const roof = land ? h - 210 * u : h * 0.6;
    // the sky: violet to magenta, the barred synthwave sun low behind the city
    const sky = c.createLinearGradient(0, 0, 0, roof);
    sky.addColorStop(0, '#0a0614'); sky.addColorStop(0.55, '#2a0e4a'); sky.addColorStop(1, '#6a1a6a');
    c.fillStyle = sky; c.fillRect(-20, -20, w + 40, h + 40);
    const sunR = (land ? 150 : 190) * u, sunY = roof - (land ? 250 : 420) * u;
    c.save();
    c.beginPath(); c.arc(cx, sunY, sunR, 0, Math.PI * 2); c.clip();
    const sg = c.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sg.addColorStop(0, '#ffe86a'); sg.addColorStop(0.45, '#ff8a3c'); sg.addColorStop(1, '#ff2a8a');
    c.fillStyle = sg; c.fillRect(cx - sunR, sunY - sunR, sunR * 2, sunR * 2);
    c.fillStyle = '#2a0e4a';
    for (let i = 0; i < 7; i++) { const yy = sunY + (0.1 + i * 0.13) * sunR + ((t * 12 * u) % (0.13 * sunR)); c.fillRect(cx - sunR, yy, sunR * 2, (2 + i * 1.6) * u); }
    c.restore();
    // the city in two layers
    const cityBase = roof + 40 * u;
    c.drawImage(city(w, cityBase, u, kit.dpr), 0, 0, w, cityBase);

    // the rooftops: a gap in the middle; neon edge lines and hazard tabs
    const gapL = cx - 70 * u * k - (land ? 0 : 30 * u), gapR = cx + 70 * u * k + (land ? 0 : 30 * u);
    const roofFace = (x0: number, x1: number) => {
      const g = c.createLinearGradient(0, roof, 0, h);
      g.addColorStop(0, '#1c1530'); g.addColorStop(1, '#0a0614');
      c.fillStyle = g; c.fillRect(x0, roof, x1 - x0, h - roof + 20);
      c.fillStyle = 'rgba(63,240,255,0.12)';
      for (let yy = roof + 30 * u; yy < h; yy += 34 * u) c.fillRect(x0, yy, x1 - x0, 2 * u);
      // the building's own windows, a few lit
      const wr = introRng(Math.round(x0) + 7);
      for (let yy = roof + 44 * u; yy < h - 20 * u; yy += 68 * u) for (let xx = x0 + 24 * u; xx < x1 - 40 * u; xx += 58 * u) {
        const lit = wr();
        c.fillStyle = lit < 0.18 ? 'rgba(255,63,168,0.55)' : lit < 0.36 ? 'rgba(63,240,255,0.45)' : 'rgba(40,28,70,0.8)';
        c.fillRect(xx, yy, 30 * u, 22 * u);
      }
      c.fillStyle = CYAN; c.fillRect(x0, roof - 3 * u, x1 - x0, 4 * u);
      c.fillStyle = 'rgba(63,240,255,0.25)'; c.fillRect(x0, roof - 8 * u, x1 - x0, 5 * u);
    };
    // the gap: a deep alley with a far neon glow at the bottom
    const al = c.createLinearGradient(0, roof, 0, h);
    al.addColorStop(0, '#0a0614'); al.addColorStop(0.7, '#14062a'); al.addColorStop(1, '#3a0a3a');
    c.fillStyle = al; c.fillRect(gapL, roof - 10 * u, gapR - gapL, h - roof + 20);
    roofFace(-20, gapL); roofFace(gapR, w + 20);
    hazard(c, gapL - 40 * u, roof + 4 * u, 40 * u, 12 * u, 6 * u);
    hazard(c, gapR, roof + 4 * u, 40 * u, 12 * u, 6 * u);
    // a neon sign on the right roof
    const signX = Math.max(60 * u, gapL - 230 * u * k), signY = roof - 120 * u;
    const flick = Math.sin(t * 23) > -0.85 ? 1 : 0.3;
    c.fillStyle = '#0f0620'; c.fillRect(signX - 4 * u, signY, 8 * u, roof - signY);
    c.strokeStyle = `rgba(255,63,168,${flick})`; c.lineWidth = 4 * u;
    c.beginPath(); c.roundRect(signX - 44 * u, signY - 40 * u, 88 * u, 44 * u, 8 * u); c.stroke();
    c.beginPath(); c.moveTo(signX - 28 * u, signY - 18 * u); c.lineTo(signX, signY - 32 * u); c.lineTo(signX + 28 * u, signY - 18 * u); c.lineTo(signX, signY - 8 * u); c.closePath(); c.stroke();

    // the ronin's path
    const rs = (land ? 1.65 : 1.9) * u;
    const startX = -60 * u, edge = gapL - 30 * u, landX = gapR + 60 * u;
    const robotX = landX + (land ? 230 : 150) * u * Math.max(k, 0.75);
    const slashX = robotX - 70 * u;
    let x: number, y = roof, pose: 'run' | 'air' | 'slash' | 'stand' = 'run', spin = 0;
    if (t < RUN[1]) x = lerp(startX, edge, E.inOut(seg(t, RUN[0], RUN[1])) * 0.3 + seg(t, RUN[0], RUN[1]) * 0.7);
    else if (t < JUMP[1]) {
      const p = seg(t, JUMP[0], JUMP[1]);
      x = lerp(edge, landX, p);
      // two hops: a rise, a second kick at the top with a flip
      y = roof - (p < 0.45 ? Math.sin(p / 0.45 * Math.PI / 2) * 120 : 120 + Math.sin((p - 0.45) / 0.55 * Math.PI) * 60 - (p - 0.45) / 0.55 * 120) * u;
      pose = 'air';
      spin = p > 0.45 ? E.inOut(seg(p, 0.45, 0.9)) * Math.PI * 2 : 0;
    } else if (t < DASH[0]) { x = landX + 30 * u * E.out(seg(t, JUMP[1], DASH[0])); pose = 'stand'; }
    else if (t < DASH[1]) { x = lerp(landX + 30 * u, slashX, E.inOut(seg(t, DASH[0], DASH[1]))); pose = 'slash'; }
    else { x = slashX + 40 * u * E.out(seg(t, DASH[1], DASH[1] + 0.3)); pose = t < CUT + 0.45 ? 'slash' : 'stand'; }
    // rain streaks
    const rr = introRng(5);
    c.strokeStyle = 'rgba(160,230,255,0.35)'; c.lineWidth = 1.5 * u;
    c.beginPath();
    for (let i = 0; i < 90; i++) {
      const rx = rr() * (w + 100 * u), sp = (900 + rr() * 500) * u;
      const ry = ((rr() * h + t * sp) % (h + 60 * u)) - 30 * u;
      const xx = rx - (ry / h) * 60 * u;
      c.moveTo(xx, ry); c.lineTo(xx - 5 * u, ry + 22 * u);
    }
    c.stroke();
    // the robot: patrols toward the ronin, then splits in two at the cut
    const rbs = (land ? 1.5 : 1.75) * u;
    const rx0 = robotX + 40 * u - 40 * u * seg(t, 1.0, CUT);
    if (t < CUT) robot(c, rx0, roof, rbs, t);
    else {
      const p = seg(t, CUT, CUT + 0.9);
      robot(c, rx0, roof, rbs, t, 2, true);
      c.save(); c.translate(rx0 + 50 * u * p, roof - 40 * rbs - 60 * u * Math.sin(Math.min(1, p * 1.5) * Math.PI / 2) + 120 * u * p * p);
      c.rotate(p * 1.4);
      robot(c, 0, 40 * rbs, rbs, t, 1, true);
      c.restore();
      // sparks from the cut
      const s = t - CUT;
      const sr = introRng(17);
      for (let i = 0; i < 24; i++) {
        const a = -Math.PI * (0.1 + sr() * 0.9), v = (160 + sr() * 360) * u, life = 0.4 + sr() * 0.5;
        if (s > life) continue;
        const px = rx0 + Math.cos(a) * v * s, py = roof - 40 * rbs + Math.sin(a) * v * s + 500 * u * s * s;
        c.strokeStyle = i % 3 ? YEL : '#ffffff'; c.lineWidth = 2.5 * u;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px - Math.cos(a) * 10 * u, py - Math.sin(a) * 10 * u); c.stroke();
      }
      // the gear spins out, bounces on the roof and settles
      const gp = seg(t, CUT + 0.05, CUT + 0.9);
      const gx = lerp(rx0, rx0 + 110 * u, gp);
      const gy = lerp(roof - 40 * rbs, roof - 14 * u, gp) - Math.sin(gp * Math.PI) * 120 * u;
      gear(c, gx, gy - (gp >= 1 ? Math.abs(Math.sin(t * 3)) * 6 * u : 0), 12 * u, gp * 10 + t);
    }
    // the double jump's ring, the landing spray
    const dj = seg(t, JUMP[0] + 0.22, JUMP[0] + 0.5);
    if (dj > 0 && dj < 1) {
      const p = seg(JUMP[0] + 0.225, JUMP[0], JUMP[1]);
      const jx = lerp(edge, landX, p), jy = roof - 120 * u;
      c.strokeStyle = `rgba(63,240,255,${1 - dj})`; c.lineWidth = 4 * u;
      c.beginPath(); c.ellipse(jx, jy, 40 * u * (0.5 + dj), 12 * u * (0.5 + dj), 0, 0, Math.PI * 2); c.stroke();
    }
    const ls = seg(t, JUMP[1], JUMP[1] + 0.4);
    if (ls > 0 && ls < 1) {
      c.fillStyle = `rgba(63,240,255,${1 - ls})`;
      for (let i = 0; i < 8; i++) { const a = Math.PI + (i / 7) * Math.PI; c.fillRect(landX + Math.cos(a) * 60 * u * ls, roof + Math.sin(a) * 30 * u * ls, 4 * u, 4 * u); }
    }
    // the dash's after-images
    if (t > DASH[0] && t < DASH[1] + 0.15) {
      for (let i = 1; i <= 3; i++) {
        const tt = t - i * 0.04;
        if (tt < DASH[0]) continue;
        const gx = lerp(landX + 30 * u, slashX, E.inOut(seg(tt, DASH[0], DASH[1])));
        c.globalAlpha = 0.35 - i * 0.09;
        c.fillStyle = MAG; c.beginPath(); c.ellipse(gx, roof - 40 * rs, 16 * rs, 40 * rs, 0.3, 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;
    }
    // the ronin
    if (t > RUN[0]) {
      const halo = c.createRadialGradient(x, y - 45 * rs, 0, x, y - 45 * rs, 80 * rs);
      halo.addColorStop(0, 'rgba(255,63,168,0.28)'); halo.addColorStop(1, 'rgba(255,63,168,0)');
      c.fillStyle = halo; c.fillRect(x - 80 * rs, y - 125 * rs, 160 * rs, 160 * rs);
      c.save(); c.translate(x, y);
      if (spin) { c.translate(0, -40 * rs); c.rotate(spin); c.translate(0, 40 * rs); }
      ronin(c, 0, 0, rs, pose, t * 18, t);
      c.restore();
    }
    // the cut: a cyan crescent across the robot and a white flash
    const cp = seg(t, CUT - 0.06, CUT + 0.3);
    if (cp > 0 && cp < 1) {
      const ax = rx0 - 10 * u, ay = roof - 45 * rbs;
      c.lineCap = 'round';
      for (const [lw, col] of [[22 * u, `rgba(63,240,255,${0.35 * (1 - cp)})`], [7 * u, `rgba(214,254,255,${1 - cp})`]] as const) {
        c.strokeStyle = col; c.lineWidth = lw;
        c.beginPath(); c.arc(ax, ay, 80 * u, -Math.PI * 0.75 + cp * 0.5, -Math.PI * 0.75 + 0.3 + cp * 1.9); c.stroke();
      }
      c.lineCap = 'butt';
      if (cp < 0.35) { c.fillStyle = `rgba(255,255,255,${0.35 * (1 - cp / 0.35)})`; c.fillRect(-20, -20, w + 40, h + 40); }
    }
  },
});
