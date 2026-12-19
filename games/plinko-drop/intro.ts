// Peg Drop's boot intro (src/core/intro-kit.ts `sceneIntro`): the prize-show peg board under the
// studio lights, marquee bulbs chasing round its glass. The dropper slides over, wiggles and lets a
// gold ball go; it zigzags down the pegs, each one flashing as it is hit, and drops into the red
// jackpot pocket, which bursts in gold coins and stars. Canvas only, in the theme's neon colours.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const ROWS = 8;
/** The ball's way down: +1 right, -1 left at each row's peg (sums to 0: the middle pocket). */
const PATH = [1, -1, -1, 1, -1, 1, 1, -1];
const DROP = 1.1, STEP = 0.165, POCKET_FALL = 0.2;
const HIT0 = DROP + 0.2;                                  // the first peg
const LAND = HIT0 + ROWS * STEP + POCKET_FALL;            // into the pocket (~2.8 s)
/** The pockets left to right (the game's colours), the jackpot in the middle. */
const POCKETS = ['#2b6cb0', '#2f855a', '#b7791f', '#e53e3e', '#b7791f', '#2f855a', '#2b6cb0'];

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

// small sprites painted once per size (device px)
const cache = new Map<string, HTMLCanvasElement>();
function cached(key: string, size: number, paint: (c: CanvasRenderingContext2D, s: number) => void): HTMLCanvasElement {
  const k = `${key}|${Math.round(size)}`;
  let cv = cache.get(k);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = cv.height = Math.max(2, Math.ceil(size));
    paint(cv.getContext('2d')!, cv.width);
    cache.set(k, cv);
  }
  return cv;
}
/** A glossy chrome-violet peg (sprite: the peg fills a quarter of it, room for its glow). */
const pegSprite = (r: number) => cached('peg', r * 2.4, (c, s) => {
  const x = s / 2, rr = s / 2.4;
  const g = c.createRadialGradient(x - rr * 0.35, x - rr * 0.4, rr * 0.1, x, x, rr);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#cfc6ff'); g.addColorStop(1, '#6d5cc4');
  c.fillStyle = g; c.beginPath(); c.arc(x, x, rr, 0, Math.PI * 2); c.fill();
});
/** The gold ball with its soft glow. */
const ballSprite = (r: number) => cached('ball', r * 3.2, (c, s) => {
  const x = s / 2, rr = s / 3.2;
  const halo = c.createRadialGradient(x, x, rr * 0.5, x, x, s / 2);
  halo.addColorStop(0, 'rgba(255,210,63,0.6)'); halo.addColorStop(1, 'rgba(255,210,63,0)');
  c.fillStyle = halo; c.fillRect(0, 0, s, s);
  const g = c.createRadialGradient(x - rr * 0.35, x - rr * 0.4, rr * 0.1, x, x, rr);
  g.addColorStop(0, '#fffbe0'); g.addColorStop(0.45, '#ffd23f'); g.addColorStop(1, '#b7791f');
  c.fillStyle = g; c.beginPath(); c.arc(x, x, rr, 0, Math.PI * 2); c.fill();
});
/** A marquee bulb, lit or dim, in one of three colours. */
const bulbSprite = (r: number, col: string, lit: boolean) => cached(`bulb${col}${lit}`, r * 5.2, (c, s) => {
  const x = s / 2, rr = s / 5.2;
  if (lit) {
    const g = c.createRadialGradient(x, x, 0, x, x, s / 2);
    g.addColorStop(0, col + '90'); g.addColorStop(1, col + '00');
    c.fillStyle = g; c.fillRect(0, 0, s, s);
  }
  const b = c.createRadialGradient(x - rr * 0.3, x - rr * 0.35, rr * 0.1, x, x, rr);
  b.addColorStop(0, lit ? '#ffffff' : '#8a7aa0'); b.addColorStop(0.45, lit ? col : '#4a3f66'); b.addColorStop(1, '#2a2040');
  c.fillStyle = b; c.beginPath(); c.arc(x, x, rr, 0, Math.PI * 2); c.fill();
});

function starPath(c: CanvasRenderingContext2D, x: number, y: number, ro: number, ri: number, rot = 0): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + rot + (i * Math.PI) / 5, r = i % 2 ? ri : ro; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  c.closePath();
}

export const PLINKO_INTRO = sceneIntro({
  background: '#0c0820',
  dimColor: '7,5,26',
  scene(c, t, w, h, u, kit) {
    const land = w > h, d = kit.dpr;
    // the studio: a deep violet night, two spotlight beams sweeping slowly
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1d1442'); bg.addColorStop(1, '#07051a');
    c.fillStyle = bg; c.fillRect(-20, -20, w + 40, h + 40);
    for (const [k, col] of [[-1, '255,79,163'], [1, '62,230,255']] as const) {
      const a = k * (0.35 + 0.12 * Math.sin(t * 0.9 + k));
      const ox = w / 2 + k * w * 0.42, oy = -20 * u, len = h * 1.3;
      const g = c.createLinearGradient(ox, oy, ox - Math.sin(a) * len, len);
      g.addColorStop(0, `rgba(${col},0.16)`); g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g;
      c.beginPath(); c.moveTo(ox, oy);
      c.lineTo(ox - Math.sin(a - 0.12) * len, oy + Math.cos(a - 0.12) * len);
      c.lineTo(ox - Math.sin(a + 0.12) * len, oy + Math.cos(a + 0.12) * len);
      c.closePath(); c.fill();
    }
    // the board's glass: sized to its pegs and centred above the foot of the screen
    const pw = land ? Math.min(w * 0.5, 600 * u) : Math.min(w * 0.94, 680 * u);
    const cx = w / 2, x0 = cx - pw / 2;
    const rTop = land ? 26 * u : 70 * u, rBot = land ? h - 178 * u : h - 210 * u;
    const head = 120 * u, pocketH = 64 * u, foot = 18 * u;
    const spW = (pw - 50 * u) / (ROWS + 2);
    const spH = (rBot - rTop - head - pocketH - foot) / ((ROWS - 1) * 0.9 + 1.1);
    const sp = Math.min(spW, spH), rowH = sp * 0.9;
    const panelH = head + (ROWS - 1) * rowH + sp * 1.1 + pocketH + foot;
    const top = (rTop + rBot) / 2 - panelH / 2, bot = top + panelH;
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.beginPath(); c.roundRect(x0 + 8 * u, top + 12 * u, pw, bot - top, 26 * u); c.fill();
    const glass = c.createLinearGradient(0, top, 0, bot);
    glass.addColorStop(0, '#241a54'); glass.addColorStop(1, '#100b2a');
    c.fillStyle = glass; c.beginPath(); c.roundRect(x0, top, pw, bot - top, 26 * u); c.fill();
    c.strokeStyle = 'rgba(139,92,255,0.35)'; c.lineWidth = 14 * u;
    c.beginPath(); c.roundRect(x0, top, pw, bot - top, 26 * u); c.stroke();
    c.strokeStyle = '#8b5cff'; c.lineWidth = 4 * u;
    c.beginPath(); c.roundRect(x0, top, pw, bot - top, 26 * u); c.stroke();
    // marquee bulbs chasing round the glass (faster after the jackpot)
    const won = t >= LAND;
    const br = 5.5 * u, gapB = 34 * u, per = 2 * (pw + (bot - top));
    const n = Math.floor(per / gapB), chase = won ? t * 18 : t * 6;
    const bcol = ['#ff4fa3', '#ffd23f', '#ffffff'];
    for (let i = 0; i < n; i++) {
      let s = (i / n) * per, bx: number, by: number;
      if (s < pw) { bx = x0 + s; by = top; } else if ((s -= pw) < bot - top) { bx = x0 + pw; by = top + s; }
      else if ((s -= bot - top) < pw) { bx = x0 + pw - s; by = bot; } else { s -= pw; bx = x0; by = bot - s; }
      const lit = (Math.floor(chase) + i) % 3 !== 0;
      const sp = bulbSprite(br * d, bcol[i % 3], lit), k = sp.width / d;
      c.drawImage(sp, bx - k / 2, by - k / 2, k, k);
    }
    // the pegs: a triangle widening down the glass
    const pocketY = bot - foot - pocketH;
    const pegTop = top + head;
    const pr = sp * 0.16, ballR = sp * 0.27;
    const pegX = (r: number, k: number) => cx + (k - (r + 2) / 2) * sp, pegY = (r: number) => pegTop + r * rowH;
    // which peg the ball hits in each row and when
    const hits: Array<[number, number, number]> = []; // x, y, time
    let off = 0;
    for (let r = 0; r < ROWS; r++) {
      hits.push([cx + off * sp / 2, pegY(r), HIT0 + r * STEP]);
      off += PATH[r];
    }
    const pegSp = pegSprite(pr * d), pk = pegSp.width / d;
    for (let r = 0; r < ROWS; r++) for (let k = 0; k <= r + 2; k++) {
      const x = pegX(r, k), y = pegY(r);
      const hit = hits[r], fl = Math.abs(x - hit[0]) < 1 ? seg(t, hit[2], hit[2] + 0.3) : 0;
      if (fl > 0 && fl < 1) {
        c.fillStyle = `rgba(255,236,150,${0.7 * (1 - fl)})`;
        c.beginPath(); c.arc(x, y, pr * (1.6 + fl * 2.2), 0, Math.PI * 2); c.fill();
      }
      const s = fl > 0 && fl < 1 ? 1 + 0.5 * Math.sin(Math.PI * fl) : 1;
      c.drawImage(pegSp, x - pk * s / 2, y - pk * s / 2, pk * s, pk * s);
    }
    // the pockets along the foot of the glass, dividers between them
    const pn = POCKETS.length, pwk = Math.min(sp, (pw - 40 * u) / pn);
    for (let i = 0; i < pn; i++) {
      const px = cx + (i - (pn - 1) / 2) * pwk;
      const jack = i === (pn - 1) / 2;
      const glow = jack && won ? 0.5 + 0.5 * Math.sin((t - LAND) * 16) : 0;
      c.fillStyle = POCKETS[i];
      c.beginPath(); c.roundRect(px - pwk / 2 + 3 * u, pocketY, pwk - 6 * u, pocketH, 8 * u); c.fill();
      c.fillStyle = `rgba(255,255,255,${0.12 + glow * 0.5})`;
      c.beginPath(); c.roundRect(px - pwk / 2 + 6 * u, pocketY + 4 * u, pwk - 12 * u, pocketH * 0.35, 6 * u); c.fill();
      if (jack) { // a gold star marks the jackpot
        c.fillStyle = '#ffe066'; starPath(c, px, pocketY + pocketH * 0.62, pocketH * 0.24 * (1 + glow * 0.3), pocketH * 0.1); c.fill();
      }
    }
    // the dropper: slides over from the side, wiggles, lets go
    const dy = top + 50 * u;
    const dx = lerp(cx - pw * 0.3, cx, E.outBack(seg(t, 0.45, 0.95))) + Math.sin(Math.PI * 4 * seg(t, 0.95, DROP)) * 6 * u;
    c.fillStyle = '#ffd23f';
    c.beginPath(); c.roundRect(dx - 34 * u, dy - 40 * u, 68 * u, 16 * u, 6 * u); c.fill();
    c.fillStyle = '#b7791f';
    c.beginPath(); c.moveTo(dx - 26 * u, dy - 24 * u); c.lineTo(dx + 26 * u, dy - 24 * u); c.lineTo(dx + 12 * u, dy - 6 * u); c.lineTo(dx - 12 * u, dy - 6 * u); c.closePath(); c.fill();
    // the ball: in the dropper, falling to the first peg, bouncing peg to peg, into the pocket
    let bx = dx, by = dy - 8 * u;
    if (t >= DROP) {
      if (t < HIT0) {
        const p = seg(t, DROP, HIT0);
        bx = cx; by = lerp(dy - 8 * u, hits[0][1] - pr - ballR, p * p);
      } else if (t < LAND - POCKET_FALL) {
        const r = Math.min(ROWS - 1, Math.floor((t - HIT0) / STEP)), p = (t - HIT0 - r * STEP) / STEP;
        const [hx, hy] = hits[r];
        const nx = r < ROWS - 1 ? hits[r + 1][0] : hx + PATH[r] * sp / 2;
        const ny = (r < ROWS - 1 ? hits[r + 1][1] : hy + rowH) - pr - ballR;
        bx = lerp(hx, nx, p);
        by = lerp(hy - pr - ballR, ny, p * p) - Math.sin(Math.PI * Math.min(1, p * 1.4)) * rowH * 0.35 * Math.max(0, 1 - p * 1.4);
      } else {
        const p = seg(t, LAND - POCKET_FALL, LAND);
        bx = cx; by = lerp(pegY(ROWS - 1) + rowH - pr - ballR, pocketY + pocketH * 0.4, p * p);
      }
    }
    if (t < LAND + 0.15) {
      // its trail
      if (t > DROP + 0.05) {
        for (let k = 1; k <= 5; k++) {
          c.fillStyle = `rgba(255,210,63,${0.12 * (6 - k) / 5})`;
          c.beginPath(); c.arc(bx, by - k * ballR * 0.9, ballR * (1 - k * 0.12), 0, Math.PI * 2); c.fill();
        }
      }
      const bs = ballSprite(ballR * d), bk = bs.width / d;
      c.drawImage(bs, bx - bk / 2, by - bk / 2, bk, bk);
    }
    // the jackpot: a flash, gold coins and stars bursting up out of the pocket
    if (won) {
      const s = t - LAND, jx = cx, jy = pocketY + pocketH * 0.4;
      const fl = 1 - seg(t, LAND, LAND + 0.3);
      if (fl > 0) {
        c.fillStyle = `rgba(255,240,200,${0.6 * fl})`;
        c.beginPath(); c.arc(jx, jy, pwk * (0.6 + (1 - fl) * 1.6), 0, Math.PI * 2); c.fill();
      }
      const r = introRng(12);
      for (let k = 0; k < 30; k++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.2, v = (220 + r() * 380) * u, life = 0.9 + r() * 0.6;
        if (s > life) continue;
        const x = jx + Math.cos(a) * v * s, y = jy + Math.sin(a) * v * s + 520 * u * s * s;
        const f = Math.min(1, (life - s) * 3);
        if (k % 3 === 0) {
          c.fillStyle = `rgba(255,255,255,${f})`; starPath(c, x, y, 9 * u, 3.5 * u, s * 6); c.fill();
        } else {
          c.fillStyle = `rgba(255,210,63,${f})`;
          c.beginPath(); c.ellipse(x, y, 8 * u * Math.abs(Math.cos(s * 10 + k)) + 1.5 * u, 8 * u, 0, 0, Math.PI * 2); c.fill();
        }
      }
    }
  },
});
