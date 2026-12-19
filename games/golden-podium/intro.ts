// Golden Podium's boot intro (src/core/intro-kit.ts `sceneIntro`): the stadium at dusk, floodlights
// on and the crowd bobbing in the stands. Four sprinters crouch in their lanes, the start lights
// count down to green and they burst away; the gold-shirted athlete leans in first and breaks the
// finish tape, the crowd flashes and confetti cannons fire; then the Golden Podium logo lands.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const SHIRTS = ['#ff6b4a', '#22c3b5', '#ffc233', '#9d6bff'];
const SKINS = ['#e0a982', '#8d5a3b', '#f2c9a0', '#c48862'];
const SHORTS = ['#2b2f4a', '#172552', '#2453b4', '#2b2f4a'];
const INK = '#151a38', TRACK = '#c4482c', GOLD = '#ffc233';
const PLAYER = 2;
const GO = 1.3;
// when each lane crosses the line (the player first)
const FINISH = [2.72, 2.66, 2.55, 2.8];
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** A runner side on, facing right, feet at (x, y), `s` px per unit (about 70 units tall). */
function runner(c: CanvasRenderingContext2D, x: number, y: number, s: number, lane: number, pose: 'set' | 'run' | 'cheer', phase: number): void {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const skin = SKINS[lane], shirt = SHIRTS[lane], shorts = SHORTS[lane];
  const limb = (pts: number[], col: string, w = 7) => {
    for (const [lw, cc] of [[w + 4, INK], [w, col]] as const) {
      c.strokeStyle = cc; c.lineWidth = lw; c.beginPath(); c.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
      c.stroke();
    }
  };
  const sw = Math.sin(phase);
  let hip: [number, number], neck: [number, number], head: [number, number];
  if (pose === 'set') {
    hip = [-6, -26]; neck = [12, -30]; head = [22, -30];
    limb([-6, -26, -16, -14, -24, 0], skin); limb([-6, -26, 4, -10, -2, 0], skin);
    limb([12, -30, 14, -16, 15, 0], skin, 6);
  } else if (pose === 'run') {
    hip = [0, -30]; neck = [8, -52]; head = [12, -62];
    limb([0, -30, 10 * sw, -18, 4 + 14 * sw, -2 - 6 * Math.max(0, -sw)], skin);
    limb([0, -30, -10 * sw, -18, 4 - 14 * sw, -2 - 6 * Math.max(0, sw)], skin);
  } else {
    hip = [0, -30]; neck = [0, -52]; head = [0, -63];
    limb([0, -30, -5, -16, -8, 0], skin); limb([0, -30, 5, -16, 8, 0], skin);
  }
  // the back arm, the torso, the shorts, the front arm
  if (pose === 'run') limb([neck[0] - 1, neck[1] + 3, neck[0] - 10 * sw, neck[1] + 14, neck[0] - 14 * sw + 6, neck[1] + 20], skin, 6);
  if (pose === 'cheer') limb([neck[0] - 2, neck[1] + 3, -12, -64, -14, -78], skin, 6);
  limb([hip[0], hip[1], neck[0], neck[1]], shirt, 16);
  c.fillStyle = shorts; c.strokeStyle = INK; c.lineWidth = 2.5;
  c.beginPath(); c.arc(hip[0], hip[1], 8.5, 0, Math.PI * 2); c.fill(); c.stroke();
  // the bib
  const bx = (hip[0] + neck[0]) / 2, by = (hip[1] + neck[1]) / 2;
  c.fillStyle = '#ffffff'; c.fillRect(bx - 3, by - 4, 7, 7);
  if (pose === 'run') limb([neck[0] + 1, neck[1] + 3, neck[0] + 10 * sw, neck[1] + 14, neck[0] + 14 * sw + 6, neck[1] + 20], skin, 6);
  if (pose === 'cheer') limb([neck[0] + 2, neck[1] + 3, 12, -64, 14, -78], skin, 6);
  // the head with a headband in the shirt's colour
  c.fillStyle = skin; c.strokeStyle = INK; c.lineWidth = 2.5;
  c.beginPath(); c.arc(head[0], head[1], 9, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = shirt; c.fillRect(head[0] - 9, head[1] - 5, 18, 4);
  c.fillStyle = INK; c.beginPath(); c.arc(head[0] + (pose === 'cheer' ? 0 : 4), head[1] + 1, 1.5, 0, Math.PI * 2); c.fill();
  c.restore();
}

export const PODIUM_INTRO = sceneIntro({
  background: '#101a3c',
  dimColor: '10,14,34',
  scene(c, t, w, h, u) {
    const land = w > h, cx = w / 2;
    const span = Math.min(w, 1280 * u);
    const lanes = 4;
    const laneH = (land ? 56 : 84) * u;
    const trackTop = land ? h - 190 * u - lanes * laneH : h * 0.4;
    const trackBot = trackTop + lanes * laneH;
    // the dusk sky and the floodlights
    const sky = c.createLinearGradient(0, 0, 0, trackTop);
    sky.addColorStop(0, '#0c1430'); sky.addColorStop(1, '#2453b4');
    c.fillStyle = sky; c.fillRect(-20, -20, w + 40, h + 40);
    for (const fx of [cx - span * 0.42, cx + span * 0.42]) {
      const fy = land ? 40 * u : h * 0.06;
      const g = c.createRadialGradient(fx, fy, 0, fx, fy, 160 * u);
      g.addColorStop(0, 'rgba(255,250,220,0.85)'); g.addColorStop(0.25, 'rgba(255,240,190,0.35)'); g.addColorStop(1, 'rgba(255,240,190,0)');
      c.fillStyle = g; c.fillRect(fx - 160 * u, fy - 160 * u, 320 * u, 320 * u);
      c.fillStyle = '#eef3ff';
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { c.beginPath(); c.roundRect(fx - 26 * u + i * 18 * u, fy - 14 * u + j * 16 * u, 14 * u, 12 * u, 3 * u); c.fill(); }
    }
    // the stands: tiers of seats and a bobbing crowd, flashes popping after the finish
    const standTop = land ? 70 * u : h * 0.12, standBot = trackTop - 26 * u;
    c.fillStyle = '#172552'; c.fillRect(-20, standTop, w + 40, standBot - standTop);
    const rows = Math.max(3, Math.floor((standBot - standTop) / (38 * u)));
    const rh = (standBot - standTop) / rows;
    const cheer = E.out(seg(t, 2.5, 2.9));
    const r = introRng(19);
    const crowdCols = ['#ff6b4a', '#22c3b5', '#ffc233', '#9d6bff', '#3b8cff', '#ffffff', '#ff4fa3', '#5dd36a'];
    for (let row = 0; row < rows; row++) {
      const y = standTop + row * rh;
      c.fillStyle = row % 2 ? '#1c2d66' : '#203574'; c.fillRect(-20, y + rh * 0.55, w + 40, rh * 0.45);
      const step = 28 * u;
      for (let x = (row % 2) * step / 2; x < w; x += step) {
        const col = crowdCols[Math.floor(r() * crowdCols.length)];
        const ph = r() * 6;
        const jump = Math.max(0, Math.sin(t * (5 + cheer * 6) + ph)) * (2 + cheer * 7) * u;
        c.fillStyle = col; c.beginPath(); c.roundRect(x - 9 * u, y + rh * 0.34 - jump, 18 * u, rh * 0.5, 5 * u); c.fill();
        c.fillStyle = SKINS[Math.floor(ph) % 4]; c.beginPath(); c.arc(x, y + rh * 0.2 - jump, 6.5 * u, 0, Math.PI * 2); c.fill();
        if (cheer > 0 && ph > 4.8) { c.strokeStyle = SKINS[Math.floor(ph) % 4]; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(x - 6 * u, y + rh * 0.35 - jump); c.lineTo(x - 9 * u, y + rh * 0.05 - jump); c.moveTo(x + 6 * u, y + rh * 0.35 - jump); c.lineTo(x + 9 * u, y + rh * 0.05 - jump); c.stroke(); }
      }
    }
    // the stands sit back a little in the dusk, so the runners stand out
    c.fillStyle = 'rgba(16,26,60,0.38)'; c.fillRect(-20, standTop, w + 40, standBot - standTop);
    const rf = introRng(Math.floor(t * 12));
    const flashes = 2 + Math.round(cheer * 10);
    for (let i = 0; i < flashes; i++) {
      const x = rf() * w, y = standTop + rf() * (standBot - standTop), z = (6 + rf() * 8) * u;
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.beginPath(); c.moveTo(x, y - z); c.lineTo(x + z * 0.25, y); c.lineTo(x, y + z); c.lineTo(x - z * 0.25, y); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(x - z, y); c.lineTo(x, y + z * 0.25); c.lineTo(x + z, y); c.lineTo(x, y - z * 0.25); c.closePath(); c.fill();
    }
    // the wall in front of the stands: royal blue boards with a gold stripe
    c.fillStyle = '#2453b4'; c.fillRect(-20, standBot, w + 40, trackTop - standBot);
    c.fillStyle = GOLD; c.fillRect(-20, standBot + 4 * u, w + 40, 4 * u);
    // the track and the infield grass
    c.fillStyle = TRACK; c.fillRect(-20, trackTop, w + 40, trackBot - trackTop);
    c.fillStyle = '#2f9a4c'; c.fillRect(-20, trackBot, w + 40, h - trackBot + 20);
    c.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = -20; x < w; x += 80 * u) c.fillRect(x, trackBot, 40 * u, h - trackBot);
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i <= lanes; i++) c.fillRect(-20, trackTop + i * laneH - 1.5 * u, w + 40, 3 * u);
    // on a phone, the podium waits on the infield: its gold step lights up for the winner
    if (!land) {
      const base = trackBot + 330 * u, sw = 150 * u;
      const glowP = E.out(seg(t, FINISH[PLAYER] + 0.2, FINISH[PLAYER] + 0.7));
      if (glowP > 0) {
        const g = c.createRadialGradient(cx, base - 170 * u, 0, cx, base - 170 * u, 220 * u);
        g.addColorStop(0, `rgba(255,210,63,${0.5 * glowP})`); g.addColorStop(1, 'rgba(255,210,63,0)');
        c.fillStyle = g; c.fillRect(cx - 220 * u, base - 390 * u, 440 * u, 440 * u);
      }
      for (const [dx, sh, col, top] of [[-1, 110, '#b8c2d6', '#e6ecf5'], [1, 80, '#c47a3a', '#e8a36a'], [0, 160, '#e2a514', '#ffd86a']] as const) {
        const x0 = cx + dx * sw - sw / 2, y0 = base - sh * u;
        c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 3 * u;
        c.beginPath(); c.roundRect(x0, y0, sw, sh * u, 6 * u); c.fill(); c.stroke();
        c.fillStyle = top; c.fillRect(x0 + 3 * u, y0 + 3 * u, sw - 6 * u, 14 * u);
        // a star on each step's front, bigger on the gold
        const r0 = (dx === 0 ? 22 : 15) * u, sx = x0 + sw / 2, sy = y0 + sh * u * 0.55;
        c.fillStyle = dx === 0 && glowP > 0 ? '#fffbe6' : 'rgba(255,255,255,0.55)';
        c.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r0 * 0.45 : r0; c.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); }
        c.closePath(); c.fill();
      }
    }
    const startX = cx - span * 0.4, finishX = cx + span * (land ? 0.3 : 0.28);
    // the start line and the finish line (a chequered band), its posts and the tape
    c.fillRect(startX - 2 * u, trackTop, 4 * u, trackBot - trackTop);
    const cq = 8 * u;
    for (let y = trackTop, k = 0; y < trackBot; y += cq, k++) {
      c.fillStyle = k % 2 ? '#ffffff' : INK; c.fillRect(finishX - cq, y, cq, cq);
      c.fillStyle = k % 2 ? INK : '#ffffff'; c.fillRect(finishX, y, cq, cq);
    }
    // the start lights: three red lamps, then green
    const lx = startX, ly = trackTop - (land ? 110 : 150) * u;
    c.fillStyle = INK; c.fillRect(lx - 3 * u, ly, 6 * u, trackTop - ly);
    c.beginPath(); c.roundRect(lx - 42 * u, ly - 22 * u, 84 * u, 36 * u, 8 * u); c.fill();
    for (let i = 0; i < 3; i++) {
      const on = t >= 0.95 + i * 0.12, green = t >= GO;
      const gone = t > GO + 0.9;
      c.fillStyle = gone ? '#333a55' : green ? '#5dff7a' : on ? '#ff4a3a' : '#40465f';
      c.beginPath(); c.arc(lx - 24 * u + i * 24 * u, ly - 4 * u, 9 * u, 0, Math.PI * 2); c.fill();
    }

    // the runners, far lane first
    const s0 = (land ? 1.75 : 2.1) * u;
    for (let lane = 0; lane < lanes; lane++) {
      const feet = trackTop + (lane + 0.85) * laneH;
      const sc = s0 * (0.88 + lane * 0.06);
      const fin = FINISH[lane];
      let x: number, pose: 'set' | 'run' | 'cheer' = 'run', ph = 0;
      if (t < GO) { x = startX - 30 * sc; pose = 'set'; }
      else if (t < fin) {
        const p = seg(t, GO, fin);
        x = lerp(startX - 30 * sc, finishX, p * p * 0.35 + p * 0.65);
        ph = (t - GO) * 17;
      } else {
        const p = seg(t, fin, fin + 1.1);
        x = finishX + (span * 0.12) * E.out(p);
        ph = (fin - GO) * 17 + (t - fin) * 17 * (1 - p);
        if (lane === PLAYER && t > fin + 0.35) pose = 'cheer';
      }
      const lean = pose === 'run' && lane === PLAYER && Math.abs(t - fin) < 0.12 ? 1 : 0;
      const hop = pose === 'cheer' ? Math.abs(Math.sin((t - fin) * 7)) * 16 * u : 0;
      // the shadow
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(x, feet, 20 * sc, 4 * sc, 0, 0, Math.PI * 2); c.fill();
      c.save(); c.translate(x, feet - hop); c.rotate(lean * 0.15);
      runner(c, 0, 0, sc, lane, pose, ph);
      c.restore();
      // a gold glint round the winner
      if (lane === PLAYER && t > fin) {
        const g = seg(t, fin, fin + 0.5);
        if (g < 1) { c.strokeStyle = `rgba(255,210,63,${1 - g})`; c.lineWidth = 5 * u; c.beginPath(); c.arc(x, feet - 40 * sc, 40 * sc * (1 + g * 1.4), 0, Math.PI * 2); c.stroke(); }
      }
    }
    // the tape: from the far post to the near one at chest height, until the winner breaks it and
    // its two ends drop to their posts
    const brk = FINISH[PLAYER];
    const farH = 46 * s0 * 0.88, nearH = 46 * s0 * 1.1;
    const fy0 = trackTop - farH, ny0 = trackBot - nearH;
    c.fillStyle = '#eef3ff'; c.strokeStyle = INK; c.lineWidth = 1.5 * u;
    c.fillRect(finishX - 2.5 * u, fy0, 5 * u, farH); c.strokeRect(finishX - 2.5 * u, fy0, 5 * u, farH);
    c.fillRect(finishX - 3.5 * u, ny0, 7 * u, nearH); c.strokeRect(finishX - 3.5 * u, ny0, 7 * u, nearH);
    c.strokeStyle = '#ffffff'; c.lineWidth = 4 * u; c.lineCap = 'round';
    if (t < brk) {
      const bow = Math.sin(t * 3) * 3 * u;
      c.beginPath(); c.moveTo(finishX, fy0); c.quadraticCurveTo(finishX + bow, (fy0 + ny0) / 2, finishX, ny0); c.stroke();
    } else {
      const p = E.out(seg(t, brk, brk + 0.7));
      const midY = (fy0 + ny0) / 2;
      c.beginPath(); c.moveTo(finishX, fy0); c.quadraticCurveTo(finishX + 30 * u * p, lerp(midY - 30 * u, fy0 + 10 * u, p), finishX + lerp(10, 50, p) * u, lerp(midY - 10 * u, fy0 + farH * 0.9, p)); c.stroke();
      c.beginPath(); c.moveTo(finishX, ny0); c.quadraticCurveTo(finishX + 40 * u * p, lerp(midY + 30 * u, ny0 + 10 * u, p), finishX + lerp(14, 60, p) * u, lerp(midY + 10 * u, ny0 + nearH * 0.9, p)); c.stroke();
    }
    c.lineCap = 'butt';
    // confetti cannons from both sides after the finish
    const b = t - brk - 0.05;
    if (b > 0) {
      const rc = introRng(3);
      const cols = ['#ffc233', '#ffffff', '#ff6b4a', '#22c3b5', '#9d6bff', '#e2a514'];
      for (let i = 0; i < 60; i++) {
        const side = i % 2 ? 1 : -1;
        const ox = side > 0 ? w + 10 : -10, oy = trackBot;
        const a = -Math.PI / 2 - side * (0.35 + rc() * 0.5), v = (500 + rc() * 500) * u;
        const x = ox + Math.cos(a) * v * b + Math.sin(t * 4 + i) * 10 * u * b;
        const y = oy + Math.sin(a) * v * b + 520 * u * b * b;
        if (y > h + 20) continue;
        c.save(); c.translate(x, y); c.rotate(t * 7 + i);
        c.fillStyle = cols[i % cols.length]; c.fillRect(-7 * u, -4 * u, 14 * u, 8 * u);
        c.restore();
      }
    }
  },
});
