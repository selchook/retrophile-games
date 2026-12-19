// Tile Triple's boot intro (src/core/intro-kit.ts `sceneIntro`): the green felt table with a pile
// of cream animal tiles over the wooden tray. Three chick tiles are picked off the top one by one
// and hop into the tray beside a frog and a pig; the third makes a triple, the chicks pop in a
// burst of yellow stars and the tiles under them light up as free; then the Tile Triple logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

type Animal = 'chick' | 'frog' | 'pig' | 'panda';
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const CREAM = '#fff4dc', WOOD = '#b8925a', EDGE = '#6b4a22';

function chick(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = '#f7c21a';
  c.beginPath(); c.ellipse(x - r * 0.12, y - r * 0.98, r * 0.16, r * 0.3, -0.4, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(x + r * 0.14, y - r * 1.0, r * 0.14, r * 0.26, 0.4, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffe98a'; c.beginPath(); c.ellipse(x - r * 0.3, y - r * 0.42, r * 0.36, r * 0.2, -0.5, 0, Math.PI * 2); c.fill();
  eyes(c, x, y, r, 0.36);
  c.fillStyle = '#ff8a1a';
  c.beginPath(); c.moveTo(x - r * 0.2, y + r * 0.1); c.lineTo(x + r * 0.2, y + r * 0.1); c.lineTo(x, y + r * 0.42); c.closePath(); c.fill();
}

function frog(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = '#4cc85e';
  for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * 0.48, y - r * 0.62, r * 0.36, 0, Math.PI * 2); c.fill(); }
  c.beginPath(); c.ellipse(x, y + r * 0.08, r * 1.05, r * 0.82, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#8ee89a'; c.beginPath(); c.ellipse(x, y + r * 0.38, r * 0.7, r * 0.36, 0, 0, Math.PI * 2); c.fill();
  for (const s of [-1, 1]) {
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + s * r * 0.48, y - r * 0.64, r * 0.24, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1d2a14'; c.beginPath(); c.arc(x + s * r * 0.48, y - r * 0.62, r * 0.12, 0, Math.PI * 2); c.fill();
  }
  c.strokeStyle = '#1d5a24'; c.lineWidth = r * 0.08; c.lineCap = 'round';
  c.beginPath(); c.arc(x, y + r * 0.02, r * 0.42, 0.35, Math.PI - 0.35); c.stroke();
}

function pig(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = '#f48fb8';
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * r * 0.35, y - r * 0.8); c.lineTo(x + s * r * 0.95, y - r * 1.05); c.lineTo(x + s * r * 0.85, y - r * 0.4); c.closePath(); c.fill(); }
  c.fillStyle = '#ffb3cf'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  eyes(c, x, y - r * 0.12, r, 0.38);
  c.fillStyle = '#f48fb8'; c.beginPath(); c.ellipse(x, y + r * 0.32, r * 0.36, r * 0.26, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#b8486e';
  for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * r * 0.13, y + r * 0.32, r * 0.06, r * 0.1, 0, 0, Math.PI * 2); c.fill(); }
}

function panda(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.fillStyle = '#4a4a4f';
  for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * 0.78, y - r * 0.62, r * 0.38, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = r * 0.05; c.stroke();
  for (const s of [-1, 1]) {
    c.fillStyle = '#4a4a4f'; c.beginPath(); c.ellipse(x + s * r * 0.38, y - r * 0.05, r * 0.27, r * 0.31, s * -0.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + s * r * 0.38, y - r * 0.08, r * 0.12, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = '#3a3a40'; c.beginPath(); c.ellipse(x, y + r * 0.3, r * 0.16, r * 0.1, 0, 0, Math.PI * 2); c.fill();
}

function eyes(c: CanvasRenderingContext2D, x: number, y: number, r: number, gap: number): void {
  for (const s of [-1, 1]) {
    c.fillStyle = '#2a1a10'; c.beginPath(); c.arc(x + s * r * gap, y - r * 0.08, r * 0.13, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + s * r * gap + r * 0.04, y - r * 0.13, r * 0.05, 0, Math.PI * 2); c.fill();
  }
}

const FACES: Record<Animal, (c: CanvasRenderingContext2D, x: number, y: number, r: number) => void> = { chick, frog, pig, panda };
const BURST: Record<Animal, string> = { chick: '#ffd23f', frog: '#5dff7a', pig: '#ff8fd8', panda: '#ffffff' };

// the tiles, painted once per animal and size: a cream face on a wooden lip with a brown edge
const sprites = new Map<string, HTMLCanvasElement>();
function tileSprite(a: Animal, tw: number, th: number, dpr: number): HTMLCanvasElement {
  const key = `${a}|${Math.round(tw * dpr)}`;
  const hit = sprites.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(tw * dpr); cv.height = Math.ceil(th * dpr);
  const c = cv.getContext('2d')!;
  c.scale(dpr, dpr);
  const r = tw * 0.18, lip = th * 0.08;
  c.fillStyle = WOOD; c.beginPath(); c.roundRect(1, lip, tw - 2, th - lip - 1, r); c.fill();
  c.fillStyle = CREAM; c.beginPath(); c.roundRect(1, 1, tw - 2, th - lip * 1.6, r); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.roundRect(tw * 0.12, th * 0.05, tw * 0.76, th * 0.07, th * 0.035); c.fill();
  c.strokeStyle = EDGE; c.lineWidth = Math.max(1.5, tw * 0.035); c.beginPath(); c.roundRect(1, 1, tw - 2, th - 2, r); c.stroke();
  FACES[a](c, tw / 2, th * 0.47, tw * 0.27);
  sprites.set(key, cv);
  return cv;
}

interface Tile { col: number; row: number; layer: number; a: Animal; pick?: number }

// the pile: a 5 × 3 base, 4 × 2 on it (half a tile in), and two on top; the chicks are the picks
const PICKS = [1.12, 1.56, 2.0];
const HOP = 0.34;
const TRIPLE = PICKS[2] + HOP + 0.12;
const BASE: Animal[] = ['pig', 'panda', 'frog', 'pig', 'panda', 'frog', 'pig', 'panda', 'frog', 'panda', 'panda', 'frog', 'pig', 'frog', 'pig'];
const MID: Animal[] = ['frog', 'chick', 'panda', 'pig', 'pig', 'frog', 'panda', 'frog'];
const TILES: Tile[] = [
  ...BASE.map((a, i) => ({ col: i % 5, row: Math.floor(i / 5), layer: 0, a })),
  ...MID.map((a, i) => ({ col: 0.5 + (i % 4), row: 0.5 + Math.floor(i / 4), layer: 1, a, pick: i === 1 ? PICKS[2] : undefined })),
  { col: 1, row: 1, layer: 2, a: 'chick', pick: PICKS[0] },
  { col: 3, row: 1, layer: 2, a: 'chick', pick: PICKS[1] },
];

export const TILE_INTRO = sceneIntro({
  background: '#10261a',
  dimColor: '6,16,10',
  scene(c, t, w, h, u, kit) {
    const land = w > h, cx = w / 2;
    // the felt: a green gradient with its weave, a pool of light and faint paw prints
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#24503a'); bg.addColorStop(0.6, '#1d3b2a'); bg.addColorStop(1, '#10261a');
    c.fillStyle = bg; c.fillRect(-20, -20, w + 40, h + 40);
    const pool = c.createRadialGradient(cx, h * 0.38, 20 * u, cx, h * 0.4, Math.max(w, h) * 0.55);
    pool.addColorStop(0, 'rgba(255,240,190,0.18)'); pool.addColorStop(1, 'rgba(255,240,190,0)');
    c.fillStyle = pool; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 12; i++) {
      const q = i / 11, s = 1.6 * u;
      c.save();
      c.translate(w * (0.04 + q * 0.92), h * (0.9 - q * 0.8) + Math.sin(i * 1.3) * 30 * u + (i % 2 ? 16 : -16) * u);
      c.rotate(-0.6 + Math.sin(i) * 0.2);
      c.beginPath(); c.ellipse(0, 4 * s, 7 * s, 6 * s, 0, 0, Math.PI * 2); c.fill();
      for (const [tx, ty] of [[-7, -5], [-2.5, -9], [2.5, -9], [7, -5]]) { c.beginPath(); c.ellipse(tx * s, ty * s, 2.4 * s, 3 * s, 0, 0, Math.PI * 2); c.fill(); }
      c.restore();
    }

    const tw = (land ? 92 : 126) * u, th = tw * 1.09, lift = 7 * u * (land ? 1 : 1.3);
    const bx = cx - (5 * tw) / 2, by = h * (land ? 0.34 : 0.38) - (3 * th) / 2;
    // the tray: seven slots in dark wood, as wide as the screen allows
    const sw = Math.min(tw, (w - 60 * u) / 7.56), sh = sw * 1.09;
    const slotW = sw * 1.08, trayW = slotW * 7 + 24 * u, trayH = sh * 1.12;
    const trayY = land ? Math.min(h * 0.71, h - 175 * u - trayH / 2) : by + 3 * th + 190 * u;
    const slotX = (i: number) => cx + (i - 3) * slotW;
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.roundRect(cx - trayW / 2 + 4 * u, trayY - trayH / 2 + 8 * u, trayW, trayH, 20 * u); c.fill();
    c.fillStyle = 'rgba(43,26,16,0.97)'; c.beginPath(); c.roundRect(cx - trayW / 2, trayY - trayH / 2, trayW, trayH, 20 * u); c.fill();
    c.strokeStyle = WOOD; c.lineWidth = 6 * u; c.stroke();
    for (let i = 0; i < 7; i++) {
      c.fillStyle = 'rgba(0,0,0,0.35)';
      c.beginPath(); c.roundRect(slotX(i) - slotW / 2 + 4 * u, trayY - sh * 0.5, slotW - 8 * u, sh, 12 * u); c.fill();
    }
    // the frog and the pig already in the tray
    for (const [i, a] of [[0, 'frog'], [1, 'pig']] as const) c.drawImage(tileSprite(a, tw, th, kit.dpr), slotX(i) - sw / 2, trayY - sh / 2, sw, sh);

    const pos = (tl: Tile) => ({ x: bx + tl.col * tw + tw / 2, y: by + tl.row * th + th / 2 - tl.layer * lift });
    const covers = (top: Tile, low: Tile) => top.layer > low.layer && Math.abs(top.col - low.col) < 1 && Math.abs(top.row - low.row) < 1;
    const popT = seg(t, TRIPLE, TRIPLE + 0.3);
    TILES.forEach((tl, idx) => {
      const p = pos(tl);
      const off = tl.pick !== undefined ? seg(t, tl.pick, tl.pick + HOP) : 0;
      if (off > 0) return;                               // drawn below as it hops
      // dealt in: each tile bounces down onto the pile under the opening
      const d = E.outBack(seg(t, 0.15 + idx * 0.03 + tl.layer * 0.12, 0.5 + idx * 0.03 + tl.layer * 0.12));
      if (d <= 0) return;
      const img = tileSprite(tl.a, tw, th, kit.dpr);
      const y = p.y - (1 - d) * 60 * u;
      c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.roundRect(p.x - tw / 2 + 3 * u, y - th / 2 + 6 * u, tw, th, tw * 0.18); c.fill();
      c.globalAlpha = Math.min(1, d * 1.5);
      c.drawImage(img, p.x - tw / 2, y - th / 2, tw, th);
      // a covered tile is shaded; it lights up once the tiles on it have gone
      const coveredBy = TILES.filter((o) => covers(o, tl));
      if (coveredBy.length) {
        const freed = Math.min(...coveredBy.map((o) => (o.pick !== undefined ? seg(t, o.pick, o.pick + 0.25) : 0)));
        c.fillStyle = `rgba(20,30,20,${0.42 * (1 - freed)})`;
        c.beginPath(); c.roundRect(p.x - tw / 2, y - th / 2, tw, th, tw * 0.18); c.fill();
      }
      // a picked tile rises a little before it hops
      c.globalAlpha = 1;
    });
    // the chicks hop to slots 2, 3 and 4, then pop as a triple
    const r = introRng(7);
    TILES.filter((tl) => tl.pick !== undefined).forEach((tl, k) => {
      const go = seg(t, tl.pick!, tl.pick! + HOP);
      if (go <= 0 || popT >= 1) return;
      const from = pos(tl), to = { x: slotX(2 + k), y: trayY };
      const e = E.inOut(go);
      const x = lerp(from.x, to.x, e), y = lerp(from.y, to.y, e) - Math.sin(Math.PI * go) * 90 * u;
      const land0 = seg(t, tl.pick! + HOP, tl.pick! + HOP + 0.18);
      let sc = lerp(1, sw / tw, e) * (1 + 0.15 * Math.sin(Math.PI * go)) * (1 + 0.12 * Math.sin(Math.PI * land0));
      sc *= 1 + 0.35 * E.out(popT);
      c.globalAlpha = 1 - popT;
      c.drawImage(tileSprite('chick', tw, th, kit.dpr), x - tw * sc / 2, y - th * sc / 2, tw * sc, th * sc);
      const glow = seg(t, TRIPLE - 0.12, TRIPLE);
      if (glow > 0) {
        c.fillStyle = `rgba(255,236,140,${0.6 * glow})`;
        c.beginPath(); c.roundRect(x - tw * sc / 2, y - th * sc / 2, tw * sc, th * sc, tw * 0.18 * sc); c.fill();
      }
      c.globalAlpha = 1;
    });
    // the triple's burst: stars and a ring from the middle chick
    const s = t - TRIPLE;
    if (s > 0) {
      const ox = slotX(3), oy = trayY;
      const ring = seg(t, TRIPLE, TRIPLE + 0.5);
      if (ring < 1) {
        c.strokeStyle = `rgba(255,210,63,${1 - ring})`; c.lineWidth = 6 * u * (1 - ring) + 1;
        c.beginPath(); c.ellipse(ox, oy, slotW * 2.2 * E.out(ring), sh * 0.9 * E.out(ring), 0, 0, Math.PI * 2); c.stroke();
      }
      for (let k = 0; k < 24; k++) {
        const a = -Math.PI * r(), v = (180 + r() * 380) * u, life = 0.7 + r() * 0.6, sx0 = slotX(2 + (k % 3));
        if (s > life) continue;
        const q = s / life;
        c.globalAlpha = 1 - q * q;
        c.fillStyle = k % 4 === 0 ? '#ffffff' : BURST.chick;
        star(c, sx0 + Math.cos(a) * v * s, oy + Math.sin(a) * v * s + 260 * u * s * s, (k % 3 ? 9 : 13) * u, s * 5 + k);
      }
      c.globalAlpha = 1;
    }
  },
});

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
    if (i) c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath(); c.fill();
  c.restore();
}
