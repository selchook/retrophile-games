// Rope Swing's boot intro (src/core/intro-kit.ts `sceneIntro`): the game's course side-on, a stone
// ceiling over grassy ledges and a dark pit, hills drifting behind. The hero runs to the edge,
// fires the rope up at the ceiling (a puff where the hook bites), swings over the pit snapping up
// three coins along the arc, lets go, flies and lands on the next ledge in a puff of dust.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const INK = '#2a1a0c';
const RUN = 430;                       // run speed (units/s)
const FIRE = 1.42, BITE = 1.56, REL = 2.42;
const ANG = (52 * Math.PI) / 180;      // the rope's firing angle, as in the game
const HAND = 64;                       // the hand above the feet
const G = 1900;
const HOP = 30;                        // the hop off the edge as the rope flies

interface Course { taken?: number[]; gap: number; fireX: number; px: number; py: number; L: number; th0: number; th1: number; qx: number; qy: number; vx: number; vy: number; land: number; landX: number; pit0: number; pit1: number }
const courses = new Map<number, Course>();
/** The scripted run for a cave `gap` units high: where the hook bites, the swing, the flight and the landing. */
function course(gap: number): Course {
  const hit = courses.get(gap);
  if (hit) return hit;
  const fireX = RUN * FIRE;
  // the rope bites as the hero tops the little hop off the edge
  const hx = RUN * BITE + 8, hy = -HAND - HOP;
  const L = (gap + hy) / Math.sin(ANG);
  const px = hx + Math.cos(ANG) * L, py = -gap;
  const th0 = Math.atan2(hx - px, hy - py), th1 = (42 * Math.PI) / 180;
  const qx = px + Math.sin(th1) * L, qy = py + Math.cos(th1) * L;
  const sp = 680, vx = Math.cos(th1) * sp, vy = -Math.sin(th1) * sp;
  // the feet touch the ledge (y 0) when qy + HAND + vy·s + G·s²/2 = 0
  const c0 = qy + HAND, s = (-vy + Math.sqrt(vy * vy - 2 * G * c0)) / G;
  const landX = qx + vx * s;
  const out: Course = { gap, fireX, px, py, L, th0, th1, qx, qy, vx, vy, land: REL + s, landX, pit0: fireX + 40, pit1: landX - 150 };
  courses.set(gap, out);
  return out;
}
const swingP = (p: number) => (1 - Math.cos(Math.PI * p * 0.85)) / (1 - Math.cos(Math.PI * 0.85));

/** Where the hero's hand is at `t` (world units), the rope's pivot when it is hooked, and the pose. */
function hero(t: number, k: Course): { x: number; y: number; pose: 'run' | 'hang' | 'fly' | 'land'; th: number } {
  if (t < BITE) return { x: RUN * t + 8, y: -HAND - HOP * Math.sin(seg(t, FIRE, BITE) * Math.PI * 0.5), pose: t > FIRE ? 'fly' : 'run', th: 0 };
  if (t < REL) {
    const p = seg(t, BITE, REL);
    // the first moment blends from the hop into the arc
    const th = lerp(k.th0, k.th1, swingP(p));
    const L = k.L - 18 * Math.sin(p * Math.PI);
    return { x: k.px + Math.sin(th) * L, y: k.py + Math.cos(th) * L, pose: 'hang', th };
  }
  if (t < k.land) { const s = t - REL; return { x: k.qx + k.vx * s, y: k.qy + k.vy * s + (G * s * s) / 2, pose: 'fly', th: 0 }; }
  return { x: k.landX + RUN * (t - k.land), y: -HAND, pose: t < k.land + 0.18 ? 'land' : 'run', th: 0 };
}

/** The hero: a little explorer drawn in the Kenney vector style, hand at (0, 0), feet `HAND` below. */
function drawHero(c: CanvasRenderingContext2D, pose: string, t: number, s: number): void {
  c.lineJoin = 'round'; c.lineCap = 'round';
  const out = 3 * s;
  const limb = (x0: number, y0: number, x1: number, y1: number, col: string, wdt: number) => {
    c.strokeStyle = INK; c.lineWidth = wdt + out * 1.4; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    c.strokeStyle = col; c.lineWidth = wdt; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  };
  const skin = '#f5c9a0', shirt = '#e8f1f6', pants = '#6a7fa0', boots = '#6a3c1c';
  const run = Math.sin(t * 18);
  // the body hangs from the hand when on the rope, stands over the feet otherwise
  const hang = pose === 'hang';
  const hipY = hang ? 34 * s : 30 * s, shY = hang ? 12 * s : 6 * s;
  // legs
  if (pose === 'run') {
    limb(-2 * s, hipY, -2 * s + run * 12 * s, HAND * s - 2 * s, pants, 9 * s);
    limb(4 * s, hipY, 4 * s - run * 12 * s, HAND * s - 2 * s, pants, 9 * s);
  } else if (pose === 'land') {
    limb(-4 * s, hipY + 4 * s, -10 * s, HAND * s - 2 * s, pants, 9 * s);
    limb(5 * s, hipY + 4 * s, 12 * s, HAND * s - 2 * s, pants, 9 * s);
  } else {
    // tucked: knees up
    limb(-2 * s, hipY, 10 * s, hipY + 8 * s, pants, 9 * s); limb(10 * s, hipY + 8 * s, 4 * s, hipY + 18 * s, pants, 9 * s);
    limb(4 * s, hipY, 16 * s, hipY + 4 * s, pants, 9 * s); limb(16 * s, hipY + 4 * s, 12 * s, hipY + 15 * s, pants, 9 * s);
  }
  // torso
  c.fillStyle = INK; c.beginPath(); c.roundRect(-10 * s - out, shY - out, 20 * s + out * 2, hipY - shY + 6 * s + out * 2, 7 * s); c.fill();
  c.fillStyle = shirt; c.beginPath(); c.roundRect(-10 * s, shY, 20 * s, hipY - shY + 6 * s, 6 * s); c.fill();
  c.fillStyle = '#c8925a'; c.fillRect(-10 * s, hipY - 1 * s, 20 * s, 4 * s);
  // arms: one up to the rope (or out in flight), one swinging
  if (hang) { limb(4 * s, shY + 3 * s, 0, 0, skin, 7 * s); limb(-4 * s, shY + 3 * s, -2 * s, 4 * s, skin, 7 * s); }
  else if (pose === 'fly') { limb(4 * s, shY + 3 * s, 18 * s, shY - 10 * s, skin, 7 * s); limb(-4 * s, shY + 3 * s, -16 * s, shY - 8 * s, skin, 7 * s); }
  else { limb(4 * s, shY + 3 * s, 4 * s - run * 10 * s, shY + 18 * s, skin, 7 * s); limb(-4 * s, shY + 3 * s, -4 * s + run * 10 * s, shY + 18 * s, skin, 7 * s); }
  // head with hair and a grin
  const hx = 2 * s, hy = shY - 14 * s;
  c.fillStyle = INK; c.beginPath(); c.arc(hx, hy, 15 * s + out, 0, Math.PI * 2); c.fill();
  c.fillStyle = skin; c.beginPath(); c.arc(hx, hy, 15 * s, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#4a2a14';
  c.beginPath(); c.arc(hx, hy - 3 * s, 15.5 * s, Math.PI * 1.02, Math.PI * 2.02); c.lineTo(hx + 14 * s, hy - 2 * s); c.lineTo(hx - 15 * s, hy + 2 * s); c.closePath(); c.fill();
  c.fillStyle = INK; c.beginPath(); c.arc(hx + 8 * s, hy + 1 * s, 2.2 * s, 0, Math.PI * 2); c.fill();
  c.strokeStyle = INK; c.lineWidth = 2 * s; c.beginPath(); c.arc(hx + 7 * s, hy + 6 * s, 4 * s, 0.1 * Math.PI, 0.8 * Math.PI); c.stroke();
  // boots
  if (pose === 'run') {
    c.fillStyle = boots;
    c.beginPath(); c.roundRect(-2 * s + run * 12 * s - 5 * s, HAND * s - 6 * s, 12 * s, 7 * s, 3 * s); c.fill();
    c.beginPath(); c.roundRect(4 * s - run * 12 * s - 5 * s, HAND * s - 6 * s, 12 * s, 7 * s, 3 * s); c.fill();
  }
}

function coin(c: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number): void {
  const k = Math.abs(Math.cos(spin)) * 0.75 + 0.25;
  c.fillStyle = '#caa000'; c.beginPath(); c.ellipse(x, y, r * k, r, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffcc00'; c.beginPath(); c.ellipse(x, y, r * 0.86 * k, r * 0.86, 0, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, r * 0.12); c.strokeStyle = '#e4b701'; c.beginPath(); c.ellipse(x, y, r * 0.58 * k, r * 0.58, 0, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#fee481'; c.beginPath(); c.ellipse(x - r * 0.3 * k, y - r * 0.32, r * 0.22 * k, r * 0.12, -0.6, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, r * 0.1); c.strokeStyle = INK; c.beginPath(); c.ellipse(x, y, r * k, r, 0, 0, Math.PI * 2); c.stroke();
}

function puff(c: CanvasRenderingContext2D, x: number, y: number, s: number, u: number, seed: number, col = '255,255,255'): void {
  if (s < 0 || s > 0.5) return;
  const r = introRng(seed);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + r() * Math.PI, v = (50 + r() * 90) * u;
    c.fillStyle = `rgba(${col},${0.85 * (1 - s / 0.5)})`;
    c.beginPath(); c.arc(x + Math.cos(a) * v * s, y + Math.sin(a) * v * s * 0.6, (7 + r() * 7) * u * (0.6 + s), 0, Math.PI * 2); c.fill();
  }
}

export const ROPE_SWING_INTRO = sceneIntro({
  background: '#1d2a12',
  dimColor: '12,18,10',
  scene(c, t, w, h, u) {
    const portrait = h > w;
    const groundY = h * (portrait ? 0.64 : 0.72);
    const k = course(portrait ? 560 : 440);
    const me = hero(t, k);
    // the camera keeps the hero a third of the way in, as in the game
    const heroSX = w * (portrait ? 0.28 : 0.33);
    const cam = me.x - heroSX / u;
    const X = (wx: number) => (wx - cam) * u, Y = (wy: number) => groundY + wy * u;

    // sky, far hills (slow), near meadow with round trees (faster)
    const sky = c.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#b9e9f0'); sky.addColorStop(1, '#e4f8fa');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    const layer = (par: number, base: number, amp: number, col: string, seed: number, trees: boolean) => {
      const r = introRng(seed);
      const span = 2600;
      const off = ((cam * par) % span + span) % span;
      c.fillStyle = col;
      c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w + 40 * u; x += 40 * u) {
        const wx = x / u + off;
        c.lineTo(x, Y(base) - (Math.sin(wx / 210) * 0.6 + Math.sin(wx / 97 + 1) * 0.4) * amp * u);
      }
      c.lineTo(w, h); c.closePath(); c.fill();
      if (!trees) return;
      for (let i = 0; i < 14; i++) {
        const wx = r() * span, ht = (40 + r() * 40) * u;
        const x = ((wx - off) % span + span) % span * u - 60 * u;
        if (x < -60 * u || x > w + 60 * u) continue;
        const y = Y(base) + 6 * u;
        c.fillRect(x - 4 * u, y - ht, 8 * u, ht);
        c.beginPath(); c.ellipse(x, y - ht, 34 * u, 12 * u, 0, 0, Math.PI * 2); c.fill();
      }
    };
    layer(0.15, -260, 70, '#cdebee', 3, false);
    layer(0.3, -150, 30, '#a9d8a0', 5, true);
    layer(0.5, -60, 18, '#86c64a', 7, true);

    // the ceiling: pale stone blocks down to the cave's roof, with a lighter lip and a few spikes
    const roof = Y(-k.gap);
    c.fillStyle = '#acc0c1'; c.fillRect(0, 0, w, roof);
    const bs = 42 * u;
    c.strokeStyle = '#869595'; c.lineWidth = 2 * u;
    const off = ((cam * u) % (bs * 2) + bs * 2) % (bs * 2);
    for (let row = 0, y = roof - bs; y > -bs; row++, y -= bs) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
      for (let x = -off + (row % 2) * bs; x < w + bs; x += bs * 2) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + bs); c.stroke(); }
    }
    c.fillStyle = '#cbd9da'; c.fillRect(0, roof - 8 * u, w, 4 * u);
    c.fillStyle = '#6e7d7d'; c.fillRect(0, roof - 2 * u, w, 4 * u);
    for (const sx of [k.fireX - 420, k.landX + 520, k.landX + 1100]) {
      const x0 = X(sx);
      if (x0 < -100 * u || x0 > w + 100 * u) continue;
      c.fillStyle = '#d0d8dc'; c.strokeStyle = '#6e7d7d'; c.lineWidth = 2 * u;
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x0 + i * 28 * u, roof); c.lineTo(x0 + (i * 28 + 14) * u, roof + 30 * u); c.lineTo(x0 + (i + 1) * 28 * u, roof); c.closePath(); c.fill(); c.stroke(); }
    }

    // the ledges and the pit
    const ledge = (x0: number, x1: number) => {
      const a = X(x0), b = X(x1);
      if (b < 0 || a > w) return;
      c.fillStyle = '#d58a4a'; c.fillRect(a, Y(0), b - a, h - Y(0));
      c.strokeStyle = '#b06a32'; c.lineWidth = 3 * u;
      for (let y = Y(0) + 40 * u; y < h; y += 34 * u) {
        c.beginPath();
        for (let x = a; x <= b; x += 16 * u) c.lineTo(x, y + ((Math.round((x - a) / (16 * u)) % 2) ? 6 * u : -6 * u));
        c.stroke();
      }
      c.fillStyle = '#80be1f'; c.fillRect(a, Y(0) - 4 * u, b - a, 18 * u);
      c.fillStyle = '#b3e04a'; c.fillRect(a, Y(0) - 4 * u, b - a, 4 * u);
      c.fillStyle = '#4e7a14'; c.fillRect(a, Y(0) + 12 * u, b - a, 4 * u);
    };
    const pitG = c.createLinearGradient(0, Y(0), 0, h);
    pitG.addColorStop(0, '#3d5a1a'); pitG.addColorStop(1, '#0b1206');
    c.fillStyle = pitG; c.fillRect(X(k.pit0), Y(0), X(k.pit1) - X(k.pit0), h - Y(0));
    ledge(-2000, k.pit0);
    ledge(k.pit1, k.pit1 + 6000);

    // coins: three on the swing's arc, three along the far ledge; each pops when the hero takes it
    const arcCoins = [-0.16, 0.16, 0.5].map((th) => ({ x: k.px + Math.sin(th) * (k.L + 44), y: k.py + Math.cos(th) * (k.L + 44), th }));
    const groundCoins = [180, 280, 380].map((dx) => ({ x: k.landX + dx, y: -HAND - 4 }));
    // the first moment the hero's body comes within reach of each coin (worked out once)
    k.taken ??= [...arcCoins, ...groundCoins].map((cn) => {
      for (let s = 0.8; s <= 5.3; s += 0.02) { const m = hero(s, k); if (Math.hypot(m.x - cn.x, m.y + 40 - cn.y) < 54) return s; }
      return 99;
    });
    for (const [i, cn] of [...arcCoins, ...groundCoins].entries()) {
      const got = k.taken[i];
      const x = X(cn.x), y = Y(cn.y) + Math.sin(t * 3 + cn.x) * 4 * u;
      if (t < got) { coin(c, x, y, 18 * u, t * 4 + cn.x); continue; }
      const s = t - got;
      if (s > 0.5) continue;
      c.globalAlpha = 1 - s / 0.5;
      coin(c, x, y - 70 * u * E.out(s / 0.5), 18 * u * (1 + s), t * 14);
      c.globalAlpha = 1;
      c.fillStyle = '#fff6b0';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2, d = 50 * u * E.out(s / 0.5), sz = 6 * u * (1 - s / 0.5);
        const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
        c.beginPath(); c.moveTo(px, py - sz); c.lineTo(px + sz * 0.4, py); c.lineTo(px, py + sz); c.lineTo(px - sz * 0.4, py); c.closePath(); c.fill();
      }
    }

    // the rope: it shoots out at 52°, bites the ceiling, carries the hero, then snaps back on release
    const hx = X(me.x), hy = Y(me.y);
    const hookX = X(k.px), hookY = Y(k.py);
    if (t >= FIRE && t < REL + 0.12) {
      let ex = hookX, ey = hookY;
      if (t < BITE) { const p = E.out(seg(t, FIRE, BITE)); ex = lerp(hx, hookX, p); ey = lerp(hy, hookY, p); }
      let sx = hx, sy = hy;
      if (t >= REL) { const p = seg(t, REL, REL + 0.12); sx = lerp(hx, hookX, p); sy = lerp(hy, hookY, p); }
      c.lineCap = 'round';
      c.strokeStyle = '#4a2c12'; c.lineWidth = 6 * u; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
      c.strokeStyle = '#c8925a'; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke();
      if (t >= BITE) {
        c.fillStyle = '#9aa3ad'; c.beginPath(); c.arc(hookX, hookY + 3 * u, 8 * u, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#4a4f56'; c.beginPath(); c.arc(hookX, hookY + 3 * u, 3.5 * u, 0, Math.PI * 2); c.fill();
      }
    }
    puff(c, hookX, hookY + 4 * u, t - BITE, u, 3, '230,236,238');

    // the hero, leaning along the rope while swinging
    c.save();
    c.translate(hx, hy);
    if (me.pose === 'hang') c.rotate(-me.th * 0.9);
    if (me.pose === 'land') { const p = seg(t, k.land, k.land + 0.18); c.translate(0, HAND * u); c.scale(1 + 0.12 * Math.sin(p * Math.PI), 1 - 0.12 * Math.sin(p * Math.PI)); c.translate(0, -HAND * u); }
    if (me.pose === 'fly') c.rotate(0.15 * Math.sin(seg(t, REL, k.land) * Math.PI));
    drawHero(c, me.pose, t, (HAND / 50) * u);
    c.restore();
    // dust: the landing puff and little kicks while running
    puff(c, X(k.landX), Y(0), t - k.land, u, 9, '214,170,120');
    if (me.pose === 'run') {
      const step = (t * 18 / Math.PI) % 2;
      if (step < 0.4) { c.fillStyle = 'rgba(214,170,120,0.6)'; c.beginPath(); c.arc(hx - 18 * u - step * 30 * u, Y(0) - 4 * u, (6 - step * 8) * u + 1, 0, Math.PI * 2); c.fill(); }
    }
  },
});
