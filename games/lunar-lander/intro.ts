// Moon Landing's boot intro (src/core/intro-kit.ts `sceneIntro`): black space over the pixel moon in
// the game's retro look, Earth hanging in the sky. The gold-foil module drifts down tilted, burns
// to right itself, burns again to slow over the lit pad and sets down softly in a puff of moon
// dust; the pad's green lights flash and green sparks rise. Hard pixels, a few colours, canvas only.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const INK = '#06060e', ROCK = '#3a3a46', RIM = '#9a9aa8', PAD = '#5dff7a', AMBER = '#ffd23f';
const BURN1: [number, number] = [0.85, 1.55], BURN2: [number, number] = [2.0, 2.72];
const TOUCH = 2.78;

/** The lunar module in pixels (the game's own, theme.ts): silver cabin, blue window, gold foil, legs and feet. */
const MODULE = [
  '.......w.......',
  '......kwk......',
  '....kkkkkkk....',
  '...ksssssssk...',
  '..ksssbbbsssk..',
  '..kssbbcbbssk..',
  '..ksssbbbsssk..',
  '..kkkkkkkkkkk..',
  '.kGGGGGGGGGGGk.',
  '.kgggggggggggk.',
  '.kgdgggggggdgk.',
  '.kkkkkkkkkkkkk.',
  '..l..kdddk..l..',
  '.l....kdk....l.',
  'l.............l',
  'LL...........LL',
];
const PAL: Record<string, string> = {
  k: INK, w: '#d7dbe6', s: '#d7dbe6', b: '#1e3a7a', c: '#7fb2ff', G: '#f2c94c', g: '#d9a520', d: '#55555f', l: '#b0b4c0', L: '#e6e8f0',
};

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const hash = (i: number, j: number, s = 0): number => {
  const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

// the module painted once per pixel size (device px)
const modCache = new Map<number, HTMLCanvasElement>();
function moduleSprite(p: number): HTMLCanvasElement {
  let cv = modCache.get(p);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = 15 * p; cv.height = 16 * p;
  const c = cv.getContext('2d')!;
  MODULE.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = PAL[ch]; c.fillRect(i * p, j * p, p, p);
  }));
  modCache.set(p, cv);
  return cv;
}

/** A pixel Earth of radius r cells, p px each (theme.ts' drawing). */
function earth(c: CanvasRenderingContext2D, x: number, y: number, r: number, p: number): void {
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const d = Math.hypot(i + 0.5, j + 0.5);
    if (d > r) continue;
    const land = hash(Math.floor((i + 20) / 2), Math.floor((j + 20) / 2), 3) > 0.62;
    let col = land ? '#3fae5a' : '#2a6fd0';
    if (i + j > r * 0.7) col = land ? '#24683a' : '#173f80';
    else if (i + j < -r * 0.9) col = land ? '#7fe08f' : '#5fa0ff';
    if (d > r - 1) col = i + j > 0 ? '#0e2550' : '#9fd0ff';
    c.fillStyle = col;
    c.fillRect(Math.round(x + i * p), Math.round(y + j * p), p, p);
  }
}

export const LANDER_INTRO = sceneIntro({
  background: '#05050c',
  dimColor: '3,3,8',
  scene(c, t, w, h, u) {
    const land = w > h;
    const p = Math.max(3, Math.round(7 * u));          // the art's pixel
    const snap = (v: number) => Math.round(v / p) * p;
    c.fillStyle = '#05050c'; c.fillRect(-20, -20, w + 40, h + 40);
    // stars, a few twinkling
    const sr = introRng(31);
    for (let k = 0; k < 110; k++) {
      const x = snap(sr() * w), y = snap(sr() * h * 0.8), big = sr() < 0.15, ph = sr() * 6;
      const tw = big ? 0.55 + 0.45 * Math.sin(t * 3 + ph) : 0.4 + sr() * 0.5;
      c.fillStyle = `rgba(255,255,255,${tw})`;
      const s = big ? p : Math.max(1, Math.round(p / 2));
      c.fillRect(x, y, s, s);
    }
    // Earth in the sky
    const er = land ? 9 : 10;
    earth(c, snap(land ? w * 0.14 : w * 0.22), snap(land ? h * 0.2 : h * 0.14), er, p);
    // the ground line: above the foot of the screen, where the lockup sits
    const ground = land ? h - 210 * u : h - 290 * u;
    const padX = snap(land ? w * 0.66 : w * 0.6);
    const padW = 15 * p + 4 * p;
    // a far ridge (slate, darker), sliding very slowly
    const cols = Math.ceil(w / p) + 2;
    for (let i = 0; i < cols; i++) {
      const x = i * p - (Math.floor(t * 2) % p);
      const hh = Math.round(6 + 5 * Math.sin(i * 0.11) + 3 * Math.sin(i * 0.29 + 1) + hash(i, 4) * 2);
      const top = snap(ground - 60 * u) - hh * p;
      c.fillStyle = '#1c1c28'; c.fillRect(x, top, p, h - top);
      c.fillStyle = '#2e2e3e'; c.fillRect(x, top, p, Math.max(2, p / 2));
    }
    // the near ground: jagged rock with a light rim, flat at the pad
    const padC0 = Math.floor((padX - padW / 2) / p), padC1 = Math.ceil((padX + padW / 2) / p);
    const padTop = snap(ground);
    for (let i = 0; i < cols; i++) {
      const onPad = i >= padC0 && i < padC1;
      const dist = Math.min(Math.abs(i - padC0), Math.abs(i - padC1));
      const lift = onPad ? 0 : Math.round((2.5 * Math.sin(i * 0.23) + 2 * Math.sin(i * 0.61 + 2) + hash(i, 9) * 2) * Math.min(1, dist / 6));
      const top = padTop - lift * p;
      c.fillStyle = ROCK; c.fillRect(i * p, top, p, h - top);
      c.fillStyle = onPad ? PAD : RIM; c.fillRect(i * p, top, p, Math.max(2, p / 2));
      if (hash(i, 2) > 0.8 && !onPad) { c.fillStyle = '#2a2a34'; c.fillRect(i * p, top + 3 * p, 2 * p, p); }
    }
    // the pad's flags and lights
    const fl0 = padC0 * p, fl1 = (padC1 - 1) * p;
    for (const fx of [fl0, fl1]) {
      c.fillStyle = RIM; c.fillRect(fx, padTop - 4 * p, Math.max(2, p / 2), 4 * p);
      c.fillStyle = AMBER; c.fillRect(fx + Math.max(2, p / 2), padTop - 4 * p, 2 * p, p);
    }
    const landed = t >= TOUCH;
    for (let k = 1; k < padC1 - padC0 - 1; k += 2) {
      const lit = landed ? (Math.floor((t - TOUCH) * 10) % 2 === 0 || t > TOUCH + 0.8) : Math.floor(t * 4 + k * 0.5) % 2 === 0;
      c.fillStyle = lit ? '#d8ffe0' : '#1d6a2c';
      c.fillRect((padC0 + k) * p, padTop + p, p, Math.max(2, p / 2));
    }
    // the module: drifts in from the upper left, tilted; burn one rights it, burn two slows it
    const mw = 15 * p, mh = 16 * p;
    const x0 = padX - (land ? 300 : 210) * u, y0 = -mh;
    const xp = E.inOut(seg(t, 0.5, 2.6));
    const yp = seg(t, 0.5, TOUCH);
    const fall = 1 - Math.pow(1 - yp, 1.8);         // fast at first, slow at the end
    const restY = padTop - mh / 2;
    let mx = lerp(x0, padX, xp), my = lerp(y0, restY, fall);
    if (landed) { const b = t - TOUCH; my = restY + (b < 0.12 ? p : 0); mx = padX; }
    const tilt = 0.4 * (1 - E.inOut(seg(t, BURN1[0] + 0.1, 2.3)));
    const ang = Math.round(tilt / 0.13) * 0.13;     // stepped, so it turns in clicks
    const burning = (t > BURN1[0] && t < BURN1[1]) || (t > BURN2[0] && t < BURN2[1]);
    c.save();
    c.translate(snap(mx), snap(my));
    c.rotate(ang);
    if (burning) {
      const fk = Math.floor(t * 24) % 3;
      const flame: Array<[number, string]> = [[3, '#ffffff'], [3, AMBER], [3, AMBER], [2, '#ff9a3d'], [2, '#ff7b00'], [1, '#ff7b00'], [1, '#ec3013']];
      const n = flame.length - (fk === 2 ? 2 : fk);
      for (let j = 0; j < n; j++) {
        const [wd, col] = flame[j];
        c.fillStyle = col; c.fillRect(-(wd * p) / 2, mh / 2 - 2 * p + j * p, wd * p, p);
      }
    }
    c.imageSmoothingEnabled = false;
    c.drawImage(moduleSprite(p), -mw / 2, -mh / 2, mw, mh);
    c.restore();
    // engine sparks thrown down while it burns
    if (burning) {
      const r = introRng(Math.floor(t * 20));
      c.fillStyle = AMBER;
      for (let k = 0; k < 4; k++) c.fillRect(snap(mx + (r() - 0.5) * 6 * p), snap(my + mh / 2 + (2 + r() * 8) * p), Math.max(2, p / 2), Math.max(2, p / 2));
    }
    // touchdown: dust blown out along the ground, then green sparks rising off the pad
    if (landed) {
      const s = t - TOUCH;
      const r = introRng(77);
      for (let k = 0; k < 22; k++) {
        const dir = k % 2 ? 1 : -1, v = (60 + r() * 160) * u, life = 0.5 + r() * 0.5;
        if (s > life) continue;
        c.fillStyle = k % 3 ? '#b8b8c4' : '#7a7a88';
        const q = s < life * 0.6 ? p : Math.max(2, p / 2);
        c.fillRect(snap(padX + dir * (mw * 0.4 + v * s)), snap(padTop - p - r() * 3 * p - 20 * u * s), q, q);
      }
      for (let k = 0; k < 18; k++) {
        const at = 0.15 + r() * 0.5, life = 0.8;
        const ss = s - at;
        if (ss < 0 || ss > life) continue;
        c.fillStyle = k % 3 ? PAD : '#ffffff';
        c.fillRect(snap(padX + (r() - 0.5) * padW), snap(padTop - ss * (120 + r() * 120) * u), p, p);
      }
      // a flash of light spreading along the pad
      const ring = seg(t, TOUCH, TOUCH + 0.45);
      if (ring < 1) {
        c.fillStyle = `rgba(93,255,122,${0.6 * (1 - ring)})`;
        const rw = snap(padW * (0.6 + ring * 1.4));
        c.fillRect(snap(padX - rw / 2), padTop - p, rw, p);
      }
    }
  },
});
