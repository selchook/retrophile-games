import Phaser from 'phaser';

// Sumo Push's dohyo, shared by the Play scene and the menu's live backdrop (main.ts): the ring's
// geometry, the wrestlers' and hall's textures, the ring's drawing, the wrestlers' movement and
// contact and the rival's AI. It is the code the Play scene used, moved here unchanged (the Play
// scene adds its sounds and effects round it), so the menu's bout plays by the game's own rules.

// Dohyo (720 x 1280 world)
export const CX = 360, CY = 700;
export const R0 = 300, RMIN = 150;
export const WR = 44;                              // wrestler radius
export const ACC = 2100, MAXV = 330, DAMP = 4.2;
export const DASH_V = 980, DASH_T = 0.22, DASH_CD = 1.5;
export const RED = 0xec3013, BLUE = 0x3e9bff;

/** A wrestler's body: position, velocity, facing, dash and cooldown timers, out of the ring. */
export interface Body {
  x: number; y: number; vx: number; vy: number; face: number;
  dashT: number; cd: number; out: boolean;
}
export interface In { x: number; y: number; dash: boolean }

export function makeSumoTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('sm-red')) return;
  const make = (key: string, belt: number, beltDark: number) => {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    const c = 64;
    // drawn facing +x (right)
    g.fillStyle(0x000000, 0.25).fillEllipse(c + 4, c + 6, 84, 104);
    // sagari (belt tassels) at the back
    g.fillStyle(beltDark, 1);
    for (const dy of [-22, -8, 6, 20]) g.fillRect(c - 50, c + dy - 3, 14, 6);
    // body
    g.fillStyle(0xc98a5e, 1).fillEllipse(c, c, 82, 102);
    g.fillStyle(0xf0bf94, 1).fillEllipse(c + 2, c - 2, 72, 92);
    g.fillStyle(0xffd9b8, 0.7).fillEllipse(c + 8, c - 12, 34, 40);
    // mawashi band round the waist
    g.lineStyle(9, belt, 1).strokeEllipse(c, c, 80, 100);
    g.lineStyle(3, beltDark, 1).strokeEllipse(c, c, 88, 108);
    // arms reaching forward
    for (const s of [-1, 1]) {
      g.fillStyle(0xc98a5e, 1).fillEllipse(c + 26, c + s * 34, 40, 24);
      g.fillStyle(0xf0bf94, 1).fillEllipse(c + 28, c + s * 33, 34, 18);
      g.fillStyle(0xc98a5e, 1).fillCircle(c + 46, c + s * 30, 11);
      g.fillStyle(0xf4c8a0, 1).fillCircle(c + 46, c + s * 30, 8);
    }
    // head with hair and topknot
    g.fillStyle(0xc98a5e, 1).fillCircle(c + 7, c, 22);
    g.fillStyle(0xf0bf94, 1).fillCircle(c + 8, c, 19);
    g.fillStyle(0x1a1210, 1).fillCircle(c - 1, c, 21);
    g.fillStyle(0x3a2a24, 1).fillCircle(c - 5, c - 6, 7);
    // chonmage topknot folded forward over the crown
    g.fillStyle(0x0a0606, 1).fillEllipse(c + 4, c, 22, 10);
    g.fillStyle(0xffffff, 0.8).fillRect(c - 6, c - 5, 3, 10);
    g.fillStyle(0x5a4a44, 1).fillEllipse(c + 8, c - 2, 9, 3);
    g.generateTexture(key, 128, 128);
    g.destroy();
  };
  make('sm-red', RED, 0x7a1006);
  make('sm-blue', BLUE, 0x0b3c78);
  // the platform (static): clay square with straw bales round the edge
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const S = 720;
  g.fillStyle(0x000000, 0.5).fillRect(12, 18, S - 16, S - 16);
  g.fillStyle(0x9a6a3c, 1).fillRect(4, 4, S - 8, S - 8);
  g.fillStyle(0xb07a46, 1).fillRect(18, 18, S - 36, S - 36);
  for (let k = 0; k < 40; k++) {
    g.fillStyle(k % 2 ? 0xa87242 : 0xb8824c, 0.5).fillRect(18, 18 + k * ((S - 36) / 40), S - 36, 8);
  }
  g.lineStyle(10, 0x6a4422, 1).strokeRect(8, 8, S - 16, S - 16);
  g.generateTexture('sm-plat', S, S);
  // dust puff
  g.clear();
  g.fillStyle(0xe0c090, 1).fillCircle(8, 8, 8);
  g.generateTexture('sm-dust', 16, 16);
  // the crowd round the hall
  g.clear();
  for (let k = 0; k < 170; k++) {
    const a = Math.random() * Math.PI * 2, r = 400 + Math.random() * 260;
    const x = CX + Math.cos(a) * r, y = CY + Math.sin(a) * r * 1.1;
    if (y < 230 || y > 1270) continue;
    g.fillStyle([0x3a2a40, 0x4a3450, 0x2e2238][k % 3], 1).fillCircle(x, y, 10 + Math.random() * 6);
    g.fillStyle(0x6a5070, 0.6).fillCircle(x - 2, y - 3, 4);
  }
  g.generateTexture('sm-hall', 720, 1280);
  g.destroy();
}

/** The ring at radius r: clay, the straw rope (blinking while it shrinks) and the start lines. */
export function drawDohyo(g: Phaser.GameObjects.Graphics, r: number, now: number): void {
  g.clear();
  // the old ring area outside the rope turns dark
  if (r < R0) g.fillStyle(0x5a3a22, 0.75).fillCircle(CX, CY, R0 + 14);
  g.fillStyle(0xe6cf9a, 1).fillCircle(CX, CY, r);
  g.fillStyle(0xd8bd84, 1).fillCircle(CX, CY, r * 0.82);
  g.fillStyle(0xe2c991, 1).fillCircle(CX, CY, r * 0.62);
  // straw rope
  const warn = r < R0 && Math.floor(now / 250) % 2 === 0 && r > RMIN;
  g.lineStyle(20, 0x6a4a1c, 1).strokeCircle(CX, CY, r + 8);
  g.lineStyle(13, warn ? 0xffe27a : 0xcdb060, 1).strokeCircle(CX, CY, r + 8);
  // shikiri-sen start lines
  g.fillStyle(0xffffff, 0.9).fillRect(CX - 36, CY - 52, 72, 8).fillRect(CX - 36, CY + 44, 72, 8);
}

/**
 * One movement sub-step of a wrestler: a dash (when asked for and charged), acceleration towards
 * the input, damping, turning. Returns where and which way it dashed (for the effects), else null.
 */
export function driveBody(w: Body, inp: In, h: number): { x: number; y: number; dx: number; dy: number } | null {
  if (w.out) return null;
  let dash: { x: number; y: number; dx: number; dy: number } | null = null;
  const len = Math.hypot(inp.x, inp.y);
  if (inp.dash && w.cd <= 0) {
    const dx = len > 0.2 ? inp.x / len : Math.cos(w.face), dy = len > 0.2 ? inp.y / len : Math.sin(w.face);
    w.vx = dx * DASH_V; w.vy = dy * DASH_V; w.dashT = DASH_T; w.cd = DASH_CD; w.face = Math.atan2(dy, dx);
    dash = { x: w.x, y: w.y, dx, dy };
  }
  if (w.dashT <= 0 && len > 0.05) {
    const k = Math.min(1, len);
    w.vx += (inp.x / len) * k * ACC * h; w.vy += (inp.y / len) * k * ACC * h;
    const sp = Math.hypot(w.vx, w.vy), max = MAXV * (0.75 + 0.25 * k);
    if (sp > max) { const f = Math.max(max / sp, Math.exp(-8 * h)); w.vx *= f; w.vy *= f; }
  }
  const damp = Math.exp(-(w.dashT > 0 ? 1 : DAMP) * h);
  w.vx *= damp; w.vy *= damp;
  w.x += w.vx * h; w.y += w.vy * h;
  if (len > 0.2) w.face = turn(w.face, Math.atan2(inp.y, inp.x), 9 * h);
  w.dashT = Math.max(0, w.dashT - h);
  w.cd = Math.max(0, w.cd - h);
  return dash;
}

/**
 * Circle contact between the two wrestlers; a dashing wrestler is heavier and shoves harder.
 * Returns the contact point and closing speed when they pushed into each other, else null.
 */
export function collideBodies(a: Body, b: Body): { x: number; y: number; vn: number } | null {
  if (a.out || b.out) return null;
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, min = WR * 2;
  if (d >= min) return null;
  const nx = dx / d, ny = dy / d;
  const ma = a.dashT > 0 ? 2.6 : 1, mb = b.dashT > 0 ? 2.6 : 1;
  const over = min - d;
  a.x -= nx * over * (mb / (ma + mb)); a.y -= ny * over * (mb / (ma + mb));
  b.x += nx * over * (ma / (ma + mb)); b.y += ny * over * (ma / (ma + mb));
  const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (vn <= 0) return null;
  const j = (1.35 * vn) / (1 / ma + 1 / mb);
  a.vx -= (j / ma) * nx; a.vy -= (j / ma) * ny;
  b.vx += (j / mb) * nx; b.vy += (j / mb) * ny;
  if (a.dashT > 0) { b.vx += nx * 240; b.vy += ny * 240; a.dashT = 0; }
  if (b.dashT > 0) { a.vx -= nx * 240; a.vy -= ny * 240; b.dashT = 0; }
  return { x: a.x + nx * WR, y: a.y + ny * WR, vn };
}

/**
 * The rival's decision: wrestler `ai` against `pl` in a ring of radius `ring`, at skill s (0..1)
 * pushing with strength `power`.
 */
export function rivalInput(ai: Body, pl: Body, ring: number, s: number, power: number): In {
  const dcx = ai.x - CX, dcy = ai.y - CY, dc = Math.hypot(dcx, dcy);
  const px = pl.x - CX, py = pl.y - CY, pc = Math.hypot(px, py) || 1;
  // push the player outwards: stand on the centre side of them
  const ox = px / pc, oy = py / pc;
  let tx = pl.x - ox * (WR * 2 + 6), ty = pl.y - oy * (WR * 2 + 6);
  const behind = (ai.x - pl.x) * ox + (ai.y - pl.y) * oy < -WR;   // on the centre side
  if (behind || s < 0.35) { tx = pl.x; ty = pl.y; }
  // stay away from the rope (smarter rivals care more)
  const danger = ring - dc;
  if (s >= 0.35 && danger < 60 + s * 40) { tx = Phaser.Math.Linear(tx, CX, 0.7); ty = Phaser.Math.Linear(ty, CY, 0.7); }
  let ix = tx - ai.x, iy = ty - ai.y;
  const l = Math.hypot(ix, iy) || 1;
  ix /= l; iy /= l;
  const sp = (0.7 + 0.3 * s) * power;
  ix *= sp; iy *= sp;
  // wobble for weaker rivals
  const wob = (1 - s) * 0.5;
  ix += (Math.random() - 0.5) * wob; iy += (Math.random() - 0.5) * wob;
  // dash when lined up with the push direction and close
  const dpx = pl.x - ai.x, dpy = pl.y - ai.y, dp = Math.hypot(dpx, dpy) || 1;
  const aligned = (dpx * ox + dpy * oy) / dp;
  let dash = false;
  if (ai.cd <= 0 && dp < 150 + s * 90) {
    if (s < 0.35) dash = Math.random() < 0.25;
    else dash = aligned > 0.75 - s * 0.25 && Math.random() < 0.35 + s * 0.6;
    // a dash that would carry us out is a bad idea
    if (dash && s >= 0.5 && danger < 90 && (dpx * dcx + dpy * dcy) > 0) dash = false;
    if (dash) { ix = dpx / dp; iy = dpy / dp; }
  }
  // escape dash when cornered at the rope
  if (!dash && ai.cd <= 0 && s >= 0.6 && danger < 45 && dp < 140 && Math.random() < s * 0.5) {
    dash = true;
    const side = (dpx * -dcy + dpy * dcx) > 0 ? -1 : 1;
    ix = (-dcy * side) / dc - dcx / dc * 0.6; iy = (dcx * side) / dc - dcy / dc * 0.6;
  }
  return { x: ix, y: iy, dash };
}

/** Turns angle a towards b by at most `step` radians. */
export function turn(a: number, b: number, step: number): number {
  const d = Phaser.Math.Angle.Wrap(b - a);
  return a + Phaser.Math.Clamp(d, -step, step);
}
