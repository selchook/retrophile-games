// Kickflip Park's boot intro (src/core/intro-kit.ts `sceneIntro`): the plaza at dusk under a
// skyline of lit windows, sticker colours everywhere. The skater pushes in, crouches, pops an ollie
// off the kicker and kickflips the board under the feet, lands on the rail and grinds it in a
// shower of sparks, pops off and rolls away clean in a burst of street-colour confetti; then the
// logo lands. Painted on a 2D canvas in the theme's pink, blue and yellow, nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const TAU = Math.PI * 2;
const PINK = '#ff3b5c', BLUE = '#1f8fff', YELLOW = '#ffe14a', INK = '#1a1020';

// the run in stage units (1 = 1 px on a 1280×720 screen, x from the middle, y up from the ground)
const KICK = -300;             // the top of the kicker
const RAIL0 = -40, RAIL1 = 300, RAIL_H = 62;
const POP = 1.5;               // the ollie
const LAND_RAIL = 2.0;         // onto the rail
const OFF = 2.55;              // off its end
const LAND = 2.85;             // back on the ground
const GROUND_END = 500;

/** The skater's path: x, height above the ground, and whether the board is in the air. */
function path(t: number): { x: number; y: number; air: boolean; flip: number; grind: boolean } {
  const kickH = 46;
  if (t < 1.2) {
    // pushing in from the left, up the kicker's slope at the end
    const x = lerp(-820, KICK - 90, seg(t, 0.2, 1.2));
    return { x, y: 0, air: false, flip: 0, grind: false };
  }
  if (t < POP) {
    const p = seg(t, 1.2, POP);
    return { x: lerp(KICK - 90, KICK, p), y: kickH * p, air: false, flip: 0, grind: false };
  }
  if (t < LAND_RAIL) {
    const p = seg(t, POP, LAND_RAIL);
    const y = lerp(kickH, RAIL_H, p) + 125 * 4 * p * (1 - p);
    return { x: lerp(KICK, RAIL0 + 30, p), y, air: true, flip: E.inOut(seg(t, POP + 0.05, LAND_RAIL - 0.08)), grind: false };
  }
  if (t < OFF) {
    return { x: lerp(RAIL0 + 30, RAIL1, seg(t, LAND_RAIL, OFF)), y: RAIL_H, air: false, flip: 0, grind: true };
  }
  if (t < LAND) {
    const p = seg(t, OFF, LAND);
    return { x: lerp(RAIL1, RAIL1 + 110, p), y: lerp(RAIL_H, 0, p) + 70 * 4 * p * (1 - p), air: true, flip: 0, grind: false };
  }
  return { x: lerp(RAIL1 + 110, GROUND_END, E.out(seg(t, LAND, 4.2))), y: 0, air: false, flip: 0, grind: false };
}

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

/** The dusk sky, the skyline with its lit windows and the plaza floor: painted once per size. */
function backdrop(w: number, h: number, gy: number, u: number, dpr: number): HTMLCanvasElement {
  return sprite(`bg|${Math.round(w)}|${Math.round(h)}|${dpr}`, w * dpr, h * dpr, (c) => {
    c.scale(dpr, dpr);
    const sky = c.createLinearGradient(0, 0, 0, gy);
    sky.addColorStop(0, '#2a1650'); sky.addColorStop(0.45, '#8a2a7a'); sky.addColorStop(0.8, '#ff6a5a'); sky.addColorStop(1, '#ffb050');
    c.fillStyle = sky; c.fillRect(0, 0, w, gy);
    // the low sun behind the city
    const sx = w * 0.62, sy = gy - 120 * u;
    const glow = c.createRadialGradient(sx, sy, 20 * u, sx, sy, 300 * u);
    glow.addColorStop(0, 'rgba(255,225,120,0.7)'); glow.addColorStop(1, 'rgba(255,160,80,0)');
    c.fillStyle = glow; c.fillRect(0, 0, w, gy);
    c.fillStyle = '#ffe28a'; c.beginPath(); c.arc(sx, sy, 70 * u, 0, TAU); c.fill();
    const r = introRng(17);
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.5})`; c.fillRect(r() * w, r() * gy * 0.35, 1.6 * u, 1.6 * u); }
    // two rows of buildings: far and pale, near and dark with windows
    for (const [k, col, base, hmin, hmax] of [[0, '#5a2a6a', gy - 70 * u, 120, 260], [1, '#2a1838', gy - 30 * u, 90, 220]] as const) {
      const rr = introRng(40 + k);
      for (let x = -20 * u; x < w; ) {
        const bw = (60 + rr() * 90) * u, bh = (hmin + rr() * (hmax - hmin)) * u;
        c.fillStyle = col; c.fillRect(x, base - bh, bw - 3 * u, bh + 40 * u);
        if (k === 1) {
          for (let wy = base - bh + 14 * u; wy < base - 6 * u; wy += 22 * u)
            for (let wx = x + 10 * u; wx < x + bw - 18 * u; wx += 18 * u)
              if (rr() < 0.42) { c.fillStyle = rr() < 0.7 ? '#ffd27a' : '#7ad8ff'; c.fillRect(wx, wy, 8 * u, 11 * u); }
          if (rr() < 0.4) { c.fillStyle = col; c.fillRect(x + bw * 0.3, base - bh - 30 * u, 3 * u, 30 * u); }
        }
        x += bw;
      }
    }
    // the plaza: a concrete floor with joints, a curb in front, painted stripes
    const fl = c.createLinearGradient(0, gy, 0, h);
    fl.addColorStop(0, '#6a6478'); fl.addColorStop(1, '#2a2634');
    c.fillStyle = fl; c.fillRect(0, gy, w, h - gy);
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(0, gy, w, 3 * u);
    c.strokeStyle = 'rgba(20,14,30,0.35)'; c.lineWidth = 2 * u;
    for (let x = -w; x < w * 2; x += 140 * u) { c.beginPath(); c.moveTo(x, gy); c.lineTo(x + (x - w / 2) * 0.9, h); c.stroke(); }
    for (const k of [0.2, 0.5]) { c.beginPath(); c.moveTo(0, gy + (h - gy) * k); c.lineTo(w, gy + (h - gy) * k); c.stroke(); }
    // a sticker-pink stripe painted across the floor
    c.fillStyle = 'rgba(255,59,92,0.35)';
    c.beginPath(); c.moveTo(0, gy + 40 * u); c.lineTo(w, gy + 18 * u); c.lineTo(w, gy + 30 * u); c.lineTo(0, gy + 52 * u); c.closePath(); c.fill();
  });
}

/**
 * The board seen from the side, `L` long, centred at (0, 0), its deck up. `roll` turns it round its
 * long axis (the kickflip): at a half turn the wheels are up and its pink underside shows.
 */
function board(c: CanvasRenderingContext2D, L: number, roll: number): void {
  const k = Math.cos(roll * TAU);
  const th = L * 0.07;
  c.save();
  c.scale(1, Math.max(0.12, Math.abs(k)));
  const up = k >= 0 ? 1 : -1;
  // the trucks and wheels on the underside
  for (const s of [-1, 1]) {
    c.fillStyle = '#a9b1bf'; c.fillRect(s * L * 0.3 - L * 0.04, up * th * 0.5, L * 0.08, up * th * 0.9);
    c.fillStyle = YELLOW; c.strokeStyle = INK; c.lineWidth = L * 0.012;
    c.beginPath(); c.arc(s * L * 0.3, up * th * 1.7, L * 0.055, 0, TAU); c.fill(); c.stroke();
  }
  // the deck with its kicked-up ends
  c.fillStyle = INK;
  c.beginPath();
  c.moveTo(-L * 0.5, -th * 1.4 * up); c.quadraticCurveTo(-L * 0.44, th * 0.5 * up, -L * 0.34, th * 0.5 * up);
  c.lineTo(L * 0.34, th * 0.5 * up); c.quadraticCurveTo(L * 0.44, th * 0.5 * up, L * 0.5, -th * 1.4 * up);
  c.lineTo(L * 0.47, -th * 1.5 * up); c.quadraticCurveTo(L * 0.42, -th * 0.5 * up, L * 0.34, -th * 0.5 * up);
  c.lineTo(-L * 0.34, -th * 0.5 * up); c.quadraticCurveTo(-L * 0.42, -th * 0.5 * up, -L * 0.47, -th * 1.5 * up);
  c.closePath(); c.fill();
  // the pink underside graphic shows as it flips
  if (Math.abs(k) < 0.85) {
    c.fillStyle = up > 0 ? PINK : BLUE;
    c.fillRect(-L * 0.34, -th * 0.2, L * 0.68, th * 0.4);
  } else {
    c.fillStyle = PINK; c.fillRect(-L * 0.34, th * 0.15 * up, L * 0.68, th * 0.3 * up);
  }
  c.restore();
}

/**
 * The skater in profile, facing right, feet at (0, 0) on the board, `s` tall: `crouch` 0..1,
 * `tuck` the knees pulled up in the air, `arms` 0 at the sides to 1 thrown up.
 */
function skater(c: CanvasRenderingContext2D, s: number, crouch: number, tuck: number, arms: number, push: number): void {
  c.lineCap = 'round'; c.lineJoin = 'round';
  const hip = -s * (0.48 - crouch * 0.12 + tuck * 0.12);
  const knee = (x: number) => [x + s * (0.06 + crouch * 0.05), hip * 0.5 + tuck * s * 0.05] as const;
  // the legs: back foot on the tail, front foot on the bolts (the back one pushes on the ground)
  c.strokeStyle = '#2b3a78'; c.lineWidth = s * 0.1;
  for (const fx of [-s * 0.16, s * 0.14]) {
    const pushing = fx < 0 && push > 0;
    const foot = pushing ? [-s * 0.3 - Math.sin(push * TAU) * s * 0.12, s * 0.12] : [fx, 0];
    const [kx, ky] = knee(fx * 0.6);
    c.beginPath(); c.moveTo(fx * 0.3, hip); c.lineTo(kx, ky); c.lineTo(foot[0], foot[1] - s * 0.02); c.stroke();
    c.fillStyle = '#f4f4f8'; c.beginPath(); c.ellipse(foot[0] + s * 0.03, foot[1] - s * 0.02, s * 0.075, s * 0.035, 0, 0, TAU); c.fill();
  }
  // the hoodie, leaning forward as it crouches
  const sh = [s * (0.05 + crouch * 0.06), hip - s * 0.32 + crouch * s * 0.04] as const;
  c.strokeStyle = PINK; c.lineWidth = s * 0.2;
  c.beginPath(); c.moveTo(0, hip - s * 0.02); c.lineTo(sh[0], sh[1]); c.stroke();
  // the arms: out for balance, up at the end
  c.lineWidth = s * 0.075;
  for (const k of [-1, 1]) {
    const ax = sh[0] + k * s * lerp(0.22, 0.12, arms), ay = sh[1] + lerp(s * 0.12, -s * 0.28, arms) + (k > 0 ? -s * 0.04 : s * 0.02);
    c.strokeStyle = PINK;
    c.beginPath(); c.moveTo(sh[0], sh[1] + s * 0.04); c.lineTo(ax, ay); c.stroke();
    c.fillStyle = '#c98a5a'; c.beginPath(); c.arc(ax, ay, s * 0.04, 0, TAU); c.fill();
  }
  // the head in a yellow helmet
  const hx = sh[0] + s * 0.03, hy = sh[1] - s * 0.15;
  c.fillStyle = '#c98a5a'; c.beginPath(); c.arc(hx, hy, s * 0.11, 0, TAU); c.fill();
  c.fillStyle = YELLOW; c.beginPath(); c.arc(hx - s * 0.01, hy - s * 0.02, s * 0.125, Math.PI * 0.95, Math.PI * 2.1); c.fill();
  c.strokeStyle = INK; c.lineWidth = s * 0.015; c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(hx + s * 0.06, hy + s * 0.01, s * 0.015, 0, TAU); c.fill();
}

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath(); c.fill();
}

export const KICKFLIP_INTRO = sceneIntro({
  background: '#2a1650',
  dimColor: '6,10,24',
  scene(c, t, w, h, u, kit) {
    const dpr = kit.dpr;
    const portrait = h > w;
    const gy = portrait ? h * 0.66 : h - 200 * u;
    c.drawImage(backdrop(w, h, gy, u, dpr), 0, 0, w, h);
    const k = portrait ? Math.min(w / 1250, 0.62 * u) : u;
    const Z = portrait ? 1.15 * u : 1.22 * u;
    const X = (x: number) => w / 2 + x * k;
    const Y = (y: number) => gy - y * Z;

    // the kicker: a wooden wedge with a steel lip
    const kx0 = X(KICK - 110), kx1 = X(KICK);
    c.fillStyle = '#c98a4a';
    c.beginPath(); c.moveTo(kx0, gy); c.quadraticCurveTo(kx1 - 30 * k, Y(8), kx1, Y(46)); c.lineTo(kx1, gy); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(kx1 - 10 * Z, Y(46), 10 * Z, 46 * Z);
    c.strokeStyle = '#d8dce6'; c.lineWidth = 4 * Z;
    c.beginPath(); c.moveTo(kx0, gy); c.quadraticCurveTo(kx1 - 30 * k, Y(8), kx1, Y(46)); c.stroke();
    // the rail on its posts
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(X(RAIL0), gy + 2 * Z, X(RAIL1) - X(RAIL0), 6 * Z);
    c.fillStyle = '#3a3448';
    for (const px of [RAIL0 + 20, (RAIL0 + RAIL1) / 2, RAIL1 - 20]) c.fillRect(X(px) - 4 * Z, Y(RAIL_H), 8 * Z, RAIL_H * Z);
    const railG = c.createLinearGradient(0, Y(RAIL_H) - 6 * Z, 0, Y(RAIL_H) + 6 * Z);
    railG.addColorStop(0, '#ffffff'); railG.addColorStop(0.5, '#b8c0d0'); railG.addColorStop(1, '#5d6676');
    c.fillStyle = railG; c.beginPath(); c.roundRect(X(RAIL0), Y(RAIL_H) - 6 * Z, X(RAIL1) - X(RAIL0), 12 * Z, 6 * Z); c.fill();
    // the rail glows hot while it is ground
    const hot = seg(t, LAND_RAIL, OFF) > 0 ? 1 - seg(t, OFF, OFF + 0.6) : 0;
    if (hot > 0) {
      const p = path(Math.min(t, OFF));
      c.fillStyle = `rgba(255,200,80,${0.5 * hot})`;
      c.fillRect(X(RAIL0 + 30), Y(RAIL_H) - 3 * Z, X(p.x) - X(RAIL0 + 30), 6 * Z);
    }

    const p = path(t);
    const sx = X(p.x), sy = Y(p.y);
    const S = 150 * Z;
    const L = 92 * Z;
    // the shadow on the floor
    c.fillStyle = 'rgba(10,6,20,0.35)';
    c.beginPath(); c.ellipse(sx, gy + 4 * Z, L * 0.6 * (1 - Math.min(0.5, p.y / 400)), 6 * Z, 0, 0, TAU); c.fill();
    // speed lines while rolling in and in the air
    if (t > 0.6 && t < LAND + 0.4) {
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 3 * Z; c.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const ly = sy - S * (0.2 + i * 0.22);
        c.beginPath(); c.moveTo(sx - S * (0.45 + i * 0.1), ly); c.lineTo(sx - S * (0.85 + i * 0.15), ly); c.stroke();
      }
    }
    // the pose: push, crouch before the pop, tuck over the flip, a little crouch on landings
    const crouch = Math.max(
      seg(t, POP - 0.22, POP - 0.05) * (1 - seg(t, POP - 0.05, POP + 0.05)),
      p.grind ? 0.45 : 0,
      1 - E.out(seg(t, LAND, LAND + 0.25)) < 1 && t > LAND ? 0.7 * (1 - E.out(seg(t, LAND, LAND + 0.3))) : 0,
    );
    const tuck = p.air ? Math.sin(Math.PI * (p.flip || seg(t, OFF, LAND))) : 0;
    const arms = E.out(seg(t, LAND + 0.15, LAND + 0.45));
    const push = t < 1.15 && t > 0.3 ? ((t - 0.3) * 1.6) % 1 : 0;
    const tilt = p.grind ? -0.05 : p.air ? -0.12 * Math.sin(Math.PI * seg(t, POP, LAND_RAIL)) : t < POP && t > 1.2 ? -0.32 * seg(t, 1.2, POP) : 0;
    // the board, which kicks up at the pop and flips under the feet
    const bLift = p.air ? tuck * S * 0.12 : 0;
    const popTilt = -0.45 * (seg(t, POP - 0.04, POP + 0.04) * (1 - seg(t, POP + 0.04, POP + 0.16)));
    c.save();
    c.translate(sx, sy - L * 0.11);
    c.rotate(tilt);
    c.save();
    c.translate(0, -bLift);
    c.rotate(popTilt);
    board(c, L, p.flip);
    c.restore();
    c.translate(0, -L * 0.04 - bLift * 1.4);
    skater(c, S, crouch, tuck, arms, push);
    c.restore();
    // the flip's swirl
    if (p.flip > 0 && p.flip < 1) {
      c.strokeStyle = `rgba(255,225,74,${Math.sin(Math.PI * p.flip)})`; c.lineWidth = 4 * Z;
      c.beginPath(); c.ellipse(sx, sy - L * 0.1 - bLift, L * 0.62, L * 0.22, 0, Math.PI * 0.1 + p.flip * 6, Math.PI * 1.2 + p.flip * 6); c.stroke();
    }
    // grind sparks off the trucks
    if (p.grind) {
      const r = introRng(Math.floor(t * 30));
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + (r() - 0.5) * 1.2, v = (40 + r() * 80) * Z;
        c.strokeStyle = r() < 0.5 ? '#ffe14a' : '#ff9a3a'; c.lineWidth = 2.5 * Z;
        const x0 = sx - L * 0.3 + r() * L * 0.6, y0 = Y(RAIL_H) - 4 * Z;
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + Math.cos(a) * v, y0 + Math.sin(a) * v * 0.5 - r() * 20 * Z); c.stroke();
      }
    }
    // the clean landing: a dust ring and street-colour confetti
    const ls = t - LAND;
    if (ls > 0 && ls < 1.6) {
      const lx = X(RAIL1 + 110);
      const fl = 1 - seg(t, LAND, LAND + 0.4);
      if (fl > 0) {
        c.strokeStyle = `rgba(255,255,255,${0.8 * fl})`; c.lineWidth = 5 * Z * fl + 1;
        c.beginPath(); c.ellipse(lx, gy, L * (0.5 + (1 - fl) * 1.4), 14 * Z * (0.5 + (1 - fl)), 0, 0, TAU); c.stroke();
      }
      const r = introRng(71);
      for (let i = 0; i < 34; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.4, v = (220 + r() * 360) * Z, life = 1 + r() * 0.6;
        if (ls > life) continue;
        const x = lx + Math.cos(a) * v * ls * 0.8, y = gy - S * 0.6 + Math.sin(a) * v * ls + 420 * Z * ls * ls;
        c.fillStyle = [PINK, BLUE, YELLOW, '#ffffff'][i % 4];
        c.globalAlpha = 1 - ls / life;
        if (i % 3 === 0) star(c, x, y, 8 * Z, ls * 5 + i);
        else { c.save(); c.translate(x, y); c.rotate(ls * 8 + i); c.fillRect(-5 * Z, -2.5 * Z, 10 * Z, 5 * Z); c.restore(); }
      }
      c.globalAlpha = 1;
    }
  },
});
