// Secret Word's boot intro (src/core/intro-kit.ts `sceneIntro`): the codebreaker's night board.
// Under a gold padlock, a guess row drops in and its tiles flip one by one to grey, amber and
// green; the next guess flips all green, the row hops in a wave, the padlock springs open in a gold
// flash and confetti flies; then the Secret Word logo lands. The tiles carry no letters, only
// their marks (a question mark before they flip), so the scene has no words in it.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { AMBER, CREAM, GOLD, GREEN, GREY, TEAL } from './art';
import { SAIRA_STENCIL_ONE } from '@core/fonts/saira-stencil-one';

const TAU = Math.PI * 2;
const hex = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
function shade(c: number, k: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}

/** The guesses: their marks and when they drop in and start flipping. */
const GUESSES = [
  { marks: [GREY, AMBER, GREY, GREY, GREEN], typed: -1, flip: -1 },
  { marks: [GREEN, AMBER, GREY, GREEN, AMBER], typed: 0.95, flip: 1.32 },
  { marks: [GREEN, GREEN, GREEN, GREEN, GREEN], typed: 1.78, flip: 2.08 },
];
const STEP = 0.09, FLIP = 0.2;
const SOLVED = 2.08 + 4 * STEP + FLIP;   // the last tile shows green
const OPEN = SOLVED + 0.12;

function rounded(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
}

// tiles painted once per colour and size
const tiles = new Map<string, HTMLCanvasElement>();
function tileSprite(col: number, mark: boolean, px: number): HTMLCanvasElement {
  const s = Math.max(8, Math.round(px));
  const key = `${col}|${mark ? 1 : 0}|${s}`;
  const hit = tiles.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const c = cv.getContext('2d')!;
  const r = s * 0.19, lip = Math.max(2, s * 0.07);
  c.fillStyle = hex(shade(col, -0.4)); c.fill(rounded(0, lip, s, s - lip, r));
  c.fillStyle = hex(col); c.fill(rounded(0, 0, s, s - lip, r));
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fill(rounded(s * 0.08, s * 0.06, s * 0.84, s * 0.26, r * 0.7));
  if (mark) {
    c.fillStyle = '#26213f'; c.font = `${Math.round(s * 0.6)}px "${SAIRA_STENCIL_ONE}", "Nunito", sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('?', s / 2, (s - lip) * 0.54);
  }
  tiles.set(key, cv);
  return cv;
}

// the night backdrop, painted once per size
let night: { key: string; canvas: HTMLCanvasElement } | null = null;
function backdrop(w: number, h: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (night?.key === key) return night.canvas;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h));
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#163f56'); g.addColorStop(0.55, '#243a66'); g.addColorStop(1, '#3a2f63');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const glow = (x: number, y: number, r: number, col: string) => {
    const rg = c.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = rg; c.fillRect(0, 0, w, h);
  };
  const m = Math.max(w, h);
  glow(w * 0.15, h * 0.12, m * 0.45, 'rgba(52,195,201,0.22)');
  glow(w * 0.85, h * 0.8, m * 0.5, 'rgba(226,86,108,0.16)');
  glow(w * 0.5, h * 0.45, m * 0.35, 'rgba(255,208,74,0.08)');
  night = { key, canvas: cv };
  return cv;
}

/** The padlock: a steel shackle (lifted and swung by `open`, 0..1) over a gold body with a keyhole. */
function padlock(c: CanvasRenderingContext2D, x: number, y: number, bw: number, open: number): void {
  const bh = bw * 0.82;
  c.save();
  c.translate(x + bw * 0.8, y + bh * 0.15);
  c.translate(0, -bw * 0.28 * open);
  c.rotate(-0.55 * open);
  c.translate(-(x + bw * 0.8), -(y + bh * 0.15));
  c.lineCap = 'round';
  c.strokeStyle = '#b9c2d6'; c.lineWidth = bw * 0.16;
  c.beginPath(); c.moveTo(x + bw * 0.2, y + bh * 0.15); c.lineTo(x + bw * 0.2, y); c.arc(x + bw / 2, y, bw * 0.3, Math.PI, 0); c.lineTo(x + bw * 0.8, y + bh * 0.15); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = bw * 0.05;
  c.beginPath(); c.arc(x + bw / 2, y, bw * 0.3, Math.PI * 1.1, Math.PI * 1.45); c.stroke();
  c.restore();
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.fill(rounded(x + bw * 0.04, y + bw * 0.1, bw, bh, bw * 0.16));
  c.fillStyle = hex(shade(GOLD, -0.35)); c.fill(rounded(x, y + bw * 0.06, bw, bh, bw * 0.16));
  const g = c.createLinearGradient(0, y, 0, y + bh);
  g.addColorStop(0, hex(shade(GOLD, 0.3))); g.addColorStop(1, hex(GOLD));
  c.fillStyle = g; c.fill(rounded(x, y, bw, bh, bw * 0.16));
  c.fillStyle = '#2a2140';
  c.beginPath(); c.arc(x + bw / 2, y + bh * 0.42, bw * 0.1, 0, TAU); c.fill();
  c.fillRect(x + bw / 2 - bw * 0.045, y + bh * 0.45, bw * 0.09, bh * 0.28);
}

export const SECRET_WORD_INTRO = sceneIntro({
  background: '#163147',
  dimColor: '12,18,36',
  scene(c, t, w, h, u, kit) {
    const portrait = h > w;
    c.drawImage(backdrop(w, h), 0, 0, w, h);
    const dpr = kit.dpr;

    // faint marked tiles drifting up behind everything
    const dr = introRng(12);
    for (let i = 0; i < 16; i++) {
      const sz = (30 + dr() * 50) * u, x = dr() * w, sp = (20 + dr() * 30) * u;
      const y = h + sz - ((dr() * (h + 2 * sz) + t * sp) % (h + 2 * sz));
      const col = [GREEN, AMBER, GREY, TEAL][i % 4];
      c.save();
      c.globalAlpha = 0.1;
      c.translate(x, y); c.rotate(dr() - 0.5 + t * 0.1 * (i % 2 ? 1 : -1));
      c.drawImage(tileSprite(col, false, sz * dpr), -sz / 2, -sz / 2, sz, sz);
      c.restore();
    }

    // the board: five letters across, six guesses down
    const s = (portrait ? 104 : 62) * u, gap = (portrait ? 12 : 8) * u;
    const gw = 5 * s + 4 * gap, gh = 6 * s + 5 * gap;
    const bottom = h - (portrait ? 290 : 196) * u;
    const gx = w / 2 - gw / 2, gy = bottom - gh;
    const pad = 16 * u;
    c.fillStyle = 'rgba(12,18,40,0.55)'; c.fill(rounded(gx - pad, gy - pad, gw + 2 * pad, gh + 2 * pad, 22 * u));
    c.lineWidth = 2.5 * u; c.strokeStyle = hex(CREAM, 0.35); c.stroke(rounded(gx - pad, gy - pad, gw + 2 * pad, gh + 2 * pad, 22 * u));
    for (let row = 0; row < 6; row++) for (let col = 0; col < 5; col++) {
      c.fillStyle = 'rgba(255,255,255,0.06)';
      c.fill(rounded(gx + col * (s + gap), gy + row * (s + gap), s, s, s * 0.19));
    }

    const solved = t >= SOLVED;
    GUESSES.forEach((gs, row) => {
      for (let col = 0; col < 5; col++) {
        const x = gx + col * (s + gap) + s / 2;
        let y = gy + row * (s + gap) + s / 2;
        let sx = 1, sy = 1, colr = gs.marks[col], mark = false;
        if (gs.typed >= 0) {
          const ty = gs.typed + col * 0.07;
          if (t < ty) continue;
          // typed in with a pop, then flipped (the colour shows at the half-turn)
          const pop = seg(t, ty, ty + 0.14);
          sx = sy = pop < 1 ? 1 + 0.18 * Math.sin(Math.PI * pop) : 1;
          const f0 = gs.flip + col * STEP, fp = seg(t, f0, f0 + FLIP);
          if (fp < 0.5) { colr = CREAM; mark = true; }
          sy *= Math.abs(Math.cos(Math.PI * fp));
        }
        // the winning row hops in a wave
        if (row === 2 && solved) {
          const hop = seg(t, SOLVED + 0.05 + col * 0.06, SOLVED + 0.3 + col * 0.06);
          y -= Math.sin(Math.PI * hop) * s * 0.35;
        }
        const ts = tileSprite(colr, mark, s * dpr);
        c.save();
        c.translate(x, y); c.scale(sx, Math.max(0.02, sy));
        c.drawImage(ts, -s / 2, -s / 2, s, s);
        c.restore();
      }
    });
    // the solved row glows
    if (solved) {
      const gl = 1 - seg(t, SOLVED + 0.2, SOLVED + 0.9);
      if (gl > 0) {
        c.lineWidth = 5 * u; c.strokeStyle = `rgba(255,208,74,${gl})`;
        c.stroke(rounded(gx - 6 * u, gy + 2 * (s + gap) - 6 * u, gw + 12 * u, s + 12 * u, s * 0.25));
      }
    }

    // the padlock over the board: it shakes as the guesses land, then springs open
    const lw = (portrait ? 120 : 58) * u;
    const lx = w / 2 - lw / 2;
    const ly = gy - pad - lw * 0.82 - (portrait ? 70 : 16) * u;
    const shake = (t > 1.7 && t < 1.85 ? Math.sin(t * 90) * 3 * u : 0);
    const open = E.outBack(seg(t, OPEN, OPEN + 0.3));
    const jump = Math.sin(Math.PI * seg(t, OPEN, OPEN + 0.35)) * 16 * u;
    // a gold flash behind it as it opens
    const fl = seg(t, OPEN, OPEN + 0.6);
    if (fl > 0 && fl < 1) {
      const cx = w / 2, cy = ly + lw * 0.4;
      const rg = c.createRadialGradient(cx, cy, 0, cx, cy, lw * (1 + 2.5 * fl));
      rg.addColorStop(0, `rgba(255,230,140,${0.8 * (1 - fl)})`); rg.addColorStop(1, 'rgba(255,230,140,0)');
      c.fillStyle = rg; c.fillRect(cx - lw * 4, cy - lw * 4, lw * 8, lw * 8);
    }
    padlock(c, lx + shake, ly - jump, lw, open);

    // confetti in the marks' colours
    const cq = t - OPEN;
    if (cq > 0) {
      const r = introRng(77);
      const ox = w / 2, oy = ly + lw * 0.4;
      for (let i = 0; i < 36; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 2.6, v = (300 + r() * 520) * u * (portrait ? 1.2 : 1);
        const x = ox + Math.cos(a) * v * cq + Math.sin(cq * 6 + i) * 10 * u;
        const y = oy + Math.sin(a) * v * cq + 700 * u * cq * cq;
        if (y > h) continue;
        c.save();
        c.translate(x, y); c.rotate(cq * (4 + r() * 6));
        c.fillStyle = hex([GREEN, AMBER, GOLD, TEAL, 0xe2566c][i % 5]);
        const sz = (8 + r() * 8) * u;
        c.fillRect(-sz / 2, -sz * 0.3, sz, sz * 0.6);
        c.restore();
      }
    }
  },
});
