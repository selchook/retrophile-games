// Last Convoy's boot intro (src/core/intro-kit.ts `sceneIntro`): the road out of Northdale at dusk,
// the dark town behind with a few lit windows. The convoy's hazard-yellow truck rolls in with its
// headlights on and a few cute cartoon zombies waddling after it, crashes through a plank
// barricade (planks spinning off in a puff of dust), and races under the green highway sign out
// of town as the dawn glow comes up; the waddlers are left far behind.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { INK, YELLOW, SIGN, css, hazard } from './paint';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const SMASH = 2.2, SIGN_AT = 2.95;

/** The truck's nose (share of the screen width) over time: in, steady, through the barricade, away. */
const KEYS: Array<[number, number]> = [[0.5, -0.05], [SMASH, 0.56], [SIGN_AT, 0.86], [4.2, 1.45]];
function noseAt(t: number, w: number, u: number): number {
  const x = (k: number) => (KEYS[k][1] < 0 ? KEYS[k][1] * w - 120 * u : KEYS[k][1] * w);
  if (t <= KEYS[0][0]) return x(0);
  for (let i = 1; i < KEYS.length; i++) {
    if (t <= KEYS[i][0]) { const p = (t - KEYS[i - 1][0]) / (KEYS[i][0] - KEYS[i - 1][0]); return lerp(x(i - 1), x(i), p * 0.6 + p * p * 0.4); }
  }
  return x(KEYS.length - 1);
}

let townCv: HTMLCanvasElement | null = null;
let townKey = '';
/** The town's skyline against the dusk (roofs, a water tower, lit windows), painted once per size. */
function town(w: number, h: number, u: number, dpr: number, road: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}@${dpr}`;
  if (townCv && townKey === key) return townCv;
  townKey = key;
  townCv = document.createElement('canvas');
  townCv.width = Math.round(w * dpr); townCv.height = Math.round(h * dpr);
  const c = townCv.getContext('2d')!;
  c.scale(dpr, dpr);
  const sky = c.createLinearGradient(0, 0, 0, road);
  sky.addColorStop(0, '#1c1630'); sky.addColorStop(0.55, '#4a2a48'); sky.addColorStop(0.85, '#b4543a'); sky.addColorStop(1, '#e8903a');
  c.fillStyle = sky; c.fillRect(0, 0, w, road);
  const r = introRng(14);
  for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(255,240,220,${0.2 + r() * 0.5})`; c.fillRect(r() * w, r() * road * 0.45, 2 * u, 2 * u); }
  // a pale moon over the town
  const mx = w * 0.3, my = road * 0.28, mr = 38 * u;
  const halo = c.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 3);
  halo.addColorStop(0, 'rgba(255,230,200,0.25)'); halo.addColorStop(1, 'rgba(255,230,200,0)');
  c.fillStyle = halo; c.fillRect(mx - mr * 3, my - mr * 3, mr * 6, mr * 6);
  c.fillStyle = '#f4e6cc'; c.beginPath(); c.arc(mx, my, mr, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(180,160,140,0.45)';
  for (const [dx, dy, rr] of [[-12, -8, 9], [10, 10, 7], [14, -14, 5]]) { c.beginPath(); c.arc(mx + dx * u, my + dy * u, rr * u, 0, Math.PI * 2); c.fill(); }
  // far hills, then the town: blocks of roofs, denser on the left (the town) and thinning to the right
  c.fillStyle = '#3a2a3a';
  c.beginPath(); c.moveTo(0, road);
  for (let x = 0; x <= w + 30 * u; x += 30 * u) c.lineTo(x, road - 40 * u - Math.sin(x / (160 * u)) * 18 * u);
  c.lineTo(w, road); c.closePath(); c.fill();
  for (let x = -10 * u; x < w * 0.62; ) {
    const bw = (50 + r() * 70) * u, bh = (60 + r() * 140) * u * (1 - x / (w * 0.9));
    c.fillStyle = '#1c1a1c'; c.fillRect(x, road - bh, bw, bh);
    if (r() < 0.35) { c.beginPath(); c.moveTo(x - 4 * u, road - bh); c.lineTo(x + bw / 2, road - bh - 26 * u); c.lineTo(x + bw + 4 * u, road - bh); c.closePath(); c.fill(); }
    for (let wy = road - bh + 14 * u; wy < road - 16 * u; wy += 22 * u) for (let wx = x + 10 * u; wx < x + bw - 14 * u; wx += 18 * u) {
      if (r() < 0.82) continue;
      c.fillStyle = r() < 0.7 ? '#ffd27a' : '#ffb04a'; c.fillRect(wx, wy, 8 * u, 10 * u);
    }
    x += bw + r() * 12 * u;
  }
  // a water tower over the roofs
  const tx = w * 0.18, ty = road - 230 * u;
  c.strokeStyle = '#1c1a1c'; c.lineWidth = 5 * u;
  for (const dx of [-30, 30]) { c.beginPath(); c.moveTo(tx + dx * 0.6 * u, ty + 40 * u); c.lineTo(tx + dx * u, road - 120 * u); c.stroke(); }
  c.fillStyle = '#1c1a1c'; c.beginPath(); c.roundRect(tx - 44 * u, ty - 10 * u, 88 * u, 54 * u, 10 * u); c.fill();
  c.beginPath(); c.moveTo(tx - 48 * u, ty - 8 * u); c.lineTo(tx, ty - 40 * u); c.lineTo(tx + 48 * u, ty - 8 * u); c.closePath(); c.fill();
  // the road and the verge under it
  const ground = c.createLinearGradient(0, road, 0, h);
  ground.addColorStop(0, '#2a2622'); ground.addColorStop(1, '#141210');
  c.fillStyle = ground; c.fillRect(0, road, w, h - road);
  c.fillStyle = '#34322e'; c.fillRect(0, road + 10 * u, w, 90 * u);
  c.fillStyle = '#4a4640'; c.fillRect(0, road + 10 * u, w, 4 * u);
  c.fillStyle = '#e8e2c8';
  for (let x = 10 * u; x < w; x += 80 * u) c.fillRect(x, road + 54 * u, 44 * u, 5 * u);
  // the near verge: dry grass tufts, a leaning fence, a knocked-over cone
  const vy = road + 112 * u;
  c.fillStyle = '#3a3626'; c.fillRect(0, vy, w, h - vy);
  for (let i = 0; i < w / (14 * u); i++) {
    const x = r() * w, y = vy + 10 * u + r() * (h - vy), th = (8 + r() * 16) * u;
    c.strokeStyle = r() < 0.5 ? '#5a5a32' : '#6e6a3a'; c.lineWidth = 2 * u;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - 4 * u, y - th); c.moveTo(x, y); c.lineTo(x + 3 * u, y - th * 0.8); c.stroke();
  }
  c.strokeStyle = '#1c1a1c'; c.lineWidth = 4 * u;
  for (let x = 20 * u; x < w * 0.45; x += 60 * u) { c.beginPath(); c.moveTo(x, vy + 70 * u); c.lineTo(x + 6 * u, vy + 10 * u); c.stroke(); }
  c.lineWidth = 2 * u; c.beginPath(); c.moveTo(20 * u, vy + 30 * u); c.lineTo(w * 0.45, vy + 22 * u); c.moveTo(20 * u, vy + 50 * u); c.lineTo(w * 0.45, vy + 44 * u); c.stroke();
  c.save(); c.translate(w * 0.7, vy + 40 * u); c.rotate(1.3);
  c.fillStyle = '#f26a10'; c.beginPath(); c.moveTo(-10 * u, 18 * u); c.lineTo(0, -18 * u); c.lineTo(10 * u, 18 * u); c.closePath(); c.fill();
  c.fillStyle = '#f0f0e8'; c.fillRect(-6 * u, 0, 12 * u, 5 * u);
  c.restore();
  return townCv;
}

/** The truck from the side, nose at (x, ground y): armoured box with a hazard band, cab, big wheels. */
function truck(c: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, bump: number): void {
  c.save();
  c.translate(x, y - bump);
  c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 4 * s;
  // the box and the cab
  c.fillStyle = css(YELLOW);
  c.beginPath(); c.roundRect(-300 * s, -150 * s, 190 * s, 112 * s, 8 * s); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-106 * s, -38 * s); c.lineTo(-106 * s, -128 * s); c.lineTo(-44 * s, -128 * s); c.lineTo(-10 * s, -84 * s); c.lineTo(0, -80 * s); c.lineTo(0, -38 * s); c.closePath(); c.fill(); c.stroke();
  hazard(c, -296 * s, -76 * s, 182 * s, 18 * s, 14 * s);
  c.strokeRect(-296 * s, -76 * s, 182 * s, 18 * s);
  // rivets, a roof rack, the window, a grille plate
  c.fillStyle = '#8a8e94';
  for (let i = 0; i < 8; i++) { c.beginPath(); c.arc((-288 + i * 24) * s, -140 * s, 3 * s, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#4a4e54'; c.fillRect(-290 * s, -164 * s, 170 * s, 8 * s); c.strokeRect(-290 * s, -164 * s, 170 * s, 8 * s);
  c.fillStyle = '#8ad0ff'; c.beginPath(); c.moveTo(-92 * s, -116 * s); c.lineTo(-50 * s, -116 * s); c.lineTo(-24 * s, -86 * s); c.lineTo(-92 * s, -86 * s); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#4a4e54'; c.beginPath(); c.roundRect(-6 * s, -76 * s, 16 * s, 36 * s, 3 * s); c.fill(); c.stroke();
  // the headlight
  c.fillStyle = '#fff4c8'; c.beginPath(); c.arc(-4 * s, -62 * s, 7 * s, 0, Math.PI * 2); c.fill();
  // wheels, turning
  for (const wx of [-250, -62]) {
    c.fillStyle = '#1e1e1e'; c.beginPath(); c.arc(wx * s, -30 * s, 32 * s, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#8a8e94'; c.beginPath(); c.arc(wx * s, -30 * s, 13 * s, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#4a4e54'; c.lineWidth = 3 * s;
    for (let k = 0; k < 3; k++) { const a = t * 14 + (k * Math.PI * 2) / 3; c.beginPath(); c.moveTo(wx * s, -30 * s); c.lineTo(wx * s + Math.cos(a) * 12 * s, -30 * s + Math.sin(a) * 12 * s); c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 4 * s;
  }
  c.restore();
}

/** A cute cartoon zombie from the side, walking right: a round green head with big eyes, arms out. */
function waddler(c: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, shirt: string): void {
  const step = Math.sin(t * 7);
  c.save();
  c.translate(x, y - Math.abs(step) * 4 * s);
  c.rotate(step * 0.08);
  c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 3 * s;
  // legs
  c.fillStyle = '#4a4e6a';
  c.beginPath(); c.roundRect(-10 * s + step * 6 * s, -26 * s, 9 * s, 26 * s, 4 * s); c.fill(); c.stroke();
  c.beginPath(); c.roundRect(2 * s - step * 6 * s, -26 * s, 9 * s, 26 * s, 4 * s); c.fill(); c.stroke();
  // body
  c.fillStyle = shirt; c.beginPath(); c.roundRect(-16 * s, -66 * s, 32 * s, 44 * s, 10 * s); c.fill(); c.stroke();
  // arms reaching forward
  c.strokeStyle = INK; c.lineWidth = 10 * s; c.beginPath(); c.moveTo(4 * s, -56 * s); c.lineTo(30 * s, -54 * s + step * 3 * s); c.stroke();
  c.strokeStyle = '#8fc456'; c.lineWidth = 6 * s; c.beginPath(); c.moveTo(4 * s, -56 * s); c.lineTo(30 * s, -54 * s + step * 3 * s); c.stroke();
  // head
  c.lineWidth = 3 * s; c.strokeStyle = INK;
  c.fillStyle = '#8fc456'; c.beginPath(); c.arc(2 * s, -86 * s, 24 * s, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#ffffff';
  for (const ex of [4, 16]) { c.beginPath(); c.arc(ex * s, -90 * s, 7 * s, 0, Math.PI * 2); c.fill(); c.stroke(); }
  c.fillStyle = INK;
  for (const ex of [6, 18]) { c.beginPath(); c.arc(ex * s, -89 * s, 3 * s, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = '#ff9fb0'; c.beginPath(); c.arc(-8 * s, -78 * s, 4 * s, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(14 * s, -76 * s, 3.5 * s, 0, Math.PI); c.stroke();
  c.restore();
}

export const LAST_CONVOY_INTRO = sceneIntro({
  background: '#14100c',
  dimColor: '12,9,6',
  scene(c, t, w, h, u, kit) {
    const portrait = h > w;
    const road = h * (portrait ? 0.56 : 0.66);
    const shake = t > SMASH && t < SMASH + 0.22 ? Math.sin(t * 90) * 5 * u * (1 - seg(t, SMASH, SMASH + 0.22)) : 0;
    c.save();
    c.translate(shake, 0);
    c.drawImage(town(w, h, u, kit.dpr, road), 0, 0, w, h);
    const s = u * (portrait ? 1.1 : 0.95);
    const laneY = road + 76 * u;

    // the dawn coming up on the right once the convoy is through
    const dawn = E.inOut(seg(t, SIGN_AT - 0.2, SIGN_AT + 1));
    if (dawn > 0) {
      const g = c.createRadialGradient(w * 1.05, road, 20 * u, w * 1.05, road, w * 0.9);
      g.addColorStop(0, `rgba(255,200,110,${0.6 * dawn})`); g.addColorStop(1, 'rgba(255,160,80,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, road + 100 * u);
    }

    // the highway sign gantry out of town: a post at the roadside, the green sign with its arrow
    const sx = w * (portrait ? 0.78 : 0.86);
    c.fillStyle = '#8a8e94'; c.strokeStyle = INK; c.lineWidth = 3 * u;
    c.fillRect(sx + 120 * s, road - 290 * s, 12 * s, 300 * s + 20 * u); c.strokeRect(sx + 120 * s, road - 290 * s, 12 * s, 300 * s + 20 * u);
    c.fillRect(sx - 160 * s, road - 290 * s, 292 * s, 10 * s);
    const lit = t >= SIGN_AT ? 1 - seg(t, SIGN_AT, SIGN_AT + 0.6) : 0;
    c.fillStyle = css(SIGN); c.beginPath(); c.roundRect(sx - 120 * s, road - 370 * s, 220 * s, 96 * s, 10 * s); c.fill();
    c.lineWidth = 4 * s; c.strokeStyle = '#f0f0e8'; c.beginPath(); c.roundRect(sx - 112 * s, road - 362 * s, 204 * s, 80 * s, 6 * s); c.stroke();
    c.lineWidth = 3 * u; c.strokeStyle = INK; c.beginPath(); c.roundRect(sx - 120 * s, road - 370 * s, 220 * s, 96 * s, 10 * s); c.stroke();
    c.save(); c.translate(sx - 10 * s, road - 322 * s); c.rotate(0.6);
    c.fillStyle = '#f0f0e8';
    c.beginPath(); c.moveTo(0, -30 * s); c.lineTo(26 * s, 0); c.lineTo(10 * s, 0); c.lineTo(10 * s, 30 * s); c.lineTo(-10 * s, 30 * s); c.lineTo(-10 * s, 0); c.lineTo(-26 * s, 0); c.closePath(); c.fill();
    c.restore();
    if (lit > 0) {
      c.fillStyle = `rgba(255,255,220,${0.45 * lit})`;
      c.beginPath(); c.roundRect(sx - 130 * s, road - 380 * s, 240 * s, 116 * s, 14 * s); c.fill();
    }

    // the barricade across the road: sawhorses with hazard planks, until the truck goes through
    const bx = w * 0.56 + 10 * s;
    if (t < SMASH) {
      c.strokeStyle = INK; c.lineWidth = 3 * u;
      for (const dx of [-30, 30]) {
        c.strokeStyle = '#6a4a2a'; c.lineWidth = 8 * s;
        c.beginPath(); c.moveTo(bx + dx * s - 16 * s, laneY); c.lineTo(bx + dx * s, laneY - 70 * s); c.lineTo(bx + dx * s + 16 * s, laneY); c.stroke();
      }
      for (const py of [70, 44]) { hazard(c, bx - 60 * s, laneY - py * s - 8 * s, 120 * s, 16 * s, 12 * s); c.strokeStyle = INK; c.lineWidth = 2 * u; c.strokeRect(bx - 60 * s, laneY - py * s - 8 * s, 120 * s, 16 * s); }
    } else {
      // planks spin away in the truck's path, a puff of dust where it was
      const st = t - SMASH;
      const r = introRng(21);
      for (let i = 0; i < 5; i++) {
        const vx = (260 + r() * 380) * s, vy = -(260 + r() * 320) * s, spin = (r() - 0.3) * 16;
        const x = bx + vx * st, y = laneY - 60 * s + vy * st + 900 * s * st * st;
        if (y > h + 40 * u) continue;
        c.save(); c.translate(x, y); c.rotate(spin * st);
        if (i < 3) { hazard(c, -50 * s, -7 * s, 100 * s, 14 * s, 12 * s); c.strokeStyle = INK; c.lineWidth = 2 * u; c.strokeRect(-50 * s, -7 * s, 100 * s, 14 * s); }
        else { c.fillStyle = '#6a4a2a'; c.fillRect(-36 * s, -4 * s, 72 * s, 8 * s); }
        c.restore();
      }
      if (st < 0.8) {
        for (let i = 0; i < 9; i++) {
          const a = Math.PI + r() * Math.PI, v = (60 + r() * 140) * s;
          c.fillStyle = `rgba(200,180,150,${0.7 * (1 - st / 0.8)})`;
          c.beginPath(); c.arc(bx + Math.cos(a) * v * st, laneY - 20 * s + Math.sin(a) * v * st * 0.6, (14 + r() * 16) * s * (0.6 + st), 0, Math.PI * 2); c.fill();
        }
        const f = 1 - seg(t, SMASH, SMASH + 0.2);
        if (f > 0) { c.fillStyle = `rgba(255,240,200,${0.6 * f})`; c.beginPath(); c.arc(bx, laneY - 50 * s, 90 * s * (1.4 - f * 0.4), 0, Math.PI * 2); c.fill(); }
      }
    }

    // the waddlers, slow and far behind (they never catch it)
    const shirts = ['#e8843c', '#8a5ad8', '#3b6fd8', '#c84a4a'];
    for (let i = 0; i < 4; i++) {
      const start = 0.9 + i * 0.45;
      if (t < start) continue;
      const x = -60 * u + (t - start) * (48 + i * 6) * u + (i % 2) * 20 * u;
      waddler(c, x, laneY + (i % 2 ? 14 : -6) * s, s * (i % 2 ? 1 : 0.9), t + i, shirts[i]);
    }

    // the headlight beam, the truck, its exhaust
    const nx = noseAt(t, w, u);
    const bump = t > SMASH && t < SMASH + 0.3 ? Math.sin(seg(t, SMASH, SMASH + 0.3) * Math.PI) * 14 * s : Math.abs(Math.sin(t * 20)) * 1.5 * s;
    const beam = c.createLinearGradient(nx, 0, nx + 320 * s, 0);
    beam.addColorStop(0, 'rgba(255,244,200,0.55)'); beam.addColorStop(1, 'rgba(255,244,200,0)');
    c.fillStyle = beam;
    c.beginPath(); c.moveTo(nx, laneY - 62 * s - bump); c.lineTo(nx + 320 * s, laneY - 120 * s); c.lineTo(nx + 320 * s, laneY + 10 * s); c.closePath(); c.fill();
    const r = introRng(9);
    for (let i = 0; i < 6; i++) {
      const age = (t * 1.6 + i / 6) % 1;
      c.fillStyle = `rgba(90,86,80,${0.5 * (1 - age)})`;
      c.beginPath(); c.arc(nx - 306 * s - age * 90 * s, laneY - 40 * s - age * 50 * s + r() * 6 * s, (8 + age * 18) * s, 0, Math.PI * 2); c.fill();
    }
    truck(c, nx, laneY, s, t, bump);
    // speed streaks once it is through and racing away
    const fast = seg(t, SMASH, SMASH + 0.4);
    if (fast > 0 && nx < w + 400 * s) {
      c.strokeStyle = `rgba(255,240,210,${0.5 * fast})`; c.lineWidth = 3 * u;
      for (let i = 0; i < 4; i++) { const y = laneY - (30 + i * 34) * s; c.beginPath(); c.moveTo(nx - 320 * s - i * 20 * s, y); c.lineTo(nx - 420 * s - i * 30 * s, y); c.stroke(); }
    }
    c.restore();
  },
});
