// Crater Colony's boot intro (src/core/intro-kit.ts `sceneIntro`): the colony's plot on the grey
// lunar plain under a ringed planet. A hand of hull-plate module cards slides in; one card flies
// to a glowing cell and a habitat dome drops in with a puff of moon dust, a greenhouse follows,
// lit corridors join them to the base, and the whole colony's lamps come on in a cyan wave.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { paintIcon, paintGround, brushed, rivet, lightStrip, stars, CYAN, ORANGE, TEAL, INK, css } from './paint';
import type { CardId } from './defs';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const N = 5;
type Mod = { id: CardId | 'hq'; i: number; j: number; at: number };
// the modules standing when the intro opens, then the two the cards build
const START: Mod[] = [
  { id: 'hq', i: 2, j: 2, at: -1 }, { id: 'power', i: 1, j: 2, at: -1 },
  { id: 'drill', i: 2, j: 1, at: -1 }, { id: 'dish', i: 1, j: 1, at: -1 },
];
const BUILT: Mod[] = [{ id: 'hab', i: 2, j: 3, at: 2.0 }, { id: 'green', i: 3, j: 2, at: 2.72 }];
const HAND: CardId[] = ['hab', 'green', 'lab'];
const PICK = [1.4, 2.12];          // each card lifts
const FLY = 0.42;                  // and flies to its cell
const LINKS: [number, number, number, number, number][] = [[1, 2, 2, 2, -1], [2, 1, 2, 2, -1], [1, 1, 1, 2, -1], [2, 3, 2, 2, 2.08], [3, 2, 2, 2, 2.8]];
const LIGHTS = 3.0;                // the colony's lamps come on

interface Layout { tw: number; cx: number; cy: number; horizon: number; land: boolean; cardW: number; cardH: number; cards: { x: number; y: number }[] }

function layout(w: number, h: number, u: number): Layout {
  const land = w > h;
  if (land) {
    const tw = Math.min(165 * u, (h - 230 * u) / 2.2, w * 0.13);
    const cardW = 150 * u, cardH = 118 * u;
    const bx = w * 0.42;
    const cards = [0, 1, 2].map((k) => ({ x: Math.min(w - cardW * 0.6, bx + tw * 2.84 + cardW * 0.75), y: h * 0.22 + k * (cardH + 16 * u) }));
    return { tw, cx: bx, cy: (h - 150 * u) * 0.55, horizon: h * 0.2, land, cardW, cardH, cards };
  }
  const tw = Math.min(w * 0.163, 140 * u);
  const cardW = 180 * u, cardH = 148 * u;
  const cy = h * 0.41;
  const cards = [-1, 0, 1].map((k) => ({ x: w / 2 + k * (cardW + 24 * u), y: cy + tw * 1.45 + cardH * 0.85 }));
  return { tw, cx: w / 2, cy, horizon: h * 0.18, land, cardW, cardH, cards };
}

const tileAt = (L: Layout, i: number, j: number) => ({ x: L.cx + (i - j) * L.tw / 2, y: L.cy + (i + j - (N - 1)) * L.tw / 4 });

// layers painted once per size: the sky and plain with the plot, the icons, the cards
const cache = new Map<string, HTMLCanvasElement>();
function painted(key: string, w: number, h: number, k: number, draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const id = `${key}|${Math.round(w)}x${Math.round(h)}|${k}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
  const c = cv.getContext('2d')!;
  c.scale(k, k);
  draw(c);
  cache.set(id, cv);
  return cv;
}

function diamond(c: CanvasRenderingContext2D, x: number, y: number, tw: number, inset = 0): void {
  const a = tw / 2 - inset, b = tw / 4 - inset / 2;
  c.beginPath(); c.moveTo(x, y - b); c.lineTo(x + a, y); c.lineTo(x, y + b); c.lineTo(x - a, y); c.closePath();
}

function backdrop(c: CanvasRenderingContext2D, w: number, h: number, u: number, L: Layout): void {
  const sky = c.createLinearGradient(0, 0, 0, L.horizon);
  sky.addColorStop(0, '#060c20'); sky.addColorStop(1, '#183056');
  c.fillStyle = sky; c.fillRect(0, 0, w, L.horizon + 2);
  stars(c, 0, 0, w, L.horizon - 10 * u, Math.round(w * L.horizon / 9000 / u), 7);
  // the ringed planet
  c.save(); c.translate(w * (L.land ? 0.14 : 0.78), L.horizon * 0.45); c.rotate(-0.35);
  const pr = 40 * u;
  c.beginPath(); c.ellipse(0, 0, pr * 1.8, pr * 0.5, 0, Math.PI, Math.PI * 2); c.lineWidth = 5 * u; c.strokeStyle = 'rgba(255,214,140,0.9)'; c.stroke();
  const pg = c.createRadialGradient(-pr * 0.3, -pr * 0.3, pr * 0.1, 0, 0, pr);
  pg.addColorStop(0, '#ffe2a8'); pg.addColorStop(1, '#e0702c');
  c.fillStyle = pg; c.beginPath(); c.arc(0, 0, pr, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(0, 0, pr * 1.8, pr * 0.5, 0, 0, Math.PI); c.stroke();
  c.restore();
  // the plain: pale regolith, distant ridges, craters
  const g = c.createLinearGradient(0, L.horizon, 0, h);
  g.addColorStop(0, '#8c8a86'); g.addColorStop(0.25, '#c2bfb8'); g.addColorStop(1, '#9d9a93');
  c.fillStyle = g; c.fillRect(0, L.horizon, w, h - L.horizon);
  c.fillStyle = '#6f6c68';
  c.beginPath(); c.moveTo(0, L.horizon);
  for (let x = 0; x <= w + 40; x += 40 * u) c.lineTo(x, L.horizon - (Math.sin(x / (90 * u)) * 0.5 + 0.5) * 14 * u - (Math.sin(x / (37 * u)) * 0.5 + 0.5) * 6 * u);
  c.lineTo(w, L.horizon + 2); c.lineTo(0, L.horizon + 2); c.closePath(); c.fill();
  const r = introRng(23);
  for (let i = 0; i < 26; i++) {
    const y = lerp(L.horizon + 20 * u, h, r()), x = r() * w, d = (y - L.horizon) / (h - L.horizon);
    const rx = (16 + r() * 50) * u * (0.4 + d), ry = rx * 0.34;
    c.fillStyle = 'rgba(70,66,60,0.35)'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.ellipse(x, y + ry * 0.4, rx, ry * 0.7, 0, 0, Math.PI); c.fill();
    c.fillStyle = 'rgba(40,36,32,0.3)'; c.beginPath(); c.ellipse(x, y - ry * 0.1, rx * 0.72, ry * 0.55, 0, Math.PI, Math.PI * 2); c.fill();
  }
  // the plot: a hull-rimmed slab of tiles with two crystal deposits and an ice patch
  const ctr = tileAt(L, 2, 2), tw = L.tw;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.25)';
  c.beginPath(); c.moveTo(ctr.x, ctr.y - tw * 1.45 + tw * 0.08); c.lineTo(ctr.x + tw * 2.9, ctr.y + tw * 0.08); c.lineTo(ctr.x, ctr.y + tw * 1.45 + tw * 0.12); c.lineTo(ctr.x - tw * 2.9, ctr.y + tw * 0.08); c.closePath(); c.fill();
  c.fillStyle = '#3a4a62';
  c.beginPath(); c.moveTo(ctr.x, ctr.y - tw * 1.42); c.lineTo(ctr.x + tw * 2.84, ctr.y); c.lineTo(ctr.x, ctr.y + tw * 1.42); c.lineTo(ctr.x - tw * 2.84, ctr.y); c.closePath(); c.fill();
  c.lineWidth = 3 * u; c.strokeStyle = css(CYAN, 0.55); c.stroke();
  c.restore();
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const p = tileAt(L, i, j);
    diamond(c, p.x, p.y, tw, 3 * u);
    c.fillStyle = (i + j) % 2 ? '#d7d4cd' : '#c8c5be'; c.fill();
    c.lineWidth = 1.5 * u; c.strokeStyle = 'rgba(10,19,34,0.35)'; c.stroke();
  }
  for (const [i, j, gk] of [[0, 3, 'crystal'], [4, 1, 'crystal'], [3, 4, 'ice'], [0, 0, 'rock']] as const) {
    const p = tileAt(L, i, j), s = tw * 0.62;
    c.save(); c.translate(p.x - s / 2, p.y - s * 0.72); paintGround(c, gk, s); c.restore();
  }
}

function card(c: CanvasRenderingContext2D, id: CardId, w: number, h: number): void {
  const r = Math.min(w, h) * 0.12;
  c.save();
  c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, r); c.clip();
  brushed(c, 0, 0, w, h, id === 'hab' ? ORANGE : TEAL, 5);
  c.fillStyle = 'rgba(8,16,30,0.55)'; c.beginPath(); c.roundRect(w * 0.1, h * 0.09, w * 0.8, h * 0.66, r * 0.6); c.fill();
  c.restore();
  c.save(); c.translate(w * 0.5 - h * 0.34, h * 0.08); paintIcon(c, id, h * 0.68); c.restore();
  lightStrip(c, w * 0.16, h * 0.8, w * 0.68, h * 0.1, 0.8);
  rivet(c, w * 0.08, h * 0.85, Math.max(2, h * 0.03)); rivet(c, w * 0.92, h * 0.85, Math.max(2, h * 0.03));
  c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, r); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
}

export const CRATER_COLONY_INTRO = sceneIntro({
  background: '#060c20',
  dimColor: '6,10,24',
  scene(c, t, w, h, u, kit) {
    const L = layout(w, h, u), k = kit.dpr, tw = L.tw;
    // a small jolt as each module lands
    const jolt = BUILT.reduce((a, m) => a + Math.max(0, 1 - seg(t, m.at, m.at + 0.25)) * (t >= m.at ? 1 : 0), 0);
    const jy = jolt > 0 ? Math.sin(t * 70) * 4 * u * jolt : 0;
    c.save();
    c.translate(0, jy);
    c.drawImage(painted('bg', w, h, k, (g) => backdrop(g, w, h, u, L)), 0, 0, w, h);
    // twinkling stars above the ridge
    const tr = introRng(91);
    for (let i = 0; i < 14; i++) {
      const x = tr() * w, y = tr() * L.horizon * 0.85, a = 0.5 + 0.5 * Math.sin(t * (2 + tr() * 3) + i);
      c.fillStyle = `rgba(200,240,255,${0.8 * a})`; c.fillRect(x - 1.5 * u, y - 0.5 * u, 3 * u, u); c.fillRect(x - 0.5 * u, y - 1.5 * u, u, 3 * u);
    }
    // the legal cells glow while a card is picked
    const picking = PICK.map((p0) => seg(t, p0, p0 + 0.15) * (1 - seg(t, p0 + FLY + 0.05, p0 + FLY + 0.2))).reduce((a, b) => Math.max(a, b), 0);
    if (picking > 0) {
      const pulse = 0.55 + 0.45 * Math.sin(t * 14);
      for (const [i, j] of [[2, 3], [3, 2], [1, 3], [3, 1], [0, 2]]) {
        if (BUILT.some((m) => m.i === i && m.j === j && t >= m.at)) continue;
        const p = tileAt(L, i, j);
        diamond(c, p.x, p.y, tw, 5 * u);
        c.fillStyle = css(CYAN, 0.25 * picking * pulse); c.fill();
        c.lineWidth = 3 * u; c.strokeStyle = css(CYAN, 0.9 * picking); c.stroke();
      }
    }
    // the corridors, glowing as they reach out
    for (const [i0, j0, i1, j1, at] of LINKS) {
      const p = E.out(seg(t, at, at + 0.22));
      if (p <= 0) continue;
      const a = tileAt(L, i0, j0), b = tileAt(L, i1, j1);
      const x = lerp(a.x, b.x, p), y = lerp(a.y, b.y, p);
      c.lineCap = 'round';
      c.lineWidth = tw * 0.13; c.strokeStyle = INK; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(x, y); c.stroke();
      c.lineWidth = tw * 0.09; c.strokeStyle = '#c7d1dc'; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(x, y); c.stroke();
      const run = (t * 1.6) % 1;
      c.fillStyle = css(CYAN, 0.9);
      c.beginPath(); c.arc(lerp(a.x, x, run), lerp(a.y, y, run), tw * 0.03, 0, Math.PI * 2); c.fill();
    }
    // the modules, back to front
    const mods = [...START, ...BUILT].sort((a, b) => a.i + a.j - (b.i + b.j));
    const S = tw * 0.98;
    for (const m of mods) {
      const p = tileAt(L, m.i, m.j);
      let drop = 0, sq = 1, alpha = 1;
      if (m.at > 0) {
        if (t < m.at - 0.3) continue;
        const d = seg(t, m.at - 0.3, m.at);
        drop = (1 - d * d) * tw * 1.6;
        alpha = Math.min(1, d * 3);
        const b = seg(t, m.at, m.at + 0.25);
        sq = b > 0 && b < 1 ? 1 - Math.sin(b * Math.PI) * 0.14 : 1;
        if (t < m.at) {
          // its shadow grows on the cell as it falls
          c.fillStyle = `rgba(0,0,0,${0.3 * d})`;
          c.beginPath(); c.ellipse(p.x, p.y, tw * 0.32 * d, tw * 0.1 * d, 0, 0, Math.PI * 2); c.fill();
        }
      }
      const img = painted('m-' + m.id, S, S, k, (g) => paintIcon(g, m.id, S));
      c.save();
      c.globalAlpha = alpha;
      c.translate(p.x, p.y - drop);
      c.scale(2 - sq, sq);
      c.drawImage(img, -S / 2, -S * 0.8, S, S);
      c.restore();
      // the lamp on each module, lit by the colony wave
      const wave = seg(t, LIGHTS + (m.i + m.j) * 0.06, LIGHTS + 0.25 + (m.i + m.j) * 0.06);
      if (wave > 0 && (m.at < 0 || t > m.at)) {
        const gl = c.createRadialGradient(p.x, p.y - S * 0.45, 2, p.x, p.y - S * 0.45, S * 0.7);
        const a = 0.55 * wave * (0.8 + 0.2 * Math.sin(t * 5 + m.i));
        gl.addColorStop(0, css(CYAN, a)); gl.addColorStop(1, css(CYAN, 0));
        c.fillStyle = gl; c.fillRect(p.x - S * 0.7, p.y - S * 1.15, S * 1.4, S * 1.4);
      }
    }
    // dust puffs and rising sparkles when a module lands
    for (const m of BUILT) {
      const s = t - m.at;
      if (s < 0 || s > 1) continue;
      const p = tileAt(L, m.i, m.j);
      const q = E.out(Math.min(1, s / 0.6));
      c.strokeStyle = `rgba(235,232,225,${0.7 * (1 - q)})`; c.lineWidth = 6 * u * (1 - q) + 1;
      c.beginPath(); c.ellipse(p.x, p.y, tw * (0.3 + 0.5 * q), tw * (0.1 + 0.17 * q), 0, 0, Math.PI * 2); c.stroke();
      const r = introRng(m.i * 7 + m.j);
      for (let n = 0; n < 9; n++) {
        const a = r() * Math.PI * 2, d = tw * (0.2 + 0.6 * q) * (0.6 + r() * 0.4);
        c.fillStyle = `rgba(210,206,198,${0.6 * (1 - q)})`;
        c.beginPath(); c.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.35 - 14 * u * q, (4 + r() * 5) * u * (1 - q * 0.5), 0, Math.PI * 2); c.fill();
      }
      // gold sparkles over the neighbours it scores with
      for (const nb of [[m.i - 1, m.j], [m.i, m.j - 1], [m.i + 1, m.j], [m.i, m.j + 1]]) {
        const has = [...START, ...BUILT].some((o) => o.i === nb[0] && o.j === nb[1] && (o.at < 0 || o.at < m.at));
        if (!has) continue;
        const np = tileAt(L, nb[0], nb[1]);
        const ss = seg(t, m.at + 0.12, m.at + 0.9);
        if (ss <= 0 || ss >= 1) continue;
        const y = np.y - S * 0.9 - 40 * u * E.out(ss), sz = 12 * u * (1 - ss * 0.6);
        c.fillStyle = `rgba(255,210,90,${1 - ss})`;
        c.beginPath(); c.moveTo(np.x, y - sz); c.lineTo(np.x + sz * 0.3, y - sz * 0.3); c.lineTo(np.x + sz, y); c.lineTo(np.x + sz * 0.3, y + sz * 0.3);
        c.lineTo(np.x, y + sz); c.lineTo(np.x - sz * 0.3, y + sz * 0.3); c.lineTo(np.x - sz, y); c.lineTo(np.x - sz * 0.3, y - sz * 0.3); c.closePath(); c.fill();
      }
    }
    // a rover trundles along the plot's front edge
    const rv = tileAt(L, lerp(-0.9, 4.6, (t * 0.09) % 1), 4.9);
    const RS = tw * 0.6;
    c.drawImage(painted('m-rover', RS, RS, k, (g) => paintIcon(g, 'rover', RS)), rv.x - RS / 2, rv.y - RS * 0.8, RS, RS);
    // the hand of cards
    const inP = E.out(seg(t, 0.9, 1.35));
    HAND.forEach((id, n) => {
      const home = L.cards[n];
      const enter = L.land ? { x: home.x + w * 0.35 * (1 - inP), y: home.y } : { x: home.x, y: home.y + h * 0.3 * (1 - inP) };
      let x = enter.x, y = enter.y, sc = 1, a = 1;
      const pick = PICK[n];
      if (pick !== undefined && t > pick) {
        const lift = E.outBack(seg(t, pick, pick + 0.15));
        const fly = E.inOut(seg(t, pick + 0.15, pick + FLY));
        const goal = tileAt(L, BUILT[n].i, BUILT[n].j);
        x = lerp(enter.x, goal.x, fly);
        y = lerp(enter.y - 16 * u * lift, goal.y - tw * 0.4, fly);
        sc = lerp(1 + 0.08 * lift, 0.3, fly);
        a = 1 - seg(t, pick + FLY - 0.1, pick + FLY);
        if (a <= 0) return;
      }
      const cw = L.cardW, ch = L.cardH;
      const img = painted('c-' + id, cw, ch, k, (g) => card(g, id, cw, ch));
      c.save();
      c.globalAlpha = a;
      c.translate(x, y); c.scale(sc, sc);
      c.drawImage(img, -cw / 2, -ch / 2, cw, ch);
      if (pick !== undefined && t > pick) {
        c.lineWidth = 4 * u; c.strokeStyle = '#ffd25a';
        c.beginPath(); c.roundRect(-cw / 2, -ch / 2, cw, ch, Math.min(cw, ch) * 0.12); c.stroke();
      }
      c.restore();
    });
    // the colony powering up: a soft cyan sweep across the plain
    const sw = seg(t, LIGHTS, LIGHTS + 0.8);
    if (sw > 0 && sw < 1) {
      const ctr = tileAt(L, 2, 2);
      c.strokeStyle = css(CYAN, 0.7 * (1 - sw)); c.lineWidth = 8 * u * (1 - sw) + 1;
      c.beginPath(); c.ellipse(ctr.x, ctr.y, tw * 3.2 * E.out(sw) + 10, tw * 1.6 * E.out(sw) + 5, 0, 0, Math.PI * 2); c.stroke();
    }
    c.restore();
  },
});
