// Couch Hop's boot intro (src/core/intro-kit.ts `sceneIntro`): the cosy living room seen from the
// side, its floor glowing hot. The child bounces on the bed like a trampoline, sails onto the sofa
// (a cookie pops), leaps for a teddy in mid-air up onto the bookcase and hops through the open
// door onto the landing, cheering in a burst of stars. Canvas only, in the theme's colours (paint.ts).
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { INK, PLUM, CORAL, TEAL, GOLD, CREAM, WOOD, css, lavaFloor, teddy, cookie, star, tufts } from './paint';
import { shadeColor } from '@core';

/** The hops: from (x, y) to (x, y) between two times, with an apex height (world units, y up from the floor). */
interface Hop { t0: number; t1: number; x0: number; y0: number; x1: number; y1: number; arc: number }
const BED_Y = -108, SEAT_Y = -104, CASE_Y = -238, LAND_Y = -56;
const HOPS: Hop[] = [
  { t0: 1.0, t1: 1.55, x0: 230, y0: BED_Y, x1: 560, y1: SEAT_Y, arc: 210 },
  { t0: 1.72, t1: 2.25, x0: 560, y0: SEAT_Y, x1: 900, y1: CASE_Y, arc: 150 },
  { t0: 2.42, t1: 2.88, x0: 900, y0: CASE_Y, x1: 1120, y1: LAND_Y, arc: 90 },
];
const COOKIE = { x: 600, y: SEAT_Y - 40, at: 1.55 };
const TEDDY = { x: 770, y: -360, at: 1.98 };
const CHEER = 2.95;

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** The child: teal top, blue trousers, a pose from 0 (standing) to 1 (star jump) and a squash. */
function child(c: CanvasRenderingContext2D, x: number, y: number, s: number, pose: number, squash: number, cheer: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s * (1 + squash * 0.18), s * (1 - squash * 0.22));
  c.translate(0, -36);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const limb = (x1: number, y1: number, x2: number, y2: number, col: string) => {
    c.strokeStyle = INK; c.lineWidth = 11; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.strokeStyle = col; c.lineWidth = 6.5; c.stroke();
  };
  const arm = lerp(0.3, 1, Math.max(pose, cheer));
  const ay = lerp(14, -16, arm), ax = lerp(10, 20, pose);
  limb(-5, 4, -ax, ay, '#f2c690'); limb(5, 4, ax, cheer > 0 ? -22 : ay, '#f2c690');
  const leg = pose;
  limb(-3, 22, lerp(-6, -17, leg), lerp(38, 34, leg), '#3a5ab0'); limb(3, 22, lerp(6, 16, leg), lerp(38, 33, leg), '#3a5ab0');
  c.fillStyle = css(TEAL); c.strokeStyle = INK; c.lineWidth = 3.2;
  c.beginPath(); c.roundRect(-10, 0, 20, 25, 7); c.fill(); c.stroke();
  c.fillStyle = '#f2c690'; c.beginPath(); c.arc(0, -10, 10, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#5a3018'; c.beginPath(); c.arc(0, -14, 10, Math.PI * 1.05, Math.PI * 1.95); c.fill();
  c.fillStyle = INK; c.beginPath(); c.arc(-3.5, -10, 1.4, 0, Math.PI * 2); c.arc(3.5, -10, 1.4, 0, Math.PI * 2); c.fill();
  c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.arc(0, -7, 3.2, 0.2, Math.PI - 0.2); c.stroke();
  c.restore();
}

// the room, painted once per size: wallpaper, window, furniture, the door and the glowing floor
let roomCache: { key: string; cv: HTMLCanvasElement } | null = null;
function room(S: number, top: number, bottom: number): HTMLCanvasElement {
  const key = [S, top, bottom].map((v) => Math.round(v * 100)).join('|');
  if (roomCache?.key === key) return roomCache.cv;
  const W = 1280, cv = document.createElement('canvas');
  cv.width = Math.ceil(W * S); cv.height = Math.ceil((bottom - top) * S);
  const c = cv.getContext('2d')!;
  c.scale(S, S); c.translate(0, -top);
  // the wall: plum wallpaper with soft stripes and little gold dots, a skirting board
  const wall = c.createLinearGradient(0, top, 0, 0);
  wall.addColorStop(0, css(shadeColor(PLUM, -0.35))); wall.addColorStop(1, css(shadeColor(PLUM, 0.05)));
  c.fillStyle = wall; c.fillRect(0, top, W, -top);
  for (let x = 0; x < W; x += 64) { c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(x, top, 26, -top); }
  c.fillStyle = 'rgba(246,201,90,0.22)';
  for (let x = 45, k = 0; x < W; x += 64, k++) for (let y = top + 20 + (k % 2) * 30; y < -40; y += 60) { c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill(); }
  // a window with the night outside and a moon, and a warm lamp glow
  const wx = 330, wy = -430, ww = 170, wh = 190;
  c.fillStyle = css(WOOD); c.fillRect(wx - 12, wy - 12, ww + 24, wh + 24);
  const sky = c.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, '#1c2a5a'); sky.addColorStop(1, '#4a3a7a');
  c.fillStyle = sky; c.fillRect(wx, wy, ww, wh);
  c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(wx + 120, wy + 52, 22, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; for (const [sx, sy] of [[30, 30], [60, 110], [140, 140], [90, 40]]) c.fillRect(wx + sx, wy + sy, 3, 3);
  c.fillStyle = css(WOOD); c.fillRect(wx + ww / 2 - 5, wy, 10, wh); c.fillRect(wx, wy + wh / 2 - 5, ww, 10);
  c.fillStyle = css(CORAL); // the curtains
  c.beginPath(); c.roundRect(wx - 40, wy - 22, 44, wh + 50, 14); c.fill();
  c.beginPath(); c.roundRect(wx + ww - 4, wy - 22, 44, wh + 50, 14); c.fill();
  const lamp = c.createRadialGradient(700, -380, 10, 700, -380, 380);
  lamp.addColorStop(0, 'rgba(255,200,110,0.32)'); lamp.addColorStop(1, 'rgba(255,200,110,0)');
  c.fillStyle = lamp; c.fillRect(0, top, W, -top);
  // two picture frames
  for (const [px, py, pw, ph, col] of [[620, -470, 90, 70, TEAL], [740, -500, 70, 90, GOLD]] as const) {
    c.fillStyle = css(WOOD); c.fillRect(px - 8, py - 8, pw + 16, ph + 16);
    c.fillStyle = css(col); c.fillRect(px, py, pw, ph);
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.arc(px + pw * 0.5, py + ph * 0.55, Math.min(pw, ph) * 0.25, 0, Math.PI * 2); c.fill();
  }
  // high on the wall (seen on an upright phone): a pendant lamp and a string of bunting
  c.strokeStyle = INK; c.lineWidth = 3;
  c.beginPath(); c.moveTo(700, top); c.lineTo(700, -640); c.stroke();
  c.fillStyle = css(GOLD); c.beginPath(); c.moveTo(660, -600); c.lineTo(740, -600); c.lineTo(720, -650); c.lineTo(680, -650); c.closePath(); c.fill();
  c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(700, -598, 10, 0, Math.PI); c.fill();
  c.strokeStyle = 'rgba(255,240,220,0.6)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, -820); c.quadraticCurveTo(640, -700, W, -820); c.stroke();
  const flags = ['#f06a3c', '#2fa59a', '#f2b43a', '#fff1dc'];
  for (let i = 1; i < 20; i++) {
    const fx = (i / 20) * W, q = fx / W, fy = (1 - q) * (1 - q) * -820 + 2 * (1 - q) * q * -700 + q * q * -820;
    c.fillStyle = flags[i % 4];
    c.beginPath(); c.moveTo(fx - 14, fy); c.lineTo(fx + 14, fy); c.lineTo(fx, fy + 30); c.closePath(); c.fill();
  }
  c.fillStyle = css(shadeColor(WOOD, -0.25)); c.fillRect(0, -22, W, 22);
  // the open door at the right: warm light through it, the green door swung in
  const dx = 1060, dw = 130, dh = 300;
  c.fillStyle = css(WOOD); c.fillRect(dx - 14, -dh - 14, dw + 28, dh + 14);
  const light = c.createLinearGradient(dx, -dh, dx + dw, 0);
  light.addColorStop(0, '#fff6d8'); light.addColorStop(1, '#ffd27a');
  c.fillStyle = light; c.fillRect(dx, -dh, dw, dh);
  c.fillStyle = '#2f7a5a'; c.beginPath(); c.moveTo(dx + dw, -dh); c.lineTo(dx + dw + 40, -dh + 24); c.lineTo(dx + dw + 40, -12); c.lineTo(dx + dw, 0); c.closePath(); c.fill();
  c.fillStyle = css(GOLD); c.beginPath(); c.arc(dx + dw + 30, -dh / 2, 5, 0, Math.PI * 2); c.fill();
  // the wooden landing with its doormat
  c.fillStyle = css(shadeColor(WOOD, -0.1)); c.beginPath(); c.roundRect(1030, LAND_Y, 190, -LAND_Y + 30, 6); c.fill();
  c.fillStyle = 'rgba(255,230,180,0.35)'; c.fillRect(1030, LAND_Y, 190, 5);
  c.fillStyle = css(CORAL); c.beginPath(); c.roundRect(1060, LAND_Y - 6, 120, 10, 4); c.fill();
  // the bed: headboard, mattress, a teal quilt and a pillow
  c.fillStyle = css(WOOD); c.beginPath(); c.roundRect(70, -230, 30, 230, 8); c.fill();
  c.beginPath(); c.roundRect(370, -140, 22, 140, 6); c.fill();
  c.fillStyle = css(shadeColor(WOOD, -0.2)); c.fillRect(90, -70, 290, 26);
  c.fillStyle = css(CREAM); c.beginPath(); c.roundRect(96, BED_Y, 282, 42, 14); c.fill();
  c.fillStyle = css(TEAL); c.beginPath(); c.roundRect(190, BED_Y - 4, 190, 48, 12); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 3; c.setLineDash([8, 6]);
  c.beginPath(); c.roundRect(198, BED_Y + 4, 174, 32, 8); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#fff'; c.beginPath(); c.roundRect(108, BED_Y - 26, 72, 32, 14); c.fill();
  c.strokeStyle = INK; c.lineWidth = 3;
  c.beginPath(); c.roundRect(96, BED_Y, 282, 42, 14); c.stroke();
  // the sofa: back with tufting, arms, seat cushions, little legs
  const sx = 440, sw = 250;
  c.fillStyle = '#6a3a1a'; c.fillRect(sx + 14, -24, 12, 24); c.fillRect(sx + sw - 26, -24, 12, 24);
  const back = new Path2D(); back.roundRect(sx + 10, -176, sw - 20, 110, 18);
  c.fillStyle = css(shadeColor(CORAL, -0.18)); c.fill(back);
  c.save(); c.clip(back); tufts(c, sx + 10, -176, sw - 20, 80, 38, shadeColor(CORAL, -0.18)); c.restore();
  c.strokeStyle = INK; c.lineWidth = 3; c.stroke(back);
  c.fillStyle = css(shadeColor(CORAL, 0.12)); c.beginPath(); c.roundRect(sx + 30, SEAT_Y, sw - 60, 46, 12); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(42,20,48,0.4)'; c.beginPath(); c.moveTo(sx + sw / 2, SEAT_Y + 4); c.lineTo(sx + sw / 2, SEAT_Y + 44); c.stroke();
  c.fillStyle = css(CORAL); c.strokeStyle = INK;
  c.beginPath(); c.roundRect(sx, -130, 42, 110, 14); c.fill(); c.stroke();
  c.beginPath(); c.roundRect(sx + sw - 42, -130, 42, 110, 14); c.fill(); c.stroke();
  c.fillStyle = css(shadeColor(CORAL, -0.1)); c.fillRect(sx + 20, -60, sw - 40, 40);
  // the bookcase: tall wood with shelves of colourful books
  const bx = 850, bw = 110;
  c.fillStyle = css(WOOD); c.beginPath(); c.roundRect(bx, CASE_Y, bw, -CASE_Y, 6); c.fill();
  c.strokeStyle = INK; c.stroke();
  const r = introRng(9), books = ['#f06a3c', '#2fa59a', '#f2b43a', '#5a2f6e', '#4caf50', '#3e9bff'];
  for (let s = 0; s < 3; s++) {
    const y0 = CASE_Y + 14 + s * 72;
    c.fillStyle = css(shadeColor(WOOD, -0.45)); c.fillRect(bx + 10, y0, bw - 20, 60);
    for (let x = bx + 12; x < bx + bw - 18;) {
      const bw2 = 9 + r() * 8, bh = 40 + r() * 18;
      c.fillStyle = books[Math.floor(r() * books.length)]; c.fillRect(x, y0 + 60 - bh, bw2, bh);
      x += bw2 + 2;
    }
    c.fillStyle = css(shadeColor(WOOD, 0.15)); c.fillRect(bx + 6, y0 + 60, bw - 12, 6);
  }
  // the glowing floor
  lavaFloor(c, 0, 0, W, bottom + 10, 21);
  c.fillStyle = 'rgba(255,240,180,0.5)'; c.fillRect(0, 0, W, 4);
  roomCache = { key, cv };
  return cv;
}

export const COUCH_INTRO = sceneIntro({
  background: '#2a1430',
  dimColor: '22,10,26',
  scene(c, t, w, h, u, kit) {
    const land = w > h, d = Math.min(kit.dpr, 2);
    // world: 1280 units wide, y up from the floor; landscape shows it all, an upright phone follows the child
    const S = land ? Math.max(w / 1280, u * 1.15) : u * 1.08;
    const floorY = land ? h - 190 * u : h - 290 * u;
    const top = -floorY / S, bottom = (h - floorY) / S;
    // the child's place on the hops (and bouncing on the bed before the first)
    let x = 230, y = BED_Y, pose = 0, squash = 0;
    const bounce = (t0: number, t1: number, hgt: number) => { const p = seg(t, t0, t1); return Math.sin(Math.PI * p) * hgt; };
    if (t < HOPS[0].t0) {
      const b1 = bounce(0.25, 0.6, 50) + bounce(0.6, 1.0, 80);
      y = BED_Y - b1;
      const tl = (t > 0.55 && t < 0.65) || t > 0.92 ? 1 : 0;
      squash = tl * 0.8; pose = Math.min(1, b1 / 80) * 0.6;
    }
    for (const [i, hp] of HOPS.entries()) {
      if (t >= hp.t0 && t < hp.t1) {
        const p = (t - hp.t0) / (hp.t1 - hp.t0);
        x = lerp(hp.x0, hp.x1, p);
        y = lerp(hp.y0, hp.y1, p) - Math.sin(Math.PI * p) * hp.arc;
        pose = Math.sin(Math.PI * Math.min(1, p * 1.3));
      } else if (t >= hp.t1 && (i === HOPS.length - 1 || t < HOPS[i + 1].t0)) {
        x = hp.x1; y = hp.y1;
        const l = seg(t, hp.t1, hp.t1 + 0.18);
        squash = Math.sin(Math.PI * l) * 0.9;
        if (i < HOPS.length - 1) squash = Math.max(squash, seg(t, HOPS[i + 1].t0 - 0.12, HOPS[i + 1].t0) * 0.8);
        if (i === 0) y -= Math.sin(Math.PI * seg(t, hp.t1 + 0.05, hp.t1 + 0.17)) * 10; // the sofa's soft bounce
      }
    }
    const cheer = seg(t, CHEER, CHEER + 0.15);
    if (cheer > 0) { y -= Math.abs(Math.sin((t - CHEER) * 7)) * 22; pose = 0.3; }
    const span = Math.max(0, 1280 - w / S);
    const camX = span <= 0 ? -(w / S - 1280) / 2 : lerp(0, span, E.inOut(seg(x, 300, 1050)));
    const sx = (wx: number) => (wx - camX) * S, sy = (wy: number) => floorY + wy * S;
    // the room
    const rc = room(S * d, top, bottom);
    c.fillStyle = '#2a1430'; c.fillRect(-20, -20, w + 40, h + 40);
    c.drawImage(rc, sx(0), sy(top), rc.width / d, rc.height / d);
    // the hot floor's bubbles rising and popping
    const br = introRng(3);
    for (let k = 0; k < 26; k++) {
      const bx = br() * 1280, period = 0.9 + br() * 0.8, ph = br() * period;
      const p = ((t + ph) % period) / period;
      const rr = (4 + br() * 8) * (1 - Math.abs(p - 0.5)) * S;
      c.fillStyle = `rgba(255,230,140,${0.85 - p * 0.6})`;
      c.beginPath(); c.arc(sx(bx), sy(8 + (1 - p) * 30), rr, 0, Math.PI * 2); c.fill();
    }
    // a heat shimmer over the floor
    c.fillStyle = `rgba(255,150,60,${0.08 + 0.04 * Math.sin(t * 5)})`;
    c.fillRect(-20, sy(-40), w + 40, 40 * S);
    // the cookie on the sofa and the teddy in the air: taken with a pop
    const take = (ix: number, iy: number, at: number, draw: (x: number, y: number) => void) => {
      const p = seg(t, at, at + 0.2);
      if (p < 1) {
        const k = 1 + 0.4 * Math.sin(Math.PI * p);
        c.save(); c.globalAlpha = 1 - p; c.translate(sx(ix), sy(iy) - Math.sin(t * 3) * 6 * S); c.scale(k, k);
        draw(0, 0);
        c.restore();
      }
      const s = t - at;
      if (s > 0 && s < 0.7) {
        const q = introRng(Math.round(ix));
        for (let i = 0; i < 12; i++) {
          const a = q() * Math.PI * 2, v = (90 + q() * 160) * S, f = 1 - s / 0.7;
          c.fillStyle = i % 2 ? css(GOLD, f) : `rgba(255,255,255,${f})`;
          star(c, sx(ix) + Math.cos(a) * v * s, sy(iy) + Math.sin(a) * v * s, 8 * S * f + 2); c.fill();
        }
        c.strokeStyle = `rgba(255,240,180,${1 - s / 0.7})`; c.lineWidth = 4 * S;
        c.beginPath(); c.arc(sx(ix), sy(iy), (24 + s * 120) * S, 0, Math.PI * 2); c.stroke();
      }
    };
    take(COOKIE.x, COOKIE.y, COOKIE.at, (x0, y0) => cookie(c, x0, y0, 16 * S));
    take(TEDDY.x, TEDDY.y, TEDDY.at, (x0, y0) => {
      c.fillStyle = 'rgba(255,220,120,0.35)'; c.beginPath(); c.arc(x0, y0, 44 * S, 0, Math.PI * 2); c.fill();
      teddy(c, x0, y0, 26 * S);
    });
    // the child
    child(c, sx(x), sy(y), S * 1.5, pose, squash, cheer);
    // through the door: the warm light swells, stars and hearts burst
    if (cheer > 0) {
      const s = t - CHEER, q = introRng(17);
      const gl = c.createRadialGradient(sx(1125), sy(-150), 10 * S, sx(1125), sy(-150), 260 * S);
      gl.addColorStop(0, `rgba(255,236,170,${0.45 * cheer})`); gl.addColorStop(1, 'rgba(255,236,170,0)');
      c.fillStyle = gl; c.fillRect(sx(860), sy(-420), 560 * S, 420 * S);
      for (let i = 0; i < 18; i++) {
        const a = -Math.PI / 2 + (q() - 0.5) * 2.4, v = (120 + q() * 220) * S, life = 0.9 + q() * 0.5;
        if (s > life) continue;
        const f = 1 - s / life;
        const px = sx(1120) + Math.cos(a) * v * s, py = sy(LAND_Y - 60) + Math.sin(a) * v * s + 160 * S * s * s;
        c.fillStyle = i % 3 === 0 ? `rgba(240,106,60,${f})` : i % 3 === 1 ? css(GOLD, f) : `rgba(47,165,154,${f})`;
        star(c, px, py, 9 * S); c.fill();
      }
    }
  },
});
