// Nine Men's Morris' boot intro (src/core/intro-kit.ts `sceneIntro`): the oak board on the walnut
// table under the tavern lamp, mid-game. An ivory stone lifts and slides along the inlaid line to
// close a mill on the top row, the mill flares gold, then a brass ring picks an ebony stone, which
// rises off the board in a puff of gold dust. Canvas only, the board and stones from board.ts.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { grain, paintBoard, paintStone } from './board';
import { POS } from './rules';

/** Stones from the start: point -> 1 ivory, 2 ebony. */
const START: Record<number, number> = { 0: 1, 2: 1, 4: 1, 10: 1, 17: 1, 9: 2, 13: 2, 16: 2, 21: 2, 6: 2, 20: 2 };
const FROM = 4, TO = 1;          // the ivory stone's slide
const MOVE = 1.15, LAND = 1.75;  // it lifts, it lands
const MILL = [0, 1, 2];
const TAKE = 13, PICK = 2.25, LIFT = 2.5; // the ebony stone taken

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

// painted once per size (device px)
let boardCache: { key: string; cv: HTMLCanvasElement; m: number } | null = null;
function boardSprite(g: number): { cv: HTMLCanvasElement; m: number } {
  const key = String(Math.round(g));
  if (boardCache?.key === key) return boardCache;
  const k = g / 100, pad = 50 * k, w = 6 * g + pad * 2, m = 70 * k;
  const cv = document.createElement('canvas');
  cv.width = cv.height = Math.ceil(w + m * 2);
  paintBoard(cv.getContext('2d')!, m, m, w, g, m + pad, m + pad);
  boardCache = { key, cv, m: m + pad };
  return boardCache;
}
const stoneCache = new Map<string, HTMLCanvasElement>();
function stoneSprite(r: number, side: number): HTMLCanvasElement {
  const key = `${Math.round(r)}|${side}`;
  let cv = stoneCache.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = cv.height = Math.ceil(r * 2.6);
    paintStone(cv.getContext('2d')!, r * 1.25, r * 1.25, r, side);
    stoneCache.set(key, cv);
  }
  return cv;
}
let tableCache: { key: string; cv: HTMLCanvasElement } | null = null;
/** The walnut table with its long grain. */
function tableSprite(w: number, h: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}`;
  if (tableCache?.key === key) return tableCache.cv;
  const cv = document.createElement('canvas');
  cv.width = Math.round(w); cv.height = Math.round(h);
  const c = cv.getContext('2d')!;
  const bg = c.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#3a2414'); bg.addColorStop(1, '#1a0f08');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  grain(c, 0, 0, w, h, 31, 1.4, Math.max(6, h / 80));
  tableCache = { key, cv };
  return cv;
}

export const MORRIS_INTRO = sceneIntro({
  background: '#1a0f08',
  dimColor: '14,8,4',
  scene(c, t, w, h, u, kit) {
    const land = w > h, dpr = kit.dpr;
    c.drawImage(tableSprite(w * Math.min(dpr, 1.5), h * Math.min(dpr, 1.5)), 0, 0, w, h);
    // the board: the grid unit g (one step between points), centred above the foot
    const g = land ? Math.min(h * 0.115, 84 * u) : Math.min(w * 0.125, 90 * u);
    const cx = w / 2, cy = land ? h * 0.48 : Math.min(h * 0.45, (h - 170 * u) / 2 + 10 * u);
    const flick = 1 + 0.025 * Math.sin(t * 6.3) + 0.015 * Math.sin(t * 15);
    const lamp = c.createRadialGradient(cx, cy - g, g * 0.5, cx, cy, g * 7 * flick);
    lamp.addColorStop(0, 'rgba(255,200,120,0.26)'); lamp.addColorStop(0.5, 'rgba(255,160,80,0.07)'); lamp.addColorStop(1, 'rgba(0,0,0,0.5)');
    c.fillStyle = lamp; c.fillRect(-20, -20, w + 40, h + 40);
    // a slow lean in on the board as the beat starts
    const z = 1 + 0.08 * E.inOut(seg(t, 0.8, 2.4));
    const rise = E.out(seg(t, 0.05, 0.9));
    c.save();
    c.translate(cx, cy + (1 - rise) * 26 * u); c.scale(z, z); c.translate(-cx, -cy);
    const B = boardSprite(g * dpr * 1.1), bk = 1 / (dpr * 1.1);
    const gx = cx - 3 * g, gy = cy - 3 * g;
    c.drawImage(B.cv, gx - B.m * bk, gy - B.m * bk, B.cv.width * bk, B.cv.height * bk);
    const px = (i: number) => gx + POS[i][0] * g, py = (i: number) => gy + POS[i][1] * g;
    const rs = g * 0.34;
    const put = (x: number, y: number, side: number, s = 1, a = 1, lift = 0) => {
      const sp = stoneSprite(rs * dpr * 1.2, side), k = s / (dpr * 1.2);
      c.globalAlpha = a;
      if (lift > 0) { // its shadow stays on the board as it lifts
        c.fillStyle = `rgba(0,0,0,${0.3 * a})`;
        c.beginPath(); c.ellipse(x + lift * 0.3, y + lift * 0.5, rs * s, rs * s * 0.9, 0, 0, Math.PI * 2); c.fill();
      }
      c.drawImage(sp, x - rs * 1.25 * s, y - rs * 1.25 * s - lift, sp.width * k, sp.height * k);
      c.globalAlpha = 1;
    };
    // the mill's glow under its three stones
    const mg = seg(t, LAND, LAND + 0.3);
    if (mg > 0) {
      const pulse = 0.85 + 0.15 * Math.sin(t * 8);
      const x1 = lerp(px(MILL[0]), px(MILL[2]), E.out(mg));
      c.lineCap = 'round';
      c.strokeStyle = `rgba(242,193,78,${0.45 * pulse})`; c.lineWidth = rs * 2.4;
      c.beginPath(); c.moveTo(px(MILL[0]), py(MILL[0])); c.lineTo(x1, py(MILL[2])); c.stroke();
      c.strokeStyle = `rgba(255,236,170,${0.9 * pulse})`; c.lineWidth = rs * 0.5;
      c.beginPath(); c.moveTo(px(MILL[0]), py(MILL[0])); c.lineTo(x1, py(MILL[2])); c.stroke();
    }
    for (const [k, side] of Object.entries(START)) {
      const i = Number(k);
      if (i === FROM || i === TAKE) continue;
      // the mill's stones hop in turn when it closes
      const mk = MILL.indexOf(i);
      const hop = mk >= 0 ? Math.sin(Math.PI * seg(t, LAND + 0.05 + mk * 0.08, LAND + 0.3 + mk * 0.08)) : 0;
      put(px(i), py(i), side, 1 + hop * 0.12, 1, hop * 12 * u);
    }
    // the slide: lift, glide along the inlaid line, set down with a bump
    const lift = Math.sin(Math.PI * Math.min(1, seg(t, MOVE, LAND)));
    const mv = E.inOut(seg(t, MOVE + 0.12, LAND - 0.08));
    const sx = lerp(px(FROM), px(TO), mv), sy = lerp(py(FROM), py(TO), mv);
    if (t > MOVE - 0.35 && t < MOVE + 0.05) { // the stone is chosen: a pulsing brass ring
      const a = seg(t, MOVE - 0.35, MOVE - 0.2);
      c.strokeStyle = `rgba(255,214,110,${a})`; c.lineWidth = 3 * u;
      c.beginPath(); c.arc(px(FROM), py(FROM), rs * (1.25 + 0.08 * Math.sin(t * 20)), 0, Math.PI * 2); c.stroke();
    }
    const bump = seg(t, LAND, LAND + 0.25);
    put(sx, sy, 1, 1 + lift * 0.16 - Math.sin(Math.PI * bump) * 0.06, 1, lift * 18 * u);
    if (bump > 0 && bump < 1) {
      c.strokeStyle = `rgba(255,236,190,${0.8 * (1 - bump)})`; c.lineWidth = 2.5 * u;
      c.beginPath(); c.arc(px(TO), py(TO), rs * (1 + bump * 1.3), 0, Math.PI * 2); c.stroke();
    }
    // the rival stone taken: a brass ring finds it, it rises, turns to dust and is gone
    const tx = px(TAKE), ty = py(TAKE);
    const ring = seg(t, PICK, PICK + 0.2);
    if (ring > 0 && t < LIFT + 0.1) {
      c.strokeStyle = `rgba(242,193,78,${ring})`; c.lineWidth = 3.5 * u;
      c.beginPath(); c.arc(tx, ty, rs * lerp(2.2, 1.3, E.out(ring)) * (1 + 0.06 * Math.sin(t * 24)), 0, Math.PI * 2); c.stroke();
    }
    const up = seg(t, LIFT, LIFT + 0.4);
    if (up < 1) put(tx, ty, 2, 1 + up * 0.3, 1 - up, E.out(up) * 50 * u);
    if (up > 0) {
      const s = t - LIFT, r = introRng(13);
      for (let i = 0; i < 26; i++) {
        const a = r() * Math.PI * 2, v = (40 + r() * 170) * u, life = 0.5 + r() * 0.6;
        if (s > life) continue;
        const f = 1 - s / life;
        c.fillStyle = i % 3 ? `rgba(242,193,78,${f})` : `rgba(255,248,220,${f})`;
        const q = Math.max(1.5, 4.5 * u * f);
        c.fillRect(tx + Math.cos(a) * v * s - q / 2, ty - 40 * u * E.out(up) + Math.sin(a) * v * s - q / 2 - 30 * u * s, q, q);
      }
      const fl = 1 - seg(t, LIFT, LIFT + 0.3);
      if (fl > 0) {
        c.fillStyle = `rgba(255,236,190,${0.6 * fl})`;
        c.beginPath(); c.arc(tx, ty - 30 * u, rs * (1.2 + (1 - fl) * 1.5), 0, Math.PI * 2); c.fill();
      }
    }
    c.restore();
  },
});
