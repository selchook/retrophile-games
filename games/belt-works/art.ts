// Belt Works: the flat art the HUD and the screens use, painted into textures once (Boot, under the
// boot screen): stars, a padlock, a spark, every part (eight colours, loose or boxed), a belt piece
// for the belt-count chip, a tick and a cross, the machines' icons for the map's NEW line.
import Phaser from 'phaser';
import { MIX_COLOR, type Part } from './defs';
import { INK, css, shade, star, partIcon, cog, hazard, STEEL, STEEL_DARK, ORANGE, SUN, GO, STOP } from './paint';

type Draw = (c: CanvasRenderingContext2D, s: number) => void;

function bakeTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.getContext());
  tex.refresh();
}

const sq = (scene: Phaser.Scene, key: string, s: number, d: Draw) => bakeTex(scene, key, s, s, (c) => d(c, s));

export const partKey = (p: Part): string => `bw-part-${p.mix}${p.boxed ? 'b' : ''}`;

const lock: Draw = (c, s) => {
  c.lineWidth = s * 0.1; c.strokeStyle = INK; c.beginPath(); c.arc(s / 2, s * 0.42, s * 0.2, Math.PI, 0); c.stroke();
  c.lineWidth = s * 0.06; c.strokeStyle = '#c8ccf0'; c.beginPath(); c.arc(s / 2, s * 0.42, s * 0.2, Math.PI, 0); c.stroke();
  c.fillStyle = css(ORANGE); c.beginPath(); c.roundRect(s * 0.2, s * 0.42, s * 0.6, s * 0.46, s * 0.08); c.fill();
  c.lineWidth = s * 0.06; c.strokeStyle = INK; c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(s / 2, s * 0.6, s * 0.07, 0, Math.PI * 2); c.fill(); c.fillRect(s * 0.47, s * 0.6, s * 0.06, s * 0.16);
};

const belt: Draw = (c, s) => {
  c.fillStyle = css(STEEL_DARK); c.beginPath(); c.roundRect(s * 0.06, s * 0.3, s * 0.88, s * 0.42, s * 0.1); c.fill();
  c.lineWidth = s * 0.05; c.strokeStyle = INK; c.stroke();
  c.fillStyle = css(shade(STEEL, 0.2)); c.beginPath(); c.roundRect(s * 0.12, s * 0.36, s * 0.76, s * 0.3, s * 0.06); c.fill();
  c.fillStyle = css(SUN);
  for (let i = 0; i < 2; i++) {
    const x = s * (0.36 + i * 0.24), y = s * 0.51;
    c.beginPath(); c.moveTo(x - s * 0.06, y - s * 0.12); c.lineTo(x + s * 0.06, y); c.lineTo(x - s * 0.06, y + s * 0.12); c.lineTo(x - s * 0.11, y + s * 0.12); c.lineTo(x, y); c.lineTo(x - s * 0.11, y - s * 0.12); c.closePath(); c.fill();
  }
};

const tick: Draw = (c, s) => {
  c.fillStyle = css(GO); c.beginPath(); c.arc(s / 2, s / 2, s * 0.44, 0, Math.PI * 2); c.fill();
  c.lineWidth = s * 0.07; c.strokeStyle = INK; c.stroke();
  c.lineWidth = s * 0.12; c.strokeStyle = '#ffffff'; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(s * 0.28, s * 0.52); c.lineTo(s * 0.44, s * 0.68); c.lineTo(s * 0.73, s * 0.34); c.stroke();
};

const cross: Draw = (c, s) => {
  c.fillStyle = css(STOP); c.beginPath(); c.arc(s / 2, s / 2, s * 0.44, 0, Math.PI * 2); c.fill();
  c.lineWidth = s * 0.07; c.strokeStyle = INK; c.stroke();
  c.lineWidth = s * 0.12; c.strokeStyle = '#ffffff'; c.lineCap = 'round';
  c.beginPath(); c.moveTo(s * 0.32, s * 0.32); c.lineTo(s * 0.68, s * 0.68); c.moveTo(s * 0.68, s * 0.32); c.lineTo(s * 0.32, s * 0.68); c.stroke();
};

const spark: Draw = (c, s) => {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,220,150,0.8)'); g.addColorStop(1, 'rgba(255,170,80,0)');
  c.fillStyle = g; c.fillRect(0, 0, s, s);
  star(c, s / 2, s / 2, s * 0.3, '#ffffff', null);
};

/** A paint can in a colour (the painters on the map's NEW line). */
const paintCan = (col: number): Draw => (c, s) => {
  c.fillStyle = css(shade(col, -0.3)); c.beginPath(); c.ellipse(s / 2, s * 0.82, s * 0.3, s * 0.08, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#c8ccec'; c.fillRect(s * 0.2, s * 0.3, s * 0.6, s * 0.52);
  c.fillStyle = css(col); c.fillRect(s * 0.2, s * 0.44, s * 0.6, s * 0.26);
  c.lineWidth = s * 0.05; c.strokeStyle = INK; c.strokeRect(s * 0.2, s * 0.3, s * 0.6, s * 0.52);
  c.fillStyle = css(col); c.beginPath(); c.ellipse(s / 2, s * 0.3, s * 0.3, s * 0.08, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(s * 0.62, s * 0.3); c.quadraticCurveTo(s * 0.72, s * 0.16, s * 0.6, s * 0.1); c.lineWidth = s * 0.04; c.stroke();
  c.fillStyle = css(col); c.beginPath(); c.moveTo(s * 0.32, s * 0.3); c.quadraticCurveTo(s * 0.26, s * 0.5, s * 0.3, s * 0.56); c.quadraticCurveTo(s * 0.36, s * 0.5, s * 0.34, s * 0.3); c.fill();
};

/** The scanner's icon: an arch with a beam and two arrows (match straight on, the rest aside). */
const scanner: Draw = (c, s) => {
  c.fillStyle = css(STEEL); c.beginPath(); c.roundRect(s * 0.14, s * 0.18, s * 0.72, s * 0.2, s * 0.05); c.fill();
  c.fillRect(s * 0.14, s * 0.18, s * 0.12, s * 0.64); c.fillRect(s * 0.74, s * 0.18, s * 0.12, s * 0.64);
  c.lineWidth = s * 0.045; c.strokeStyle = INK; c.strokeRect(s * 0.14, s * 0.18, s * 0.72, s * 0.64);
  c.fillStyle = 'rgba(255,90,74,0.6)'; c.beginPath(); c.moveTo(s * 0.36, s * 0.38); c.lineTo(s * 0.64, s * 0.38); c.lineTo(s * 0.7, s * 0.8); c.lineTo(s * 0.3, s * 0.8); c.closePath(); c.fill();
  c.fillStyle = '#ff5a4a'; c.fillRect(s * 0.4, s * 0.34, s * 0.2, s * 0.06);
};

const packer: Draw = (c, s) => partIcon(c, s, { mix: 0, boxed: true });

const crossing: Draw = (c, s) => {
  c.fillStyle = css(STEEL_DARK); c.beginPath(); c.roundRect(s * 0.1, s * 0.1, s * 0.8, s * 0.8, s * 0.1); c.fill();
  c.lineWidth = s * 0.05; c.strokeStyle = INK; c.stroke();
  c.fillStyle = css(SUN);
  c.fillRect(s * 0.44, s * 0.16, s * 0.12, s * 0.68); c.fillRect(s * 0.16, s * 0.44, s * 0.68, s * 0.12);
};

const fixed: Draw = (c, s) => {
  c.save(); c.beginPath(); c.roundRect(s * 0.08, s * 0.28, s * 0.84, s * 0.44, s * 0.1); c.clip();
  hazard(c, 0, 0, s, s, s * 0.12); c.restore();
  c.lineWidth = s * 0.05; c.strokeStyle = INK; c.beginPath(); c.roundRect(s * 0.08, s * 0.28, s * 0.84, s * 0.44, s * 0.1); c.stroke();
};

const merge: Draw = (c, s) => {
  c.lineWidth = s * 0.12; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = css(SUN);
  c.beginPath(); c.moveTo(s * 0.12, s * 0.22); c.lineTo(s * 0.45, s * 0.5); c.lineTo(s * 0.88, s * 0.5); c.moveTo(s * 0.12, s * 0.78); c.lineTo(s * 0.45, s * 0.5); c.stroke();
};

/** Paints every texture the HUD and the screens use (Boot). */
export function makeArt(scene: Phaser.Scene): void {
  sq(scene, 'bw-star', 96, (c, s) => star(c, s / 2, s / 2 + 2, s * 0.44, css(SUN)));
  sq(scene, 'bw-star-dim', 96, (c, s) => star(c, s / 2, s / 2 + 2, s * 0.44, 'rgba(40,42,90,0.55)', 'rgba(20,20,50,0.6)'));
  sq(scene, 'bw-lock', 64, lock);
  sq(scene, 'bw-belt', 64, belt);
  sq(scene, 'bw-tick', 64, tick);
  sq(scene, 'bw-cross', 64, cross);
  sq(scene, 'bw-spark', 64, spark);
  bakeTex(scene, 'bw-pill', 80, 28, (c) => { c.fillStyle = css(SUN); c.beginPath(); c.roundRect(2, 2, 76, 24, 12); c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); });
  sq(scene, 'bw-cog', 64, (c, s) => cog(c, s / 2, s / 2, s * 0.44, css(ORANGE), 10, 0.1));
  for (let mix = 0; mix < MIX_COLOR.length; mix++) for (const boxed of [false, true]) sq(scene, partKey({ mix, boxed }), 72, (c, s) => partIcon(c, s, { mix, boxed }));
  sq(scene, 'bw-i-paint', 72, paintCan(MIX_COLOR[1]));
  sq(scene, 'bw-i-mix', 72, (c, s) => { c.save(); c.translate(-s * 0.12, 0); paintCan(MIX_COLOR[1])(c, s * 0.8); c.restore(); c.save(); c.translate(s * 0.3, s * 0.2); paintCan(MIX_COLOR[4])(c, s * 0.8); c.restore(); });
  sq(scene, 'bw-i-pack', 72, packer);
  sq(scene, 'bw-i-scan', 72, scanner);
  sq(scene, 'bw-i-cross', 72, crossing);
  sq(scene, 'bw-i-fixed', 72, fixed);
  sq(scene, 'bw-i-merge', 72, merge);
}

/** The icon for a level's NEW line (its first-time idea). */
export const FRESH_ICON: Record<string, string> = {
  draw: 'bw-belt', turn: 'bw-belt', erase: 'bw-belt', merge: 'bw-i-merge', cross: 'bw-i-cross', fixed: 'bw-i-fixed',
  paint: 'bw-i-paint', mix: 'bw-i-mix', pack: 'bw-i-pack', order: 'bw-i-pack', swap: 'bw-i-cross', scan: 'bw-i-scan', scan2: 'bw-i-scan',
};
