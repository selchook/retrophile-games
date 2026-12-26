// Purple Sector: the small pictures of the HUD and the screens, painted once under the boot screen:
// tyres, weather, circuit maps, start lights, the radio, the cup and the badges.
import Phaser from 'phaser';
import { bake } from '@core';
import { CIRCUITS } from './circuits';
import { TEAMS, TYRES } from './defs';
import type { Weather } from './race';
import { CARBON, GREEN, INK, LILAC, PURPLE, YELLOW, carFront, css, cutRect, drawMap, lean, plate, shade, tyre } from './paint';

type C = CanvasRenderingContext2D;
export const MAP_W = 300, MAP_H = 200;

const sun = (c: C, x: number, y: number, r: number): void => { c.save(); c.translate(x, y); c.fillStyle = css(YELLOW); for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(-r * 0.24, -r * 1.22); c.lineTo(r * 0.24, -r * 1.22); c.lineTo(0, -r * 1.75); c.closePath(); c.fill(); } c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.arc(-r * 0.25, -r * 0.3, r * 0.4, 0, 7); c.fill(); c.restore(); };
const cloud = (c: C, x: number, y: number, s: number, col: string): void => { c.fillStyle = col; c.beginPath(); c.arc(x - s * 0.5, y, s * 0.42, 0, 7); c.arc(x, y - s * 0.28, s * 0.56, 0, 7); c.arc(x + s * 0.55, y + s * 0.02, s * 0.4, 0, 7); c.rect(x - s * 0.5, y, s * 1.05, s * 0.42); c.fill(); };
const drops = (c: C, x: number, y: number, s: number): void => { c.fillStyle = '#4fb0ff'; for (const [i, q] of [[-0.5, 0], [0, 0.22], [0.5, 0]] as const) { c.beginPath(); c.moveTo(x + i * s + s * 0.08, y + q * s - s * 0.3); c.quadraticCurveTo(x + i * s + s * 0.2, y + q * s + s * 0.2, x + i * s - s * 0.02, y + q * s + s * 0.22); c.quadraticCurveTo(x + i * s - s * 0.2, y + q * s + s * 0.14, x + i * s + s * 0.08, y + q * s - s * 0.3); c.fill(); } };
const arrow = (c: C, x: number, y: number, s: number, col = '#ffffff'): void => { c.fillStyle = col; c.beginPath(); c.moveTo(x - s * 0.5, y - s * 0.62); c.lineTo(x + s * 0.6, y); c.lineTo(x - s * 0.5, y + s * 0.62); c.closePath(); c.fill(); };

export const SKY_ICON: Record<Weather, (c: C) => void> = {
  dry: (c) => sun(c, 32, 32, 15),
  wet: (c) => { cloud(c, 32, 25, 22, '#c9d3e6'); drops(c, 32, 50, 18); },
  rainLater: (c) => { sun(c, 18, 24, 9); arrow(c, 34, 44, 8, css(LILAC)); cloud(c, 47, 24, 13, '#c9d3e6'); drops(c, 47, 40, 11); },
  dryLater: (c) => { cloud(c, 17, 22, 13, '#c9d3e6'); drops(c, 17, 38, 11); arrow(c, 32, 46, 8, css(LILAC)); sun(c, 47, 26, 9); },
};

export function makeArt(s: Phaser.Scene): void {
  if (s.textures.exists('ps-w-dry')) return;
  for (const id of TYRES) { bake(s, 'ps-t-' + id, 96, 96, (c) => tyre(c, 48, 48, 92, id)); bake(s, 'ps-ts-' + id, 32, 32, (c) => tyre(c, 16, 16, 30, id)); }
  for (const w of Object.keys(SKY_ICON) as Weather[]) bake(s, 'ps-w-' + w, 64, 64, SKY_ICON[w]);
  for (const d of CIRCUITS) { bake(s, 'ps-map-' + d.id, MAP_W, MAP_H, (c) => drawMap(c, d, 0, 0, MAP_W, MAP_H, 9)); bake(s, 'ps-mini-' + d.id, 116, 78, (c) => drawMap(c, d, 0, 0, 116, 78, 4)); }
  for (const t of TEAMS) bake(s, 'ps-team-' + t.id, 120, 84, (c) => carFront(c, 60, 80, 112, t.main, t.second));
  bake(s, 'ps-lamp0', 56, 56, (c) => { c.fillStyle = '#050308'; c.beginPath(); c.arc(28, 28, 26, 0, 7); c.fill(); c.fillStyle = '#2b1218'; c.beginPath(); c.arc(28, 28, 21, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.arc(22, 21, 8, 0, 7); c.fill(); });
  bake(s, 'ps-lamp1', 96, 96, (c) => { const g = c.createRadialGradient(48, 48, 14, 48, 48, 48); g.addColorStop(0, 'rgba(255,60,60,0.75)'); g.addColorStop(1, 'rgba(255,20,40,0)'); c.fillStyle = g; c.fillRect(0, 0, 96, 96); c.fillStyle = '#ff2b3a'; c.beginPath(); c.arc(48, 48, 22, 0, 7); c.fill(); const q = c.createRadialGradient(42, 40, 2, 48, 48, 22); q.addColorStop(0, '#ffe0d8'); q.addColorStop(0.5, '#ff5a55'); q.addColorStop(1, 'rgba(255,30,50,0)'); c.fillStyle = q; c.beginPath(); c.arc(48, 48, 22, 0, 7); c.fill(); });
  bake(s, 'ps-lights', 420, 104, (c) => { plate(c, 8, 8, 404, 84, 18); });
  // the three set-ups: a rear wing seen from the side with much, some and little wing, and the air over it
  for (const [id, a] of [['cornering', 0.62], ['hybrid', 0.38], ['straight', 0.12]] as const) bake(s, 'ps-set-' + id, 250, 96, (c) => {
    const foil = (x: number, y: number, len: number, tilt: number, col: string): void => { c.save(); c.translate(x, y); c.rotate(-tilt); c.fillStyle = col; c.beginPath(); c.moveTo(-len * 0.5, 0); c.bezierCurveTo(-len * 0.42, 15, len * 0.1, 15, len * 0.5, 0); c.bezierCurveTo(len * 0.1, 4, -len * 0.3, -7, -len * 0.5, 0); c.fill(); c.restore(); };
    c.lineCap = 'round'; for (let i = 0; i < 4; i++) { const y = 18 + i * 17, up = a * (34 - i * 4); c.strokeStyle = `rgba(143,214,255,${0.75 - i * 0.12})`; c.lineWidth = 3; c.beginPath(); c.moveTo(12, y + 14); c.bezierCurveTo(80, y + 14, 120, y + 16, 168, y + 8 - up * 0.35); c.quadraticCurveTo(200, y - up * 0.8, 232, y - up * 0.95 + 4); c.stroke(); }
    foil(112, 66, 92, a * 0.45, '#ffffff'); foil(166, 60 - a * 26, 58, 0.16 + a * 1.15, '#c79bff'); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(110, 72, 6, 22);
  });
  bake(s, 'ps-radio', 48, 48, (c) => { c.lineWidth = 5; c.strokeStyle = '#ffffff'; c.beginPath(); c.arc(24, 23, 15, Math.PI, 0); c.stroke(); c.fillStyle = css(LILAC); c.beginPath(); c.roundRect(4, 21, 11, 17, 4); c.roundRect(33, 21, 11, 17, 4); c.fill(); c.lineWidth = 3; c.beginPath(); c.moveTo(39, 38); c.quadraticCurveTo(38, 44, 28, 44); c.stroke(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(26, 44, 3.6, 0, 7); c.fill(); });
  bake(s, 'ps-bolt', 32, 32, (c) => { c.fillStyle = css(LILAC); c.beginPath(); c.moveTo(19, 1); c.lineTo(5, 18); c.lineTo(14, 18); c.lineTo(12, 31); c.lineTo(27, 12); c.lineTo(18, 12); c.closePath(); c.fill(); });
  bake(s, 'ps-badge', 64, 64, (c) => { c.fillStyle = INK; c.beginPath(); c.arc(32, 32, 31, 0, 7); c.fill(); c.lineWidth = 8; c.strokeStyle = css(PURPLE); c.beginPath(); c.arc(32, 32, 24, -1.45, 1.35); c.stroke(); c.strokeStyle = css(GREEN); c.beginPath(); c.arc(32, 32, 24, 1.5, 3); c.stroke(); c.strokeStyle = css(YELLOW); c.beginPath(); c.arc(32, 32, 24, 3.15, 4.7); c.stroke(); c.lineWidth = 6; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#ffffff'; c.beginPath(); c.moveTo(21, 33); c.lineTo(29, 41); c.lineTo(44, 23); c.stroke(); });
  bake(s, 'ps-badge0', 64, 64, (c) => { c.lineWidth = 6; c.strokeStyle = 'rgba(199,155,255,0.35)'; c.beginPath(); c.arc(32, 32, 24, 0, 7); c.stroke(); });
  bake(s, 'ps-cup', 72, 72, (c) => { const g = c.createLinearGradient(0, 0, 72, 0); g.addColorStop(0, '#ffe9a0'); g.addColorStop(0.5, '#ffd23d'); g.addColorStop(1, '#c98a14'); c.lineWidth = 6; c.strokeStyle = '#e0a020'; c.beginPath(); c.arc(17, 22, 10, 1.2, 5.2); c.stroke(); c.beginPath(); c.arc(55, 22, 10, -2.1, 1.9); c.stroke(); c.fillStyle = g; c.beginPath(); c.moveTo(16, 6); c.lineTo(56, 6); c.quadraticCurveTo(55, 40, 40, 44); c.lineTo(40, 54); c.lineTo(32, 54); c.lineTo(32, 44); c.quadraticCurveTo(17, 40, 16, 6); c.closePath(); c.fill(); c.fillStyle = css(shade(CARBON, 0.3)); c.beginPath(); c.roundRect(20, 54, 32, 13, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(23, 10, 5, 20); });
  bake(s, 'ps-flag', 48, 48, (c) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#ffffff' : '#14101c'; const y = 6 + j * 8 + Math.sin(i * 0.9) * 2.5; c.fillRect(8 + i * 6.4, y, 6.8, 8.4); } c.fillStyle = css(LILAC); c.fillRect(4, 3, 4, 43); });
  bake(s, 'ps-clock', 48, 48, (c) => { c.lineWidth = 5; const A = -Math.PI / 2, T = Math.PI * 2; for (const [a, b, q] of [[0.02, 0.42, '#b06bff'], [0.46, 0.7, css(GREEN)], [0.74, 0.98, css(YELLOW)]] as const) { c.strokeStyle = q; c.beginPath(); c.arc(24, 27, 16, A + T * a, A + T * b); c.stroke(); } c.fillStyle = '#ffffff'; c.fillRect(20, 2, 8, 6); c.lineWidth = 3.5; c.lineCap = 'round'; c.strokeStyle = '#ffffff'; c.beginPath(); c.moveTo(24, 27); c.lineTo(31, 19); c.stroke(); });
  bake(s, 'ps-arrow', 44, 44, (c) => { c.lineCap = c.lineJoin = 'round'; for (const [w, q] of [[13, INK], [7, '#ffffff']] as [number, string][]) { c.lineWidth = w; c.strokeStyle = q; c.beginPath(); c.moveTo(16, 9); c.lineTo(29, 22); c.lineTo(16, 35); c.stroke(); } });
  bake(s, 'ps-tick', 32, 32, (c) => { c.lineCap = c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = css(GREEN); c.beginPath(); c.moveTo(6, 17); c.lineTo(13, 24); c.lineTo(26, 8); c.stroke(); });
  bake(s, 'ps-dot', 24, 24, (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(12, 12, 11, 0, 7); c.fill(); });
  bake(s, 'ps-px', 8, 8, (c) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 8, 8); });
  const row = (key: string, a: number, col: number, edge?: string): void => { bake(s, key, 64, 40, (c) => { const p = lean(1, 1, 62, 38, 7, 4); c.fillStyle = css(col, a); c.fill(p); if (edge) { c.lineWidth = 2; c.strokeStyle = edge; c.stroke(p); } }); };
  row('ps-row', 0.5, 0x0a0710); row('ps-row-me', 0.85, 0x5a22b0, 'rgba(213,176,255,0.9)'); row('ps-row-peer', 0.85, 0x0c5a6e, 'rgba(120,232,255,0.9)');
  bake(s, 'ps-slot', 64, 64, (c) => { c.fillStyle = 'rgba(8,5,16,0.6)'; c.fill(cutRect(0, 0, 64, 64, 9)); c.lineWidth = 1.5; c.strokeStyle = 'rgba(199,155,255,0.28)'; c.stroke(cutRect(1, 1, 62, 62, 9)); });
}
