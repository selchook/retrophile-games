// Sushi Rush's boot intro (src/core/intro-kit.ts `sceneIntro`): the warm sushi bar under red paper
// lanterns, rabbit customers at the counter with their orders in bubbles. On the prep board a scoop
// of rice drops onto the plate, the knife flashes and a salmon slice lands on it; the nigiri flies
// up to the rabbit who ordered it, whose bubble pops in petals, and a gold coin spins out.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { blossom } from './menu';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const INK = '#3a1a0e';
const RICE = 1.25, CUT = 1.42, FISH = 1.72, LIFT = 1.9, SERVED = 2.3, COIN = 2.42;

interface Geo { off: number; land: boolean; counterY: number; boardX: number; boardY: number; rabbits: number[]; target: number; s: number }
function geo(w: number, h: number, u: number): Geo {
  const land = w > h;
  if (land) {
    const gap = 300 * u;
    return { off: 260, land, s: u, counterY: h * 0.44, boardX: w / 2, boardY: h * 0.66, rabbits: [w / 2 - gap, w / 2, w / 2 + gap], target: 2 };
  }
  const gap = 250 * u;
  return { off: 198, land, s: u * 1.3, counterY: h * 0.4, boardX: w / 2, boardY: h * 0.63, rabbits: [w / 2 - gap / 2, w / 2 + gap / 2], target: 1 };
}

// the restaurant behind, painted once per size
const rooms = new Map<string, HTMLCanvasElement>();
function room(w: number, h: number, u: number, k: number, G: Geo): HTMLCanvasElement {
  const key = `${w}x${h}|${k}`;
  const hit = rooms.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const c = cv.getContext('2d')!;
  c.scale(k, k);
  const s = G.s;
  // the hinoki wall in vertical slats
  const wall = c.createLinearGradient(0, 0, 0, G.counterY);
  wall.addColorStop(0, '#8a5a32'); wall.addColorStop(1, '#c98f58');
  c.fillStyle = wall; c.fillRect(0, 0, w, G.counterY);
  for (let x = 0; x < w; x += 44 * s) { c.fillStyle = 'rgba(58,26,14,0.22)'; c.fillRect(x, 0, 3 * s, G.counterY); c.fillStyle = 'rgba(255,230,190,0.08)'; c.fillRect(x + 4 * s, 0, 6 * s, G.counterY); }
  // a dark beam along the top and a shelf of little bowls
  c.fillStyle = '#5a3420'; c.fillRect(0, 0, w, 26 * s);
  c.fillStyle = '#4a2a18'; c.fillRect(0, G.counterY - 190 * s, w, 12 * s);
  const r = introRng(8);
  for (let x = 30 * s; x < w; x += 70 * s) {
    if (r() < 0.35) continue;
    c.fillStyle = ['#2f4a8a', '#f4ecd8', '#c2282e', '#3f8a46'][Math.floor(r() * 4)];
    c.beginPath(); c.ellipse(x, G.counterY - 196 * s, 22 * s, 12 * s, 0, Math.PI, Math.PI * 2); c.fill();
  }
  // the counter: a light top, a darker front
  c.fillStyle = '#e8b77a'; c.fillRect(0, G.counterY, w, 26 * s);
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, G.counterY, w, 4 * s);
  const front = c.createLinearGradient(0, G.counterY + 26 * s, 0, G.counterY + 96 * s);
  front.addColorStop(0, '#9a5a2e'); front.addColorStop(1, '#6a3a1c');
  c.fillStyle = front; c.fillRect(0, G.counterY + 26 * s, w, 70 * s);
  // the prep table in front: dark walnut with grain
  const table = c.createLinearGradient(0, G.counterY + 96 * s, 0, h);
  table.addColorStop(0, '#4a2a18'); table.addColorStop(1, '#2a140a');
  c.fillStyle = table; c.fillRect(0, G.counterY + 96 * s, w, h);
  c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1.5;
  for (let y = G.counterY + 110 * s; y < h; y += (9 + r() * 10) * s) {
    c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 30) c.lineTo(x, y + Math.sin(x * 0.01 + y) * 2 * s); c.stroke();
  }
  // the cutting board, the rice tub and the fish block
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.roundRect(G.boardX - 150 * s, G.boardY - 54 * s, 310 * s, 120 * s, 16 * s); c.fill();
  c.fillStyle = '#e8c48e'; c.beginPath(); c.roundRect(G.boardX - 160 * s, G.boardY - 64 * s, 320 * s, 116 * s, 16 * s); c.fill();
  c.strokeStyle = 'rgba(120,70,30,0.35)'; c.lineWidth = 2;
  for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(G.boardX - 150 * s, G.boardY - 64 * s + i * 19 * s); c.lineTo(G.boardX + 150 * s, G.boardY - 64 * s + i * 19 * s); c.stroke(); }
  const tubX = G.boardX - G.off * s, fishX = G.boardX + G.off * s;
  c.fillStyle = '#6a3a1c'; c.beginPath(); c.ellipse(tubX, G.boardY + 10 * s, 70 * s, 30 * s, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#b8783c'; c.fillRect(tubX - 70 * s, G.boardY - 30 * s, 140 * s, 40 * s);
  c.fillStyle = '#f2c14e'; c.fillRect(tubX - 70 * s, G.boardY - 14 * s, 140 * s, 6 * s);
  c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(tubX, G.boardY - 30 * s, 66 * s, 24 * s, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(200,190,170,0.6)';
  for (let i = 0; i < 16; i++) { c.beginPath(); c.ellipse(tubX + (r() - 0.5) * 100 * s, G.boardY - 30 * s + (r() - 0.5) * 30 * s, 3 * s, 1.6 * s, r() * 3, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#3f8a46'; c.beginPath(); c.roundRect(fishX - 72 * s, G.boardY - 30 * s, 144 * s, 60 * s, 8 * s); c.fill();
  const fg = c.createLinearGradient(0, G.boardY - 26 * s, 0, G.boardY + 10 * s);
  fg.addColorStop(0, '#ffb070'); fg.addColorStop(1, '#f06a2a');
  c.fillStyle = fg; c.beginPath(); c.roundRect(fishX - 58 * s, G.boardY - 30 * s, 116 * s, 40 * s, 10 * s); c.fill();
  c.strokeStyle = 'rgba(255,240,225,0.85)'; c.lineWidth = 3 * s;
  for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(fishX + i * 22 * s - 6 * s, G.boardY - 28 * s); c.quadraticCurveTo(fishX + i * 22 * s + 4 * s, G.boardY - 12 * s, fishX + i * 22 * s - 2 * s, G.boardY + 8 * s); c.stroke(); }
  rooms.set(key, cv);
  return cv;
}

function lantern(c: CanvasRenderingContext2D, x: number, y: number, s: number, sway: number): void {
  c.save();
  c.translate(x, y); c.rotate(sway);
  c.strokeStyle = '#2a140a'; c.lineWidth = 2 * s; c.beginPath(); c.moveTo(0, -60 * s); c.lineTo(0, -34 * s); c.stroke();
  const glow = c.createRadialGradient(0, 0, 10 * s, 0, 0, 110 * s);
  glow.addColorStop(0, 'rgba(255,170,90,0.35)'); glow.addColorStop(1, 'rgba(255,170,90,0)');
  c.fillStyle = glow; c.fillRect(-110 * s, -110 * s, 220 * s, 220 * s);
  const g = c.createRadialGradient(-10 * s, -10 * s, 4 * s, 0, 0, 40 * s);
  g.addColorStop(0, '#ff8a6a'); g.addColorStop(0.6, '#d8383a'); g.addColorStop(1, '#8a1418');
  c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, 34 * s, 40 * s, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(90,20,10,0.45)'; c.lineWidth = 1.5 * s;
  for (const e of [-0.5, 0, 0.5]) { c.beginPath(); c.ellipse(0, 0, 34 * s * Math.cos(e * 1.2), 40 * s, 0, 0, Math.PI * 2); c.stroke(); }
  c.fillStyle = '#2a140a'; c.fillRect(-16 * s, -42 * s, 32 * s, 8 * s); c.fillRect(-16 * s, 34 * s, 32 * s, 8 * s);
  c.fillStyle = '#f2c14e'; c.fillRect(-3 * s, 42 * s, 6 * s, 16 * s);
  c.restore();
}

function rabbit(c: CanvasRenderingContext2D, x: number, y: number, s: number, fur: string, shirt: string, t: number, seed: number, happy: number, hop: number): void {
  c.save();
  c.translate(x, y - hop);
  c.lineWidth = 3 * s; c.strokeStyle = INK;
  // shoulders
  c.fillStyle = shirt; c.beginPath(); c.roundRect(-58 * s, -40 * s, 116 * s, 60 * s, 26 * s); c.fill(); c.stroke();
  // ears, wiggling, standing tall when happy
  for (const side of [-1, 1]) {
    const a = side * (0.18 - happy * 0.08) + Math.sin(t * 3 + seed + side) * 0.06;
    c.save(); c.translate(side * 18 * s, -110 * s); c.rotate(a);
    c.fillStyle = fur; c.beginPath(); c.ellipse(0, -46 * s, 15 * s, 46 * s, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#ffb3c6'; c.beginPath(); c.ellipse(0, -44 * s, 7 * s, 34 * s, 0, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  // head
  c.fillStyle = fur; c.beginPath(); c.ellipse(0, -82 * s, 50 * s, 44 * s, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,140,170,0.45)';
  c.beginPath(); c.arc(-28 * s, -70 * s, 9 * s, 0, Math.PI * 2); c.arc(28 * s, -70 * s, 9 * s, 0, Math.PI * 2); c.fill();
  // eyes: dots that blink, or happy arcs
  const blink = (t * 0.7 + seed * 0.37) % 1 < 0.05;
  c.fillStyle = INK; c.strokeStyle = INK; c.lineCap = 'round';
  for (const side of [-1, 1]) {
    if (happy > 0.5) { c.lineWidth = 4 * s; c.beginPath(); c.arc(side * 17 * s, -84 * s, 7 * s, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
    else if (blink) { c.lineWidth = 3 * s; c.beginPath(); c.moveTo(side * 17 * s - 6 * s, -86 * s); c.lineTo(side * 17 * s + 6 * s, -86 * s); c.stroke(); }
    else { c.beginPath(); c.arc(side * 17 * s, -86 * s, 6 * s, 0, Math.PI * 2); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(side * 17 * s + 2 * s, -88 * s, 2 * s, 0, Math.PI * 2); c.fill(); c.fillStyle = INK; }
  }
  c.fillStyle = '#ff7a9a'; c.beginPath(); c.ellipse(0, -72 * s, 6 * s, 4 * s, 0, 0, Math.PI * 2); c.fill();
  c.lineWidth = 2.5 * s; c.beginPath(); c.moveTo(-6 * s, -64 * s); c.quadraticCurveTo(0, -58 * s - happy * 6 * s, 6 * s, -64 * s); c.stroke();
  c.restore();
}

function riceBall(c: CanvasRenderingContext2D, x: number, y: number, s: number, sq = 1): void {
  c.fillStyle = '#fffaf0'; c.strokeStyle = INK; c.lineWidth = 2.5 * s;
  c.beginPath(); c.ellipse(x, y, 40 * s / sq, 17 * s * sq, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = 'rgba(200,190,170,0.6)';
  for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(x + (-25 + i * 10) * s, y + (i % 2 ? 4 : -2) * s, 2.6 * s, 1.4 * s, 0.4, 0, Math.PI * 2); c.fill(); }
}

function salmon(c: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number): void {
  c.save(); c.translate(x, y); c.rotate(rot);
  const p = new Path2D();
  p.moveTo(-46 * s, 4 * s); p.quadraticCurveTo(-40 * s, -20 * s, 0, -18 * s); p.quadraticCurveTo(40 * s, -20 * s, 48 * s, 2 * s);
  p.quadraticCurveTo(20 * s, 12 * s, 0, 8 * s); p.quadraticCurveTo(-24 * s, 12 * s, -46 * s, 4 * s); p.closePath();
  const g = c.createLinearGradient(0, -20 * s, 0, 10 * s);
  g.addColorStop(0, '#ffb070'); g.addColorStop(1, '#f06a2a');
  c.fillStyle = g; c.fill(p); c.lineWidth = 2.5 * s; c.strokeStyle = INK; c.stroke(p);
  c.save(); c.clip(p);
  c.strokeStyle = 'rgba(255,240,225,0.9)'; c.lineWidth = 3 * s;
  for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * 12 * s - 8 * s, -20 * s); c.quadraticCurveTo(i * 12 * s + 2 * s, -4 * s, i * 12 * s - 4 * s, 12 * s); c.stroke(); }
  c.restore();
  c.restore();
}

function plate(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(x + 4 * s, y + 8 * s, 74 * s, 24 * s, 0, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(x - 20 * s, y - 8 * s, 4 * s, x, y, 74 * s);
  g.addColorStop(0, '#f05a50'); g.addColorStop(0.6, '#c2282e'); g.addColorStop(1, '#6a0e10');
  c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 72 * s, 22 * s, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#f2c14e'; c.lineWidth = 2 * s; c.beginPath(); c.ellipse(x, y, 60 * s, 17 * s, 0, 0, Math.PI * 2); c.stroke();
}

/** An order bubble with its dish and the patience ring. */
function bubble(c: CanvasRenderingContext2D, x: number, y: number, s: number, dish: number, patience: number, scale: number): void {
  if (scale <= 0) return;
  c.save(); c.translate(x, y); c.scale(scale, scale);
  c.fillStyle = '#ffffff'; c.strokeStyle = INK; c.lineWidth = 3 * s;
  c.beginPath(); c.arc(0, 0, 46 * s, 0, Math.PI * 2); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-10 * s, 42 * s); c.lineTo(0, 62 * s); c.lineTo(10 * s, 42 * s); c.fill();
  c.lineWidth = 6 * s; c.strokeStyle = patience > 0.4 ? '#3f8a46' : '#f2a03a';
  c.beginPath(); c.arc(0, 0, 40 * s, -Math.PI / 2, -Math.PI / 2 + patience * Math.PI * 2); c.stroke();
  if (dish === 0) { riceBall(c, 0, 8 * s, s * 0.55); salmon(c, 0, 0, s * 0.55, 0); }
  else if (dish === 1) {
    c.fillStyle = '#fffaf0'; c.strokeStyle = INK; c.lineWidth = 2 * s;
    c.beginPath(); c.moveTo(0, -22 * s); c.quadraticCurveTo(26 * s, 16 * s, 0, 18 * s); c.quadraticCurveTo(-26 * s, 16 * s, 0, -22 * s); c.fill(); c.stroke();
    c.fillStyle = '#1e3a26'; c.fillRect(-12 * s, 4 * s, 24 * s, 14 * s);
  } else {
    c.fillStyle = '#2f4a8a'; c.beginPath(); c.arc(0, 0, 24 * s, 0, Math.PI); c.fill();
    c.strokeStyle = '#f2d68a'; c.lineWidth = 3 * s;
    for (const dx of [-10, 0, 10]) { c.beginPath(); c.moveTo(dx * s, -2 * s); c.quadraticCurveTo(dx * s + 6 * s, -14 * s, dx * s, -22 * s); c.stroke(); }
  }
  c.restore();
}

export const SUSHI_RUSH_INTRO = sceneIntro({
  background: '#2a140a',
  dimColor: '26,12,6',
  scene(c, t, w, h, u, kit) {
    const G = geo(w, h, u), s = G.s;
    const bg = room(w, h, u, kit.dpr, G);
    c.drawImage(bg, 0, 0, w, h);
    // the lanterns swaying under the beam
    const nl = G.land ? 4 : 2;
    for (let i = 0; i < nl; i++) {
      const x = (G.land ? w * (0.12 + i * 0.253) : w * (0.18 + i * 0.64));
      lantern(c, x, (G.land ? 90 : 120) * s, s * 0.9, Math.sin(t * 1.4 + i) * 0.06);
    }
    // the customers and their orders
    const furs = ['#f4f0ea', '#cdb49a', '#fff4dc'], shirts = ['#2f4a8a', '#3f8a46', '#c2282e'];
    G.rabbits.forEach((x, i) => {
      const me = i === G.target;
      const hop = me ? Math.sin(seg(t, SERVED, SERVED + 0.35) * Math.PI) * 30 * s + Math.sin(seg(t, SERVED + 0.35, SERVED + 0.6) * Math.PI) * 12 * s : 0;
      rabbit(c, x, G.counterY + 2 * s, s, furs[i % 3], shirts[i % 3], t, i * 3 + 1, me ? seg(t, SERVED, SERVED + 0.1) : 0, hop);
      const show = E.outBack(seg(t, 0.85 + i * 0.12, 1.15 + i * 0.12));
      const pop = me ? seg(t, SERVED, SERVED + 0.12) : 0;
      const patience = 1 - 0.12 * t - i * 0.12;
      bubble(c, x + 70 * s, G.counterY - 230 * s, s, me ? 0 : i % 2 ? 2 : 1, Math.max(0.1, patience), show * (1 + pop * 0.3) * (pop >= 1 ? 0 : 1));
    });
    // the counter and the prep table again, in front of the customers
    const k = kit.dpr, cy0 = Math.floor(G.counterY);
    c.drawImage(bg, 0, cy0 * k, bg.width, bg.height - cy0 * k, 0, cy0, w, h - cy0);
    // the plate: on the board, then up onto the counter in front of the customer
    const tx = G.rabbits[G.target];
    const lift = E.inOut(seg(t, LIFT, SERVED));
    const px = lerp(G.boardX, tx, lift), py = lerp(G.boardY - 6 * s, G.counterY + 14 * s, lift) - Math.sin(lift * Math.PI) * 110 * s;
    const ps = lerp(1, 0.8, lift);
    plate(c, px, py, s * ps);
    // the rice: scooped from the tub, it drops onto the plate
    const tubX = G.boardX - G.off * s, fishX = G.boardX + G.off * s;
    const rp = seg(t, RICE - 0.35, RICE);
    if (rp > 0) {
      const sq = t > RICE ? 1 - Math.sin(seg(t, RICE, RICE + 0.18) * Math.PI) * 0.25 : 1;
      const rx = t < RICE ? lerp(tubX, G.boardX, rp) : px, ry = t < RICE ? lerp(G.boardY - 40 * s, G.boardY - 22 * s, rp) - Math.sin(rp * Math.PI) * 120 * s : py - 16 * s * ps;
      riceBall(c, rx, ry, s * ps, sq);
    }
    // the knife flashes across the fish block, then the slice flies over
    const cut = seg(t, CUT - 0.12, CUT + 0.06);
    if (cut > 0 && cut < 1) {
      c.strokeStyle = `rgba(255,255,255,${1 - cut})`; c.lineWidth = 6 * s; c.lineCap = 'round';
      c.beginPath(); c.moveTo(fishX - 70 * s + cut * 40 * s, G.boardY - 70 * s); c.lineTo(fishX + 30 * s + cut * 60 * s, G.boardY + 30 * s); c.stroke();
    }
    const fp = seg(t, CUT, FISH);
    if (fp > 0) {
      const fx = t < FISH ? lerp(fishX, G.boardX, fp) : px, fy = t < FISH ? lerp(G.boardY - 40 * s, G.boardY - 38 * s, fp) - Math.sin(fp * Math.PI) * 150 * s : py - 30 * s * ps;
      salmon(c, fx, fy, s * ps, t < FISH ? (1 - fp) * Math.PI * 2 : 0);
    }
    // the nigiri done: a gold sparkle
    const done = seg(t, FISH, FISH + 0.35);
    if (done > 0 && done < 1) {
      const r = introRng(4);
      for (let i = 0; i < 8; i++) {
        const a = r() * Math.PI * 2, d = (40 + r() * 60) * s * E.out(done), z = 10 * s * (1 - done);
        const x = G.boardX + Math.cos(a) * d, y = G.boardY - 40 * s + Math.sin(a) * d * 0.6;
        c.fillStyle = i % 2 ? '#f2c14e' : '#ffffff';
        c.beginPath(); c.moveTo(x, y - z); c.quadraticCurveTo(x, y, x + z, y); c.quadraticCurveTo(x, y, x, y + z); c.quadraticCurveTo(x, y, x - z, y); c.quadraticCurveTo(x, y, x, y - z); c.fill();
      }
    }
    // served: the bubble bursts into petals and hearts float up
    const sv = t - SERVED;
    if (sv > 0 && sv < 1.4) {
      const bx = tx + 70 * s, by = G.counterY - 230 * s, r = introRng(12);
      for (let i = 0; i < 12; i++) {
        const a = r() * Math.PI * 2, v = (120 + r() * 200) * s, life = 0.8 + r() * 0.5;
        if (sv > life) continue;
        blossom(c, bx + Math.cos(a) * v * sv, by + Math.sin(a) * v * sv + 120 * s * sv * sv, 12 * s, t * 3 + i, 1 - sv / life);
      }
      for (let i = 0; i < 3; i++) {
        const q = seg(sv, i * 0.15, i * 0.15 + 1);
        if (q <= 0 || q >= 1) continue;
        const hx = tx + (i - 1) * 40 * s + Math.sin(q * 8 + i) * 8 * s, hy = G.counterY - 120 * s - q * 160 * s, z = 14 * s;
        c.globalAlpha = 1 - q;
        c.fillStyle = '#ff5a7a';
        c.beginPath(); c.moveTo(hx, hy + z); c.bezierCurveTo(hx - z * 1.6, hy - z * 0.2, hx - z * 0.6, hy - z * 1.3, hx, hy - z * 0.4);
        c.bezierCurveTo(hx + z * 0.6, hy - z * 1.3, hx + z * 1.6, hy - z * 0.2, hx, hy + z); c.fill();
        c.globalAlpha = 1;
      }
    }
    // the coin: it spins up out of the plate
    const cp = seg(t, COIN, COIN + 0.9);
    if (cp > 0 && cp < 1) {
      const cx = tx - 40 * s * cp, cy = G.counterY - 20 * s - Math.sin(cp * Math.PI) * 200 * s - cp * 60 * s;
      const flip = Math.abs(Math.cos(t * 14));
      c.save(); c.translate(cx, cy); c.scale(Math.max(0.15, flip), 1);
      c.globalAlpha = 1 - seg(cp, 0.75, 1);
      c.fillStyle = '#f2c14e'; c.strokeStyle = '#8a5a10'; c.lineWidth = 3 * s;
      c.beginPath(); c.arc(0, 0, 26 * s, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = '#fff1b8'; c.lineWidth = 3 * s; c.beginPath(); c.arc(0, 0, 17 * s, Math.PI * 1.1, Math.PI * 1.7); c.stroke();
      c.fillStyle = '#c99a2a'; c.fillRect(-5 * s, -5 * s, 10 * s, 10 * s);
      c.restore();
    }
    // sakura petals drifting across the bar
    const pr = introRng(31);
    for (let i = 0; i < 10; i++) {
      const x0 = pr() * w, sp = 30 + pr() * 40, ph = pr() * 6;
      const y = ((pr() * h + t * sp * s) % (h + 40)) - 20;
      blossom(c, x0 + Math.sin(t * 1.3 + ph) * 30 * s, y, (6 + pr() * 5) * s, t + ph, 0.8);
    }
  },
});
