// Zombie Survivor's boot intro (src/core/intro-kit.ts `sceneIntro`): the arena at night in the
// game's chunky pixel look, under a green moon, rocks and bushes in the grass. Cute cartoon zombies
// waddle in from the edges, arms out; the survivor in the middle turns and pops each one with a
// glowing pellet, and each vanishes in a puff of green smoke and stars (nobody is hurt). With the
// wave cleared, a gold ring of light bursts round the survivor; more waddlers creep in behind.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const INK = '#0b0d10';

/** Paints a pixel sprite from rows of keys; `flip` mirrors it. One cell per canvas pixel. */
function sprite(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, pal: Record<string, string>, flip = false, outline = true): void {
  const w = Math.max(...rows.map((r) => r.length));
  const at = (i: number) => (flip ? w - 1 - i : i);
  if (outline) {
    c.fillStyle = INK;
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) c.fillRect(x + at(i) - 1, y + j - 1, 3, 3); }));
  }
  rows.forEach((r, j) => [...r].forEach((ch, i) => { const col = pal[ch]; if (col) { c.fillStyle = col; c.fillRect(x + at(i), y + j, 1, 1); } }));
}

// a cute waddler: big eyes, a little "o" mouth, arms out in its orange shirt
const ZOMBIE = [
  '...gggg...',
  '..gggggg..',
  '.gggggggg.',
  '.gwwggwwg.',
  '.gwkggwkg.',
  '.gggggggg.',
  '.ccggddgg.',
  '..gggggg..',
  'gg.oooo.gg',
  '.goooooog.',
  '..oooooo..',
];
const LEGS = [['..bb..bb..', '..bb..bb..'], ['..bb...bb.', '.bb...bb..']];
const ZPAL: Record<string, string> = { g: '#8fc456', d: '#3f6a24', w: '#ffffff', k: INK, o: '#e8843c', b: '#5a6a9a', c: '#ff9fb0' };
// the survivor: brown hair, blue jacket, a toy-bright blaster in the right hand
const HERO = [
  '..hhhhh....',
  '.hhhhhhh...',
  '.hsssssh...',
  '.sksssks...',
  '.sssssss...',
  '..sssss....',
  '.bbbbbbb...',
  'sbbbbbbbsGG',
  'sbbbbbbbsGy',
  '..ppppp....',
  '..pp.pp....',
  '..kk.kk....',
];
const HPAL: Record<string, string> = { h: '#5a3418', s: '#f2c49a', k: INK, b: '#3b6fd8', p: '#2e3a52', G: '#4a4f56', y: '#ffd23f' };

// the wave: [start dx, dy from the survivor (cells, landscape), when it is popped]
const WAVE: Array<[number, number, number]> = [[-150, 14, 1.55], [150, -22, 1.95], [104, -96, 2.35], [-112, 86, 2.75], [150, 70, 4.1], [-150, -60, 4.75], [20, 100, 99], [-60, -100, 99]];
const ENTER = [0, 0, 0, 0, 2.6, 2.9, 3.3, 3.6];
const SPEED = 14, FLIGHT = 0.16, CLEAR = 2.98;

let groundCv: HTMLCanvasElement | null = null;
let groundKey = '';
/** The night arena (low-res): moonlit grass with tile seams, dirt patches, rocks and bushes, a pixel moon. */
function ground(LW: number, LH: number): HTMLCanvasElement {
  const key = `${LW}x${LH}`;
  if (groundCv && groundKey === key) return groundCv;
  groundKey = key;
  groundCv = document.createElement('canvas');
  groundCv.width = LW; groundCv.height = LH;
  const c = groundCv.getContext('2d')!;
  c.fillStyle = '#1e4524'; c.fillRect(0, 0, LW, LH);
  const r = introRng(19);
  c.fillStyle = '#23502a';
  for (let y = 0; y < LH; y += 10) for (let x = (y / 10) % 2 ? 5 : 0; x < LW; x += 10) c.fillRect(x, y, 5, 5);
  c.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < LW * LH * 0.02; i++) c.fillRect(Math.floor(r() * LW), Math.floor(r() * LH), 1, 1);
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(r() * LW), y = Math.floor(r() * LH), s = 6 + Math.floor(r() * 6);
    c.fillStyle = 'rgba(74,52,35,0.45)'; c.fillRect(x, y, s, s);
  }
  // rocks and bushes away from the middle
  for (let i = 0; i < 10; i++) {
    const a = r() * Math.PI * 2, d = 0.3 + r() * 0.5;
    const x = Math.floor(LW / 2 + Math.cos(a) * d * LW * 0.5), y = Math.floor(LH / 2 + Math.sin(a) * d * LH * 0.5);
    if (i % 2) {
      c.fillStyle = INK; c.fillRect(x - 4, y - 3, 8, 7);
      c.fillStyle = '#7d8592'; c.fillRect(x - 3, y - 2, 6, 5);
      c.fillStyle = '#a8b0bc'; c.fillRect(x - 3, y - 2, 4, 1);
    } else {
      for (const [rr, col] of [[5, INK], [4, '#14341a'], [2, '#2a5a2e']] as Array<[number, string]>) {
        c.fillStyle = col;
        for (let j = -rr; j <= rr; j++) { const half = Math.round(Math.sqrt(rr * rr - j * j)); c.fillRect(x - half, y + j, half * 2 + 1, 1); }
      }
    }
  }
  // the green moon, high on the right, half off the screen
  const mx = LW - 16, my = 13, R = 11;
  for (let j = -R; j <= R; j++) {
    const half = Math.round(Math.sqrt(R * R - j * j));
    c.fillStyle = INK; c.fillRect(mx - half - 1, my + j, half * 2 + 3, 1);
    c.fillStyle = j < -R / 3 ? '#f1ffbe' : '#d6f57a'; c.fillRect(mx - half, my + j, half * 2 + 1, 1);
  }
  c.fillStyle = 'rgba(95,143,52,0.6)'; c.fillRect(mx - 6, my - 4, 4, 4); c.fillRect(mx + 4, my + 5, 5, 5); c.fillRect(mx - 2, my + 9, 3, 3);
  return groundCv;
}

let low: HTMLCanvasElement | null = null;

export const ZOMBIE_SURVIVOR_INTRO = sceneIntro({
  background: '#0e1a12',
  dimColor: '6,10,8',
  scene(c, t, w, h, u) {
    const px = Math.max(3, 7 * u);
    const LW = Math.ceil(w / px), LH = Math.ceil(h / px);
    low ??= document.createElement('canvas');
    if (low.width !== LW || low.height !== LH) { low.width = LW; low.height = LH; }
    const g = low.getContext('2d')!;
    g.drawImage(ground(LW, LH), 0, 0);
    const cx = Math.round(LW / 2), cy = Math.round(LH * 0.46);
    const fx = Math.min(1, (LW / 2 - 12) / 150), fy = Math.min(1, (LH * 0.46 - 12) / 96);

    // each zombie: waddling straight at the survivor from its edge, until it is popped
    const zAt = (i: number, tt: number): [number, number] => {
      const [dx, dy] = WAVE[i];
      const sx = cx + dx * fx, sy = cy + dy * fy;
      const l = Math.hypot(cx - sx, cy - sy), run = Math.min(l - 26, SPEED * Math.max(0, tt - ENTER[i]));
      return [sx + ((cx - sx) / l) * run, sy + ((cy - sy) / l) * run];
    };
    // whom the survivor aims at: the next zombie due to be popped
    const next = WAVE.map((z, i) => [z[2], i] as [number, number]).filter(([at]) => at > t - 0.2).sort((a, b) => a[0] - b[0])[0];
    const aimX = next ? zAt(next[1], next[0])[0] : cx + 10;
    const facing = aimX < cx;

    // pop: a puff of green smoke, a ring and yellow stars
    const poof = (x: number, y: number, s: number, seed: number) => {
      const r = introRng(seed);
      const R = Math.round(3 + 9 * E.out(Math.min(1, s / 0.35)));
      g.fillStyle = s < 0.15 ? '#ffffff' : 'rgba(214,245,122,0.8)';
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; g.fillRect(Math.round(x + Math.cos(a) * R), Math.round(y + Math.sin(a) * R * 0.8), 1, 1); }
      for (let i = 0; i < 7; i++) {
        const a = r() * Math.PI * 2, d = (4 + r() * 8) * E.out(Math.min(1, s / 0.5)), rr = Math.max(1, Math.round((3 + r() * 2) * (1 - s / 0.6)));
        const bx = Math.round(x + Math.cos(a) * d), by = Math.round(y + Math.sin(a) * d - s * 10);
        g.fillStyle = i % 2 ? 'rgba(143,196,86,0.75)' : 'rgba(190,210,170,0.7)';
        g.fillRect(bx - rr, by - rr, rr * 2, rr * 2);
      }
      g.fillStyle = '#ffd23f';
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i - 1) * 0.9, d = 6 + 14 * E.out(Math.min(1, s / 0.5));
        const sx = Math.round(x + Math.cos(a) * d), sy = Math.round(y + Math.sin(a) * d);
        g.fillRect(sx, sy - 1, 1, 3); g.fillRect(sx - 1, sy, 3, 1);
      }
    };

    WAVE.forEach(([, , at], i) => {
      if (t < ENTER[i]) return;
      const [x, y] = zAt(i, Math.min(t, at));
      if (t >= at) { if (t - at < 0.6) poof(x, y - 4, t - at, i * 13 + 1); return; }
      // a little wobble, legs stepping, and a squash on the frame it is hit
      const step = Math.floor(t * 6 + i) % 2;
      const bob = step ? 0 : -1;
      const zx = Math.round(x) - 5, zy = Math.round(y) - 12 + bob;
      sprite(g, ZOMBIE, zx, zy, ZPAL, x > cx);
      sprite(g, LEGS[step], zx, zy + ZOMBIE.length, ZPAL, false);
    });

    // pellets: a glowing dot with a trail, from the blaster to the zombie it pops
    const gunX = facing ? cx - 6 : cx + 6, gunY = cy - 3;
    WAVE.forEach(([, , at], i) => {
      const s = seg(t, at - FLIGHT, at);
      if (s <= 0 || s >= 1) return;
      const [zx, zy] = zAt(i, at);
      const bx = lerp(gunX, zx, s), by = lerp(gunY, zy - 4, s);
      const tx = lerp(gunX, zx, Math.max(0, s - 0.15)), ty = lerp(gunY, zy - 4, Math.max(0, s - 0.15));
      g.fillStyle = 'rgba(255,210,63,0.5)'; g.fillRect(Math.round(tx), Math.round(ty), 1, 1);
      g.fillStyle = '#fff6c0'; g.fillRect(Math.round(bx) - 1, Math.round(by) - 1, 2, 2);
    });

    // the survivor: faces its target, kicks back on each shot, hops when the wave is cleared
    const shot = WAVE.some(([, , at]) => t >= at - FLIGHT && t < at - FLIGHT + 0.06);
    const hop = Math.round(Math.sin(seg(t, CLEAR, CLEAR + 0.3) * Math.PI) * 4);
    const hx = cx - 5 + (shot ? (facing ? 1 : -1) : 0), hy = cy - 7 - hop;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(cx - 5, cy + 5, 10, 2);
    sprite(g, HERO, hx, hy, HPAL, facing);
    if (shot) {
      const mx = facing ? hx - 2 : hx + 11;
      g.fillStyle = '#ffd23f'; g.fillRect(mx - 1, hy + 6, 3, 3);
      g.fillStyle = '#ffffff'; g.fillRect(mx, hy + 7, 1, 1);
    }
    // wave clear: a gold ring of light and sparkles round the survivor
    const ws = t - CLEAR;
    if (ws >= 0 && ws < 0.8) {
      const R = Math.round(6 + 26 * E.out(ws / 0.8));
      g.fillStyle = ws < 0.4 ? '#ffd23f' : 'rgba(255,210,63,0.5)';
      for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; g.fillRect(Math.round(cx + Math.cos(a) * R), Math.round(cy + Math.sin(a) * R * 0.75), 2, 1); }
      const r = introRng(77);
      g.fillStyle = '#f1ffbe';
      for (let i = 0; i < 10; i++) {
        const a = r() * Math.PI * 2, d = 6 + 30 * ws + r() * 10;
        if (r() < ws) continue;
        g.fillRect(Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d * 0.75 - ws * 10), 1, 1);
      }
    }
    // fireflies drifting over the grass
    const ff = introRng(3);
    for (let i = 0; i < 14; i++) {
      const x = (ff() * LW + Math.sin(t * 0.8 + i) * 6 + t * 2) % LW, y = (ff() * LH + Math.cos(t * 0.6 + i) * 4) % LH;
      if (Math.sin(t * 3 + i * 1.7) > 0.2) { g.fillStyle = 'rgba(214,245,122,0.85)'; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
    }

    c.imageSmoothingEnabled = false;
    c.drawImage(low, 0, 0, LW * px, LH * px);
    c.imageSmoothingEnabled = true;
    // moonlight and a vignette over the arena
    const v = c.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.25, w / 2, h * 0.46, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(4,8,12,0.55)');
    c.fillStyle = v; c.fillRect(0, 0, w, h);
  },
});
