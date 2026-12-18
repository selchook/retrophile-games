// Apex Cup's boot intro (src/core/game-intro.ts), in place of the Ayvago brand intro: race day
// seen from above, like the game. The Ayvago Games lockup opens the show in the middle and settles
// at the foot of the screen; the start lights drop in over a grid of four cars on the start
// straight, come on one by one and go out; the cars launch off the line in a cloud of tyre smoke
// and the track rushes by; the Apex Cup logo (the menu's, emblem included) slams in with a shine.
// Everything is drawn on a 2D canvas: nothing here waits for the 3D models still loading.
import { introEase as E, introSeg as seg, type GameIntro, type BrandPlace } from '@core';
import { topCar, rng, INK } from './theme';

const DURATION = 5.3;
const LIGHTS_DROP = 1.05;              // the gantry comes down
const LIGHT_ON = [1.5, 1.77, 2.04, 2.31, 2.58];
const GO = 2.95;                        // lights out
const LOGO = 3.55;                      // the logo slams in

const CARS: { color: string; x: number; lane: number; react: number; accel: number }[] = [
  { color: '#e23b2e', x: 120, lane: -1, react: 0.0, accel: 1.0 },
  { color: '#2f6fd6', x: -30, lane: 1, react: 0.05, accel: 0.94 },
  { color: '#ffd23f', x: -180, lane: -1, react: 0.03, accel: 0.97 },
  { color: '#2f9e55', x: -330, lane: 1, react: 0.08, accel: 0.9 },
];

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** The design unit: 1 at a 1280×720 landscape screen, kept readable on an upright phone. */
const unit = (w: number, h: number) => Math.min(w / (w > h ? 1280 : 720), h / 720);

/** How far the camera has travelled along the straight (design units). */
function camAt(t: number): number {
  const s = Math.max(0, t - GO);
  return s < 0.8 ? 380 * s * s : 243 + 608 * (s - 0.8);
}

/** A car's place along the straight (design units, world space). */
function carAt(c: (typeof CARS)[number], t: number): number {
  const s = Math.max(0, t - GO - c.react);
  return c.x + 2600 * c.accel * s * s;
}

// layers painted once (per size) and copied every frame
let noise: HTMLCanvasElement | null = null;
const carSprites = new Map<string, HTMLCanvasElement>();
let shineCanvas: HTMLCanvasElement | null = null;

function asphaltTile(): HTMLCanvasElement {
  if (noise) return noise;
  noise = document.createElement('canvas');
  noise.width = noise.height = 128;
  const c = noise.getContext('2d')!;
  c.fillStyle = '#2c313b'; c.fillRect(0, 0, 128, 128);
  const r = rng(7);
  for (let i = 0; i < 900; i++) {
    const v = r();
    c.fillStyle = v < 0.5 ? `rgba(255,255,255,${0.03 + r() * 0.05})` : `rgba(0,0,0,${0.08 + r() * 0.1})`;
    c.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1 + r() * 2);
  }
  return noise;
}

/** A race car seen from above, nose to the right, `len` px long, with its soft shadow. */
function carSprite(color: string, len: number): HTMLCanvasElement {
  const key = color + '|' + Math.round(len);
  let cv = carSprites.get(key);
  if (cv) return cv;
  const u = len / 76;
  cv = document.createElement('canvas');
  cv.width = Math.ceil(len * 1.25); cv.height = Math.ceil(len * 0.75);
  const c = cv.getContext('2d')!;
  c.translate(cv.width / 2, cv.height / 2);
  c.save();
  c.filter = `blur(${Math.max(1, 4 * u)}px)`;
  c.fillStyle = 'rgba(0,0,0,0.45)';
  c.beginPath(); c.ellipse(3 * u, 5 * u, 40 * u, 21 * u, 0, 0, Math.PI * 2); c.fill();
  c.restore();
  c.rotate(Math.PI / 2);
  topCar(c, u, color);
  carSprites.set(key, cv);
  return cv;
}

/** Red and white kerb blocks along a horizontal strip, scrolled by `off`. */
function kerb(c: CanvasRenderingContext2D, w: number, y: number, hh: number, block: number, off: number): void {
  const start = -(((off % (block * 2)) + block * 2) % (block * 2)) - block * 2;
  for (let x = start, i = 0; x < w + block; x += block, i++) {
    c.fillStyle = i % 2 ? '#f4f4f2' : '#e23b2e';
    c.beginPath();
    c.moveTo(x, y); c.lineTo(x + block, y); c.lineTo(x + block - hh * 0.5, y + hh); c.lineTo(x - hh * 0.5, y + hh);
    c.closePath(); c.fill();
  }
}

/** The start gantry: five pods of two lamps; `on` lamps lit red, or all green just after the start. */
function gantry(c: CanvasRenderingContext2D, x: number, y: number, u: number, on: number, green: number): void {
  const W = 520 * u, H = 112 * u;
  c.save();
  c.translate(x, y);
  // the beam it hangs from
  c.fillStyle = '#5b6270';
  c.fillRect(-W * 0.62, -H * 0.5 - 16 * u, W * 1.24, 12 * u);
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.fillRect(-W * 0.62, -H * 0.5 - 4 * u, W * 1.24, 3 * u);
  // the housing
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 18 * u; c.shadowOffsetY = 8 * u;
  const body = c.createLinearGradient(0, -H / 2, 0, H / 2);
  body.addColorStop(0, '#3a3f49'); body.addColorStop(0.5, '#1d2027'); body.addColorStop(1, '#121419');
  c.fillStyle = body;
  c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, 16 * u); c.fill();
  c.shadowColor = 'transparent';
  c.lineWidth = 3 * u; c.strokeStyle = '#0a0b0e'; c.stroke();
  c.lineWidth = 1.5 * u; c.strokeStyle = 'rgba(255,255,255,0.18)';
  c.beginPath(); c.roundRect(-W / 2 + 3 * u, -H / 2 + 3 * u, W - 6 * u, H - 6 * u, 13 * u); c.stroke();
  for (let i = 0; i < 5; i++) {
    const px = (i - 2) * 98 * u;
    c.fillStyle = '#0b0c10';
    c.beginPath(); c.roundRect(px - 40 * u, -H / 2 + 10 * u, 80 * u, H - 20 * u, 12 * u); c.fill();
    for (let j = 0; j < 2; j++) {
      const ly = (j === 0 ? -22 : 22) * u, r = 17 * u;
      const lit = j === 1 && i < on;
      const col = green > 0 ? `rgba(80,240,120,${green})` : lit ? '#ff3b2a' : null;
      // the dark glass
      c.fillStyle = '#1a1c22';
      c.beginPath(); c.arc(px, ly, r, 0, Math.PI * 2); c.fill();
      if (col) {
        const halo = c.createRadialGradient(px, ly, r * 0.2, px, ly, r * 2.6);
        halo.addColorStop(0, green > 0 ? `rgba(120,255,150,${0.55 * green})` : 'rgba(255,80,50,0.55)');
        halo.addColorStop(1, 'rgba(255,60,40,0)');
        c.fillStyle = halo;
        c.beginPath(); c.arc(px, ly, r * 2.6, 0, Math.PI * 2); c.fill();
        const lamp = c.createRadialGradient(px - r * 0.3, ly - r * 0.3, r * 0.1, px, ly, r);
        lamp.addColorStop(0, '#fff3e0'); lamp.addColorStop(0.35, col); lamp.addColorStop(1, green > 0 ? '#118a3a' : '#9a120a');
        c.fillStyle = lamp;
        c.beginPath(); c.arc(px, ly, r, 0, Math.PI * 2); c.fill();
      }
      c.lineWidth = 2 * u; c.strokeStyle = '#000';
      c.beginPath(); c.arc(px, ly, r, 0, Math.PI * 2); c.stroke();
    }
  }
  c.restore();
}

/** Tyre smoke puffs behind a launching car. */
function smoke(c: CanvasRenderingContext2D, x: number, y: number, u: number, s: number, seed: number): void {
  if (s <= 0 || s > 1.4) return;
  const r = rng(seed);
  for (let i = 0; i < 9; i++) {
    const born = r() * 0.35;
    const age = s - born;
    if (age <= 0 || age > 1) continue;
    const side = r() < 0.5 ? -1 : 1;
    const px = x - (30 + age * (60 + r() * 120)) * u;
    const py = y + side * (14 + age * 26 * r()) * u;
    const rad = (10 + age * 34 + r() * 8) * u;
    c.fillStyle = `rgba(225,228,232,${0.5 * (1 - age)})`;
    c.beginPath(); c.arc(px, py, rad, 0, Math.PI * 2); c.fill();
  }
}

export const APEX_INTRO: GameIntro = {
  duration: DURATION,
  background: '#14161b',
  draw(c, t, w, h, kit) {
    const u = unit(w, h);
    const cx = w / 2, cy = h * 0.53;
    const roadH = 300 * u;
    const top = cy - roadH / 2, bot = cy + roadH / 2;
    const cam = camAt(t) * u;
    const goS = t - GO;
    // a little shake as the field launches
    if (goS > 0 && goS < 0.35) {
      const k = (1 - goS / 0.35) * 4 * u;
      c.translate(Math.sin(t * 91) * k, Math.cos(t * 77) * k);
    }

    // the grass, mown in stripes, scrolling with the camera
    const stripe = 64 * u;
    const g0 = -(((cam % (stripe * 2)) + stripe * 2) % (stripe * 2)) - stripe * 2;
    c.fillStyle = '#2f8a45'; c.fillRect(-20, -20, w + 40, h + 40);
    c.fillStyle = '#37a052';
    for (let x = g0; x < w + stripe; x += stripe * 2) c.fillRect(x, -20, stripe, h + 40);
    // tyre walls along the far edges of the grass
    const tyre = 26 * u;
    const t0 = -(((cam % tyre) + tyre) % tyre) - tyre;
    for (const ty of [top - 92 * u]) {
      for (let x = t0, i = 0; x < w + tyre; x += tyre, i++) {
        c.fillStyle = '#16181d';
        c.beginPath(); c.arc(x, ty, tyre * 0.52, 0, Math.PI * 2); c.fill();
        c.fillStyle = i % 4 === 0 ? '#e23b2e' : '#3a3f49';
        c.beginPath(); c.arc(x, ty, tyre * 0.26, 0, Math.PI * 2); c.fill();
      }
    }

    // the asphalt (a noise tile that scrolls), its white edge lines and the kerbs
    c.save();
    const pat = c.createPattern(asphaltTile(), 'repeat')!;
    pat.setTransform(new DOMMatrix().translate(-cam % 128, 0).scale(Math.max(1, u * 1.2)));
    c.fillStyle = pat;
    c.fillRect(-20, top, w + 40, roadH);
    c.restore();
    const shade = c.createLinearGradient(0, top, 0, bot);
    shade.addColorStop(0, 'rgba(0,0,0,0.28)'); shade.addColorStop(0.5, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,0.32)');
    c.fillStyle = shade; c.fillRect(-20, top, w + 40, roadH);
    c.fillStyle = '#f1f1ee';
    c.fillRect(-20, top + 10 * u, w + 40, 5 * u);
    c.fillRect(-20, bot - 15 * u, w + 40, 5 * u);
    kerb(c, w + 20, top - 18 * u, 18 * u, 44 * u, cam);
    kerb(c, w + 20, bot, 18 * u, 44 * u, cam);

    // the start line (a chequered band across the road) and the grid boxes, in world space
    const wx = (x: number) => cx + x * u - cam;
    const lineX = wx(250);
    if (lineX > -60 * u && lineX < w + 60 * u) {
      const sq = 15 * u;
      for (let i = 0; i < 2; i++) for (let j = 0; j * sq < roadH - 30 * u; j++) {
        c.fillStyle = (i + j) % 2 ? '#111' : '#f6f6f6';
        c.fillRect(lineX + i * sq, top + 15 * u + j * sq, sq, Math.min(sq, roadH - 30 * u - j * sq));
      }
    }
    c.fillStyle = 'rgba(241,241,238,0.9)';
    for (const car of CARS) {
      const gx = wx(car.x + 70), gy = cy + car.lane * 76 * u;
      c.fillRect(gx, gy - 40 * u, 5 * u, 80 * u);
      c.fillRect(gx - 30 * u, gy - 40 * u, 30 * u, 4 * u);
      c.fillRect(gx - 30 * u, gy + 36 * u, 30 * u, 4 * u);
    }

    // speed streaks once the race is on
    if (goS > 0.15) {
      const r = rng(11);
      const k = Math.min(1, (goS - 0.15) / 0.4);
      c.strokeStyle = `rgba(255,255,255,${0.18 * k})`;
      c.lineWidth = 2 * u;
      for (let i = 0; i < 26; i++) {
        const y = top + 20 * u + r() * (roadH - 40 * u);
        const len = (120 + r() * 220) * u;
        const x = (((r() * w * 1.6 - cam * (1.4 + r())) % (w + len)) + w + len) % (w + len) - len * 0.5;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y); c.stroke();
      }
    }

    // the field: smoke first, then the cars on top
    const len = 118 * u;
    for (const [i, car] of CARS.entries()) {
      const x = wx(carAt(car, t)), y = cy + car.lane * 76 * u;
      smoke(c, x - len * 0.35, y, u, t - GO - car.react, 31 + i * 17);
    }
    for (const car of CARS) {
      let x = wx(carAt(car, t));
      const y = cy + car.lane * 76 * u;
      if (t < GO) x += Math.sin(t * 60 + car.x) * 0.7 * u;   // engines idling
      const img = carSprite(car.color, len * kit.dpr);
      if (x < -img.width || x > w + img.width) continue;
      c.drawImage(img, x - img.width / kit.dpr / 2, y - img.height / kit.dpr / 2, img.width / kit.dpr, img.height / kit.dpr);
    }

    // a dark foot for the Ayvago lockup
    const foot = c.createLinearGradient(0, h - 150 * u, 0, h);
    foot.addColorStop(0, 'rgba(10,12,16,0)'); foot.addColorStop(1, 'rgba(10,12,16,0.7)');
    c.fillStyle = foot; c.fillRect(-20, h - 150 * u, w + 40, 150 * u + 20);

    // the start gantry drops in, lights up, goes out (a green flash for GO) and lifts away
    const drop = E.outBack(seg(t, LIGHTS_DROP, LIGHTS_DROP + 0.4));
    const lift = E.inOut(seg(t, GO + 0.3, GO + 0.65));
    if (drop > 0 && lift < 1) {
      const on = t >= GO ? 0 : LIGHT_ON.filter((s) => t >= s).length;
      const green = t >= GO ? Math.max(0, 1 - (t - GO) / 0.45) : 0;
      const gy = lerp(-120 * u, Math.max(72 * u, top - 112 * u), drop) - lift * 220 * u;
      gantry(c, cx, gy, u, on, green);
    }

    // the opening: dark while the lockup shows in the middle, the scene coming up under it
    const dark = 0.72 * (1 - E.inOut(seg(t, 0.9, 1.4)));
    // and a dim under the logo at the end
    const dim = 0.5 * E.out(seg(t, LOGO - 0.1, LOGO + 0.4));
    if (dark + dim > 0) {
      c.fillStyle = `rgba(8,9,12,${Math.min(0.85, dark + dim)})`;
      c.fillRect(-20, -20, w + 40, h + 40);
    }
    if (t < GO + 0.12 && t > GO) {
      c.fillStyle = `rgba(255,255,255,${0.28 * (1 - (t - GO) / 0.12)})`;
      c.fillRect(-20, -20, w + 40, h + 40);
    }

    // the logo slams in, then a shine runs across its letters
    const p = seg(t, LOGO, LOGO + 0.45);
    if (p > 0) {
      const maxW = Math.min(w * 0.86, 900 * u);
      const L = kit.logo(maxW * kit.dpr, 180 * u * kit.dpr, h * 0.6 * kit.dpr);
      if (L) {
        const k = lerp(1.7, 1, E.outBack(p)) / kit.dpr;
        const lw = L.canvas.width * k, lh = L.canvas.height * k;
        const ly = h * 0.44;
        c.save();
        c.globalAlpha = Math.min(1, p * 2.5);
        c.drawImage(L.canvas, cx - lw / 2, ly - lh / 2, lw, lh);
        const sh = seg(t, LOGO + 0.55, LOGO + 1.05);
        if (sh > 0 && sh < 1) {
          shineCanvas ??= document.createElement('canvas');
          const s = shineCanvas;
          s.width = L.letters.width; s.height = L.letters.height;
          const sc = s.getContext('2d')!;
          sc.drawImage(L.letters, 0, 0);
          sc.globalCompositeOperation = 'source-in';
          const bx = lerp(-0.3, 1.3, E.inOut(sh)) * s.width;
          const band = sc.createLinearGradient(bx - s.width * 0.12, 0, bx + s.width * 0.12, s.height);
          band.addColorStop(0, 'rgba(255,255,255,0)'); band.addColorStop(0.5, 'rgba(255,255,255,0.85)'); band.addColorStop(1, 'rgba(255,255,255,0)');
          sc.fillStyle = band; sc.fillRect(0, 0, s.width, s.height);
          c.drawImage(s, cx - lw / 2, ly - lh / 2, lw, lh);
        }
        c.restore();
      }
    }
    // a thin ink frame keeps the scene in the game's look
    c.strokeStyle = INK; c.lineWidth = 6 * u;
    c.strokeRect(-3 * u, -3 * u, w + 6 * u, h + 6 * u);
  },
  brand(t, w, h): BrandPlace {
    const u = unit(w, h);
    const big = Math.min(w * 0.62, 560 * u), small = Math.min(w * 0.3, 250 * u);
    const m = E.inOut(seg(t, 0.95, 1.45));
    const width = lerp(big, small, m);
    const y = lerp(h * 0.48, h - small * 0.26 - 26 * u, m);
    return { x: w / 2, y, width, alpha: E.out(seg(t, 0.1, 0.5)) };
  },
};
