// Solitaire's boot intro (src/core/intro-kit.ts `sceneIntro`): the club's green baize under a warm
// lamp. A Klondike deal fans out of the stock into seven columns and the top cards flip face up;
// then the ace of hearts lifts off its column and sails up to a foundation in a burst of gold, the
// card under it turns over as the two of hearts and follows it up. Drawn with the game's own card
// painters (art.ts), nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { CW, CH, drawBack, drawFace, suitPath } from './art';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

// ---------------------------------------------------------------- cached pieces

const cards = new Map<string, HTMLCanvasElement>();
/** A card face (`suit`, `rank`) or the back (`rank` 0) painted at `pw` device px wide, cached once its font is in. */
function card(suit: number, rank: number, pw: number): HTMLCanvasElement {
  const key = `${suit}|${rank}|${pw}`;
  const hit = cards.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = pw; cv.height = Math.round((pw * CH) / CW);
  const c = cv.getContext('2d')!;
  c.scale(pw / CW, cv.height / CH);
  if (rank) drawFace(c, suit, rank); else drawBack(c);
  if (!rank || document.fonts.check('700 38px Fredoka')) cards.set(key, cv);
  return cv;
}

let felt: HTMLCanvasElement | null = null;
let feltKey = '';
/** The baize: a lamp-lit radial gradient with a fine nap, cached per screen size. */
function table(w: number, h: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (felt && feltKey === key) return felt;
  felt = document.createElement('canvas');
  feltKey = key;
  felt.width = Math.max(1, Math.round(w)); felt.height = Math.max(1, Math.round(h));
  const c = felt.getContext('2d')!;
  const g = c.createRadialGradient(w / 2, h * 0.4, 20, w / 2, h * 0.45, Math.max(w, h) * 0.75);
  g.addColorStop(0, '#2c9560'); g.addColorStop(0.55, '#1a6a40'); g.addColorStop(1, '#082818');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const r = introRng(41);
  for (let i = 0; i < Math.min(9000, (w * h) / 60); i++) {
    c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
    c.fillRect(r() * w, r() * h, 2, 2);
  }
  return felt;
}

// ---------------------------------------------------------------- the deal

interface Seat { col: number; row: number; k: number }
// the Klondike deal order: row by row, each row starting one column further right
const DEAL: Seat[] = [];
for (let r = 0, k = 0; r < 7; r++) for (let col = r; col < 7; col++) DEAL.push({ col, row: r, k: k++ });
const DEAL0 = 0.15, STEP = 0.04, FLY = 0.28;
const dealt = (k: number) => DEAL0 + k * STEP + FLY;
// the face-up top card of each column (suit 0 clubs, 1 diamonds, 2 hearts, 3 spades)
const TOPS: Array<[number, number]> = [[3, 13], [1, 9], [0, 12], [2, 1], [3, 5], [1, 11], [0, 8]];
const ACE_UP = 1.75, ACE_LAND = 2.3;     // the ace of hearts flies to its foundation
const TWO_FLIP = 2.4, TWO_UP = 2.62, TWO_LAND = 3.12;
const TEN_FLIP = 3.2;                     // the next hidden card turns: the ten of spades
const HOME = 5;                           // the foundation slot (over column 5)

function sparkle(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  c.globalAlpha = a;
  c.beginPath();
  c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r);
  c.fill();
  c.globalAlpha = 1;
}

export const SOLITAIRE_INTRO = sceneIntro({
  background: '#082818',
  dimColor: '6,20,12',
  scene(c, t, w, h, u, kit) {
    c.drawImage(table(w, h), 0, 0, w, h);

    const portrait = h > w;
    const k = portrait ? 1 : 1.12;
    const cw = Math.round(88 * u * k), ch = Math.round((cw * CH) / CW);
    const pitch = 100 * u * k;
    const x0 = w / 2 - 3 * pitch;                 // centre of column 0
    const top = portrait ? h * 0.25 : Math.max(24 * u, h * 0.08);
    const rowY = top + ch / 2;                     // the stock and the foundations
    const tabY = rowY + ch + 26 * u;               // the first card of each column
    const backStep = 15 * u * k;
    const pw = Math.max(8, Math.round(cw * kit.dpr));
    const colX = (i: number) => x0 + i * pitch;

    const put = (img: HTMLCanvasElement | null, x: number, y: number, s = 1, flipX = 1, lift = 0) => {
      const dw = cw * s * Math.abs(flipX), dh = ch * s;
      if (lift > 0) {
        c.fillStyle = `rgba(0,0,0,${0.28 * Math.min(1, lift)})`;
        c.beginPath(); c.roundRect(x - dw / 2 + 6 * u * lift, y - dh / 2 + 10 * u * lift, dw, dh, 9 * u); c.fill();
      }
      if (img) c.drawImage(img, x - dw / 2, y - dh / 2, dw, dh);
    };
    const flip = (suit: number, rank: number, x: number, y: number, p: number, s = 1) => {
      // a turn about the card's upright axis: back shrinking, then the face growing
      const k = Math.cos(p * Math.PI);
      put(card(p < 0.5 ? 0 : suit, p < 0.5 ? 0 : rank, pw), x, y, s * (1 + 0.08 * Math.sin(p * Math.PI)), k, 0.5 * Math.sin(p * Math.PI));
    };

    // empty slots: the foundations' dashed outlines with a faint suit
    c.lineWidth = 2.5 * u;
    for (let i = 3; i < 7; i++) {
      const x = colX(i);
      c.fillStyle = 'rgba(0,0,0,0.16)';
      c.beginPath(); c.roundRect(x - cw / 2, rowY - ch / 2, cw, ch, 9 * u); c.fill();
      c.setLineDash([7 * u, 5 * u]); c.strokeStyle = 'rgba(220,255,230,0.3)'; c.stroke(); c.setLineDash([]);
      c.fillStyle = 'rgba(220,255,230,0.16)';
      suitPath(c, [0, 1, 2, 3][i - 3], x, rowY, 34 * u);
    }
    // the stock, a little stack of backs that shrinks as the deal goes out
    const back = card(0, 0, pw);
    const left = 6 - Math.min(6, Math.floor(t / 0.25));
    for (let i = 0; i <= left; i++) put(back, colX(0) - i * 1.2 * u, rowY - i * 1.2 * u);

    // the tableau: every card of the deal at rest or in flight
    const flyers: Array<() => void> = [];
    for (const d of DEAL) {
      const t0 = DEAL0 + d.k * STEP;
      if (t < t0) continue;
      const isTop = d.row === d.col;
      const x = colX(d.col), y = tabY + d.row * backStep;
      // column 3's cards change: the ace leaves, the hidden ones turn
      if (d.col === 3 && d.row === 3 && t >= ACE_UP - 0.12) continue;
      if (d.col === 3 && d.row === 2 && t >= TWO_UP - 0.12) continue;
      const p = seg(t, t0, t0 + FLY);
      if (p < 1) {
        const q = E.out(p);
        const sx = colX(0), sy = rowY;
        flyers.push(() => put(back, lerp(sx, x, q), lerp(sy, y, q) - Math.sin(q * Math.PI) * 30 * u, 1.06, 1, 1 - q));
        continue;
      }
      if (isTop) {
        const fp = seg(t, dealt(d.k), dealt(d.k) + 0.22);
        flip(TOPS[d.col][0], TOPS[d.col][1], x, y, fp);
      } else if (d.col === 3 && d.row === 2 && t >= TWO_FLIP) {
        flip(2, 2, x, y, seg(t, TWO_FLIP, TWO_FLIP + 0.22));
      } else if (d.col === 3 && d.row === 1 && t >= TEN_FLIP) {
        flip(3, 10, x, y, seg(t, TEN_FLIP, TEN_FLIP + 0.22));
      } else put(back, x, y);
    }
    flyers.forEach((f) => f());

    // the beat: a card lifts with a little wind-up, arcs to the foundation and lands with a burst
    const fly = (suit: number, rank: number, fromRow: number, a: number, b: number) => {
      const fx = colX(3), fy = tabY + fromRow * backStep;
      const tx = colX(HOME), ty = rowY;
      const p = seg(t, a, b);
      const q = E.inOut(p);
      const hop = Math.sin(p * Math.PI) * 70 * u;
      const wind = Math.sin(seg(t, a - 0.12, a) * Math.PI) * 6 * u;
      const s = 1 + 0.12 * Math.sin(p * Math.PI);
      c.save();
      const x = lerp(fx, tx, q), y = lerp(fy, ty, q) - hop + wind;
      c.translate(x, y); c.rotate(Math.sin(p * Math.PI) * 0.18);
      put(card(suit, rank, pw), 0, 0, s, 1, Math.sin(p * Math.PI));
      c.restore();
    };
    if (t >= ACE_UP - 0.12 && t < ACE_LAND) fly(2, 1, 3, ACE_UP, ACE_LAND);
    if (t >= ACE_LAND && t < TWO_LAND) put(card(2, 1, pw), colX(HOME), rowY);
    if (t >= TWO_UP - 0.12 && t < TWO_LAND) fly(2, 2, 2, TWO_UP, TWO_LAND);
    if (t >= TWO_LAND) put(card(2, 2, pw), colX(HOME), rowY);

    // landings: a gold ring and sparkles round the foundation
    for (const at of [ACE_LAND, TWO_LAND]) {
      const s = t - at;
      if (s < 0 || s > 0.9) continue;
      const x = colX(HOME), y = rowY;
      const ring = E.out(Math.min(1, s / 0.5));
      c.strokeStyle = `rgba(255,226,140,${0.9 * (1 - ring)})`;
      c.lineWidth = 4 * u;
      c.beginPath(); c.roundRect(x - cw / 2 - 30 * u * ring, y - ch / 2 - 30 * u * ring, cw + 60 * u * ring, ch + 60 * u * ring, 14 * u); c.stroke();
      const r = introRng(Math.round(at * 100));
      c.fillStyle = '#ffe9a8';
      for (let i = 0; i < 14; i++) {
        const a = r() * Math.PI * 2, v = (90 + r() * 160) * u;
        const life = 0.5 + r() * 0.4;
        if (s > life) continue;
        sparkle(c, x + Math.cos(a) * v * s, y + Math.sin(a) * v * s, (7 + r() * 7) * u * (1 - s / life), 1 - s / life);
      }
    }

    // ambient: a slow glint drifting over the table
    const g = (t * 0.18) % 1.4 - 0.2;
    const gx = lerp(-w * 0.3, w * 1.3, g);
    const glint = c.createLinearGradient(gx - 120 * u, 0, gx + 120 * u, h);
    glint.addColorStop(0, 'rgba(255,240,200,0)'); glint.addColorStop(0.5, 'rgba(255,240,200,0.05)'); glint.addColorStop(1, 'rgba(255,240,200,0)');
    c.fillStyle = glint; c.fillRect(0, 0, w, h);
    // the lamp's falloff
    const v = c.createRadialGradient(w / 2, h * 0.42, Math.min(w, h) * 0.3, w / 2, h * 0.42, Math.max(w, h) * 0.8);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
    c.fillStyle = v; c.fillRect(0, 0, w, h);
  },
});
