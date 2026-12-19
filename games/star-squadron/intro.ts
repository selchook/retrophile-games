// Star Squadron's boot intro (src/core/intro-kit.ts `sceneIntro`): deep space with a ringed planet
// and a cyan nebula, the stars streaming down. The steel starfighter climbs in on orange thrusters,
// a V of enemy drones drops in and its twin lasers pop them one by one; the last one leaves a card
// offer, three power cards fan out, the middle one lights gold and is taken, and the fighter opens
// up with a spread shot; then the Star Squadron logo lands. Drones are robots: no pilots.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const NAVY = '#061230', CYAN = '#3ee6ff', ORANGE = '#ff8a2a';
const POPS = [1.72, 1.94, 2.16];     // the drones pop (left, right, middle)
const OFFER = 2.3;                   // the cards fan out
const TAKE = 2.78;                   // the middle card is taken
const SPREAD = 2.95;                 // the spread shot starts

// the sky with its nebula and planet, painted once per size
let space: { key: string; canvas: HTMLCanvasElement } | null = null;
function backdrop(w: number, h: number, u: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (space?.key === key) return space.canvas;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#02040e'); g.addColorStop(0.6, '#0a1434'); g.addColorStop(1, '#14204a');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = introRng(42);
  for (let i = 0; i < 6; i++) {
    const x = r() * w, y = r() * h * 0.8, rad = (200 + r() * 260) * u;
    const b = c.createRadialGradient(x, y, 0, x, y, rad);
    b.addColorStop(0, i % 2 ? 'rgba(62,230,255,0.16)' : 'rgba(150,90,255,0.14)'); b.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = b; c.fillRect(0, 0, w, h);
  }
  // a ringed planet low on one side
  const px = w * 0.82, py = h * 0.22, pr = 90 * u;
  c.strokeStyle = 'rgba(255,200,140,0.5)'; c.lineWidth = 6 * u;
  c.beginPath(); c.ellipse(px, py, pr * 1.7, pr * 0.4, -0.35, Math.PI, TAU); c.stroke();
  const pg = c.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
  pg.addColorStop(0, '#ffcf9a'); pg.addColorStop(0.6, '#c86a3a'); pg.addColorStop(1, '#4a1e1a');
  c.fillStyle = pg; c.beginPath(); c.arc(px, py, pr, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255,220,170,0.75)';
  c.beginPath(); c.ellipse(px, py, pr * 1.7, pr * 0.4, -0.35, 0, Math.PI); c.stroke();
  night(c, w, h, r);
  space = { key, canvas: cv };
  return cv;
}
function night(c: CanvasRenderingContext2D, w: number, h: number, r: () => number): void {
  for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.5})`; c.fillRect(r() * w, r() * h, 1.2, 1.2); }
}

/** The starfighter, nose up, centred on (0, 0); `k` px per unit (44 units across). */
function fighter(c: CanvasRenderingContext2D, k: number, t: number, boost: number): void {
  c.lineJoin = 'round';
  for (const x of [-6, 6]) {
    const len = (18 + 8 * boost + Math.sin(t * 40 + x) * 3) * k;
    const f = c.createLinearGradient(0, 18 * k, 0, 18 * k + len);
    f.addColorStop(0, '#fff3c0'); f.addColorStop(0.35, '#ffa040'); f.addColorStop(1, 'rgba(255,90,20,0)');
    c.fillStyle = f;
    c.beginPath(); c.moveTo((x - 3.4) * k, 18 * k); c.quadraticCurveTo(x * k, 18 * k + len * 2, (x + 3.4) * k, 18 * k); c.closePath(); c.fill();
  }
  const hull = new Path2D();
  hull.moveTo(0, -30 * k); hull.lineTo(5 * k, -14 * k); hull.lineTo(6 * k, -2 * k); hull.lineTo(22 * k, 10 * k); hull.lineTo(22 * k, 16 * k);
  hull.lineTo(9 * k, 13 * k); hull.lineTo(9 * k, 19 * k); hull.lineTo(-9 * k, 19 * k); hull.lineTo(-9 * k, 13 * k); hull.lineTo(-22 * k, 16 * k);
  hull.lineTo(-22 * k, 10 * k); hull.lineTo(-6 * k, -2 * k); hull.lineTo(-5 * k, -14 * k); hull.closePath();
  const hg = c.createLinearGradient(-20 * k, 0, 20 * k, 0);
  hg.addColorStop(0, '#5d6f8c'); hg.addColorStop(0.45, '#f4f8ff'); hg.addColorStop(0.55, '#d6e0ee'); hg.addColorStop(1, '#4a5a76');
  c.fillStyle = hg; c.fill(hull);
  c.strokeStyle = NAVY; c.lineWidth = 2 * k; c.stroke(hull);
  c.fillStyle = ORANGE;
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(s * 10 * k, 4 * k); c.lineTo(s * 20 * k, 11.5 * k); c.lineTo(s * 20 * k, 14 * k); c.lineTo(s * 10 * k, 8 * k); c.closePath(); c.fill();
  }
  const glass = c.createLinearGradient(0, -18 * k, 0, -4 * k);
  glass.addColorStop(0, '#d8fbff'); glass.addColorStop(1, '#1d8fd0');
  c.fillStyle = glass; c.beginPath(); c.ellipse(0, -11 * k, 3.4 * k, 7 * k, 0, 0, TAU); c.fill();
  c.strokeStyle = NAVY; c.lineWidth = 1.4 * k; c.stroke();
}

/** An enemy drone: a steel hexagon with a glowing red eye, two fins and a thruster; `k` px per unit. */
function drone(c: CanvasRenderingContext2D, k: number, t: number, i: number): void {
  c.lineJoin = 'round';
  c.fillStyle = 'rgba(255,80,120,0.5)';
  c.beginPath(); c.ellipse(0, -16 * k, 4 * k, (6 + Math.sin(t * 30 + i) * 2) * k, 0, 0, TAU); c.fill();
  for (const s of [-1, 1]) {
    c.fillStyle = '#3a4a66';
    c.beginPath(); c.moveTo(s * 10 * k, -6 * k); c.lineTo(s * 22 * k, -12 * k); c.lineTo(s * 20 * k, 4 * k); c.lineTo(s * 10 * k, 6 * k); c.closePath(); c.fill();
    c.strokeStyle = NAVY; c.lineWidth = 1.4 * k; c.stroke();
  }
  const hex = new Path2D();
  for (let j = 0; j < 6; j++) { const a = j * Math.PI / 3 + Math.PI / 6; const x = Math.cos(a) * 13 * k, y = Math.sin(a) * 13 * k; if (j) hex.lineTo(x, y); else hex.moveTo(x, y); }
  hex.closePath();
  const g = c.createLinearGradient(0, -13 * k, 0, 13 * k);
  g.addColorStop(0, '#c8d4e8'); g.addColorStop(1, '#56647e');
  c.fillStyle = g; c.fill(hex); c.strokeStyle = NAVY; c.lineWidth = 2 * k; c.stroke(hex);
  c.fillStyle = '#1a0a1a'; c.beginPath(); c.arc(0, 2 * k, 6 * k, 0, TAU); c.fill();
  c.fillStyle = `rgba(255,${60 + Math.round(40 * Math.sin(t * 8 + i))},90,1)`; c.beginPath(); c.arc(0, 2 * k, 4 * k, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(-1.4 * k, 0.6 * k, 1.2 * k, 0, TAU); c.fill();
}

/** A power card, centred on (0, 0), `cw` wide, in `hue` with its symbol (0 spread, 1 missile, 2 drone). */
function card(c: CanvasRenderingContext2D, cw: number, hue: string, kind: number, lit: number): void {
  const ch = cw * 1.4, r = cw * 0.1;
  const body = new Path2D(); body.roundRect(-cw / 2, -ch / 2, cw, ch, r);
  c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(-cw / 2 + 4, -ch / 2 + 6, cw, ch);
  const g = c.createLinearGradient(0, -ch / 2, 0, ch / 2);
  g.addColorStop(0, '#1c3260'); g.addColorStop(1, '#0a1434');
  c.fillStyle = g; c.fill(body);
  c.lineWidth = Math.max(2, cw * 0.04); c.strokeStyle = lit > 0 ? `rgba(255,210,90,${0.5 + 0.5 * lit})` : hue; c.stroke(body);
  // the symbol on a glowing disc
  const k = cw / 100;
  const dg = c.createRadialGradient(0, -ch * 0.08, 2, 0, -ch * 0.08, cw * 0.42);
  dg.addColorStop(0, hue); dg.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalAlpha = 0.55; c.fillStyle = dg; c.beginPath(); c.arc(0, -ch * 0.08, cw * 0.42, 0, TAU); c.fill(); c.globalAlpha = 1;
  c.fillStyle = '#ffffff'; c.strokeStyle = '#ffffff'; c.lineCap = 'round';
  const cy = -ch * 0.08;
  if (kind === 0) {
    for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) {
      c.save(); c.translate(0, cy + 22 * k); c.rotate(a);
      c.fillRect(-3 * k, -44 * k, 6 * k, 18 * k);
      c.restore();
    }
  } else if (kind === 1) {
    c.beginPath(); c.moveTo(0, cy - 26 * k); c.lineTo(8 * k, cy - 12 * k); c.lineTo(8 * k, cy + 16 * k); c.lineTo(-8 * k, cy + 16 * k); c.lineTo(-8 * k, cy - 12 * k); c.closePath(); c.fill();
    c.fillStyle = ORANGE; c.beginPath(); c.moveTo(-6 * k, cy + 16 * k); c.lineTo(0, cy + 30 * k); c.lineTo(6 * k, cy + 16 * k); c.closePath(); c.fill();
  } else {
    for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 18 * k, cy + 6 * k, 8 * k, 0, TAU); c.fill(); }
    c.beginPath(); c.moveTo(0, cy - 22 * k); c.lineTo(10 * k, cy + 14 * k); c.lineTo(-10 * k, cy + 14 * k); c.closePath(); c.fill();
  }
  // three pips at the foot
  for (let j = -1; j <= 1; j++) { c.fillStyle = hue; c.beginPath(); c.arc(j * 12 * k, ch * 0.34, 3.5 * k, 0, TAU); c.fill(); }
}

export const STAR_SQUADRON_INTRO = sceneIntro({
  background: '#02040e',
  dimColor: '2,4,14',
  scene(c, t, w, h, u) {
    const portrait = h > w;
    c.drawImage(backdrop(w, h, u), 0, 0, w, h);
    const cx = w / 2;
    // three layers of stars streaming down, faster as the fighter boosts in
    const travel = 80 * t + 240 * Math.max(0, t - 0.9);
    for (let layer = 0; layer < 3; layer++) {
      const r = introRng(7 + layer * 19), k = 0.35 + layer * 0.4;
      c.fillStyle = ['rgba(120,150,220,0.7)', 'rgba(190,220,255,0.85)', '#ffffff'][layer];
      for (let i = 0; i < 40; i++) {
        const x = r() * w, y = ((r() * h + travel * k * u) % (h + 20)) - 10;
        c.fillRect(x, y, (1 + layer) * u, (1 + layer) * u * (layer === 2 ? 5 : 1.5));
      }
    }

    const k = (portrait ? 3.2 : 2.8) * u;
    // the fighter climbs in and weaves a little
    const climb = E.outBack(seg(t, 0.6, 1.4));
    const fx = cx + Math.sin(t * 2.3) * 24 * u;
    const fy = lerp(h + 60 * k, h - (portrait ? 380 : 250) * u, climb);
    // the drones: a V dropping in from the top
    const dk = (portrait ? 3.4 : 2.9) * u;
    const formY = h * (portrait ? 0.3 : 0.24);
    const gap = (portrait ? 170 : 160) * u;
    const DRONES = [{ x: -1, y: 0.4 }, { x: 1, y: 0.4 }, { x: 0, y: 0 }];
    const dropIn = E.out(seg(t, 0.9, 1.5));
    const dronePos = DRONES.map((d, i) => ({
      x: cx + d.x * gap + Math.sin(t * 1.8 + i * 2) * 14 * u,
      y: lerp(-80 * u, formY + d.y * gap * 0.6, dropIn) + Math.cos(t * 2.2 + i) * 6 * u,
    }));
    DRONES.forEach((_, i) => {
      if (t >= POPS[i]) return;
      const p = dronePos[i];
      const hit = t > POPS[i] - 0.12 ? Math.sin(t * 80) * 3 * u : 0;
      c.save(); c.translate(p.x + hit, p.y); drone(c, dk, t, i); c.restore();
    });
    // the twin lasers: bolts from the wing guns, aimed at the drone still alive
    const target = (time: number) => POPS.findIndex((p) => time < p);
    for (let s0 = 1.45; s0 < OFFER; s0 += 0.1) {
      const q = t - s0;
      if (q < 0 || q > 0.25) continue;
      const ti = target(s0 + 0.2);
      if (ti < 0) continue;
      const tp = dronePos[ti];
      for (const side of [-1, 1]) {
        const x0 = fx + side * 12 * k, y0 = fy - 10 * k;
        const p = q / 0.25;
        const x = lerp(x0, tp.x + side * 6 * u, p), y = lerp(y0, tp.y, p);
        const dx = (x0 - tp.x) / Math.hypot(x0 - tp.x, y0 - tp.y), dy = (y0 - tp.y) / Math.hypot(x0 - tp.x, y0 - tp.y);
        c.strokeStyle = 'rgba(62,230,255,0.45)'; c.lineWidth = 10 * u; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx * 46 * u, y + dy * 46 * u); c.stroke();
        c.strokeStyle = CYAN; c.lineWidth = 5 * u;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx * 42 * u, y + dy * 42 * u); c.stroke();
        c.strokeStyle = '#ffffff'; c.lineWidth = 2 * u;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx * 30 * u, y + dy * 30 * u); c.stroke();
      }
    }
    // the spread shot after the card: five bolts fanning out
    for (let s0 = SPREAD; s0 < 5.3; s0 += 0.16) {
      const q = t - s0;
      if (q < 0 || q > 0.7) continue;
      for (const a of [-0.36, -0.18, 0, 0.18, 0.36]) {
        const d = q * 1100 * u;
        const x = fx + Math.sin(a) * d, y = fy - 30 * k - Math.cos(a) * d;
        c.strokeStyle = 'rgba(255,190,90,0.95)'; c.lineWidth = 6 * u; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.sin(a) * 34 * u, y + Math.cos(a) * 34 * u); c.stroke();
      }
    }
    // the pops: a flash, a ring and orange sparks
    POPS.forEach((p0, i) => {
      const q = t - p0;
      if (q < 0 || q > 0.8) return;
      const p = dronePos[i], r = introRng(70 + i);
      const fl = 1 - seg(q, 0, 0.2);
      if (fl > 0) { c.fillStyle = `rgba(255,240,200,${0.9 * fl})`; c.beginPath(); c.arc(p.x, p.y, 22 * dk * (1.6 - fl), 0, TAU); c.fill(); }
      const ring = seg(q, 0, 0.45);
      c.strokeStyle = `rgba(62,230,255,${1 - ring})`; c.lineWidth = 4 * u * (1 - ring) + 1;
      c.beginPath(); c.arc(p.x, p.y, (20 + 90 * ring) * dk * 0.5, 0, TAU); c.stroke();
      for (let j = 0; j < 16; j++) {
        const a = r() * TAU, v = (160 + r() * 420) * u, life = 0.45 + r() * 0.35;
        if (q > life) continue;
        c.fillStyle = j % 3 ? ORANGE : '#ffe08a';
        c.globalAlpha = 1 - q / life;
        c.beginPath(); c.arc(p.x + Math.cos(a) * v * q, p.y + Math.sin(a) * v * q, (4 + r() * 5) * u, 0, TAU); c.fill();
        c.globalAlpha = 1;
      }
    });

    // the card offer: three cards fan out over the fighter, the middle one is taken
    if (t > OFFER) {
      const cw = (portrait ? 150 : 104) * u;
      const oy = lerp(fy, h * (portrait ? 0.5 : 0.47), E.out(seg(t, OFFER, OFFER + 0.3)));
      const HUES = ['#a06bff', '#3ee6ff', '#ff8a2a'];
      const KIND = [1, 0, 2];
      for (const i of [0, 2, 1]) {
        const fan = E.outBack(seg(t, OFFER + 0.05, OFFER + 0.4));
        const off = (i - 1) * cw * 1.2 * fan;
        const taken = seg(t, TAKE, TAKE + 0.25);
        let a = 1, sc = 0.6 + 0.4 * fan, x = cx + off, y = oy + Math.abs(i - 1) * 10 * u, rot = (i - 1) * 0.12 * fan;
        if (i !== 1) { a = 1 - taken; y += taken * 60 * u; }
        else {
          sc *= 1 + 0.18 * Math.sin(Math.PI * Math.min(1, taken * 1.4));
          // the taken card flies into the fighter
          const fly = E.inOut(seg(t, TAKE + 0.25, TAKE + 0.5));
          x = lerp(x, fx, fly); y = lerp(y, fy, fly); sc *= 1 - 0.85 * fly; a = 1 - seg(t, TAKE + 0.45, TAKE + 0.52);
        }
        if (a <= 0) continue;
        c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(rot); c.scale(sc, sc);
        card(c, cw, HUES[i], KIND[i], i === 1 ? seg(t, TAKE - 0.1, TAKE) : 0);
        c.restore();
      }
      // a gold flash on the card as it is taken
      const fl = seg(t, TAKE, TAKE + 0.35);
      if (fl > 0 && fl < 1) {
        const rg = c.createRadialGradient(cx, oy, 0, cx, oy, cw * (0.6 + 1.5 * fl));
        rg.addColorStop(0, `rgba(255,220,120,${0.7 * (1 - fl)})`); rg.addColorStop(1, 'rgba(255,220,120,0)');
        c.fillStyle = rg; c.fillRect(cx - cw * 3, oy - cw * 3, cw * 6, cw * 6);
      }
    }

    // the fighter on top, with a cyan ring when it takes the power
    c.save(); c.translate(fx, fy); c.rotate(Math.cos(t * 2.3) * 0.08); fighter(c, k, t, climb < 1 ? 1 : 0.3); c.restore();
    const g = seg(t, TAKE + 0.5, TAKE + 0.9);
    if (g > 0 && g < 1) {
      c.strokeStyle = `rgba(255,190,90,${1 - g})`; c.lineWidth = 5 * u;
      c.beginPath(); c.arc(fx, fy, 30 * k * (0.7 + g), 0, TAU); c.stroke();
    }
  },
});
