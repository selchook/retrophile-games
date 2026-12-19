// Relic Ruins' boot intro (src/core/intro-kit.ts `sceneIntro`): a dark sandstone chamber lit only
// by the explorer's torch. The explorer walks in, shoves a crate onto a pressure plate, the plate's
// gold ring lights, the stone gate in the arch grinds up and the relic chest inside bursts open in
// gold light and sparkles.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { INK, SAND, GOLD, css, stone, frieze, ivy, flame } from './paint';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const WALK = [0.9, 1.6];            // the explorer walks in to the crate
const PUSH = [1.65, 2.2];           // the crate slides onto the plate
const CLICK = 2.2;                  // the plate locks
const GATE = [2.3, 2.75];           // the gate grinds up
const OPEN = [2.8, 3.05];           // the chest opens

// the back wall (sandstone blocks, a frieze, ivy), painted once per size
const walls = new Map<string, HTMLCanvasElement>();
function wallLayer(w: number, floorY: number, s: number): HTMLCanvasElement {
  const key = `${Math.round(w)}|${Math.round(floorY)}|${s.toFixed(3)}`;
  const hit = walls.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(floorY);
  const c = cv.getContext('2d')!;
  const bh = 58 * s, bw = 120 * s;
  for (let row = 0, y = floorY - bh; y > -bh; row++, y -= bh) {
    for (let x = -(row % 2) * bw / 2, i = 0; x < w; x += bw, i++) {
      c.save();
      c.beginPath(); c.rect(x + 2 * s, y + 2 * s, bw - 4 * s, bh - 4 * s); c.clip();
      stone(c, x, y, bw, bh, row % 3 === 1 && i % 4 === 2 ? 0xb08a58 : SAND, row * 31 + i * 7);
      c.restore();
      c.fillStyle = 'rgba(30,18,8,0.55)';
      c.fillRect(x, y + bh - 2 * s, bw, 2 * s); c.fillRect(x + bw - 2 * s, y, 2 * s, bh);
    }
  }
  frieze(c, 0, floorY * 0.12, w, 20 * s);
  const r = introRng(3);
  for (let i = 0; i < 5; i++) ivy(c, r() * w, floorY * 0.12 + 18 * s, (80 + r() * 140) * s, Math.PI / 2 + (r() - 0.5) * 0.8, 11 + i * 5, s);
  walls.set(key, cv);
  return cv;
}

// the dark: one canvas reused, the lights cut out of it
let darkCv: HTMLCanvasElement | null = null;

/** The relic chest (front view), its middle at (x, y), the lid opened by `open` 0..1. */
function chest(c: CanvasRenderingContext2D, x: number, y: number, s: number, open: number): void {
  c.save();
  c.translate(x, y);
  c.lineWidth = s * 0.1; c.strokeStyle = INK; c.lineJoin = 'round';
  const g = c.createLinearGradient(0, -s, 0, s * 0.8);
  g.addColorStop(0, '#fff0a0'); g.addColorStop(0.5, css(GOLD)); g.addColorStop(1, '#8a5a10');
  // the lid, swung back
  c.save();
  c.translate(0, -s * 0.15);
  c.scale(1, 1 - 1.6 * open);
  c.fillStyle = g;
  c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(-s, -s * 0.8, 0, -s * 0.8); c.quadraticCurveTo(s, -s * 0.8, s, 0); c.closePath(); c.fill(); c.stroke();
  c.restore();
  if (open > 0) {
    // the glow inside
    c.fillStyle = '#fff6c8';
    c.beginPath(); c.ellipse(0, -s * 0.15, s * 0.95, s * 0.22 * open, 0, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = g;
  c.beginPath(); c.roundRect(-s, -s * 0.15, s * 2, s * 0.95, s * 0.12); c.fill(); c.stroke();
  c.fillStyle = '#5a3a10'; c.fillRect(-s * 0.16, -s * 0.1, s * 0.32, s * 0.36);
  c.strokeStyle = 'rgba(90,50,10,0.8)'; c.lineWidth = s * 0.08;
  for (const sx of [-0.55, 0.55]) { c.beginPath(); c.moveTo(sx * s, -s * 0.12); c.lineTo(sx * s, s * 0.78); c.stroke(); }
  c.restore();
}

/** The explorer, side view facing right: pith helmet, satchel, torch held high. `push` leans in. */
function explorer(c: CanvasRenderingContext2D, x: number, y: number, s: number, step: number, push: number, t: number): { tx: number; ty: number } {
  c.save();
  c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath(); c.ellipse(0, 0, 30 * s, 7 * s, 0, 0, Math.PI * 2); c.fill();
  const lean = push * 0.28;
  // legs: a stride
  const sw = Math.sin(step) * 0.45;
  for (const [k, col] of [[-1, '#5a4a30'], [1, '#6e5a3a']] as [number, string][]) {
    c.save();
    c.translate(0, -44 * s);
    c.rotate(k * sw - lean * 0.6);
    c.fillStyle = col; c.beginPath(); c.roundRect(-6 * s, 0, 12 * s, 40 * s, 5 * s); c.fill();
    c.fillStyle = '#3a2614'; c.beginPath(); c.roundRect(-6 * s, 34 * s, 18 * s, 9 * s, 3 * s); c.fill();
    c.restore();
  }
  c.translate(0, -44 * s - Math.abs(Math.sin(step)) * 2 * s);
  c.rotate(lean);
  // the back arm (holding the torch high)
  c.fillStyle = '#c89a6a';
  c.save(); c.translate(-4 * s, -36 * s); c.rotate(2.5 - push * 0.3);
  c.fillStyle = '#3f7a4a'; c.beginPath(); c.roundRect(-5 * s, 0, 10 * s, 30 * s, 5 * s); c.fill();
  c.restore();
  // the body: a green shirt, a belt, the satchel strap
  c.fillStyle = '#4a8a56'; c.beginPath(); c.roundRect(-14 * s, -44 * s, 28 * s, 46 * s, 9 * s); c.fill();
  c.fillStyle = '#5a3a1e'; c.fillRect(-14 * s, -6 * s, 28 * s, 6 * s);
  c.strokeStyle = '#7a4a22'; c.lineWidth = 4 * s; c.beginPath(); c.moveTo(-10 * s, -42 * s); c.lineTo(12 * s, -6 * s); c.stroke();
  c.fillStyle = '#8a5a2a'; c.beginPath(); c.roundRect(-20 * s, -12 * s, 14 * s, 16 * s, 3 * s); c.fill();
  // the head and the pith helmet
  c.fillStyle = '#e8b88a'; c.beginPath(); c.arc(4 * s, -58 * s, 13 * s, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#1c130b'; c.beginPath(); c.arc(11 * s, -60 * s, 2 * s, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#e0cc98'; c.beginPath(); c.ellipse(3 * s, -64 * s, 22 * s, 5 * s, 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(3 * s, -66 * s, 14 * s, Math.PI, 0); c.fill();
  c.fillStyle = '#a8874e'; c.fillRect(-11 * s, -68 * s, 28 * s, 3 * s);
  // the front arm: reaching out to push
  c.save(); c.translate(6 * s, -36 * s); c.rotate(lerp(-0.25, -1.45, push));
  c.fillStyle = '#4a8a56'; c.beginPath(); c.roundRect(-5 * s, 0, 10 * s, 30 * s, 5 * s); c.fill();
  c.fillStyle = '#e8b88a'; c.beginPath(); c.arc(0, 31 * s, 5 * s, 0, Math.PI * 2); c.fill();
  c.restore();
  c.restore();
  // the torch in the back hand, in screen space (so its flame stays upright)
  const a = 2.5 - push * 0.3 + lean;
  const hx = x + Math.cos(lean) * -4 * s - Math.sin(lean) * -36 * s, hy = y - 44 * s + Math.sin(lean) * -4 * s + Math.cos(lean) * -36 * s;
  const tx = hx - Math.sin(a) * 30 * s, ty = hy + Math.cos(a) * 30 * s;
  c.strokeStyle = '#5a3a1e'; c.lineWidth = 5 * s; c.lineCap = 'round';
  c.beginPath(); c.moveTo(tx + 6 * s, ty + 12 * s); c.lineTo(tx, ty - 10 * s); c.stroke();
  flame(c, tx, ty - 10 * s + Math.sin(t * 20) * s, 11 * s * (1 + 0.08 * Math.sin(t * 13)));
  return { tx, ty: ty - 20 * s };
}

export const RELIC_INTRO = sceneIntro({
  background: '#120c07',
  dimColor: '12,8,4',
  scene(c, t, w, h, u) {
    const tall = h > w * 1.4;
    const s = tall ? w / 600 : Math.min(1.3 * u, w / 1000);
    const k = tall ? 0.72 : 1;           // an upright phone packs the room closer
    const cx = w / 2;
    const floorY = tall ? h * 0.64 : h - 200 * u;
    // the chamber: back wall, then a stone floor
    c.drawImage(wallLayer(w, floorY, s), 0, 0, Math.ceil(w), Math.ceil(floorY));
    const fg = c.createLinearGradient(0, floorY, 0, h);
    fg.addColorStop(0, '#6e5236'); fg.addColorStop(1, '#2a1c10');
    c.fillStyle = fg; c.fillRect(-20, floorY, w + 40, h - floorY + 20);
    c.fillStyle = 'rgba(255,230,180,0.25)'; c.fillRect(-20, floorY, w + 40, 3 * s);

    // the arch with its gate, the chest behind it
    const ax = cx + 230 * s * k, aw = 92 * s, ah = 210 * s, atop = floorY - ah;
    const doorway = new Path2D();
    doorway.moveTo(ax - aw, floorY); doorway.lineTo(ax - aw, atop + aw); doorway.arc(ax, atop + aw, aw, Math.PI, 0); doorway.lineTo(ax + aw, floorY); doorway.closePath();
    c.save();
    c.lineWidth = 34 * s; c.strokeStyle = css(0xb8935e); c.stroke(doorway);
    c.lineWidth = 3 * s; c.strokeStyle = INK; c.stroke(doorway);
    c.fillStyle = '#140d07'; c.fill(doorway);
    c.clip(doorway);
    const open = E.out(seg(t, OPEN[0], OPEN[1]));
    const cg = c.createRadialGradient(ax, floorY - 40 * s, 4 * s, ax, floorY - 40 * s, 140 * s);
    cg.addColorStop(0, `rgba(255,220,120,${0.4 + 0.5 * open})`); cg.addColorStop(1, 'rgba(255,160,40,0)');
    c.fillStyle = cg; c.fillRect(ax - aw, atop, aw * 2, ah);
    chest(c, ax, floorY - 30 * s, 40 * s, open);
    // the gate: a slab of stone that grinds up, shaking a little
    const up = E.inOut(seg(t, GATE[0], GATE[1]));
    const jit = up > 0 && up < 1 ? Math.sin(t * 90) * 1.5 * s : 0;
    c.save();
    c.translate(jit, -up * ah);
    c.beginPath(); c.rect(ax - aw, atop, aw * 2, ah); c.clip();
    stone(c, ax - aw, atop, aw * 2, ah, 0x9a7a4a, 77);
    c.fillStyle = 'rgba(30,18,8,0.5)';
    for (let j = 1; j < 4; j++) c.fillRect(ax - aw, atop + ah * j / 4, aw * 2, 2 * s);
    c.restore();
    c.restore();
    // the gate's dust as it rises
    const gd = t - GATE[0];
    if (gd > 0 && gd < 1.2) {
      const r = introRng(8);
      for (let i = 0; i < 10; i++) {
        const x = ax + (r() - 0.5) * aw * 2, v = (20 + r() * 40) * s;
        c.fillStyle = `rgba(220,200,160,${0.4 * (1 - gd / 1.2)})`;
        c.beginPath(); c.arc(x + (r() - 0.5) * v * gd, floorY - 6 * s - v * gd * 0.5, (6 + 10 * gd) * s, 0, Math.PI * 2); c.fill();
      }
    }

    // the pressure plate, its gold ring lit once the crate is on it
    const plateX = cx - 60 * s * k;
    const lit = seg(t, CLICK, CLICK + 0.25);
    c.fillStyle = '#5a4630'; c.beginPath(); c.ellipse(plateX, floorY + 10 * s, 62 * s, 12 * s, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = t >= CLICK ? '#7a6040' : '#8a6e48';
    c.beginPath(); c.ellipse(plateX, floorY + 8 * s + (t >= CLICK ? 3 * s : 0), 54 * s, 9 * s, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = `rgba(255,${Math.round(lerp(150, 220, lit))},${Math.round(lerp(60, 110, lit))},${0.35 + 0.65 * lit})`;
    c.lineWidth = 3 * s;
    c.beginPath(); c.ellipse(plateX, floorY + 8 * s + (t >= CLICK ? 3 * s : 0), 44 * s, 6 * s, 0, 0, Math.PI * 2); c.stroke();
    // a gold line running from the plate to the arch once it clicks
    const run = seg(t, CLICK, GATE[0] + 0.1);
    if (run > 0) {
      c.strokeStyle = 'rgba(255,214,110,0.9)'; c.lineWidth = 3 * s;
      c.beginPath(); c.moveTo(plateX + 54 * s, floorY + 14 * s); c.lineTo(lerp(plateX + 54 * s, ax - aw, run), floorY + 14 * s); c.stroke();
    }

    // the crate, pushed from its spot onto the plate
    const cs = 74 * s;
    const pushP = E.inOut(seg(t, PUSH[0], PUSH[1]));
    const crateX = lerp(cx - 200 * s * k, plateX, pushP);
    const cy0 = floorY - cs + (t >= CLICK ? 3 * s : 0);
    c.save();
    c.translate(crateX + (pushP > 0 && pushP < 1 ? Math.sin(t * 60) * 1 * s : 0), cy0);
    c.fillStyle = '#9a6a3a'; c.fillRect(-cs / 2, 0, cs, cs);
    c.strokeStyle = '#5a3a1e'; c.lineWidth = 6 * s; c.strokeRect(-cs / 2 + 3 * s, 3 * s, cs - 6 * s, cs - 6 * s);
    c.beginPath(); c.moveTo(-cs / 2 + 6 * s, 6 * s); c.lineTo(cs / 2 - 6 * s, cs - 6 * s); c.stroke();
    c.lineWidth = 2 * s; c.strokeStyle = INK; c.strokeRect(-cs / 2, 0, cs, cs);
    c.restore();
    // dust where the crate scrapes and lands
    const scrape = (t > PUSH[0] && t < CLICK + 0.5) ? 1 : 0;
    if (scrape) {
      const r = introRng(2);
      for (let i = 0; i < 6; i++) {
        const age = ((t * 3 + i / 6) % 1);
        c.fillStyle = `rgba(210,190,150,${0.35 * (1 - age)})`;
        c.beginPath(); c.arc(crateX - cs / 2 - age * 30 * s, floorY - age * 14 * s, (4 + 8 * age) * s * (0.6 + r()), 0, Math.PI * 2); c.fill();
      }
    }

    // the explorer walks in and leans into the crate
    const wk = seg(t, WALK[0], WALK[1]);
    const ex = lerp(-90 * s, cx - 200 * s * k - cs / 2 - 26 * s, E.out(wk)) + (crateX - (cx - 200 * s * k));
    const push = Math.min(1, seg(t, WALK[1] - 0.15, PUSH[0] + 0.05)) * (1 - seg(t, CLICK + 0.1, CLICK + 0.5));
    const step = wk < 1 ? wk * 14 : pushP > 0 && pushP < 1 ? 14 + pushP * 6 : 0;
    const torch = explorer(c, ex, floorY, s * 1.15, step, push, t);

    // the dark: everything outside the torchlight (and, once open, the relic's glow) sinks into night
    const lightR = (230 + 12 * Math.sin(t * 9)) * s;
    darkCv ??= document.createElement('canvas');
    const dk = darkCv;
    const dw = Math.ceil(w / 2), dh = Math.ceil(h / 2);
    if (dk.width !== dw || dk.height !== dh) { dk.width = dw; dk.height = dh; }
    const d = dk.getContext('2d')!;
    d.setTransform(0.5, 0, 0, 0.5, 0, 0);
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, w, h);
    d.fillStyle = 'rgba(10,6,3,0.9)'; d.fillRect(0, 0, w, h);
    d.globalCompositeOperation = 'destination-out';
    const hole = (x: number, y: number, r: number, a: number) => {
      const g = d.createRadialGradient(x, y, r * 0.1, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.6, `rgba(0,0,0,${a * 0.75})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g; d.fillRect(x - r, y - r, r * 2, r * 2);
    };
    if (t > 0.6) hole(torch.tx, torch.ty, lightR * seg(t, 0.6, 1.1), 1);
    hole(ax, floorY - 60 * s, (150 + 260 * open) * s, 0.4 + 0.6 * Math.max(seg(t, GATE[0], GATE[1]) * 0.5, open));
    hole(plateX, floorY, 110 * s * lit, 0.7 * lit);
    c.drawImage(dk, 0, 0, w, h);
    // warm light over the torch's pool
    const warm = c.createRadialGradient(torch.tx, torch.ty, 4 * s, torch.tx, torch.ty, lightR);
    warm.addColorStop(0, 'rgba(255,170,70,0.22)'); warm.addColorStop(1, 'rgba(255,140,40,0)');
    c.fillStyle = warm; c.fillRect(torch.tx - lightR, torch.ty - lightR, lightR * 2, lightR * 2);

    // the relic's reveal: gold rays and sparkles from the open chest
    if (open > 0) {
      const ry = floorY - 50 * s;
      c.save();
      c.translate(ax, ry);
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = `rgba(255,210,110,${0.22 * open})`;
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i - 3) * 0.26 + Math.sin(t * 2 + i) * 0.04;
        const L = (220 + 80 * Math.sin(t * 3 + i)) * s * open;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - 0.06) * L, Math.sin(a - 0.06) * L); c.lineTo(Math.cos(a + 0.06) * L, Math.sin(a + 0.06) * L); c.closePath(); c.fill();
      }
      c.restore();
      const r = introRng(29);
      for (let i = 0; i < 18; i++) {
        const born = OPEN[0] + r() * 1.6, age = t - born;
        if (age < 0 || age > 1) continue;
        const x = ax + (r() - 0.5) * 120 * s + Math.sin(age * 6 + i) * 10 * s, y = ry - age * (80 + r() * 120) * s;
        const sz = (3 + 4 * Math.sin(age * Math.PI)) * s;
        c.fillStyle = `rgba(255,240,170,${1 - age})`;
        c.beginPath(); c.moveTo(x, y - sz * 2); c.lineTo(x + sz * 0.5, y); c.lineTo(x, y + sz * 2); c.lineTo(x - sz * 0.5, y); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(x - sz * 2, y); c.lineTo(x, y + sz * 0.5); c.lineTo(x + sz * 2, y); c.lineTo(x, y - sz * 0.5); c.closePath(); c.fill();
      }
    }
    // motes drifting in the light
    const mr = introRng(13);
    for (let i = 0; i < 24; i++) {
      const x = mr() * w + Math.sin(t * 0.7 + i) * 14 * s, y = (mr() * h * 0.9 - t * 10 * s + h) % h;
      c.fillStyle = `rgba(255,220,160,${0.12 + 0.18 * mr()})`;
      c.fillRect(x, y, 2 * s, 2 * s);
    }
  },
});
