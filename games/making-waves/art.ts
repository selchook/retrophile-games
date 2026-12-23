// Making Waves: the painted icons (events, what to do, medals, the wind) and the harbour postcards.
// Painted once in Boot.
import Phaser from 'phaser';
import { bake } from '@core';
import { CORAL, INK, OCEAN, SUN, buoyRing, css, shade, sideBoat, waves } from './paint';
import type { HarbourId } from './defs';

type C = CanvasRenderingContext2D;
const sea = (c: C, s: number, y = 0.72): void => { c.save(); c.beginPath(); c.arc(s / 2, s / 2, s * 0.46, 0, 6.3); c.clip(); waves(c, -s * 0.1, s * y, s * 1.3, s * 0.4, s * 0.24, '#1f86cc'); waves(c, -s * 0.02, s * (y + 0.1), s * 1.3, s * 0.3, s * 0.2, '#5fd0ff'); c.restore(); };
/** A round badge under an icon. */
const disc = (c: C, s: number, a: string, b: string): void => {
  const g = c.createLinearGradient(0, 0, 0, s); g.addColorStop(0, a); g.addColorStop(1, b);
  c.fillStyle = g; c.beginPath(); c.arc(s / 2, s / 2, s * 0.46, 0, 6.3); c.fill();
};
const rim = (c: C, s: number): void => { c.lineWidth = s * 0.05; c.strokeStyle = INK; c.beginPath(); c.arc(s / 2, s / 2, s * 0.46, 0, 6.3); c.stroke(); c.lineWidth = s * 0.02; c.strokeStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(s / 2, s / 2, s * 0.42, 0, 6.3); c.stroke(); };
function outlined(c: C, p: Path2D, fill: string, w: number): void { c.lineJoin = 'round'; c.lineWidth = w * 2; c.strokeStyle = INK; c.stroke(p); c.fillStyle = fill; c.fill(p); }
function arrow(c: C, s: number, x: number, y: number, len: number, a: number, w: number, fill: string): void {
  c.save(); c.translate(x * s, y * s); c.rotate(a);
  const L = len * s, W = w * s, p = new Path2D();
  p.moveTo(-L / 2, -W / 2); p.lineTo(L * 0.08, -W / 2); p.lineTo(L * 0.08, -W * 1.25); p.lineTo(L / 2, 0); p.lineTo(L * 0.08, W * 1.25); p.lineTo(L * 0.08, W / 2); p.lineTo(-L / 2, W / 2); p.closePath();
  outlined(c, p, fill, s * 0.022); c.restore();
}
function sail(c: C, s: number, x: number, y: number, k: number, chute = false): void {
  c.save(); c.translate(x * s, y * s); c.scale(k * s, k * s); c.lineWidth = 0.045; c.lineJoin = 'round'; c.strokeStyle = INK;
  if (chute) {
    const p = new Path2D('M0.02 -0.78 Q0.72 -0.62 0.62 0.02 Q0.34 -0.1 0.02 0.06 Z');
    c.fillStyle = css(CORAL); c.fill(p); c.save(); c.clip(p); c.fillStyle = '#fff'; c.fillRect(0.2, -1, 0.15, 1.4); c.fillRect(0.5, -1, 0.15, 1.4); c.restore(); c.stroke(p);
  } else { const p = new Path2D('M0.05 -0.7 L0.52 0.06 L0.05 0.06 Z'); c.fillStyle = css(CORAL); c.fill(p); c.stroke(p); }
  const m = new Path2D('M-0.03 -0.82 L-0.03 0.06 L-0.55 0.06 Q-0.42 -0.5 -0.03 -0.82 Z'); c.fillStyle = '#ffffff'; c.fill(m); c.stroke(m);
  const h = new Path2D('M-0.6 0.14 L0.66 0.14 Q0.52 0.42 0.3 0.42 L-0.36 0.42 Q-0.56 0.38 -0.6 0.14 Z'); c.fillStyle = css(SUN); c.fill(h); c.stroke(h);
  c.restore();
}
function gateBuoy(c: C, s: number, x: number, y: number, k: number, col: string): void {
  c.save(); c.translate(x * s, y * s); c.scale(k * s, k * s); c.lineWidth = 0.09; c.lineJoin = 'round'; c.strokeStyle = INK;
  const p = new Path2D('M-0.18 -0.7 L0.18 -0.7 L0.34 0.1 L-0.34 0.1 Z'); c.fillStyle = col; c.fill(p); c.stroke(p);
  c.fillStyle = '#fff'; c.fillRect(-0.24, -0.36, 0.48, 0.16);
  const q = new Path2D('M-0.5 0.1 L0.5 0.1 L0.4 0.36 L-0.4 0.36 Z'); c.fillStyle = col; c.fill(q); c.stroke(q); c.restore();
}
const rider = (c: C, s: number, x: number, y: number, k: number, rot: number): void => {
  c.save(); c.translate(x * s, y * s); c.rotate(rot); c.scale(k * s, k * s); c.lineJoin = c.lineCap = 'round';
  const l = (pts: number[][], w: number, col: string): void => { for (const [ww, cc] of [[w + 0.08, INK], [w, col]] as [number, string][]) { c.lineWidth = ww; c.strokeStyle = cc; c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke(); } };
  l([[-0.1, 0.05], [-0.34, 0.3], [-0.26, 0.56]], 0.15, '#2a6fc0'); l([[0.05, 0.05], [0.3, 0.26], [0.26, 0.54]], 0.15, '#2a6fc0');
  l([[-0.02, 0.05], [0.05, -0.34]], 0.24, css(CORAL)); l([[0.06, -0.28], [0.5, -0.24]], 0.11, '#ffd9b0');
  c.fillStyle = '#ffd9b0'; c.lineWidth = 0.05; c.strokeStyle = INK; c.beginPath(); c.arc(0.1, -0.62, 0.19, 0, 6.3); c.fill(); c.stroke();
  c.fillStyle = css(SUN); c.beginPath(); c.arc(0.1, -0.66, 0.2, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
  l([[-0.62, 0.6], [-0.45, 0.68], [0.45, 0.68], [0.62, 0.58]], 0.13, css(SUN)); c.restore();
};
function bolt(c: C, s: number, x: number, y: number, k: number): void { c.save(); c.translate(x * s, y * s); c.scale(k * s, k * s); outlined(c, new Path2D('M0.12 -0.6 L-0.36 0.1 L-0.04 0.1 L-0.14 0.6 L0.36 -0.14 L0.04 -0.14 Z'), css(SUN), 0.06); c.restore(); }

const ICONS: Record<string, (c: C, s: number) => void> = {
  race: (c, s) => { disc(c, s, '#ffe9a8', '#8fe0ff'); sea(c, s, 0.66); sideBoat(c, s * 0.47, s * 0.54, s * 0.36, CORAL, -0.16); rim(c, s); },
  wake: (c, s) => { disc(c, s, '#c9f3ff', '#6fd0ff'); sea(c, s, 0.76); rider(c, s, 0.5, 0.48, 0.46, -0.16); rim(c, s); },
  sail: (c, s) => { disc(c, s, '#fff2cc', '#9fe4ff'); sea(c, s, 0.7); sail(c, s, 0.5, 0.58, 0.5); rim(c, s); },
  slalom: (c, s) => { disc(c, s, '#ffe2c0', '#8fe0ff'); sea(c, s, 0.64); gateBuoy(c, s, 0.26, 0.56, 0.36, '#ff5140'); gateBuoy(c, s, 0.76, 0.56, 0.36, '#2fae6a'); c.save(); c.strokeStyle = '#fff'; c.lineWidth = s * 0.06; c.lineCap = 'round'; c.setLineDash([s * 0.07, s * 0.09]); c.beginPath(); c.moveTo(s * 0.4, s * 0.9); c.quadraticCurveTo(s * 0.62, s * 0.66, s * 0.5, s * 0.36); c.stroke(); c.restore(); rim(c, s); },
  pad: (c, s) => { disc(c, s, '#5fc4f4', '#1f86cc'); for (const y of [0.68, 0.42]) { const p = new Path2D(); p.moveTo(s * 0.24, s * y); p.lineTo(s * 0.5, s * (y - 0.2)); p.lineTo(s * 0.76, s * y); p.lineTo(s * 0.76, s * (y + 0.15)); p.lineTo(s * 0.5, s * (y - 0.05)); p.lineTo(s * 0.24, s * (y + 0.15)); p.closePath(); outlined(c, p, css(SUN), s * 0.022); } rim(c, s); },
  ramp: (c, s) => { disc(c, s, '#fff2cc', '#9fe4ff'); sea(c, s, 0.7); outlined(c, new Path2D(`M${s * 0.14} ${s * 0.76} L${s * 0.6} ${s * 0.52} L${s * 0.6} ${s * 0.76} Z`), '#ffa640', s * 0.022); sideBoat(c, s * 0.6, s * 0.34, s * 0.25, CORAL, -0.4); rim(c, s); },
  float: (c, s) => { disc(c, s, '#ffe2c0', '#8fe0ff'); sea(c, s, 0.7); sideBoat(c, s * 0.38, s * 0.56, s * 0.25, CORAL, -0.1); c.save(); c.lineWidth = s * 0.024; c.strokeStyle = INK; c.beginPath(); c.arc(s * 0.74, s * 0.7, s * 0.11, 0, 6.3); c.fillStyle = '#ffffff'; c.fill(); c.stroke(); c.beginPath(); c.arc(s * 0.74, s * 0.7, s * 0.11, Math.PI, 0); c.closePath(); c.fillStyle = css(CORAL); c.fill(); c.stroke(); c.strokeStyle = css(SUN); c.lineCap = 'round'; c.lineWidth = s * 0.045; for (const a of [-2.3, -1.6, -0.9]) { c.beginPath(); c.moveTo(s * (0.68 + Math.cos(a) * 0.17), s * (0.6 + Math.sin(a) * 0.17)); c.lineTo(s * (0.68 + Math.cos(a) * 0.28), s * (0.6 + Math.sin(a) * 0.28)); c.stroke(); } c.restore(); rim(c, s); },
  bolt: (c, s) => { disc(c, s, '#ff9a5a', '#e4502e'); bolt(c, s, 0.5, 0.5, 0.62); rim(c, s); },
  pop: (c, s) => { disc(c, s, '#c9f3ff', '#6fd0ff'); c.save(); c.beginPath(); c.arc(s / 2, s / 2, s * 0.45, 0, 6.3); c.clip(); waves(c, -s * 0.05, s * 0.62, s * 1.2, s * 0.5, s * 0.55, '#1f86cc'); waves(c, -s * 0.05, s * 0.72, s * 1.2, s * 0.4, s * 0.55, '#ffffff66'); c.restore(); rider(c, s, 0.42, 0.34, 0.32, -0.3); arrow(c, s, 0.78, 0.4, 0.34, -Math.PI / 2, 0.1, css(SUN)); rim(c, s); },
  spin: (c, s) => { disc(c, s, '#e2d4ff', '#9a8cf4'); rider(c, s, 0.5, 0.5, 0.3, 0.5); c.save(); c.lineCap = 'round'; for (const [w, col] of [[0.12, INK], [0.07, css(SUN)]] as [number, string][]) { c.lineWidth = w * s; c.strokeStyle = col; c.beginPath(); c.arc(s / 2, s / 2, s * 0.32, -2.3, 1.4); c.stroke(); } c.restore(); arrow(c, s, 0.52, 0.82, 0.2, Math.PI, 0.09, css(SUN)); rim(c, s); },
  land: (c, s) => { disc(c, s, '#c9f3ff', '#6fd0ff'); sea(c, s, 0.7); rider(c, s, 0.5, 0.44, 0.38, 0); arrow(c, s, 0.5, 0.83, 0.5, 0, 0.07, css(SUN)); rim(c, s); },
  zigzag: (c, s) => { disc(c, s, '#fff2cc', '#5fc4f4'); arrow(c, s, 0.5, 0.22, 0.22, Math.PI / 2, 0.08, '#ffffff'); c.save(); c.lineJoin = c.lineCap = 'round'; for (const [w, col] of [[0.13, INK], [0.075, css(SUN)]] as [number, string][]) { c.lineWidth = w * s; c.strokeStyle = col; c.beginPath(); c.moveTo(s * 0.4, s * 0.86); c.lineTo(s * 0.72, s * 0.68); c.lineTo(s * 0.3, s * 0.5); c.lineTo(s * 0.62, s * 0.36); c.stroke(); } c.restore(); rim(c, s); },
  gust: (c, s) => { disc(c, s, '#5fc4f4', '#12406e'); c.save(); c.lineCap = 'round'; for (const [w, col] of [[0.11, INK], [0.06, '#ffffff']] as [number, string][]) { c.lineWidth = w * s; c.strokeStyle = col; for (const [y, e] of [[0.36, 0.7], [0.52, 0.8], [0.68, 0.62]]) { c.beginPath(); c.moveTo(s * 0.18, s * y); c.lineTo(s * (e - 0.1), s * y); c.arc(s * (e - 0.1), s * (y - 0.08), s * 0.08, Math.PI / 2, -Math.PI * 0.9, true); c.stroke(); } } c.restore(); rim(c, s); },
  chute: (c, s) => { disc(c, s, '#fff2cc', '#9fe4ff'); sea(c, s, 0.74); sail(c, s, 0.46, 0.62, 0.52, true); rim(c, s); },
  gate: (c, s) => { disc(c, s, '#c9f3ff', '#6fd0ff'); sea(c, s, 0.72); gateBuoy(c, s, 0.24, 0.6, 0.38, '#ff5140'); gateBuoy(c, s, 0.76, 0.6, 0.38, '#2fae6a'); arrow(c, s, 0.5, 0.56, 0.4, -Math.PI / 2, 0.1, css(SUN)); rim(c, s); },
  miss: (c, s) => { disc(c, s, '#ffc9bd', '#e4502e'); c.save(); c.lineCap = 'round'; for (const [w, col] of [[0.12, INK], [0.065, '#ffffff']] as [number, string][]) { c.lineWidth = w * s; c.strokeStyle = col; c.beginPath(); c.arc(s / 2, s * 0.54, s * 0.26, 0, 6.3); c.stroke(); c.beginPath(); c.moveTo(s * 0.5, s * 0.36); c.lineTo(s * 0.5, s * 0.55); c.lineTo(s * 0.62, s * 0.62); c.stroke(); c.beginPath(); c.moveTo(s * 0.5, s * 0.17); c.lineTo(s * 0.5, s * 0.2); c.stroke(); } c.restore(); rim(c, s); },
  brake: (c, s) => { disc(c, s, '#ff9a8a', '#d8392a'); c.save(); c.translate(s / 2, s / 2); const p = new Path2D(); p.roundRect(-s * 0.26, -s * 0.18, s * 0.52, s * 0.36, s * 0.08); outlined(c, p, '#ffffff', s * 0.022); c.fillStyle = '#d8392a'; for (const x of [-0.14, 0, 0.14]) { c.beginPath(); c.roundRect((x - 0.025) * s, -s * 0.11, s * 0.05, s * 0.22, s * 0.02); c.fill(); } c.restore(); rim(c, s); },
  clock: (c, s) => { c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = s * 0.1; c.beginPath(); c.arc(s / 2, s * 0.55, s * 0.34, 0, 6.3); c.fill(); c.stroke(); c.lineCap = 'round'; c.lineWidth = s * 0.08; c.beginPath(); c.moveTo(s * 0.5, s * 0.36); c.lineTo(s * 0.5, s * 0.56); c.lineTo(s * 0.64, s * 0.64); c.moveTo(s * 0.5, s * 0.08); c.lineTo(s * 0.5, s * 0.16); c.stroke(); },
  flag: (c, s) => { c.fillStyle = INK; c.fillRect(s * 0.14, s * 0.08, s * 0.1, s * 0.86); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? INK : '#fff'; c.fillRect(s * (0.24 + i * 0.16), s * (0.12 + j * 0.15), s * 0.165, s * 0.155); } c.lineWidth = s * 0.04; c.strokeStyle = INK; c.strokeRect(s * 0.24, s * 0.12, s * 0.64, s * 0.45); },
  lock: (c, s) => { c.lineWidth = s * 0.2; c.strokeStyle = INK; c.beginPath(); c.arc(s / 2, s * 0.4, s * 0.2, Math.PI, 0); c.stroke(); c.lineWidth = s * 0.1; c.strokeStyle = '#dfe8f0'; c.stroke(); const p = new Path2D(); p.roundRect(s * 0.2, s * 0.42, s * 0.6, s * 0.46, s * 0.1); outlined(c, p, css(SUN), s * 0.04); c.fillStyle = INK; c.beginPath(); c.arc(s / 2, s * 0.62, s * 0.08, 0, 6.3); c.fill(); c.fillRect(s * 0.465, s * 0.62, s * 0.07, s * 0.16); },
  buoy: (c, s) => buoyRing(c, s / 2, s / 2, s * 0.44),
  multi: (c, s) => { c.save(); c.translate(s / 2, s / 2); c.fillStyle = css(CORAL); c.strokeStyle = INK; c.lineWidth = s * 0.06; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = s * (i % 2 ? 0.2 : 0.44); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = css(SUN); c.fill(); c.stroke(); c.restore(); },
};
const medal = (col: number, n: number) => (c: C, s: number): void => {
  for (const [x, a] of [[0.36, 0.25], [0.64, -0.25]]) { c.save(); c.translate(s * x, s * 0.24); c.rotate(a); c.fillStyle = INK; c.fillRect(-s * 0.13, -s * 0.24, s * 0.26, s * 0.46); c.fillStyle = css(CORAL); c.fillRect(-s * 0.1, -s * 0.21, s * 0.2, s * 0.4); c.fillStyle = '#fff'; c.fillRect(-s * 0.03, -s * 0.21, s * 0.06, s * 0.4); c.restore(); }
  c.fillStyle = INK; c.beginPath(); c.arc(s / 2, s * 0.64, s * 0.33, 0, 6.3); c.fill();
  const g = c.createRadialGradient(s * 0.42, s * 0.54, s * 0.04, s / 2, s * 0.64, s * 0.3); g.addColorStop(0, css(shade(col, 0.6))); g.addColorStop(0.6, css(col)); g.addColorStop(1, css(shade(col, -0.3)));
  c.fillStyle = g; c.beginPath(); c.arc(s / 2, s * 0.64, s * 0.285, 0, 6.3); c.fill();
  c.lineWidth = s * 0.025; c.strokeStyle = css(shade(col, -0.4)); c.beginPath(); c.arc(s / 2, s * 0.64, s * 0.22, 0, 6.3); c.stroke();
  c.fillStyle = INK; c.font = `900 ${s * 0.32}px Nunito, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), s / 2, s * 0.655);
};

/** A harbour's postcard: its sky, its land and its water. */
export const POST = { w: 176, h: 104 };
function postcard(c: C, id: HarbourId): void {
  const { w, h } = POST;
  c.save(); c.beginPath(); c.roundRect(3, 3, w - 6, h - 6, 12); c.clip();
  const sky = { sunny: ['#4fb8f5', '#d9f5ff'], port: ['#8fb4cf', '#ffe3bf'], fjord: ['#5a4a9a', '#ff9a78'] }[id], water = { sunny: ['#1fa4e0', '#7fe0ff'], port: ['#1f7f9a', '#7fc8cc'], fjord: ['#3a3f9a', '#8f8ae8'] }[id];
  const g = c.createLinearGradient(0, 0, 0, h * 0.7); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = id === 'fjord' ? '#ffd58a' : '#fff3b8'; c.beginPath(); c.arc(w * (id === 'fjord' ? 0.62 : 0.8), h * (id === 'fjord' ? 0.5 : 0.26), 13, 0, 6.3); c.fill();
  if (id === 'sunny') {
    c.fillStyle = '#ffe2a0'; c.beginPath(); c.ellipse(w * 0.34, h * 0.68, 58, 14, 0, 0, 6.3); c.fill();
    c.fillStyle = '#4fbf5a'; c.beginPath(); c.ellipse(w * 0.32, h * 0.62, 38, 14, 0, Math.PI, 0); c.fill();
    for (const [x, y, k] of [[46, 60, 1], [76, 62, 0.8]]) { c.strokeStyle = '#a8703a'; c.lineWidth = 5 * k; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 4, y - 18 * k, x + 2, y - 32 * k); c.stroke(); c.fillStyle = '#2f9a4a'; for (let i = 0; i < 5; i++) { c.save(); c.translate(x + 2, y - 32 * k); c.rotate(-2.9 + i * 0.68); c.beginPath(); c.ellipse(11 * k, 0, 12 * k, 4 * k, 0, 0, 6.3); c.fill(); c.restore(); } }
  } else if (id === 'port') {
    c.fillStyle = '#7a8088'; c.fillRect(0, h * 0.58, w * 0.72, 16);
    const cs = ['#e2553d', '#3f7fd0', '#3fae6a', '#f0a83a'];
    for (let i = 0; i < 9; i++) { c.fillStyle = cs[(i * 7) % 4]; c.fillRect(8 + (i % 5) * 20, h * 0.58 - 11 - Math.floor(i / 5) * 11, 18, 10); }
    c.strokeStyle = '#e8a01e'; c.lineWidth = 5; c.beginPath(); c.moveTo(112, h * 0.58); c.lineTo(112, 18); c.moveTo(128, h * 0.58); c.lineTo(128, 18); c.moveTo(84, 20); c.lineTo(158, 20); c.moveTo(112, 34); c.lineTo(128, 34); c.stroke();
  } else {
    for (const [x, y, q, col] of [[26, 26, 58, '#6a4f9a'], [70, 38, 44, '#54418a'], [156, 20, 60, '#5f4793']] as [number, number, number, string][]) { c.fillStyle = col; c.beginPath(); c.moveTo(x - q, h * 0.68); c.lineTo(x, y); c.lineTo(x + q, h * 0.68); c.fill(); c.fillStyle = 'rgba(255,214,190,0.75)'; c.beginPath(); c.moveTo(x - q * 0.2, y + 10); c.lineTo(x, y); c.lineTo(x + q * 0.2, y + 10); c.lineTo(x + 3, y + 7); c.fill(); }
    c.fillStyle = '#234a5a'; for (let i = 0; i < 7; i++) { const x = 8 + i * 13; c.beginPath(); c.moveTo(x - 6, h * 0.68); c.lineTo(x, h * 0.68 - 17 - (i % 3) * 4); c.lineTo(x + 6, h * 0.68); c.fill(); }
  }
  waves(c, -10, h * 0.62, w + 40, h * 0.45, 26, water[0]); waves(c, 0, h * 0.76, w + 40, h * 0.3, 22, water[1]);
  sideBoat(c, w * 0.72, h * 0.72, 22, id === 'port' ? OCEAN : CORAL, -0.12);
  c.restore();
  c.lineWidth = 5; c.strokeStyle = '#ffffff'; c.beginPath(); c.roundRect(3, 3, w - 6, h - 6, 12); c.stroke();
  c.lineWidth = 2; c.strokeStyle = INK; c.beginPath(); c.roundRect(1, 1, w - 2, h - 2, 13); c.stroke();
}

export const STEPS = { race: ['pad', 'ramp', 'float'], wake: ['pop', 'spin', 'land'], sail: ['zigzag', 'gust', 'chute'], slalom: ['gate', 'miss', 'brake'] } as const;

export function makeArt(scene: Phaser.Scene): void {
  if (scene.textures.exists('mw-race')) return;
  for (const [k, d] of Object.entries(ICONS)) bake(scene, 'mw-' + k, 128, 128, (c) => d(c, 128));
  bake(scene, 'mw-medal1', 128, 128, (c) => medal(0xffc93a, 1)(c, 128));
  bake(scene, 'mw-medal2', 128, 128, (c) => medal(0xc8d4e0, 2)(c, 128));
  bake(scene, 'mw-medal3', 128, 128, (c) => medal(0xe0904a, 3)(c, 128));
  for (const id of ['sunny', 'port', 'fjord'] as HarbourId[]) bake(scene, 'mw-post-' + id, POST.w, POST.h, (c) => postcard(c, id));
  bake(scene, 'mw-spark', 16, 16, (c) => { const g = c.createRadialGradient(8, 8, 0, 8, 8, 8); g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 16, 16); });
  bake(scene, 'mw-row', 64, 40, (c) => { c.fillStyle = 'rgba(31,134,204,0.12)'; c.beginPath(); c.roundRect(0, 0, 64, 40, 10); c.fill(); });
  bake(scene, 'mw-row-me', 64, 40, (c) => { c.fillStyle = 'rgba(255,200,40,0.6)'; c.beginPath(); c.roundRect(0, 0, 64, 40, 10); c.fill(); });
  // the wipe between two events: a wave as wide as the screen
  const { width: W, height: H } = scene.scale;
  bake(scene, 'mw-wipe', Math.round(W / 2 + 120), Math.round(H / 2), (c) => {
    const w = W / 2 + 120, h = H / 2, step = h / 5;
    const edge = (x: number, dir: number, col: string): void => { c.fillStyle = col; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(x, 0); for (let y = 0; y < h; y += step) c.bezierCurveTo(x + dir * 34, y + step * 0.25, x + dir * 26, y + step * 0.65, x, y + step); c.lineTo(w / 2, h); c.fill(); };
    edge(42, -1, '#ffffff'); edge(w - 42, 1, '#ffffff'); edge(50, -1, '#5fd0ff'); edge(w - 50, 1, '#5fd0ff'); edge(60, -1, css(OCEAN)); edge(w - 60, 1, css(OCEAN));
    c.save(); c.globalAlpha = 0.18; for (let y = 10; y < h; y += 46) waves(c, 70, y, w - 150, 22, 40, '#ffffff'); c.restore();
  });
}
