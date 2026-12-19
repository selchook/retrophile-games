// Orbit Hop's boot intro (src/core/intro-kit.ts `sceneIntro`): the little solar system in the
// game's colours, violet space, dotted orbits. The blue ship circles a blue planet, a tap ripples,
// and it flings off along its heading with its flame roaring, scoops up a gold star on the way and
// is caught by the ringed yellow planet's orbit, which bumps and sparkles; then the Orbit Hop logo
// lands. Canvas 2D only: the sky is painted once per size.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const LAUNCH = 1.55;   // the tap
const CATCH = 2.3;     // caught by the next orbit
const SPIN = 2.6;      // radians a second round an orbit
const INK = '#0b0a24';

type Pt = { x: number; y: number };
const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

let skyCache: { key: string; cv: HTMLCanvasElement } | null = null;

function sky(w: number, h: number): HTMLCanvasElement {
  const key = `${w}x${h}`;
  if (skyCache?.key === key) return skyCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  c.fillStyle = '#0b0a24'; c.fillRect(0, 0, w, h);
  const M = Math.max(w, h);
  for (const [x, y, r, col] of [[0.15, 0.2, 0.6, '155,79,216'], [0.9, 0.85, 0.55, '59,111,224'], [0.75, 0.15, 0.35, '255,111,200']] as const) {
    const g = c.createRadialGradient(w * x, h * y, 4, w * x, h * y, M * r);
    g.addColorStop(0, `rgba(${col},0.32)`); g.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  const r = introRng(9);
  for (let i = 0; i < (w * h) / 900; i++) {
    c.fillStyle = `rgba(${r() < 0.3 ? '255,230,176' : '220,232,255'},${0.25 + r() * 0.6})`;
    const z = r() < 0.12 ? 2.6 : 1.4;
    c.fillRect(r() * w, r() * h, z, z);
  }
  skyCache = { key, cv };
  return cv;
}

/** A lit planet: its colour, a shadowed limb, a light spot, faint craters (as the menu's). */
function planet(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number, seed: number, sx = 1, sy = 1): void {
  c.save();
  c.translate(x, y); c.scale(sx, sy);
  c.fillStyle = rgba(col, 0.2); c.beginPath(); c.arc(0, 0, r * 1.28, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.clip();
  c.fillStyle = rgba(col); c.fillRect(-r, -r, r * 2, r * 2);
  c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.arc(r * 0.32, r * 0.3, r * 0.82, 0, Math.PI * 2); c.fill();
  c.fillStyle = rgba(col); c.beginPath(); c.arc(-r * 0.12, -r * 0.12, r * 0.74, 0, Math.PI * 2); c.fill();
  const rnd = introRng(seed);
  for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(0,0,0,0.16)'; c.beginPath(); c.arc((rnd() - 0.6) * r, (rnd() - 0.6) * r, r * (0.1 + rnd() * 0.12), 0, Math.PI * 2); c.fill(); }
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(-r * 0.4, -r * 0.42, r * 0.18, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** A dotted orbit ring, its dots marching round. */
function orbit(c: CanvasRenderingContext2D, x: number, y: number, r: number, dot: number, a: number, t: number, col = '255,255,255'): void {
  const n = Math.max(16, Math.floor((r * Math.PI * 2) / (dot * 4.2)));
  c.fillStyle = `rgba(${col},${a})`;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + t * 0.3;
    c.beginPath(); c.arc(x + Math.cos(ang) * r, y + Math.sin(ang) * r, dot, 0, Math.PI * 2); c.fill();
  }
}

/** The little blue ship (nose up), `s` px long, at the current origin (as the menu's). */
function ship(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 40;
  c.fillStyle = INK;
  c.beginPath(); c.moveTo(0, -22 * u); c.lineTo(9 * u, -4 * u); c.lineTo(21 * u, 8 * u); c.lineTo(20 * u, 16 * u); c.lineTo(7 * u, 12 * u); c.lineTo(5 * u, 18 * u);
  c.lineTo(-5 * u, 18 * u); c.lineTo(-7 * u, 12 * u); c.lineTo(-20 * u, 16 * u); c.lineTo(-21 * u, 8 * u); c.lineTo(-9 * u, -4 * u); c.closePath(); c.fill();
  c.fillStyle = '#4aa3ff';
  c.beginPath(); c.moveTo(0, -18 * u); c.lineTo(7 * u, -3 * u); c.lineTo(18 * u, 8 * u); c.lineTo(17 * u, 13 * u); c.lineTo(5 * u, 9 * u); c.lineTo(3 * u, 15 * u);
  c.lineTo(-3 * u, 15 * u); c.lineTo(-5 * u, 9 * u); c.lineTo(-17 * u, 13 * u); c.lineTo(-18 * u, 8 * u); c.lineTo(-7 * u, -3 * u); c.closePath(); c.fill();
  c.fillStyle = '#d8f0ff'; c.beginPath(); c.ellipse(0, -4 * u, 3.5 * u, 6 * u, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(-1 * u, -16 * u, 2 * u, 8 * u);
}

function twinkle(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
}

export const ORBIT_INTRO = sceneIntro({
  background: '#070614',
  dimColor: '7,6,20',
  scene(c, t, w, h, u) {
    const land = w > h;
    c.drawImage(sky(w, h), 0, 0, w, h);
    // a few stars twinkle
    const tr = introRng(4);
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 10; i++) { const x = tr() * w, y = tr() * h, k = Math.max(0, Math.sin(t * (2 + tr() * 3) + i)); if (k > 0.2) twinkle(c, x, y, 5 * u * k); }

    const A: Pt = land ? { x: w * 0.3, y: h * 0.6 } : { x: w * 0.36, y: h * 0.62 };
    const B: Pt = land ? { x: w * 0.68, y: h * 0.33 } : { x: w * 0.6, y: h * 0.3 };
    const rA = 112 * u, rB = 96 * u;
    // the capture point on B's orbit, and the launch point where A's orbit's tangent runs to it
    const toA = Math.atan2(A.y - B.y, A.x - B.x) + 0.9;
    const C: Pt = { x: B.x + Math.cos(toA) * rB, y: B.y + Math.sin(toA) * rB };
    const dCA = Math.hypot(C.x - A.x, C.y - A.y), phi = Math.atan2(C.y - A.y, C.x - A.x), al = Math.acos(rA / dCA);
    let thL = phi - al;
    const dirAt = (th: number) => ({ x: -Math.sin(th), y: Math.cos(th) });   // motion with the angle growing
    { const T0 = { x: A.x + Math.cos(thL) * rA, y: A.y + Math.sin(thL) * rA }, d = dirAt(thL); if (d.x * (C.x - T0.x) + d.y * (C.y - T0.y) < 0) thL = phi + al; }
    const L: Pt = { x: A.x + Math.cos(thL) * rA, y: A.y + Math.sin(thL) * rA };
    const dir = dirAt(thL);
    // which way round B the ship carries on
    const psi0 = toA, tB = dirAt(psi0), sB = tB.x * dir.x + tB.y * dir.y >= 0 ? 1 : -1;

    // planet C far up: the next hop, drifting into view
    const P3: Pt = land ? { x: w * 0.9, y: h * 0.12 } : { x: w * 0.18, y: h * 0.12 };
    orbit(c, P3.x, P3.y, 70 * u, 2 * u, 0.35, t);
    planet(c, P3.x, P3.y, 30 * u, 0x35b85a, 7);

    // the orbits: A's bright while the ship is on it, B's lit gold as it catches
    const caught = seg(t, CATCH, CATCH + 0.5);
    orbit(c, A.x, A.y, rA, 2.6 * u, t < LAUNCH ? 0.8 : 0.4, t);
    orbit(c, B.x, B.y, rB, 2.6 * u, 0.55 + 0.4 * caught, -t, caught > 0 ? '255,226,120' : '255,255,255');
    planet(c, A.x, A.y, 54 * u, 0x3b6fe0, 11);
    // B bumps when the ship is caught
    const bump = t > CATCH ? Math.sin((t - CATCH) * 18) * Math.exp(-(t - CATCH) * 5) * 0.12 : 0;
    planet(c, B.x, B.y, 44 * u, 0xffd83a, 4, 1 + bump, 1 - bump);
    c.save(); c.translate(B.x, B.y); c.rotate(-0.35);
    c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = 5 * u;
    c.beginPath(); c.ellipse(0, 0, 70 * u * (1 + bump), 18 * u * (1 - bump), 0, 0, Math.PI * 2); c.stroke();
    c.restore();

    // the ship's place and heading
    let pos: Pt, head: number, fast = 0;
    if (t < LAUNCH) {
      const th = thL - SPIN * (LAUNCH - t);
      pos = { x: A.x + Math.cos(th) * rA, y: A.y + Math.sin(th) * rA };
      const d = dirAt(th); head = Math.atan2(d.y, d.x);
    } else if (t < CATCH) {
      const k = (t - LAUNCH) / (CATCH - LAUNCH);
      pos = { x: lerp(L.x, C.x, k), y: lerp(L.y, C.y, k) };
      head = Math.atan2(dir.y, dir.x); fast = 1;
    } else {
      const ps = psi0 + sB * SPIN * 1.1 * (t - CATCH);
      pos = { x: B.x + Math.cos(ps) * rB, y: B.y + Math.sin(ps) * rB };
      const d = dirAt(ps); head = Math.atan2(d.y * sB, d.x * sB);
    }

    // the flight line ahead before the tap, then the trail of the flight
    if (t > LAUNCH - 0.5 && t < LAUNCH) {
      c.strokeStyle = `rgba(255,210,63,${0.7 * seg(t, LAUNCH - 0.5, LAUNCH - 0.2)})`; c.lineWidth = 3 * u; c.setLineDash([8 * u, 9 * u]);
      c.beginPath(); c.moveTo(pos.x, pos.y); c.lineTo(pos.x + Math.cos(head) * 160 * u, pos.y + Math.sin(head) * 160 * u); c.stroke(); c.setLineDash([]);
    }
    if (t > LAUNCH) {
      const fade = 1 - seg(t, CATCH, CATCH + 0.6);
      const end = t < CATCH ? pos : C;
      const g = c.createLinearGradient(L.x, L.y, end.x, end.y);
      g.addColorStop(0, 'rgba(255,138,31,0)'); g.addColorStop(1, `rgba(255,200,90,${0.7 * fade})`);
      c.strokeStyle = g; c.lineWidth = 8 * u; c.lineCap = 'round';
      c.beginPath(); c.moveTo(L.x, L.y); c.lineTo(end.x, end.y); c.stroke();
    }
    // the gold star on the way, scooped up at the middle of the flight
    const mid = { x: lerp(L.x, C.x, 0.55), y: lerp(L.y, C.y, 0.55) }, tStar = lerp(LAUNCH, CATCH, 0.55);
    if (t < tStar) {
      const s = 1 + 0.1 * Math.sin(t * 8);
      c.fillStyle = 'rgba(255,210,63,0.25)'; c.beginPath(); c.arc(mid.x, mid.y, 30 * u * s, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffd23f'; star(c, mid.x, mid.y, 18 * u * s, t * 0.8); c.fill();
      c.strokeStyle = '#a8741a'; c.lineWidth = 2 * u; c.stroke();
    } else {
      const k = seg(t, tStar, tStar + 0.6);
      if (k < 1) {
        c.fillStyle = `rgba(255,226,120,${1 - k})`;
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; twinkle(c, mid.x + Math.cos(a) * 60 * u * E.out(k), mid.y + Math.sin(a) * 60 * u * E.out(k), 9 * u * (1 - k)); }
      }
    }

    // the flame and the ship
    c.save();
    c.translate(pos.x, pos.y); c.rotate(head + Math.PI / 2);
    const fl = (fast ? 46 : 22) * u * (1 + 0.2 * Math.sin(t * 40));
    const g = c.createLinearGradient(0, 12 * u, 0, 12 * u + fl);
    g.addColorStop(0, 'rgba(255,240,160,1)'); g.addColorStop(0.5, 'rgba(255,138,31,0.9)'); g.addColorStop(1, 'rgba(255,138,31,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(-8 * u, 12 * u); c.quadraticCurveTo(0, 12 * u + fl * 1.3, 8 * u, 12 * u); c.closePath(); c.fill();
    ship(c, 50 * u);
    c.restore();

    // the tap: a ripple off the ship as it leaves
    const tap = seg(t, LAUNCH, LAUNCH + 0.45);
    if (tap > 0 && tap < 1) {
      c.strokeStyle = `rgba(255,255,255,${0.9 * (1 - tap)})`; c.lineWidth = 4 * u;
      c.beginPath(); c.arc(L.x, L.y, (20 + 70 * E.out(tap)) * u, 0, Math.PI * 2); c.stroke();
    }
    // the catch: a gold ring and a burst of sparkles round B
    if (t > CATCH) {
      const k = seg(t, CATCH, CATCH + 0.6);
      if (k < 1) {
        c.strokeStyle = `rgba(255,214,90,${1 - k})`; c.lineWidth = 6 * u * (1 - k) + 1;
        c.beginPath(); c.arc(B.x, B.y, rB * (1 + 0.5 * E.out(k)), 0, Math.PI * 2); c.stroke();
      }
      const r = introRng(21);
      for (let i = 0; i < 14; i++) {
        const a = r() * Math.PI * 2, v = (80 + r() * 160) * u, life = 0.6 + r() * 0.5, s = t - CATCH;
        if (s > life) continue;
        c.fillStyle = i % 2 ? '#ffffff' : '#ffd23f';
        twinkle(c, C.x + Math.cos(a) * v * s, C.y + Math.sin(a) * v * s, (8 + r() * 6) * u * (1 - s / life));
      }
    }
  },
});
