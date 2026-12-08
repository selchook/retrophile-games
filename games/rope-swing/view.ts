import Phaser from 'phaser';
import { CHARACTER_FRAME, characterRig, rng, type CharacterId } from '@core';

// What the Play scene and the menu's attract mode (demo.ts) share: the course's numbers and rules
// (how the course is laid out ahead, the rope, one physics sub-step), and the pieces both draw it
// with (the cave scenery, ground, ceiling, coins, the rope and the hero's pose). The rules are
// pure functions over plain data, so the bot behind the menu runs the very same game.

/** pixel-platformer tilemap_packed frames (21 px tiles, 30 per row). */
export const F = {
  topL: 121, top: 122, top2: 123, topR: 124, fill: 152,
  rock: 332, rockEdge: 302, spike: 70, coin: 78,
};

export const W = 1280, H = 720;
export const S = 3, T = 21 * S;                // tile scale and size in world px
export const TOPS = [H - 2 * T, H - 3 * T];    // ground heights
export const CEILS = [T, 2 * T, 3 * T];        // ceiling bottoms
export const GRAV = 1900;
export const ROPE_ANGLE = Phaser.Math.DegToRad(52);   // fixed firing angle above the horizontal
export const ROPE_MAX = 720;
export const HAND = 46;                        // hand (rope point) above the feet
export const HEAD = 30;                        // head above the hand
export const HALF_W = 16;
export const SCREEN_X = 420;                   // hero's x on screen
export const MAX_V = 1050;                     // grows to 1500 with difficulty
export const HOOK_HOP = 420;                   // upward pop when the rope is fired from the ground
export const FULL_M = 1600;                    // metres to full difficulty (speed, pits, spikes)

// The hero is the player's chosen character (pc-* textures), 76 px tall, anchored at the hand so
// it can lean along the rope while swinging.
export const HERO_SCALE = 76 / CHARACTER_FRAME.standHeight;
export const HERO_ORIGIN_Y = CHARACTER_FRAME.originY - HAND / (HERO_SCALE * CHARACTER_FRAME.height);

/**
 * The fist of the `hang` pose, from the hero's anchor point (unrotated, facing right): the rope is
 * tied there. `tilt` is the angle of that fist from straight up: the body hangs under its hand, so
 * on the rope the hero leans back by part of it and the arm points up the rope.
 */
export function hangGrip(id: CharacterId, scale = HERO_SCALE, originY = HERO_ORIGIN_Y): { x: number; y: number; tilt: number } {
  const [hx, hy] = characterRig(id).hangHand;
  const x = (hx - CHARACTER_FRAME.width / 2) * scale, y = (hy - originY * CHARACTER_FRAME.height) * scale;
  return { x, y, tilt: Math.atan2(x, -y) };
}

// ---------------------------------------------------------------- the course

export interface GroundSeg { x: number; w: number; top: number; spikeA: number; spikeB: number }
export interface CeilSeg { x: number; w: number; bottom: number; spikeA: number; spikeB: number }

export function groundAt<G extends GroundSeg>(grounds: G[], x: number): G | null {
  for (const g of grounds) if (x >= g.x && x <= g.x + g.w) return g;
  return null;
}

export function ceilAt<C extends CeilSeg>(ceils: C[], x: number): C | null {
  for (const c of ceils) if (x >= c.x && x <= c.x + c.w) return c;
  return null;
}

/** Is the ground solid and spike-free all the way from a to b? */
function safeGround(grounds: GroundSeg[], a: number, b: number): boolean {
  for (let x = a; x <= b; x += 20) {
    const g = groundAt(grounds, x);
    if (!g || (x >= g.spikeA - 30 && x <= g.spikeB + 30)) return false;
  }
  return true;
}

/** Where the course builder puts things: it reads the grounds so far and adds pieces. */
export interface CourseSink {
  grounds: GroundSeg[];
  ground(x: number, tiles: number, top: number, spikeA: number, spikeB: number): void;
  ceil(x: number, tiles: number, bottom: number, spikeA: number, spikeB: number): void;
  coin(x: number, y: number): void;
}

/**
 * Lays the course out ahead up to `until`: pits, ledges at the two heights, ground spikes, coins,
 * then the ceiling a little behind with its spikes and open patches. `d` is the difficulty, 0–1.
 */
export function extendCourse(gen: { genX: number; ceilX: number }, until: number, d: number, out: CourseSink): void {
  while (gen.genX < until) {
    const last = out.grounds[out.grounds.length - 1];
    const pitTiles = rng.int(2, 3 + Math.floor(d * 8));
    const x = gen.genX + pitTiles * T;
    // coins along a swing over the pit
    if (rng.chance(0.5)) {
      const n = Math.min(5, Math.max(3, pitTiles));
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n;
        out.coin(gen.genX + k * pitTiles * T, Math.min(last.top, TOPS[1]) - 110 - Math.sin(k * Math.PI) * 120);
      }
    }
    const tiles = rng.int(Math.max(3, 7 - Math.floor(d * 4)), 12 - Math.floor(d * 5));
    const top = rng.pick(TOPS);
    let spikeA = 0, spikeB = 0;
    if (tiles >= 5 && rng.chance(0.2 + d * 0.45)) {
      const len = rng.int(2, Math.min(tiles - 3, 2 + Math.floor(d * 5)));
      const start = rng.int(2, tiles - len - 1);
      spikeA = x + start * T; spikeB = spikeA + len * T;
    }
    out.ground(x, tiles, top, spikeA, spikeB);
    if (!spikeA && rng.chance(0.25)) for (let i = 0; i < 3; i++) out.coin(x + T + i * 56, top - 60);
    if (spikeA) for (let i = 0; i < (spikeB - spikeA) / T; i++) out.coin(spikeA + T / 2 + i * T, top - 240);
    gen.genX = x + tiles * T;
  }
  // the ceiling follows a little behind the ground, so a gap in it can check the ground below
  while (gen.ceilX < gen.genX - 400) {
    const tiles = rng.int(3, 8);
    const bottom = gen.ceilX < 20 * T ? CEILS[1] : rng.pick(CEILS);
    let spikeA = 0, spikeB = 0;
    if (bottom <= CEILS[1] && tiles >= 4 && gen.ceilX > 30 * T && rng.chance(0.15 + d * 0.3)) {
      spikeA = gen.ceilX + rng.int(1, tiles - 3) * T; spikeB = spikeA + rng.int(1, 2) * T;
    }
    out.ceil(gen.ceilX, tiles, bottom, spikeA, spikeB);
    gen.ceilX += tiles * T;
    // an open patch with nothing to hook on, only where the hero can run underneath
    const gap = rng.int(2, 3) * T;
    if (gen.ceilX > 30 * T && rng.chance(0.15 + d * 0.2) && safeGround(out.grounds, gen.ceilX - 260, gen.ceilX + gap + 160)) gen.ceilX += gap;
  }
}

// ---------------------------------------------------------------- the hero on the rope

/** The hero's motion: the hand point (px, py), velocity, and the rope when hooked. */
export interface Body {
  px: number; py: number; vx: number; vy: number;
  grounded: boolean; attached: boolean;
  ax: number; ay: number; ropeLen: number; ropeTarget: number;
}

export const ROPE_DX = Math.cos(ROPE_ANGLE), ROPE_DY = -Math.sin(ROPE_ANGLE);

/**
 * Fires the rope at 52°: true when it hooks a ceiling in reach. Then the rope reels in so the
 * bottom of the swing clears the highest ground, the hero keeps at least running speed along the
 * swing, and a rope fired from the ground pops the hero off it.
 */
export function hookRope(b: Body, ceils: CeilSeg[], runSpeed: number): boolean {
  for (let s = 20; s <= ROPE_MAX; s += 5) {
    const x = b.px + ROPE_DX * s, y = b.py + ROPE_DY * s;
    if (y < 0) break;
    const c = ceilAt(ceils, x);
    if (c && y <= c.bottom) {
      b.attached = true;
      b.ax = x; b.ay = c.bottom;
      b.ropeLen = Math.hypot(b.ax - b.px, b.ay - b.py);
      // reel in so the bottom of the swing clears the highest ground
      b.ropeTarget = Math.max(140, Math.min(b.ropeLen * 0.8, TOPS[1] - 40 - HAND - b.ay));
      // the hook bites: the hero keeps at least running speed along the swing
      const rx = b.px - b.ax, ry = b.py - b.ay, d = Math.hypot(rx, ry) || 1;
      const tx = -ry / d, ty = rx / d;
      const along = b.vx * tx + b.vy * ty;
      const want = Math.max(Math.abs(along), runSpeed * 1.15) * (along < -40 ? -1 : 1);
      b.vx += tx * (want - along); b.vy += ty * (want - along);
      // fired from the ground, the hook yanks the hero off it at once; without the hop the swing
      // drags the feet along the ground for a third of the rope, straight into spikes ahead
      if (b.grounded) b.vy = Math.min(b.vy, -HOOK_HOP);
      b.grounded = false;
      return true;
    }
  }
  return false;
}

/** Lets go of the rope: true when the hero was on it. Letting go while moving forward adds 5%. */
export function letGo(b: Body): boolean {
  if (!b.attached) return false;
  b.attached = false;
  if (b.vx > 0) { b.vx *= 1.05; b.vy *= 1.05; }
  return true;
}

/** What a physics step ran into, for the sounds: a landing, the side of a ledge, the ceiling. */
export type StepEvent = 'land' | 'wall' | 'head';

/**
 * One physics sub-step: running on the ground, or falling and swinging on the rope; then landing,
 * steps, walls, spikes and the ceiling. Returns how the run ends, if it does.
 */
export function stepBody(b: Body, grounds: GroundSeg[], ceils: CeilSeg[], runSpeed: number, diff: number, dt: number,
  ev?: (e: StepEvent) => void): 'spiked' | 'fell' | null {
  const prevFeet = b.py + HAND;
  if (b.grounded && !b.attached) {
    b.vx += (runSpeed - b.vx) * Math.min(1, 6 * dt);
    b.vy = 0;
    b.px += b.vx * dt;
    const g = groundAt(grounds, b.px);
    if (!g || g.top > prevFeet + 2) b.grounded = false;
    else b.py = g.top - HAND;
  } else {
    b.vy += GRAV * dt;
    if (b.attached) {
      // reel in a little (a lift off the ground) and keep the swing going
      b.ropeLen += Phaser.Math.Clamp(b.ropeTarget - b.ropeLen, -520 * dt, 520 * dt);
      const rx = b.px - b.ax, ry = b.py - b.ay;
      const d = Math.hypot(rx, ry) || 1;
      const tx = -ry / d, ty = rx / d;                 // tangent (clockwise)
      const along = b.vx * tx + b.vy * ty;
      if (b.py > b.ay) {
        const push = (220 + 200 * diff) * Math.sign(along || 1) * dt;
        b.vx += tx * push; b.vy += ty * push;
      }
    }
    const sp = Math.hypot(b.vx, b.vy);
    const maxV = MAX_V + 450 * diff;
    if (sp > maxV) { b.vx *= maxV / sp; b.vy *= maxV / sp; }
    b.px += b.vx * dt;
    b.py += b.vy * dt;
    if (b.attached) {
      const rx = b.px - b.ax, ry = b.py - b.ay;
      const d = Math.hypot(rx, ry);
      if (d > b.ropeLen && d > 0) {
        const nx = rx / d, ny = ry / d;
        b.px = b.ax + nx * b.ropeLen;
        b.py = b.ay + ny * b.ropeLen;
        const out = b.vx * nx + b.vy * ny;
        if (out > 0) { b.vx -= nx * out; b.vy -= ny * out; }
      }
    }
  }

  // ground: landing on top, steps and walls
  const feet = b.py + HAND;
  for (const g of grounds) {
    if (b.px + HALF_W < g.x || b.px - HALF_W > g.x + g.w) continue;
    if (feet < g.top) continue;
    const inside = b.px >= g.x && b.px <= g.x + g.w;
    if (prevFeet <= g.top + 4 && b.vy >= 0 && inside) {
      b.py = g.top - HAND;
      if (!b.grounded && !b.attached) ev?.('land');
      if (!b.attached) { b.grounded = true; b.vy = 0; }
      else { b.vy = Math.min(b.vy, 0); }
    } else if (feet - g.top < 34 && b.vy >= -50) {
      b.py = g.top - HAND;                      // small step up
    } else if (b.px < g.x + 10) {
      b.px = g.x - HALF_W;                       // ran into the side: bounce off
      if (b.vx > 0) b.vx = -b.vx * 0.25;
      ev?.('wall');
    }
  }
  // spikes on the ground
  const g = groundAt(grounds, b.px);
  if (g && g.spikeB > g.spikeA && b.px + HALF_W > g.spikeA + 8 && b.px - HALF_W < g.spikeB - 8 && b.py + HAND > g.top - 22) return 'spiked';
  // ceiling: bump the head, spikes kill
  const c = ceilAt(ceils, b.px);
  if (c && b.py - HEAD < c.bottom) {
    if (c.spikeB > c.spikeA && b.px > c.spikeA - 6 && b.px < c.spikeB + 6) return 'spiked';
    b.py = c.bottom + HEAD;
    if (b.vy < 0) { b.vy = 0; ev?.('head'); }
  } else if (c && c.spikeB > c.spikeA && b.px > c.spikeA - 6 && b.px < c.spikeB + 6 && b.py - HEAD < c.bottom + 24) {
    return 'spiked';
  }
  if (b.py > H + 80) return 'fell';
  return null;
}

/** The hero's pose for a frame: the texture and the lean it eases towards. */
export function heroPose(b: Body, animT: number, runSpeed: number, tilt: number): { key: string; lean: number } {
  if (b.grounded && !b.attached) return { key: Math.floor(animT * (6 + runSpeed / 60)) % 2 ? 'pc-walk2' : 'pc-walk1', lean: 0 };
  // hanging from the rope by one hand: the arm follows the rope
  if (b.attached) return { key: 'pc-hang', lean: Math.atan2(b.ax - b.px, b.py - b.ay) * 0.8 - tilt * 0.45 };
  return { key: b.vy > 0 ? 'pc-fall' : 'pc-jump', lean: Phaser.Math.Clamp(b.vy / 2400, -0.35, 0.35) };
}

// ---------------------------------------------------------------- the pieces

/** The cave behind the course: pale sky, two parallax hill rows and the dark pit floor. */
export function addScenery(scene: Phaser.Scene, depth = -10, dy = 0): { bgFar: Phaser.GameObjects.TileSprite; bgNear: Phaser.GameObjects.TileSprite } {
  scene.add.rectangle(0, 0, W, H, 0xd3f3f7).setOrigin(0).setScrollFactor(0).setDepth(depth);
  const bgFar = scene.add.tileSprite(0, 250 + dy, W, 189, 'ppbg', 0).setOrigin(0).setTileScale(3).setScrollFactor(0).setDepth(depth + 1);
  const bgNear = scene.add.tileSprite(0, 400 + dy, W, 189, 'ppbg', 1).setOrigin(0).setTileScale(3).setScrollFactor(0).setDepth(depth + 2).setAlpha(0.85);
  const pit = scene.add.graphics().setScrollFactor(0).setDepth(depth + 3);
  pit.fillGradientStyle(0x3d5a1a, 0x3d5a1a, 0x0b1206, 0x0b1206, 1).fillRect(0, 560 + dy, W, 160 - dy);
  return { bgFar, bgNear };
}

/** A ledge: grass-capped ends and top over packed earth down to `bottom`, spikes on it. */
export function groundArt(scene: Phaser.Scene, x: number, tiles: number, top: number, spikeA: number, spikeB: number, bottom = H): Phaser.GameObjects.GameObject[] {
  const objs: Phaser.GameObjects.GameObject[] = [];
  const w = tiles * T;
  objs.push(scene.add.image(x, top, 'pp', F.topL).setOrigin(0).setScale(S).setDepth(5));
  if (tiles > 2) objs.push(scene.add.tileSprite(x + T, top, w - 2 * T, T, 'pp', F.top).setOrigin(0).setTileScale(S).setDepth(5));
  objs.push(scene.add.image(x + w - T, top, 'pp', F.topR).setOrigin(0).setScale(S).setDepth(5));
  objs.push(scene.add.tileSprite(x, top + T, w, bottom - top, 'pp', F.fill).setOrigin(0).setTileScale(S).setDepth(5));
  for (let sx = spikeA; sx < spikeB; sx += T) objs.push(scene.add.image(sx, top - T, 'pp', F.spike).setOrigin(0).setScale(S).setDepth(6));
  return objs;
}

/** A stretch of ceiling: rock down to its edge row, spikes hanging under it. */
export function ceilArt(scene: Phaser.Scene, x: number, tiles: number, bottom: number, spikeA: number, spikeB: number): Phaser.GameObjects.GameObject[] {
  const objs: Phaser.GameObjects.GameObject[] = [];
  const w = tiles * T;
  if (bottom > T) objs.push(scene.add.tileSprite(x, 0, w, bottom - T, 'pp', F.rock).setOrigin(0).setTileScale(S).setDepth(5));
  for (let i = 0; i < tiles; i++) objs.push(scene.add.image(x + i * T, bottom - T, 'pp', F.rockEdge).setOrigin(0).setScale(S).setFlipY(true).setDepth(5));
  for (let sx = spikeA; sx < spikeB; sx += T) objs.push(scene.add.image(sx, bottom, 'pp', F.spike).setOrigin(0).setScale(S).setFlipY(true).setDepth(6));
  return objs;
}

/** A spinning coin (the spin repeats forever: kill its tweens with it). */
export function coinArt(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Image {
  const img = scene.add.image(x, y, 'pp', F.coin).setScale(S).setDepth(8);
  scene.tweens.add({ targets: img, scaleX: 0.6, duration: 320, yoyo: true, repeat: -1, delay: rng.int(0, 300) });
  return img;
}

/** The rope from the hero's fist (hx, hy) to its tip, and the hook once it has bitten. */
export function drawRope(r: Phaser.GameObjects.Graphics, hx: number, hy: number, ex: number, ey: number, hook: { x: number; y: number } | null): void {
  r.lineStyle(6, 0x4a2c12, 1).lineBetween(hx, hy, ex, ey);
  r.lineStyle(3, 0xc8925a, 1).lineBetween(hx, hy, ex, ey);
  if (hook) r.fillStyle(0x9aa3ad, 1).fillCircle(hook.x, hook.y + 3, 7).fillStyle(0x4a4f56, 1).fillCircle(hook.x, hook.y + 3, 3);
}

/** The fist of the hang pose at a lean, where the rope is tied. */
export function fistAt(px: number, py: number, lean: number, grip: { x: number; y: number }): [number, number] {
  const c = Math.cos(lean), sn = Math.sin(lean);
  return [px + grip.x * c - grip.y * sn, py + grip.x * sn + grip.y * c];
}
