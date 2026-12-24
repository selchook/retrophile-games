// Firefly Isle: the small pictures of the HUD, the map and the bubbles, painted once under the boot
// screen, and the painted map of the island (from the same data the land is built from).
import type Phaser from 'phaser';
import { bake } from '@core';
import { C, HALF, N, clamp, lerp } from './defs';
import { isleOf } from './view';
import { INK, AMBER, BERRY, GLOW, LEAF, css, glowDot, leaf, shade, type C2 } from './paint';

const blob = (c: C2, fill: string, w = 3): void => { c.fillStyle = fill; c.fill(); c.lineWidth = w; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); };

/** The map picture's side in px, and a place on it for a place in the world. */
export const MAP_PX = 896;
export const mapX = (x: number): number => ((x + HALF) / (N * C)) * MAP_PX;

export function makeArt(s: Phaser.Scene): void {
  const at = (key: string, size: number, draw: (c: C2) => void): void => { bake(s, key, size, size, (c) => { c.scale(size / 64, size / 64); draw(c); }); };
  at('fi-fly', 64, (c) => {
    glowDot(c, 32, 36, 30);
    c.fillStyle = 'rgba(255,255,255,0.92)'; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(32 + d * 11, 20, 12, 5.6, d * -0.55, 0, 6.3); c.fill(); c.lineWidth = 1.6; c.strokeStyle = 'rgba(13,33,56,0.7)'; c.stroke(); }
    c.beginPath(); c.ellipse(32, 38, 8, 12, 0, 0, 6.3); blob(c, css(GLOW), 2.4);
    c.beginPath(); c.ellipse(32, 25, 6.4, 7.4, 0, 0, 6.3); blob(c, '#6b4526', 2.4);
    c.beginPath(); c.arc(32, 16, 4.6, 0, 6.3); blob(c, '#4a2f1a', 2);
  });
  at('fi-sun', 64, (c) => { c.fillStyle = '#ffcf4a'; for (let q = 0; q < 8; q++) { c.save(); c.translate(32, 32); c.rotate((q * Math.PI) / 4); c.beginPath(); c.moveTo(-6, -17); c.lineTo(0, -29); c.lineTo(6, -17); c.closePath(); blob(c, '#ffb62e', 2.2); c.restore(); } c.beginPath(); c.arc(32, 32, 15, 0, 6.3); blob(c, '#ffd95a', 2.8); });
  at('fi-moon', 64, (c) => { c.beginPath(); c.arc(30, 33, 22, 0.75, 5.1); c.bezierCurveTo(28, 18, 28, 38, 46, 48); c.closePath(); blob(c, '#dfeaff', 2.8); for (const [x, y, r] of [[48, 18, 5], [54, 34, 3.4]]) { c.fillStyle = '#ffeeb0'; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); } });
  at('fi-goal', 64, (c) => stoneIcon(c, false));
  at('fi-stone', 64, (c) => stoneIcon(c, false));
  at('fi-stone-lit', 64, (c) => stoneIcon(c, true));
  at('fi-tree', 64, (c) => {
    c.beginPath(); c.moveTo(27, 60); c.lineTo(29, 38); c.lineTo(35, 38); c.lineTo(37, 60); c.closePath(); blob(c, '#8a6448', 2.6);
    for (const [x, y, r] of [[18, 32, 12], [46, 32, 12], [32, 18, 15], [32, 32, 13]]) { c.beginPath(); c.arc(x, y, r, 0, 6.3); blob(c, '#4fae5e', 2.6); }
    c.fillStyle = '#4fae5e'; c.beginPath(); c.arc(32, 28, 14, 0, 6.3); c.fill();
    for (const [x, y] of [[20, 30], [32, 16], [44, 31], [30, 32], [38, 24]]) glowDot(c, x, y, 6.5);
  });
  at('fi-tent', 64, (c) => { c.beginPath(); c.moveTo(32, 10); c.lineTo(58, 54); c.lineTo(6, 54); c.closePath(); blob(c, '#e8503f', 3); c.beginPath(); c.moveTo(32, 24); c.lineTo(43, 54); c.lineTo(21, 54); c.closePath(); blob(c, '#4a1f2a', 2.4); });
  at('fi-acorn', 64, (c) => { c.beginPath(); c.moveTo(15, 28); c.bezierCurveTo(15, 48, 27, 55, 32, 60); c.bezierCurveTo(37, 55, 49, 48, 49, 28); c.closePath(); blob(c, '#d98a3a', 3); c.fillStyle = 'rgba(255,240,200,0.5)'; c.beginPath(); c.ellipse(24, 38, 3.4, 9, 0.2, 0, 6.3); c.fill(); c.beginPath(); c.moveTo(10, 28); c.bezierCurveTo(10, 14, 22, 11, 32, 11); c.bezierCurveTo(42, 11, 54, 14, 54, 28); c.closePath(); blob(c, '#7a4f2e', 3); c.beginPath(); c.moveTo(32, 11); c.lineTo(35, 4); c.lineWidth = 5; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke(); });
  at('fi-chest', 64, (c) => { c.beginPath(); c.roundRect(8, 28, 48, 28, 4); blob(c, '#a8683a', 3); c.beginPath(); c.moveTo(8, 30); c.bezierCurveTo(8, 10, 56, 10, 56, 30); c.closePath(); blob(c, '#c58248', 3); c.fillStyle = '#ffd35a'; c.fillRect(27, 24, 10, 14); c.lineWidth = 2; c.strokeRect(27, 24, 10, 14); });
  at('fi-paw', 64, (c) => { c.beginPath(); c.ellipse(32, 42, 14, 11, 0, 0, 6.3); blob(c, '#ffd9a8', 2.8); for (const [x, y] of [[13, 30], [25, 17], [39, 17], [51, 30]]) { c.beginPath(); c.ellipse(x, y, 6, 8, 0, 0, 6.3); blob(c, '#ffd9a8', 2.6); } });
  at('fi-heart', 64, (c) => { c.beginPath(); c.moveTo(32, 56); c.bezierCurveTo(2, 34, 8, 10, 22, 10); c.bezierCurveTo(28, 10, 32, 16, 32, 20); c.bezierCurveTo(32, 16, 36, 10, 42, 10); c.bezierCurveTo(56, 10, 62, 34, 32, 56); blob(c, css(BERRY), 3); c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.ellipse(20, 22, 5, 7, 0.5, 0, 6.3); c.fill(); });
  at('fi-leaf', 64, (c) => { leaf(c, 8, 54, 66, -0.8, 0x5cc062); });
  at('fi-me', 64, (c) => { c.beginPath(); c.moveTo(32, 6); c.lineTo(52, 54); c.lineTo(32, 43); c.lineTo(12, 54); c.closePath(); blob(c, '#ffffff', 4); });
  at('fi-point', 64, (c) => { c.beginPath(); c.moveTo(32, 8); c.lineTo(54, 48); c.lineTo(32, 38); c.lineTo(10, 48); c.closePath(); blob(c, css(AMBER), 4); });
  // a rock on its way down: a warning sign with the rock and its track
  at('fi-rock', 72, (c) => {
    c.beginPath(); c.moveTo(36, 5); c.quadraticCurveTo(41, 5, 44, 10); c.lineTo(68, 55); c.quadraticCurveTo(71, 65, 61, 66); c.lineTo(11, 66); c.quadraticCurveTo(1, 65, 4, 55); c.lineTo(28, 10); c.quadraticCurveTo(31, 5, 36, 5); c.closePath(); blob(c, css(BERRY), 4);
    c.beginPath(); c.moveTo(24, 43); c.lineTo(34, 37); c.lineTo(44, 41); c.lineTo(47, 52); c.lineTo(38, 60); c.lineTo(26, 58); c.lineTo(19, 50); c.closePath(); c.fillStyle = '#fff6df'; c.fill();
    c.beginPath(); c.moveTo(44, 41); c.lineTo(47, 52); c.lineTo(38, 60); c.lineTo(37, 50); c.closePath(); c.fillStyle = '#e3c9a0'; c.fill();
    c.strokeStyle = '#fff6df'; c.lineWidth = 3.6; c.lineCap = 'round'; for (const [x, y, l] of [[37, 31, 9], [45, 34, 11], [51, 43, 7]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + (x > 48 ? 3 : 1), y - l); c.stroke(); }
  });
  at('fi-dot', 32, (c) => glowDot(c, 32, 32, 30));
  at('fi-check', 64, (c) => { c.lineCap = 'round'; c.lineJoin = 'round'; for (const [w, k] of [[16, INK], [9, '#5fd06a']] as const) { c.lineWidth = w; c.strokeStyle = k; c.beginPath(); c.moveTo(13, 34); c.lineTo(27, 48); c.lineTo(52, 17); c.stroke(); } });
  for (const [key, ch, col] of [['fi-ask', '!', css(AMBER)], ['fi-give', '?', '#5fd06a']] as const) bake(s, key, 72, 84, (c) => {
    c.beginPath(); c.roundRect(5, 4, 62, 58, 20); c.moveTo(27, 60); c.lineTo(36, 78); c.lineTo(45, 60); c.save(); c.shadowColor = 'rgba(6,18,40,0.5)'; c.shadowBlur = 6; c.shadowOffsetY = 3; c.fillStyle = '#fffaf0'; c.fill(); c.restore();
    c.lineWidth = 3.4; c.strokeStyle = INK; c.lineJoin = 'round'; c.beginPath(); c.roundRect(5, 4, 62, 58, 20); c.stroke(); c.fillStyle = '#fffaf0'; c.beginPath(); c.moveTo(26, 59); c.lineTo(36, 78); c.lineTo(46, 59); c.closePath(); c.fill(); c.beginPath(); c.moveTo(26, 61.5); c.lineTo(36, 78); c.lineTo(46, 61.5); c.stroke();
    c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 3;
    if (ch === '!') { c.beginPath(); c.moveTo(29, 14); c.lineTo(43, 14); c.lineTo(39.5, 38); c.lineTo(32.5, 38); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.arc(36, 48, 5.2, 0, 6.3); c.fill(); c.stroke(); } else { c.lineCap = 'round'; for (const [w, k] of [[12, INK], [6.4, col]] as const) { c.lineWidth = w; c.strokeStyle = k; c.beginPath(); c.arc(36, 24, 10, Math.PI * 1.05, Math.PI * 2.35); c.quadraticCurveTo(36, 33, 36, 38); c.stroke(); } c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2.8; c.beginPath(); c.arc(36, 50, 4.8, 0, 6.3); c.fill(); c.stroke(); }
  });
  // the little map: its frame and the sea behind it
  bake(s, 'fi-mini', 148, 148, (c) => {
    c.save(); c.shadowColor = 'rgba(4,14,32,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 3; c.beginPath(); c.roundRect(6, 6, 136, 136, 26); c.roundRect(14, 14, 120, 120, 18); c.fillStyle = INK; c.fill('evenodd'); c.restore();
    c.lineWidth = 5; c.strokeStyle = css(0x9a6c44); c.beginPath(); c.roundRect(10, 10, 128, 128, 22); c.stroke(); c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,226,160,0.7)'; c.beginPath(); c.roundRect(8.6, 8.6, 130.8, 130.8, 23); c.stroke();
    leaf(c, 18, 16, 30, 2.5, LEAF); leaf(c, 18, 16, 26, 0.95, 0x5cba62); leaf(c, 130, 132, 28, -0.7, LEAF);
  });
  bake(s, 'fi-sea', 120, 120, (c) => { const g = c.createLinearGradient(0, 0, 0, 120); g.addColorStop(0, '#3f9fd6'); g.addColorStop(1, '#2f86c4'); c.fillStyle = g; c.fillRect(0, 0, 120, 120); });
  bake(s, 'fi-spark', 24, 24, (c) => glowDot(c, 12, 12, 12));
  paintMap(s);
}

function stoneIcon(c: C2, lit: boolean): void {
  if (lit) glowDot(c, 32, 26, 32);
  for (const x of [14, 50]) { c.beginPath(); c.roundRect(x - 6, 24, 12, 32, 4); blob(c, lit ? '#b8c2cc' : '#8e9db0', 2.6); }
  c.beginPath(); c.roundRect(6, 50, 52, 9, 4); blob(c, lit ? '#cfd6dc' : '#a5b1c0', 2.6);
  c.beginPath(); c.moveTo(32, 8); c.lineTo(45, 25); c.lineTo(32, 43); c.lineTo(19, 25); c.closePath(); blob(c, lit ? '#ffe07a' : '#4f7fb8', 3);
  c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.moveTo(32, 12); c.lineTo(24, 24); c.lineTo(32, 26); c.closePath(); c.fill();
}

/** The island from above, drawn like a page of a field book: tinted regions, terraces, rivers, paths. */
function paintMap(s: Phaser.Scene): void {
  bake(s, 'fi-map', MAP_PX, MAP_PX, (c) => {
    const w = isleOf().world, img = c.createImageData(MAP_PX, MAP_PX), d = img.data, k = (N * C) / MAP_PX;
    const G: [number, number, number][] = [[142, 196, 92], [196, 208, 104], [222, 162, 78], [96, 160, 122], [214, 142, 92], [98, 158, 120], [168, 186, 160]];
    for (let q = 0; q < MAP_PX; q++) for (let p = 0; p < MAP_PX; p++) {
      const x = (p + 0.5) * k - HALF, z = (q + 0.5) * k - HALF, o = (q * MAP_PX + p) * 4, e = w.coastDist(x, z);
      let r: number, g: number, b: number;
      if (e < -1.2) { const n = clamp((-e - 1.2) / 26, 0, 1); r = lerp(126, 44, n); g = lerp(208, 128, n); b = lerp(226, 190, n); if (e > -2.6) { r = g = b = 246; } } else {
        const i = Math.floor((x + HALF) / C), j = Math.floor((z + HALF) / C), L = w.level(i, j);
        if (L === 0) { r = 246; g = 224; b = 168; } else {
          const h = G[w.regionAt(x, z)], t = 0.86 + L * 0.018; r = h[0] * t; g = h[1] * t; b = h[2] * t;
          // terraces: a dark foot on the low side, a light lip on the high one
          const ax = w.level(Math.floor((x + HALF + 1.4) / C), j), ay = w.level(i, Math.floor((z + HALF + 1.4) / C)), bx = w.level(Math.floor((x + HALF - 1.4) / C), j), by = w.level(i, Math.floor((z + HALF - 1.4) / C));
          if (Math.max(bx, by) > L) { const n = Math.min(3, Math.max(bx, by) - L) * 0.11; r *= 1 - n; g *= 1 - n; b *= 1 - n; } else if (Math.max(ax, ay) > L) { r *= 0.9; g *= 0.9; b *= 0.9; } else if (Math.min(ax, ay) < L) { r = lerp(r, 255, 0.24); g = lerp(g, 255, 0.24); b = lerp(b, 235, 0.24); }
        }
        if (w.pathDist(x, z) < 1.5) { r = lerp(r, 250, 0.62); g = lerp(g, 226, 0.62); b = lerp(b, 176, 0.62); }
        const wet = w.waterAt(x, z); if (wet > -90 && wet > w.ground(x, z) + 0.05) { r = 84; g = 172; b = 214; }
      }
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    // little trees and rocks
    for (const p of w.props) if (p.big && p.kind !== 'bigshroom') {
      const x = mapX(p.x), y = mapX(p.z);
      if (p.kind.startsWith('tree')) { const f = p.kind.includes('fall') ? 0xd9822e : p.kind.includes('pine') || p.kind.includes('dark') ? 0x2f7f5c : p.kind.includes('palm') ? 0x7fb53c : 0x5aa347; c.fillStyle = css(shade(f, -0.4), 0.55); c.beginPath(); c.arc(x + 1, y + 1.4, 3.7, 0, 6.3); c.fill(); c.fillStyle = css(f); c.beginPath(); c.arc(x, y, 3.3, 0, 6.3); c.fill(); c.fillStyle = css(shade(f, 0.3)); c.beginPath(); c.arc(x - 1, y - 1, 1.5, 0, 6.3); c.fill(); } else { c.fillStyle = 'rgba(110,104,110,0.55)'; c.beginPath(); c.arc(x, y, 2.4, 0, 6.3); c.fill(); }
    }
  });
}
