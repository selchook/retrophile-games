// Brick Breaker's boot intro (src/core/intro-kit.ts `sceneIntro`): the night arcade in the game's
// pixel look. A rainbow wall glows in its neon frame over the synthwave floor; the cyan paddle dips
// and launches the ball, which smashes a brick, rebounds off the frame into a second one that drops
// a capsule, and the paddle catches it and grows wide in a flash; then the logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const RAINBOW = ['#e0474c', '#f08a24', '#ffd23f', '#86c232', '#2aa7e0', '#ff8fc8'];
const INK = '#07040f', CYAN = '#3ee6ff', NEON = '#a98bff', PINK = '#ff4fa3';
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

const LAUNCH = 1.15;
// the ball's flight: [time, x share of the field (-0.5..0.5), row it touches (-1 = the paddle, 99 = a side's middle)]
type Key = [number, number, number];

interface Field { x0: number; x1: number; top: number; cols: number; rows: number; bw: number; bh: number; gap: number; pad: number; px: number }

function field(w: number, h: number, u: number): Field {
  const land = w > h;
  const fw = Math.min(w - 80 * u, land ? 860 * u : 640 * u);
  const px = Math.max(2, Math.round(3 * u));
  const cols = land ? 10 : 7, gap = 6 * u;
  const bw = (fw - gap * (cols - 1)) / cols, bh = Math.min(bw * 0.42, (land ? 34 : 40) * u);
  const top = land ? 70 * u : h * 0.15;
  const pad = land ? h - 200 * u : h - 340 * u;
  return { x0: w / 2 - fw / 2, x1: w / 2 + fw / 2, top, cols, rows: land ? 5 : 7, bw, bh, gap, pad, px };
}

/** The brick rows' y of the lower edge of row `r`. */
const rowBottom = (f: Field, r: number) => f.top + r * (f.bh + f.gap) + f.bh;
const colX = (f: Field, col: number) => f.x0 + col * (f.bw + f.gap);

/** A brick like the game's tile: an ink rim, a lighter band, the face, a gloss and a dark lip (hard edges). */
function brick(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string, px: number): void {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  c.fillStyle = INK; c.fillRect(x - px, y - px, w + 2 * px, h + 2 * px);
  c.fillStyle = col; c.fillRect(x, y, w, h);
  c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(x, y, w, px);
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x, y + h - 2 * px, w, 2 * px);
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(x + 2 * px, y + 2 * px, w * 0.4, px);
}

/** The pixel ball (a stepped disc), centred. */
function ball(c: CanvasRenderingContext2D, x: number, y: number, px: number): void {
  const rows = ['..xxxx..', '.xwwxxx.', 'xwwxxxxx', 'xwxxxxxx', 'xxxxxxdx', 'xxxxxddx', '.xxxddx.', '..xxxx..'];
  const pal: Record<string, string> = { x: '#c8ccdb', w: '#ffffff', d: '#7a7f92' };
  const ox = Math.round(x - 4 * px), oy = Math.round(y - 4 * px);
  c.fillStyle = INK; c.fillRect(ox + px, oy - px, 6 * px, 10 * px); c.fillRect(ox - px, oy + px, 10 * px, 6 * px);
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') { c.fillStyle = pal[ch]; c.fillRect(ox + i * px, oy + j * px, px, px); } }));
}

export const BREAKER_INTRO = sceneIntro({
  background: '#0c0822',
  dimColor: '7,4,15',
  scene(c, t, w, h, u) {
    const f = field(w, h, u), px = f.px;
    const fw = f.x1 - f.x0, cx = w / 2;
    // the targets: a bottom-row brick, a second one the rebound takes, then one in the row above
    const lo = f.rows - 1;
    const A = { r: lo, col: Math.round(f.cols * 0.68) }, B = { r: lo, col: Math.round(f.cols * 0.22) }, C = { r: lo - 1, col: Math.round(f.cols * 0.22) };
    const xs = (col: number) => (colX(f, col) + f.bw / 2 - cx) / fw;
    const keys: Key[] = [
      [LAUNCH, 0, -1], [1.62, xs(A.col), A.r], [1.95, 0.5, 99], [2.3, xs(B.col), B.r],
      [2.8, xs(B.col) + 0.06, -1], [3.25, xs(C.col) + 0.1, C.r], [3.7, -0.5, 99], [4.3, -0.1, -1], [4.9, 0.3, lo - 2], [5.5, 0.5, 99],
    ];
    const hits: [number, number, number][] = [[1.62, A.r, A.col], [2.3, B.r, B.col], [3.25, C.r, C.col]];
    const ballR = 4 * px;
    const keyY = (k: Key) => (k[2] === -1 ? f.pad - ballR - 2 * px : k[2] === 99 ? f.top + (f.pad - f.top) * 0.55 : rowBottom(f, k[2]) + ballR);
    const ballAt = (tt: number): [number, number] => {
      if (tt <= LAUNCH) return [cx, keyY(keys[0])];
      for (let i = 0; i < keys.length - 1; i++) {
        const a = keys[i], b = keys[i + 1];
        if (tt <= b[0]) { const p = (tt - a[0]) / (b[0] - a[0]); return [cx + lerp(a[1], b[1], p) * fw, lerp(keyY(a), keyY(b), p)]; }
      }
      const k = keys[keys.length - 1];
      return [cx + k[1] * fw, keyY(k)];
    };
    // the shake after each smash
    let sx = 0, sy = 0;
    for (const [ht] of hits) { const s = seg(t, ht, ht + 0.22); if (s > 0 && s < 1) { sx += Math.sin(t * 90) * 5 * u * (1 - s); sy += Math.cos(t * 77) * 4 * u * (1 - s); } }

    // the night sky, pixel stars that twinkle, nebula glows
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#150d33'); sky.addColorStop(0.6, '#0c0822'); sky.addColorStop(1, '#1d0b2c');
    c.fillStyle = sky; c.fillRect(-20, -20, w + 40, h + 40);
    const neb = c.createRadialGradient(cx, h * 0.3, 0, cx, h * 0.3, Math.max(w, h) * 0.6);
    neb.addColorStop(0, 'rgba(139,92,255,0.18)'); neb.addColorStop(1, 'rgba(139,92,255,0)');
    c.fillStyle = neb; c.fillRect(0, 0, w, h);
    const r = introRng(12);
    for (let i = 0; i < 90; i++) {
      const x = r() * w, y = r() * h * 0.8, tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (1 + r() * 2) + i));
      c.fillStyle = `rgba(255,255,255,${0.15 + 0.5 * tw * r()})`;
      c.fillRect(Math.round(x / px) * px, Math.round(y / px) * px, px, px);
    }
    // the synthwave floor scrolling toward us under the field
    const hy = Math.round(f.pad - 20 * u);
    const fg = c.createLinearGradient(0, hy, 0, h);
    fg.addColorStop(0, 'rgba(255,79,163,0.12)'); fg.addColorStop(1, 'rgba(139,92,255,0.3)');
    c.fillStyle = fg; c.fillRect(0, hy, w, h - hy);
    c.fillStyle = 'rgba(255,79,163,0.4)';
    for (let i = 0; i < 9; i++) {
      const p = ((i + t * 0.9) % 9) / 9, y = hy + (h - hy) * p * p;
      c.fillRect(0, Math.round(y), w, Math.max(1, Math.round(px * (0.5 + p))));
    }
    c.fillStyle = 'rgba(169,139,255,0.3)';
    for (let i = -12; i <= 12; i++) {
      c.beginPath(); c.moveTo(cx + i * 30 * u, hy); c.lineTo(cx + i * 30 * u + px, hy); c.lineTo(cx + i * 150 * u + px, h); c.lineTo(cx + i * 150 * u, h); c.closePath(); c.fill();
    }

    c.save();
    c.translate(Math.round(sx), Math.round(sy));
    // the neon frame round the field: a violet tube with a bright core
    const fx0 = f.x0 - 18 * u, fx1 = f.x1 + 18 * u, ft = f.top - 22 * u;
    c.fillStyle = 'rgba(7,4,15,0.55)'; c.fillRect(fx0, ft, fx1 - fx0, f.pad + 30 * u - ft);
    const glow = 0.75 + 0.25 * Math.sin(t * 5);
    for (const [k, col] of [[3, `rgba(169,139,255,${0.35 * glow})`], [1.4, NEON], [0.5, '#e6dcff']] as const) {
      c.fillStyle = col;
      const lw = Math.round(px * k);
      c.fillRect(fx0 - lw, ft - lw, fx1 - fx0 + 2 * lw, 2 * lw);            // top
      c.fillRect(fx0 - lw, ft - lw, 2 * lw, f.pad + 40 * u - ft);           // left
      c.fillRect(fx1 - lw, ft - lw, 2 * lw, f.pad + 40 * u - ft);           // right
    }
    // the bricks drop into place row by row during the opening, then the wall stands
    const gone = new Map<string, number>();
    for (const [ht, rr, cc] of hits) gone.set(`${rr},${cc}`, ht);
    for (let rr = 0; rr < f.rows; rr++) for (let col = 0; col < f.cols; col++) {
      const ht = gone.get(`${rr},${col}`);
      if (ht !== undefined && t >= ht) continue;
      const land = E.outBack(seg(t, 0.15 + rr * 0.1 + col * 0.02, 0.55 + rr * 0.1 + col * 0.02));
      const y = f.top + rr * (f.bh + f.gap) - (1 - land) * 60 * u;
      brick(c, colX(f, col), y, f.bw, f.bh, RAINBOW[(rr + col) % 6], px);
      // the cracked one: a crack across the second target before it goes
      if (ht !== undefined && ht === hits[1][0] && t > 1.95) {
        c.fillStyle = INK;
        const bx = colX(f, col) + f.bw * 0.6;
        for (let k = 0; k < 4; k++) c.fillRect(Math.round(bx + (k % 2) * px * 2 - k * px), Math.round(y + k * f.bh / 4), px, Math.ceil(f.bh / 4));
      }
    }
    // the smashed bricks: four tumbling pieces and a ring of pixel sparks each
    for (const [ht, rr, col] of hits) {
      const s = t - ht;
      if (s < 0 || s > 1.4) continue;
      const bx = colX(f, col), by = f.top + rr * (f.bh + f.gap), colr = RAINBOW[(rr + col) % 6];
      const ring = seg(t, ht, ht + 0.3);
      if (ring < 1) {
        c.strokeStyle = `rgba(255,240,200,${1 - ring})`; c.lineWidth = px;
        c.strokeRect(bx - ring * 30 * u, by - ring * 20 * u, f.bw + ring * 60 * u, f.bh + ring * 40 * u);
      }
      for (let k = 0; k < 4; k++) {
        const dx = (k % 2 ? 1 : -1) * (60 + 40 * (k >> 1)) * u * s, dy = (-50 + 30 * (k >> 1)) * u * s + 700 * u * s * s;
        c.save();
        c.translate(bx + f.bw * (0.25 + 0.5 * (k % 2)) + dx, by + f.bh * 0.5 + dy);
        c.rotate((k % 2 ? 1 : -1) * Math.round(s * 8) * Math.PI / 4);
        c.globalAlpha = Math.max(0, 1 - s / 1.4);
        brick(c, -f.bw / 4, -f.bh / 4, f.bw / 2, f.bh / 2, colr, px);
        c.restore();
      }
      const rs = introRng(ht * 100);
      for (let k = 0; k < 14; k++) {
        const a = rs() * Math.PI * 2, v = (90 + rs() * 220) * u, life = 0.4 + rs() * 0.4;
        if (s > life) continue;
        c.fillStyle = k % 3 ? colr : '#ffffff';
        const q = Math.max(px, Math.round(2 * px * (1 - s / life)));
        c.fillRect(Math.round(bx + f.bw / 2 + Math.cos(a) * v * s), Math.round(by + f.bh / 2 + Math.sin(a) * v * s), q, q);
      }
    }
    // the capsule out of the second brick, falling to the paddle
    const capT0 = hits[1][0], capT1 = 2.95;
    const capX = colX(f, B.col) + f.bw / 2;
    if (t > capT0 && t < capT1) {
      const p = seg(t, capT0, capT1);
      const y = lerp(rowBottom(f, B.r), f.pad - 6 * px, p * p * 0.4 + p * 0.6);
      const cw = 16 * px, ch = 6 * px;
      c.fillStyle = INK; c.fillRect(Math.round(capX - cw / 2 - px), Math.round(y - ch / 2 - px), cw + 2 * px, ch + 2 * px);
      c.fillStyle = CYAN; c.fillRect(Math.round(capX - cw / 2), Math.round(y - ch / 2), cw, ch);
      c.fillStyle = '#ffffff'; c.fillRect(Math.round(capX - cw / 2 + px), Math.round(y - ch / 2 + px), cw - 2 * px, px);
      c.fillStyle = PINK; c.fillRect(Math.round(capX - 2 * px), Math.round(y - ch / 2), 4 * px, ch);
    }
    // the paddle: it follows the ball down, dips before the launch and grows wide on the catch
    const [bx, by] = ballAt(t);
    const caught = seg(t, capT1, capT1 + 0.3);
    const pw = f.bw * 2 + f.bw * 0.9 * E.outBack(caught);
    let pxPos = cx;
    if (t > LAUNCH) {
      // the paddle chases the ball's x a little behind it
      const [lx] = ballAt(Math.max(LAUNCH, t - 0.12));
      pxPos = lerp(cx, lx, E.inOut(seg(t, LAUNCH, LAUNCH + 0.6)));
      pxPos = Math.min(f.x1 - pw / 2, Math.max(f.x0 + pw / 2, pxPos));
    }
    const dip = t < LAUNCH ? 5 * u * E.out(seg(t, LAUNCH - 0.35, LAUNCH)) : 5 * u * (1 - E.outBack(seg(t, LAUNCH, LAUNCH + 0.25)));
    const ph = 6 * px, py = f.pad + dip;
    const pl = Math.round(pxPos - pw / 2);
    c.fillStyle = INK; c.fillRect(pl - px, Math.round(py - px), Math.round(pw) + 2 * px, ph + 2 * px);
    c.fillStyle = CYAN; c.fillRect(pl, Math.round(py), Math.round(pw), ph);
    c.fillStyle = '#c8f8ff'; c.fillRect(pl + 2 * px, Math.round(py + px), Math.round(pw) - 4 * px, px);
    c.fillStyle = '#1a7c8c'; c.fillRect(pl + px, Math.round(py + ph - 2 * px), Math.round(pw) - 2 * px, px);
    c.fillStyle = PINK; c.fillRect(pl, Math.round(py), 2 * px, ph); c.fillRect(pl + Math.round(pw) - 2 * px, Math.round(py), 2 * px, ph);
    if (caught > 0 && caught < 1) {
      c.fillStyle = `rgba(62,230,255,${0.6 * (1 - caught)})`;
      c.fillRect(pl - 20 * u * caught, py - 30 * u * caught, pw + 40 * u * caught, ph + 60 * u * caught);
    }
    // the ball and its trail of cyan pixels
    for (let k = 5; k >= 1; k--) {
      const tt = t - k * 0.025;
      if (tt <= LAUNCH) continue;
      const [tx, ty] = ballAt(tt);
      c.fillStyle = `rgba(62,230,255,${0.5 - k * 0.08})`;
      const q = Math.round((6 - k) * px * 0.8);
      c.fillRect(Math.round(tx - q / 2), Math.round(ty - q / 2), q, q);
    }
    ball(c, bx, by, px);
    c.restore();
  },
});
