// Air Hockey's boot intro (src/core/intro-kit.ts `sceneIntro`): the glossy neon table seen from
// above (lying sideways on a wide screen, upright on a phone). The gold puck drifts to the red
// mallet, which winds up and smashes it; the puck banks off the violet rail in a spark, slips past
// the lunging blue mallet into the goal, and the pocket flashes with a burst of sparks and a jolt.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

// the table in its own units (the game's 720 × 1280 field, centred): the player's red end at +y
const HW = 320, HL = 548, CR = 70, GOAL = 120, PUCK = 28, MAL = 46, RAIL = 22;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const STRIKE = 1.55, BANK = 1.85, GOAL_AT = 2.17;
// the puck's path: served toward the red end, struck, banked off the left rail, into the blue goal
const P0 = { x: 0, y: 220 }, PB = { x: -HW + PUCK, y: -180 }, PG = { x: -15, y: -HL - 30 };
const DIR = (() => { const dx = PB.x - P0.x, dy = PB.y - P0.y, l = Math.hypot(dx, dy); return { x: dx / l, y: dy / l }; })();

function puckAt(t: number): { x: number; y: number } {
  if (t < STRIKE) { const p = E.out(seg(t, 0, STRIKE)); return { x: lerp(40, P0.x, p), y: lerp(60, P0.y, p) }; }
  if (t < BANK) { const p = seg(t, STRIKE, BANK); return { x: lerp(P0.x, PB.x, p), y: lerp(P0.y, PB.y, p) }; }
  const p = seg(t, BANK, GOAL_AT);
  return { x: lerp(PB.x, PG.x, p), y: lerp(PB.y, PG.y, p) };
}

function redMallet(t: number): { x: number; y: number } {
  const hit = { x: P0.x - DIR.x * (PUCK + MAL), y: P0.y - DIR.y * (PUCK + MAL) };
  const rest = { x: 70 + Math.sin(t * 2.4) * 10, y: 420 + Math.cos(t * 1.9) * 8 };
  const back = { x: hit.x - DIR.x * 150, y: hit.y - DIR.y * 150 };
  if (t < 1.05) return rest;
  if (t < 1.42) { const p = E.inOut(seg(t, 1.05, 1.42)); return { x: lerp(rest.x, back.x, p), y: lerp(rest.y, back.y, p) }; }
  if (t < STRIKE) { const p = seg(t, 1.42, STRIKE); const q = p * p; return { x: lerp(back.x, hit.x, q), y: lerp(back.y, hit.y, q) }; }
  // the follow-through, then a slow glide home
  const f = E.out(seg(t, STRIKE, STRIKE + 0.18)), r = E.inOut(seg(t, STRIKE + 0.3, STRIKE + 1.3));
  const thru = { x: hit.x + DIR.x * 40, y: hit.y + DIR.y * 40 };
  const x = lerp(lerp(hit.x, thru.x, f), 60, r), y = lerp(lerp(hit.y, thru.y, f), 400, r);
  return { x, y };
}

function blueMallet(t: number): { x: number; y: number } {
  const rest = { x: Math.sin(t * 2.1) * 40, y: -410 };
  const p = E.out(seg(t, 1.9, 2.2));
  const r = E.inOut(seg(t, 2.6, 3.4));
  return { x: lerp(lerp(rest.x, 150, p), 0, r), y: lerp(lerp(rest.y, -470, p), -410, r) };
}

const css = (c: number, a: number) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const RED = 0xff4f5e, BLUE = 0x3ee6ff, GOLD = 0xffd23f, PINK = 0xff4fa3;

// the table painted once per scale
const tables = new Map<string, HTMLCanvasElement>();
function table(s: number): HTMLCanvasElement {
  const key = s.toFixed(3);
  const hit = tables.get(key);
  if (hit) return hit;
  const pad = RAIL + 40;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil((HW + pad) * 2 * s); cv.height = Math.ceil((HL + pad) * 2 * s);
  const c = cv.getContext('2d')!;
  c.scale(s, s);
  c.translate(HW + pad, HL + pad);
  const rr = (x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  // the rail, its sweep and a soft violet halo
  c.save();
  c.shadowColor = 'rgba(139,92,255,0.55)'; c.shadowBlur = 40;
  rr(-HW - RAIL, -HL - RAIL, (HW + RAIL) * 2, (HL + RAIL) * 2, CR + RAIL);
  const rail = c.createLinearGradient(-HW - RAIL, 0, HW + RAIL, 0);
  rail.addColorStop(0, '#3b2a9c'); rail.addColorStop(0.12, '#8a6bff'); rail.addColorStop(0.5, '#2d1f7a');
  rail.addColorStop(0.88, '#8a6bff'); rail.addColorStop(1, '#3b2a9c');
  c.fillStyle = rail; c.fill();
  c.restore();
  rr(-HW - RAIL + 3, -HL - RAIL + 3, (HW + RAIL) * 2 - 6, (HL + RAIL) * 2 - 6, CR + RAIL - 3);
  c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 2; c.stroke();
  // the surface
  c.save();
  rr(-HW, -HL, HW * 2, HL * 2, CR); c.clip();
  const surf = c.createLinearGradient(0, -HL, 0, HL);
  surf.addColorStop(0, '#13205a'); surf.addColorStop(0.5, '#0c1640'); surf.addColorStop(1, '#13205a');
  c.fillStyle = surf; c.fillRect(-HW, -HL, HW * 2, HL * 2);
  for (const [col, y0, y1] of [[BLUE, -HL, -120], [RED, HL, 120]] as const) {
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, css(col, 0.12)); g.addColorStop(1, css(col, 0));
    c.fillStyle = g; c.fillRect(-HW, Math.min(y0, y1), HW * 2, Math.abs(y1 - y0));
  }
  for (let y = -HL + 18, row = 0; y < HL; y += 30, row++) {
    for (let x = -HW + 18 + (row % 2) * 15; x < HW; x += 30) {
      c.fillStyle = 'rgba(0,0,12,0.55)'; c.beginPath(); c.arc(x, y, 2.4, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(170,200,255,0.14)'; c.beginPath(); c.arc(x + 0.6, y + 1, 1.3, 0, Math.PI * 2); c.fill();
    }
  }
  const glow = (col: number, a: number, wd: number, path: () => void, blur = 16) => {
    c.save(); c.shadowColor = css(col, 0.9); c.shadowBlur = blur;
    c.strokeStyle = css(col, a); c.lineWidth = wd; c.beginPath(); path(); c.stroke(); c.restore();
  };
  for (const [gy, col, a0, a1] of [[-HL, BLUE, 0, Math.PI], [HL, RED, Math.PI, Math.PI * 2]] as const) {
    c.fillStyle = css(col, 0.09); c.beginPath(); c.arc(0, gy, 150, a0, a1); c.fill();
    glow(col, 0.75, 5, () => c.arc(0, gy, 150, a0, a1));
  }
  for (const [y, col] of [[-250, BLUE], [250, RED]] as const) {
    glow(col, 0.32, 4, () => { c.moveTo(-HW, y); c.lineTo(HW, y); }, 8);
    for (const x of [-170, 170]) {
      const fy = y + (y < 0 ? -110 : 110);
      glow(col, 0.35, 3, () => c.arc(x, fy, 34, 0, Math.PI * 2), 6);
      c.fillStyle = css(col, 0.5); c.beginPath(); c.arc(x, fy, 6, 0, Math.PI * 2); c.fill();
    }
  }
  glow(PINK, 0.8, 6, () => { c.moveTo(-HW, 0); c.lineTo(HW, 0); });
  c.fillStyle = css(PINK, 0.07); c.beginPath(); c.arc(0, 0, 95, 0, Math.PI * 2); c.fill();
  glow(PINK, 0.8, 5, () => c.arc(0, 0, 95, 0, Math.PI * 2));
  c.fillStyle = css(PINK, 0.95); c.beginPath(); c.arc(0, 0, 10, 0, Math.PI * 2); c.fill();
  const pool = c.createRadialGradient(-110, -300, 20, -110, -300, 560);
  pool.addColorStop(0, 'rgba(255,255,255,0.08)'); pool.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = pool; c.fillRect(-HW, -HL, HW * 2, HL * 2);
  rr(-HW, -HL, HW * 2, HL * 2, CR);
  c.strokeStyle = 'rgba(0,0,10,0.55)'; c.lineWidth = 18; c.stroke();
  c.restore();
  // the goal pockets cut through the rail, glowing in the defender's colour
  for (const [y0, col, dir] of [[-HL, BLUE, -1], [HL, RED, 1]] as const) {
    c.fillStyle = '#02030a'; c.fillRect(-GOAL, dir < 0 ? y0 - RAIL - 2 : y0, GOAL * 2, RAIL + 2);
    const g = c.createLinearGradient(0, y0, 0, y0 + dir * RAIL);
    g.addColorStop(0, css(col, 0.6)); g.addColorStop(1, css(col, 0));
    c.fillStyle = g; c.fillRect(-GOAL, Math.min(y0, y0 + dir * RAIL), GOAL * 2, RAIL);
    glow(col, 0.95, 4, () => { c.moveTo(-GOAL, y0); c.lineTo(GOAL, y0); }, 22);
    for (const x of [-GOAL, GOAL]) {
      c.fillStyle = '#e8ecff'; c.beginPath(); c.arc(x, y0, 9, 0, Math.PI * 2); c.fill();
    }
  }
  tables.set(key, cv);
  return cv;
}

function mallet(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: number, light: number): void {
  const lift = (k: number) => {
    const ch = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
    return (ch((col >> 16) & 255) << 16) | (ch((col >> 8) & 255) << 8) | ch(col & 255);
  };
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(x + r * 0.1, y + r * 0.18, r, 0, Math.PI * 2); c.fill();
  const halo = c.createRadialGradient(x, y, r * 0.6, x, y, r * 1.9);
  halo.addColorStop(0, css(col, 0.35 + light * 0.4)); halo.addColorStop(1, css(col, 0));
  c.fillStyle = halo; c.beginPath(); c.arc(x, y, r * 1.9, 0, Math.PI * 2); c.fill();
  const base = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.08, x, y, r);
  base.addColorStop(0, css(lift(0.45), 1)); base.addColorStop(0.55, css(col, 1)); base.addColorStop(1, css(lift(-0.45), 1));
  c.fillStyle = base; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = r * 0.06; c.beginPath(); c.arc(x, y, r * 0.7, 0, Math.PI * 2); c.stroke();
  const knob = c.createRadialGradient(x - r * 0.13, y - r * 0.17, r * 0.04, x, y, r * 0.46);
  knob.addColorStop(0, css(lift(0.6), 1)); knob.addColorStop(0.6, css(lift(0.05), 1)); knob.addColorStop(1, css(lift(-0.4), 1));
  c.fillStyle = knob; c.beginPath(); c.arc(x, y, r * 0.46, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = r * 0.06;
  c.beginPath(); c.arc(x, y, r * 0.9, Math.PI * 1.05, Math.PI * 1.6); c.stroke();
}

function puck(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const halo = c.createRadialGradient(x, y, r * 0.5, x, y, r * 2.2);
  halo.addColorStop(0, css(GOLD, 0.45)); halo.addColorStop(1, css(GOLD, 0));
  c.fillStyle = halo; c.beginPath(); c.arc(x, y, r * 2.2, 0, Math.PI * 2); c.fill();
  const b = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  b.addColorStop(0, '#4a4f6a'); b.addColorStop(0.6, '#1d1f2c'); b.addColorStop(1, '#0c0c14');
  c.fillStyle = b; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = css(GOLD, 1); c.lineWidth = r * 0.18; c.beginPath(); c.arc(x, y, r * 0.86, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = css(GOLD, 0.45); c.lineWidth = r * 0.07; c.beginPath(); c.arc(x, y, r * 0.55, 0, Math.PI * 2); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.arc(x - r * 0.32, y - r * 0.38, r * 0.22, 0, Math.PI * 2); c.fill();
}

/** A burst of sparks at (x, y) that started `s` seconds ago, flying out in a half circle toward `dir`. */
function sparks(c: CanvasRenderingContext2D, x: number, y: number, s: number, seed: number, n: number, dir: number, spread: number, cols: string[]): void {
  if (s < 0 || s > 0.9) return;
  const r = introRng(seed);
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = dir + (r() - 0.5) * spread, v = 260 + r() * 520, life = 0.4 + r() * 0.5;
    if (s > life) continue;
    const k = s / life, d = v * s * (1 - 0.5 * k);
    c.strokeStyle = cols[i % cols.length];
    c.globalAlpha = 1 - k;
    c.lineWidth = 7 * (1 - k) + 2;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    c.lineTo(x + Math.cos(a) * (d + 30 + v * 0.04), y + Math.sin(a) * (d + 30 + v * 0.04));
    c.stroke();
  }
  c.globalAlpha = 1;
}

export const AIR_HOCKEY_INTRO = sceneIntro({
  background: '#070b1e',
  dimColor: '4,6,20',
  scene(c, t, w, h, u, kit) {
    // the arena: night blue with a violet halo and faint floor rings
    const bg = c.createRadialGradient(w / 2, h * 0.45, 40 * u, w / 2, h * 0.45, Math.max(w, h) * 0.75);
    bg.addColorStop(0, '#1a1650'); bg.addColorStop(0.5, '#0b1132'); bg.addColorStop(1, '#070b1e');
    c.fillStyle = bg; c.fillRect(-20, -20, w + 40, h + 40);
    const land = w > h;
    const foot = (land ? 140 : 170) * u;
    // the table fills what is left above the lockup
    const s = land
      ? Math.min((w * 0.84) / ((HL + RAIL) * 2), ((h - foot) * 0.92) / ((HW + RAIL) * 2))
      : Math.min((w * 0.86) / ((HW + RAIL) * 2), ((h - foot - 60 * u) * 0.9) / ((HL + RAIL) * 2));
    const cx = w / 2, cy = land ? (h - foot) / 2 + 14 * u : (h - foot) / 2 + 20 * u;
    // the jolt of the goal
    const jolt = 1 - seg(t, GOAL_AT, GOAL_AT + 0.4);
    const jx = jolt > 0 && jolt < 1 ? Math.sin(t * 95) * 9 * u * jolt : 0;
    const jy = jolt > 0 && jolt < 1 ? Math.cos(t * 80) * 6 * u * jolt : 0;
    c.save();
    c.translate(cx + jx, cy + jy);
    if (land) c.rotate(Math.PI / 2);
    c.scale(s, s);
    const k = s * kit.dpr, tb = table(k);
    c.drawImage(tb, -tb.width / k / 2, -tb.height / k / 2, tb.width / k, tb.height / k);
    // the lacquer's slow sheen sliding along the table
    const sx = lerp(-HL * 1.6, HL * 1.6, (t * 0.22) % 1);
    c.save();
    c.beginPath(); c.roundRect(-HW, -HL, HW * 2, HL * 2, CR); c.clip();
    const sheen = c.createLinearGradient(-HW, sx - 160, HW, sx + 160);
    sheen.addColorStop(0, 'rgba(255,255,255,0)'); sheen.addColorStop(0.5, 'rgba(190,210,255,0.07)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sheen; c.fillRect(-HW, -HL, HW * 2, HL * 2);
    c.restore();

    // the blue goal's flash after the score
    const gf = seg(t, GOAL_AT, GOAL_AT + 1.1);
    if (gf > 0) {
      c.save();
      c.beginPath(); c.roundRect(-HW - RAIL, -HL - RAIL, (HW + RAIL) * 2, (HL + RAIL) * 2, CR + RAIL); c.clip();
      const a = (1 - gf) * 0.9;
      const g = c.createRadialGradient(0, -HL, 10, 0, -HL, 420);
      g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.25, css(RED, a * 0.8)); g.addColorStop(1, css(RED, 0));
      c.fillStyle = g; c.fillRect(-HW - 40, -HL - 60, HW * 2 + 80, 480);
      for (let k = 0; k < 2; k++) {
        const q = seg(t, GOAL_AT + k * 0.15, GOAL_AT + 0.7 + k * 0.15);
        if (q <= 0 || q >= 1) continue;
        c.strokeStyle = css(k ? GOLD : RED, 1 - q); c.lineWidth = 10 * (1 - q) + 2;
        c.beginPath(); c.arc(0, -HL, 60 + 360 * E.out(q), 0, Math.PI); c.stroke();
      }
      c.restore();
    }
    // the puck's trail and the puck
    if (t < GOAL_AT) {
      if (t > STRIKE) {
        for (let k = 8; k >= 1; k--) {
          const q = puckAt(Math.max(STRIKE, t - k * 0.022));
          c.fillStyle = css(GOLD, 0.28 * (1 - k / 9));
          c.beginPath(); c.arc(q.x, q.y, PUCK * (1 - k * 0.06), 0, Math.PI * 2); c.fill();
        }
      }
      const p = puckAt(t);
      puck(c, p.x, p.y, PUCK);
    }
    // a fresh puck slides out to the centre spot after the goal
    const serve = seg(t, 3.0, 3.8);
    if (serve > 0) {
      const q = E.out(serve);
      puck(c, lerp(-HW * 0.2, 0, q), lerp(-120, 0, q), PUCK);
    }
    // the mallets
    const b = blueMallet(t);
    mallet(c, b.x, b.y, MAL, BLUE, 0);
    const m = redMallet(t);
    const charge = seg(t, 1.05, STRIKE) * (t < STRIKE + 0.2 ? 1 : 0);
    mallet(c, m.x, m.y, MAL, RED, charge);
    // the smash, the bank and the goal: sparks and white pops
    const pop = (x: number, y: number, at: number, rad: number) => {
      const q = seg(t, at, at + 0.22);
      if (q <= 0 || q >= 1) return;
      c.fillStyle = `rgba(255,250,220,${0.9 * (1 - q)})`;
      c.beginPath(); c.arc(x, y, rad * (0.5 + q), 0, Math.PI * 2); c.fill();
    };
    const hitX = P0.x - DIR.x * PUCK, hitY = P0.y - DIR.y * PUCK;
    pop(hitX, hitY, STRIKE, 70);
    sparks(c, hitX, hitY, t - STRIKE, 3, 14, Math.atan2(-DIR.y, -DIR.x) + Math.PI, 2.2, ['#fff6c8', '#ffd23f', '#ff4f5e']);
    pop(-HW, PB.y, BANK, 55);
    sparks(c, -HW, PB.y, t - BANK, 9, 12, 0, 2.4, ['#fff6c8', '#c9b6ff', '#8b5cff']);
    sparks(c, 0, -HL, t - GOAL_AT, 21, 30, Math.PI / 2, 2.8, ['#ffffff', '#ffd23f', '#ff4f5e', '#ff4fa3']);
    c.restore();
  },
});
