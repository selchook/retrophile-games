// Shooting Gallery's boot intro (src/core/intro-kit.ts `sceneIntro`): the fairground stall under
// its red velvet curtains and chasing bulbs. Rows of tin ducks and bullseyes slide past on their
// sticks over the grass and the water; the red crosshair glides onto a tin duck and knocks it flat,
// rings a bullseye that spins and drops, then takes a gold duck in a shower of gold sparkles, a
// shell going from the counter with each shot; then the Shooting Gallery logo lands.
import { sceneIntro, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const INK = '#2a1408', VELVET = '#b8282e', CREAM = '#fff1d2';
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

type Kind = 'brown' | 'white' | 'yellow' | 'gold' | 'tin' | 'bull' | 'plate';
interface RowSpec { y: number; dir: number; speed: number; gap: number; kinds: Kind[]; water: boolean }
const ROWS: RowSpec[] = [
  { y: 0.36, dir: 1, speed: 110, gap: 250, kinds: ['plate', 'bull', 'plate', 'plate', 'bull'], water: false },
  { y: 0.53, dir: -1, speed: 150, gap: 230, kinds: ['brown', 'white', 'tin', 'yellow'], water: false },
  { y: 0.69, dir: 1, speed: 190, gap: 220, kinds: ['yellow', 'brown', 'gold', 'white'], water: true },
];
// the three shots: when, which row, the kind it picks and about where on the screen
const SHOTS: Array<{ at: number; row: number; kind?: Kind; x: number }> = [
  { at: 1.45, row: 1, x: 0.36 },
  { at: 2.05, row: 0, kind: 'bull', x: 0.62 },
  { at: 2.65, row: 2, kind: 'gold', x: 0.47 },
];

/** A row's item `k` at time t: its x (CSS px) and kind. */
function itemX(r: RowSpec, k: number, t: number, w: number, u: number): number {
  const gap = r.gap * u, n = Math.ceil((w + 2 * gap) / gap) + 1, span = n * gap;
  const x = k * gap + r.dir * r.speed * u * t + gap * 0.37;
  return (((x % span) + span) % span) - gap;
}
const itemCount = (r: RowSpec, w: number, u: number) => Math.ceil((w + 2 * r.gap * u) / (r.gap * u)) + 1;

/** The item each shot takes: the one of the right kind nearest its spot at the moment of the shot. */
function shotTargets(w: number, u: number): number[] {
  return SHOTS.map((s) => {
    const r = ROWS[s.row];
    let best = 0, bd = Infinity;
    for (let k = 0; k < itemCount(r, w, u); k++) {
      if (s.kind && r.kinds[k % r.kinds.length] !== s.kind) continue;
      const d = Math.abs(itemX(r, k, s.at, w, u) - s.x * w);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  });
}

function bullseye(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = INK; c.beginPath(); c.arc(x, y, r + Math.max(1.5, r * 0.08), 0, TAU); c.fill();
  [VELVET, CREAM, VELVET, CREAM, VELVET].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r * (1 - i * 0.2), 0, TAU); c.fill(); });
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(x - r * 0.35, y - r * 0.45, r * 0.25, r * 0.12, -0.5, 0, TAU); c.fill();
}

function plate(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = INK; c.beginPath(); c.arc(x, y, r + Math.max(1.5, r * 0.08), 0, TAU); c.fill();
  c.fillStyle = '#d23a32'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.fillStyle = CREAM; c.beginPath(); c.arc(x, y, r * 0.62, 0, TAU); c.fill();
  c.fillStyle = '#d23a32'; c.beginPath(); c.arc(x, y, r * 0.3, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.ellipse(x - r * 0.35, y - r * 0.45, r * 0.25, r * 0.12, -0.5, 0, TAU); c.fill();
}

/** A tin duck facing right, its body centre at (0, 0), drawn at scale s. */
function duck(c: CanvasRenderingContext2D, s: number, kind: Kind, t: number): void {
  const body = kind === 'brown' ? '#c98b4a' : kind === 'white' || kind === 'tin' ? '#f2efe8' : kind === 'gold' ? '#f7b524' : '#ffe14a';
  const wing = kind === 'brown' ? '#a06a32' : kind === 'white' || kind === 'tin' ? '#d6d0c4' : kind === 'gold' ? '#d98a12' : '#f0b52a';
  c.save(); c.scale(s, s);
  if (kind === 'gold') {
    // the gold duck glows and twinkles, so it stands out of the row
    c.fillStyle = 'rgba(255,214,90,0.35)'; c.beginPath(); c.ellipse(2, -4, 52, 40, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,240,170,0.35)'; c.beginPath(); c.ellipse(2, -4, 38, 28, 0, 0, TAU); c.fill();
    for (let i = 0; i < 3; i++) {
      const a = t * 2.2 + (i * TAU) / 3;
      sparkle(c, 2 + Math.cos(a) * 46, -4 + Math.sin(a) * 34, 7 * (0.6 + 0.4 * Math.sin(t * 9 + i)), '#ffffff');
    }
  }
  c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round';
  c.fillStyle = body;
  c.beginPath(); c.moveTo(-30, -2); c.lineTo(-38, -14); c.lineTo(-22, -8); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(-4, 4, 28, 16, 0, 0, TAU); c.fill(); c.stroke();
  if (kind === 'tin') {
    c.fillStyle = VELVET; c.beginPath(); c.arc(-6, 4, 10, 0, TAU); c.fill();
    c.fillStyle = CREAM; c.beginPath(); c.arc(-6, 4, 6, 0, TAU); c.fill();
    c.fillStyle = VELVET; c.beginPath(); c.arc(-6, 4, 2.5, 0, TAU); c.fill();
  } else { c.fillStyle = wing; c.beginPath(); c.ellipse(-8, 4, 13, 8, -0.2, 0, TAU); c.fill(); c.stroke(); }
  c.fillStyle = body; c.beginPath(); c.arc(18, -16, 13, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = '#ff8a2a'; c.beginPath(); c.moveTo(28, -18); c.lineTo(42, -14); c.lineTo(28, -9); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(21, -19, 2.6, 0, TAU); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(21.8, -19.8, 0.9, 0, TAU); c.fill();
  if (kind === 'gold') {
    // the gold duck's shine
    const k = 0.5 + 0.5 * Math.sin(t * 9);
    c.fillStyle = `rgba(255,255,255,${0.5 + 0.4 * k})`;
    c.beginPath(); c.ellipse(-12, -4, 9, 3, -0.3, 0, TAU); c.fill();
  }
  c.restore();
}

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  if (r <= 0) return;
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}

// the stall's back (sky, clouds, trees), painted once per size; and a warm bulb glow sprite
let backCache: { key: string; canvas: HTMLCanvasElement } | null = null;
function stallBack(w: number, h: number, u: number, dpr: number): HTMLCanvasElement {
  const key = `${w}|${h}|${dpr}`;
  if (backCache?.key === key) return backCache.canvas;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * dpr); cv.height = Math.ceil(h * dpr);
  const c = cv.getContext('2d')!;
  c.scale(dpr, dpr);
  const g = c.createLinearGradient(0, 0, 0, h * 0.6);
  g.addColorStop(0, '#3d79c9'); g.addColorStop(1, '#a8d8f0');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // trees behind the first row
  for (let i = 0; i < 7; i++) {
    const x = w * (0.08 + i * 0.145), y = h * ROWS[0].y - 20 * u, s = (60 + (i % 3) * 14) * u;
    c.fillStyle = '#7a4f28'; c.fillRect(x - 6 * u, y - s * 0.6, 12 * u, s * 0.6);
    c.fillStyle = i % 2 ? '#4f9a46' : '#3f8a3c';
    if (i % 2) { c.beginPath(); c.moveTo(x, y - s * 1.9); c.lineTo(x + s * 0.55, y - s * 0.45); c.lineTo(x - s * 0.55, y - s * 0.45); c.closePath(); c.fill(); }
    else { c.beginPath(); c.arc(x, y - s * 1.05, s * 0.6, 0, TAU); c.fill(); }
  }
  backCache = { key, canvas: cv };
  return cv;
}
const glowCache = new Map<number, HTMLCanvasElement>();
function bulbGlow(px: number): HTMLCanvasElement {
  let cv = glowCache.get(px);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = cv.height = px;
    const c = cv.getContext('2d')!;
    const g = c.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
    g.addColorStop(0, 'rgba(255,227,138,0.75)'); g.addColorStop(1, 'rgba(255,227,138,0)');
    c.fillStyle = g; c.fillRect(0, 0, px, px);
    glowCache.set(px, cv);
  }
  return cv;
}

/** Grass along a row's front edge: a scalloped green strip. */
function grass(c: CanvasRenderingContext2D, y: number, w: number, hh: number, u: number, col: string, dark: string): void {
  c.fillStyle = dark; c.fillRect(-10, y + 6 * u, w + 20, hh);
  c.fillStyle = col; c.fillRect(-10, y + 10 * u, w + 20, hh);
  const r = 22 * u;
  for (let x = -r; x < w + r; x += r * 1.6) { c.beginPath(); c.arc(x, y + 12 * u, r, Math.PI, 0); c.fill(); }
}

export const GALLERY_INTRO = sceneIntro({
  background: '#2a1810',
  dimColor: '20,8,4',
  scene(c, t, w, h, u, kit) {
    c.drawImage(stallBack(w, h, u, kit.dpr), 0, 0, w, h);
    // drifting clouds
    for (let i = 0; i < 4; i++) {
      const x = ((i * 0.29 * w + t * 14 * u * (1 + i % 2)) % (w + 240 * u)) - 120 * u, y = h * (0.17 + (i % 2) * 0.07);
      c.fillStyle = 'rgba(255,255,255,0.92)';
      c.beginPath(); c.ellipse(x, y, 60 * u, 18 * u, 0, 0, TAU); c.fill();
      c.beginPath(); c.arc(x - 18 * u, y - 10 * u, 22 * u, 0, TAU); c.arc(x + 16 * u, y - 14 * u, 26 * u, 0, TAU); c.fill();
    }

    const targets = shotTargets(w, u);
    const hitAt = (row: number, k: number) => { const i = SHOTS.findIndex((s, n) => s.row === row && targets[n] === k); return i < 0 ? Infinity : SHOTS[i].at; };
    const counterY = h * 0.79;
    const S = (w > h ? 1 : 1.05) * u;     // the items' scale

    ROWS.forEach((r, ri) => {
      const ry = h * r.y;
      for (let k = 0; k < itemCount(r, w, u); k++) {
        const kind = r.kinds[k % r.kinds.length];
        const x = itemX(r, k, t, w, u);
        const hit = hitAt(ri, k);
        const e = t - hit;
        // knocked down: the item folds back onto its rail
        const fold = e > 0 ? (kind === 'bull' ? seg(e, 0.35, 0.6) : seg(e, 0.02, 0.25)) : 0;
        if (fold >= 1) continue;
        const spin = kind === 'bull' && e > 0 ? Math.cos(e * 26) : 1;
        c.save();
        c.translate(x, ry);
        c.scale(1, Math.cos(fold * Math.PI / 2));
        const stick = (r.water ? 40 : 70) * S;
        c.fillStyle = '#c98b4a'; c.strokeStyle = INK; c.lineWidth = 2.5 * S;
        c.beginPath(); c.rect(-4 * S, -stick, 8 * S, stick + 30 * S); c.fill(); c.stroke();
        c.translate(0, -stick - 18 * S + Math.sin(t * 6 + k) * (r.water ? 3 * S : 0));
        if (kind === 'bull' || kind === 'plate') {
          c.translate(0, -16 * S);
          c.scale(spin, 1);
          if (kind === 'bull') bullseye(c, 0, 0, 34 * S); else plate(c, 0, 0, 30 * S);
        } else {
          c.scale(r.dir, 1);
          duck(c, 1.15 * S, kind, t);
        }
        c.restore();
      }
      if (ri === 0) grass(c, ry, w, h * 0.2, u, '#6cbf4a', '#4a9a36');
      if (ri === 1) grass(c, ry, w, h * 0.2, u, '#5aae3e', '#3f8a2e');
      if (ri === 2) {
        // the water, two strips of scalloped waves sliding opposite ways
        for (const [dy, col, dir, sp] of [[0, '#3d8fd8', -1, 40], [16, '#5fb4f0', 1, 70]] as const) {
          const y = ry + dy * u, rr = 20 * u, step = rr * 2;
          c.fillStyle = col; c.fillRect(-10, y + 6 * u, w + 20, h);
          const off = ((dir * sp * u * t) % step + step) % step;
          for (let x = -step + off; x < w + step; x += step) { c.beginPath(); c.arc(x, y + 8 * u, rr, Math.PI, 0); c.fill(); }
          c.fillStyle = 'rgba(255,255,255,0.5)';
          for (let x = -step + off; x < w + step; x += step) c.fillRect(x - rr * 0.5, y - 6 * u, rr * 0.6, 3 * u);
        }
      }
    });

    // the counter
    const cg = c.createLinearGradient(0, counterY, 0, h);
    cg.addColorStop(0, '#b0743a'); cg.addColorStop(1, '#6a3c1c');
    c.fillStyle = cg; c.fillRect(-10, counterY, w + 20, h - counterY + 10);
    c.fillStyle = '#5a3418'; c.fillRect(-10, counterY, w + 20, 10 * u);
    c.fillStyle = 'rgba(255,220,160,0.35)'; c.fillRect(-10, counterY + 10 * u, w + 20, 3 * u);
    c.strokeStyle = 'rgba(40,18,4,0.25)'; c.lineWidth = 1.5;
    for (let y = counterY + 24 * u; y < h; y += 14 * u) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 4 * u); c.stroke(); }
    // the six shells on the counter: one leaves with each shot
    for (let i = 0; i < 6; i++) {
      const fired = i >= 3 ? false : t >= SHOTS[i].at;
      const sx = w * 0.06 + i * 22 * u, sy = counterY + 22 * u;
      c.fillStyle = INK; c.beginPath(); c.roundRect(sx - 7 * u, sy - 2 * u, 14 * u, 40 * u, 5 * u); c.fill();
      c.fillStyle = fired ? '#6a5a4a' : '#ffcf3f'; c.beginPath(); c.roundRect(sx - 5 * u, sy, 10 * u, 22 * u, 4 * u); c.fill();
      c.fillStyle = fired ? '#4a3e34' : '#c98a10'; c.fillRect(sx - 5 * u, sy + 22 * u, 10 * u, 14 * u);
      if (!fired) { c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(sx - 3 * u, sy + 3 * u, 2 * u, 15 * u); }
    }

    // the curtains: a straight valance over the top, a drape down each side
    const vh = h * 0.1;
    c.fillStyle = '#7a1418'; c.fillRect(-10, -10, w + 20, vh + 14 * u);
    const fold = 46 * u;
    for (let x = -fold; x < w + fold; x += fold) {
      const g = c.createLinearGradient(x, 0, x + fold, 0);
      g.addColorStop(0, '#8a1a1f'); g.addColorStop(0.5, VELVET); g.addColorStop(1, '#8a1a1f');
      c.fillStyle = g; c.fillRect(x, -10, fold, vh + 10);
      c.beginPath(); c.arc(x + fold / 2, vh, fold / 2, 0, Math.PI); c.fill();
    }
    c.fillStyle = '#ffcf3f'; c.fillRect(-10, vh - 6 * u, w + 20, 4 * u);
    for (const side of [0, 1]) {
      const dw = w * 0.085, x0 = side ? w - dw : 0;
      for (let i = 0; i < 3; i++) {
        const fx = x0 + (i * dw) / 3, fw = dw / 3;
        const g = c.createLinearGradient(fx, 0, fx + fw, 0);
        g.addColorStop(0, '#7a1418'); g.addColorStop(0.5, '#c8323a'); g.addColorStop(1, '#7a1418');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(fx, 0); c.lineTo(fx + fw, 0);
        const sway = Math.sin(t * 1.2 + i + side) * 3 * u;
        c.quadraticCurveTo(fx + fw + sway, counterY * 0.6, fx + fw * (side ? 0.6 : 1.3) + sway, counterY + 8 * u);
        c.lineTo(fx + (side ? -fw * 0.3 : fw * 0.4), counterY + 8 * u);
        c.closePath(); c.fill();
      }
    }
    // chasing bulbs along the valance
    const br = 7 * u, glow = bulbGlow(Math.max(8, Math.round(br * 6 * kit.dpr)));
    for (let i = 0, x = w * 0.06; x < w * 0.95; x += 48 * u, i++) {
      const lit = (i + Math.floor(t * 6)) % 3 !== 0;
      const y = vh + 10 * u;
      if (lit) c.drawImage(glow, x - br * 3, y - br * 3, br * 6, br * 6);
      c.fillStyle = INK; c.beginPath(); c.arc(x, y, br + 1.2, 0, TAU); c.fill();
      c.fillStyle = lit ? '#ffe38a' : '#8a7a5a'; c.beginPath(); c.arc(x, y, br, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(x - br * 0.3, y - br * 0.3, br * 0.35, 0, TAU); c.fill();
    }

    // the crosshair: it glides from target to target, leading each one, and kicks on the shot
    const aimOf = (i: number, tt: number): [number, number] => {
      const s = SHOTS[i], r = ROWS[s.row];
      const kind = r.kinds[targets[i] % r.kinds.length];
      const lift = (r.water ? 40 : 70) * S + 18 * S + (kind === 'bull' || kind === 'plate' ? 16 * S : 0);
      return [itemX(r, targets[i], tt, w, u), h * r.y - lift];
    };
    let ax = w * 0.5, ay = h * 0.45;
    let prev: [number, number] = [w * 0.5 + Math.sin(t * 1.3) * 40 * u, h * 0.42 + Math.cos(t * 1.1) * 20 * u];
    let prevAt = 0.6;
    for (let i = 0; i < SHOTS.length; i++) {
      const s = SHOTS[i];
      if (t < s.at + 0.12) {
        const p = E.inOut(seg(t, prevAt + 0.12, s.at - 0.12));
        const [tx, ty] = aimOf(i, Math.min(t, s.at));
        ax = lerp(prev[0], tx, p); ay = lerp(prev[1], ty, p);
        break;
      }
      prev = aimOf(i, s.at); prevAt = s.at;
      if (i === SHOTS.length - 1) {
        const d = E.inOut(seg(t, s.at + 0.3, s.at + 1.2));
        ax = lerp(prev[0], w * 0.55 + Math.sin(t * 0.9) * 120 * u, d);
        ay = lerp(prev[1], h * 0.45 + Math.sin(t * 1.3) * 40 * u, d);
      }
    }
    const kick = SHOTS.reduce((m, s) => Math.max(m, 1 - Math.min(1, Math.abs(t - s.at - 0.04) / 0.12)), 0);
    if (t > 0.5) {
      const cr = 26 * u * (1 + 0.35 * kick);
      c.lineCap = 'round';
      for (const [col, lw] of [[INK, 8 * u], ['#ec3013', 4.5 * u]] as const) {
        c.strokeStyle = col; c.lineWidth = lw;
        c.beginPath(); c.arc(ax, ay, cr, 0, TAU); c.stroke();
        c.beginPath();
        c.moveTo(ax - cr - 12 * u, ay); c.lineTo(ax - cr * 0.45, ay); c.moveTo(ax + cr * 0.45, ay); c.lineTo(ax + cr + 12 * u, ay);
        c.moveTo(ax, ay - cr - 12 * u); c.lineTo(ax, ay - cr * 0.45); c.moveTo(ax, ay + cr * 0.45); c.lineTo(ax, ay + cr + 12 * u);
        c.stroke();
      }
      c.fillStyle = '#ec3013'; c.beginPath(); c.arc(ax, ay, 2.5 * u, 0, TAU); c.fill();
    }
    // each hit: a white pop, tin sparks, and for the gold duck a shower of gold sparkles
    SHOTS.forEach((s, i) => {
      const e = t - s.at;
      if (e < 0 || e > 0.9) return;
      const [hx, hy] = aimOf(i, s.at);
      const pop = 1 - seg(e, 0, 0.18);
      if (pop > 0) { c.fillStyle = `rgba(255,255,240,${0.85 * pop})`; c.beginPath(); c.arc(hx, hy, 30 * u * (1.6 - pop), 0, TAU); c.fill(); }
      const q = e / 0.9;
      c.strokeStyle = `rgba(255,255,255,${0.7 * (1 - q)})`; c.lineWidth = 3 * u;
      c.beginPath(); c.arc(hx, hy, 30 * u + q * 70 * u, 0, TAU); c.stroke();
      const gold = s.kind === 'gold';
      for (let n = 0; n < (gold ? 16 : 8); n++) {
        const a = (n / (gold ? 16 : 8)) * TAU + i, v = (gold ? 260 : 200) * u * (0.7 + (n % 3) * 0.2);
        const x = hx + Math.cos(a) * v * e, y = hy + Math.sin(a) * v * e + 160 * u * e * e;
        if (gold) sparkle(c, x, y, 11 * u * (1 - q), n % 2 ? '#ffe38a' : '#ffffff');
        else { c.fillStyle = n % 2 ? '#fff3c0' : '#ffcf3f'; c.fillRect(x - 2.5 * u, y - 2.5 * u, 5 * u * (1 - q) + 1, 5 * u * (1 - q) + 1); }
      }
    });
  },
});
