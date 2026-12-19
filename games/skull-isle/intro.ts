// Skull Isle's boot intro (src/core/intro-kit.ts `sceneIntro`): a golden-hour sea before Skull
// Isle, its skull rock and palms. The crew's ship sails in rocking on the swell, its bow cannon
// fires twice at a floating target keg, which bursts in a splash of planks and doubloons, and the
// treasure chest on the beach springs open in a gold glow. Canvas only, in the theme's gold and red.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const INK = '#2a1206', GOLD = '#e0a93a', RED = '#8e1c22', BONE = '#efe2bf';
const SHOTS = [1.45, 1.8], FLIGHT = 0.42, HIT = SHOTS[1] + FLIGHT, CHEST = 2.55;

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

// sky, sun and distant islets, painted once per size
let skyCache: { key: string; cv: HTMLCanvasElement } | null = null;
function skySprite(w: number, h: number, hz: number): HTMLCanvasElement {
  const key = [w, h, hz].map(Math.round).join('|');
  if (skyCache?.key === key) return skyCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.round(w); cv.height = Math.round(h);
  const c = cv.getContext('2d')!;
  const k = Math.min(w, h) / 720;
  const sky = c.createLinearGradient(0, 0, 0, hz);
  sky.addColorStop(0, '#0e2a40'); sky.addColorStop(0.55, '#5a3a4a'); sky.addColorStop(1, '#f0a04a');
  c.fillStyle = sky; c.fillRect(0, 0, w, hz);
  const sx = w * 0.62, sy = hz - 20 * k;
  const sun = c.createRadialGradient(sx, sy, 10 * k, sx, sy, 260 * k);
  sun.addColorStop(0, 'rgba(255,230,150,0.95)'); sun.addColorStop(0.15, 'rgba(255,200,110,0.6)'); sun.addColorStop(1, 'rgba(255,160,80,0)');
  c.fillStyle = sun; c.fillRect(0, 0, w, hz);
  c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(sx, sy, 44 * k, Math.PI, 0); c.fill();
  // far islets on the horizon
  c.fillStyle = 'rgba(40,30,50,0.6)';
  for (const [x, wd, ht] of [[0.12, 120, 26], [0.3, 70, 16], [0.9, 150, 30]]) {
    c.beginPath(); c.ellipse(x * w, hz, wd * k, ht * k, 0, Math.PI, 0); c.fill();
  }
  // clouds lit from below
  c.fillStyle = 'rgba(255,190,140,0.35)';
  const r = introRng(3);
  for (let i = 0; i < 7; i++) {
    const cx = r() * w, cy = hz * (0.15 + r() * 0.45), cw = (80 + r() * 140) * k;
    c.beginPath(); c.ellipse(cx, cy, cw, cw * 0.18, 0, 0, Math.PI * 2); c.fill();
  }
  const sea = c.createLinearGradient(0, hz, 0, h);
  sea.addColorStop(0, '#2a6a78'); sea.addColorStop(0.4, '#14485a'); sea.addColorStop(1, '#0b1a24');
  c.fillStyle = sea; c.fillRect(0, hz, w, h - hz);
  // the sun's path on the water
  for (let y = hz + 4 * k, i = 0; y < h; y += 9 * k, i++) {
    const wd = (30 + i * 6) * k * (0.6 + r() * 0.6);
    c.fillStyle = `rgba(255,214,140,${Math.max(0, 0.5 - i * 0.02)})`;
    c.fillRect(sx - wd / 2 + (r() - 0.5) * 30 * k, y, wd, 2.5 * k);
  }
  skyCache = { key, cv };
  return cv;
}

// the ship from the side, facing right (length 100 units before scale), painted once per size
let shipCache: { key: number; cv: HTMLCanvasElement } | null = null;
function shipSprite(L: number): HTMLCanvasElement {
  const key = Math.round(L);
  if (shipCache?.key === key) return shipCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(L * 1.25); cv.height = Math.ceil(L * 1.15);
  const c = cv.getContext('2d')!;
  const k = L / 100;
  c.scale(k, k); c.translate(12, 82);   // waterline at y 0, stern at x 0, bow at x 100
  c.lineJoin = 'round'; c.lineCap = 'round';
  // masts and rigging
  c.strokeStyle = '#4a2a12'; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(38, -8); c.lineTo(38, -78); c.moveTo(68, -8); c.lineTo(68, -64); c.stroke();
  c.strokeStyle = 'rgba(42,18,6,0.7)'; c.lineWidth = 0.7;
  c.beginPath(); c.moveTo(38, -78); c.lineTo(4, -20); c.moveTo(38, -78); c.lineTo(68, -64); c.lineTo(108, -14); c.stroke();
  // the sails: cream cloth billowing, a crimson band at the foot, a skull on the main
  const sail = (x: number, top: number, bot: number, half: number) => {
    const g = c.createLinearGradient(x - half, 0, x + half, 0);
    g.addColorStop(0, '#d8c8a0'); g.addColorStop(0.5, '#fff6dc'); g.addColorStop(1, '#e8d8b0');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(x - half, top); c.lineTo(x + half, top);
    c.quadraticCurveTo(x + half + 6, (top + bot) / 2, x + half, bot); c.lineTo(x - half, bot);
    c.quadraticCurveTo(x - half + 6, (top + bot) / 2, x - half, top); c.closePath(); c.fill();
    c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = RED; c.fillRect(x - half + 1, bot - 4, half * 2 - 1, 3.5);
    c.strokeStyle = '#4a2a12'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - half - 2, top); c.lineTo(x + half + 2, top); c.stroke();
  };
  sail(38, -74, -40, 18); sail(38, -38, -14, 20); sail(68, -60, -18, 15);
  // the skull and bones on the main course
  c.fillStyle = INK; c.lineWidth = 2.2; c.strokeStyle = INK;
  c.beginPath(); c.moveTo(31, -52); c.lineTo(47, -41); c.moveTo(47, -52); c.lineTo(31, -41); c.stroke();
  c.fillStyle = '#fffbe8'; c.strokeStyle = INK; c.lineWidth = 0.9;
  c.beginPath(); c.arc(39, -50, 5.2, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(37, -50, 1.3, 0, Math.PI * 2); c.arc(41, -50, 1.3, 0, Math.PI * 2); c.fill();
  // the jib
  c.fillStyle = '#f4e8c8'; c.beginPath(); c.moveTo(72, -60); c.lineTo(104, -14); c.lineTo(76, -16); c.closePath(); c.fill();
  c.strokeStyle = INK; c.lineWidth = 1; c.stroke();
  // the hull: dark wood, a raised stern castle, gold rails, a crimson stripe and gun ports
  const hull = new Path2D();
  hull.moveTo(-2, -26); hull.lineTo(22, -26); hull.lineTo(24, -16); hull.lineTo(92, -16); hull.lineTo(100, -20);
  hull.quadraticCurveTo(96, 4, 80, 8); hull.lineTo(14, 8); hull.quadraticCurveTo(2, 4, -2, -26); hull.closePath();
  const wood = c.createLinearGradient(0, -26, 0, 8);
  wood.addColorStop(0, '#8a5a2e'); wood.addColorStop(1, '#3d2614');
  c.fillStyle = wood; c.fill(hull);
  c.strokeStyle = 'rgba(30,14,4,0.5)'; c.lineWidth = 0.7;
  for (const y of [-10, -4, 2]) { c.beginPath(); c.moveTo(4, y); c.lineTo(94, y); c.stroke(); }
  c.fillStyle = RED; c.fillRect(8, -12, 86, 3.2);
  c.fillStyle = '#1a0a04';
  for (const x of [30, 44, 58, 72]) { c.beginPath(); c.roundRect(x, -9, 5, 4.4, 1); c.fill(); }
  c.strokeStyle = GOLD; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(-2, -26); c.lineTo(22, -26); c.moveTo(24, -16); c.lineTo(92, -16); c.lineTo(100, -20); c.stroke();
  c.fillStyle = GOLD; c.beginPath(); c.arc(4, -18, 2.2, 0, Math.PI * 2); c.arc(12, -18, 2.2, 0, Math.PI * 2); c.fill();
  c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(hull);
  // the bowsprit and the bow cannon
  c.strokeStyle = '#4a2a12'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(96, -18); c.lineTo(112, -24); c.stroke();
  c.fillStyle = '#2a2a2e'; c.beginPath(); c.roundRect(90, -22, 12, 4.5, 2); c.fill();
  shipCache = { key, cv };
  return cv;
}

// the island: sand, the skull rock, palms, painted once per size (width W)
let isleCache: { key: number; cv: HTMLCanvasElement } | null = null;
function isleSprite(W: number): HTMLCanvasElement {
  const key = Math.round(W);
  if (isleCache?.key === key) return isleCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W); cv.height = Math.ceil(W * 0.85);
  const c = cv.getContext('2d')!;
  const k = W / 100;
  c.scale(k, k); c.translate(50, 72);   // waterline at y 0, centre x 0
  c.lineJoin = 'round'; c.lineCap = 'round';
  // the sand
  const sand = c.createLinearGradient(0, -16, 0, 4);
  sand.addColorStop(0, '#f2d896'); sand.addColorStop(1, '#c8a060');
  c.fillStyle = sand; c.beginPath(); c.ellipse(0, 2, 50, 14, 0, Math.PI, 0); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(0, 2, 50, 3, 0, Math.PI, 0); c.fill();
  // the skull rock: a grey dome with two dark caves for eyes and a nose cave
  const rock = c.createLinearGradient(-30, -60, 20, 0);
  rock.addColorStop(0, '#d8d0c0'); rock.addColorStop(1, '#7a7268');
  c.fillStyle = rock;
  c.beginPath(); c.moveTo(-28, -6); c.bezierCurveTo(-34, -48, -18, -62, 0, -62); c.bezierCurveTo(18, -62, 32, -48, 26, -6); c.closePath(); c.fill();
  c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke();
  c.fillStyle = '#2a2420';
  c.beginPath(); c.ellipse(-10, -36, 7, 8.5, 0.2, 0, Math.PI * 2); c.ellipse(10, -36, 7, 8.5, -0.2, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.moveTo(0, -26); c.lineTo(-3.5, -18); c.lineTo(3.5, -18); c.closePath(); c.fill();
  c.lineWidth = 1.2; c.strokeStyle = '#2a2420';
  for (const x of [-9, -3, 3, 9]) { c.beginPath(); c.moveTo(x, -14); c.lineTo(x, -8); c.stroke(); }
  c.strokeStyle = 'rgba(60,40,30,0.5)'; c.beginPath(); c.moveTo(14, -56); c.lineTo(18, -48); c.lineTo(15, -44); c.stroke();
  // moss on the crown
  c.fillStyle = '#4a7a3a'; c.beginPath(); c.ellipse(-6, -60, 14, 4, -0.1, 0, Math.PI * 2); c.fill();
  // palms
  const palm = (x: number, lean: number, ht: number) => {
    c.strokeStyle = '#7a4a22'; c.lineWidth = 3.2;
    c.beginPath(); c.moveTo(x, -6); c.quadraticCurveTo(x + lean * 0.4, -ht * 0.6, x + lean, -ht); c.stroke();
    c.fillStyle = '#2f7a3a';
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.6;
      c.save(); c.translate(x + lean, -ht); c.rotate(a);
      c.beginPath(); c.ellipse(0, -9, 3.4, 11, 0, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    c.fillStyle = '#5a3a1a'; c.beginPath(); c.arc(x + lean, -ht + 2, 2.2, 0, Math.PI * 2); c.fill();
  };
  palm(-38, -8, 46); palm(36, 10, 54); palm(44, 4, 38);
  isleCache = { key, cv };
  return cv;
}

export const SKULL_INTRO = sceneIntro({
  background: '#0b1a24',
  dimColor: '6,14,20',
  scene(c, t, w, h, u, kit) {
    const land = w > h, d = Math.min(kit.dpr, 2);
    const hz = land ? h * 0.42 : h * 0.33;
    const water = land ? h - 215 * u : h - 400 * u;        // the ship's waterline
    // an upright phone stacks the scene: the isle further off up the sea, the keg between
    const isleWater = land ? water : hz + 250 * u, kegWater = land ? water : (water + isleWater) / 2 + 40 * u;
    c.save(); c.scale(1 / d, 1 / d);
    c.drawImage(skySprite(w * d, h * d, hz * d), 0, 0);
    c.restore();
    // gulls drifting
    c.strokeStyle = 'rgba(30,20,30,0.7)'; c.lineWidth = 2 * u;
    for (let i = 0; i < 3; i++) {
      const gx = ((t * (30 + i * 8) * u + i * 260 * u) % (w + 100 * u)) - 50 * u, gy = hz * (0.35 + i * 0.12) + Math.sin(t * 2 + i) * 6 * u;
      const f = Math.sin(t * 8 + i * 2) * 5 * u;
      c.beginPath(); c.moveTo(gx - 12 * u, gy + f * 0.3); c.quadraticCurveTo(gx - 6 * u, gy - 6 * u - f, gx, gy); c.quadraticCurveTo(gx + 6 * u, gy - 6 * u - f, gx + 12 * u, gy + f * 0.3); c.stroke();
    }
    // the island on the right
    const IW = land ? 330 * u : 290 * u;
    const ix = land ? w * 0.74 : w * 0.66, iy = isleWater - 30 * u;
    const isl = isleSprite(IW * d);
    c.drawImage(isl, ix - IW / 2, iy - IW * 0.72, IW, IW * 0.85);
    // the treasure chest on the beach: springs open in a gold glow
    const cx0 = ix - IW * 0.22, cy0 = iy - IW * 0.02, cs = IW * 0.08;
    const open = E.outBack(seg(t, CHEST, CHEST + 0.3));
    if (t > CHEST) {
      const gl = c.createRadialGradient(cx0, cy0 - cs, cs * 0.2, cx0, cy0 - cs, cs * 4);
      gl.addColorStop(0, `rgba(255,220,120,${0.7 * Math.min(1, open)})`); gl.addColorStop(1, 'rgba(255,220,120,0)');
      c.fillStyle = gl; c.fillRect(cx0 - cs * 4, cy0 - cs * 5, cs * 8, cs * 8);
    }
    c.fillStyle = '#6a3a16'; c.strokeStyle = INK; c.lineWidth = 1.6 * u;
    c.beginPath(); c.roundRect(cx0 - cs, cy0 - cs * 1.1, cs * 2, cs * 1.1, cs * 0.15); c.fill(); c.stroke();
    c.fillStyle = GOLD; c.fillRect(cx0 - cs, cy0 - cs * 0.75, cs * 2, cs * 0.16); c.fillRect(cx0 - cs * 0.12, cy0 - cs * 0.95, cs * 0.24, cs * 0.4);
    if (t > CHEST) { c.fillStyle = '#ffd23f'; c.beginPath(); c.ellipse(cx0, cy0 - cs * 1.1, cs * 0.9, cs * 0.3, 0, 0, Math.PI * 2); c.fill(); }
    c.save();
    c.translate(cx0 - cs, cy0 - cs * 1.1); c.rotate(-1.9 * Math.min(1.1, open));
    c.fillStyle = '#8a4a1e'; c.beginPath(); c.roundRect(0, -cs * 0.6, cs * 2, cs * 0.6, [cs * 0.5, cs * 0.5, 0, 0]); c.fill(); c.stroke();
    c.fillStyle = GOLD; c.fillRect(cs * 0.88, -cs * 0.6, cs * 0.24, cs * 0.6);
    c.restore();
    if (t > CHEST) {
      const s = t - CHEST, r = introRng(6);
      for (let i = 0; i < 14; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 1.6, v = (60 + r() * 120) * u, life = 0.8 + r() * 0.6;
        if (s > life) continue;
        const f = 1 - s / life, x = cx0 + Math.cos(a) * v * s, y = cy0 - cs + Math.sin(a) * v * s + 120 * u * s * s;
        c.fillStyle = i % 3 ? `rgba(255,214,90,${f})` : `rgba(255,255,255,${f})`;
        c.beginPath(); c.moveTo(x, y - 6 * u); c.lineTo(x + 2.4 * u, y); c.lineTo(x, y + 6 * u); c.lineTo(x - 2.4 * u, y); c.closePath(); c.fill();
      }
    }
    // the ship: sails in from the left, rocking on the swell; it kicks back a little when it fires
    const L = land ? 380 * u : 380 * u;
    const kick = SHOTS.reduce((a, s0) => a + (t > s0 ? Math.max(0, 1 - (t - s0) / 0.25) : 0), 0);
    const sx = lerp(-L * 0.9, land ? w * 0.26 : w * 0.3, E.out(seg(t, 0, 1.4))) + t * 6 * u - kick * 8 * u;
    const sy = water + Math.sin(t * 2.2) * 4 * u;
    const roll = Math.sin(t * 2.2 + 0.6) * 0.035 - kick * 0.03;
    const shipImg = shipSprite(L * d);
    c.save();
    c.translate(sx, sy); c.rotate(roll);
    // the flag waving at the main top
    const fk = L / 100;
    c.fillStyle = '#1a1210';
    c.beginPath(); c.moveTo((38 - 50) * fk, -79 * fk);
    for (let i = 0; i <= 6; i++) c.lineTo((38 - 50 - i * 2.6) * fk, (-79 + Math.sin(t * 9 + i) * 1.4) * fk);
    for (let i = 6; i >= 0; i--) c.lineTo((38 - 50 - i * 2.6) * fk, (-70 + Math.sin(t * 9 + i) * 1.4) * fk);
    c.closePath(); c.fill();
    c.fillStyle = BONE; c.beginPath(); c.arc((38 - 50 - 8) * fk, -74.5 * fk, 1.6 * fk, 0, Math.PI * 2); c.fill();
    c.drawImage(shipImg, -0.5 * L - 0.12 * L, -0.82 * L, shipImg.width / d, shipImg.height / d);
    c.restore();
    // the wake and the bow wave
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2.5 * u;
    for (let i = 0; i < 4; i++) {
      const ph = (t * 1.6 + i * 0.25) % 1;
      c.globalAlpha = 1 - ph;
      c.beginPath(); c.moveTo(sx - L * (0.5 + ph * 0.5), sy + 6 * u); c.lineTo(sx - L * (0.35 + ph * 0.5), sy + 6 * u); c.stroke();
    }
    c.globalAlpha = 1;
    // the swell in front: rows of curling wave lines across the sea
    for (let row = 0; row < 6; row++) {
      const y = lerp(hz + 20 * u, h, (row + 1) / 7);
      if (Math.abs(y - water) < 14 * u && row < 5) continue;
      c.strokeStyle = `rgba(160,220,230,${0.18 + row * 0.05})`; c.lineWidth = (1.5 + row * 0.5) * u;
      c.beginPath();
      for (let x = -20; x <= w + 20; x += 16 * u) {
        const yy = y + Math.sin(x / (60 * u) + t * (1.2 + row * 0.2) + row) * (3 + row) * u;
        if (x === -20) c.moveTo(x, yy); else c.lineTo(x, yy);
      }
      c.stroke();
    }
    // the target keg bobbing between the ship and the isle
    const kx = land ? w * 0.52 : w * 0.8, ky = kegWater + 8 * u + Math.sin(t * 3) * 3 * u, ks = 32 * u;
    const hit = t >= HIT;
    if (!hit) {
      c.save(); c.translate(kx, ky); c.rotate(Math.sin(t * 3) * 0.12);
      c.fillStyle = '#9a5a26'; c.strokeStyle = INK; c.lineWidth = 2 * u;
      c.beginPath(); c.ellipse(0, -ks * 0.5, ks * 0.75, ks, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#d8343c'; c.beginPath(); c.arc(0, -ks * 0.5, ks * 0.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -ks * 0.5, ks * 0.32, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#d8343c'; c.beginPath(); c.arc(0, -ks * 0.5, ks * 0.15, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    // the shots: a muzzle puff at the bow, a ball arcing to the keg (the first falls short with a splash)
    const bowX = sx + L * 0.53, bowY = sy - L * 0.2;
    SHOTS.forEach((s0, i) => {
      const p = seg(t, s0, s0 + FLIGHT);
      const tx = i === 0 ? kx - 80 * u : kx, ty = i === 0 ? kegWater + 10 * u : ky - ks * 0.5;
      const puff = t - s0;
      if (puff > 0 && puff < 0.6) {
        const f = 1 - puff / 0.6;
        c.fillStyle = `rgba(240,230,215,${0.8 * f})`;
        for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(bowX + (10 + k * 12) * u + puff * 40 * u, bowY - k * 5 * u - puff * 30 * u, (8 + k * 3 + puff * 20) * u, 0, Math.PI * 2); c.fill(); }
        if (puff < 0.08) { c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(bowX + 8 * u, bowY, 12 * u, 0, Math.PI * 2); c.fill(); }
      }
      if (p > 0 && p < 1) {
        const x = lerp(bowX, tx, p), y = lerp(bowY, ty, p) - Math.sin(Math.PI * p) * 90 * u;
        c.fillStyle = '#1a1a1e'; c.beginPath(); c.arc(x, y, 6 * u, 0, Math.PI * 2); c.fill();
      }
      // a splash where it lands
      const sp = seg(t, s0 + FLIGHT, s0 + FLIGHT + 0.6);
      if (sp > 0 && sp < 1) {
        const ht = (i === 0 ? 70 : 110) * u * Math.sin(Math.PI * sp);
        c.fillStyle = `rgba(220,245,250,${0.9 * (1 - sp * 0.7)})`;
        const wl = kegWater + 10 * u;
        c.beginPath(); c.moveTo(tx - 22 * u, wl); c.quadraticCurveTo(tx - 8 * u, wl - ht, tx, wl - ht * 1.15); c.quadraticCurveTo(tx + 8 * u, wl - ht, tx + 22 * u, wl); c.closePath(); c.fill();
      }
    });
    // the keg bursts: planks spinning off, doubloons flying, a flash
    if (hit) {
      const s = t - HIT, r = introRng(19);
      const fl = 1 - seg(t, HIT, HIT + 0.25);
      if (fl > 0) { c.fillStyle = `rgba(255,236,170,${0.85 * fl})`; c.beginPath(); c.arc(kx, ky - ks * 0.5, ks * (1 + (1 - fl) * 2.2), 0, Math.PI * 2); c.fill(); }
      for (let i = 0; i < 20; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.6, v = (120 + r() * 230) * u, life = 0.9 + r() * 0.5;
        if (s > life) continue;
        const x = kx + Math.cos(a) * v * s, y = ky - ks * 0.5 + Math.sin(a) * v * s + 380 * u * s * s;
        if (y > kegWater + 20 * u) continue;
        c.save(); c.translate(x, y); c.rotate(s * (6 + i));
        if (i % 3 === 0) { c.fillStyle = '#9a5a26'; c.fillRect(-10 * u, -3 * u, 20 * u, 6 * u); }
        else { c.fillStyle = GOLD; c.beginPath(); c.ellipse(0, 0, 6 * u * Math.abs(Math.cos(s * 9 + i)) + 1.5 * u, 6 * u, 0, 0, Math.PI * 2); c.fill(); }
        c.restore();
      }
    }
  },
});
