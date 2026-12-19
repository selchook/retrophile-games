// Axe Throw's boot intro (src/core/intro-kit.ts `sceneIntro`): the lumberjack contest at night in
// the pines. The log spins with three axes already bitten into its rim and an apple on top; an axe
// rises from the foot of the screen, flies and thunks into the wood in a spray of chips, the next
// one slices the apple in two, the third clears the stage in an amber flash; then the logo lands.
// Everything is painted on a 2D canvas (the log face from the theme's `logEnd`), nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { logEnd } from './theme';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const TAU = Math.PI * 2;

/** The log's turn (radians) at time t: a steady spin with a little surge. */
const spin = (t: number) => 1.5 * t + 0.25 * Math.sin(t * 1.2);
/** When each thrown axe bites; it leaves the hand FLY seconds earlier. */
const HITS = [1.62, 2.28, 2.9];
const FLY = 0.14;
/** Axes already in the log (their angle on the log). */
const STUCK = [0.5, 1.6, 2.5];
/** Each thrown axe's angle on the log: it lands at the bottom of the log (world angle π/2). */
const LANDED = HITS.map((h) => Math.PI / 2 - spin(h));
/** The apple sits where the second axe lands. */
const APPLE = LANDED[1];

// sprites painted once per size (device pixels) and copied every frame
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

function rounded(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
}

/** The throwing axe (as in play), blade up, `len` long, drawn about its handle's foot (0, 0). */
function paintAxe(c: CanvasRenderingContext2D, len: number): void {
  const k = len / 190;
  c.save();
  c.scale(k, k);
  c.translate(-40, -190);
  c.fillStyle = '#5a3418'; rounded(c, 33, 40, 14, 150, 6);
  c.fillStyle = '#8b5a2b'; rounded(c, 35, 40, 8, 148, 4);
  c.fillStyle = '#2b1a10'; c.fillRect(32, 150, 16, 6); c.fillRect(32, 162, 16, 6); c.fillRect(32, 174, 16, 6);
  c.fillStyle = '#6c7380';
  c.beginPath(); c.moveTo(4, 6); c.lineTo(76, 6); c.lineTo(54, 58); c.lineTo(26, 58); c.closePath(); c.fill();
  c.fillStyle = '#c8ccd6';
  c.beginPath(); c.moveTo(6, 4); c.lineTo(74, 4); c.lineTo(56, 46); c.lineTo(24, 46); c.closePath(); c.fill();
  c.fillStyle = '#ffffff'; c.fillRect(6, 2, 68, 6);
  c.fillStyle = '#3a3f48'; c.fillRect(32, 34, 16, 18);
  c.restore();
}

/** The axe sprite: 80×190 at `len`, its foot at the bottom middle. */
function axeSprite(len: number, dpr: number): HTMLCanvasElement {
  const k = (len / 190) * dpr;
  return sprite(`axe|${Math.round(len * dpr)}`, 80 * k + 2, 190 * k + 2, (c) => {
    c.translate(40 * k + 1, 190 * k + 1);
    paintAxe(c, len * dpr);
  });
}

/** Draws an axe whose handle's foot is at (x, y), turned by `rot` (0 = blade straight up). */
function drawAxe(c: CanvasRenderingContext2D, x: number, y: number, rot: number, len: number, dpr: number): void {
  const s = axeSprite(len, dpr);
  const sw = s.width / dpr, sh = s.height / dpr;
  c.save();
  c.translate(x, y); c.rotate(rot);
  c.drawImage(s, -sw / 2, -sh + 1 / dpr, sw, sh);
  c.restore();
}

/** The log's sawn face (the theme's), without its shadow. */
function logSprite(r: number, dpr: number): HTMLCanvasElement {
  const R = r * dpr;
  return sprite(`log|${Math.round(R)}`, R * 2 + 4, R * 2 + 4, (c) => logEnd(c, R + 2, R + 2, R, false));
}

function apple(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot = 0): void {
  c.save();
  c.translate(x, y); c.rotate(rot);
  c.fillStyle = '#7a1010'; c.beginPath(); c.arc(r * 0.06, r * 0.08, r * 1.02, 0, TAU); c.fill();
  c.fillStyle = '#d62828'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  c.fillStyle = '#ff8a80'; c.beginPath(); c.arc(-r * 0.38, -r * 0.36, r * 0.27, 0, TAU); c.fill();
  c.fillStyle = '#5a3418'; c.fillRect(-r * 0.08, -r * 1.45, r * 0.2, r * 0.6);
  c.fillStyle = '#4caf50'; c.beginPath(); c.ellipse(r * 0.42, -r * 1.2, r * 0.44, r * 0.22, -0.4, 0, TAU); c.fill();
  c.restore();
}

/** One half of the sliced apple: the red skin and the pale flesh on the cut. */
function appleHalf(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, side: number): void {
  c.save();
  c.translate(x, y); c.rotate(rot); c.scale(side, 1);
  c.fillStyle = '#d62828'; c.beginPath(); c.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5); c.closePath(); c.fill();
  c.fillStyle = '#fff1c8'; c.beginPath(); c.ellipse(0, 0, r * 0.26, r * 0.92, 0, 0, TAU); c.fill();
  c.fillStyle = '#6a3a18'; c.beginPath(); c.ellipse(-r * 0.08, -r * 0.15, r * 0.07, r * 0.13, 0, 0, TAU); c.fill();
  c.restore();
}

/** A pine silhouette: three stacked tiers on a short trunk, its foot at (x, y). */
function pine(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string): void {
  c.fillStyle = col;
  c.fillRect(x - s * 0.06, y - s * 0.2, s * 0.12, s * 0.2);
  for (let i = 0; i < 3; i++) {
    const by = y - s * (0.15 + i * 0.28), hw = s * (0.42 - i * 0.1);
    c.beginPath(); c.moveTo(x - hw, by); c.lineTo(x, by - s * 0.46); c.lineTo(x + hw, by); c.closePath(); c.fill();
  }
}

/** The night forest: sky, moon, three rows of pines, the clearing and its grass. Painted once per size. */
function backdrop(w: number, h: number, u: number, dpr: number): HTMLCanvasElement {
  return sprite(`bg|${Math.round(w)}|${Math.round(h)}|${dpr}`, w * dpr, h * dpr, (c) => {
    c.scale(dpr, dpr);
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0a1420'); sky.addColorStop(0.55, '#13283a'); sky.addColorStop(1, '#1f3a2a');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    const r = introRng(41);
    for (let i = 0; i < 70; i++) {
      c.fillStyle = `rgba(255,250,230,${0.25 + r() * 0.5})`;
      const s = (r() < 0.2 ? 2.2 : 1.3) * u;
      c.fillRect(r() * w, r() * h * 0.45, s, s);
    }
    // the moon behind the trees
    const mx = w * 0.82, my = h * 0.14, mr = 46 * u;
    const glow = c.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 3.2);
    glow.addColorStop(0, 'rgba(255,236,190,0.28)'); glow.addColorStop(1, 'rgba(255,236,190,0)');
    c.fillStyle = glow; c.fillRect(mx - mr * 3.2, my - mr * 3.2, mr * 6.4, mr * 6.4);
    c.fillStyle = '#f6e6b8'; c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fill();
    c.fillStyle = 'rgba(190,160,110,0.35)';
    for (const [dx, dy, rr] of [[-0.3, -0.2, 0.2], [0.25, 0.15, 0.16], [-0.05, 0.38, 0.12]]) { c.beginPath(); c.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, TAU); c.fill(); }
    // three rows of pines, the far ones paler
    const rows: Array<[number, number, string]> = [[0.62, 150, '#1a3344'], [0.74, 210, '#14281f'], [0.9, 290, '#0c1a12']];
    rows.forEach(([fy, size, col], k) => {
      const rr = introRng(90 + k * 7);
      const step = size * u * 0.5;
      for (let x = -step * rr(); x < w + step; x += step * (0.7 + rr() * 0.6)) {
        // leave the middle of the near rows open, where the log spins and the axes fly
        if (k > 0 && Math.abs(x - w / 2) < Math.min(w * 0.3, 240 * u) * (k === 2 ? 1.2 : 0.8)) continue;
        pine(c, x, h * fy + rr() * 20 * u, size * u * (0.8 + rr() * 0.4), col);
      }
    });
    // the halo the lanterns throw round the log
    const lx = w / 2, ly = h * 0.33;
    const halo = c.createRadialGradient(lx, ly, 20 * u, lx, ly, Math.max(w, h) * 0.45);
    halo.addColorStop(0, 'rgba(255,179,71,0.16)'); halo.addColorStop(1, 'rgba(255,179,71,0)');
    c.fillStyle = halo; c.fillRect(0, 0, w, h);
  });
}

export const AXE_INTRO = sceneIntro({
  background: '#0a1420',
  dimColor: '7,11,8',
  scene(c, t, w, h, u, kit) {
    const dpr = kit.dpr;
    c.drawImage(backdrop(w, h, u, dpr), 0, 0, w, h);
    // fireflies drifting through the pines
    const fr = introRng(7);
    for (let i = 0; i < 18; i++) {
      const bx = fr() * w, by = h * (0.35 + fr() * 0.5), ph = fr() * TAU;
      const x = bx + Math.sin(t * 0.7 + ph) * 30 * u, y = by + Math.cos(t * 0.9 + ph * 2) * 18 * u;
      const a = 0.35 + 0.45 * Math.max(0, Math.sin(t * 2.4 + ph * 3));
      c.fillStyle = `rgba(255,220,120,${a * 0.3})`; c.beginPath(); c.arc(x, y, 6 * u, 0, TAU); c.fill();
      c.fillStyle = `rgba(255,240,180,${a})`; c.beginPath(); c.arc(x, y, 2 * u, 0, TAU); c.fill();
    }

    const cx = w / 2;
    const R = Math.min(165 * u, h * 0.15), cy = h * 0.28;
    const len = R * 1.12, embed = R * 0.2;
    const landFoot = cy + R - embed + len;
    const readyFoot = Math.min(h - 185 * u, landFoot + 520 * u);
    const rot = spin(t);

    // the shake of each bite and the stage clear
    let shake = 0;
    for (const hT of HITS) shake = Math.max(shake, 1 - seg(t, hT, hT + 0.22));
    const sx = shake > 0 && shake < 1 ? Math.sin(t * 90) * 6 * u * shake : 0;
    const sy = shake > 0 && shake < 1 ? Math.cos(t * 75) * 4 * u * shake : 0;
    c.save();
    c.translate(sx, sy);

    // the log's post and shadow
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath(); c.ellipse(cx + 8 * u, cy + 12 * u, R * 1.02, R * 1.02, 0, 0, TAU); c.fill();

    // axes in the log: the old ones, then each thrown one once it has bitten
    const ring: Array<{ a: number; at: number }> = STUCK.map((a) => ({ a, at: -1 }));
    HITS.forEach((hT, i) => { if (t >= hT) ring.push({ a: LANDED[i], at: hT }); });
    const bump = (hT: number) => 1 + 0.07 * (1 - E.out(seg(t, hT, hT + 0.25)));
    let k = 1;
    for (const hT of HITS) if (t >= hT) k = Math.max(k, bump(hT));
    for (const { a, at } of ring) {
      const wa = a + rot;
      const kick = at > 0 ? (1 - E.out(seg(t, at, at + 0.2))) * 0.18 : 0;
      const d = (R - embed + len) * k;
      drawAxe(c, cx + Math.cos(wa) * d, cy + Math.sin(wa) * d, wa - Math.PI / 2 + kick * Math.sin(t * 60), len, dpr);
    }
    const log = logSprite(R, dpr);
    const lw = (log.width / dpr) * k;
    c.save();
    c.translate(cx, cy); c.rotate(rot);
    c.drawImage(log, -lw / 2, -lw / 2, lw, lw);
    c.restore();
    // the stage clear: the log glows amber
    const clear = seg(t, HITS[2], HITS[2] + 0.6);
    if (clear > 0 && clear < 1) {
      c.fillStyle = `rgba(255,190,90,${0.55 * (1 - clear)})`;
      c.beginPath(); c.arc(cx, cy, R * (1 + 0.1 * clear), 0, TAU); c.fill();
    }

    // the apple on the rim, sliced by the second axe
    const ar = R * 0.2;
    if (t < HITS[1]) {
      const wa = APPLE + rot;
      apple(c, cx + Math.cos(wa) * (R + ar * 0.85), cy + Math.sin(wa) * (R + ar * 0.85), ar, wa + Math.PI / 2);
    } else {
      const s = t - HITS[1];
      const ax = cx, ay = cy + R + ar * 0.85;
      for (const side of [-1, 1]) {
        const x = ax + side * (130 * u * s), y = ay - 260 * u * s + 700 * u * s * s;
        if (y < h + 40 * u) appleHalf(c, x, y, ar, side * s * 7, side);
      }
      // the juice
      const jr = introRng(23);
      for (let i = 0; i < 14; i++) {
        const a = -Math.PI / 2 + (jr() - 0.5) * 2.6, v = (120 + jr() * 220) * u, life = 0.5 + jr() * 0.3;
        if (s > life) continue;
        c.fillStyle = i % 3 ? `rgba(255,220,170,${1 - s / life})` : `rgba(214,40,40,${1 - s / life})`;
        c.beginPath(); c.arc(ax + Math.cos(a) * v * s, ay + Math.sin(a) * v * s + 500 * u * s * s, (3 + jr() * 3) * u, 0, TAU); c.fill();
      }
    }

    // wood chips and the bite's flash at the foot of the log
    HITS.forEach((hT, i) => {
      const s = t - hT;
      if (s < 0 || s > 1) return;
      const bx = cx, by = cy + R - embed * 0.3;
      const fl = 1 - seg(t, hT, hT + 0.2);
      if (fl > 0) {
        c.strokeStyle = `rgba(255,236,190,${0.9 * fl})`; c.lineWidth = 4 * u * fl + 1;
        c.beginPath(); c.arc(bx, by, R * (0.3 + 0.6 * (1 - fl)), 0, TAU); c.stroke();
      }
      const r = introRng(60 + i);
      for (let j = 0; j < 16; j++) {
        const a = Math.PI * (0.15 + r() * 0.7) + Math.PI, v = (140 + r() * 260) * u, life = 0.55 + r() * 0.4;
        if (s > life) continue;
        const x = bx + Math.cos(a) * v * s * (r() < 0.5 ? -1 : 1), y = by - Math.abs(Math.sin(a)) * v * s * 0.4 + 900 * u * s * s * 0.5 + (r() * 2 - 1) * 4 * u;
        c.save();
        c.translate(x, y); c.rotate(s * 10 + j);
        c.fillStyle = ['#d9a066', '#8b5a2b', '#f0c48c'][j % 3];
        c.globalAlpha = 1 - s / life;
        c.fillRect(-5 * u, -2 * u, 10 * u, 4 * u);
        c.restore();
      }
    });
    // the stage clear's sparks
    const cs = t - HITS[2];
    if (cs > 0 && cs < 1.2) {
      const r = introRng(99);
      for (let j = 0; j < 26; j++) {
        const a = r() * TAU, v = (160 + r() * 300) * u, life = 0.7 + r() * 0.5;
        if (cs > life) continue;
        const q = (1 - cs / life) * (3 + r() * 4) * u;
        c.fillStyle = j % 2 ? '#ffb347' : '#fff1c0';
        c.beginPath(); c.arc(cx + Math.cos(a) * v * cs, cy + Math.sin(a) * v * cs + 200 * u * cs * cs, q, 0, TAU); c.fill();
      }
    }

    // the axe in the hand: it slides up, draws back a little, flies and is replaced
    HITS.forEach((hT, i) => {
      const t0 = hT - FLY;
      const come = i === 0 ? 0.55 : HITS[i - 1] + 0.05;
      if (t < come || t >= hT) return;
      let y: number;
      if (t < t0) {
        const up = E.outBack(seg(t, come, come + 0.28));
        const back = i === 0 ? Math.sin(Math.PI * seg(t, t0 - 0.25, t0)) * 22 * u : Math.sin(Math.PI * seg(t, t0 - 0.16, t0)) * 14 * u;
        y = lerp(h + len * 0.4, readyFoot, up) + back + Math.sin(t * 5) * 2 * u;
      } else {
        y = lerp(readyFoot, landFoot, seg(t, t0, hT) ** 1.4);
        // the speed streaks behind it
        c.fillStyle = 'rgba(255,240,210,0.35)';
        c.fillRect(cx - 3 * u, y, 6 * u, Math.min(160 * u, readyFoot - y));
      }
      drawAxe(c, cx, y, 0, len, dpr);
    });
    c.restore();
  },
});
