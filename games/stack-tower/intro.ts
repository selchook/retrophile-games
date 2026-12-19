// Stack Tower's boot intro (src/core/intro-kit.ts `sceneIntro`): the rainbow tower on its grass under
// a sunset sky. A block slides over the top and drops a little off, so its overhang is sliced away and
// tumbles down; the camera climbs, the next block lands perfectly in a white ring of sparkles; then
// the logo lands while the next block keeps sliding.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const TAU = Math.PI * 2;
const BH = 56, W0 = 380, LIM = 330;
/** The two drops: when the block starts sliding, from which side, how fast, when it lands. */
const A = { t0: 0.95, side: 1, w: 1.52, drop: 1.8 };
const B = { t0: 2.15, side: -1, w: 2.73, drop: 2.72 };
const C = { t0: 3.2, side: 1, w: 2.2 };
const FALL = 0.12;
const AX = LIM * Math.cos(A.w * (A.drop - A.t0));               // where the first block drops (a little off)
const KEEP_R = W0 / 2;
const A_W = KEEP_R - (AX - W0 / 2), A_C = (AX - W0 / 2 + KEEP_R) / 2; // the part that stays
const BX = A_C;                                                   // the perfect drop
const B_END = -LIM * Math.cos(B.w * (B.drop - B.t0));             // where the plain slide would be at the drop

/** The game's floor colours: a slow hue walk, so the tower is a rainbow. */
function blockColor(n: number): [number, number, number] {
  const hh = ((0.02 + n * 0.031) % 1) * 6, s = 0.62, v = 0.96;
  const i = Math.floor(hh), f = hh - i, p = v * (1 - s), q = v * (1 - s * f), r = v * (1 - s * (1 - f));
  const rgb = [[v, r, p], [q, v, p], [p, v, r], [p, q, v], [r, p, v], [v, p, q]][i % 6];
  return [rgb[0] * 255, rgb[1] * 255, rgb[2] * 255];
}
const shade = (c: [number, number, number], k: number): string => {
  const f = (x: number) => Math.round(k >= 0 ? x + (255 - x) * k : x * (1 + k));
  return `rgb(${f(c[0])},${f(c[1])},${f(c[2])})`;
};

/** One block, w x h with its top-left at (x, y): a dark frame, the face, a light band on top and a dark one below. */
function brick(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: [number, number, number], flash = 0): void {
  const f = Math.max(2, h * 0.08), band = Math.max(2, h * 0.15);
  c.fillStyle = shade(col, -0.42); c.beginPath(); c.roundRect(x, y, w, h, h * 0.06); c.fill();
  c.fillStyle = shade(col, 0); c.fillRect(x + f, y + f, w - f * 2, h - f * 2);
  c.fillStyle = shade(col, 0.22); c.fillRect(x + f, y + f, w - f * 2, band);
  c.fillStyle = shade(col, -0.22); c.fillRect(x + f, y + h - f - band, w - f * 2, band);
  if (flash > 0) { c.fillStyle = `rgba(255,255,255,${flash})`; c.fillRect(x, y, w, h); }
}

function cloud(c: CanvasRenderingContext2D, x: number, y: number, s: number, a: number): void {
  c.fillStyle = `rgba(255,255,255,${a})`;
  for (const [dx, dy, r] of [[-0.6, 0.15, 0.45], [0, -0.1, 0.6], [0.6, 0.15, 0.42]] as const) {
    c.beginPath(); c.ellipse(x + dx * s, y + dy * s, r * s * 1.2, r * s * 0.75, 0, 0, TAU); c.fill();
  }
}

function twinkle(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  c.fillStyle = `rgba(255,255,255,${a})`;
  c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
}

let skyCache: { key: string; cv: HTMLCanvasElement } | null = null;
/** The sky, sunset pink and lilac above, day blue near the ground (cached per size). */
function sky(w: number, h: number): HTMLCanvasElement {
  const key = `${w}x${h}`;
  if (skyCache?.key === key) return skyCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#4a2f86'); g.addColorStop(0.3, '#e98aa6'); g.addColorStop(0.62, '#9d92ee'); g.addColorStop(1, '#7ec8f5');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const sun = c.createRadialGradient(w * 0.78, h * 0.3, 0, w * 0.78, h * 0.3, Math.max(w, h) * 0.35);
  sun.addColorStop(0, 'rgba(255,230,180,0.5)'); sun.addColorStop(1, 'rgba(255,230,180,0)');
  c.fillStyle = sun; c.fillRect(0, 0, w, h);
  skyCache = { key, cv };
  return cv;
}

export const TOWER_INTRO = sceneIntro({
  background: '#2a1d5a',
  dimColor: '22,16,44',
  scene(c, t, w, h, u) {
    const land = w > h;
    c.drawImage(sky(w, h), 0, 0, w, h);
    const k = land ? u * 0.82 : u;
    const floors = land ? 4 : 8;                      // the tower already built
    const cx = w / 2;
    // the camera climbs a floor after each drop
    const cam = (E.inOut(seg(t, A.drop + 0.15, A.drop + 0.5)) + E.inOut(seg(t, B.drop + 0.18, B.drop + 0.55))) * BH * k;
    const groundY = (land ? h * 0.86 : h * 0.8) + cam;
    const floorY = (i: number) => groundY - BH * k * (i + 2);   // top edge of floor i (0 = the first above the plinth)

    // clouds drifting by, a little parallax with the climb
    const cr = introRng(9);
    for (let i = 0; i < 6; i++) {
      const s = (50 + cr() * 60) * u, y = cr() * h * 0.7 + cam * 0.4, sp = (8 + cr() * 14) * u;
      const x = ((cr() * (w + 300 * u) + t * sp) % (w + 300 * u)) - 150 * u;
      cloud(c, x, y, s, 0.55 + cr() * 0.25);
    }
    // a few early stars high up
    for (let i = 0; i < 18; i++) twinkle(c, cr() * w, cr() * h * 0.25 + cam * 0.3, (2 + cr() * 3) * u, 0.3 + 0.3 * Math.sin(t * 3 + i));

    // the ground and the plinth
    c.fillStyle = '#2f6b3a'; c.fillRect(-10, groundY, w + 20, h - groundY + 400 * u);
    c.fillStyle = '#4caf50'; c.fillRect(-10, groundY - 5 * k, w + 20, 10 * k);
    brick(c, cx - (W0 + 40) * k / 2, groundY - BH * k, (W0 + 40) * k, BH * k, [75, 75, 92]);
    // the tower so far
    for (let i = 0; i < floors; i++) brick(c, cx - W0 / 2 * k, floorY(i), W0 * k, BH * k, blockColor(i));
    const nA = floors, nB = floors + 1, nC = floors + 2;
    // the first new block: slides, drops a little off; the overhang is cut
    const slideX = (o: { t0: number; side: number; w: number }, tt: number) => o.side * LIM * Math.cos(o.w * Math.max(0, tt - o.t0));
    const hover = BH * 0.7;
    if (t >= A.t0 - 0.2) {
      const appear = E.out(seg(t, A.t0 - 0.2, A.t0));
      if (t < A.drop + FALL) {
        const x = t < A.drop ? slideX(A, t) : AX, fall = seg(t, A.drop, A.drop + FALL);
        const y = floorY(nA) - hover * k * (1 - fall * fall);
        c.globalAlpha = appear;
        brick(c, cx + (x - W0 / 2) * k, y, W0 * k, BH * k, blockColor(nA));
        c.globalAlpha = 1;
      } else {
        const fl = 1 - seg(t, A.drop + FALL, A.drop + FALL + 0.25);
        brick(c, cx + (A_C - A_W / 2) * k, floorY(nA), A_W * k, BH * k, blockColor(nA), fl * 0.7);
        // the slice: tumbling off to the right and down past the tower
        const q = t - A.drop - FALL;
        const sw = W0 - A_W;
        const sx = cx + (KEEP_R + sw / 2) * k + q * 120 * u, sy = floorY(nA) + BH * k / 2 + 900 * u * q * q;
        if (sy < h + 100 * u) {
          c.save();
          c.translate(sx, sy); c.rotate(q * 3.2);
          brick(c, -sw * k / 2, -BH * k / 2, sw * k, BH * k, blockColor(nA));
          c.restore();
        }
        // sparks at the cut edge
        const sp = seg(q, 0, 0.5);
        if (sp < 1) {
          const r = introRng(71), ex = cx + KEEP_R * k, ey = floorY(nA) + BH * k / 2;
          for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + (r() - 0.3) * 2.4, d = (20 + r() * 70) * u * E.out(sp);
            c.fillStyle = `rgba(255,240,200,${1 - sp})`;
            c.fillRect(ex + Math.cos(a) * d, ey + Math.sin(a) * d, 4 * u, 4 * u);
          }
        }
      }
    }
    // the second: in from the other side, a perfect drop
    if (t >= B.t0 - 0.2) {
      const appear = E.out(seg(t, B.t0 - 0.2, B.t0));
      if (t < B.drop + FALL) {
        // the slide, shifted so it ends right over the top
        const x = BX + slideX(B, Math.min(t, B.drop)) - B_END;
        const fall = seg(t, B.drop, B.drop + FALL);
        const y = floorY(nB) - hover * k * (1 - fall * fall);
        c.globalAlpha = appear;
        brick(c, cx + (x - A_W / 2) * k, y, A_W * k, BH * k, blockColor(nB));
        c.globalAlpha = 1;
      } else {
        const p = seg(t, B.drop + FALL, B.drop + FALL + 0.3);
        const sq = Math.sin(p * Math.PI) * 0.06;
        c.save();
        c.translate(cx + BX * k, floorY(nB) + BH * k);
        c.scale(1 + sq, 1 - sq);
        brick(c, -A_W * k / 2, -BH * k, A_W * k, BH * k, blockColor(nB), (1 - p) * 0.8);
        c.restore();
        // the perfect ring and its sparkles
        const rp = seg(t, B.drop + FALL, B.drop + FALL + 0.6);
        if (rp < 1) {
          const gw = (A_W + 60 * rp * 2) * k, gh = (BH + 60 * rp) * k;
          c.strokeStyle = `rgba(255,255,255,${1 - rp})`; c.lineWidth = 5 * u * (1 - rp) + 1;
          c.beginPath(); c.roundRect(cx + BX * k - gw / 2, floorY(nB) + BH * k / 2 - gh / 2, gw, gh, 10 * u); c.stroke();
          const r = introRng(5);
          for (let i = 0; i < 12; i++) {
            const a = r() * TAU, d = (A_W * 0.4 + r() * 90) * k * E.out(rp);
            twinkle(c, cx + BX * k + Math.cos(a) * d, floorY(nB) + BH * k / 2 + Math.sin(a) * d * 0.5, (6 + r() * 8) * u * (1 - rp), 1 - rp);
          }
        }
      }
    }
    // the next block keeps sliding (behind the logo)
    if (t >= C.t0 - 0.2) {
      c.globalAlpha = E.out(seg(t, C.t0 - 0.2, C.t0));
      brick(c, cx + (slideX(C, t) - A_W / 2) * k, floorY(nC) - hover * k, A_W * k, BH * k, blockColor(nC));
      c.globalAlpha = 1;
    }
  },
});
