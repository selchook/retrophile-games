// UFO Abduction's boot intro (src/core/intro-kit.ts `sceneIntro`): the farm at night under a big
// cream moon, cows grazing by the red barn. The lime saucer swoops in, wobbles to a stop over a
// cow and switches on its mint beam; the cow floats up giggling, spinning softly with sparkles and
// little hearts, and pops into the saucer in a flash; then the logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const INK = '#0f0b26', LIME = '#2fb86a', MINT = '125,255,176', MOON = '#fff0b8';
const LIGHTS = ['#7dffb0', '#ffd23f', '#ff6fb5'];
const BEAM_ON = 1.65, LIFT = [1.8, 2.75] as const, POP = 2.8;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** The saucer, side on, centred at (x, y), `s` px per unit (about 100 units wide). */
function saucer(c: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, tilt: number): void {
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s);
  c.lineWidth = 3; c.strokeStyle = INK;
  // the glass dome with its little green pilot
  c.fillStyle = 'rgba(160,240,255,0.6)';
  c.beginPath(); c.ellipse(0, -8, 24, 22, 0, Math.PI, Math.PI * 2); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#6fe07a'; c.beginPath(); c.ellipse(0, -14, 8, 9, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = INK; c.beginPath(); c.ellipse(-3, -15, 2.2, 3, 0, 0, Math.PI * 2); c.ellipse(3, -15, 2.2, 3, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.ellipse(-11, -20, 5, 8, -0.6, 0, Math.PI * 2); c.fill();
  // the hull: a lime disc, a silver rim, a darker belly
  const hull = c.createLinearGradient(0, -12, 0, 14);
  hull.addColorStop(0, '#b8f5a0'); hull.addColorStop(0.45, LIME); hull.addColorStop(1, '#13623a');
  c.fillStyle = hull; c.beginPath(); c.ellipse(0, 0, 50, 14, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#d9e3ea'; c.beginPath(); c.ellipse(0, -2, 46, 5, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#13623a'; c.beginPath(); c.ellipse(0, 11, 20, 5, 0, 0, Math.PI * 2); c.fill();
  // the running lights, chasing
  for (let i = -2; i <= 2; i++) {
    const on = (i + 2 + Math.floor(t * 8)) % 3;
    c.fillStyle = LIGHTS[on]; c.beginPath(); c.arc(i * 17, 6, 3.4, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(i * 17 - 1, 5, 1.2, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

/** A cartoon cow, side on, centred at (x, y), `s` px per unit (about 60 units long); `joy` closes its eyes in a happy smile. */
function cow(c: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, legs: number, joy: boolean, flip = 1): void {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s * flip, s);
  c.strokeStyle = INK; c.lineWidth = 2.6; c.lineJoin = 'round'; c.lineCap = 'round';
  // legs (dangling when floating)
  c.fillStyle = '#ffffff';
  for (const [lx, k] of [[-18, 1], [-8, -1], [10, 1], [19, -1]] as const) {
    c.save(); c.translate(lx, 8); c.rotate(legs * k * 0.35);
    c.beginPath(); c.roundRect(-3.5, 0, 7, 16, 3); c.fill(); c.stroke();
    c.fillStyle = INK; c.fillRect(-3.5, 12, 7, 4); c.fillStyle = '#ffffff';
    c.restore();
  }
  // tail
  c.beginPath(); c.moveTo(-27, -2); c.quadraticCurveTo(-36, 2 + legs * 6, -33, 12); c.stroke();
  // body with patches
  c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(0, 0, 28, 15, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.save(); c.beginPath(); c.ellipse(0, 0, 28, 15, 0, 0, Math.PI * 2); c.clip();
  c.fillStyle = INK; c.beginPath(); c.ellipse(-10, -5, 8, 6, 0.4, 0, Math.PI * 2); c.ellipse(12, 6, 7, 5, -0.3, 0, Math.PI * 2); c.fill();
  c.restore();
  // pink udder
  c.fillStyle = '#ffb3c8'; c.beginPath(); c.ellipse(4, 14, 6, 3.5, 0, 0, Math.PI * 2); c.fill();
  // head, horns, ear, snout
  c.save(); c.translate(29, -10);
  c.fillStyle = '#f3e6c8'; c.beginPath(); c.moveTo(-3, -9); c.lineTo(-6, -17); c.lineTo(1, -10); c.fill(); c.stroke();
  c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(-9, -5, 6, 3.2, -0.5, 0, Math.PI * 2); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(0, 0, 11, 11, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#ffb3c8'; c.beginPath(); c.ellipse(5, 5, 8, 5.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(3, 5, 1.3, 0, Math.PI * 2); c.arc(8, 5, 1.3, 0, Math.PI * 2); c.fill();
  if (joy) {
    // happy closed eyes and a giggle
    c.lineWidth = 2; c.beginPath(); c.arc(-1, -3, 2.6, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    c.beginPath(); c.arc(6, -4, 2.4, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    c.fillStyle = 'rgba(255,111,181,0.6)'; c.beginPath(); c.arc(-5, 2, 2.6, 0, Math.PI * 2); c.fill();
  } else {
    c.beginPath(); c.arc(-1, -3, 2, 0, Math.PI * 2); c.arc(6, -4, 2, 0, Math.PI * 2); c.fill();
  }
  c.restore();
  c.restore();
}

function heart(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x, y + r * 0.9);
  c.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.7, y - r * 1.2, x, y - r * 0.4);
  c.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.4, y - r * 0.1, x, y + r * 0.9);
  c.fill();
}

const sparkle = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
};

export const UFO_INTRO = sceneIntro({
  background: '#120e2e',
  dimColor: '10,7,28',
  scene(c, t, w, h, u) {
    const land = w > h, cx = w / 2;
    const ground = land ? h - 265 * u : h * 0.68;
    // the night sky: violet, stars that twinkle, the moon
    const sky = c.createLinearGradient(0, 0, 0, ground);
    sky.addColorStop(0, '#120e2e'); sky.addColorStop(0.7, '#2a1f63'); sky.addColorStop(1, '#4a3a8c');
    c.fillStyle = sky; c.fillRect(-20, -20, w + 40, h + 40);
    const r = introRng(3);
    for (let i = 0; i < 80; i++) {
      const x = r() * w, y = r() * ground * 0.85, z = (0.8 + r() * 1.6) * u;
      c.fillStyle = `rgba(255,255,255,${0.3 + 0.6 * Math.abs(Math.sin(t * (0.8 + r() * 2) + i))})`;
      c.fillRect(x, y, z, z);
    }
    const mx = land ? cx - 380 * u : cx - 170 * u, my = land ? 150 * u : h * 0.16, mr = (land ? 80 : 95) * u;
    const halo = c.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 2.6);
    halo.addColorStop(0, 'rgba(255,240,184,0.35)'); halo.addColorStop(1, 'rgba(255,240,184,0)');
    c.fillStyle = halo; c.fillRect(mx - mr * 3, my - mr * 3, mr * 6, mr * 6);
    c.fillStyle = MOON; c.beginPath(); c.arc(mx, my, mr, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#e8dca0';
    for (const [dx, dy, rr] of [[-0.3, -0.25, 0.2], [0.35, 0.3, 0.15], [0.25, -0.4, 0.09], [-0.2, 0.4, 0.11]]) { c.beginPath(); c.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, Math.PI * 2); c.fill(); }
    // hills, the barn, the fence, the grass
    c.fillStyle = '#1d3a2e';
    c.beginPath(); c.moveTo(-20, ground); c.quadraticCurveTo(w * 0.25, ground - 120 * u, w * 0.55, ground - 30 * u); c.quadraticCurveTo(w * 0.8, ground - 110 * u, w + 20, ground - 40 * u); c.lineTo(w + 20, ground); c.closePath(); c.fill();
    const bxx = land ? cx + 330 * u : cx + 190 * u, bw = 150 * u, bh = 120 * u;
    c.fillStyle = '#a8323a'; c.strokeStyle = INK; c.lineWidth = 3 * u;
    c.beginPath(); c.moveTo(bxx - bw / 2, ground); c.lineTo(bxx - bw / 2, ground - bh * 0.65); c.lineTo(bxx - bw * 0.3, ground - bh); c.lineTo(bxx + bw * 0.3, ground - bh); c.lineTo(bxx + bw / 2, ground - bh * 0.65); c.lineTo(bxx + bw / 2, ground); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = '#f3ead8'; c.lineWidth = 4 * u;
    c.strokeRect(bxx - bw * 0.22, ground - bh * 0.5, bw * 0.44, bh * 0.5);
    c.beginPath(); c.moveTo(bxx - bw * 0.22, ground - bh * 0.5); c.lineTo(bxx + bw * 0.22, ground); c.moveTo(bxx + bw * 0.22, ground - bh * 0.5); c.lineTo(bxx - bw * 0.22, ground); c.stroke();
    c.fillStyle = '#ffd23f'; c.fillRect(bxx - 12 * u, ground - bh * 0.85, 24 * u, 18 * u);
    c.fillStyle = '#5a3a22';
    for (let x = -10 * u; x < w; x += 46 * u) { if (Math.abs(x - bxx) < bw * 0.6) continue; c.fillRect(x, ground - 34 * u, 6 * u, 34 * u); }
    c.fillRect(-20, ground - 28 * u, w + 40, 4 * u); c.fillRect(-20, ground - 16 * u, w + 40, 4 * u);
    const gg = c.createLinearGradient(0, ground, 0, h);
    gg.addColorStop(0, '#2f7a3c'); gg.addColorStop(1, '#173d22');
    c.fillStyle = gg; c.fillRect(-20, ground, w + 40, h - ground + 20);
    c.fillStyle = '#3f9a4c';
    for (let x = 0; x < w; x += 14 * u) { c.beginPath(); c.moveTo(x, ground + 2); c.lineTo(x + 5 * u, ground - 8 * u); c.lineTo(x + 10 * u, ground + 2); c.fill(); }

    // the cows: the chosen one in the middle, two grazing friends
    const cs = (land ? 1.5 : 1.7) * u;
    const cowY = ground + (land ? 22 : 34) * u;
    const target = cx - (land ? 40 : 20) * u;
    const graze = (i: number) => Math.sin(t * 2 + i) * 0.04;
    cow(c, land ? cx - 300 * u : cx - 230 * u, cowY + (land ? 14 : 26) * u, cs * 0.9, graze(1), 0, false);
    cow(c, land ? cx + 220 * u : cx + 200 * u, cowY + (land ? 24 : 40) * u, cs * 0.95, graze(2), 0, false, -1);

    // the saucer: swoops in from the top right, wobbles to a stop over the cow, then bobs
    const hoverY = land ? ground - 300 * u : ground - 560 * u;
    const inP = E.out(seg(t, 0.6, 1.5));
    const sx = lerp(w + 160 * u, target, inP) + Math.sin(t * 2.4) * 6 * u;
    const sy = lerp(-120 * u, hoverY, E.inOut(seg(t, 0.6, 1.5))) + Math.sin(t * 3.1) * 5 * u;
    const tilt = (1 - inP) * -0.35 + Math.sin(t * 5) * 0.04 * (1 - seg(t, 1.5, 2));
    const ss = (land ? 2.3 : 2.6) * u;
    // the beam: a mint cone with rings rising through it
    const beam = E.out(seg(t, BEAM_ON, BEAM_ON + 0.2)) * (1 - 0.5 * seg(t, POP + 0.1, POP + 0.5));
    if (beam > 0) {
      const top = sy + 14 * ss, bot = cowY + 30 * u;
      const half0 = 18 * ss, half1 = 80 * u * (land ? 1 : 1.2);
      const g = c.createLinearGradient(0, top, 0, bot);
      g.addColorStop(0, `rgba(${MINT},${0.6 * beam})`); g.addColorStop(1, `rgba(${MINT},${0.15 * beam})`);
      c.fillStyle = g;
      c.beginPath(); c.moveTo(sx - half0, top); c.lineTo(sx + half0, top); c.lineTo(sx + half1, bot); c.lineTo(sx - half1, bot); c.closePath(); c.fill();
      c.strokeStyle = `rgba(230,255,240,${0.5 * beam})`; c.lineWidth = 3 * u;
      for (let i = 0; i < 4; i++) {
        const f = 1 - (((t * 0.9) + i / 4) % 1);
        const y = lerp(top, bot, f), half = lerp(half0, half1, f);
        c.beginPath(); c.ellipse(sx, y, half, half * 0.12, 0, 0, Math.PI * 2); c.stroke();
      }
      c.fillStyle = `rgba(${MINT},${0.25 * beam})`;
      c.beginPath(); c.ellipse(sx, bot, half1, 14 * u, 0, 0, Math.PI * 2); c.fill();
    }
    // the chosen cow: grazes, then floats up the beam spinning softly, giggling, and pops into the saucer
    const lp = seg(t, LIFT[0], LIFT[1]);
    if (t < POP) {
      const ease = lp * lp * (3 - 2 * lp);
      const y = lerp(cowY, sy + 30 * ss, ease) + (lp > 0 ? Math.sin(t * 9) * 4 * u : 0);
      const x = lerp(target, sx, ease);
      const k = cs * (1 - 0.45 * ease);
      cow(c, x, y, k, lp > 0 ? Math.sin(t * 4) * 0.5 * lp : graze(0), lp > 0 ? Math.sin(t * 14) : 0, lp > 0);
      // giggles: hearts and sparkles drifting off it
      if (lp > 0) {
        const rr = introRng(9);
        for (let i = 0; i < 8; i++) {
          const ph = ((t - LIFT[0]) * 1.4 + rr()) % 1;
          const hx = x + (rr() - 0.5) * 120 * u + Math.sin(t * 3 + i) * 10 * u, hy = y - ph * 90 * u;
          c.globalAlpha = Math.sin(ph * Math.PI);
          c.fillStyle = i % 2 ? '#ff6fb5' : '#ffffff';
          if (i % 2) heart(c, hx, hy, 7 * u); else sparkle(c, hx, hy, 7 * u);
        }
        c.globalAlpha = 1;
      }
    }
    saucer(c, sx, sy, ss, t, tilt);
    // the pop: a flash at the belly, a ring and a shower of sparkles
    const pp = seg(t, POP, POP + 0.5);
    if (pp > 0 && pp < 1) {
      c.fillStyle = `rgba(255,255,230,${0.8 * (1 - pp)})`;
      c.beginPath(); c.arc(sx, sy + 10 * ss, 30 * u + 60 * u * pp, 0, Math.PI * 2); c.fill();
      c.strokeStyle = `rgba(${MINT},${1 - pp})`; c.lineWidth = 5 * u;
      c.beginPath(); c.ellipse(sx, sy + 8 * ss, 60 * ss * (0.6 + pp), 16 * ss * (0.6 + pp), 0, 0, Math.PI * 2); c.stroke();
    }
    const b = t - POP;
    if (b > 0 && b < 1.5) {
      const rr = introRng(77);
      for (let i = 0; i < 24; i++) {
        const a = rr() * Math.PI * 2, v = (140 + rr() * 260) * u;
        c.fillStyle = [LIGHTS[0], LIGHTS[1], LIGHTS[2], '#ffffff'][i % 4];
        sparkle(c, sx + Math.cos(a) * v * b, sy + Math.sin(a) * v * b + 120 * u * b * b, 9 * u * (1 - b / 1.5));
      }
    }
  },
});
