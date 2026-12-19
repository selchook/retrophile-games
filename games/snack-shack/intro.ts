// Snack Shack's boot intro (src/core/intro-kit.ts `sceneIntro`): the little diner under its red
// and white awning. An order ticket rings in on the rail, a burger stacks itself on the counter
// (bun, a sizzling patty off the grill, cheese, lettuce, tomato, the sesame top), the plate slides
// to the ticket, the ticket gets its green tick and tip coins hop into the jar; then the logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const RED = '#e23b2e', TEAL = '#23998a', CHALK = '#24302b', MUSTARD = '#ffc23a', GREEN = '#2fae5a';
const TICKET = 1.0;                                  // the order rings in
const LAYERS = [1.22, 1.42, 1.6, 1.74, 1.88, 2.04];  // bun, patty, cheese, lettuce, tomato, top bun
const SERVE = 2.22, PAID = 2.5;

function scallops(c: CanvasRenderingContext2D, x0: number, x1: number, y: number, r: number, sway: number): void {
  let k = 0;
  for (let x = x0; x < x1 + r * 2; x += r * 2, k++) {
    c.fillStyle = k % 2 ? '#ffffff' : RED;
    c.beginPath(); c.arc(x + r, y + sway * Math.sin(k * 0.8), r, 0, Math.PI); c.fill();
  }
}

/** One layer of the burger, `wd` wide, centred on x with its foot at y. */
function layer(c: CanvasRenderingContext2D, i: number, x: number, y: number, wd: number, u: number, t: number): number {
  const hw = wd / 2;
  switch (i) {
    case 0: { // the bottom bun
      const h = 26 * u;
      c.fillStyle = '#c9772e'; c.beginPath(); c.roundRect(x - hw, y - h, wd, h, [6 * u, 6 * u, 16 * u, 16 * u]); c.fill();
      c.fillStyle = '#e5a356'; c.fillRect(x - hw + 4 * u, y - h, wd - 8 * u, 7 * u);
      return h;
    }
    case 1: { // the patty, sizzling
      const h = 26 * u;
      c.fillStyle = '#5a2e14'; c.beginPath(); c.roundRect(x - hw * 1.04, y - h, wd * 1.04, h, 12 * u); c.fill();
      c.fillStyle = '#7a4120';
      for (let k = 0; k < 6; k++) c.fillRect(x - hw + (k + 0.5) * wd / 6 - 4 * u, y - h + 6 * u, 8 * u, 3 * u);
      return h - 2 * u;
    }
    case 2: { // cheese, its corners drooping
      const h = 8 * u;
      c.fillStyle = MUSTARD;
      c.beginPath(); c.moveTo(x - hw * 1.08, y - h); c.lineTo(x + hw * 1.08, y - h);
      c.lineTo(x + hw * 0.95, y + 10 * u); c.lineTo(x + hw * 0.75, y); c.lineTo(x - hw * 0.55, y); c.lineTo(x - hw * 0.72, y + 14 * u); c.lineTo(x - hw * 0.95, y);
      c.closePath(); c.fill();
      return h;
    }
    case 3: { // lettuce, frilly
      const h = 12 * u;
      c.fillStyle = '#5cc44a';
      c.beginPath(); c.moveTo(x - hw * 1.1, y - h * 0.5);
      for (let k = 0; k <= 12; k++) c.lineTo(x - hw * 1.1 + (k / 12) * wd * 1.1, y - h * 0.5 + (k % 2 ? 7 * u : -3 * u) + Math.sin(t * 6 + k) * u);
      c.lineTo(x + hw, y - h); c.lineTo(x - hw, y - h); c.closePath(); c.fill();
      return h;
    }
    case 4: { // tomato slices
      const h = 12 * u;
      c.fillStyle = '#e8433a';
      c.beginPath(); c.roundRect(x - hw * 0.95, y - h, wd * 0.95, h, 6 * u); c.fill();
      c.fillStyle = '#ff7a6a';
      for (const dx of [-0.5, 0, 0.5]) { c.beginPath(); c.ellipse(x + dx * hw, y - h / 2, 12 * u, 3 * u, 0, 0, Math.PI * 2); c.fill(); }
      return h;
    }
    default: { // the sesame top
      const h = 56 * u;
      const g = c.createLinearGradient(0, y - h, 0, y);
      g.addColorStop(0, '#f0b260'); g.addColorStop(1, '#c9772e');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(x - hw * 1.02, y); c.bezierCurveTo(x - hw * 1.05, y - h * 1.2, x + hw * 1.05, y - h * 1.2, x + hw * 1.02, y); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(x - hw * 0.35, y - h * 0.65, hw * 0.3, h * 0.12, -0.3, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff4d6';
      for (const [dx, dy] of [[-0.5, 0.45], [-0.15, 0.7], [0.2, 0.55], [0.5, 0.4], [0.05, 0.3], [-0.35, 0.25], [0.35, 0.72]]) {
        c.beginPath(); c.ellipse(x + dx * hw, y - dy * h, 4 * u, 2.2 * u, dx, 0, Math.PI * 2); c.fill();
      }
      return h;
    }
  }
}

function coin(c: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number): void {
  const sx = Math.max(0.15, Math.abs(Math.cos(spin)));
  c.save(); c.translate(x, y); c.scale(sx, 1);
  c.fillStyle = '#b8860b'; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(0, 0, r * 0.82, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff1a0'; c.beginPath(); c.arc(-r * 0.25, -r * 0.25, r * 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
}

export const SNACK_INTRO = sceneIntro({
  background: '#1a2622',
  dimColor: '14,20,18',
  scene(c, t, w, h, u) {
    const land = w > h, cx = w / 2, k = land ? 1.2 : 1.3;
    // the back wall: teal tiles with a warm glow
    c.fillStyle = '#1d6f65'; c.fillRect(-20, -20, w + 40, h + 40);
    const ts = 40 * u * k;
    c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 2 * u;
    for (let y = 0; y < h; y += ts) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    for (let y = 0, r = 0; y < h; y += ts, r++) for (let x = (r % 2) * ts / 2; x < w; x += ts) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + ts); c.stroke(); }
    const warm = c.createRadialGradient(cx, h * 0.45, 0, cx, h * 0.45, Math.max(w, h) * 0.6);
    warm.addColorStop(0, 'rgba(255,214,140,0.3)'); warm.addColorStop(1, 'rgba(0,0,0,0.35)');
    c.fillStyle = warm; c.fillRect(0, 0, w, h);

    const counterY = h * (land ? 0.65 : 0.62);
    // the chalkboard menu, with chalk doodles of a burger, fries and a soda
    const cbw = (land ? 300 : 420) * u, cbh = cbw * 0.5, cbx = land ? cx - 380 * u : cx - cbw / 2, cby = land ? h * 0.2 : h * 0.17;
    c.fillStyle = '#7a4a22'; c.beginPath(); c.roundRect(cbx - 10 * u, cby - 10 * u, cbw + 20 * u, cbh + 20 * u, 8 * u); c.fill();
    c.fillStyle = CHALK; c.fillRect(cbx, cby, cbw, cbh);
    c.strokeStyle = 'rgba(244,241,230,0.75)'; c.lineWidth = 3 * u * k; c.lineCap = 'round';
    const dz = cbw / 3;
    for (let i = 0; i < 3; i++) {
      const x = cbx + dz * (i + 0.5), y = cby + cbh / 2, s = 24 * u * k;
      c.beginPath();
      if (i === 0) { c.arc(x, y, s, Math.PI, 0); c.moveTo(x - s, y + 8 * u * k); c.lineTo(x + s, y + 8 * u * k); c.moveTo(x - s, y + 18 * u * k); c.lineTo(x + s, y + 18 * u * k); }
      else if (i === 1) { c.moveTo(x - s * 0.7, y - s * 0.2); c.lineTo(x - s * 0.5, y + s); c.lineTo(x + s * 0.5, y + s); c.lineTo(x + s * 0.7, y - s * 0.2); for (const d of [-0.4, 0, 0.4]) { c.moveTo(x + d * s, y - s * 0.2); c.lineTo(x + d * s * 1.2, y - s); } }
      else { c.moveTo(x - s * 0.5, y - s * 0.7); c.lineTo(x - s * 0.4, y + s); c.lineTo(x + s * 0.4, y + s); c.lineTo(x + s * 0.5, y - s * 0.7); c.closePath(); c.moveTo(x + s * 0.1, y - s * 0.7); c.lineTo(x + s * 0.3, y - s * 1.2); }
      c.stroke();
    }
    // the ticket rail and the order ticket that rings in
    const railX = land ? cx + 250 * u : cx + 40 * u, railY = land ? h * 0.2 : h * 0.33, railW = (land ? 300 : 280) * u;
    c.fillStyle = '#c0c6cc'; c.fillRect(railX, railY, railW, 8 * u);
    c.fillStyle = '#ffffff'; c.fillRect(railX, railY, railW, 2 * u);
    const tk = E.outBack(seg(t, TICKET, TICKET + 0.35));
    const tw = 90 * u * k, th = 120 * u * k;
    const tx = lerp(railX + railW + tw, railX + railW * 0.55, tk), ty = railY + 4 * u;
    const swing = Math.sin(t * 7) * 0.08 * (1 - seg(t, TICKET + 0.3, TICKET + 1.4));
    c.save(); c.translate(tx, ty); c.rotate(swing);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-tw / 2 + 4 * u, 6 * u, tw, th);
    c.fillStyle = '#fbf6e8'; c.fillRect(-tw / 2, 0, tw, th);
    c.fillStyle = RED; c.fillRect(-tw / 2, 0, tw, 12 * u * k);
    c.fillStyle = '#c9772e'; c.beginPath(); c.arc(0, th * 0.45, 22 * u * k, Math.PI, 0); c.fill();
    c.fillStyle = '#5a2e14'; c.fillRect(-22 * u * k, th * 0.45 + 3 * u * k, 44 * u * k, 8 * u * k);
    c.fillStyle = '#c9772e'; c.fillRect(-22 * u * k, th * 0.45 + 13 * u * k, 44 * u * k, 7 * u * k);
    c.fillStyle = 'rgba(58,36,24,0.3)';
    for (let i = 0; i < 2; i++) c.fillRect(-tw * 0.35, th * 0.75 + i * 10 * u * k, tw * 0.7, 3 * u * k);
    // the tick once the order is served
    const ok = E.outBack(seg(t, PAID, PAID + 0.25));
    if (ok > 0) {
      c.save(); c.translate(tw * 0.22, th * 0.3); c.scale(ok, ok);
      c.fillStyle = GREEN; c.beginPath(); c.arc(0, 0, 26 * u * k, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 7 * u * k; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(-11 * u * k, 0); c.lineTo(-3 * u * k, 9 * u * k); c.lineTo(12 * u * k, -9 * u * k); c.stroke();
      c.restore();
    }
    c.restore();
    // the bell's ring when the order comes in
    const ring = seg(t, TICKET + 0.1, TICKET + 0.6);
    if (ring > 0 && ring < 1) {
      c.strokeStyle = `rgba(255,236,160,${1 - ring})`; c.lineWidth = 4 * u;
      for (const r of [1, 1.6]) { c.beginPath(); c.arc(tx, ty + th / 2, th * 0.5 * r * (0.6 + ring), -0.9, 0.9); c.stroke(); c.beginPath(); c.arc(tx, ty + th / 2, th * 0.5 * r * (0.6 + ring), Math.PI - 0.9, Math.PI + 0.9); c.stroke(); }
    }

    // the counter: a chrome edge over a red front with the gingham strip
    c.fillStyle = '#8a5a34'; c.fillRect(-20, counterY, w + 40, 18 * u * k);
    c.fillStyle = '#d8dde2'; c.fillRect(-20, counterY + 18 * u * k, w + 40, 8 * u * k);
    c.fillStyle = RED; c.fillRect(-20, counterY + 26 * u * k, w + 40, h);
    const gs = 18 * u * k;
    for (let x = 0, i = 0; x < w; x += gs, i++) {
      c.fillStyle = i % 2 ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.25)';
      c.fillRect(x, counterY + 40 * u * k, gs, gs);
      c.fillStyle = i % 2 ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.55)';
      c.fillRect(x, counterY + 40 * u * k + gs, gs, gs);
    }
    // diner stools along the counter's foot: red cushions on chrome posts
    for (const fx of land ? [-0.36, -0.12, 0.12, 0.36] : [-0.3, 0, 0.3]) {
      const x = cx + fx * w, sy = counterY + 100 * u * k, rw = 62 * u * k;
      c.fillStyle = '#b8c0c8'; c.fillRect(x - 6 * u * k, sy, 12 * u * k, h - sy);
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(x, sy + 10 * u * k, rw, 16 * u * k, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#d8dde2'; c.beginPath(); c.ellipse(x, sy + 4 * u * k, rw, 18 * u * k, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#b02a20'; c.beginPath(); c.ellipse(x, sy - 6 * u * k, rw * 0.92, 20 * u * k, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#e8574a'; c.beginPath(); c.ellipse(x, sy - 10 * u * k, rw * 0.8, 14 * u * k, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.ellipse(x - rw * 0.3, sy - 14 * u * k, rw * 0.25, 5 * u * k, 0, 0, Math.PI * 2); c.fill();
    }
    // the grill with a patty and its steam
    const gx = land ? cx - 330 * u : cx - 230 * u;
    c.fillStyle = '#2b2b30'; c.fillRect(gx - 80 * u * k, counterY - 16 * u * k, 160 * u * k, 18 * u * k);
    c.fillStyle = '#ff7a2a'; c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 9); c.fillRect(gx - 74 * u * k, counterY - 4 * u * k, 148 * u * k, 4 * u * k); c.globalAlpha = 1;
    const patty = 1 - seg(t, LAYERS[1] - 0.25, LAYERS[1] - 0.2);
    if (patty > 0) { c.fillStyle = '#5a2e14'; c.beginPath(); c.roundRect(gx - 40 * u * k, counterY - 36 * u * k, 80 * u * k, 20 * u * k, 9 * u * k); c.fill(); }
    const sr = introRng(5);
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.6 + sr()) % 1, x = gx + (sr() - 0.5) * 120 * u * k;
      c.fillStyle = `rgba(255,255,255,${0.28 * (1 - ph)})`;
      c.beginPath(); c.arc(x + Math.sin(ph * 6 + i) * 10 * u, counterY - 30 * u * k - ph * 120 * u * k, (8 + ph * 16) * u * k, 0, Math.PI * 2); c.fill();
    }
    // the tip jar
    const jx = land ? cx + 380 * u : cx + 290 * u, jw = 74 * u * k, jh = 92 * u * k;
    c.fillStyle = 'rgba(200,235,255,0.25)'; c.beginPath(); c.roundRect(jx - jw / 2, counterY - jh, jw, jh, 12 * u * k); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 3 * u; c.stroke();
    c.fillStyle = '#ffd23f'; c.fillRect(jx - jw / 2 + 6 * u, counterY - 24 * u * k, jw - 12 * u, 18 * u * k);
    c.fillStyle = TEAL; c.fillRect(jx - jw / 2 - 4 * u, counterY - jh - 6 * u, jw + 8 * u, 12 * u);

    // the plate and the burger stacking on it, then sliding to the ticket's side
    const slide = E.inOut(seg(t, SERVE, SERVE + 0.35));
    const px = lerp(cx, cx + (land ? 120 : 60) * u, slide), wd = 170 * u * k;
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(px, counterY + 4 * u, wd * 0.75, 14 * u * k, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f4f4f4'; c.beginPath(); c.ellipse(px, counterY - 2 * u, wd * 0.7, 13 * u * k, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#d6dde2'; c.beginPath(); c.ellipse(px, counterY - 2 * u, wd * 0.5, 8 * u * k, 0, 0, Math.PI * 2); c.fill();
    let y = counterY - 6 * u;
    LAYERS.forEach((at, i) => {
      const d = seg(t, at - 0.2, at);
      if (d <= 0) return;
      const fall = (1 - E.out(d)) * 160 * u * k;
      const bump = Math.sin(Math.PI * seg(t, at, at + 0.14));
      c.save();
      c.translate(px, y - fall); c.scale(1 + 0.1 * bump, 1 - 0.14 * bump);
      c.globalAlpha = Math.min(1, d * 3);
      const lh = layer(c, i, 0, 0, wd, u * k, t);
      c.restore();
      y -= lh;
    });
    c.globalAlpha = 1;
    // the patty's sizzle on the burger
    if (t > LAYERS[1] && t < SERVE) {
      for (let i = 0; i < 3; i++) {
        const ph = (t * 1.4 + i / 3) % 1;
        c.strokeStyle = `rgba(255,255,255,${0.4 * (1 - ph)})`; c.lineWidth = 3 * u;
        const sx = px + (i - 1) * 40 * u * k, sy = y - 20 * u - ph * 70 * u * k;
        c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx + 10 * u, sy - 12 * u, sx, sy - 24 * u); c.stroke();
      }
    }
    // a sparkle on the finished burger
    const shine = seg(t, LAYERS[5] + 0.05, LAYERS[5] + 0.45);
    if (shine > 0 && shine < 1) {
      c.fillStyle = `rgba(255,255,255,${1 - shine})`;
      const sx = px + wd * 0.35, sy = y + 10 * u, s = 22 * u * k * Math.sin(Math.PI * shine);
      c.beginPath(); c.moveTo(sx, sy - s); c.quadraticCurveTo(sx, sy, sx + s, sy); c.quadraticCurveTo(sx, sy, sx, sy + s); c.quadraticCurveTo(sx, sy, sx - s, sy); c.quadraticCurveTo(sx, sy, sx, sy - s); c.fill();
    }
    // tip coins hop from the plate into the jar
    for (let i = 0; i < 3; i++) {
      const t0 = PAID + 0.08 + i * 0.12, q = seg(t, t0, t0 + 0.45);
      if (q <= 0) continue;
      const done = q >= 1;
      const x = lerp(px + 30 * u, jx + (i - 1) * 14 * u, q), yy = lerp(y, counterY - 40 * u * k - i * 8 * u, q) - Math.sin(Math.PI * q) * 200 * u * k;
      if (!done) coin(c, x, yy, 20 * u * k, t * 12 + i);
      else coin(c, jx + (i - 1) * 16 * u * k, counterY - 34 * u * k - i * 6 * u, 14 * u * k, 0);
      const pop = seg(t, t0 + 0.45, t0 + 0.75);
      if (pop > 0 && pop < 1) {
        c.strokeStyle = `rgba(255,210,63,${1 - pop})`; c.lineWidth = 3 * u;
        c.beginPath(); c.arc(jx, counterY - jh * 0.6, jw * (0.5 + pop), 0, Math.PI * 2); c.stroke();
      }
    }

    // the awning across the top, its scalloped valance swaying a little
    const ah = (land ? 70 : 90) * u, sw = 60 * u * k;
    for (let x = -sw, i = 0; x < w + sw; x += sw, i++) {
      c.fillStyle = i % 2 ? '#ffffff' : RED;
      c.fillRect(x, -10, sw, ah + 10);
    }
    c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(0, ah - 10 * u, w, 10 * u);
    scallops(c, -sw, w, ah, sw / 2, 2 * u * Math.sin(t * 2));
    // little sparkles drifting in the warm light
    const r = introRng(66);
    for (let i = 0; i < 10; i++) {
      const x = r() * w, y0 = h * (0.2 + r() * 0.5), ph = r() * 6;
      const a = Math.max(0, Math.sin(t * 2 + ph));
      c.fillStyle = `rgba(255,230,160,${0.5 * a})`;
      c.beginPath(); c.arc(x, y0 - t * 8 * u, 3 * u * a + 0.5, 0, Math.PI * 2); c.fill();
    }
  },
});
