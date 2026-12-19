// Monster Roundup's boot intro (src/core/intro-kit.ts `sceneIntro`): the station's containment lab,
// white floor tiles lit green under a dark wall of consoles. A cute green monster hops about; the
// blue mech charges its arm and stuns it dizzy (stars round its head), tows it on a teal tractor
// beam into the glowing ring of a containment pod, and the pod swallows it with a flash and a gold
// star. Drawn with the game's own painters (paint.ts), nothing loaded.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';
import { INK, ORANGE, GLOW, css, blobFace, mechHead, pod, star } from './paint';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const CHARGE = 1.35, STUN = 1.78, HIT = 1.88, TOW = 2.15, BANK = 2.88;

let roomCv: HTMLCanvasElement | null = null;
let roomKey = '';
/** The lab: the console wall and the tiled floor in perspective, painted once per size. */
function room(w: number, h: number, u: number, dpr: number, y0: number): HTMLCanvasElement {
  const key = `${Math.round(w)}x${Math.round(h)}@${dpr}`;
  if (roomCv && roomKey === key) return roomCv;
  roomKey = key;
  roomCv = document.createElement('canvas');
  roomCv.width = Math.round(w * dpr); roomCv.height = Math.round(h * dpr);
  const c = roomCv.getContext('2d')!;
  c.scale(dpr, dpr);
  // the wall: dark navy with a row of white consoles, their screens and status lights green
  const wall = c.createLinearGradient(0, 0, 0, y0);
  wall.addColorStop(0, '#0a1020'); wall.addColorStop(1, '#16213a');
  c.fillStyle = wall; c.fillRect(0, 0, w, y0);
  // a long window onto space: stars and a ringed planet beyond the glass
  const wy = y0 * 0.12, wh = y0 - 58 * u - wy - 26 * u;
  if (wh > 40 * u) {
    const win = new Path2D(); win.roundRect(30 * u, wy, w - 60 * u, wh, 18 * u);
    c.fillStyle = '#050812'; c.fill(win);
    c.save(); c.clip(win);
    const r0 = introRng(4);
    for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(220,235,255,${0.3 + r0() * 0.6})`; const z = (1 + r0() * 2) * u; c.fillRect(30 * u + r0() * (w - 60 * u), wy + r0() * wh, z, z); }
    const px = w * 0.78, py = wy + wh * 0.62, pr = Math.min(wh * 0.42, 90 * u);
    const pg = c.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
    pg.addColorStop(0, '#ffb86a'); pg.addColorStop(1, '#8a3a5a');
    c.fillStyle = pg; c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,220,170,0.7)'; c.lineWidth = 5 * u;
    c.beginPath(); c.ellipse(px, py, pr * 1.7, pr * 0.35, -0.25, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.06)';
    c.beginPath(); c.moveTo(w * 0.2, wy); c.lineTo(w * 0.3, wy); c.lineTo(w * 0.22, wy + wh); c.lineTo(w * 0.12, wy + wh); c.closePath(); c.fill();
    c.restore();
    c.lineWidth = 10 * u; c.strokeStyle = '#e8edf3'; c.stroke(win);
    c.lineWidth = 3 * u; c.strokeStyle = '#8a96a8'; c.stroke(win);
  }
  const cw = 120 * u, ch = 58 * u;
  for (let x = 20 * u; x < w; x += cw + 40 * u) {
    const y = y0 - ch - 6 * u;
    c.fillStyle = '#e8edf3'; c.beginPath(); c.roundRect(x, y, cw, ch, 8 * u); c.fill();
    c.fillStyle = '#8a96a8'; c.fillRect(x, y + ch - 10 * u, cw, 10 * u);
    c.fillStyle = '#0e3a2a'; c.beginPath(); c.roundRect(x + 12 * u, y + 10 * u, cw - 24 * u, 22 * u, 4 * u); c.fill();
    c.fillStyle = '#37b864'; c.fillRect(x + 18 * u, y + 18 * u, (cw - 36 * u) * 0.6, 4 * u);
    c.fillStyle = '#3ae0c8'; c.beginPath(); c.arc(x + cw - 18 * u, y + 40 * u, 4 * u, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = css(ORANGE); c.fillRect(0, y0 - 6 * u, w, 6 * u);
  // the floor: pale tiles in perspective with green inlays
  const fl = c.createLinearGradient(0, y0, 0, h);
  fl.addColorStop(0, '#b4c2bf'); fl.addColorStop(1, '#e6eeeb');
  c.fillStyle = fl; c.fillRect(0, y0, w, h - y0);
  const rows = 9, cols = 14, cx = w / 2;
  const yk = (k: number) => y0 + (h - y0) * Math.pow(k / rows, 1.5);
  const xk = (i: number, y: number) => { const sp = lerp(0.45, 1.2, (y - y0) / (h - y0)); return cx + (i - cols / 2) * (w / cols) * sp * 1.1; };
  const r = introRng(8);
  for (let k = 0; k < rows; k++) for (let i = 0; i < cols; i++) {
    if (r() > 0.1) continue;
    const ya = yk(k), yb = yk(k + 1);
    c.fillStyle = 'rgba(55,184,100,0.35)';
    c.beginPath(); c.moveTo(xk(i, ya), ya); c.lineTo(xk(i + 1, ya), ya); c.lineTo(xk(i + 1, yb), yb); c.lineTo(xk(i, yb), yb); c.closePath(); c.fill();
  }
  c.strokeStyle = 'rgba(70,90,100,0.45)'; c.lineWidth = 2 * u;
  for (let k = 1; k <= rows; k++) { const y = yk(k); c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  for (let i = -6; i <= cols + 6; i++) { c.beginPath(); c.moveTo(xk(i, y0), y0); c.lineTo(xk(i, h), h); c.stroke(); }
  return roomCv;
}

/** The mech, facing right, its feet at (x, y): legs, an enamel body with the orange band, the arm cannon aimed by `aim`. */
function mech(c: CanvasRenderingContext2D, x: number, y: number, s: number, aim: number, glow: number, bob: number): [number, number] {
  c.save();
  c.translate(x, y + bob);
  c.lineJoin = 'round'; c.lineWidth = 4 * s; c.strokeStyle = INK;
  // shadow
  c.fillStyle = 'rgba(20,30,40,0.25)'; c.beginPath(); c.ellipse(0, -bob, 70 * s, 16 * s, 0, 0, Math.PI * 2); c.fill();
  // legs
  for (const lx of [-30, 22]) {
    c.fillStyle = '#6a7282'; c.beginPath(); c.roundRect((lx - 4) * s, -70 * s, 22 * s, 64 * s, 8 * s); c.fill(); c.stroke();
    c.fillStyle = '#3a4252'; c.beginPath(); c.roundRect((lx - 12) * s, -14 * s, 38 * s, 16 * s, 6 * s); c.fill(); c.stroke();
  }
  // body
  const g = c.createLinearGradient(0, -150 * s, 0, -60 * s);
  g.addColorStop(0, '#8ad0f5'); g.addColorStop(1, '#2a78b8');
  c.fillStyle = g; c.beginPath(); c.roundRect(-58 * s, -150 * s, 116 * s, 88 * s, 22 * s); c.fill(); c.stroke();
  c.fillStyle = css(ORANGE); c.fillRect(-56 * s, -92 * s, 112 * s, 10 * s);
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.roundRect(-46 * s, -144 * s, 70 * s, 14 * s, 7 * s); c.fill();
  // the far arm, resting
  c.fillStyle = '#6a7282'; c.beginPath(); c.roundRect(-78 * s, -136 * s, 24 * s, 56 * s, 10 * s); c.fill(); c.stroke();
  // the head
  mechHead(c, 0, -178 * s, 40 * s, 0x4ab0e8);
  // the cannon arm, aimed
  c.save();
  c.translate(48 * s, -122 * s); c.rotate(aim);
  c.fillStyle = '#8a96a8'; c.beginPath(); c.roundRect(-8 * s, -14 * s, 78 * s, 28 * s, 12 * s); c.fill(); c.stroke();
  c.fillStyle = '#3a4252'; c.beginPath(); c.roundRect(62 * s, -17 * s, 22 * s, 34 * s, 6 * s); c.fill(); c.stroke();
  if (glow > 0) {
    const gl = c.createRadialGradient(88 * s, 0, 2 * s, 88 * s, 0, 40 * s * glow);
    gl.addColorStop(0, `rgba(255,250,200,${0.95 * glow})`); gl.addColorStop(0.4, `rgba(255,210,60,${0.6 * glow})`); gl.addColorStop(1, 'rgba(255,210,60,0)');
    c.fillStyle = gl; c.beginPath(); c.arc(88 * s, 0, 40 * s * glow, 0, Math.PI * 2); c.fill();
  }
  c.restore();
  c.restore();
  // where the cannon's muzzle is, for the beams
  return [x + 48 * s + Math.cos(aim) * 88 * s, y + bob - 122 * s + Math.sin(aim) * 88 * s];
}

export const MONSTER_ROUNDUP_INTRO = sceneIntro({
  background: '#0a1020',
  dimColor: '6,10,20',
  scene(c, t, w, h, u, kit) {
    const portrait = h > w;
    const y0 = h * (portrait ? 0.3 : 0.34);
    c.drawImage(room(w, h, u, kit.dpr, y0), 0, 0, w, h);
    const s = u * (portrait ? 1.05 : 1.2);

    // the stage: mech on the left, the monster in the middle, the pod on the right
    const MX = w * (portrait ? 0.24 : 0.25), MY = h * (portrait ? 0.62 : 0.8);
    const PX = w * (portrait ? 0.74 : 0.77), PY = h * (portrait ? 0.5 : 0.56);
    const M0X = w * (portrait ? 0.62 : 0.53), M0Y = h * (portrait ? 0.7 : 0.72);
    const R = 52 * s;

    // the pod's floor ring: glowing teal, flaring when a monster is banked
    const flare = t >= BANK ? 1 - seg(t, BANK, BANK + 0.6) : 0;
    const pulse = 0.5 + 0.25 * Math.sin(t * 5) + flare;
    c.lineWidth = (8 + 10 * flare) * s;
    c.strokeStyle = css(GLOW, Math.min(1, 0.45 + 0.4 * pulse));
    c.beginPath(); c.ellipse(PX, PY + 70 * s, (110 + 30 * flare) * s, (34 + 10 * flare) * s, 0, 0, Math.PI * 2); c.stroke();
    c.fillStyle = css(GLOW, 0.12 + 0.2 * flare);
    c.beginPath(); c.ellipse(PX, PY + 70 * s, 104 * s, 30 * s, 0, 0, Math.PI * 2); c.fill();
    pod(c, PX, PY, 80 * s, t >= BANK ? 0x7af0d8 : GLOW);
    if (flare > 0) {
      c.fillStyle = `rgba(200,255,245,${0.7 * flare})`;
      c.beginPath(); c.ellipse(PX, PY, 70 * s * (1 + (1 - flare)), 90 * s * (1 + (1 - flare)), 0, 0, Math.PI * 2); c.fill();
    }

    // the monster: hops about, gets stunned (dizzy, stars round its head), floats along the beam, is banked
    let mx = M0X, my = M0Y, scale = 1, dizzy = false;
    if (t < HIT) {
      const hopT = t * 2.4;
      mx = M0X + Math.sin(t * 1.3) * 40 * s;
      my = M0Y - Math.abs(Math.sin(hopT * Math.PI)) * 34 * s;
    } else if (t < TOW) {
      dizzy = true;
      mx = M0X + Math.sin(1.3 * HIT) * 40 * s + Math.sin(t * 30) * 4 * s * (1 - seg(t, HIT, TOW));
    } else {
      dizzy = true;
      const p = E.inOut(seg(t, TOW, BANK));
      const sx = M0X + Math.sin(1.3 * HIT) * 40 * s;
      mx = lerp(sx, PX, p); my = lerp(M0Y, PY + 20 * s, p) - Math.sin(p * Math.PI) * 70 * s;
      scale = 1 - 0.25 * p - 0.75 * seg(t, BANK - 0.08, BANK + 0.06);
    }
    // the mech: idles, charges its arm, fires; it aims at the monster and follows it on the tow
    const aim = Math.atan2(my - 20 * s - (MY - 122 * s), mx - (MX + 48 * s));
    const charge = t < STUN ? E.out(seg(t, CHARGE, STUN)) : Math.max(0, 1 - seg(t, STUN, STUN + 0.15));
    const kick = t >= STUN && t < STUN + 0.12 ? -6 * s : 0;
    const [gx, gy] = mech(c, MX + kick, MY, s, Math.max(-0.6, Math.min(0.5, aim)), charge, Math.sin(t * 3) * 3 * s + (t > BANK + 0.1 ? -Math.abs(Math.sin(seg(t, BANK + 0.1, BANK + 0.7) * Math.PI * 2)) * 14 * s : 0));

    // the tractor beam: a teal band with rings running along it
    if (t >= TOW - 0.05 && t < BANK) {
      const a = Math.min(1, seg(t, TOW - 0.05, TOW + 0.1)) * (1 - seg(t, BANK - 0.1, BANK));
      const ang = Math.atan2(my - gy, mx - gx), len = Math.hypot(mx - gx, my - gy);
      c.save();
      c.translate(gx, gy); c.rotate(ang);
      const bw = 26 * s;
      const band = c.createLinearGradient(0, -bw, 0, bw);
      band.addColorStop(0, css(GLOW, 0)); band.addColorStop(0.5, css(GLOW, 0.55 * a)); band.addColorStop(1, css(GLOW, 0));
      c.fillStyle = band; c.beginPath(); c.moveTo(0, -bw * 0.4); c.lineTo(len, -bw); c.lineTo(len, bw); c.lineTo(0, bw * 0.4); c.closePath(); c.fill();
      c.strokeStyle = `rgba(220,255,250,${0.8 * a})`; c.lineWidth = 3 * s;
      for (let i = 0; i < 5; i++) {
        const d = ((t * 2.2 + i / 5) % 1) * len, rr = lerp(0.4, 1, d / len) * bw * 0.8;
        c.beginPath(); c.ellipse(d, 0, rr * 0.3, rr, 0, 0, Math.PI * 2); c.stroke();
      }
      c.restore();
    }
    // the stun bolt: a hot yellow streak from the muzzle to the monster, then a flash on it
    if (t >= STUN && t < HIT + 0.08) {
      const p = seg(t, STUN, HIT);
      const hx = lerp(gx, mx, p), hy = lerp(gy, my, p);
      const tx = lerp(gx, mx, Math.max(0, p - 0.4)), ty = lerp(gy, my, Math.max(0, p - 0.4));
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(255,210,60,0.55)'; c.lineWidth = 22 * s; c.beginPath(); c.moveTo(tx, ty); c.lineTo(hx, hy); c.stroke();
      c.strokeStyle = '#fffbe0'; c.lineWidth = 9 * s; c.beginPath(); c.moveTo(tx, ty); c.lineTo(hx, hy); c.stroke();
    }
    const fl = t >= HIT ? 1 - seg(t, HIT, HIT + 0.3) : 0;
    if (fl > 0) {
      c.fillStyle = `rgba(255,240,170,${0.85 * fl})`;
      c.beginPath(); c.arc(mx, my - 10 * s, R * (1.6 - fl * 0.6), 0, Math.PI * 2); c.fill();
    }
    if (scale > 0.02) {
      // its shadow, its feet, its body
      c.fillStyle = 'rgba(20,30,40,0.22)';
      const sy = t < TOW ? M0Y + R * 0.9 : my + R * 0.9 + Math.sin(seg(t, TOW, BANK) * Math.PI) * 70 * s;
      c.beginPath(); c.ellipse(mx, sy, R * 0.9 * scale, R * 0.25 * scale, 0, 0, Math.PI * 2); c.fill();
      c.save();
      c.translate(mx, my);
      const squash = t < HIT ? 1 + 0.08 * Math.cos(t * 2.4 * Math.PI * 2) : 1;
      c.scale(scale / squash, scale * squash);
      c.rotate(dizzy ? Math.sin(t * 9) * 0.12 : 0);
      c.fillStyle = '#2f8a3a'; c.strokeStyle = INK; c.lineWidth = 4 * s;
      for (const fx of [-0.45, 0.45]) { c.beginPath(); c.ellipse(fx * R, R * 0.85, R * 0.28, R * 0.16, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }
      blobFace(c, 0, 0, R, 0x5ad66a, dizzy);
      c.restore();
      // dizzy stars circling over its head
      if (dizzy) {
        for (let i = 0; i < 3; i++) {
          const a = t * 6 + (i * Math.PI * 2) / 3;
          star(c, mx + Math.cos(a) * R * 0.8 * scale, my - R * 1.15 * scale + Math.sin(a) * R * 0.22 * scale, 11 * s * scale);
        }
      }
    }
    // the bank's payoff: a gold star rising out of the pod with sparkles
    const bs = t - BANK;
    if (bs > 0 && bs < 1.6) {
      const p = E.outBack(Math.min(1, bs / 0.45));
      star(c, PX, PY - 110 * s - 40 * s * E.out(Math.min(1, bs / 0.8)), 28 * s * p);
      const r = introRng(5);
      c.fillStyle = '#fff3b0';
      for (let i = 0; i < 12; i++) {
        const a = r() * Math.PI * 2, d = (60 + r() * 120) * s * E.out(Math.min(1, bs / 0.6)), z = 7 * s * Math.max(0, 1 - bs / 0.9);
        const x = PX + Math.cos(a) * d, y = PY - 40 * s + Math.sin(a) * d;
        c.beginPath(); c.moveTo(x, y - z); c.lineTo(x + z * 0.35, y); c.lineTo(x, y + z); c.lineTo(x - z * 0.35, y); c.closePath(); c.fill();
      }
    }
    // a second monster peeks in from the edge later (more to catch)
    const peek = E.out(seg(t, 3.5, 4.3));
    if (peek > 0) {
      const px = portrait ? w + 40 * s - 110 * s * peek : w + 40 * s - 140 * s * peek;
      blobFace(c, px, h * (portrait ? 0.4 : 0.5) - Math.abs(Math.sin(t * 5)) * 10 * s, 40 * s, 0x8a5ad8);
    }
  },
});
