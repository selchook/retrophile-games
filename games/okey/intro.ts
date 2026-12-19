// Okey's boot intro (src/core/intro-kit.ts `sceneIntro`): the green felt table under its lamp,
// the maple rack in front with the hand in two rows, the middle pile and its face-up indicator.
// The top tile of the pile lifts and flips to a red 6, arcs into the gap in the red run, the run
// lights up tile by tile, and the spare black 6 is laid on the middle in a gold burst: okey!
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { NUM_COLORS } from './art';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const TILE_FONT = '"Fredoka", "Nunito", sans-serif';
const DRAW = [1.05, 1.4];           // the top tile lifts and flips
const FLY = [1.4, 1.85];            // it arcs into the gap
const RUN = 1.95;                   // the run lights up tile by tile
const DISCARD = [2.35, 2.72];         // the spare goes to the middle: the finish

// the hand: [colour 0 red · 1 yellow · 2 blue · 3 black, number] (number 0 = false joker), null = empty slot
type T = [number, number] | null;
const ROW1: T[] = [[0, 3], [0, 4], [0, 5], null, [0, 7], [0, 8], null, [3, 10], [1, 10], [2, 10], [0, 10], null, null, null];
const ROW2: T[] = [[2, 11], [2, 12], [2, 13], [2, 0], null, null, null, null, null, null, null, null, [3, 6], null];
const DRAWN: [number, number] = [0, 6];
const GAP = 3;                      // the slot the drawn tile fills
const SPARE = 12;                   // the spare's slot on the second row

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath(); c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

// tile faces painted once per kind and size
const tiles = new Map<string, HTMLCanvasElement>();
function tile(kind: [number, number] | 'back', tw: number): HTMLCanvasElement {
  const key = `${kind === 'back' ? 'b' : kind.join('-')}|${Math.round(tw)}`;
  const hit = tiles.get(key);
  if (hit) return hit;
  const th = tw * 1.39, pad = Math.ceil(tw * 0.12), side = tw * 0.13, rad = tw * 0.15;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(tw + pad * 2); cv.height = Math.ceil(th + pad * 2);
  const c = cv.getContext('2d')!;
  const face = kind !== 'back';
  c.save(); c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = tw * 0.1; c.shadowOffsetY = tw * 0.06;
  rr(c, pad, pad, tw, th, rad); c.fillStyle = face ? '#efe6d2' : '#d8c7a4'; c.fill(); c.restore();
  rr(c, pad, pad + th - side, tw, side, rad * 0.6); c.fillStyle = face ? '#cbbd9d' : '#b49c70'; c.fill();
  const g = c.createLinearGradient(0, pad, 0, pad + th - side);
  g.addColorStop(0, face ? '#fffaf0' : '#efe1c2'); g.addColorStop(1, face ? '#ece2cb' : '#d4c19b');
  rr(c, pad, pad, tw, th - side, rad); c.fillStyle = g; c.fill();
  c.strokeStyle = 'rgba(80,60,30,0.35)'; c.lineWidth = Math.max(1, tw * 0.025); rr(c, pad + 0.5, pad + 0.5, tw - 1, th - 1, rad); c.stroke();
  if (kind === 'back') {
    c.strokeStyle = 'rgba(120,80,30,0.45)'; c.lineWidth = tw * 0.05;
    rr(c, pad + tw * 0.16, pad + tw * 0.16, tw * 0.68, th - tw * 0.45, tw * 0.1); c.stroke();
  } else if (kind[1] === 0) {
    // the false joker's green star
    c.fillStyle = '#2a7a3d';
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, r = (i % 2 ? 0.15 : 0.36) * tw;
      const px = pad + tw / 2 + Math.cos(a) * r, py = pad + th * 0.45 + Math.sin(a) * r;
      if (i) c.lineTo(px, py); else c.moveTo(px, py);
    }
    c.closePath(); c.fill();
  } else {
    const [col, n] = kind;
    c.fillStyle = NUM_COLORS[col];
    c.font = `700 ${Math.round(tw * (n >= 10 ? 0.58 : 0.68))}px ${TILE_FONT}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(n), pad + tw / 2, pad + th * 0.4);
    c.beginPath(); c.arc(pad + tw / 2, pad + th * 0.72, tw * 0.105, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.arc(pad + tw / 2 - tw * 0.03, pad + th * 0.72 - tw * 0.03, tw * 0.032, 0, Math.PI * 2); c.fill();
  }
  if (kind === 'back' || document.fonts.check(`700 20px Fredoka`)) tiles.set(key, cv);
  return cv;
}

/** A tile centred at (x, y), scaled by `sx` across (a flip) and `k` overall, turned `rot`. */
function drawTile(c: CanvasRenderingContext2D, kind: [number, number] | 'back', tw: number, x: number, y: number, k = 1, sx = 1, rot = 0): void {
  const cv = tile(kind, tw);
  c.save();
  c.translate(x, y); c.rotate(rot); c.scale(sx * k, k);
  c.drawImage(cv, -cv.width / 2, -cv.height / 2);
  c.restore();
}

export const OKEY_INTRO = sceneIntro({
  background: '#2e1b0f',
  dimColor: '14,8,4',
  scene(c, t, w, h, u) {
    const cx = w / 2;
    // the table: a wooden rim round green felt, a lamp's warm pool in the middle
    const wood = c.createLinearGradient(0, 0, 0, h);
    wood.addColorStop(0, '#6b4226'); wood.addColorStop(0.5, '#4a2d19'); wood.addColorStop(1, '#2e1b0f');
    c.fillStyle = wood; c.fillRect(-20, -20, w + 40, h + 40);
    const m = 22 * u;
    const felt = c.createRadialGradient(cx, h * 0.42, 60 * u, cx, h / 2, Math.max(w, h) * 0.65);
    felt.addColorStop(0, '#1f8a55'); felt.addColorStop(0.6, '#136a40'); felt.addColorStop(1, '#0a4227');
    rr(c, m, m, w - m * 2, h - m * 2, 46 * u); c.fillStyle = felt; c.fill();
    c.strokeStyle = 'rgba(255,220,150,0.35)'; c.lineWidth = 2 * u; c.stroke();
    const fr = introRng(4);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = fr() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
      c.fillRect(m + fr() * (w - m * 2), m + fr() * (h - m * 2), 2 * u, 2 * u);
    }

    // sizes: a tile, a slot, the rack under the middle
    const tw = Math.min(56 * u, (w - 80 * u) / 14.6 - 6 * u), th = tw * 1.39;
    const slot = tw + 6 * u;
    const tall = h > w * 1.4;
    const midY = tall ? h * 0.3 : h * 0.28;
    const rackY = tall ? h * 0.6 : h * 0.62;
    const rackW = slot * 14 + 30 * u, rackH = th * 2 + 34 * u;
    const rowY = [rackY - th * 0.5 - 2 * u, rackY + th * 0.5 + 12 * u];
    const slotX = (i: number) => cx + (i - 6.5) * slot;
    c.strokeStyle = 'rgba(255,255,255,0.07)'; c.lineWidth = 3 * u;
    c.beginPath(); c.ellipse(cx, midY, 210 * u, 120 * u, 0, 0, Math.PI * 2); c.stroke();

    // the other seats' racks: rows of tile backs along the top and the sides
    const bw = tw * 0.62;
    for (let i = 0; i < 9; i++) drawTile(c, 'back', bw, cx + (i - 4) * (bw + 4 * u), m + bw * 1.2, 1, 1, Math.PI);
    if (!tall) for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) drawTile(c, 'back', bw, cx + sx * (w / 2 - m - bw * 1.1), midY + (i - 2.5) * (bw + 4 * u), 1, 1, sx * Math.PI / 2);

    // the middle: the face-down pile (a few stacked), the indicator face up beside it
    const pileX = cx - tw * 0.9, indX = cx + tw * 0.9;
    for (let k = 0; k < 4; k++) drawTile(c, 'back', tw, pileX - k * 1.5 * u, midY + k * 3 * u);
    drawTile(c, [1, 5], tw, indX, midY, 1, 1, 0.06);

    // the rack: maple, two shelves
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.4)'; rr(c, cx - rackW / 2 + 6 * u, rackY - rackH / 2 + 12 * u, rackW, rackH, 18 * u); c.fill();
    const rg = c.createLinearGradient(0, rackY - rackH / 2, 0, rackY + rackH / 2);
    rg.addColorStop(0, '#c98b4f'); rg.addColorStop(1, '#7b4a22');
    rr(c, cx - rackW / 2, rackY - rackH / 2, rackW, rackH, 18 * u); c.fillStyle = rg; c.fill();
    c.strokeStyle = 'rgba(255,230,190,0.5)'; c.lineWidth = 2 * u; c.stroke();
    for (const ry of rowY) {
      const lip = c.createLinearGradient(0, ry + th / 2 - 4 * u, 0, ry + th / 2 + 12 * u);
      lip.addColorStop(0, 'rgba(60,30,10,0)'); lip.addColorStop(0.5, 'rgba(60,30,10,0.7)'); lip.addColorStop(1, 'rgba(255,220,170,0.35)');
      c.fillStyle = lip; c.fillRect(cx - rackW / 2 + 10 * u, ry + th / 2 - 4 * u, rackW - 20 * u, 16 * u);
    }
    c.restore();

    // the hand; the run's tiles hop and glow in turn once the gap is filled
    const landed = t >= FLY[1];
    const hop = (i: number) => {
      if (i > 5) return 0;
      const p = seg(t, RUN + i * 0.07, RUN + i * 0.07 + 0.3);
      return Math.sin(p * Math.PI);
    };
    const gold = (x: number, y: number, a: number) => {
      if (a <= 0) return;
      const g = c.createRadialGradient(x, y, 2, x, y, tw * 1.1);
      g.addColorStop(0, `rgba(255,210,90,${0.7 * a})`); g.addColorStop(1, 'rgba(255,210,90,0)');
      c.fillStyle = g; c.fillRect(x - tw * 1.1, y - tw * 1.1, tw * 2.2, tw * 2.2);
    };
    ROW1.forEach((k, i) => {
      if (!k) return;
      const a = hop(i);
      gold(slotX(i), rowY[0], a);
      drawTile(c, k, tw, slotX(i), rowY[0] - a * 14 * u);
    });
    if (landed) {
      const a = hop(GAP);
      gold(slotX(GAP), rowY[0], Math.max(a, 1 - seg(t, FLY[1], FLY[1] + 0.3)));
      const bounce = 1 + 0.12 * Math.sin(seg(t, FLY[1], FLY[1] + 0.2) * Math.PI);
      drawTile(c, DRAWN, tw, slotX(GAP), rowY[0] - a * 14 * u, bounce);
    }
    ROW2.forEach((k, i) => {
      if (!k || (i === SPARE && t >= DISCARD[0])) return;
      drawTile(c, k, tw, slotX(i), rowY[1]);
    });

    // the drawn tile: lifts off the pile and flips face up, then arcs into the gap
    if (t >= DRAW[0] && !landed) {
      const lift = E.out(seg(t, DRAW[0], DRAW[1]));
      const flip = seg(t, DRAW[0] + 0.1, DRAW[1]);
      const fly = E.inOut(seg(t, FLY[0], FLY[1]));
      const x = lerp(pileX, slotX(GAP), fly);
      const y = lerp(midY - 40 * u * lift, rowY[0], fly) - Math.sin(fly * Math.PI) * 90 * u;
      const k = 1 + 0.25 * lift * (1 - fly);
      const sx = Math.abs(Math.cos(flip * Math.PI)) || 0.02;
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.beginPath(); c.ellipse(x + 8 * u, y + th * 0.6 + 30 * u * (1 - fly) * lift, tw * 0.5, tw * 0.16, 0, 0, Math.PI * 2); c.fill();
      drawTile(c, flip < 0.5 ? 'back' : DRAWN, tw, x, y, k, sx, (1 - fly) * 0.15 * lift);
    }

    // the finish: the spare rises off the rack and is laid on the middle
    if (t >= DISCARD[0]) {
      const p = E.inOut(seg(t, DISCARD[0], DISCARD[1]));
      const x = lerp(slotX(SPARE), cx, p), y = lerp(rowY[1], midY + th * 0.9, p) - Math.sin(p * Math.PI) * 120 * u;
      const slam = seg(t, DISCARD[1], DISCARD[1] + 0.18);
      const k = p < 1 ? 1 + 0.3 * Math.sin(p * Math.PI) : 1 + 0.15 * Math.sin(slam * Math.PI);
      if (p >= 1) gold(cx, midY + th * 0.9, 1 - seg(t, DISCARD[1], DISCARD[1] + 1.2) * 0.6);
      drawTile(c, [3, 6], tw, x, y, k, 1, (1 - p) * -0.3);
    }
    // the okey burst: gold rays, a ring and confetti dots in the four tile colours
    const b = t - DISCARD[1];
    if (b > 0) {
      const bx = cx, by = midY + th * 0.9;
      const ring = seg(t, DISCARD[1], DISCARD[1] + 0.6);
      if (ring < 1) {
        c.strokeStyle = `rgba(255,220,120,${1 - ring})`; c.lineWidth = 6 * u * (1 - ring);
        c.beginPath(); c.arc(bx, by, (30 + 220 * E.out(ring)) * u, 0, Math.PI * 2); c.stroke();
        c.save(); c.translate(bx, by); c.rotate(b * 0.6);
        c.fillStyle = `rgba(255,214,110,${0.35 * (1 - ring)})`;
        for (let i = 0; i < 12; i++) {
          c.rotate(Math.PI / 6);
          c.beginPath(); c.moveTo(0, 0); c.lineTo(-12 * u, (60 + 260 * ring) * u); c.lineTo(12 * u, (60 + 260 * ring) * u); c.closePath(); c.fill();
        }
        c.restore();
      }
      const r = introRng(17);
      for (let i = 0; i < 40; i++) {
        const a = r() * Math.PI * 2, v = (160 + r() * 340) * u, life = 1.2 + r() * 0.8;
        if (b > life) continue;
        const x = bx + Math.cos(a) * v * b, y = by + Math.sin(a) * v * b * 0.8 + 200 * u * b * b;
        c.globalAlpha = 1 - b / life;
        c.fillStyle = i % 5 === 4 ? '#ffd23f' : NUM_COLORS[i % 4];
        c.beginPath(); c.arc(x, y, (4 + r() * 4) * u, 0, Math.PI * 2); c.fill();
        c.globalAlpha = 1;
      }
    }
  },
});
