// Memory Match's boot intro (src/core/intro-kit.ts `sceneIntro`): the blue felt table under a warm
// lamp. A deck deals twelve red-backed cards onto the mat, two cards flip to show a panda and pop
// green as a pair, then two chicks do the same with a bigger burst of gold sparkles; then the
// Memory Match logo lands. Drawn with the theme's own card back and face, canvas only.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const RED = '#ec3013', RED_DARK = '#b3261e', GOLD = '#ffd23f', PAPER = '#f3f2f2', PAPER_LOW = '#dfe6f2';
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

function rounded(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}

function diamonds(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: number, col: string): void {
  c.fillStyle = col;
  const d = s * 0.32;
  for (let yy = y + s / 2, k = 0; yy < y + h + s; yy += s, k++) {
    for (let xx = x + s / 2 + (k % 2) * (s / 2) - s; xx < x + w + s; xx += s) {
      c.beginPath(); c.moveTo(xx, yy - d); c.lineTo(xx + d, yy); c.lineTo(xx, yy + d); c.lineTo(xx - d, yy); c.closePath(); c.fill();
    }
  }
}

/** The card back of the theme: white rim, red face with a diamond print, the gold medallion. */
function cardBack(c: CanvasRenderingContext2D, w: number, h: number): void {
  const r = w * 0.12, rim = Math.max(1.5, w * 0.06);
  c.fillStyle = '#ffffff'; rounded(c, 0, 0, w, h, r); c.fill();
  rounded(c, rim, rim, w - rim * 2, h - rim * 2, r * 0.7);
  c.fillStyle = RED; c.fill();
  c.save(); c.clip();
  diamonds(c, rim, rim, w - rim * 2, h - rim * 2, w * 0.2, RED_DARK);
  c.restore();
  const m = w * 0.17;
  c.fillStyle = GOLD; c.beginPath(); c.arc(w / 2, h / 2, m, 0, Math.PI * 2); c.fill();
  c.fillStyle = RED; c.beginPath(); c.arc(w / 2, h / 2, m * 0.6, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(w / 2, h / 2, m * 0.25, 0, Math.PI * 2); c.fill();
}

function cardFace(c: CanvasRenderingContext2D, w: number, h: number): void {
  const r = w * 0.12, rim = Math.max(1.5, w * 0.06);
  c.fillStyle = '#ffffff'; rounded(c, 0, 0, w, h, r); c.fill();
  c.fillStyle = PAPER; rounded(c, rim, rim, w - rim * 2, h - rim * 2, r * 0.7); c.fill();
  c.fillStyle = PAPER_LOW; rounded(c, rim, h / 2, w - rim * 2, h / 2 - rim, r * 0.7); c.fill();
}

function panda(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = '#4a4a4f';
  c.beginPath(); c.arc(x - r * 0.78, y - r * 0.62, r * 0.38, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(x + r * 0.78, y - r * 0.62, r * 0.38, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = r * 0.05; c.stroke();
  c.fillStyle = '#e9e9ee'; c.beginPath(); c.ellipse(x, y + r * 0.5, r * 0.72, r * 0.42, 0, 0, Math.PI * 2); c.fill();
  for (const s of [-1, 1]) {
    c.fillStyle = '#4a4a4f'; c.beginPath(); c.ellipse(x + s * r * 0.38, y - r * 0.05, r * 0.27, r * 0.31, s * -0.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + s * r * 0.38, y - r * 0.08, r * 0.14, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1d1d22'; c.beginPath(); c.arc(x + s * r * 0.38, y - r * 0.08, r * 0.08, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = '#3a3a40'; c.beginPath(); c.ellipse(x, y + r * 0.3, r * 0.16, r * 0.1, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#3a3a40'; c.lineWidth = r * 0.07; c.lineCap = 'round';
  c.beginPath(); c.arc(x - r * 0.1, y + r * 0.42, r * 0.1, 0.2, Math.PI - 0.2); c.arc(x + r * 0.1, y + r * 0.42, r * 0.1, 0.2, Math.PI - 0.2); c.stroke();
}

/** A round chick face in the Kenney animal style: yellow, a tuft, an orange beak, pink cheeks. */
function chick(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = '#f7c21a';
  c.beginPath(); c.ellipse(x - r * 0.12, y - r * 0.98, r * 0.16, r * 0.3, -0.4, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(x + r * 0.14, y - r * 1.0, r * 0.14, r * 0.26, 0.4, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(150,100,0,0.35)'; c.lineWidth = r * 0.05; c.stroke();
  c.fillStyle = '#ffe98a'; c.beginPath(); c.ellipse(x - r * 0.3, y - r * 0.42, r * 0.36, r * 0.2, -0.5, 0, Math.PI * 2); c.fill();
  for (const s of [-1, 1]) {
    c.fillStyle = '#2a1a10'; c.beginPath(); c.arc(x + s * r * 0.36, y - r * 0.08, r * 0.13, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + s * r * 0.36 + r * 0.04, y - r * 0.13, r * 0.05, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,120,120,0.55)'; c.beginPath(); c.ellipse(x + s * r * 0.58, y + r * 0.22, r * 0.15, r * 0.1, 0, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = '#ff8a1a';
  c.beginPath(); c.moveTo(x - r * 0.2, y + r * 0.1); c.lineTo(x + r * 0.2, y + r * 0.1); c.lineTo(x, y + r * 0.42); c.closePath(); c.fill();
}

// the card sprites, painted once per size (at the screen's pixel density)
const sprites = new Map<string, HTMLCanvasElement>();
function cardSprite(kind: 'back' | 'panda' | 'chick', w: number, h: number, dpr: number): HTMLCanvasElement {
  const key = `${kind}|${Math.round(w * dpr)}|${Math.round(h * dpr)}`;
  const hit = sprites.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * dpr); cv.height = Math.ceil(h * dpr);
  const c = cv.getContext('2d')!;
  c.scale(dpr, dpr);
  if (kind === 'back') cardBack(c, w, h);
  else {
    cardFace(c, w, h);
    if (kind === 'panda') panda(c, w / 2, h * 0.52, w * 0.3);
    else chick(c, w / 2, h * 0.55, w * 0.3);
  }
  sprites.set(key, cv);
  return cv;
}

/** A four-pointed gold sparkle. */
function sparkle(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  c.beginPath();
  c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s);
  c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s); c.fill();
}

// the two pairs, in landscape (col, row) on the 4 × 3 board; portrait turns the board on its side
const PAIRS: { cells: [[number, number], [number, number]]; kind: 'panda' | 'chick'; flips: [number, number]; match: number }[] = [
  { cells: [[1, 0], [3, 1]], kind: 'panda', flips: [1.12, 1.45], match: 1.82 },
  { cells: [[0, 2], [2, 1]], kind: 'chick', flips: [2.15, 2.48], match: 2.86 },
];

export const MEMORY_INTRO = sceneIntro({
  background: '#0b1524',
  dimColor: '6,12,24',
  scene(c, t, w, h, u, kit) {
    const land = w > h, cx = w / 2;
    // the room and the lamp's pool of light
    c.fillStyle = '#0b1524'; c.fillRect(-20, -20, w + 40, h + 40);
    const lamp = c.createRadialGradient(cx, h * 0.38, 0, cx, h * 0.4, Math.max(w, h) * 0.62);
    lamp.addColorStop(0, 'rgba(255,214,140,0.22)'); lamp.addColorStop(0.5, 'rgba(60,100,170,0.12)'); lamp.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = lamp; c.fillRect(0, 0, w, h);

    const cols = land ? 4 : 3, rows = land ? 3 : 4;
    const cw = (land ? 110 : 168) * u, ch = cw * 1.3, gap = (land ? 18 : 24) * u;
    const gw = cols * cw + (cols - 1) * gap, gh = rows * ch + (rows - 1) * gap;
    const gy = h * (land ? 0.43 : 0.43);
    const x0 = cx - gw / 2, y0 = gy - gh / 2;
    // the felt mat with its diamond print and gold stitching
    const pad = 28 * u;
    c.fillStyle = 'rgba(0,0,0,0.35)'; rounded(c, x0 - pad + 3 * u, y0 - pad + 9 * u, gw + pad * 2, gh + pad * 2, 28 * u); c.fill();
    c.fillStyle = '#1a3152'; rounded(c, x0 - pad, y0 - pad, gw + pad * 2, gh + pad * 2, 28 * u); c.fill();
    c.fillStyle = '#203a60'; rounded(c, x0 - pad + 10 * u, y0 - pad + 10 * u, gw + pad * 2 - 20 * u, gh + pad * 2 - 20 * u, 22 * u); c.fill();
    c.save(); c.clip();
    diamonds(c, x0 - pad, y0 - pad, gw + pad * 2, gh + pad * 2, 34 * u, 'rgba(40,71,116,0.55)');
    c.restore();
    c.setLineDash([7 * u, 6 * u]); c.lineWidth = 2 * u; c.strokeStyle = 'rgba(255,210,63,0.45)';
    rounded(c, x0 - pad + 17 * u, y0 - pad + 17 * u, gw + pad * 2 - 34 * u, gh + pad * 2 - 34 * u, 16 * u); c.stroke();
    c.setLineDash([]);

    const at = (col: number, row: number) => ({ x: x0 + col * (cw + gap) + cw / 2, y: y0 + row * (ch + gap) + ch / 2 });
    const pairOf = new Map<string, typeof PAIRS[number] & { which: number }>();
    for (const pr of PAIRS) pr.cells.forEach(([a, b], which) => pairOf.set(land ? `${a},${b}` : `${b},${a}`, { ...pr, which }));
    const back = cardSprite('back', cw, ch, kit.dpr);
    const bursts: { x: number; y: number; t0: number; big: boolean }[] = [];
    let i = 0;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++, i++) {
      const home = at(col, row);
      // dealt from a deck under the mat, one by one
      const d = E.out(seg(t, 0.2 + i * 0.055, 0.55 + i * 0.055));
      if (d <= 0) continue;
      const x = lerp(cx, home.x, d), y = lerp(h + ch, home.y, d);
      const rot = (1 - d) * (i % 2 ? 0.5 : -0.5);
      const pr = pairOf.get(`${col},${row}`);
      let flip = 0, pop = 1, matched = false;
      if (pr) {
        flip = seg(t, pr.flips[pr.which], pr.flips[pr.which] + 0.26);
        const m = seg(t, pr.match, pr.match + 0.35);
        matched = m > 0;
        pop = 1 + 0.2 * Math.sin(Math.PI * m);
        if (matched && pr.which === 0) {
          for (const cell of pr.cells) {
            const [a, b] = land ? cell : [cell[1], cell[0]];
            const p = at(a, b);
            bursts.push({ x: p.x, y: p.y, t0: pr.match, big: pr.kind === 'chick' });
          }
        }
      }
      // a soft glint running over the backs once the board is set
      const sx = Math.abs(Math.cos(Math.PI * flip)) * pop, lift = Math.sin(Math.PI * flip);
      const sy = pop * (1 + 0.08 * lift);
      c.save();
      c.translate(x, y - lift * 10 * u); c.rotate(rot);
      c.fillStyle = 'rgba(0,0,0,0.42)';
      rounded(c, -cw * sx / 2 + 3 * u, -ch * sy / 2 + (6 + 14 * lift) * u, cw * sx, ch * sy, cw * 0.12 * sx); c.fill();
      if (matched) {
        c.fillStyle = `rgba(93,255,122,${0.35 + 0.25 * Math.sin(t * 6)})`;
        rounded(c, -cw * sx / 2 - 6 * u, -ch * sy / 2 - 6 * u, cw * sx + 12 * u, ch * sy + 12 * u, cw * 0.16); c.fill();
      }
      const img = flip < 0.5 ? back : cardSprite(pr!.kind, cw, ch, kit.dpr);
      c.drawImage(img, -cw * sx / 2, -ch * sy / 2, cw * sx, ch * sy);
      if (matched) {
        c.fillStyle = 'rgba(93,255,122,0.14)';
        rounded(c, -cw * sx / 2, -ch * sy / 2, cw * sx, ch * sy, cw * 0.12); c.fill();
      }
      if (!pr || flip === 0) {
        const g = ((t * 0.45 + (col + row) * 0.09) % 1.6) - 0.3;
        if (g > 0 && g < 1 && t > 1.2) {
          c.save();
          rounded(c, -cw / 2, -ch / 2, cw, ch, cw * 0.12); c.clip();
          const gx = lerp(-cw, cw, g);
          const band = c.createLinearGradient(gx - cw * 0.3, -ch / 2, gx + cw * 0.3, ch / 2);
          band.addColorStop(0, 'rgba(255,255,255,0)'); band.addColorStop(0.5, 'rgba(255,255,255,0.22)'); band.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = band; c.fillRect(-cw / 2, -ch / 2, cw, ch);
          c.restore();
        }
      }
      c.restore();
    }
    // the match: a ring and gold sparkles flying out of each card of the pair
    for (const b of bursts) {
      const s = t - b.t0;
      const ring = seg(t, b.t0, b.t0 + 0.5);
      if (ring < 1) {
        c.strokeStyle = `rgba(93,255,122,${1 - ring})`; c.lineWidth = 5 * u * (1 - ring) + 1;
        c.beginPath(); c.arc(b.x, b.y, cw * (0.5 + 0.9 * E.out(ring)), 0, Math.PI * 2); c.stroke();
      }
      const r = introRng(Math.round(b.x + b.y));
      const n = b.big ? 16 : 10;
      for (let k = 0; k < n; k++) {
        const a = r() * Math.PI * 2, v = (120 + r() * (b.big ? 260 : 170)) * u, life = 0.7 + r() * 0.6;
        if (s > life) continue;
        const q = s / life;
        c.fillStyle = k % 3 === 0 ? '#ffffff' : k % 3 === 1 ? GOLD : '#5dff7a';
        c.globalAlpha = 1 - q * q;
        sparkle(c, b.x + Math.cos(a) * v * s, b.y + Math.sin(a) * v * s + 80 * u * s * s, (b.big ? 13 : 10) * u * (1 - q * 0.5));
      }
      c.globalAlpha = 1;
    }
    // little twinkles drifting over the table
    const r = introRng(9);
    c.fillStyle = GOLD;
    for (let k = 0; k < 14; k++) {
      const x = r() * w, y = r() * h * 0.85, ph = r() * 6;
      const a = Math.max(0, Math.sin(t * 2.2 + ph));
      if (a <= 0.05) continue;
      c.globalAlpha = a * 0.6;
      sparkle(c, x, y - t * 6 * u, 5 * u * a + 1);
    }
    c.globalAlpha = 1;
  },
});
