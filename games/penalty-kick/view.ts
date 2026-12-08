import Phaser from 'phaser';
import { rng } from '@core';

// Penalty Kick's pitch, shared by the Play scene and the menu's live backdrop (main.ts): the goal's
// geometry, the stadium painting, the ball, the net and the pure kick rules (where a dive lands,
// what a shot at a spot against a keeper there gives). Nothing here changes the rules: it is the
// code the Play scene used, moved so the menu draws the same pitch.
// Goal frame (front view)
export const GL = 110, GR = 610, GT = 330, GB = 560;
// Back of the goal (further from the camera: higher and narrower)
export const BL = GL + 30, BR = GR - 30, BT = GT + 22, BB = GB - 36;
export const SPOT_X = 360, SPOT_Y = 1060;
export const STAND_Y = 485;                 // keeper body centre when standing
export const BALL_R = 30;                   // ball radius on the spot
export const KEEPER_S = 1.22;               // keeper scale (characters are 150 px tall at scale 1)
export const KEEPER_OY = 100 / 176;         // keeper origin: the body centre on the 144x176 frame
export const KICKER_S = 1.9;                // the kicker is close to the camera, seen from behind
// Where the kicker's feet stand when the kicking foot meets the ball (behind and left of it)
export const STRIKE_X = SPOT_X - 78, STRIKE_Y = SPOT_Y + 46;

export type Outcome = 'goal' | 'save' | 'post' | 'wide' | 'over';

/** Keeper body centre after diving with the hands towards (x, y) (same rule as setDive). */
export function diveTarget(x: number, y: number): [number, number] {
  const off = Phaser.Math.Clamp(x - SPOT_X, -260, 260);
  return [
    Phaser.Math.Clamp(x - Math.sign(off) * Math.min(70, Math.abs(off)), GL + 30, GR - 30),
    Phaser.Math.Clamp(y + 40, 400, STAND_Y),
  ];
}

/** Pure outcome of a shot at (tx, ty) against a keeper standing at (kx, ky). */
export function kickOutcome(tx: number, ty: number, kx: number, ky: number): Outcome {
  const onPost = (Math.abs(tx - GL + 6) < 16 || Math.abs(tx - GR - 6) < 16) && ty > GT - 12 && ty < GB || (Math.abs(ty - GT + 6) < 14 && tx > GL && tx < GR);
  if (onPost) return 'post';
  if (!(tx > GL && tx < GR && ty > GT && ty < GB)) return ty < GT ? 'over' : 'wide';
  const th = Phaser.Math.DegToRad(Phaser.Math.Clamp((kx - SPOT_X) / 200, -1, 1) * 80);
  const dx = Math.sin(th), dy = -Math.cos(th);
  const x1 = kx - dx * 70, y1 = ky - dy * 70, x2 = kx + dx * 100, y2 = ky + dy * 100;
  const p = Phaser.Geom.Line.GetNearestPoint(new Phaser.Geom.Line(x1, y1, x2, y2), new Phaser.Geom.Point(tx, ty));
  const cx = Phaser.Math.Clamp(p.x, Math.min(x1, x2), Math.max(x1, x2)), cy = Phaser.Math.Clamp(p.y, Math.min(y1, y2), Math.max(y1, y2));
  return Math.hypot(tx - cx, ty - cy) < 58 ? 'save' : 'goal';
}

/** A vector football (the 18 px pixel ball would not match the characters). */
export function makeBall(scene: Phaser.Scene): void {
  if (scene.textures.exists('pk-ball')) return;
  const g = scene.make.graphics({}, false);
  const r = 34, c = 36;
  g.fillStyle(0x1c1c22).fillCircle(c, c, r + 2);
  g.fillStyle(0xf7f7f2).fillCircle(c, c, r);
  const pent = (x: number, y: number, s: number, rot: number) => {
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 5; i++) { const a = rot + (i / 5) * Math.PI * 2; pts.push(new Phaser.Math.Vector2(x + Math.cos(a) * s, y + Math.sin(a) * s)); }
    g.fillStyle(0x1c1c22).fillPoints(pts, true);
  };
  pent(c, c, 11, -Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * Math.PI * 2 + Math.PI / 5;
    g.lineStyle(2, 0x1c1c22, 1).lineBetween(c + Math.cos(a) * 10, c + Math.sin(a) * 10, c + Math.cos(a) * 24, c + Math.sin(a) * 24);
    pent(c + Math.cos(a) * 31, c + Math.sin(a) * 31, 8, a + Math.PI);
  }
  g.fillStyle(0xffffff, 0.35).fillCircle(c - 11, c - 12, 9);
  g.generateTexture('pk-ball', c * 2, c * 2);
  g.destroy();
}

const SHIRTS = ['#ec3013', '#f3f2f2', '#2d6cdf', '#ffd23f', '#1f9d55', '#ff4fa3', '#3a3f5a', '#f39c12', '#e8e8e8'];
const SKINS = ['#f5d0a9', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];

/**
 * Landscape paints the stadium past the pitch's sides and a little above it (frame.ts), from WIDE_X0
 * to WIDE_X1 and from -WIDE_TOP: more stands, ad boards and grass beside the same goal. Scenery only.
 */
export const WIDE_X0 = -780, WIDE_X1 = 1500, WIDE_TOP = 40;

/**
 * The stadium in perspective: night sky, floodlights, crowd tiers, ad boards, striped grass, lines.
 * x0..x1 and `top` widen it for landscape; the default is the portrait picture exactly.
 */
export function paintStadium(c: CanvasRenderingContext2D, x0 = 0, x1 = 720, top = 0): void {
  const w = x1 - x0;
  const R = rng.seeded(7);
  const pick = <T,>(a: T[]): T => a[Math.floor(R() * a.length)];
  // sky
  let g = c.createLinearGradient(0, 0, 0, 300);
  g.addColorStop(0, '#060a16'); g.addColorStop(1, '#17233f');
  c.fillStyle = g; c.fillRect(x0, -top, w, 340 + top);
  // stands: rows of spectators, darker towards the back
  for (let row = 0, y = 116; y < 292; y += 12, row++) {
    c.fillStyle = row % 4 === 3 ? '#0c1122' : '#141a30';
    c.fillRect(x0, y - 6, w, 12);
    for (let x = x0 + (row % 2) * 7 + 3; x < x1 + 4; x += 14) {
      if (R() < 0.06) continue;                       // an empty seat
      c.fillStyle = pick(SHIRTS);
      c.beginPath(); c.roundRect(x - 5, y, 10, 7, 3); c.fill();
      c.fillStyle = pick(SKINS);
      c.beginPath(); c.arc(x, y - 2, 4, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = `rgba(6,10,22,${0.62 * (1 - (y - 116) / 176)})`;
    c.fillRect(x0, y - 7, w, 14);
  }
  // floodlights and their glow
  for (const lx of x0 < 0 ? [-430, 36, 684, 1150] : [36, 684]) {
    const r = c.createRadialGradient(lx, 110, 0, lx, 110, 260);
    r.addColorStop(0, 'rgba(255,250,215,0.5)'); r.addColorStop(0.18, 'rgba(255,250,215,0.16)'); r.addColorStop(1, 'rgba(255,250,215,0)');
    c.fillStyle = r; c.fillRect(x0, 0, w, 420);
    c.fillStyle = '#273150';
    c.beginPath(); c.roundRect(lx - 26, 92, 52, 38, 6); c.fill();
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      c.fillStyle = '#fffbe2'; c.beginPath(); c.arc(lx - 16 + i * 16, 103 + j * 16, 5.5, 0, Math.PI * 2); c.fill();
    }
  }
  // ad boards
  c.fillStyle = '#0b0e1a'; c.fillRect(x0, 294, w, 40);
  const boards = ['#ec3013', '#2d6cdf', '#1f9d55', '#ec3013', '#2d6cdf', '#1f9d55'];
  for (let i = Math.floor(x0 / 120); i < Math.ceil(x1 / 120); i++) {
    const col = boards[((i % 6) + 6) % 6];
    const x = i * 120 + 4;
    const b = c.createLinearGradient(0, 300, 0, 327);
    b.addColorStop(0, col); b.addColorStop(1, '#000000');
    c.globalAlpha = 0.9; c.fillStyle = b; c.beginPath(); c.roundRect(x, 299, 112, 28, 5); c.fill(); c.globalAlpha = 1;
  }
  // grass: perspective stripes, darker far away
  g = c.createLinearGradient(0, 334, 0, 1280);
  g.addColorStop(0, '#24803a'); g.addColorStop(1, '#3fb24f');
  c.fillStyle = g; c.fillRect(x0, 334, w, 946);
  let y = 334, h = 18, i = 0;
  while (y < 1280) { if (i++ % 2) { c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(x0, y, w, h); } y += h; h *= 1.16; }
  // goal shadow on the grass
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.beginPath(); c.ellipse(SPOT_X, GB + 8, 290, 16, 0, 0, Math.PI * 2); c.fill();
  // lines: goal line, goal area, penalty spot, edge of the box behind the kicker
  c.strokeStyle = 'rgba(255,255,255,0.88)'; c.lineCap = 'round';
  c.lineWidth = 4; c.beginPath(); c.moveTo(x0, GB); c.lineTo(x1, GB); c.stroke();
  c.lineWidth = 5; c.beginPath(); c.moveTo(66, GB); c.lineTo(36, 650); c.lineTo(684, 650); c.lineTo(654, GB); c.stroke();
  c.lineWidth = 8; c.beginPath(); c.moveTo(x0, 1236); c.lineTo(x1, 1236); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.92)'; c.beginPath(); c.ellipse(SPOT_X, SPOT_Y + BALL_R, 20, 7, 0, 0, Math.PI * 2); c.fill();
}

/** The stadium texture (painted once). */
export function stadiumKey(scene: Phaser.Scene): string {
  const KEY = 'pk-stadium';
  if (!scene.textures.exists(KEY)) {
    const tex = scene.textures.createCanvas(KEY, 720, 1280);
    if (tex) { paintStadium(tex.getContext()); tex.refresh(); }
  }
  return KEY;
}

/**
 * The stadium as the scene shows it, at depth `depth`: the portrait picture at (0, 0), or in
 * landscape the wide painting (WIDE_X0..WIDE_X1, from -WIDE_TOP).
 */
export function addStadium(scene: Phaser.Scene, depth: number, wide: boolean): void {
  if (!wide) { scene.add.image(0, 0, stadiumKey(scene)).setOrigin(0).setDepth(depth); return; }
  const KEY = 'pk-stadium-wide';
  if (!scene.textures.exists(KEY)) {
    const tex = scene.textures.createCanvas(KEY, WIDE_X1 - WIDE_X0, 1280 + WIDE_TOP);
    if (tex) {
      const c = tex.getContext();
      c.translate(-WIDE_X0, WIDE_TOP);
      paintStadium(c, WIDE_X0, WIDE_X1, WIDE_TOP);
      tex.refresh();
    }
  }
  scene.add.image(WIDE_X0, -WIDE_TOP, KEY).setOrigin(0).setDepth(depth);
}

/** Where the ball bulges the net: a point on the back net and its strength (0 to 1). */
export interface NetHit { x: number; y: number; s: number }

/** The goal and its net, drawn into `g` every frame: `s` shakes the mesh, `hit` bulges it. */
export function drawGoalNet(g: Phaser.GameObjects.Graphics, s: number, hit: NetHit | null, elapsed: number): void {
  g.clear();
  // a net point moves towards the hit point (pushed away from the camera) and wobbles
  const P = (x: number, y: number): [number, number] => {
    let px = x + Math.sin(y * 0.11 + elapsed * 30) * s * 0.6, py = y + Math.sin(x * 0.13 + elapsed * 30) * s * 0.6;
    if (hit) {
      const k = hit.s * Math.exp(-((x - hit.x) ** 2 + (y - hit.y) ** 2) / (2 * 60 * 60));
      px += (hit.x - x) * k * 0.3; py += (hit.y - y) * k * 0.3;
    }
    return [px, py];
  };
  const line = (pts: [number, number][], w: number, color: number, a: number) => {
    g.lineStyle(w, color, a).beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.strokePath();
  };
  const lerp = Phaser.Math.Linear;
  // inside of the goal: grass floor, shaded back and side nets
  g.fillStyle(0x0a2a12, 0.35).fillPoints([{ x: GL, y: GB }, { x: GR, y: GB }, { x: BR, y: BB }, { x: BL, y: BB }] as Phaser.Types.Math.Vector2Like[], true);
  g.fillStyle(0x0b1324, 0.32).fillRect(BL, BT, BR - BL, BB - BT);
  g.fillStyle(0x0b1324, 0.22)
    .fillPoints([{ x: GL, y: GT }, { x: BL, y: BT }, { x: BL, y: BB }, { x: GL, y: GB }] as Phaser.Types.Math.Vector2Like[], true)
    .fillPoints([{ x: GR, y: GT }, { x: BR, y: BT }, { x: BR, y: BB }, { x: GR, y: GB }] as Phaser.Types.Math.Vector2Like[], true)
    .fillPoints([{ x: GL, y: GT }, { x: GR, y: GT }, { x: BR, y: BT }, { x: BL, y: BT }] as Phaser.Types.Math.Vector2Like[], true);
  // back net mesh
  const N = 20;
  for (let x = BL; x <= BR + 0.1; x += (BR - BL) / 22) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= N; i++) pts.push(P(x, lerp(BT, BB, i / N)));
    line(pts, 1.5, 0xffffff, 0.3);
  }
  for (let y = BT; y <= BB + 0.1; y += (BB - BT) / 9) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= N; i++) pts.push(P(lerp(BL, BR, i / N), y));
    line(pts, 1.5, 0xffffff, 0.3);
  }
  // side and roof nets
  for (let i = 0; i <= 10; i++) {
    const k = i / 10;
    g.lineStyle(1.5, 0xffffff, 0.22)
      .lineBetween(GL, lerp(GT, GB, k), BL, lerp(BT, BB, k)).lineBetween(GR, lerp(GT, GB, k), BR, lerp(BT, BB, k));
  }
  for (let i = 1; i < 3; i++) {
    const k = i / 3;
    g.lineStyle(1.5, 0xffffff, 0.22)
      .lineBetween(lerp(GL, BL, k), lerp(GT, BT, k), lerp(GL, BL, k), lerp(GB, BB, k))
      .lineBetween(lerp(GR, BR, k), lerp(GT, BT, k), lerp(GR, BR, k), lerp(GB, BB, k));
  }
  for (let i = 0; i <= 22; i++) g.lineStyle(1.5, 0xffffff, 0.18).lineBetween(lerp(GL, GR, i / 22), GT, lerp(BL, BR, i / 22), BT);
  // back frame (thin stanchions)
  g.lineStyle(4, 0xc9ced8, 0.9).strokeRect(BL, BT, BR - BL, BB - BT);
  g.lineBetween(GL, GT, BL, BT).lineBetween(GR, GT, BR, BT).lineBetween(GL, GB, BL, BB).lineBetween(GR, GB, BR, BB);
  // posts and crossbar: rounded white bars with a soft shade
  const post = (x: number, y: number, w: number, h: number) => {
    g.fillStyle(0x000000, 0.18).fillRoundedRect(x + 3, y + 3, w, h, 6);
    g.fillStyle(0xd9dde6).fillRoundedRect(x, y, w, h, 6);
    g.fillStyle(0xffffff).fillRoundedRect(x + 1, y + 1, w > h ? w - 2 : w * 0.55, w > h ? h * 0.55 : h - 2, 5);
  };
  post(GL - 14, GT - 14, 14, GB - GT + 16);
  post(GR, GT - 14, 14, GB - GT + 16);
  post(GL - 14, GT - 14, GR - GL + 28, 14);
}
