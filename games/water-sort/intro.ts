// Water Sort's boot intro (src/core/intro-kit.ts `sceneIntro`): the night-blue lab bench with
// glass tubes of coloured water standing in a wooden rack, bubbles drifting up. One tube lifts,
// swings over its neighbour and pours its pink layer in a wobbling stream; the neighbour is now all
// pink, a cork pops onto it in a burst of sparkles and bubbles, and the tube drops back into place.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
// the game's liquids (art.ts LIQUIDS): red, blue, yellow, green, orange, purple, cyan, pink
const LIQ = ['#e8433a', '#3b6fe0', '#ffd83a', '#35b85a', '#ff8a1f', '#9b4fd8', '#45dcf2', '#ff6fc8'];
const PINK = 7;
const LIFT = [1.0, 1.3];            // the source tube lifts
const SWING = [1.3, 1.75];          // swings over its neighbour and tips
const POUR = [1.8, 2.45];           // the pink layer runs across
const CORK = [2.5, 2.72];           // the cork drops onto the finished tube
const BACK = [2.65, 3.1];           // the source goes back to its slot

// tube contents, bottom to top
const TUBES = [[3, 1, 3, 1], [2, 3, PINK], [PINK, PINK, PINK], [1, 0, 2, 0], [0, 5, 2]];
const SRC = 1, DST = 2;

const LH = 54, TW = 74, IW = 58, NECK = 30;
const TH = 4 * LH + NECK + 10;

function glassPath(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.beginPath(); c.roundRect(-w / 2, 0, w, h, [6, 6, w / 2, w / 2]);
}

/** A tube, its mouth's middle at (0, 0) going down: glass, the layers (the top one `drain` short or `extra` long), a shine. */
function tube(c: CanvasRenderingContext2D, s: number, layers: number[], drain: number, extra: number, glow: number): void {
  const w = TW * s, h = TH * s, iw = IW * s;
  // the glass's back
  c.fillStyle = 'rgba(255,255,255,0.06)'; glassPath(c, w, h); c.fill();
  // the liquid, clipped to the inside of the glass
  c.save();
  c.translate(0, 4 * s);
  glassPath(c, iw, h - 8 * s); c.clip();
  let y = h - 8 * s;
  layers.forEach((v, i) => {
    let amt = 1;
    if (i === layers.length - 1) amt = Math.max(0, 1 - drain);
    const hh = amt * LH * s;
    c.fillStyle = LIQ[v]; c.fillRect(-iw / 2, y - hh, iw, hh + 1);
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(-iw / 2, y - hh, iw, Math.min(6 * s, hh));
    y -= hh;
  });
  if (extra > 0) {
    const hh = extra * LH * s;
    c.fillStyle = LIQ[PINK]; c.fillRect(-iw / 2, y - hh, iw, hh + 1);
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(-iw / 2, y - hh, iw, Math.min(6 * s, hh));
  }
  c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(-iw / 2 + 8 * s, NECK * s, 7 * s, h - NECK * s - 26 * s);
  c.restore();
  if (glow > 0) {
    c.strokeStyle = `rgba(255,140,210,${0.7 * glow})`; c.lineWidth = 12 * s;
    glassPath(c, w + 6 * s, h + 4 * s); c.stroke();
  }
  // the glass's rim and the lip
  c.strokeStyle = 'rgba(216,244,255,0.85)'; c.lineWidth = 5 * s;
  glassPath(c, w, h); c.stroke();
  c.fillStyle = 'rgba(216,244,255,0.9)';
  c.beginPath(); c.roundRect(-w / 2 - 6 * s, -6 * s, w + 12 * s, 12 * s, 5 * s); c.fill();
}

export const WATERSORT_INTRO = sceneIntro({
  background: '#0a0818',
  dimColor: '8,6,22',
  scene(c, t, w, h, u) {
    const tall = h > w * 1.4;
    const n = tall ? 4 : 5;
    const s = (tall ? 1.36 : 1.25) * u;
    const cx = w / 2;
    // the room: night-blue gradient, a cyan glow behind the tubes, bubbles drifting up
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1b1640'); bg.addColorStop(1, '#0a0818');
    c.fillStyle = bg; c.fillRect(-20, -20, w + 40, h + 40);
    const topY = tall ? h * 0.4 : h * 0.29;
    const gl = c.createRadialGradient(cx, topY + TH * s * 0.5, 20 * u, cx, topY + TH * s * 0.5, Math.max(w, h) * 0.5);
    gl.addColorStop(0, 'rgba(62,230,255,0.18)'); gl.addColorStop(1, 'rgba(62,230,255,0)');
    c.fillStyle = gl; c.fillRect(0, 0, w, h);
    const br = introRng(5);
    const bubCols = ['rgba(62,230,255,', 'rgba(255,79,163,', 'rgba(255,210,63,'];
    for (let i = 0; i < 30; i++) {
      const x = br() * w + Math.sin(t * 1.3 + i) * 10 * u, sp = 30 + br() * 50;
      const y = h + 20 * u - ((br() * h + t * sp * u) % (h + 40 * u));
      const r = (2 + br() * 6) * u;
      c.strokeStyle = bubCols[i % 3] + '0.35)'; c.lineWidth = 1.5 * u;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
    }

    const gap = 130 * s;
    const slot = (i: number) => ({ x: cx + (i - (n - 1) / 2) * gap, y: topY });
    const rackY = topY + TH * s * 0.62;
    // the rack's back rail
    c.fillStyle = '#5a3418';
    c.beginPath(); c.roundRect(cx - (n * gap) / 2 - 10 * s, rackY - 8 * s, n * gap + 20 * s, 16 * s, 6 * s); c.fill();

    // pour progress
    const drain = E.inOut(seg(t, POUR[0], POUR[1]));
    const done = t >= POUR[1];
    const glow = done ? 1 - seg(t, CORK[1], CORK[1] + 1.2) * 0.6 : 0;
    // every tube but the source in its slot (the finished one bounces as the cork lands)
    for (let i = 0; i < n; i++) {
      if (i === SRC) continue;
      const p = slot(i);
      const bounce = i === DST ? Math.sin(seg(t, CORK[1], CORK[1] + 0.3) * Math.PI) * -10 * s : 0;
      c.save(); c.translate(p.x, p.y + bounce);
      tube(c, s, TUBES[i], 0, i === DST ? drain : 0, i === DST ? glow : 0);
      c.restore();
    }
    // the source: lifts, swings over and tips, pours, then goes back
    const home = slot(SRC), dst = slot(DST);
    const lift = E.out(seg(t, LIFT[0], LIFT[1]));
    const sw = E.inOut(seg(t, SWING[0], SWING[1]));
    const back = E.inOut(seg(t, BACK[0], BACK[1]));
    const pourAt = { x: dst.x - 22 * s, y: dst.y - 64 * s };
    const ang = 1.92;
    let sx = lerp(home.x, pourAt.x, sw), sy = lerp(home.y - 40 * s * lift, pourAt.y, sw);
    let rot = ang * sw;
    sx = lerp(sx, home.x, back); sy = lerp(sy, home.y, back); rot = lerp(rot, 0, back);
    // the stream: from the source's mouth down into the finished tube
    const streamOn = t > POUR[0] - 0.05 && t < POUR[1] + 0.05;
    if (streamOn) {
      const surf = dst.y + (TH - 8 - (3 + drain) * LH) * s + 4 * s;
      const sw2 = 8 * s * (1 - seg(t, POUR[1] - 0.15, POUR[1] + 0.05)) + 2 * s;
      c.fillStyle = LIQ[PINK];
      c.beginPath(); c.roundRect(pourAt.x + 14 * s + Math.sin(t * 30) * 1.2 * s - sw2 / 2, pourAt.y + 4 * s, sw2, surf - pourAt.y - 4 * s, sw2 / 2); c.fill();
      // a splash at the surface
      const r = introRng(Math.floor(t * 20));
      for (let i = 0; i < 4; i++) {
        c.fillStyle = 'rgba(255,170,220,0.8)';
        c.beginPath(); c.arc(pourAt.x + 14 * s + (r() - 0.5) * 30 * s, surf - r() * 14 * s, (2 + r() * 3) * s, 0, Math.PI * 2); c.fill();
      }
    }
    c.save(); c.translate(sx, sy); c.rotate(rot);
    tube(c, s, TUBES[SRC], drain, 0, 0);
    c.restore();
    // the rack's front plank over the tubes' feet
    const pg = c.createLinearGradient(0, rackY + TH * s * 0.3, 0, rackY + TH * s * 0.3 + 30 * s);
    pg.addColorStop(0, '#c98b4f'); pg.addColorStop(1, '#7b4a22');
    c.fillStyle = pg;
    c.beginPath(); c.roundRect(cx - (n * gap) / 2 - 20 * s, topY + TH * s - 26 * s, n * gap + 40 * s, 34 * s, 8 * s); c.fill();
    c.strokeStyle = 'rgba(255,230,190,0.45)'; c.lineWidth = 2 * s;
    c.beginPath(); c.moveTo(cx - (n * gap) / 2 - 10 * s, topY + TH * s - 22 * s); c.lineTo(cx + (n * gap) / 2 + 10 * s, topY + TH * s - 22 * s); c.stroke();

    // the cork: drops onto the finished tube and pops into place
    if (t > CORK[0]) {
      const k = E.out(seg(t, CORK[0], CORK[1]));
      const y = lerp(dst.y - 160 * s, dst.y - 4 * s, k) + Math.sin(seg(t, CORK[1], CORK[1] + 0.3) * Math.PI) * -10 * s;
      c.fillStyle = '#b07a42';
      c.beginPath(); c.roundRect(dst.x - 26 * s, y - 26 * s, 52 * s, 30 * s, 6 * s); c.fill();
      c.fillStyle = '#d8a46a'; c.fillRect(dst.x - 22 * s, y - 22 * s, 44 * s, 5 * s);
      c.fillStyle = 'rgba(90,50,20,0.5)';
      for (const [dx, dy] of [[-10, -10], [8, -6], [0, -14], [14, -14]]) { c.beginPath(); c.arc(dx * s + dst.x, dy * s + y, 2 * s, 0, Math.PI * 2); c.fill(); }
    }
    // the burst: sparkles, pink bubbles and a ring of light
    const b = t - CORK[1];
    if (b > 0 && b < 1.4) {
      const ring = seg(t, CORK[1], CORK[1] + 0.5);
      if (ring < 1) {
        c.strokeStyle = `rgba(255,200,235,${1 - ring})`; c.lineWidth = 5 * s * (1 - ring);
        c.beginPath(); c.arc(dst.x, dst.y + TH * s * 0.4, (40 + 160 * E.out(ring)) * s, 0, Math.PI * 2); c.stroke();
      }
      const r = introRng(31);
      for (let i = 0; i < 22; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.6, v = (140 + r() * 260) * s;
        const x = dst.x + Math.cos(a) * v * b, y = dst.y - 10 * s + Math.sin(a) * v * b + 240 * s * b * b;
        const life = 0.9 + r() * 0.5;
        if (b > life) continue;
        const al = 1 - b / life;
        if (i % 3 === 0) {
          c.strokeStyle = `rgba(255,170,220,${al})`; c.lineWidth = 2 * s;
          c.beginPath(); c.arc(x, y, (4 + r() * 6) * s, 0, Math.PI * 2); c.stroke();
        } else {
          const sz = (4 + r() * 5) * s;
          c.fillStyle = i % 3 === 1 ? `rgba(255,230,140,${al})` : `rgba(255,255,255,${al})`;
          c.beginPath(); c.moveTo(x, y - sz * 2); c.lineTo(x + sz * 0.5, y); c.lineTo(x, y + sz * 2); c.lineTo(x - sz * 0.5, y); c.closePath(); c.fill();
          c.beginPath(); c.moveTo(x - sz * 2, y); c.lineTo(x, y + sz * 0.5); c.lineTo(x + sz * 2, y); c.lineTo(x, y - sz * 0.5); c.closePath(); c.fill();
        }
      }
    }
  },
});
