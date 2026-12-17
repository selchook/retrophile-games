// Crater Colony: the 2D art, painted once under the Ayvago intro (makeArt, from the theme's prebake):
//   - each module's icon (cc-icon-<id>) and the ground glyphs (cc-ground-<g>);
//   - the cards of the hand (cc-card-<id>-<state>): a hull card with the module's colour band, its
//     icon and a row of rule glyphs (what it likes, + in green, and dislikes, − in red), in the
//     size this orientation uses; the name is a painted label laid over it;
//   - small pieces: the deck's card back, stars, a padlock, a meteor and a rating glyph, a spark.
import Phaser from 'phaser';
import { bake, isLandscape } from '@core';
import { CARD_IDS, CARD_COLOR, type CardId } from './defs';
import { INK, CYAN, GOLD, css, shade, brushed, rivet, lightStrip, paintIcon, paintGround } from './paint';

export type CardState = 'up' | 'sel' | 'off';
export const CARD_STATES: CardState[] = ['up', 'sel', 'off'];

/** The hand's card size in this orientation (a column on the right in landscape, a row in portrait). */
export const cardSize = (): { w: number; h: number } => (isLandscape() ? { w: 196, h: 150 } : { w: 214, h: 178 });

type Glyph = { sign: 1 | -1 | 0; icon: string };
/** The rule row of each card: what lifts it (+) and what pulls it down (−). */
const RULE_GLYPHS: Record<CardId, Glyph[]> = {
  hab: [{ sign: 1, icon: 'green' }, { sign: 1, icon: 'hab' }, { sign: -1, icon: 'drill' }],
  green: [{ sign: 1, icon: 'hab' }, { sign: 1, icon: 'g-ice' }],
  power: [{ sign: 1, icon: 'g-any' }],
  drill: [{ sign: 1, icon: 'g-crystal' }],
  lab: [{ sign: 1, icon: 'hab' }, { sign: 1, icon: 'dish' }],
  dish: [{ sign: 1, icon: 'g-mix' }],
  pad: [{ sign: 1, icon: 'drill' }, { sign: 1, icon: 'g-cards' }],
  rail: [{ sign: 0, icon: 'g-reach' }],
  rover: [{ sign: 0, icon: 'g-rock' }],
};

export const iconKey = (id: string): string => 'cc-icon-' + id;
export const cardKey = (id: CardId, st: CardState): string => `cc-card-${id}-${st}-${cardSize().w}`;

export function makeArt(scene: Phaser.Scene): void {
  for (const id of [...CARD_IDS, 'hq'] as (CardId | 'hq')[]) bake(scene, iconKey(id), 128, 128, (c) => paintIcon(c, id, 128));
  for (const g of ['crystal', 'ice', 'rock', 'crater'] as const) bake(scene, 'cc-ground-' + g, 64, 64, (c) => paintGround(c, g, 64));
  bake(scene, 'cc-g-any', 64, 64, (c) => glyphAny(c, 64));
  bake(scene, 'cc-g-mix', 64, 64, (c) => glyphMix(c, 64));
  bake(scene, 'cc-g-cards', 64, 64, (c) => cardBack(c, 64, 2));
  bake(scene, 'cc-g-reach', 64, 64, (c) => glyphReach(c, 64));
  bake(scene, 'cc-cardback', 64, 64, (c) => cardBack(c, 64, 3));
  bake(scene, 'cc-star', 96, 96, (c) => star(c, 96, true));
  bake(scene, 'cc-star-dim', 96, 96, (c) => star(c, 96, false));
  bake(scene, 'cc-lock', 64, 64, (c) => lock(c, 64));
  bake(scene, 'cc-meteor', 64, 64, (c) => meteor(c, 64));
  bake(scene, 'cc-rating', 64, 64, (c) => ratingGlyph(c, 64));
  bake(scene, 'cc-spark', 32, 32, (c) => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
  const { w, h } = cardSize();
  for (const id of CARD_IDS) for (const st of CARD_STATES) bake(scene, cardKey(id, st), w + 24, h + 24, (c) => paintCard(c, id, st, w, h));
}

/** A card of the hand: 12 px of room round a w × h card for its glow. */
function paintCard(c: CanvasRenderingContext2D, id: CardId, st: CardState, w: number, h: number): void {
  const col = CARD_COLOR[id];
  c.save();
  c.translate(12, 12);
  if (st === 'sel') { c.save(); c.shadowColor = css(GOLD); c.shadowBlur = 16; c.fillStyle = css(GOLD); c.beginPath(); c.roundRect(0, 0, w, h, 14); c.fill(); c.restore(); }
  else { c.save(); c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 10; c.shadowOffsetY = 5; c.fillStyle = '#0a1322'; c.beginPath(); c.roundRect(0, 0, w, h, 14); c.fill(); c.restore(); }
  c.save(); c.beginPath(); c.roundRect(0, 0, w, h, 14); c.clip();
  brushed(c, 0, 0, w, h, st === 'off' ? 0x3a4250 : 0x243248, w + h + id.length * 7);
  // the module's colour band and a soft light behind the icon
  const band = st === 'off' ? 0x5a6272 : col;
  const g = c.createLinearGradient(0, 0, 0, h * 0.62);
  g.addColorStop(0, css(shade(band, 0.1), 0.95)); g.addColorStop(1, css(shade(band, -0.35), 0.0));
  c.fillStyle = g; c.fillRect(0, 0, w, h * 0.62);
  const rg = c.createRadialGradient(w / 2, h * 0.36, 4, w / 2, h * 0.36, h * 0.5);
  rg.addColorStop(0, 'rgba(255,255,255,0.28)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = rg; c.fillRect(0, 0, w, h);
  // the name's plate along the bottom
  c.fillStyle = 'rgba(4,10,20,0.72)'; c.fillRect(0, h - 38, w, 38);
  c.restore();
  // the icon
  const isz = Math.round(h * 0.6);
  c.save();
  if (st === 'off') c.globalAlpha = 0.45;
  c.translate(w * 0.34 - isz / 2, h * 0.04);
  paintIcon(c, id, isz);
  c.restore();
  // the rule glyphs in a column on the right
  const rules = RULE_GLYPHS[id];
  const gs = Math.min(34, (h - 56) / Math.max(1, rules.length) - 4);
  rules.forEach((r, k) => {
    const x = w - 22 - gs / 2, y = 10 + k * (gs + 6) + gs / 2 + (rules.length === 1 ? (h - 56) / 2 - gs / 2 : 0);
    c.save();
    if (st === 'off') c.globalAlpha = 0.5;
    c.fillStyle = 'rgba(4,10,20,0.55)'; c.beginPath(); c.roundRect(x - gs / 2 - 20, y - gs / 2 - 3, gs + 26, gs + 6, 8); c.fill();
    if (r.sign !== 0) sign(c, x - gs / 2 - 11, y, 7, r.sign);
    c.translate(x - gs / 2, y - gs / 2);
    if (r.icon.startsWith('g-')) {
      const g2 = r.icon.slice(2);
      if (g2 === 'ice' || g2 === 'crystal' || g2 === 'rock') paintGround(c, g2, gs);
      else if (g2 === 'any') glyphAny(c, gs);
      else if (g2 === 'mix') glyphMix(c, gs);
      else if (g2 === 'cards') cardBack(c, gs, 2);
      else if (g2 === 'reach') glyphReach(c, gs);
    } else paintIcon(c, r.icon as CardId, gs);
    c.restore();
  });
  // frame and rivets
  c.lineWidth = st === 'sel' ? 4 : 2.5;
  c.strokeStyle = st === 'sel' ? css(GOLD) : INK;
  c.beginPath(); c.roundRect(1, 1, w - 2, h - 2, 13); c.stroke();
  c.lineWidth = 1.2; c.strokeStyle = 'rgba(160,210,255,0.35)'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 11); c.stroke();
  lightStrip(c, 16, h - 44, w - 32, 5, st === 'sel' ? 1 : 0.4, st === 'off' ? 0x6a7282 : col);
  for (const [x, y] of [[9, 9], [w - 9, h - 47]] as [number, number][]) rivet(c, x, y, 2.6);
  c.restore();
}

function sign(c: CanvasRenderingContext2D, x: number, y: number, r: number, s: 1 | -1): void {
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = INK; c.lineWidth = 6;
  c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); if (s > 0) { c.moveTo(x, y - r); c.lineTo(x, y + r); } c.stroke();
  c.strokeStyle = s > 0 ? '#5aff8a' : '#ff5a5a'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); if (s > 0) { c.moveTo(x, y - r); c.lineTo(x, y + r); } c.stroke();
  c.restore();
}

/** Every neighbour: a centre square with four around it. */
function glyphAny(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  const sq = (x: number, y: number, col: string) => { c.fillStyle = col; c.beginPath(); c.roundRect((x - 13) * u, (y - 13) * u, 26 * u, 26 * u, 5 * u); c.fill(); c.lineWidth = 3 * u; c.strokeStyle = INK; c.stroke(); };
  sq(50, 50, '#ffc23a');
  for (const [x, y, col] of [[50, 18, '#4fa8ff'], [82, 50, '#5fd068'], [50, 82, '#b07cff'], [18, 50, '#ff8a3a']] as [number, number, string][]) sq(x, y, col);
}

/** Variety: three different modules' colours. */
function glyphMix(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  for (const [x, y, col] of [[30, 64, '#4fa8ff'], [70, 64, '#5fd068'], [50, 30, '#ff8a3a']] as [number, number, string][]) {
    c.fillStyle = col; c.beginPath(); c.arc(x * u, y * u, 20 * u, 0, Math.PI * 2); c.fill(); c.lineWidth = 3.5 * u; c.strokeStyle = INK; c.stroke();
  }
}

/** Reach: a long arrow over a gap. */
function glyphReach(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  c.fillStyle = '#5a564e'; c.beginPath(); c.ellipse(50 * u, 76 * u, 22 * u, 9 * u, 0, 0, Math.PI * 2); c.fill();
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [w, col] of [[14, INK], [8, css(CYAN)]] as [number, string][]) {
    c.strokeStyle = col; c.lineWidth = w * u;
    c.beginPath(); c.moveTo(10 * u, 56 * u); c.quadraticCurveTo(50 * u, 6 * u, 88 * u, 52 * u); c.stroke();
    c.beginPath(); c.moveTo(70 * u, 50 * u); c.lineTo(88 * u, 52 * u); c.lineTo(88 * u, 32 * u); c.stroke();
  }
}

/** A stack of supply cards (the deck chip, the landing pad's bonus). */
function cardBack(c: CanvasRenderingContext2D, s: number, n: number): void {
  const u = s / 100;
  for (let k = n - 1; k >= 0; k--) {
    c.save(); c.translate((30 + k * 12) * u, (52 - k * 8) * u); c.rotate(-0.12 + k * 0.12);
    c.fillStyle = '#243248'; c.beginPath(); c.roundRect(-22 * u, -30 * u, 44 * u, 60 * u, 6 * u); c.fill();
    c.lineWidth = 4 * u; c.strokeStyle = INK; c.stroke();
    c.lineWidth = 3 * u; c.strokeStyle = css(CYAN); c.beginPath(); c.roundRect(-15 * u, -23 * u, 30 * u, 46 * u, 4 * u); c.stroke();
    c.fillStyle = css(CYAN); c.beginPath(); c.arc(0, 0, 6 * u, 0, Math.PI * 2); c.fill();
    c.restore();
  }
}

function star(c: CanvasRenderingContext2D, s: number, on: boolean): void {
  const u = s / 100;
  c.save(); c.translate(50 * u, 52 * u);
  c.beginPath();
  for (let i = 0; i < 10; i++) { const r = (i % 2 ? 20 : 44) * u, a = -Math.PI / 2 + (i * Math.PI) / 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  c.closePath();
  if (on) {
    const g = c.createLinearGradient(0, -44 * u, 0, 44 * u); g.addColorStop(0, '#fff6c0'); g.addColorStop(0.5, '#ffd25a'); g.addColorStop(1, '#e08a1a');
    c.save(); c.shadowColor = 'rgba(255,210,90,0.8)'; c.shadowBlur = 10 * u; c.fillStyle = g; c.fill(); c.restore();
  } else { c.fillStyle = 'rgba(40,56,80,0.85)'; c.fill(); }
  c.lineWidth = 5 * u; c.strokeStyle = INK; c.stroke();
  c.restore();
}

function lock(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  c.lineWidth = 9 * u; c.strokeStyle = INK; c.beginPath(); c.arc(50 * u, 42 * u, 20 * u, Math.PI, 0); c.stroke();
  c.lineWidth = 5 * u; c.strokeStyle = '#b8c4d2'; c.stroke();
  c.fillStyle = '#ffc23a'; c.beginPath(); c.roundRect(24 * u, 42 * u, 52 * u, 42 * u, 7 * u); c.fill(); c.lineWidth = 5 * u; c.strokeStyle = INK; c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(50 * u, 60 * u, 6 * u, 0, Math.PI * 2); c.fill(); c.fillRect(47 * u, 60 * u, 6 * u, 14 * u);
}

function meteor(c: CanvasRenderingContext2D, s: number): void {
  const u = s / 100;
  const g = c.createLinearGradient(10 * u, 10 * u, 60 * u, 60 * u); g.addColorStop(0, 'rgba(255,170,60,0)'); g.addColorStop(1, 'rgba(255,190,90,0.95)');
  c.fillStyle = g; c.beginPath(); c.moveTo(8 * u, 14 * u); c.lineTo(70 * u, 50 * u); c.lineTo(50 * u, 70 * u); c.closePath(); c.fill();
  c.fillStyle = '#8a7a6a'; c.beginPath(); c.arc(66 * u, 66 * u, 22 * u, 0, Math.PI * 2); c.fill(); c.lineWidth = 5 * u; c.strokeStyle = INK; c.stroke();
  c.fillStyle = '#5a4e44'; c.beginPath(); c.arc(60 * u, 72 * u, 6 * u, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(74 * u, 60 * u, 4 * u, 0, Math.PI * 2); c.fill();
}

/** The rating chip's glyph: a dome under a small star. */
function ratingGlyph(c: CanvasRenderingContext2D, s: number): void {
  c.save(); c.translate(0, s * 0.08); paintIcon(c, 'hab', s * 0.9); c.restore();
  c.save(); c.translate(s * 0.55, 0); star(c, s * 0.45, true); c.restore();
}
