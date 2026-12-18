// Space Blaster's boot intro (src/core/intro-kit.ts `sceneIntro`): deep space in the game's pixel
// look. Stars stream past, the red fighter climbs in from the foot of the screen with its engines
// flaring, a meteor tumbles down at it, two shots split it into sparks, a bolt power-up spins
// out and the fighter grabs it in a flash; then the Space Blaster logo lands. Drawn on a 2D canvas
// with the game's own sprites (theme.ts), nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { FIGHTER, BOLT, sprite } from './theme';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const SHOTS = [2.05, 2.2];          // the two shots
const HIT = 2.38;                    // the meteor splits
const GRAB = 2.95;                   // the fighter takes the bolt

/** A chunky pixel meteor, `p` px per pixel, turned by `rot` quarter turns. */
function meteor(c: CanvasRenderingContext2D, x: number, y: number, p: number, rot: number): void {
  const rows = ['..kkkk..', '.kmmmmk.', 'kmmdmmmk', 'kmmmmdmk', 'kmdmmmmk', 'kmmmdmmk', '.kmmmmk.', '..kkkk..'];
  const pal: Record<string, string> = { k: '#2a1a12', m: '#9a6a48', d: '#6a4230' };
  c.save();
  c.translate(x, y);
  c.rotate((Math.round(rot * 4) % 4) * Math.PI / 2);
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (ch === '.') return;
    c.fillStyle = pal[ch];
    c.fillRect((i - 4) * p, (j - 4) * p, p, p);
  }));
  c.restore();
}

export const BLASTER_INTRO = sceneIntro({
  background: '#0a0b24',
  dimColor: '5,4,15',
  scene(c, t, w, h, u) {
    const cx = w / 2;
    // space: a deep gradient and three layers of stars streaming down, faster once the fighter is in
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#05061a'); sky.addColorStop(0.6, '#0e1240'); sky.addColorStop(1, '#23307a');
    c.fillStyle = sky; c.fillRect(-20, -20, w + 40, h + 40);
    const speed = 60 + 240 * E.inOut(seg(t, 0.8, 1.8));
    const travel = 60 * t + (speed - 60) * Math.max(0, t - 1.3);
    for (let layer = 0; layer < 3; layer++) {
      const r = introRng(17 + layer * 31);
      const k = 0.4 + layer * 0.35, size = Math.max(1, Math.round((1 + layer) * u * 1.4));
      c.fillStyle = ['#5a64a8', '#a8b4ff', '#ffffff'][layer];
      for (let i = 0; i < 60; i++) {
        const x = r() * w, y = ((r() * h + travel * k * u) % (h + 20)) - 10;
        c.fillRect(Math.round(x), Math.round(y), size, size * (layer === 2 && speed > 150 ? 4 : 1));
      }
    }

    const p = Math.max(4, Math.round(8 * u));            // the sprites' pixel
    const fw = FIGHTER[0].length * p, fh = FIGHTER.length * p;
    // the fighter climbs in and sways a little; it rolls toward the bolt before the grab
    const climb = E.outBack(seg(t, 1.0, 1.8));
    const fx = cx + Math.sin(t * 2.2) * 18 * u + 60 * u * E.inOut(seg(t, 2.5, GRAB));
    const fy = lerp(h + fh, h * 0.66, climb);
    // the meteor tumbles down toward it, then splits into sparks
    const mT = seg(t, 1.2, HIT);
    const mx = cx + lerp(150, 10, mT) * u, my = lerp(-60 * u, h * 0.3, mT);
    if (t < HIT) meteor(c, mx, my, p * 1.4, t * 3);
    else {
      const s = t - HIT, r = introRng(5);
      for (let i = 0; i < 22; i++) {
        const a = r() * Math.PI * 2, v = (80 + r() * 260) * u;
        const life = 0.7 + r() * 0.4;
        if (s > life) continue;
        c.fillStyle = ['#ffd23f', '#ff6a3d', '#ffffff', '#9a6a48'][i % 4];
        const q = Math.max(2, Math.round(p * (1 - s / life)));
        c.fillRect(mx + Math.cos(a) * v * s, my + Math.sin(a) * v * s + 60 * u * s * s, q, q);
      }
      // the flash of the hit
      const fl = 1 - seg(t, HIT, HIT + 0.25);
      if (fl > 0) {
        c.fillStyle = `rgba(255,240,200,${0.7 * fl})`;
        c.beginPath(); c.arc(mx, my, 50 * u * (1.4 - fl), 0, Math.PI * 2); c.fill();
      }
    }
    // the shots: short gold bolts from the nose
    for (const s0 of SHOTS) {
      const s = t - s0;
      if (s < 0 || s > 0.3) continue;
      const sy = lerp(fy, my, Math.min(1, s / 0.18));
      if (s < 0.18) { c.fillStyle = '#ffd23f'; c.fillRect(fx - p / 2, sy - 4 * p, p, 4 * p); }
    }
    // the bolt power-up spins out of the sparks and drifts to the fighter
    if (t > HIT && t < GRAB) {
      const b = seg(t, HIT, GRAB);
      const bx = lerp(mx, fx, E.inOut(b)), by = lerp(my, fy - fh * 0.2, E.inOut(b));
      const pulse = 1 + 0.15 * Math.sin(t * 18);
      c.save();
      c.translate(bx, by); c.scale(pulse, pulse);
      sprite(c, BOLT, -3 * p, -3.5 * p, p);
      c.restore();
    }
    // engines, then the fighter itself
    if (climb > 0) {
      const flick = 1 + 0.35 * Math.sin(t * 40);
      c.fillStyle = '#ff6a3d';
      c.fillRect(fx - 2 * p, fy + fh / 2, p, 3 * p * flick);
      c.fillRect(fx + p, fy + fh / 2, p, 3 * p * flick);
      c.fillStyle = '#ffd23f';
      c.fillRect(fx - 2 * p, fy + fh / 2, p, 1.5 * p * flick);
      c.fillRect(fx + p, fy + fh / 2, p, 1.5 * p * flick);
      sprite(c, FIGHTER, Math.round(fx - fw / 2), Math.round(fy - fh / 2), p);
    }
    // the grab: a cyan ring round the fighter
    const g = seg(t, GRAB, GRAB + 0.4);
    if (g > 0 && g < 1) {
      c.strokeStyle = `rgba(62,230,255,${1 - g})`;
      c.lineWidth = p;
      c.beginPath(); c.arc(fx, fy, fw * (0.6 + g), 0, Math.PI * 2); c.stroke();
    }
  },
});
