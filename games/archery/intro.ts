// Archery's boot intro (src/core/intro-kit.ts `sceneIntro`): the greenwood range on a sunny day,
// bunting fluttering overhead. The bow draws back, looses, the arrow arcs over the turf with a
// trail and thuds into the gold of the target, which rocks on its stand under a gold flash, a
// ring ripple and sparkles; then the Archery logo lands. Canvas 2D only, nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { targetFace } from './theme';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const DRAW = 0.95;   // the string starts back
const LOOSE = 1.5;   // the arrow leaves the bow
const HIT = 2.3;     // it lands in the gold
const BUNT = ['#ffd23f', '#e8332a', '#2f8fd8', '#f4f4f4', '#262626'];

let skyCache: { key: string; cv: HTMLCanvasElement } | null = null;

/** The sky, the low sun and the two ranges of hills, painted once per size. */
function backdrop(w: number, h: number, ground: number): HTMLCanvasElement {
  const key = `${w}x${h}`;
  if (skyCache?.key === key) return skyCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, ground);
  g.addColorStop(0, '#3b86d8'); g.addColorStop(0.55, '#8cc8f2'); g.addColorStop(0.9, '#f6e7c1'); g.addColorStop(1, '#f7d9a0');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const sx = w * 0.76, sy = ground * 0.5, sr = Math.max(w, h) * 0.4;
  const sun = c.createRadialGradient(sx, sy, 4, sx, sy, sr);
  sun.addColorStop(0, 'rgba(255,248,214,0.95)'); sun.addColorStop(0.12, 'rgba(255,236,170,0.55)'); sun.addColorStop(1, 'rgba(255,236,170,0)');
  c.fillStyle = sun; c.fillRect(0, 0, w, h);
  const hills = (base: number, amp: number, top: string, foot: string, seed: number) => {
    c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w + 16; x += 16) c.lineTo(x, base - amp * (0.55 + 0.45 * Math.sin(x * 0.006 + seed) * Math.sin(x * 0.013 + seed * 2)));
    c.lineTo(w, h); c.closePath();
    const hg = c.createLinearGradient(0, base - amp, 0, ground);
    hg.addColorStop(0, top); hg.addColorStop(1, foot);
    c.fillStyle = hg; c.fill();
  };
  const u = Math.min(w, h) / 720;
  hills(ground - 110 * u, 140 * u, '#8fb4d6', '#c9dde6', 1.7);
  hills(ground - 34 * u, 100 * u, '#6fa86a', '#9cc58a', 4.2);
  // the turf, mown in stripes
  const tg = c.createLinearGradient(0, ground, 0, h);
  tg.addColorStop(0, '#5f9f45'); tg.addColorStop(1, '#2f6b2a');
  c.fillStyle = tg; c.fillRect(0, ground, w, h - ground);
  c.fillStyle = 'rgba(255,255,255,0.07)';
  for (let i = 0; i < 12; i++) {
    const y0 = ground + (h - ground) * Math.pow(i / 12, 1.6), y1 = ground + (h - ground) * Math.pow((i + 0.5) / 12, 1.6);
    c.fillRect(0, y0, w, y1 - y0);
  }
  c.fillStyle = '#3f7d35'; c.fillRect(0, ground - 2 * u, w, 3 * u);
  skyCache = { key, cv };
  return cv;
}

/** An oak: a trunk and three round crowns. */
function tree(c: CanvasRenderingContext2D, x: number, y: number, s: number, dark: boolean): void {
  c.fillStyle = '#6a4424'; c.fillRect(x - 5 * s, y - 40 * s, 10 * s, 40 * s);
  c.fillStyle = dark ? '#2f6b3a' : '#3f8a46';
  for (const [dx, dy, r] of [[-16, -52, 24], [16, -54, 26], [0, -78, 28]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = 'rgba(255,255,255,0.12)';
  c.beginPath(); c.arc(x - 6 * s, y - 86 * s, 14 * s, 0, Math.PI * 2); c.fill();
}

/** An arrow with its point at (0, 0), pointing along +x, `len` long. */
function arrow(c: CanvasRenderingContext2D, len: number, u: number): void {
  c.lineCap = 'round';
  c.strokeStyle = '#4a2608'; c.lineWidth = 5 * u; c.beginPath(); c.moveTo(-len, 0); c.lineTo(-6 * u, 0); c.stroke();
  c.strokeStyle = '#d0965a'; c.lineWidth = 2.6 * u; c.beginPath(); c.moveTo(-len, 0); c.lineTo(-6 * u, 0); c.stroke();
  c.fillStyle = '#b8c0cc';
  c.beginPath(); c.moveTo(4 * u, 0); c.lineTo(-12 * u, -6 * u); c.lineTo(-9 * u, 0); c.lineTo(-12 * u, 6 * u); c.closePath(); c.fill();
  const vane = (dy: number, col: string) => {
    c.fillStyle = col;
    c.beginPath(); c.moveTo(-len + 4 * u, 0); c.lineTo(-len - 4 * u, dy * 10 * u); c.lineTo(-len + 20 * u, dy * 3 * u); c.lineTo(-len + 24 * u, 0); c.closePath(); c.fill();
  };
  vane(-1, '#ec3013'); vane(1, '#c22810');
  c.fillStyle = '#ffffff'; c.fillRect(-len + 20 * u, -2 * u, 4 * u, 4 * u);
}

/** A four-point sparkle. */
function sparkle(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.beginPath();
  c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s);
  c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s);
  c.fill();
}

export const ARCHERY_INTRO = sceneIntro({
  background: '#2a5d8a',
  dimColor: '12,26,16',
  scene(c, t, w, h, u) {
    const land = w > h;
    const ground = land ? h * 0.8 : h * 0.72;
    c.drawImage(backdrop(w, h, ground), 0, 0, w, h);

    // clouds drifting
    const cr = introRng(11);
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 4; i++) {
      const cy = ground * (0.12 + cr() * 0.3), s = (0.7 + cr() * 0.6) * u;
      const cx = ((cr() * w + t * 18 * u * (1 + i * 0.3)) % (w + 240 * u)) - 120 * u;
      for (const [dx, dy, r] of [[-40, 6, 26], [0, -6, 34], [40, 6, 26], [16, 10, 24]]) { c.beginPath(); c.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2); c.fill(); }
    }
    // trees along the back of the range
    const tr = introRng(4);
    for (let i = 0; i < 7; i++) tree(c, w * (i + 0.3 + tr() * 0.4) / 7, ground + 2 * u, (0.7 + tr() * 0.4) * u, i % 2 === 0);

    // the bunting across the top, swaying
    const by = land ? 34 * u : 70 * u;
    c.strokeStyle = '#c9a26b'; c.lineWidth = 3 * u;
    c.beginPath();
    for (let x = -10; x <= w + 10; x += 20) c.lineTo(x, by + Math.sin(x / w * Math.PI) * 26 * u);
    c.stroke();
    for (let x = 18 * u, k = 0; x < w; x += 46 * u, k++) {
      const yy = by + Math.sin(x / w * Math.PI) * 26 * u, sw = Math.sin(t * 3 + k * 0.7) * 4 * u;
      c.fillStyle = BUNT[k % BUNT.length];
      c.beginPath(); c.moveTo(x - 14 * u, yy); c.lineTo(x + 14 * u, yy); c.lineTo(x + sw, yy + 30 * u); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.25)';
      c.beginPath(); c.moveTo(x - 14 * u, yy); c.lineTo(x, yy); c.lineTo(x + sw, yy + 30 * u); c.closePath(); c.fill();
    }

    // the target on its stand, rocking after the hit
    const R = (land ? 104 : 120) * u;
    const tx = land ? w * 0.76 : w * 0.66, ty = land ? ground - 150 * u : h * 0.34;
    const standFoot = land ? ground + 14 * u : ty + R + 150 * u;
    const since = t - HIT;
    const rock = since > 0 ? Math.sin(since * 22) * Math.exp(-since * 4) * 0.06 : 0;
    c.fillStyle = 'rgba(20,40,10,0.35)';
    c.beginPath(); c.ellipse(tx, standFoot, R * 0.9, 12 * u, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#6a4424'; c.lineWidth = 9 * u; c.lineCap = 'round';
    c.beginPath(); c.moveTo(tx - R * 0.55, standFoot); c.lineTo(tx - R * 0.12, ty); c.stroke();
    c.beginPath(); c.moveTo(tx + R * 0.55, standFoot); c.lineTo(tx + R * 0.12, ty); c.stroke();
    c.beginPath(); c.moveTo(tx, standFoot - 4 * u); c.lineTo(tx, ty + R * 0.6); c.stroke();
    // the straw boss behind the face
    c.save();
    c.translate(tx, ty); c.rotate(rock); c.translate(-tx, -ty);
    c.fillStyle = '#d9b45a'; c.beginPath(); c.arc(tx + 6 * u, ty + 6 * u, R * 1.06, 0, Math.PI * 2); c.fill();
    targetFace(c, tx, ty, R, false);

    // the bow at the left: draws back, looses
    const bx = land ? w * 0.18 : w * 0.3, bY = land ? ground - 170 * u : h * 0.6;
    const hx = tx + 3 * u, hy = ty - 4 * u;            // where the arrow lands
    const aim = Math.atan2(hy - bY, hx - bx) - (land ? 0.26 : 0.18);
    const pull = t < LOOSE ? E.inOut(seg(t, DRAW, LOOSE - 0.12)) : 0;
    const twang = t >= LOOSE ? Math.sin((t - LOOSE) * 60) * Math.exp(-(t - LOOSE) * 9) : 0;
    const len = 150 * u, lim = 118 * u;
    const nock = -18 * u - pull * 72 * u + twang * 8 * u;
    const bowIn = E.outBack(seg(t, 0.35, 0.95));
    const flight = seg(t, LOOSE, HIT);

    // the arrow in flight: an arc from the bow to the gold, with a fading trail
    const pathAt = (p: number) => {
      const x0 = bx + Math.cos(aim) * 20 * u, y0 = bY + Math.sin(aim) * 20 * u;
      const lift = Math.hypot(hx - x0, hy - y0) * (land ? 0.16 : 0.1);
      return { x: lerp(x0, hx, p), y: lerp(y0, hy, p) - Math.sin(Math.PI * p) * lift };
    };
    // the stuck arrow (drawn inside the rocking target), quivering
    if (t >= HIT) {
      const a = pathAt(0.98), b = pathAt(1);
      const ang = Math.atan2(b.y - a.y, b.x - a.x) + Math.sin(since * 40) * Math.exp(-since * 5) * 0.12;
      c.save(); c.translate(hx, hy); c.rotate(ang);
      c.beginPath(); c.rect(-len - 30 * u, -20 * u, len + 30 * u - 6 * u, 40 * u); c.clip();
      arrow(c, len, u);
      c.restore();
    }
    c.restore();

    if (t > LOOSE && t < HIT) {
      c.lineCap = 'round';
      for (let k = 1; k <= 8; k++) {
        const p0 = pathAt(Math.max(0, flight - k * 0.035)), p1 = pathAt(Math.max(0, flight - (k - 1) * 0.035));
        c.strokeStyle = `rgba(255,255,255,${0.5 * (1 - k / 9)})`; c.lineWidth = (6 - k * 0.5) * u;
        c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(p1.x, p1.y); c.stroke();
      }
      const p = pathAt(flight), q = pathAt(Math.min(1, flight + 0.01));
      c.save(); c.translate(p.x, p.y); c.rotate(Math.atan2(q.y - p.y, q.x - p.x));
      arrow(c, len, u);
      c.restore();
    }

    if (bowIn > 0) {
      c.save();
      c.translate(bx, bY + (1 - bowIn) * 260 * u);
      c.rotate(aim);
      const bend = 1 + pull * 0.25;
      const limb = (sgn: number) => {
        c.beginPath(); c.moveTo(0, 0);
        c.bezierCurveTo(22 * u * bend, sgn * lim * 0.3, 6 * u, sgn * lim * 0.8, -12 * u * bend, sgn * lim);
        c.quadraticCurveTo(-20 * u, sgn * (lim + 10 * u), -8 * u * bend, sgn * (lim + 16 * u));
      };
      const tipX = -8 * u * bend, tipY = lim + 16 * u;
      // the string
      c.strokeStyle = '#f6efe0'; c.lineWidth = 2.2 * u;
      c.beginPath(); c.moveTo(tipX, -tipY); c.lineTo(nock, 0); c.lineTo(tipX, tipY); c.stroke();
      // limbs: dark wood with a light edge
      for (const s of [-1, 1]) {
        c.strokeStyle = '#4a2608'; c.lineWidth = 12 * u; limb(s); c.stroke();
        c.strokeStyle = '#a8703a'; c.lineWidth = 6 * u; limb(s); c.stroke();
      }
      // the red-wrapped grip with gold bands
      c.fillStyle = '#c8321f'; c.beginPath(); c.roundRect(-6 * u, -20 * u, 22 * u, 40 * u, 6 * u); c.fill();
      c.fillStyle = '#ffd23f'; c.fillRect(-6 * u, -20 * u, 22 * u, 4 * u); c.fillRect(-6 * u, 16 * u, 22 * u, 4 * u);
      // the nocked arrow before the loose
      if (t < LOOSE) { c.save(); c.translate(nock + len, 0); arrow(c, len, u); c.restore(); }
      c.restore();
      // a glint along the drawn string just before the loose
      const glint = seg(t, LOOSE - 0.3, LOOSE) * (t < LOOSE ? 1 : 0);
      if (glint > 0) {
        c.fillStyle = `rgba(255,248,214,${glint})`;
        sparkle(c, bx + Math.cos(aim) * nock, bY + Math.sin(aim) * nock, 12 * u * glint);
      }
    }
    // the release puff
    const puff = seg(t, LOOSE, LOOSE + 0.35);
    if (puff > 0 && puff < 1) {
      c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - puff)})`; c.lineWidth = 4 * u;
      c.beginPath(); c.arc(bx + Math.cos(aim) * 40 * u, bY + Math.sin(aim) * 40 * u, (20 + 60 * puff) * u, aim - 0.8, aim + 0.8); c.stroke();
    }

    // the hit: a gold flash, a ripple ring and sparkles
    if (since > 0) {
      const fl = 1 - seg(t, HIT, HIT + 0.3);
      if (fl > 0) {
        const g = c.createRadialGradient(hx, hy, 0, hx, hy, R * 0.9);
        g.addColorStop(0, `rgba(255,250,210,${0.95 * fl})`); g.addColorStop(1, 'rgba(255,236,150,0)');
        c.fillStyle = g; c.beginPath(); c.arc(hx, hy, R * 0.9, 0, Math.PI * 2); c.fill();
      }
      for (const [d, k] of [[0, 1], [0.15, 0.7]]) {
        const rp = seg(t, HIT + d, HIT + d + 0.7);
        if (rp > 0 && rp < 1) {
          c.strokeStyle = `rgba(255,214,63,${k * (1 - rp)})`; c.lineWidth = 6 * u * (1 - rp) + 1;
          c.beginPath(); c.arc(hx, hy, R * (0.2 + 1.2 * E.out(rp)), 0, Math.PI * 2); c.stroke();
        }
      }
      const r = introRng(23);
      for (let i = 0; i < 16; i++) {
        const a = r() * Math.PI * 2, v = (120 + r() * 220) * u, life = 0.6 + r() * 0.5;
        const s = Math.min(since, 2.4);
        if (s > life) continue;
        const k = 1 - s / life;
        c.fillStyle = i % 3 === 0 ? '#ffffff' : '#ffd23f';
        sparkle(c, hx + Math.cos(a) * v * E.out(s / life) * 0.9, hy + Math.sin(a) * v * E.out(s / life) * 0.9 + 40 * u * s * s, (8 + r() * 10) * u * k);
      }
      // a soft glow keeps pulsing round the gold behind the logo
      const glow = 0.25 + 0.15 * Math.sin(t * 5);
      c.fillStyle = `rgba(255,236,150,${glow * seg(t, HIT + 0.3, HIT + 0.8)})`;
      c.beginPath(); c.arc(hx, hy, R * 0.22, 0, Math.PI * 2); c.fill();
    }
  },
});
