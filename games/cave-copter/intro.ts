// Cave Copter's boot intro (src/core/intro-kit.ts `sceneIntro`): the mine's clay cave in the game's
// pixel look, scrolling past with hanging lanterns. The red helicopter buzzes in, sinks, climbs
// hard over a stalagmite in a trail of exhaust puffs, snaps up a run of gold stars and dips under a
// stalactite as the walls' edge lines turn from clay to the moss zone's green in a flash.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const INK = '#120a06';
const RED = '#ec3013', DARKRED = '#9a1d0b', ICE = '#9fe8ff', GOLD = '#ffd23f';
// the first two zones (cave.ts BIOMES): clay, then moss
const CLAY = { wall: '#3b2618', edge: '#8a5a3a', bg: '#1a110c', back: '#2a1a10' };
const MOSS = { wall: '#23331c', edge: '#6fbf3f', bg: '#0f1a0e', back: '#18261a' };

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const SPEED = 400;                                 // the cave's scroll (design units / s)
const camAt = (t: number) => SPEED * t;
// the helicopter's height (share of the tunnel's half span; + is down) through its flight
const PATH: [number, number][] = [[0, 0.05], [1.0, 0.05], [1.5, 0.28], [2.05, -0.42], [2.4, -0.3], [2.75, -0.08], [3.1, 0.3], [3.6, 0.12], [4.4, -0.08], [5.3, 0.02]];
const STARS = [2.35, 2.6, 2.85];                   // when each star is taken
const SPIKE_UP = 1.95, SPIKE_DOWN = 3.15;          // when the helicopter passes each spike
const ZONE = 3.0;                                  // it crosses into the moss zone

function pathAt(t: number): number {
  let i = 0;
  while (i < PATH.length - 2 && t > PATH[i + 1][0]) i++;
  const [t1, y1] = PATH[i], [t2, y2] = PATH[i + 1];
  const y0 = PATH[Math.max(0, i - 1)][1], y3 = PATH[Math.min(PATH.length - 1, i + 2)][1];
  const s = Math.min(1, Math.max(0, (t - t1) / (t2 - t1)));
  // Catmull-Rom through the keys, so the climb and the dips flow
  return 0.5 * ((2 * y1) + (-y0 + y2) * s + (2 * y0 - 5 * y1 + 4 * y2 - y3) * s * s + (-y0 + 3 * y1 - 3 * y2 + y3) * s * s * s);
}

type Part = [number, number, number, number, string];
const HELI: Part[] = [
  [0, 2, 2, 4, RED], [1, 5, 9, 2, RED], [12, 1, 2, 2, '#333333'], [9, 3, 11, 7, RED], [10, 8, 9, 2, DARKRED],
  [12, 10, 1, 2, '#333333'], [17, 10, 1, 2, '#333333'], [10, 12, 10, 1, '#333333'],
];

/** The game's red helicopter in pixel cells (24 × 14, facing right), `p` px a cell, centred at (0, 0). */
function heli(c: CanvasRenderingContext2D, p: number, blade: number): void {
  const x = -12 * p, y = -7 * p;
  c.fillStyle = INK;
  for (const [i, j, w, h] of HELI) c.fillRect(x + (i - 1) * p, y + (j - 1) * p, (w + 2) * p, (h + 2) * p);
  for (const [i, j, w, h, col] of HELI) { c.fillStyle = col; c.fillRect(x + i * p, y + j * p, w * p, h * p); }
  c.fillStyle = ICE; c.fillRect(x + 15 * p, y + 4 * p, 5 * p, 3 * p); c.fillRect(x + 20 * p, y + 5 * p, p, 3 * p);
  c.fillStyle = '#ffffff'; c.fillRect(x + 17 * p, y + 4 * p, p, p);
  c.fillStyle = GOLD; c.fillRect(x + 10 * p, y + 7 * p, 5 * p, p);
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 9 * p, y + 3 * p, 6 * p, p);
  c.fillStyle = '#cccccc'; c.fillRect(x - p, y + (blade > 0.5 ? 2 : 3) * p, p, (blade > 0.5 ? 3 : 1) * p);
  const bl = Math.max(1, Math.round(20 * blade));
  c.fillStyle = INK; c.fillRect(x + (13 - bl / 2) * p, y - p, (bl + 1) * p, 3 * p);
  c.fillStyle = '#888888'; c.fillRect(x + (13 - bl / 2) * p + p, y, (bl - 1) * p, p);
}

const STAR = ['...k...', '..kyk..', 'kkkyykk', '.kyyyk.', '..kyk..', '.kk.kk.', 'k.....k'];
function star(c: CanvasRenderingContext2D, x: number, y: number, p: number): void {
  STAR.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = ch === 'k' ? '#9f882a' : '#ffcc00';
    c.fillRect(Math.round(x + (i - 3.5) * p), Math.round(y + (j - 3.5) * p), p, p);
  }));
}

const LANTERN = ['..kkk..', '...k...', '.kkkkk.', 'kgyyygk', 'kgywygk', 'kgyyygk', 'kgyyygk', '.kkkkk.', '..kkk..'];

export const COPTER_INTRO = sceneIntro({
  background: '#1a110c',
  dimColor: '12,7,4',
  scene(c, t, w, h, u) {
    const p = Math.max(2, Math.round((w > h ? 5 : 6.5) * u));   // the art's pixel
    const sl = 5 * p;                                // a wall slice
    const cam = camAt(t) * u;
    // the tunnel: ceiling and floor bands, clear of the lockup at the foot
    const mid = (Math.max(60 * u, h * 0.09) + h - 200 * u) / 2;
    const half = Math.min((h - 200 * u - Math.max(60 * u, h * 0.09)) / 2, 330 * u);
    const top0 = mid - half, bot0 = mid + half;
    const amp = Math.min(60 * u, half * 0.14);
    const hx = Math.round(w * (w > h ? 0.3 : 0.32));
    const zoneX = camAt(ZONE) * u + hx;              // world x where the moss zone starts
    const biome = (wx: number) => (wx >= zoneX ? MOSS : CLAY);
    const q = (v: number) => Math.round(v / p) * p;
    const ceil = (wx: number) => q(top0 + amp * (0.6 + 0.5 * Math.sin(wx * 0.004 / u) + 0.3 * Math.sin(wx * 0.011 / u + 1)));
    const floor = (wx: number) => q(bot0 - amp * (0.6 + 0.5 * Math.sin(wx * 0.005 / u + 2) + 0.3 * Math.sin(wx * 0.013 / u + 4)));

    // the cave's back: the zone's dark bed (clay, turning to moss once the helicopter crosses), then
    // far rock spires drifting at half speed
    const here = biome(cam + hx);
    const zb = seg(t, ZONE, ZONE + 0.5);
    c.fillStyle = CLAY.bg; c.fillRect(-20, -20, w + 40, h + 40);
    if (zb > 0) { c.globalAlpha = zb; c.fillStyle = MOSS.bg; c.fillRect(-20, -20, w + 40, h + 40); c.globalAlpha = 1; }
    const far = cam * 0.45, fw = 4 * p;
    for (let i = Math.floor(far / fw) - 1; i < (far + w) / fw + 1; i++) {
      const r = introRng(i * 7 + 3);
      const x = Math.round(i * fw - far);
      const col = (zb > 0.5 ? MOSS : CLAY).back;
      const a = r(), b = r();
      // stepped spires: tall where a slow wave peaks, so they come in clusters
      const k = Math.max(0, Math.sin(i * 0.45) * 0.6 + a * 0.5 - 0.2);
      c.fillStyle = col;
      if (k > 0) c.fillRect(x, top0 - p, fw + 1, q(half * 0.55 * k) + p);
      const k2 = Math.max(0, Math.sin(i * 0.37 + 2) * 0.6 + b * 0.5 - 0.2);
      if (k2 > 0) { const hh = q(half * 0.5 * k2); c.fillRect(x, bot0 - hh, fw + 1, hh + p); }
    }
    // a warm glow round the helicopter's lane
    const glow = c.createRadialGradient(w * 0.5, mid, 10 * u, w * 0.5, mid, Math.max(w, h) * 0.55);
    glow.addColorStop(0, 'rgba(255,150,50,0.18)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = glow; c.fillRect(0, 0, w, h);

    // the walls in slices, each with its ink line and the zone's glowing edge
    for (let i = Math.floor(cam / sl) - 1; i < (cam + w) / sl + 1; i++) {
      const wx = i * sl, x = Math.round(wx - cam), b = biome(wx);
      const ty = ceil(wx), by = floor(wx);
      c.fillStyle = b.wall; c.fillRect(x, -20, sl + 1, ty + 20); c.fillRect(x, by, sl + 1, h - by + 20);
      c.fillStyle = INK; c.fillRect(x, ty - p, sl + 1, p); c.fillRect(x, by, sl + 1, p);
      c.fillStyle = b.edge; c.fillRect(x, ty, sl + 1, p); c.fillRect(x, by - p, sl + 1, p);
      // a darker strata band inside each wall
      c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(x, ty - 6 * p, sl + 1, 3 * p); c.fillRect(x, by + 4 * p, sl + 1, 3 * p);
      // rock grain
      const r = introRng(i * 31 + 7);
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.fillRect(x + Math.round(r() * 3) * p, q(ty - 3 * p - r() * 60 * u), p, p);
      c.fillRect(x + Math.round(r() * 3) * p, q(by + 3 * p + r() * 60 * u), p, p);
    }

    // hanging lanterns on chains every so often
    const lp = Math.max(2, Math.round(3 * u)), every = 560 * u;
    for (let k = Math.floor(cam / every); k < (cam + w) / every + 1; k++) {
      const wx = k * every + 200 * u, x = Math.round(wx - cam), ty = ceil(wx);
      const ly = ty + 26 * u + Math.sin(t * 2 + k) * 3 * u;
      c.fillStyle = INK; c.fillRect(x, ty, lp, ly - ty);
      const lg = c.createRadialGradient(x, ly + 5 * lp, 1, x, ly + 5 * lp, 70 * u);
      lg.addColorStop(0, 'rgba(255,190,80,0.45)'); lg.addColorStop(1, 'rgba(255,150,40,0)');
      c.fillStyle = lg; c.fillRect(x - 70 * u, ly - 65 * u, 140 * u, 140 * u);
      LANTERN.forEach((row, j) => [...row].forEach((ch, i) => {
        if (ch === '.') return;
        c.fillStyle = ch === 'k' ? INK : ch === 'g' ? '#5a5a5a' : ch === 'w' ? '#fff6d0' : '#ffb03a';
        c.fillRect(Math.round(x - 3.5 * lp + i * lp), Math.round(ly + j * lp), lp, lp);
      }));
    }

    // the two spikes the helicopter threads: a stalagmite it climbs over, a stalactite it dips under
    const spike = (when: number, down: boolean, tipK: number) => {
      const wx = camAt(when) * u + hx, x = wx - cam;
      if (x < -200 * u || x > w + 200 * u) return;
      const b = biome(wx);
      const base = down ? ceil(wx) : floor(wx), tip = q(mid + tipK * half);
      const n = Math.max(3, Math.round(Math.abs(base - tip) / p));
      for (let pass = 0; pass < 2; pass++) for (let j = 0; j < n; j++) {
        const hw = Math.max(1, Math.round((n - j) * 0.2));
        const y = down ? base + j * p : base - (j + 1) * p;
        if (pass === 0) { c.fillStyle = INK; c.fillRect(Math.round(x - (hw + 1) * p), y, (hw * 2 + 2) * p, p); continue; }
        c.fillStyle = b.wall; c.fillRect(Math.round(x - hw * p), y, hw * 2 * p, p);
        c.fillStyle = b.edge; c.fillRect(Math.round(x - hw * p), y, p, p); c.fillRect(Math.round(x + (hw - 1) * p), y, p, p);
      }
    };
    spike(SPIKE_UP, false, -0.02);
    spike(SPIKE_DOWN, true, 0.06);

    // the helicopter: flies in from the left, then follows its path with the nose tipping
    const enter = E.out(seg(t, 0.85, 1.4));
    const x0 = lerp(-160 * u, hx, enter);
    const y0 = mid + pathAt(t) * half;
    const slope = (pathAt(t + 0.05) - pathAt(t - 0.05)) * half / (SPEED * u * 0.1);
    const climbing = slope < -0.15;
    // the exhaust puffs: white pixel blocks left behind while climbing
    const pr = introRng(77);
    for (let k = 0; k < 14; k++) {
      const born = 1.5 + k * 0.08 + pr() * 0.04, age = t - born;
      if (age < 0 || age > 0.7) continue;
      if (pathAt(born + 0.05) - pathAt(born - 0.05) > -0.02) continue;
      const bx = lerp(-160 * u, hx, E.out(seg(born, 0.85, 1.4))) - 12 * p - age * SPEED * u;
      const by = mid + pathAt(born) * half + 3 * p + age * 20 * u;
      const s = Math.round((2 + 3 * age) * p * (1 - age));
      c.fillStyle = `rgba(255,255,255,${0.8 * (1 - age / 0.7)})`;
      c.fillRect(Math.round(bx - s / 2), Math.round(by - s / 2), s, s);
    }
    if (t > 0.8) {
      c.save();
      c.translate(Math.round(x0), Math.round(y0 + Math.sin(t * 9) * 1.5 * u));
      c.rotate(Math.max(-0.28, Math.min(0.28, Math.atan(slope) * 0.6)) + (climbing ? 0 : 0.05));
      heli(c, p, 0.2 + Math.abs(Math.sin(t * 40)) * 0.8);
      c.restore();
    }

    // the stars on its line: each pops in a ring of sparkles as it is taken
    for (const s0 of STARS) {
      const wx = camAt(s0) * u + hx + 4 * p, x = wx - cam, y = mid + pathAt(s0) * half;
      if (t < s0) {
        const bob = Math.sin(t * 5 + s0 * 3) * 3 * u;
        star(c, x, y + bob, p);
        continue;
      }
      const a = t - s0;
      if (a > 0.6) continue;
      const k = a / 0.6;
      const r = 16 * u + 60 * u * E.out(k);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + s0;
        c.fillStyle = i % 2 ? '#ffffff' : '#ffcc00';
        const sz = Math.max(1, Math.round(p * (1 - k) * 1.4));
        c.fillRect(Math.round(x + Math.cos(ang) * r - sz / 2), Math.round(y + Math.sin(ang) * r - sz / 2), sz, sz);
      }
      if (a < 0.12) { c.fillStyle = `rgba(255,240,170,${1 - a / 0.12})`; c.fillRect(Math.round(x - 6 * p), Math.round(y - p), 12 * p, 2 * p); c.fillRect(Math.round(x - p), Math.round(y - 6 * p), 2 * p, 12 * p); }
    }

    // crossing into the moss zone: a green flash over the tunnel
    const zf = seg(t, ZONE, ZONE + 0.45);
    if (zf > 0 && zf < 1) {
      c.fillStyle = `rgba(111,191,63,${0.28 * (1 - zf)})`;
      c.fillRect(0, 0, w, h);
    }
    // dust motes in the lantern light
    const dr = introRng(5);
    c.fillStyle = here === MOSS ? 'rgba(180,255,150,0.5)' : 'rgba(255,210,150,0.5)';
    for (let i = 0; i < 26; i++) {
      const x = ((dr() * w * 1.5 - cam * 0.8 * (0.5 + dr())) % w + w) % w, y = top0 + dr() * (bot0 - top0) + Math.sin(t + i) * 8 * u;
      c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(p / 2)), Math.max(1, Math.round(p / 2)));
    }
  },
});
