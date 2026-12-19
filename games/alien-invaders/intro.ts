// Alien Invaders' boot intro (src/core/intro-kit.ts `sceneIntro`): the cabinet's deep-space field
// in the game's pixel look. The fleet of watchers and crystal moths marches in step over the
// hexagonal shields, a bomb chips one shield, the green laser base slides under the front row and
// pops a watcher, then tags the pink bounty ship as it crosses the top in a shower of gold sparks.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { BOUNTY, MOTH, WATCHER, paintShield, sprite, SW } from './art';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const STEP = 0.5;                          // the fleet's march beat (s)
const SHOT1 = 1.55, HIT1 = 1.8;            // the first shot pops a watcher
const UFO_IN = 1.9, UFO_OUT = 3.6;         // the bounty ship crosses from right to left
const SHOT2 = 2.6, HIT2 = 2.84;            // the second shot tags the bounty ship
const BOMB = 1.05, BOMB_HIT = 1.6;         // an alien's bomb chips a shield

const COLS = 7;
const ROW_COL = ['#ff4fa3', '#ec7a2c', '#ec7a2c', '#3e9ec4', '#6fa35a'];
const TARGET_COL = 4;

// the laser base: a phosphor-green cannon on a stepped hull
const BASE = ['......k......', '.....kek.....', '.....kek.....', '..kkkkkkkkk..', '.kkkeeeeekkk.', 'kkkkkkkkkkkkk', 'kkkkkkkkkkkkk'];

/** The fleet's march offset (in steps) at time `t`: three steps right, three back. */
function march(t: number): number {
  const n = Math.floor(t / STEP) % 6;
  return n < 3 ? n : 6 - n;
}

export const INVADERS_INTRO = sceneIntro({
  background: '#0c0a1e',
  dimColor: '6,4,15',
  scene(c, t, w, h, u) {
    const cx = w / 2;
    const p = Math.max(2, Math.round((h > w * 1.4 ? 5 : 6) * u));   // the sprites' pixel
    // deep space with a violet floor glow and blinking pixel stars
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#06040f'); sky.addColorStop(0.65, '#0c0a1e'); sky.addColorStop(1, '#2a1f5a');
    c.fillStyle = sky; c.fillRect(-20, -20, w + 40, h + 40);
    const r = introRng(41);
    for (let i = 0; i < 110; i++) {
      const x = r() * w, y = r() * h, ph = r() * 6, big = r() < 0.2;
      if (Math.sin(t * 3 + ph) < -0.6) continue;
      c.fillStyle = big ? '#d8f6ff' : (i % 3 ? '#5a54a8' : '#a8a4ff');
      const s = Math.max(1, Math.round((big ? 2 : 1) * u * 1.5));
      c.fillRect(Math.round(x), Math.round(y + t * 6 * u) % h, s, s);
    }

    // the layout: fleet on top, shields and the base above the lockup at the foot
    // an upright phone gets a fifth row and the fleet lower down, so the tall screen fills
    const tall = h > w * 1.4;
    const ROWS = tall ? 5 : 4;
    const rowCol = tall ? ROW_COL : [ROW_COL[0], ROW_COL[1], ROW_COL[3], ROW_COL[4]];
    const TARGET = { col: TARGET_COL, row: ROWS - 1 };
    const gx = Math.min((tall ? 92 : 106) * u, w / (COLS + 1)), gy = (tall ? 62 : 64) * u;
    const baseY = h - 230 * u;
    const shieldY = baseY - (tall ? 150 : 120) * u;
    const fleetTop = tall ? h * 0.22 : Math.max(70 * u, Math.min(h * 0.16, shieldY - ROWS * gy - 170 * u));
    const off = (march(t) - 1) * 14 * u;
    const frame = Math.floor(t / STEP) % 2;
    const alienAt = (col: number, row: number) => ({ x: cx + (col - (COLS - 1) / 2) * gx + off, y: fleetTop + row * gy });

    // the ground line
    c.fillStyle = '#5dff7a';
    c.fillRect(0, Math.round(baseY + 52 * u), w, Math.max(2, Math.round(3 * u)));

    // the shields, the second one chipped by the bomb
    const sp = Math.max(2, Math.round((tall ? 5 : 4) * u)), sw = SW * sp;
    for (let i = 0; i < 3; i++) {
      const sx = Math.round(cx + (i - 1) * Math.min(260 * u, w * 0.3) - sw / 2);
      paintShield(c, sx, Math.round(shieldY), sp, i === 0 && t > BOMB_HIT);
    }

    // the fleet
    const hit1 = t >= HIT1;
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      if (hit1 && row === TARGET.row && col === TARGET.col) continue;
      const a = alienAt(col, row);
      const moth = row === 0;
      const rows = moth ? MOTH[frame] : WATCHER[frame];
      const sx = Math.round(a.x - (rows[0].length * p) / 2), sy = Math.round(a.y - (rows.length * p) / 2);
      sprite(c, rows, sx, sy, p, rowCol[row], moth ? '#ffd6ea' : '#fff6e8');
    }

    // the bomb: dropped by a watcher above the left shield, a zig-zag of red pixels
    const shieldLX = cx - Math.min(260 * u, w * 0.3);
    if (t > BOMB && t < BOMB_HIT) {
      const b = seg(t, BOMB, BOMB_HIT);
      const by = lerp(fleetTop + (ROWS - 1) * gy + 30 * u, shieldY, b);
      const bx = shieldLX + 3 * sp, zig = Math.floor(t * 12) % 2;
      c.fillStyle = '#ec3013';
      for (let k = 0; k < 4; k++) c.fillRect(Math.round(bx + ((k + zig) % 2) * p), Math.round(by + k * p), p, p);
    }
    const chip = seg(t, BOMB_HIT, BOMB_HIT + 0.35);
    if (chip > 0 && chip < 1) {
      const rr = introRng(9);
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI * (0.15 + rr() * 0.7), v = (40 + rr() * 90) * u;
        c.fillStyle = i % 2 ? '#bff6ff' : '#6fe0ff';
        c.fillRect(shieldLX + 3 * sp + Math.cos(a) * v * chip, shieldY + Math.sin(a) * v * chip, p, p);
      }
    }

    // the bounty ship crossing the top
    const top = Math.max(26 * u, fleetTop - 70 * u);
    const ufoX = (tt: number) => lerp(w + 120 * u, -120 * u, seg(tt, UFO_IN, UFO_OUT));
    const target = alienAt(TARGET.col, TARGET.row);
    const bountyHitX = ufoX(HIT2);

    // the laser base: slides in, lines up under the watcher, then under the bounty ship's path
    const enter = E.outBack(seg(t, 0.9, 1.4));
    let bx = lerp(-80 * u, cx - 120 * u, enter);
    bx = lerp(bx, target.x, E.inOut(seg(t, 1.2, SHOT1 - 0.05)));
    bx = lerp(bx, bountyHitX, E.inOut(seg(t, 2.0, SHOT2 - 0.05)));
    bx += Math.sin(Math.max(0, t - 3.2) * 1.8) * 30 * u;
    const kick = (s0: number) => { const k = seg(t, s0, s0 + 0.15); return k > 0 && k < 1 ? Math.sin(k * Math.PI) * 4 * u : 0; };
    const by = baseY + kick(SHOT1) + kick(SHOT2);
    const bw = BASE[0].length * p, bh = BASE.length * p;
    sprite(c, BASE, Math.round(bx - bw / 2), Math.round(by - bh / 2), p, '#27a844', '#5dff7a');

    // the shots: cyan bolts from the cannon
    const shot = (s0: number, s1: number, x: number, toY: number) => {
      if (t < s0 || t >= s1) return;
      const sy = lerp(by - bh / 2, toY, seg(t, s0, s1));
      c.fillStyle = '#7fd8ff'; c.fillRect(Math.round(x - p / 2), Math.round(sy), p, 4 * p);
      c.fillStyle = '#ffffff'; c.fillRect(Math.round(x - p / 2), Math.round(sy), p, p);
      // muzzle flash
      const m = 1 - seg(t, s0, s0 + 0.12);
      if (m > 0) { c.fillStyle = `rgba(127,216,255,${m})`; c.fillRect(Math.round(x - 2 * p), Math.round(by - bh / 2 - 2 * p), 4 * p, 2 * p); }
    };
    shot(SHOT1, HIT1, target.x, target.y);
    shot(SHOT2, HIT2, bountyHitX, top);

    // a pixel burst with a flash ring
    const burst = (t0: number, x: number, y: number, n: number, cols: string[], seed: number, power: number) => {
      const s = t - t0;
      if (s < 0 || s > 1.1) return;
      const rr = introRng(seed);
      for (let i = 0; i < n; i++) {
        const a = rr() * Math.PI * 2, v = (60 + rr() * 200) * u * power, life = 0.6 + rr() * 0.5;
        if (s > life) continue;
        const q = Math.max(1, Math.round(p * (1.3 - s / life)));
        c.fillStyle = cols[i % cols.length];
        c.fillRect(Math.round(x + Math.cos(a) * v * s), Math.round(y + Math.sin(a) * v * s + 90 * u * s * s), q, q);
      }
      const fl = 1 - seg(t, t0, t0 + 0.22);
      if (fl > 0) {
        c.fillStyle = `rgba(255,246,210,${0.8 * fl})`;
        const rad = 34 * u * power * (1.5 - fl);
        c.fillRect(Math.round(x - rad), Math.round(y - p), Math.round(rad * 2), 2 * p);
        c.fillRect(Math.round(x - p), Math.round(y - rad), 2 * p, Math.round(rad * 2));
      }
    };
    burst(HIT1, target.x, target.y, 20, ['#ec7a2c', '#ffd23f', '#ffffff', '#3e9ec4'], 7, 1);

    // the bounty ship, wobbling as it flies; split into gold coins once tagged
    if (t > UFO_IN && t < HIT2) {
      const ux = ufoX(t), uy = top + Math.sin(t * 6) * 4 * u;
      const bw2 = BOUNTY[0].length * p, bh2 = BOUNTY.length * p;
      sprite(c, BOUNTY, Math.round(ux - bw2 / 2), Math.round(uy - bh2 / 2), p, '#ff4fa3', Math.floor(t * 8) % 2 ? '#fff0f8' : '#ffd23f');
    }
    burst(HIT2, bountyHitX, top, 30, ['#ffd23f', '#ff4fa3', '#ffffff', '#ffb000'], 13, 1.4);
    // gold coins rain from the bounty and twinkle
    const coins = t - HIT2;
    if (coins > 0 && coins < 1.6) {
      const rr = introRng(23);
      for (let i = 0; i < 9; i++) {
        const vx = (rr() - 0.5) * 220 * u, vy = -(80 + rr() * 140) * u;
        const x = bountyHitX + vx * coins, y = top + vy * coins + 260 * u * coins * coins;
        const spin = Math.abs(Math.sin(coins * 9 + i));
        c.fillStyle = '#ffd23f';
        c.fillRect(Math.round(x - p * spin), Math.round(y - p), Math.max(1, Math.round(2 * p * spin)), 2 * p);
        c.fillStyle = '#fff6c8';
        c.fillRect(Math.round(x - p * spin * 0.4), Math.round(y - p), Math.max(1, Math.round(p * spin * 0.6)), p);
      }
    }
  },
});
