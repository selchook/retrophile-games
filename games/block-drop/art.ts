import Phaser from 'phaser';

/** Painted textures for Block Drop: themed backdrops, the candy gems, the glass well and its frame, panels, buttons and glows. */

type Ctx = CanvasRenderingContext2D;

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void): string {
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return key;
  const c = tex.getContext();
  c.save();
  draw(c);
  c.restore();
  tex.refresh();
  return key;
}

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/**
 * Colour themes; every level moves to the next one. `rim` colours the well's frame and the panels;
 * `candy` is the level's four-flavour palette: the pieces take their colour from it (`flavour`),
 * so every level dresses the whole well, stack included, in new flavours.
 */
export const THEMES = [
  { top: '#1a1146', bottom: '#07051a', blobs: ['#8b5cff', '#3ea8ff', '#ff4fa3'], rim: 0x8b5cff, css: '#a98bff', candy: [0xff7ab8, 0xa58bff, 0x6fe3d0, 0xffd27a] },
  { top: '#0a2a4a', bottom: '#020a18', blobs: ['#3ee6ff', '#2a6bff', '#5dff9a'], rim: 0x3ec8ff, css: '#7fe0ff', candy: [0x5fd4ff, 0x8c9bff, 0x9dffcf, 0xe8f0ff] },
  { top: '#3a0f3a', bottom: '#12030f', blobs: ['#ff4fa3', '#ff8a3d', '#b36bff'], rim: 0xff4fa3, css: '#ff8ac8', candy: [0xff8fc4, 0xffb070, 0xc99bff, 0xffe08a] },
  { top: '#0d3326', bottom: '#020f0a', blobs: ['#5dff7a', '#00c2a8', '#ffd23f'], rim: 0x5dff7a, css: '#8dffa6', candy: [0x7dffa0, 0x3fd6c0, 0xffe07a, 0xc4ff6a] },
  { top: '#3d2408', bottom: '#120802', blobs: ['#ffd23f', '#ff8a3d', '#ff4040'], rim: 0xffb02e, css: '#ffd27a', candy: [0xffc857, 0xff8f5a, 0xff6b8f, 0xfff0b0] },
] as const;

/** Which of a level's four flavours each piece wears (I, J, L, O, S, T, Z); the motif tells them apart. */
export const FLAVOUR = [0, 1, 2, 3, 0, 1, 2];

/** Piece `p`'s colour in theme `theme`. */
export function flavour(p: number, theme: number): number {
  return THEMES[((theme % THEMES.length) + THEMES.length) % THEMES.length].candy[FLAVOUR[p] ?? 0];
}

const css = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
function mix(c: number, to: number, k: number): number {
  const ch = (s: number) => Math.round(((c >> s) & 255) * (1 - k) + ((to >> s) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/**
 * One candy gem: a soft rounded square of glowing glass in `col` (no bevel), lit from inside, a
 * curved gloss along its top left, a sparkle, and the piece's motif pressed in the middle
 * (0 ring, 1 dot, 2 diamond, 3 star, 4 plus, 5 twin dots, 6 cross; none when negative).
 */
export function paintGem(c: Ctx, x: number, y: number, s: number, col: number, motif: number): void {
  const r = s * 0.3;
  c.save();
  c.translate(x, y);
  // a dark halo so neighbours read apart
  rr(c, 0, 0, s, s, r); c.fillStyle = css(mix(col, 0x000000, 0.72), 0.9); c.fill();
  const i = s * 0.05;
  const g = c.createRadialGradient(s * 0.42, s * 0.38, s * 0.05, s * 0.5, s * 0.5, s * 0.7);
  g.addColorStop(0, css(mix(col, 0xffffff, 0.55)));
  g.addColorStop(0.45, css(col));
  g.addColorStop(1, css(mix(col, 0x000000, 0.35)));
  rr(c, i, i, s - 2 * i, s - 2 * i, r * 0.9); c.fillStyle = g; c.fill();
  // a soft inner rim
  c.lineWidth = Math.max(1, s * 0.035); c.strokeStyle = css(mix(col, 0xffffff, 0.6), 0.55);
  rr(c, i * 2.2, i * 2.2, s - i * 4.4, s - i * 4.4, r * 0.75); c.stroke();
  // the gloss: a curved crescent along the top left
  c.beginPath();
  c.ellipse(s * 0.38, s * 0.27, s * 0.26, s * 0.12, -0.5, 0, Math.PI * 2);
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.fill();
  c.beginPath(); c.arc(s * 0.74, s * 0.72, s * 0.045, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fill();
  // the motif (none when `motif` is negative)
  if (motif < 0) { c.restore(); return; }
  const m = s * 0.15, cx = s * 0.52, cy = s * 0.55;
  c.fillStyle = c.strokeStyle = css(mix(col, 0xffffff, 0.75), 0.8);
  c.lineWidth = Math.max(1.5, s * 0.06); c.lineCap = 'round';
  c.beginPath();
  switch (motif % 7) {
    case 0: c.arc(cx, cy, m, 0, Math.PI * 2); c.stroke(); break;
    case 1: c.arc(cx, cy, m * 0.8, 0, Math.PI * 2); c.fill(); break;
    case 2: c.moveTo(cx, cy - m * 1.2); c.lineTo(cx + m, cy); c.lineTo(cx, cy + m * 1.2); c.lineTo(cx - m, cy); c.closePath(); c.fill(); break;
    case 3:
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4 - Math.PI / 2, rad = k % 2 ? m * 0.45 : m * 1.3;
        if (k) c.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); else c.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      c.closePath(); c.fill(); break;
    case 4: c.moveTo(cx - m, cy); c.lineTo(cx + m, cy); c.moveTo(cx, cy - m); c.lineTo(cx, cy + m); c.stroke(); break;
    case 5: c.arc(cx - m * 0.7, cy - m * 0.5, m * 0.5, 0, Math.PI * 2); c.moveTo(cx + m * 1.2, cy + m * 0.5); c.arc(cx + m * 0.7, cy + m * 0.5, m * 0.5, 0, Math.PI * 2); c.fill(); break;
    default: c.moveTo(cx - m * 0.8, cy - m * 0.8); c.lineTo(cx + m * 0.8, cy + m * 0.8); c.moveTo(cx + m * 0.8, cy - m * 0.8); c.lineTo(cx - m * 0.8, cy + m * 0.8); c.stroke();
  }
  c.restore();
}

export const GEM_SIZE = 64;
/** Texture key of piece `p`'s gem in theme `theme`. */
export function gemKey(p: number, theme: number): string {
  return `bd-gem${((theme % THEMES.length) + THEMES.length) % THEMES.length}-${p}`;
}

/** Paints every piece's gem in every theme (35 small textures), once. */
export function makeGems(scene: Phaser.Scene): void {
  for (let k = 0; k < THEMES.length; k++) for (let p = 0; p < 7; p++) {
    make(scene, gemKey(p, k), GEM_SIZE, GEM_SIZE, (c) => paintGem(c, 0, 0, GEM_SIZE, flavour(p, k), p));
  }
}

/** Night backdrop for a theme: gradient, soft colour blooms, pixel stars and a faint diagonal weave. */
export function makeBackdrop(scene: Phaser.Scene, i: number, W = 720, H = 1280): string {
  const th = THEMES[i % THEMES.length];
  // the portrait screen keeps its old key; landscape paints the same night at the screen's own size
  const key = W === 720 && H === 1280 ? `bd-bg${i % THEMES.length}` : `bd-bg${i % THEMES.length}-${W}x${H}`;
  return make(scene, key, W, H, (c) => {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, th.top); g.addColorStop(1, th.bottom);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const rnd = seeded(21 + i);
    for (let k = 0; k < 6; k++) {
      const x = rnd() * W, y = rnd() * H, r = 220 + rnd() * 260, col = th.blobs[k % th.blobs.length];
      const b = c.createRadialGradient(x, y, 0, x, y, r);
      b.addColorStop(0, col + '30'); b.addColorStop(1, col + '00');
      c.fillStyle = b; c.fillRect(0, 0, W, H);
    }
    for (let k = 0; k < 120; k++) {
      c.fillStyle = `rgba(255,255,255,${0.1 + rnd() * 0.4})`;
      const s = rnd() < 0.85 ? 2 : 3;
      c.fillRect(Math.round(rnd() * W), Math.round(rnd() * H), s, s);
    }
    c.strokeStyle = 'rgba(255,255,255,0.025)'; c.lineWidth = 2;
    for (let x = -H; x < W; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + H, H); c.stroke(); }
  });
}

/**
 * The well: a deep glass case with a faint diamond lattice (not a cell grid), a soft dot where each
 * cell's centre falls, a glow pooled along the floor, an inner shadow and a highlight along the top.
 */
export function makeWell(scene: Phaser.Scene, cols: number, rows: number, cell: number): string {
  const pad = 10, w = cols * cell + pad * 2, h = rows * cell + pad * 2;
  return make(scene, `bd-well-${cols}x${rows}`, w, h, (c) => {
    rr(c, 0, 0, w, h, 26); c.fillStyle = 'rgba(4,3,14,0.84)'; c.fill();
    c.save(); rr(c, 0, 0, w, h, 26); c.clip();
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0.07)'); g.addColorStop(0.3, 'rgba(255,255,255,0.01)'); g.addColorStop(1, 'rgba(255,255,255,0.06)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // the lattice: diagonals through every second cell corner
    c.strokeStyle = 'rgba(255,255,255,0.035)'; c.lineWidth = 1.5;
    const step = cell * 2;
    for (let k = -h; k < w + h; k += step) {
      c.beginPath(); c.moveTo(pad + k, pad); c.lineTo(pad + k + h, pad + h); c.stroke();
      c.beginPath(); c.moveTo(pad + k, pad); c.lineTo(pad + k - h, pad + h); c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,0.07)';
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      c.beginPath(); c.arc(pad + x * cell + cell / 2, pad + y * cell + cell / 2, 2, 0, Math.PI * 2); c.fill();
    }
    const floor = c.createRadialGradient(w / 2, h, 0, w / 2, h, w * 0.7);
    floor.addColorStop(0, 'rgba(255,255,255,0.08)'); floor.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = floor; c.fillRect(0, 0, w, h);
    c.shadowColor = 'rgba(0,0,0,0.9)'; c.shadowBlur = 24;
    c.strokeStyle = 'rgba(0,0,0,0.9)'; c.lineWidth = 16; rr(c, -8, -8, w + 16, h + 16, 32); c.stroke();
    c.restore();
  });
}

/**
 * The well's frame, drawn in white so it can be tinted with the theme colour: a glowing double
 * line with rounded corners, a row of round studs down both sides and along the floor, a jewel
 * in each corner and a little crown of three studs over the top edge's middle.
 */
export function makeRim(scene: Phaser.Scene, key: string, w: number, h: number, r = 26): string {
  const p = 22;
  return make(scene, key, w + p * 2, h + p * 2, (c) => {
    c.save(); c.shadowColor = '#ffffff'; c.shadowBlur = 18;
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 6; rr(c, p, p, w, h, r); c.stroke(); c.restore();
    c.strokeStyle = '#ffffff'; c.lineWidth = 3; rr(c, p, p, w, h, r); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1.5; rr(c, p - 7, p - 7, w + 14, h + 14, r + 7); c.stroke();
    const stud = (x: number, y: number, rad: number): void => {
      c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
      c.beginPath(); c.arc(x, y, rad * 0.45, 0, Math.PI * 2); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fill();
    };
    for (let y = p + r + 30; y < p + h - r - 10; y += 92) { stud(p - 7, y, 4); stud(p + w + 7, y, 4); }
    for (let x = p + r + 40; x < p + w - r - 20; x += 92) stud(x, p + h + 7, 4);
    for (const [x, y] of [[p + 4, p + 4], [p + w - 4, p + 4], [p + 4, p + h - 4], [p + w - 4, p + h - 4]]) {
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4);
      c.fillStyle = '#ffffff'; c.fillRect(-8, -8, 16, 16);
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(-3, -3, 6, 6);
      c.restore();
    }
    stud(p + w / 2 - 18, p - 7, 4); stud(p + w / 2, p - 10, 6); stud(p + w / 2 + 18, p - 7, 4);
  });
}

/** A frosted glass panel (stash, next, stats). */
export function makeGlass(scene: Phaser.Scene, w: number, h: number, r = 16): string {
  const pad = 12;
  return make(scene, `bd-glass-${w}x${h}`, w + pad * 2, h + pad * 2, (c) => {
    c.save(); c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 16; c.shadowOffsetY = 6;
    rr(c, pad, pad, w, h, r); c.fillStyle = 'rgba(8,6,24,0.72)'; c.fill(); c.restore();
    const g = c.createLinearGradient(0, pad, 0, pad + h);
    g.addColorStop(0, 'rgba(255,255,255,0.13)'); g.addColorStop(0.45, 'rgba(255,255,255,0.02)'); g.addColorStop(1, 'rgba(255,255,255,0.05)');
    rr(c, pad, pad, w, h, r); c.fillStyle = g; c.fill();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.28)'; c.stroke();
  });
}

/** A chunky touch button in the given colour. */
export function makeButton(scene: Phaser.Scene, key: string, w: number, h: number, color: string): string {
  return make(scene, key, w + 8, h + 14, (c) => {
    c.fillStyle = 'rgba(0,0,0,0.55)'; rr(c, 4, 10, w, h, 18); c.fill();
    const g = c.createLinearGradient(0, 4, 0, 4 + h);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(10,8,30,0.95)');
    rr(c, 4, 4, w, h, 18); c.fillStyle = 'rgba(14,10,36,0.92)'; c.fill();
    c.globalAlpha = 0.55; rr(c, 4, 4, w, h, 18); c.fillStyle = g; c.fill(); c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,0.16)'; rr(c, 12, 10, w - 16, h * 0.32, 12); c.fill();
    c.save(); c.shadowColor = color; c.shadowBlur = 12;
    c.strokeStyle = color; c.lineWidth = 4; rr(c, 6, 6, w - 4, h - 4, 16); c.stroke(); c.restore();
  });
}

export function makeFx(scene: Phaser.Scene): void {
  make(scene, 'bd-glow', 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
  make(scene, 'bd-beam', 256, 64, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 256, 64);
  });
  // a vertical lane of light (for the active piece's columns)
  make(scene, 'bd-lane', 32, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.25, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,1)');
    c.fillStyle = g; c.fillRect(0, 0, 32, 256);
  });
  // the warning glow along the top of the well
  make(scene, 'bd-danger', 64, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(255,40,40,0.95)'); g.addColorStop(1, 'rgba(255,40,40,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 128);
  });
  make(scene, 'bd-ring', 128, 128, (c) => {
    c.strokeStyle = '#ffffff'; c.lineWidth = 6;
    c.beginPath(); c.arc(64, 64, 56, 0, Math.PI * 2); c.stroke();
  });
  // a four-point sparkle: the landing marks and the sparkles a cleared row sends up
  make(scene, 'bd-mark', 32, 32, (c) => {
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.35, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 32, 32);
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(16, 2); c.quadraticCurveTo(18, 14, 30, 16); c.quadraticCurveTo(18, 18, 16, 30); c.quadraticCurveTo(14, 18, 2, 16); c.quadraticCurveTo(14, 14, 16, 2); c.fill();
  });
  // ribbon behind the big line-clear words
  make(scene, 'bd-ribbon', 512, 120, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 120);
    g.addColorStop(0, 'rgba(12,8,30,0.92)'); g.addColorStop(1, 'rgba(4,3,12,0.92)');
    c.fillStyle = g; c.fillRect(0, 10, 512, 100);
    c.fillStyle = '#ffffff'; c.fillRect(0, 4, 512, 4); c.fillRect(0, 112, 512, 4);
  });
}
