// Crypt Crawler's boot intro (src/core/intro-kit.ts `sceneIntro`): a torch-lit crypt hall, its
// iron-bound door in a stone arch. The door swings open in a puff of dust, the knight steps in
// with sword and shield, a cute green slime hops up, one slash turns it into a puff of smoke and a
// burst of gold coins that fly to the knight with a sparkle.
import { sceneIntro, introRng, introEase as E, introSeg as seg } from '@core';

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const DOOR = [1.0, 1.45];          // the door swings open
const WALK = [1.3, 2.05];          // the knight walks out to the front
const HOP = [1.55, 2.2];           // the slime hops in
const SLASH = 2.22;                // the sword swing
const POOF = 2.36;                 // the slime bursts
const COINS_IN = [2.6, 2.98];     // the coins fly to the knight

// the stone of the back wall, painted once per size
const walls = new Map<string, HTMLCanvasElement>();
function wallLayer(w: number, wallY: number, u: number): HTMLCanvasElement {
  const key = `${Math.round(w)}|${Math.round(wallY)}|${u.toFixed(3)}`;
  const hit = walls.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w); cv.height = Math.ceil(wallY);
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, wallY);
  g.addColorStop(0, '#16121c'); g.addColorStop(1, '#3a3542');
  c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
  const r = introRng(31);
  const bh = 34 * u, bw = 76 * u;
  for (let row = 0, y = wallY - bh; y > -bh; row++, y -= bh) {
    for (let x = -(row % 2) * bw / 2; x < w; x += bw) {
      const k = 0.75 + r() * 0.35;
      const depth = y / wallY;
      c.fillStyle = `rgba(${Math.round(74 * k)},${Math.round(69 * k)},${Math.round(82 * k)},${0.25 + 0.6 * depth})`;
      c.beginPath(); c.roundRect(x + 2 * u, y + 2 * u, bw - 4 * u, bh - 4 * u, 4 * u); c.fill();
      if (r() < 0.12) {
        c.fillStyle = 'rgba(58,122,74,0.35)';
        c.beginPath(); c.ellipse(x + bw * r(), y + bh * 0.8, 14 * u, 5 * u, 0, 0, Math.PI * 2); c.fill();
      }
    }
  }
  // the floor line's shadow
  const s = c.createLinearGradient(0, wallY - 30 * u, 0, wallY);
  s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,0.5)');
  c.fillStyle = s; c.fillRect(0, wallY - 30 * u, cv.width, 30 * u);
  walls.set(key, cv);
  return cv;
}

/** A wall torch: a bracket, a haft and a flickering flame, with its warm pool of light. */
function torch(c: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, seed: number): void {
  const fl = 1 + 0.12 * Math.sin(t * 17 + seed) + 0.08 * Math.sin(t * 29 + seed * 2);
  const glow = c.createRadialGradient(x, y - 18 * s, 2 * s, x, y - 14 * s, 150 * s * fl);
  glow.addColorStop(0, 'rgba(255,190,90,0.45)'); glow.addColorStop(1, 'rgba(255,140,40,0)');
  c.fillStyle = glow; c.fillRect(x - 160 * s, y - 170 * s, 320 * s, 320 * s);
  c.fillStyle = '#3a3842'; c.fillRect(x - 9 * s, y + 4 * s, 18 * s, 5 * s);
  c.fillStyle = '#5a3418';
  c.beginPath(); c.moveTo(x - 4 * s, y - 8 * s); c.lineTo(x + 4 * s, y - 8 * s); c.lineTo(x + 2.5 * s, y + 22 * s); c.lineTo(x - 2.5 * s, y + 22 * s); c.closePath(); c.fill();
  const f = new Path2D();
  const top = y - 40 * s * fl, sway = Math.sin(t * 9 + seed) * 4 * s;
  f.moveTo(x + sway, top); f.quadraticCurveTo(x + 14 * s, y - 20 * s, x + 7 * s, y - 8 * s); f.lineTo(x - 7 * s, y - 8 * s); f.quadraticCurveTo(x - 14 * s, y - 22 * s, x + sway, top);
  const fg = c.createLinearGradient(0, top, 0, y - 8 * s);
  fg.addColorStop(0, '#ffe680'); fg.addColorStop(0.5, '#ff9a30'); fg.addColorStop(1, '#d84a10');
  c.fillStyle = fg; c.fill(f);
  c.fillStyle = '#fff6c0'; c.beginPath(); c.ellipse(x, y - 17 * s, 3.5 * s, 7 * s, 0, 0, Math.PI * 2); c.fill();
}

/** The knight, facing the camera: steel helm, blue tunic, round shield, sword in the right hand. */
function knight(c: CanvasRenderingContext2D, x: number, y: number, s: number, step: number, swing: number): void {
  c.save();
  c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,0.4)';
  c.beginPath(); c.ellipse(0, 0, 30 * s, 9 * s, 0, 0, Math.PI * 2); c.fill();
  // legs
  const lift = Math.sin(step) * 5 * s;
  c.fillStyle = '#2a2430';
  c.beginPath(); c.roundRect(-14 * s, -24 * s - Math.max(0, lift), 11 * s, 24 * s, 4 * s); c.fill();
  c.beginPath(); c.roundRect(3 * s, -24 * s - Math.max(0, -lift), 11 * s, 24 * s, 4 * s); c.fill();
  const bob = Math.abs(Math.sin(step)) * 3 * s;
  c.translate(0, -bob);
  // the sword arm (behind the body when raised)
  const ang = lerp(0.3, 2.2, swing);
  const sword = () => {
    c.save();
    c.translate(22 * s, -48 * s);
    c.rotate(ang);
    c.fillStyle = '#5a3418'; c.fillRect(-3 * s, -4 * s, 6 * s, 14 * s);
    c.fillStyle = '#c8a040'; c.fillRect(-11 * s, -7 * s, 22 * s, 5 * s);
    const bg = c.createLinearGradient(-4 * s, 0, 4 * s, 0);
    bg.addColorStop(0, '#f4f6ff'); bg.addColorStop(1, '#9aa0b4');
    c.fillStyle = bg;
    c.beginPath(); c.moveTo(-4 * s, -7 * s); c.lineTo(4 * s, -7 * s); c.lineTo(4 * s, -50 * s); c.lineTo(0, -58 * s); c.lineTo(-4 * s, -50 * s); c.closePath(); c.fill();
    c.restore();
  };
  // the tunic and belt
  const tg = c.createLinearGradient(0, -70 * s, 0, -20 * s);
  tg.addColorStop(0, '#4a80d0'); tg.addColorStop(1, '#2a4c8a');
  c.fillStyle = tg;
  c.beginPath(); c.roundRect(-20 * s, -70 * s, 40 * s, 50 * s, 12 * s); c.fill();
  c.fillStyle = '#5a3418'; c.fillRect(-20 * s, -38 * s, 40 * s, 6 * s);
  c.fillStyle = '#e0b040'; c.fillRect(-4 * s, -39 * s, 8 * s, 8 * s);
  // the right hand
  c.fillStyle = '#f0c8a0';
  c.beginPath(); c.arc(22 * s, -46 * s, 6 * s, 0, Math.PI * 2); c.fill();
  // the head and its helm
  c.fillStyle = '#f0c8a0';
  c.beginPath(); c.arc(0, -86 * s, 19 * s, 0, Math.PI * 2); c.fill();
  const hg = c.createLinearGradient(-20 * s, -110 * s, 20 * s, -80 * s);
  hg.addColorStop(0, '#e4e8f0'); hg.addColorStop(1, '#6a7080');
  c.fillStyle = hg;
  c.beginPath(); c.arc(0, -88 * s, 21 * s, Math.PI, 0); c.lineTo(21 * s, -84 * s); c.lineTo(-21 * s, -84 * s); c.closePath(); c.fill();
  c.fillRect(-3 * s, -88 * s, 6 * s, 14 * s);
  c.fillStyle = '#d83a2a';
  c.beginPath(); c.ellipse(0, -112 * s, 5 * s, 9 * s, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#1a1420';
  c.beginPath(); c.arc(-8 * s, -78 * s, 2.6 * s, 0, Math.PI * 2); c.arc(8 * s, -78 * s, 2.6 * s, 0, Math.PI * 2); c.fill();
  // the shield on the left arm
  const sg = c.createRadialGradient(-26 * s, -54 * s, 2 * s, -24 * s, -50 * s, 20 * s);
  sg.addColorStop(0, '#a8603a'); sg.addColorStop(1, '#5a2e1c');
  c.fillStyle = sg;
  c.beginPath(); c.arc(-24 * s, -50 * s, 18 * s, 0, Math.PI * 2); c.fill();
  c.lineWidth = 3.5 * s; c.strokeStyle = '#8a8894'; c.stroke();
  c.fillStyle = '#c8c8d4'; c.beginPath(); c.arc(-24 * s, -50 * s, 4.5 * s, 0, Math.PI * 2); c.fill();
  sword();
  c.restore();
}

/** A cute green slime: a wobbly dome with a shine, two big eyes and a smile. */
function slime(c: CanvasRenderingContext2D, x: number, y: number, s: number, squash: number, flash: number): void {
  c.save();
  c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath(); c.ellipse(0, 0, 30 * s, 8 * s, 0, 0, Math.PI * 2); c.fill();
  c.scale(1 + squash * 0.25, 1 - squash * 0.25);
  const body = new Path2D();
  body.moveTo(-30 * s, 0);
  body.bezierCurveTo(-32 * s, -30 * s, -14 * s, -48 * s, 0, -48 * s);
  body.bezierCurveTo(14 * s, -48 * s, 32 * s, -30 * s, 30 * s, 0);
  body.closePath();
  const g = c.createLinearGradient(0, -48 * s, 0, 0);
  g.addColorStop(0, '#9af06a'); g.addColorStop(1, '#3a9a3a');
  c.fillStyle = g; c.fill(body);
  c.lineWidth = 2.5 * s; c.strokeStyle = '#1e4a1e'; c.stroke(body);
  c.fillStyle = 'rgba(255,255,255,0.55)';
  c.beginPath(); c.ellipse(-12 * s, -34 * s, 6 * s, 4 * s, -0.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath(); c.ellipse(-9 * s, -22 * s, 6 * s, 7.5 * s, 0, 0, Math.PI * 2); c.ellipse(9 * s, -22 * s, 6 * s, 7.5 * s, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#14201a';
  c.beginPath(); c.arc(-11 * s, -21 * s, 3.4 * s, 0, Math.PI * 2); c.arc(7 * s, -21 * s, 3.4 * s, 0, Math.PI * 2); c.fill();
  c.lineWidth = 2 * s; c.strokeStyle = '#1e4a1e';
  c.beginPath(); c.arc(0, -11 * s, 5 * s, 0.2, Math.PI - 0.2); c.stroke();
  if (flash > 0) { c.globalAlpha = flash * 0.6; c.fillStyle = '#ffffff'; c.fill(body); }
  c.restore();
}

export const CRYPT_INTRO = sceneIntro({
  background: '#141019',
  dimColor: '10,7,14',
  scene(c, t, w, h, u) {
    const cx = w / 2;
    const tall = h > w * 1.4;
    const s = u * (tall ? 1.6 : 1.4);
    const wallY = Math.round(tall ? h * 0.36 : h * 0.42);

    // the floor: flagstones in perspective under a warm wash
    const fg = c.createLinearGradient(0, wallY, 0, h);
    fg.addColorStop(0, '#2a2530'); fg.addColorStop(0.5, '#3a3440'); fg.addColorStop(1, '#1c1820');
    c.fillStyle = fg; c.fillRect(-20, wallY, w + 40, h - wallY + 20);
    c.strokeStyle = 'rgba(10,8,14,0.55)'; c.lineWidth = Math.max(1, 2 * u);
    const vy = wallY - (tall ? 500 : 420) * u;
    for (let i = -10; i <= 10; i++) {
      const bx = cx + i * 90 * u;
      c.beginPath(); c.moveTo(cx + (bx - cx) * (wallY - vy) / (h - vy), wallY); c.lineTo(bx, h); c.stroke();
    }
    for (let k = 0, y = wallY; y < h; k++) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
      y += (22 + k * 16) * u;
    }
    // the back wall with the arch and its door
    c.drawImage(wallLayer(w, wallY, u), 0, 0, Math.ceil(w), Math.ceil(wallY));
    const aw = 92 * s, ah = 170 * s, top = wallY - ah;
    const arch = (r: number, extra: number) => {
      const p = new Path2D();
      p.moveTo(cx - r, wallY); p.lineTo(cx - r, top + r * 0.9 - extra); p.arc(cx, top + r * 0.9 - extra, r, Math.PI, 0); p.lineTo(cx + r, wallY); p.closePath();
      return p;
    };
    const outer = arch(aw + 18 * s, 18 * s), inner = arch(aw, 0);
    const ag = c.createLinearGradient(cx - aw, 0, cx + aw, 0);
    ag.addColorStop(0, '#7a7484'); ag.addColorStop(1, '#3a3442');
    c.fillStyle = ag; c.fill(outer);
    c.lineWidth = 3 * s; c.strokeStyle = '#0e0a10'; c.stroke(outer);
    // the doorway: black, a cold blue glow once the door is open
    const open = E.inOut(seg(t, DOOR[0], DOOR[1]));
    c.fillStyle = '#07050a'; c.fill(inner);
    c.save(); c.clip(inner);
    if (open > 0) {
      const dg = c.createRadialGradient(cx, wallY - ah * 0.4, 4 * s, cx, wallY - ah * 0.4, ah);
      dg.addColorStop(0, `rgba(120,150,220,${0.35 * open})`); dg.addColorStop(1, 'rgba(60,80,140,0)');
      c.fillStyle = dg; c.fillRect(cx - aw, top - 20 * s, aw * 2, ah + 20 * s);
    }
    // the two door leaves swing in toward the hinges
    for (const side of [-1, 1]) {
      const lw = aw * (1 - open * 0.82);
      const x0 = side < 0 ? cx - aw : cx + aw - lw;
      const lg = c.createLinearGradient(0, top, 0, wallY);
      lg.addColorStop(0, '#5a2e1c'); lg.addColorStop(1, '#2a140c');
      c.fillStyle = lg; c.fillRect(x0, top - 30 * s, lw, ah + 30 * s);
      c.fillStyle = 'rgba(0,0,0,0.45)';
      for (let k = 1; k < 3; k++) c.fillRect(x0 + lw * k / 3, top - 30 * s, Math.max(1, 2 * s), ah + 30 * s);
      for (const yy of [0.3, 0.75]) {
        const by = top + ah * yy;
        c.fillStyle = '#4a4852'; c.fillRect(x0, by, lw, 10 * s);
        c.fillStyle = '#24222a'; c.fillRect(x0, by + 7 * s, lw, 3 * s);
      }
      if (open < 0.4) {
        c.strokeStyle = '#8a8894'; c.lineWidth = 3 * s;
        c.beginPath(); c.arc(cx + side * 16 * s * (1 - open), wallY - ah * 0.45, 7 * s, 0, Math.PI * 2); c.stroke();
      }
    }
    c.restore();
    c.lineWidth = 3 * s; c.strokeStyle = '#0e0a10'; c.stroke(inner);
    // the keystone's voussoir lines
    c.strokeStyle = 'rgba(14,10,16,0.6)'; c.lineWidth = 2 * s;
    for (let i = 1; i < 8; i++) {
      const a = Math.PI + (i / 8) * Math.PI, ry = top + aw * 0.9;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * aw, ry + Math.sin(a) * aw); c.lineTo(cx + Math.cos(a) * (aw + 18 * s), ry - 18 * s + Math.sin(a) * (aw + 18 * s)); c.stroke();
    }
    // the torches either side of the arch
    const tx = Math.min(w * 0.38, 300 * s);
    torch(c, cx - tx, wallY - 110 * s, s, t, 1);
    torch(c, cx + tx, wallY - 110 * s, s, t, 4);

    // dust kicked up by the door
    const d = t - DOOR[0] - 0.2;
    if (d > 0 && d < 1.2) {
      const r = introRng(11);
      for (let i = 0; i < 14; i++) {
        const side = i % 2 ? 1 : -1, v = (30 + r() * 90) * s;
        const x = cx + side * (aw * 0.6 + v * d), y = wallY - r() * 10 * s - 30 * s * d;
        c.fillStyle = `rgba(200,190,175,${0.35 * (1 - d / 1.2)})`;
        c.beginPath(); c.arc(x, y, (8 + 16 * d) * s * (0.6 + r() * 0.6), 0, Math.PI * 2); c.fill();
      }
    }

    // the knight steps out of the doorway to the front of the hall
    const heroY = tall ? h * 0.62 : h * 0.68;
    const wk = seg(t, WALK[0], WALK[1]);
    const hk = E.out(wk);
    const hy = lerp(wallY + 4 * s, heroY, hk);
    const hs = s * lerp(0.62, 1.05, hk);
    const hx = cx - (tall ? 60 : 90) * s * hk;
    const swing = t < SLASH ? 0 : E.out(seg(t, SLASH, SLASH + 0.14)) * (1 - E.inOut(seg(t, SLASH + 0.55, SLASH + 0.95)) * 0.85);
    // the slime hops in from the right in three bounces, then bursts
    const slimeX0 = w + 60 * s, slimeX1 = cx + (tall ? 75 : 70) * s;
    const hp = seg(t, HOP[0], HOP[1]);
    const sx = lerp(slimeX0, slimeX1, hp);
    const hopN = hp * 3, hopF = hopN - Math.floor(hopN);
    const sy = heroY - (hp < 1 ? Math.sin(hopF * Math.PI) * 50 * s : 0);
    const landed = hp >= 1 ? Math.max(0, 1 - (t - HOP[1]) * 6) : (hopF < 0.15 || hopF > 0.85 ? 0.6 : 0);
    const flash = seg(t, SLASH + 0.06, SLASH + 0.1) * (1 - seg(t, POOF - 0.02, POOF));
    if (t > WALK[0] - 0.05) {
      if (wk > 0 && t < POOF && t > HOP[0]) slime(c, sx, sy, s, landed + (t > SLASH ? 0.5 : 0), flash);
      knight(c, hx, hy, hs, wk < 1 ? wk * 14 : 0, swing);
    }
    // the slash: a crescent of light sweeping past the knight's sword side
    const sl = seg(t, SLASH, SLASH + 0.22);
    if (sl > 0 && sl < 1) {
      c.save();
      c.translate(hx + 36 * s, heroY - 52 * s);
      const a0 = -0.6 + sl * 1.7;
      c.globalAlpha = 1 - sl * sl;
      c.fillStyle = '#fff2c0';
      c.beginPath();
      c.arc(0, 0, 138 * s, a0 - 1.0, a0);
      c.arc(8 * s, -3 * s, 104 * s, a0, a0 - 1.0, true);
      c.closePath(); c.fill();
      c.restore();
    }
    // the poof: soft smoke puffs and a star burst
    const pf = t - POOF;
    if (pf > 0 && pf < 0.9) {
      const r = introRng(5);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + r(), v = (40 + r() * 50) * s;
        c.fillStyle = `rgba(214,240,200,${0.55 * (1 - pf / 0.9)})`;
        c.beginPath(); c.arc(slimeX1 + Math.cos(a) * v * pf * 1.6, heroY - 26 * s + Math.sin(a) * v * pf - 20 * s * pf, (9 + 12 * pf) * s, 0, Math.PI * 2); c.fill();
      }
      if (pf < 0.18) {
        c.fillStyle = `rgba(255,255,255,${1 - pf / 0.18})`;
        c.beginPath(); c.arc(slimeX1, heroY - 26 * s, 50 * s * (0.5 + pf * 4), 0, Math.PI * 2); c.fill();
      }
    }
    // the coins: burst up from the slime, bounce, then fly to the knight
    const cr = introRng(19);
    for (let i = 0; i < 7; i++) {
      const vx = (cr() - 0.3) * 160 * s, vy = -(160 + cr() * 140) * s;
      const f = t - POOF;
      if (f < 0) continue;
      const fly = E.inOut(seg(t, COINS_IN[0] + i * 0.04, COINS_IN[1] + i * 0.04));
      if (fly >= 1) continue;
      const ft = Math.min(f, 0.42);
      const px = slimeX1 + vx * ft, py = heroY - 26 * s + vy * ft + 900 * s * ft * ft * 0.5;
      const x = lerp(px, hx, fly), y = lerp(Math.min(py, heroY - 6 * s), hy - 60 * hs, fly) - Math.sin(fly * Math.PI) * 50 * s;
      const spin = Math.abs(Math.cos(t * 10 + i));
      c.fillStyle = '#8a5a10';
      c.beginPath(); c.ellipse(x, y, 10 * s * spin + 1, 10 * s, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffd040';
      c.beginPath(); c.ellipse(x, y - 1 * s, 8 * s * spin + 0.5, 8 * s, 0, 0, Math.PI * 2); c.fill();
    }
    // the sparkle as the coins land on the knight
    const sp = seg(t, COINS_IN[1] - 0.05, COINS_IN[1] + 0.45);
    if (sp > 0 && sp < 1) {
      c.save();
      c.translate(hx, hy - 60 * hs);
      c.fillStyle = `rgba(255,230,140,${1 - sp})`;
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 4 + (i % 2 ? 0 : Math.PI / 4));
        const L = (30 + 60 * sp) * s;
        c.beginPath(); c.moveTo(0, -L); c.lineTo(4 * s, 0); c.lineTo(0, L); c.lineTo(-4 * s, 0); c.closePath(); c.fill();
      }
      c.restore();
    }
    // floating dust in the torchlight
    const dr = introRng(3);
    for (let i = 0; i < 30; i++) {
      const x = (dr() * w + t * 8 * u * (dr() - 0.5)) % w, y = dr() * h * 0.8 + Math.sin(t * 0.8 + i) * 10 * u;
      c.fillStyle = `rgba(255,220,170,${0.15 + 0.2 * dr()})`;
      c.fillRect(x, y, 2 * u, 2 * u);
    }
    // a vignette pulls the eye to the middle
    const vg = c.createRadialGradient(cx, h * 0.5, Math.min(w, h) * 0.3, cx, h * 0.5, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)');
    c.fillStyle = vg; c.fillRect(0, 0, w, h);
  },
});
