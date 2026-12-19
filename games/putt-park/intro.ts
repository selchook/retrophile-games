// Putt Park's boot intro (src/core/intro-kit.ts `sceneIntro`): a sunny mini-golf hole seen from
// above, bunting swaying over the park. The putter lines up and taps the ball; it banks off the red
// rail, slips past the spinning purple bar, curls round the lip and drops into the cup, and the
// flag shakes as confetti bursts out.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
// the hole in its own units: a capsule lane, the tee at the left, the cup at the right
const HL = 500, HW = 150, BALL = 22, CUP = 30;
const TEE = { x: -380, y: 60 }, BANK = { x: 140, y: -HW + BALL + 2 }, HOLE = { x: 380, y: -40 };
const BAR = { x: 0, y: 70, r: 72 };
const HIT = 1.45, ROLL_END = 2.5, DROP = 2.68;
const DIR = (() => { const dx = BANK.x - TEE.x, dy = BANK.y - TEE.y, l = Math.hypot(dx, dy); return { x: dx / l, y: dy / l }; })();
const LEG1 = Math.hypot(BANK.x - TEE.x, BANK.y - TEE.y), LEG2 = Math.hypot(HOLE.x - BANK.x, HOLE.y - BANK.y);

/** The ball's place (hole units) and how far into the cup it has sunk (0..1). */
function ballAt(t: number): { x: number; y: number; sink: number } {
  if (t < HIT) return { ...TEE, sink: 0 };
  if (t < ROLL_END) {
    const p = seg(t, HIT, ROLL_END), d = (LEG1 + LEG2) * (1 - (1 - p) * (1 - p) * (1 - 0.35 * p));
    if (d < LEG1) { const q = d / LEG1; return { x: lerp(TEE.x, BANK.x, q), y: lerp(TEE.y, BANK.y, q), sink: 0 }; }
    const q = Math.min(1, (d - LEG1) / LEG2);
    // it arrives a little short of the cup's centre, on the lip
    return { x: lerp(BANK.x, HOLE.x - 18, q), y: lerp(BANK.y, HOLE.y - 14, q), sink: 0 };
  }
  // round the lip, then in
  const p = seg(t, ROLL_END, DROP);
  const a0 = Math.atan2(-14, -18), a = a0 + E.inOut(p) * Math.PI * 1.1, r = 23 * (1 - 0.7 * p * p);
  return { x: HOLE.x + Math.cos(a) * r, y: HOLE.y + Math.sin(a) * r, sink: seg(t, DROP - 0.06, DROP + 0.1) };
}

/** When the ball meets the rail. */
const BANK_AT = (() => { let t = HIT; while (t < ROLL_END && ballAt(t).x < BANK.x - 1) t += 0.005; return t; })();

interface Geo { cx: number; cy: number; sc: number; land: boolean }
function geo(w: number, h: number, u: number): Geo {
  const land = w > h;
  if (land) return { land, sc: Math.min((w * 0.84) / (HL * 2 + 40), (h - 260 * u) / (HW * 2 + 40)), cx: w / 2, cy: (h - 150 * u) / 2 + 30 * u };
  return { land, sc: Math.min((h - 560 * u) / (HL * 2 + 40), (w * 0.62) / (HW * 2 + 40)), cx: w / 2, cy: h * 0.46 };
}
/** Hole units to the screen (the hole stands upright on a phone, the tee at the bottom). */
const toScreen = (G: Geo, x: number, y: number) => (G.land ? { x: G.cx + x * G.sc, y: G.cy + y * G.sc } : { x: G.cx + y * G.sc, y: G.cy - x * G.sc });

function capsule(c: CanvasRenderingContext2D, hl: number, hw: number): void {
  c.beginPath(); c.roundRect(-hl, -hw, hl * 2, hw * 2, hw);
}

// the park and the empty hole, painted once per size
const parks = new Map<string, HTMLCanvasElement>();
function park(w: number, h: number, u: number, k: number, G: Geo): HTMLCanvasElement {
  const key = `${w}x${h}|${k}`;
  const hit = parks.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const c = cv.getContext('2d')!;
  c.scale(k, k);
  // the lawn, mown in broad stripes, and a sunny glow
  c.fillStyle = '#5fbf4e'; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,0.07)';
  for (let x = -h; x < w + h; x += 120 * u) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 60 * u, 0); c.lineTo(x + 60 * u - h * 0.4, h); c.lineTo(x - h * 0.4, h); c.closePath(); c.fill(); }
  const sun = c.createRadialGradient(w * 0.2, 0, 20 * u, w * 0.2, 0, Math.max(w, h));
  sun.addColorStop(0, 'rgba(255,250,200,0.35)'); sun.addColorStop(1, 'rgba(255,250,200,0)');
  c.fillStyle = sun; c.fillRect(0, 0, w, h);
  // a gravel path and round trees and bushes round the hole
  const r = introRng(9);
  const far = (x: number, y: number) => {
    const p = [-HL - 120, HL + 120], q = [-HW - 120, HW + 120];
    const a = toScreen(G, p[0], q[0]), b = toScreen(G, p[1], q[1]);
    return x < Math.min(a.x, b.x) || x > Math.max(a.x, b.x) || y < Math.min(a.y, b.y) || y > Math.max(a.y, b.y);
  };
  for (let i = 0; i < 70; i++) {
    const x = r() * w, y = r() * h, s = (26 + r() * 46) * u;
    if (!far(x, y)) continue;
    const tree = r() < 0.55;
    c.fillStyle = 'rgba(20,60,20,0.25)'; c.beginPath(); c.ellipse(x + s * 0.2, y + s * 0.3, s, s * 0.8, 0, 0, Math.PI * 2); c.fill();
    const g = c.createRadialGradient(x - s * 0.3, y - s * 0.35, s * 0.1, x, y, s);
    g.addColorStop(0, tree ? '#8fdc6a' : '#a8e86a'); g.addColorStop(1, tree ? '#2f8a3a' : '#4fa83c');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fill();
    if (!tree && r() < 0.6) for (let n = 0; n < 4; n++) { c.fillStyle = ['#ff6a8a', '#ffd23f', '#ffffff'][n % 3]; c.beginPath(); c.arc(x + (r() - 0.5) * s, y + (r() - 0.5) * s, 4 * u, 0, Math.PI * 2); c.fill(); }
  }
  // the hole
  c.save();
  c.translate(G.cx, G.cy);
  if (!G.land) c.rotate(-Math.PI / 2);
  c.scale(G.sc, G.sc);
  c.fillStyle = 'rgba(0,40,0,0.3)'; c.save(); c.translate(10, 16); capsule(c, HL + 26, HW + 26); c.fill(); c.restore();
  // the red rail with its glossy top
  const rail = c.createLinearGradient(0, -HW - 26, 0, HW + 26);
  rail.addColorStop(0, '#ff7a6a'); rail.addColorStop(0.5, '#e0392b'); rail.addColorStop(1, '#a8241a');
  c.fillStyle = rail; capsule(c, HL + 26, HW + 26); c.fill();
  c.strokeStyle = '#7a160e'; c.lineWidth = 4; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 5; capsule(c, HL + 16, HW + 16); c.stroke();
  // the felt with mown stripes
  c.save();
  capsule(c, HL, HW); c.clip();
  const felt = c.createLinearGradient(0, -HW, 0, HW);
  felt.addColorStop(0, '#3fa85a'); felt.addColorStop(1, '#2e8b45');
  c.fillStyle = felt; c.fillRect(-HL, -HW, HL * 2, HW * 2);
  c.fillStyle = 'rgba(255,255,255,0.07)';
  for (let x = -HL; x < HL; x += 100) c.fillRect(x, -HW, 50, HW * 2);
  const fr = introRng(4);
  for (let i = 0; i < 1600; i++) { c.fillStyle = fr() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'; c.fillRect(-HL + fr() * HL * 2, -HW + fr() * HW * 2, 2, 3); }
  c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 16; capsule(c, HL, HW); c.stroke();
  c.restore();
  // the tee mat and the cup
  c.fillStyle = '#1f5a2e'; c.beginPath(); c.roundRect(TEE.x - 44, TEE.y - 44, 88, 88, 14); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#0c1a0e'; c.beginPath(); c.arc(HOLE.x, HOLE.y, CUP, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#f4f4f0'; c.lineWidth = 4; c.beginPath(); c.arc(HOLE.x, HOLE.y, CUP, Math.PI * 0.9, Math.PI * 2.1); c.stroke();
  c.restore();
  parks.set(key, cv);
  return cv;
}

function ball(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = 'rgba(0,30,0,0.3)'; c.beginPath(); c.ellipse(x + r * 0.25, y + r * 0.35, r, r * 0.85, 0, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#eef2f4'); g.addColorStop(1, '#b8c2c8');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(120,135,145,0.35)';
  for (const [dx, dy] of [[-0.3, 0.1], [0.1, 0.35], [0.35, -0.05], [0, -0.2], [-0.1, 0.55], [0.5, 0.35]]) { c.beginPath(); c.arc(x + dx * r, y + dy * r, r * 0.11, 0, Math.PI * 2); c.fill(); }
}

export const PUTT_PARK_INTRO = sceneIntro({
  background: '#2e6a2a',
  dimColor: '10,26,12',
  scene(c, t, w, h, u, kit) {
    const G = geo(w, h, u), sc = G.sc;
    c.drawImage(park(w, h, u, kit.dpr, G), 0, 0, w, h);
    // the aim: dots from the ball to the bank and on to the cup, while the putter lines up
    const aim = seg(t, 0.95, 1.2) * (1 - seg(t, HIT - 0.05, HIT + 0.1));
    if (aim > 0) {
      const pts = [TEE, BANK, { x: HOLE.x - 18, y: HOLE.y - 14 }];
      c.fillStyle = `rgba(255,255,255,${0.85 * aim})`;
      for (let l = 0; l < 2; l++) {
        const a = pts[l], b = pts[l + 1], len = Math.hypot(b.x - a.x, b.y - a.y);
        for (let d = 40 + ((t * 120) % 36); d < len; d += 36) {
          const p = toScreen(G, lerp(a.x, b.x, d / len), lerp(a.y, b.y, d / len));
          c.beginPath(); c.arc(p.x, p.y, 4 * u * (l ? 0.8 : 1), 0, Math.PI * 2); c.fill();
        }
      }
    }
    // the spinning bar
    const ang = t * 2.6;
    const bc = toScreen(G, BAR.x, BAR.y);
    const be = toScreen(G, BAR.x + Math.cos(ang) * BAR.r, BAR.y + Math.sin(ang) * BAR.r);
    const bs = toScreen(G, BAR.x - Math.cos(ang) * BAR.r, BAR.y - Math.sin(ang) * BAR.r);
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(0,30,0,0.3)'; c.lineWidth = 30 * sc;
    c.beginPath(); c.moveTo(bs.x + 6 * sc, bs.y + 10 * sc); c.lineTo(be.x + 6 * sc, be.y + 10 * sc); c.stroke();
    c.strokeStyle = '#4b3596'; c.lineWidth = 30 * sc; c.beginPath(); c.moveTo(bs.x, bs.y); c.lineTo(be.x, be.y); c.stroke();
    c.strokeStyle = '#9a80f0'; c.lineWidth = 20 * sc; c.beginPath(); c.moveTo(bs.x, bs.y); c.lineTo(be.x, be.y); c.stroke();
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(bc.x, bc.y, 18 * sc, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#173016'; c.lineWidth = 3 * sc; c.stroke();
    // the ball's trail and the ball
    const b = ballAt(t);
    if (t > HIT && b.sink < 1) {
      for (let n = 6; n >= 1; n--) {
        const q = ballAt(Math.max(HIT, t - n * 0.03));
        const p = toScreen(G, q.x, q.y);
        c.fillStyle = `rgba(255,255,255,${0.22 * (1 - n / 7)})`;
        c.beginPath(); c.arc(p.x, p.y, BALL * sc * (1 - n * 0.08), 0, Math.PI * 2); c.fill();
      }
    }
    // the bank: a white tick of the rail
    const bk = seg(t, BANK_AT, BANK_AT + 0.3);
    if (bk > 0 && bk < 1) {
      const p = toScreen(G, BANK.x, -HW - 8);
      c.strokeStyle = `rgba(255,255,255,${1 - bk})`; c.lineWidth = 5 * u;
      c.beginPath(); c.arc(p.x, p.y, (20 + 50 * bk) * sc, 0, Math.PI * 2); c.stroke();
    }
    const bp = toScreen(G, b.x, b.y);
    if (b.sink < 1) ball(c, bp.x, bp.y, BALL * sc * (1 - 0.45 * b.sink));
    // the putter: it draws back behind the ball and taps it
    const pull = E.inOut(seg(t, 1.0, HIT - 0.12)) * 90 - E.out(seg(t, HIT - 0.12, HIT)) * 90 - E.out(seg(t, HIT, HIT + 0.15)) * 26;
    const away = seg(t, HIT + 0.5, HIT + 1.1);
    if (away < 1) {
      const d = BALL + 14 + pull;
      const hx = TEE.x - DIR.x * d, hy = TEE.y - DIR.y * d;
      const nx = -DIR.y, ny = DIR.x;
      const a = toScreen(G, hx + nx * 34, hy + ny * 34), z = toScreen(G, hx - nx * 34, hy - ny * 34);
      const mid = toScreen(G, hx, hy);
      c.globalAlpha = 1 - away;
      c.strokeStyle = '#3a3f46'; c.lineWidth = 6 * u; c.lineCap = 'round';
      // the shaft leans back from the stroke and up out of the picture
      const fw = toScreen(G, hx + DIR.x * 100, hy + DIR.y * 100), fl = Math.hypot(fw.x - mid.x, fw.y - mid.y) || 1;
      const sx = mid.x - ((fw.x - mid.x) / fl) * 110 * u, sy = mid.y - ((fw.y - mid.y) / fl) * 110 * u - 150 * u;
      c.beginPath(); c.moveTo(mid.x, mid.y); c.lineTo(sx, sy); c.stroke();
      c.strokeStyle = '#2b2f35'; c.lineWidth = 20 * sc; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(z.x, z.y); c.stroke();
      c.strokeStyle = '#c9d2da'; c.lineWidth = 12 * sc; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(z.x, z.y); c.stroke();
      c.strokeStyle = '#e0392b'; c.lineWidth = 10 * u; c.beginPath(); c.moveTo(lerp(mid.x, sx, 0.7), lerp(mid.y, sy, 0.7)); c.lineTo(sx, sy); c.stroke();
      c.globalAlpha = 1;
      // the tap: a small white pop
      const tap = seg(t, HIT, HIT + 0.2);
      if (tap > 0 && tap < 1) {
        const p = toScreen(G, TEE.x, TEE.y);
        c.strokeStyle = `rgba(255,255,255,${1 - tap})`; c.lineWidth = 4 * u;
        c.beginPath(); c.arc(p.x, p.y, BALL * sc * (1.2 + 1.6 * tap), 0, Math.PI * 2); c.stroke();
      }
    }
    // the pin and its flag: it shakes as the ball drops, then waves
    const cup = toScreen(G, HOLE.x, HOLE.y);
    const shake = t > DROP ? Math.sin((t - DROP) * 40) * 6 * u * Math.max(0, 1 - (t - DROP) / 0.6) : 0;
    const ph = 135 * u, top = { x: cup.x + shake, y: cup.y - ph };
    c.strokeStyle = '#173016'; c.lineWidth = 7 * u; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cup.x, cup.y); c.lineTo(top.x, top.y); c.stroke();
    c.strokeStyle = '#f4f4f0'; c.lineWidth = 4 * u;
    c.beginPath(); c.moveTo(cup.x, cup.y); c.lineTo(top.x, top.y); c.stroke();
    const wave = Math.sin(t * (t > DROP ? 9 : 4)) * 8 * u;
    c.beginPath();
    c.moveTo(top.x + 2 * u, top.y);
    c.quadraticCurveTo(top.x + 32 * u, top.y - 8 * u + wave, top.x + 64 * u, top.y + 12 * u + wave * 0.5);
    c.quadraticCurveTo(top.x + 38 * u, top.y + 22 * u - wave * 0.3, top.x + 62 * u, top.y + 40 * u);
    c.quadraticCurveTo(top.x + 30 * u, top.y + 34 * u + wave * 0.4, top.x + 2 * u, top.y + 40 * u);
    c.closePath();
    const fg = c.createLinearGradient(0, top.y - 8 * u, 0, top.y + 40 * u);
    fg.addColorStop(0, '#ff6a5a'); fg.addColorStop(1, '#b8221a');
    c.fillStyle = fg; c.fill(); c.strokeStyle = '#173016'; c.lineWidth = 3 * u; c.stroke();
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(top.x, top.y - 2 * u, 6 * u, 0, Math.PI * 2); c.fill();
    // the drop: a ripple out of the cup and confetti
    const rip = seg(t, DROP, DROP + 0.5);
    if (rip > 0 && rip < 1) {
      c.strokeStyle = `rgba(255,236,150,${1 - rip})`; c.lineWidth = 6 * u * (1 - rip) + 1;
      c.beginPath(); c.arc(cup.x, cup.y, CUP * sc * (1 + 3 * E.out(rip)), 0, Math.PI * 2); c.stroke();
    }
    const cf = t - DROP;
    if (cf > 0 && cf < 2) {
      const r = introRng(15), cols = ['#e0392b', '#ffd23f', '#ffffff', '#7a5cd6', '#ec7a1a', '#3ee6ff'];
      for (let i = 0; i < 40; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.4, v = (300 + r() * 420) * u, spin = r() * 10;
        const x = cup.x + Math.cos(a) * v * cf * 0.9, y = cup.y + Math.sin(a) * v * cf + 420 * u * cf * cf;
        if (y > h + 20) continue;
        c.save();
        c.translate(x, y); c.rotate(spin + t * 8);
        c.fillStyle = cols[i % cols.length];
        c.globalAlpha = Math.max(0, 1 - cf / 2);
        c.fillRect(-6 * u, -3 * u * Math.abs(Math.cos(t * 9 + i)) - 1, 12 * u, 6 * u * Math.abs(Math.cos(t * 9 + i)) + 2);
        c.restore();
      }
    }
    // bunting across the top, swaying in the breeze
    const n = Math.ceil(w / (46 * u));
    const sag = (x: number) => 26 * u + Math.sin((x / w) * Math.PI) * 30 * u + Math.sin(t * 2 + x * 0.01) * 3 * u;
    c.strokeStyle = 'rgba(40,40,40,0.6)'; c.lineWidth = 2 * u;
    c.beginPath(); for (let x = 0; x <= w; x += 20) { const y = sag(x); if (x) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke();
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * (w / n), y = sag(x), sw = Math.sin(t * 3 + i) * 4 * u;
      c.fillStyle = ['#e0392b', '#ffd23f', '#3e8ef0', '#ffffff', '#7a5cd6'][i % 5];
      c.beginPath(); c.moveTo(x - 15 * u, y); c.lineTo(x + 15 * u, y); c.lineTo(x + sw, y + 34 * u); c.closePath(); c.fill();
    }
  },
});
