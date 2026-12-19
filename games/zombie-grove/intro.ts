// Zombie Grove's boot intro (src/core/intro-kit.ts `sceneIntro`): the forest camp at night under a
// full moon, the campfire crackling in the clearing. Goofy cartoon zombies shamble out of the trees
// from every side; the survivor by the fire winds up and lets go a ring of green light that poofs
// them all into puffs of smoke and stars, their gems hop up and zip to the hero, and a golden
// level-up burst crowns it; then the logo lands. Painted on a 2D canvas in the theme's toxic green
// and mossy browns, nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const TAU = Math.PI * 2;
const INK = '#0b1208';

const WIND = 1.86;     // the hero winds up
const BURST = 2.08;    // the ring of light goes off
const RING_T = 0.4;    // its sweep to the edge of the clearing
const GEMS = 2.55;     // the gems start flying in
const LEVEL = 3.0;     // level up

/** The zombies: angle round the clearing, when they step out, their shirt colour and size. */
const ZOMBIES = [
  { a: 0.25, at: 0.5, shirt: '#6a4a8a', k: 1 }, { a: 1.0, at: 0.7, shirt: '#8a4a3a', k: 0.92 },
  { a: 1.75, at: 0.55, shirt: '#3a5a8a', k: 1.05 }, { a: 2.55, at: 0.8, shirt: '#7a6a3a', k: 0.95 },
  { a: 3.3, at: 0.6, shirt: '#5a3a6a', k: 1.1 }, { a: 4.25, at: 0.75, shirt: '#3a6a5a', k: 0.9 },
  { a: 5.25, at: 0.65, shirt: '#8a5a2a', k: 1 },
];

const cache = new Map<string, HTMLCanvasElement>();
function sprite(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let s = cache.get(key);
  if (!s) {
    s = document.createElement('canvas');
    s.width = Math.max(1, Math.ceil(w)); s.height = Math.max(1, Math.ceil(h));
    paint(s.getContext('2d')!);
    cache.set(key, s);
  }
  return s;
}

/** A dark pine, its foot at (x, y). */
function pine(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string): void {
  c.fillStyle = col;
  c.fillRect(x - s * 0.06, y - s * 0.2, s * 0.12, s * 0.2);
  for (let i = 0; i < 3; i++) {
    const by = y - s * (0.15 + i * 0.27), hw = s * (0.4 - i * 0.1);
    c.beginPath(); c.moveTo(x - hw, by); c.lineTo(x, by - s * 0.44); c.lineTo(x + hw, by); c.closePath(); c.fill();
  }
}

/** A round bushy tree crown, its foot at (x, y). */
function bushTree(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string, hi: string): void {
  c.fillStyle = '#1a120a'; c.fillRect(x - s * 0.07, y - s * 0.4, s * 0.14, s * 0.4);
  c.fillStyle = col;
  for (const [dx, dy, r] of [[0, -0.62, 0.36], [-0.26, -0.48, 0.26], [0.26, -0.5, 0.27]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, TAU); c.fill(); }
  c.fillStyle = hi; c.beginPath(); c.arc(x - s * 0.1, y - s * 0.76, s * 0.12, 0, TAU); c.fill();
}

/** The night sky, the moon, the trees round the clearing and its moonlit grass: painted once per size. */
function backdrop(w: number, h: number, u: number, cx: number, cy: number, R: number, RY: number, dpr: number): HTMLCanvasElement {
  return sprite(`bg|${Math.round(w)}|${Math.round(h)}|${dpr}`, w * dpr, h * dpr, (c) => {
    c.scale(dpr, dpr);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0a1420'); g.addColorStop(0.3, '#0f2218'); g.addColorStop(1, '#0c1a10');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = introRng(12);
    for (let i = 0; i < 50; i++) { c.fillStyle = `rgba(230,255,220,${0.25 + r() * 0.5})`; c.fillRect(r() * w, r() * (cy - RY) * 0.8, 1.6 * u, 1.6 * u); }
    // the full moon with a sickly green haze
    const mx = w * 0.8, my = Math.max(70 * u, (cy - RY) * 0.4), mr = 48 * u;
    const halo = c.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 3.5);
    halo.addColorStop(0, 'rgba(200,255,150,0.3)'); halo.addColorStop(1, 'rgba(200,255,150,0)');
    c.fillStyle = halo; c.fillRect(0, 0, w, h);
    const mg = c.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
    mg.addColorStop(0, '#fbffe8'); mg.addColorStop(0.65, '#dfe9b0'); mg.addColorStop(1, '#a9bd78');
    c.fillStyle = mg; c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fill();
    c.fillStyle = 'rgba(110,130,70,0.25)';
    for (const [dx, dy, rr] of [[-0.3, -0.2, 0.2], [0.3, 0.25, 0.16], [0.05, 0.45, 0.1]]) { c.beginPath(); c.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, TAU); c.fill(); }
    // the forest floor and the moonlit clearing
    c.fillStyle = '#132a18'; c.fillRect(0, cy - RY * 1.25, w, h);
    const cl = c.createRadialGradient(cx, cy, 10 * u, cx, cy, R * 1.15);
    cl.addColorStop(0, 'rgba(120,170,90,0.55)'); cl.addColorStop(0.7, 'rgba(60,110,50,0.35)'); cl.addColorStop(1, 'rgba(30,60,30,0)');
    c.save(); c.translate(cx, cy); c.scale(1, RY / R);
    c.fillStyle = cl; c.beginPath(); c.arc(0, 0, R * 1.15, 0, TAU); c.fill();
    c.restore();
    // grass tufts
    c.strokeStyle = 'rgba(140,200,100,0.35)'; c.lineWidth = 2 * u; c.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const x = r() * w, y = cy - RY * 1.2 + r() * (h - cy + RY * 1.2), s = (4 + r() * 5) * u;
      c.beginPath(); c.moveTo(x - s * 0.5, y - s); c.lineTo(x, y); c.lineTo(x + s * 0.5, y - s); c.stroke();
    }
    // the tree line behind the clearing: pines and round crowns
    const back = introRng(31);
    for (let x = -30 * u; x < w + 30 * u; x += (34 + back() * 30) * u) {
      const y = cy - RY * 1.18 + back() * 24 * u, s = (110 + back() * 70) * u;
      if (back() < 0.6) pine(c, x, y, s, back() < 0.5 ? '#0a1a10' : '#0e2214');
      else bushTree(c, x, y, s * 0.9, '#10261a', '#1a3a24');
    }
  });
}

/** A cartoon zombie, front on, feet at (0, 0), `s` tall: big round head, button eyes, arms out. */
function zombie(c: CanvasRenderingContext2D, s: number, shirt: string, walk: number, blink: boolean): void {
  c.lineCap = 'round'; c.lineJoin = 'round';
  // stubby legs, waddling
  c.strokeStyle = '#3a3048'; c.lineWidth = s * 0.12;
  for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * s * 0.08, -s * 0.3); c.lineTo(k * s * 0.1, -s * 0.04 - Math.max(0, k * walk) * s * 0.06); c.stroke(); }
  // the body in a ragged shirt
  c.fillStyle = shirt;
  c.beginPath();
  c.moveTo(-s * 0.18, -s * 0.6); c.lineTo(s * 0.18, -s * 0.6); c.lineTo(s * 0.21, -s * 0.28);
  c.lineTo(s * 0.12, -s * 0.24); c.lineTo(s * 0.05, -s * 0.29); c.lineTo(-s * 0.04, -s * 0.23); c.lineTo(-s * 0.13, -s * 0.28); c.lineTo(-s * 0.21, -s * 0.24);
  c.closePath(); c.fill();
  // arms held out in front (seen front on: short and level)
  c.strokeStyle = '#7ac24a'; c.lineWidth = s * 0.09;
  for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * s * 0.17, -s * 0.54); c.lineTo(k * s * 0.3, -s * 0.5 + walk * k * s * 0.03); c.stroke(); }
  // the big green head with a tuft
  const hy = -s * 0.8;
  c.fillStyle = '#8ad85a'; c.beginPath(); c.ellipse(0, hy, s * 0.25, s * 0.22, 0, 0, TAU); c.fill();
  c.fillStyle = 'rgba(40,90,20,0.3)'; c.beginPath(); c.ellipse(s * 0.06, hy + s * 0.08, s * 0.17, s * 0.1, 0, 0, Math.PI); c.fill();
  c.strokeStyle = '#3a6a1a'; c.lineWidth = s * 0.03;
  c.beginPath(); c.moveTo(-s * 0.02, hy - s * 0.21); c.quadraticCurveTo(s * 0.04, hy - s * 0.32, s * 0.09, hy - s * 0.27); c.stroke();
  // goofy eyes: one big, one small, and a stitched grin
  c.fillStyle = '#fffbe8';
  c.beginPath(); c.arc(-s * 0.09, hy - s * 0.02, s * 0.075, 0, TAU); c.arc(s * 0.1, hy - s * 0.01, s * 0.06, 0, TAU); c.fill();
  c.fillStyle = INK;
  if (blink) { c.fillRect(-s * 0.15, hy - s * 0.02, s * 0.12, s * 0.02); c.fillRect(s * 0.05, hy - s * 0.01, s * 0.1, s * 0.02); }
  else { c.beginPath(); c.arc(-s * 0.08, hy - s * 0.01, s * 0.03, 0, TAU); c.arc(s * 0.1, hy, s * 0.025, 0, TAU); c.fill(); }
  c.strokeStyle = '#2a4a12'; c.lineWidth = s * 0.02;
  c.beginPath(); c.moveTo(-s * 0.08, hy + s * 0.1); c.quadraticCurveTo(0, hy + s * 0.14, s * 0.09, hy + s * 0.09); c.stroke();
  for (const x of [-0.04, 0.01, 0.06]) { c.beginPath(); c.moveTo(x * s, hy + s * 0.09); c.lineTo(x * s, hy + s * 0.14); c.stroke(); }
}

/** The survivor, front on, feet at (0, 0): a teal jacket, a lantern held up for the burst. */
function hero(c: CanvasRenderingContext2D, s: number, raise: number, cheer: number, t: number): { lx: number; ly: number } {
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = '#2a2a3a'; c.lineWidth = s * 0.11;
  for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * s * 0.07, -s * 0.32); c.lineTo(k * s * (0.09 + raise * 0.03), -s * 0.04); c.stroke(); }
  c.fillStyle = '#5a3a22'; for (const k of [-1, 1]) { c.beginPath(); c.ellipse(k * s * (0.1 + raise * 0.03), -s * 0.03, s * 0.07, s * 0.035, 0, 0, TAU); c.fill(); }
  c.fillStyle = '#2a8a8a'; c.beginPath(); c.roundRect(-s * 0.17, -s * 0.64, s * 0.34, s * 0.36, s * 0.09); c.fill();
  c.fillStyle = '#1f6a6a'; c.fillRect(-s * 0.02, -s * 0.62, s * 0.04, s * 0.32);
  c.fillStyle = '#c0782a'; c.fillRect(-s * 0.17, -s * 0.38, s * 0.34, s * 0.04);
  // the left arm at the side (up on the cheer), the right arm with the lantern
  c.strokeStyle = '#2a8a8a'; c.lineWidth = s * 0.085;
  c.beginPath(); c.moveTo(-s * 0.14, -s * 0.58); c.lineTo(-s * lerp(0.24, 0.22, cheer), -s * lerp(0.36, 0.95, cheer)); c.stroke();
  const lx = s * lerp(0.3, 0.12, raise), ly = -s * lerp(0.38, 1.12, raise);
  c.beginPath(); c.moveTo(s * 0.14, -s * 0.58); c.lineTo(s * lerp(0.26, 0.16, raise), -s * lerp(0.46, 0.88, raise)); c.stroke();
  c.fillStyle = '#f0c49a';
  c.beginPath(); c.arc(-s * lerp(0.24, 0.22, cheer), -s * lerp(0.36, 0.95, cheer), s * 0.045, 0, TAU); c.fill();
  // the head: skin, brown hair, a determined grin
  const hy = -s * 0.8;
  c.fillStyle = '#f0c49a'; c.beginPath(); c.arc(0, hy, s * 0.17, 0, TAU); c.fill();
  c.fillStyle = '#4a2a16'; c.beginPath(); c.arc(0, hy - s * 0.03, s * 0.18, Math.PI * 1.02, Math.PI * 1.98); c.fill();
  c.beginPath(); c.moveTo(-s * 0.05, hy - s * 0.15); c.lineTo(s * 0.12, hy - s * 0.2); c.lineTo(s * 0.08, hy - s * 0.08); c.fill();
  c.fillStyle = INK; c.beginPath(); c.arc(-s * 0.06, hy, s * 0.02, 0, TAU); c.arc(s * 0.06, hy, s * 0.02, 0, TAU); c.fill();
  c.strokeStyle = '#7a3a20'; c.lineWidth = s * 0.02; c.beginPath(); c.arc(0, hy + s * 0.05, s * 0.06, 0.2, Math.PI - 0.2); c.stroke();
  // the lantern: a brass frame round a green-white flame
  const fl = 1 + 0.1 * Math.sin(t * 17);
  const glow = c.createRadialGradient(lx, ly, 2, lx, ly, s * 0.5 * fl);
  glow.addColorStop(0, 'rgba(200,255,150,0.6)'); glow.addColorStop(1, 'rgba(156,255,58,0)');
  c.fillStyle = glow; c.fillRect(lx - s * 0.5, ly - s * 0.5, s, s);
  c.fillStyle = '#c0902a'; c.fillRect(lx - s * 0.06, ly - s * 0.1, s * 0.12, s * 0.03); c.fillRect(lx - s * 0.06, ly + s * 0.07, s * 0.12, s * 0.03);
  c.fillStyle = '#eaffc8'; c.beginPath(); c.roundRect(lx - s * 0.045, ly - s * 0.07, s * 0.09, s * 0.14, s * 0.02); c.fill();
  c.strokeStyle = '#8a6a1a'; c.lineWidth = s * 0.015; c.stroke();
  return { lx, ly };
}

/** A cut crystal (the XP gem). */
function gem(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = '#3ee6ff';
  c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.7, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.7, y); c.closePath(); c.fill();
  c.fillStyle = '#c8faff'; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.7, y); c.lineTo(x, y); c.closePath(); c.fill();
  c.strokeStyle = '#0a4a6a'; c.lineWidth = Math.max(1, r * 0.15); c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.7, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.7, y); c.closePath(); c.stroke();
}

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fill();
}

export const GROVE_INTRO = sceneIntro({
  background: '#0a1420',
  dimColor: '4,10,5',
  scene(c, t, w, h, u, kit) {
    const dpr = kit.dpr;
    const portrait = h > w;
    const cx = w / 2, cy = portrait ? h * 0.47 : h * 0.47;
    const R = portrait ? Math.min(w * 0.46, 340 * u) : Math.min(w * 0.4, 520 * u);
    const RY = portrait ? R * 0.95 : R * 0.46;
    c.drawImage(backdrop(w, h, u, cx, cy, R, RY, dpr), 0, 0, w, h);
    const S = portrait ? 150 * u : 128 * u;

    // the campfire beside the hero: logs, flames, a warm pool of light
    const fx = cx - S * 0.75, fy = cy - S * 0.15;
    const fl = 1 + 0.08 * Math.sin(t * 15) + 0.05 * Math.sin(t * 37);
    const pool = c.createRadialGradient(fx, fy, 10 * u, fx, fy, S * 2.2 * fl);
    pool.addColorStop(0, 'rgba(255,170,70,0.35)'); pool.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = pool; c.fillRect(fx - S * 2.3, fy - S * 2.3, S * 4.6, S * 4.6);
    c.fillStyle = '#5a3a22';
    for (const a of [-0.4, 0.4]) { c.save(); c.translate(fx, fy); c.rotate(a); c.beginPath(); c.roundRect(-S * 0.28, -S * 0.04, S * 0.56, S * 0.08, S * 0.04); c.fill(); c.restore(); }
    for (const [k, col] of [[1, '#f0601a'], [0.7, '#ffa830'], [0.4, '#fff0a0']] as const) {
      const s2 = S * 0.32 * k * fl;
      c.fillStyle = col;
      c.beginPath(); c.moveTo(fx, fy - s2 * 1.5); c.bezierCurveTo(fx + s2 * 0.6, fy - s2 * 0.8, fx + s2 * 0.6, fy, fx, fy);
      c.bezierCurveTo(fx - s2 * 0.6, fy, fx - s2 * 0.6, fy - s2 * 0.8, fx, fy - s2 * 1.5); c.fill();
    }
    const er = introRng(2);
    for (let i = 0; i < 6; i++) {
      const life = ((t * 0.8 + er()) % 1);
      c.fillStyle = `rgba(255,200,90,${1 - life})`;
      c.fillRect(fx + (er() - 0.5) * S * 0.3 + Math.sin(t * 3 + i) * 6 * u, fy - S * 0.3 - life * S * 0.9, 3 * u, 3 * u);
    }

    // the zombies, sorted back to front with the hero
    const ringR = seg(t, BURST, BURST + RING_T);
    type Body = { y: number; draw: () => void };
    const bodies: Body[] = [];
    const poofs: Array<{ x: number; y: number; at: number; i: number }> = [];
    ZOMBIES.forEach((z, i) => {
      const walk = seg(t, z.at, BURST);
      const rr = lerp(1.18, 0.5 + (i % 3) * 0.05, walk);
      const poofAt = BURST + (rr / 1.0) * RING_T;
      const x = cx + Math.cos(z.a) * R * rr, y = cy + Math.sin(z.a) * RY * rr;
      poofs.push({ x, y, at: poofAt, i });
      if (t >= poofAt) return;
      // a little rise out of the dark at the tree line
      const rise = E.out(seg(t, z.at - 0.3, z.at + 0.2));
      bodies.push({
        y,
        draw: () => {
          c.save();
          c.translate(x, y);
          c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 0, S * 0.22 * z.k, S * 0.06, 0, 0, TAU); c.fill();
          c.globalAlpha = rise;
          // the waddle: a sway and a bob
          c.rotate(Math.sin(t * 6 + i * 1.7) * 0.12);
          c.translate(0, -Math.abs(Math.sin(t * 6 + i * 1.7)) * S * 0.04);
          // they flinch at the wind-up
          const flinch = seg(t, WIND, BURST);
          c.scale(1 + flinch * 0.06, 1 - flinch * 0.06);
          zombie(c, S * 0.85 * z.k, z.shirt, Math.sin(t * 6 + i * 1.7), Math.sin(t * 1.3 + i * 2) > 0.95);
          c.restore();
        },
      });
    });
    const raise = E.out(seg(t, WIND, BURST)) * (1 - E.inOut(seg(t, BURST + 0.35, BURST + 0.7)));
    const cheer = E.out(seg(t, LEVEL, LEVEL + 0.25));
    let lantern = { lx: cx, ly: cy - S };
    bodies.push({
      y: cy,
      draw: () => {
        c.save();
        c.translate(cx, cy);
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(0, 0, S * 0.24, S * 0.06, 0, 0, TAU); c.fill();
        const hop = cheer > 0 ? Math.abs(Math.sin((t - LEVEL) * 9)) * S * 0.1 * (1 - seg(t, LEVEL + 0.6, LEVEL + 1.2)) : 0;
        c.translate(0, -hop);
        const l = hero(c, S, raise, cheer, t);
        lantern = { lx: cx + l.lx, ly: cy - hop + l.ly };
        c.restore();
      },
    });
    bodies.sort((a, b) => a.y - b.y).forEach((b) => b.draw());

    // the ring of light sweeping the clearing
    if (ringR > 0 && ringR < 1) {
      const rr = E.out(ringR) * 1.05;
      c.save();
      c.translate(cx, cy - S * 0.3); c.scale(1, RY / R);
      c.strokeStyle = `rgba(200,255,150,${0.9 * (1 - ringR)})`; c.lineWidth = (26 * (1 - ringR) + 4) * u;
      c.beginPath(); c.arc(0, 0, R * rr, 0, TAU); c.stroke();
      c.strokeStyle = `rgba(255,255,255,${1 - ringR})`; c.lineWidth = 6 * u;
      c.beginPath(); c.arc(0, 0, R * rr, 0, TAU); c.stroke();
      c.restore();
    }
    const flash = 1 - seg(t, BURST, BURST + 0.2);
    if (flash > 0 && t >= BURST) {
      c.fillStyle = `rgba(220,255,190,${0.35 * flash})`; c.fillRect(0, 0, w, h);
    }

    // each zombie poofs: a puff of smoke and stars, a gem hops out and later zips to the hero
    for (const p of poofs) {
      const a = t - p.at;
      if (a < 0) continue;
      if (a < 0.7) {
        const r0 = introRng(40 + p.i);
        for (let k = 0; k < 7; k++) {
          const ang = r0() * TAU, v = (30 + r0() * 50) * u;
          c.fillStyle = `rgba(${k % 2 ? '190,210,170' : '140,170,120'},${0.75 * (1 - a / 0.7)})`;
          c.beginPath(); c.arc(p.x + Math.cos(ang) * v * a * 2, p.y - S * 0.5 + Math.sin(ang) * v * a - a * 40 * u, S * (0.12 + r0() * 0.1) * (0.6 + a), 0, TAU); c.fill();
        }
        c.fillStyle = `rgba(255,240,120,${1 - a / 0.7})`;
        for (let k = 0; k < 3; k++) star(c, p.x + Math.cos(k * 2.1 + p.i) * S * 0.3 * (0.4 + a * 2), p.y - S * 0.7 - a * 60 * u, S * 0.07, a * 6 + k);
      }
      // the gem: hops up, sits, then flies to the lantern
      const go = GEMS + p.i * 0.05;
      const fly = seg(t, go, go + 0.32);
      if (fly >= 1) continue;
      const hopY = Math.sin(Math.PI * Math.min(1, a / 0.35)) * S * 0.35;
      const gx = lerp(p.x, lantern.lx, E.inOut(fly) ** 1.2), gy = lerp(p.y - S * 0.2 - hopY, lantern.ly, E.inOut(fly));
      if (fly > 0) {
        c.strokeStyle = 'rgba(62,230,255,0.4)'; c.lineWidth = 4 * u;
        c.beginPath(); c.moveTo(gx, gy); c.lineTo(lerp(gx, p.x, 0.25), lerp(gy, p.y - S * 0.2, 0.25)); c.stroke();
      }
      gem(c, gx, gy + Math.sin(t * 6 + p.i) * 3 * u, S * 0.09 * (1 - fly * 0.4));
    }
    // level up: a golden column and ring round the hero, sparkles climbing it
    const lv = t - LEVEL;
    if (lv > 0) {
      const p = seg(t, LEVEL, LEVEL + 0.5);
      const fade = 1 - seg(t, LEVEL + 0.9, LEVEL + 2);
      if (fade > 0) {
        const col = c.createLinearGradient(0, cy, 0, cy - S * 2.4);
        col.addColorStop(0, `rgba(255,220,90,${0.5 * fade})`); col.addColorStop(1, 'rgba(255,220,90,0)');
        c.fillStyle = col; c.fillRect(cx - S * 0.35 * (0.5 + p * 0.5), cy - S * 2.4, S * 0.7 * (0.5 + p * 0.5), S * 2.4);
        c.save(); c.translate(cx, cy); c.scale(1, 0.35);
        c.strokeStyle = `rgba(255,230,120,${fade * (1 - p * 0.5)})`; c.lineWidth = 6 * u;
        c.beginPath(); c.arc(0, 0, S * (0.3 + p * 0.6), 0, TAU); c.stroke();
        c.restore();
        c.fillStyle = `rgba(255,250,200,${fade})`;
        for (let k = 0; k < 8; k++) {
          const q = ((lv * 1.2 + k / 8) % 1);
          star(c, cx + Math.cos(k * 2.4 + lv * 3) * S * 0.3, cy - q * S * 2, S * 0.05 * (1 - q * 0.5), lv * 4 + k);
        }
      }
    }
    // mist drifting low over the clearing, fireflies in it
    const mr = introRng(66);
    for (let i = 0; i < 5; i++) {
      const y = cy - RY * 0.9 + mr() * RY * 2, x = ((mr() * w * 1.3 + t * (10 + i * 4) * u) % (w * 1.3)) - w * 0.15;
      c.fillStyle = 'rgba(180,220,170,0.06)';
      c.beginPath(); c.ellipse(x, y, 180 * u, 30 * u, 0, 0, TAU); c.fill();
    }
    for (let i = 0; i < 14; i++) {
      const x = mr() * w + Math.sin(t * 0.8 + i) * 20 * u, y = cy - RY * 1.1 + mr() * RY * 2.2 + Math.cos(t + i * 2) * 12 * u;
      const a = 0.3 + 0.5 * Math.max(0, Math.sin(t * 2.6 + i * 1.9));
      c.fillStyle = `rgba(156,255,58,${a})`; c.beginPath(); c.arc(x, y, 2.2 * u, 0, TAU); c.fill();
    }
    // a couple of bushes in the foreground corners
    for (const [x, k] of [[-20 * u, 1], [w + 20 * u, -1]] as const) bushTree(c, x + k * 40 * u, h + 20 * u, 200 * u, '#08160c', '#0e2214');
  },
});
