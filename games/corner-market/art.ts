// Corner Market: the flat art the HUD and the screens use, painted into textures once (Boot, under
// the boot screen): stars, a padlock, the coin, the clock, the goods, the upgrades, the shoppers'
// speech bubble and its moods.
import Phaser from 'phaser';
import { PRODUCTS, UPGRADES, type UpgradeId } from './defs';
import { PRODUCT_ICON, coinIcon, clockIcon, shopperIcon, boxIcon, star, INK, css, RED, TEAL, SUN, CREAM, shade, rivet } from './paint';

type Draw = (c: CanvasRenderingContext2D, s: number) => void;

function bakeTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

const sq = (scene: Phaser.Scene, key: string, s: number, d: Draw) => bakeTex(scene, key, s, s, (c) => d(c, s));

// ------------------------------------------------------------------ upgrade icons

const shoes: Draw = (c, s) => {
  c.beginPath();
  c.moveTo(s * 0.1, s * 0.62); c.lineTo(s * 0.14, s * 0.36); c.quadraticCurveTo(s * 0.3, s * 0.3, s * 0.4, s * 0.42);
  c.lineTo(s * 0.58, s * 0.5); c.quadraticCurveTo(s * 0.9, s * 0.52, s * 0.9, s * 0.66); c.lineTo(s * 0.9, s * 0.72); c.lineTo(s * 0.1, s * 0.72); c.closePath();
  c.fillStyle = css(RED); c.fill(); c.lineWidth = s * 0.045; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  c.fillStyle = '#ffffff'; c.fillRect(s * 0.1, s * 0.66, s * 0.8, s * 0.08); c.strokeRect(s * 0.1, s * 0.66, s * 0.8, s * 0.08);
  c.lineWidth = s * 0.03; c.strokeStyle = '#ffffff';
  for (const x of [0.34, 0.42, 0.5]) { c.beginPath(); c.moveTo(s * x, s * 0.44); c.lineTo(s * (x + 0.06), s * 0.5); c.stroke(); }
  // speed lines
  c.strokeStyle = css(TEAL); c.lineWidth = s * 0.04; c.lineCap = 'round';
  for (const [y, l] of [[0.26, 0.2], [0.36, 0.14]]) { c.beginPath(); c.moveTo(s * 0.62, s * y); c.lineTo(s * (0.62 + l), s * y); c.stroke(); }
};
const cartUp: Draw = (c, s) => {
  for (let i = 0; i < 3; i++) { c.save(); c.translate(s * 0.14 + (i % 2) * s * 0.04, s * (0.5 - i * 0.22)); boxIcon(c, s * 0.62); c.restore(); }
  star(c, s * 0.82, s * 0.24, s * 0.1, css(SUN));
};
const scanner: Draw = (c, s) => {
  c.beginPath(); c.moveTo(s * 0.16, s * 0.3); c.lineTo(s * 0.64, s * 0.3); c.lineTo(s * 0.7, s * 0.48); c.lineTo(s * 0.44, s * 0.48); c.lineTo(s * 0.38, s * 0.86); c.lineTo(s * 0.22, s * 0.86); c.lineTo(s * 0.24, s * 0.48); c.lineTo(s * 0.16, s * 0.48); c.closePath();
  c.fillStyle = '#5a6a8a'; c.fill(); c.lineWidth = s * 0.045; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  c.fillStyle = '#ff5a4a'; c.fillRect(s * 0.6, s * 0.33, s * 0.06, s * 0.12);
  c.strokeStyle = 'rgba(255,90,74,0.85)'; c.lineWidth = s * 0.03;
  for (const a of [-0.25, 0, 0.25]) { c.beginPath(); c.moveTo(s * 0.68, s * 0.39); c.lineTo(s * 0.92, s * (0.39 + a)); c.stroke(); }
  // barcode
  c.fillStyle = INK;
  for (let i = 0; i < 7; i++) c.fillRect(s * (0.56 + i * 0.05), s * 0.66, s * (i % 3 ? 0.02 : 0.035), s * 0.2);
};
const shelves: Draw = (c, s) => {
  c.fillStyle = '#8a9ac8'; c.fillRect(s * 0.14, s * 0.12, s * 0.08, s * 0.78); c.fillRect(s * 0.78, s * 0.12, s * 0.08, s * 0.78);
  c.lineWidth = s * 0.04; c.strokeStyle = INK; c.strokeRect(s * 0.14, s * 0.12, s * 0.08, s * 0.78); c.strokeRect(s * 0.78, s * 0.12, s * 0.08, s * 0.78);
  for (const y of [0.34, 0.62, 0.86]) { c.fillStyle = '#c8d2f0'; c.fillRect(s * 0.14, s * y, s * 0.72, s * 0.05); c.strokeRect(s * 0.14, s * y, s * 0.72, s * 0.05); }
  const goods = [PRODUCT_ICON.cans, PRODUCT_ICON.milk, PRODUCT_ICON.bread, PRODUCT_ICON.drinks];
  goods.forEach((g, i) => { c.save(); c.translate(s * (0.2 + (i % 2) * 0.3), s * (0.08 + Math.floor(i / 2) * 0.28)); g(c, s * 0.3); c.restore(); });
};
const selfcheck: Draw = (c, s) => {
  c.fillStyle = '#6a7aa8'; c.beginPath(); c.roundRect(s * 0.22, s * 0.14, s * 0.56, s * 0.74, s * 0.06); c.fill();
  c.lineWidth = s * 0.045; c.strokeStyle = INK; c.stroke();
  c.fillStyle = '#9af0e0'; c.beginPath(); c.roundRect(s * 0.3, s * 0.22, s * 0.4, s * 0.26, s * 0.03); c.fill(); c.stroke();
  c.fillStyle = INK; c.font = `bold ${Math.round(s * 0.16)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('✓', s * 0.5, s * 0.36);
  c.fillStyle = '#d8dff0'; c.fillRect(s * 0.3, s * 0.58, s * 0.4, s * 0.06);
  c.fillStyle = css(SUN); c.beginPath(); c.arc(s * 0.62, s * 0.74, s * 0.05, 0, Math.PI * 2); c.fill();
};
const helperIcon: Draw = (c, s) => {
  c.fillStyle = '#ffd9b0'; c.beginPath(); c.arc(s * 0.5, s * 0.3, s * 0.16, 0, Math.PI * 2); c.fill();
  c.lineWidth = s * 0.045; c.strokeStyle = INK; c.stroke();
  c.fillStyle = '#3a2a2a'; c.beginPath(); c.arc(s * 0.5, s * 0.25, s * 0.16, Math.PI * 1.05, Math.PI * 1.95); c.fill();
  c.fillStyle = css(TEAL);
  c.beginPath(); c.moveTo(s * 0.2, s * 0.9); c.quadraticCurveTo(s * 0.2, s * 0.5, s * 0.5, s * 0.5); c.quadraticCurveTo(s * 0.8, s * 0.5, s * 0.8, s * 0.9); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(s * 0.38, s * 0.58, s * 0.24, s * 0.3, s * 0.04); c.fill(); c.lineWidth = s * 0.03; c.stroke();
  c.fillStyle = css(RED); c.fillRect(s * 0.44, s * 0.64, s * 0.12, s * 0.05);
};
const toys: Draw = (c, s) => {
  c.fillStyle = '#f4f0ff'; c.beginPath(); c.arc(s * 0.5, s * 0.36, s * 0.26, 0, Math.PI * 2); c.fill();
  c.lineWidth = s * 0.045; c.strokeStyle = INK; c.stroke();
  const balls = [['#ff6a8a', 0.4, 0.4], ['#5ac8ff', 0.58, 0.44], ['#ffd84a', 0.5, 0.26], ['#7ae07a', 0.38, 0.27]] as const;
  for (const [col, x, y] of balls) { c.fillStyle = col; c.beginPath(); c.arc(s * x, s * y, s * 0.08, 0, Math.PI * 2); c.fill(); c.lineWidth = s * 0.02; c.stroke(); }
  c.fillStyle = css(RED); c.beginPath(); c.roundRect(s * 0.3, s * 0.58, s * 0.4, s * 0.32, s * 0.05); c.fill(); c.lineWidth = s * 0.045; c.stroke();
  c.fillStyle = INK; c.fillRect(s * 0.44, s * 0.7, s * 0.12, s * 0.1);
  c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.ellipse(s * 0.4, s * 0.22, s * 0.06, s * 0.03, -0.6, 0, Math.PI * 2); c.fill();
};

export const UPGRADE_ICON: Record<UpgradeId, Draw> = { shoes, cart: cartUp, scanner, shelves, selfcheck, helper: helperIcon, toys };

// ------------------------------------------------------------------ the rest

/** The shoppers' speech bubble (white, with a tail at the bottom centre). */
function bubble(c: CanvasRenderingContext2D, w: number, h: number): void {
  const r = (h - 18) / 2;
  c.save();
  c.shadowColor = 'rgba(30,10,20,0.35)'; c.shadowBlur = 6; c.shadowOffsetY = 3;
  c.beginPath();
  c.roundRect(4, 4, w - 8, h - 22, r);
  c.moveTo(w / 2 - 12, h - 20); c.lineTo(w / 2, h - 4); c.lineTo(w / 2 + 12, h - 20);
  c.fillStyle = '#fffdf6'; c.fill();
  c.restore();
  c.lineWidth = 3.5; c.strokeStyle = INK;
  c.beginPath(); c.roundRect(4, 4, w - 8, h - 22, r); c.stroke();
  c.fillStyle = '#fffdf6'; c.beginPath(); c.moveTo(w / 2 - 12, h - 21); c.lineTo(w / 2, h - 5); c.lineTo(w / 2 + 12, h - 21); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(w / 2 - 12, h - 19); c.lineTo(w / 2, h - 5); c.lineTo(w / 2 + 12, h - 19); c.stroke();
}

const face = (happy: boolean): Draw => (c, s) => {
  c.fillStyle = happy ? '#ffd84a' : '#9ab8e8'; c.beginPath(); c.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2); c.fill();
  c.lineWidth = s * 0.06; c.strokeStyle = INK; c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(s * 0.36, s * 0.42, s * 0.05, 0, Math.PI * 2); c.arc(s * 0.64, s * 0.42, s * 0.05, 0, Math.PI * 2); c.fill();
  c.lineWidth = s * 0.06; c.lineCap = 'round'; c.beginPath();
  if (happy) c.arc(s / 2, s * 0.52, s * 0.18, 0.2, Math.PI - 0.2); else c.arc(s / 2, s * 0.78, s * 0.16, Math.PI + 0.35, -0.35);
  c.stroke();
  if (!happy) { c.fillStyle = '#5ac8ff'; c.beginPath(); c.ellipse(s * 0.72, s * 0.56, s * 0.04, s * 0.07, 0, 0, Math.PI * 2); c.fill(); }
};

const heart: Draw = (c, s) => {
  c.beginPath();
  c.moveTo(s / 2, s * 0.84);
  c.bezierCurveTo(s * 0.06, s * 0.52, s * 0.18, s * 0.12, s / 2, s * 0.32);
  c.bezierCurveTo(s * 0.82, s * 0.12, s * 0.94, s * 0.52, s / 2, s * 0.84);
  c.fillStyle = '#ff5a7a'; c.fill(); c.lineWidth = s * 0.06; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.ellipse(s * 0.34, s * 0.38, s * 0.07, s * 0.04, -0.7, 0, Math.PI * 2); c.fill();
};

export const till: Draw = (c, s) => {
  c.fillStyle = '#7a8ab8'; c.beginPath(); c.roundRect(s * 0.14, s * 0.44, s * 0.72, s * 0.4, s * 0.06); c.fill();
  c.lineWidth = s * 0.05; c.strokeStyle = INK; c.stroke();
  c.fillStyle = '#9af0e0'; c.beginPath(); c.roundRect(s * 0.3, s * 0.16, s * 0.4, s * 0.24, s * 0.03); c.fill(); c.stroke();
  c.fillStyle = CREAM ? '#fff4dc' : '#fff'; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) c.fillRect(s * (0.24 + i * 0.13), s * (0.52 + j * 0.13), s * 0.09, s * 0.08);
};

const lock: Draw = (c, s) => {
  c.lineWidth = s * 0.1; c.strokeStyle = INK; c.beginPath(); c.arc(s / 2, s * 0.42, s * 0.18, Math.PI, 0); c.stroke();
  c.lineWidth = s * 0.05; c.strokeStyle = '#d8dce8'; c.beginPath(); c.arc(s / 2, s * 0.42, s * 0.18, Math.PI, 0); c.stroke();
  c.fillStyle = css(SUN); c.beginPath(); c.roundRect(s * 0.22, s * 0.42, s * 0.56, s * 0.42, s * 0.06); c.fill();
  c.lineWidth = s * 0.06; c.strokeStyle = INK; c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(s / 2, s * 0.6, s * 0.06, 0, Math.PI * 2); c.fill(); c.fillRect(s * 0.47, s * 0.6, s * 0.06, s * 0.12);
};

export const productKey = (p: string): string => 'cm-p-' + p;
export const upgradeKey = (u: string): string => 'cm-u-' + u;

/** Paints every texture above once (idempotent). */
export function makeArt(scene: Phaser.Scene): void {
  sq(scene, 'cm-star', 96, (c, s) => star(c, s / 2, s / 2 + 2, s * 0.44, css(SUN)));
  sq(scene, 'cm-star-dim', 96, (c, s) => star(c, s / 2, s / 2 + 2, s * 0.44, 'rgba(255,255,255,0.25)', 'rgba(42,24,32,0.55)'));
  sq(scene, 'cm-lock', 64, lock);
  sq(scene, 'cm-dot', 16, (c, s) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(s / 2, s / 2, s * 0.32, 0, Math.PI * 2); c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); });
  sq(scene, 'cm-spark', 32, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,240,180,0.7)'); g.addColorStop(1, 'rgba(255,220,120,0)');
    c.fillStyle = g; c.fillRect(0, 0, s, s);
  });
  sq(scene, 'cm-coin', 64, coinIcon);
  sq(scene, 'cm-clock', 64, clockIcon);
  sq(scene, 'cm-shopper', 64, shopperIcon);
  sq(scene, 'cm-box', 64, boxIcon);
  sq(scene, 'cm-heart', 64, heart);
  sq(scene, 'cm-sad', 64, face(false));
  sq(scene, 'cm-happy', 64, face(true));
  sq(scene, 'cm-till', 64, till);
  sq(scene, 'cm-vip', 48, (c, s) => { c.fillStyle = css(RED); c.beginPath(); c.arc(s / 2, s / 2, s * 0.45, 0, Math.PI * 2); c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); star(c, s / 2, s / 2 + 1, s * 0.3, css(SUN), INK); });
  bakeTex(scene, 'cm-bubble', 96, 104, (c) => bubble(c, 96, 104));
  // a chevron between the steps of the loop on the goal card
  sq(scene, 'cm-next', 48, (c, s) => {
    c.beginPath(); c.moveTo(s * 0.3, s * 0.2); c.lineTo(s * 0.72, s * 0.5); c.lineTo(s * 0.3, s * 0.8);
    c.lineWidth = s * 0.14; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#c2362c'; c.stroke();
  });
  bakeTex(scene, 'cm-pill', 72, 30, (c) => {
    c.fillStyle = css(SUN); c.beginPath(); c.roundRect(2, 2, 68, 26, 13); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
  });
  bakeTex(scene, 'cm-tag', 210, 56, (c) => {
    // a price tag for the savings: a cream tag with a hole and a string
    c.fillStyle = css(shade(CREAM, -0.02)); c.beginPath(); c.moveTo(24, 4); c.lineTo(204, 4); c.lineTo(204, 52); c.lineTo(24, 52); c.lineTo(4, 28); c.closePath(); c.fill();
    c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    rivet(c, 22, 28, 5);
  });
  for (const p of PRODUCTS) sq(scene, productKey(p), 96, PRODUCT_ICON[p]);
  for (const u of UPGRADES) sq(scene, upgradeKey(u), 96, UPGRADE_ICON[u]);
}
