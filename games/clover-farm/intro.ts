// Clover Farm's boot intro (src/core/intro-kit.ts `sceneIntro`): a sunny barnyard with the red
// barn, rolling meadows and a split-rail fence. Seedlings pop up across the tilled field, grow
// into swaying golden wheat, then the harvest sweeps over it: each bunch pops into a gold coin that
// flies up into a burst of sparkles while the hen pecks by the fence; then the logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { clover } from './theme';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const BARN = '#c8402e', WOOD = '#6a4426', SOIL = '#7a4f2c', SOIL_DARK = '#5e3b1f';
const SPROUT = 1.0, GROW = 1.45, HARVEST = 2.2, STEP = 0.035, FLY = 0.45;

function cloud(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.fillStyle = 'rgba(255,255,255,0.92)';
  for (const [dx, dy, r] of [[-1, 0.2, 0.7], [0, -0.2, 1], [1, 0.15, 0.75], [0.4, 0.35, 0.6], [-0.5, 0.4, 0.55]]) {
    c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); c.fill();
  }
}

function barn(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  const w = 220 * s, h = 150 * s;
  c.fillStyle = 'rgba(0,0,0,0.15)'; c.beginPath(); c.ellipse(x, y, w * 0.62, 14 * s, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = BARN; c.fillRect(x - w / 2, y - h, w, h);
  c.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 1; i < 9; i++) c.fillRect(x - w / 2 + i * w / 9, y - h, 2 * s, h);
  // the roof
  c.fillStyle = '#5a2a1e';
  c.beginPath(); c.moveTo(x - w * 0.6, y - h + 4 * s); c.lineTo(x - w * 0.3, y - h - 70 * s); c.lineTo(x + w * 0.3, y - h - 70 * s); c.lineTo(x + w * 0.6, y - h + 4 * s); c.closePath(); c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath(); c.moveTo(x - w * 0.5, y - h); c.lineTo(x - w * 0.26, y - h - 58 * s); c.lineTo(x + w * 0.26, y - h - 58 * s); c.lineTo(x + w * 0.5, y - h); c.lineTo(x + w * 0.44, y - h); c.lineTo(x + w * 0.22, y - h - 50 * s); c.lineTo(x - w * 0.22, y - h - 50 * s); c.lineTo(x - w * 0.44, y - h); c.closePath(); c.fill();
  // the doors with their white X
  const dw = w * 0.42, dh = h * 0.66;
  c.fillStyle = '#a33224'; c.fillRect(x - dw / 2, y - dh, dw, dh);
  c.strokeStyle = '#ffffff'; c.lineWidth = 6 * s;
  c.strokeRect(x - dw / 2, y - dh, dw, dh);
  c.beginPath(); c.moveTo(x - dw / 2, y - dh); c.lineTo(x + dw / 2, y); c.moveTo(x + dw / 2, y - dh); c.lineTo(x - dw / 2, y); c.stroke();
  c.beginPath(); c.moveTo(x, y - dh); c.lineTo(x, y); c.stroke();
  // the hay loft window
  c.fillStyle = '#ffffff'; c.fillRect(x - 22 * s, y - h - 36 * s, 44 * s, 30 * s);
  c.fillStyle = '#f2c94c'; c.fillRect(x - 17 * s, y - h - 31 * s, 34 * s, 22 * s);
}

function hen(c: CanvasRenderingContext2D, x: number, y: number, s: number, peck: number): void {
  c.save(); c.translate(x, y);
  c.strokeStyle = '#e8902a'; c.lineWidth = 3 * s;
  c.beginPath(); c.moveTo(-6 * s, 0); c.lineTo(-6 * s, 14 * s); c.moveTo(6 * s, 0); c.lineTo(6 * s, 14 * s); c.stroke();
  c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(0, -8 * s, 24 * s, 18 * s, 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.moveTo(-18 * s, -14 * s); c.lineTo(-34 * s, -30 * s); c.lineTo(-22 * s, -4 * s); c.fill();
  c.fillStyle = '#e8e2d8'; c.beginPath(); c.ellipse(2 * s, -6 * s, 12 * s, 8 * s, 0.3, 0, Math.PI * 2); c.fill();
  c.save(); c.translate(16 * s, -18 * s); c.rotate(peck * 0.9);
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(4 * s, -8 * s, 11 * s, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#e23b2e'; c.beginPath(); c.arc(1 * s, -19 * s, 5 * s, 0, Math.PI * 2); c.arc(7 * s, -19 * s, 4 * s, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffb02a'; c.beginPath(); c.moveTo(13 * s, -10 * s); c.lineTo(22 * s, -7 * s); c.lineTo(13 * s, -4 * s); c.fill();
  c.fillStyle = '#2a1a10'; c.beginPath(); c.arc(7 * s, -10 * s, 2 * s, 0, Math.PI * 2); c.fill();
  c.restore();
  c.restore();
}

/** One crop on its mound: a two-leaf seedling growing (`g` 0..1) into a bunch of golden wheat. */
function crop(c: CanvasRenderingContext2D, x: number, y: number, s: number, sprout: number, g: number, sway: number): void {
  if (g <= 0) {
    if (sprout <= 0) return;
    const k = E.outBack(sprout);
    c.save(); c.translate(x, y); c.scale(k, k);
    c.strokeStyle = '#3f8a2a'; c.lineWidth = 3 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -14 * s); c.stroke();
    c.fillStyle = '#6cc04a';
    c.beginPath(); c.ellipse(-7 * s, -16 * s, 8 * s, 4 * s, -0.5, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(7 * s, -16 * s, 8 * s, 4 * s, 0.5, 0, Math.PI * 2); c.fill();
    c.restore();
    return;
  }
  const hgt = lerp(16, 64, E.out(g)) * s;
  const gold = Math.min(1, g * 1.4);
  for (const dx of [-12, 0, 12]) {
    const tipX = x + dx * s + sway * hgt * 0.25 + dx * 0.25 * s, tipY = y - hgt - (dx === 0 ? 8 * s : 0);
    c.strokeStyle = g < 0.6 ? '#4f9a3a' : '#b99a3a'; c.lineWidth = 3 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x + dx * 0.4 * s, y); c.quadraticCurveTo(x + dx * s, y - hgt * 0.5, tipX, tipY); c.stroke();
    c.fillStyle = `rgb(${Math.round(lerp(108, 240, gold))},${Math.round(lerp(192, 196, gold))},${Math.round(lerp(74, 70, gold))})`;
    c.beginPath(); c.ellipse(tipX, tipY - 8 * s * g, 6 * s, 14 * s * g + 4 * s, sway * 0.3, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath(); c.ellipse(tipX - 2 * s, tipY - 12 * s * g, 2 * s, 6 * s * g + 1, sway * 0.3, 0, Math.PI * 2); c.fill();
  }
}

function coin(c: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number): void {
  const sx = Math.max(0.15, Math.abs(Math.cos(spin)));
  c.save(); c.translate(x, y); c.scale(sx, 1);
  c.fillStyle = '#b8860b'; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffcf3f'; c.beginPath(); c.arc(0, 0, r * 0.82, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff1a0'; c.beginPath(); c.arc(-r * 0.25, -r * 0.25, r * 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
}

export const FARM_INTRO = sceneIntro({
  background: '#2f6f9e',
  dimColor: '20,30,20',
  scene(c, t, w, h, u) {
    const land = w > h, cx = w / 2, k = land ? 1 : 1.2;
    const horizon = h * (land ? 0.47 : 0.4);
    // the sky, the sun and its slow rays, drifting clouds
    const sky = c.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#3b8fd0'); sky.addColorStop(1, '#bfe6ff');
    c.fillStyle = sky; c.fillRect(-20, -20, w + 40, horizon + 40);
    const sx = land ? w * 0.82 : w * 0.78, sy = h * (land ? 0.16 : 0.1), sr = 46 * u * k;
    c.save(); c.translate(sx, sy); c.rotate(t * 0.25);
    c.fillStyle = 'rgba(255,240,170,0.35)';
    for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(-8 * u * k, sr * 1.15); c.lineTo(8 * u * k, sr * 1.15); c.lineTo(0, sr * 2); c.fill(); }
    c.restore();
    c.fillStyle = '#ffcf3f'; c.beginPath(); c.arc(sx, sy, sr, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffe680'; c.beginPath(); c.arc(sx - sr * 0.2, sy - sr * 0.2, sr * 0.6, 0, Math.PI * 2); c.fill();
    for (let i = 0; i < 4; i++) {
      const cxp = ((i * 0.31 + t * 0.012 * (1 + i * 0.3)) % 1.2 - 0.1) * w;
      cloud(c, cxp, h * (land ? 0.1 + (i % 2) * 0.12 : 0.06 + (i % 2) * 0.08), (26 + (i % 3) * 8) * u * k);
    }
    // the meadows: two rolling hills and the grass
    c.fillStyle = '#7cc46a';
    c.beginPath(); c.moveTo(0, horizon);
    for (let x = 0; x <= w; x += 20 * u) c.lineTo(x, horizon - 40 * u * k - Math.sin(x / (160 * u * k)) * 26 * u * k);
    c.lineTo(w, horizon + 20); c.lineTo(0, horizon + 20); c.fill();
    const grass = c.createLinearGradient(0, horizon, 0, h);
    grass.addColorStop(0, '#5fae48'); grass.addColorStop(1, '#3f8a2a');
    c.fillStyle = grass; c.fillRect(-20, horizon, w + 40, h);
    // the barn on the left, the fence along the field
    barn(c, land ? cx - 410 * u : cx - 190 * u, horizon + 10 * u, 0.9 * u * k);
    const fy = horizon + 30 * u * k;
    c.fillStyle = WOOD;
    for (let x = 0; x < w; x += 70 * u * k) c.fillRect(x, fy - 34 * u * k, 8 * u * k, 40 * u * k);
    c.fillRect(0, fy - 28 * u * k, w, 6 * u * k);
    c.fillRect(0, fy - 12 * u * k, w, 6 * u * k);
    // the hen pecking by the fence
    const peck = Math.max(0, Math.sin(t * 5)) ** 3;
    hen(c, land ? cx + 470 * u : cx + 220 * u, fy + 30 * u * k, 1.5 * u * k, peck);
    // clovers in the grass
    for (const [px, py, s] of land
      ? [[0.07, 0.86, 13], [0.93, 0.72, 11], [0.18, 0.62, 9], [0.86, 0.9, 12]]
      : [[0.1, 0.9, 13], [0.9, 0.86, 12], [0.12, 0.5, 9], [0.88, 0.52, 9]]) {
      clover(c, w * px, h * py, s * u * k);
    }

    // the field: rows of tilled mounds
    const colsN = land ? 5 : 3, rowsN = land ? 2 : 3;
    const pw = (land ? 140 : 168) * u, ph = (land ? 80 : 92) * u, gap = 14 * u;
    const fw = colsN * pw + (colsN - 1) * gap, fh = rowsN * ph + (rowsN - 1) * gap;
    const fx0 = cx - fw / 2, fy0 = land ? h * 0.55 : h * 0.52;
    c.fillStyle = 'rgba(40,24,10,0.3)'; c.beginPath(); c.roundRect(fx0 - 18 * u, fy0 - 14 * u, fw + 36 * u, fh + 30 * u, 18 * u); c.fill();
    const spots: { x: number; y: number; i: number }[] = [];
    let i = 0;
    for (let r = 0; r < rowsN; r++) for (let q = 0; q < colsN; q++, i++) {
      const x = fx0 + q * (pw + gap), y = fy0 + r * (ph + gap);
      c.fillStyle = SOIL_DARK; c.beginPath(); c.roundRect(x, y + 6 * u, pw, ph, 14 * u); c.fill();
      c.fillStyle = SOIL; c.beginPath(); c.roundRect(x, y, pw, ph, 14 * u); c.fill();
      c.strokeStyle = 'rgba(60,36,16,0.5)'; c.lineWidth = 3 * u;
      for (let l = 1; l < 3; l++) { c.beginPath(); c.moveTo(x + 12 * u, y + l * ph / 3); c.lineTo(x + pw - 12 * u, y + l * ph / 3); c.stroke(); }
      spots.push({ x: x + pw / 2, y: y + ph * 0.72, i });
    }
    // seedlings, wheat, and the harvest sweeping across: each bunch pops into a coin
    const top = { x: cx, y: h * (land ? 0.2 : 0.2) };
    const cs = u * k * (land ? 1.25 : 1.3);              // the crops' scale
    for (const p of spots) {
      const sprout = seg(t, SPROUT + p.i * 0.045, SPROUT + p.i * 0.045 + 0.25);
      const g = seg(t, GROW + p.i * 0.035, GROW + p.i * 0.035 + 0.5);
      const hv = HARVEST + p.i * STEP;
      const sway = Math.sin(t * 2.4 + p.i) * 0.5;
      if (t < hv) crop(c, p.x, p.y, cs, sprout, g, sway);
      else if (t < hv + 0.12) {
        const pop = 1 + 0.5 * seg(t, hv, hv + 0.12);
        c.save(); c.translate(p.x, p.y); c.scale(pop, pop); c.globalAlpha = 1 - seg(t, hv, hv + 0.12);
        crop(c, 0, 0, cs, 1, 1, sway);
        c.restore(); c.globalAlpha = 1;
      }
      // the pop's sparkles and the coin flying up
      const s = t - hv;
      if (s > 0 && s < 0.6) {
        const r = introRng(p.i + 3);
        c.fillStyle = '#ffe680';
        for (let n = 0; n < 6; n++) {
          const a = -Math.PI * r(), v = (80 + r() * 120) * u;
          c.globalAlpha = 1 - s / 0.6;
          c.beginPath(); c.arc(p.x + Math.cos(a) * v * s, p.y - 30 * u + Math.sin(a) * v * s, 6 * u * k, 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
      }
      const fly = seg(t, hv, hv + FLY);
      if (fly > 0 && fly < 1) {
        const e = E.inOut(fly);
        coin(c, lerp(p.x, top.x, e), lerp(p.y - 40 * u, top.y, e) - Math.sin(Math.PI * fly) * 60 * u, 21 * u * k, t * 10 + p.i);
      }
    }
    // the coins gather in a burst of gold up top
    const last = HARVEST + (spots.length - 1) * STEP + FLY;
    const gather = seg(t, HARVEST + 0.5, last);
    if (gather > 0 && t < last + 0.1) coin(c, top.x, top.y, (26 + 16 * gather) * u * k, t * 6);
    const s = t - last;
    if (s > 0) {
      const ring = seg(t, last, last + 0.5);
      if (ring < 1) {
        c.strokeStyle = `rgba(255,207,63,${1 - ring})`; c.lineWidth = 6 * u * (1 - ring) + 1;
        c.beginPath(); c.arc(top.x, top.y, 120 * u * k * E.out(ring), 0, Math.PI * 2); c.stroke();
      }
      const r = introRng(40);
      for (let n = 0; n < 22; n++) {
        const a = r() * Math.PI * 2, v = (150 + r() * 300) * u, life = 0.7 + r() * 0.5;
        if (s > life) continue;
        c.globalAlpha = 1 - s / life;
        if (n % 3 === 0) clover(c, top.x + Math.cos(a) * v * s, top.y + Math.sin(a) * v * s + 140 * u * s * s, 11 * u * k);
        else coin(c, top.x + Math.cos(a) * v * s, top.y + Math.sin(a) * v * s + 140 * u * s * s, 12 * u * k, s * 12 + n);
      }
      c.globalAlpha = 1;
    }
    // butterflies fluttering over the meadow
    for (let n = 0; n < 2; n++) {
      const bx = w * (0.3 + 0.4 * n) + Math.sin(t * 0.9 + n * 2) * 90 * u, by = horizon + 50 * u + Math.sin(t * 1.7 + n) * 30 * u;
      const f = Math.abs(Math.sin(t * 14 + n));
      c.fillStyle = n ? '#ffd23f' : '#ff8fb8';
      c.beginPath(); c.ellipse(bx - 6 * u * f, by, 7 * u * f + 1, 5 * u, 0, 0, Math.PI * 2); c.ellipse(bx + 6 * u * f, by, 7 * u * f + 1, 5 * u, 0, 0, Math.PI * 2); c.fill();
    }
  },
});
