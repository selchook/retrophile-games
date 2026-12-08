import Phaser from 'phaser';
import { rng, ensurePixel } from '@core';
import { PALETTE, makeSymbols } from './symbols';
import { frameDemo } from './frame';
import { synthSides } from './panels';
import { Road, drawBall, laneOf, sx, sy, CX, GROUND, LW, BALL_R, BLOCK_H, ROWS_PER_LEVEL, EMPTY, GEM, type Row, type Gate } from './road';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot rolls down the real road
// (road.ts generates it, rolls it and draws the sky, the road, the blocks, the gates and the ball
// where the Play scene puts them). It reads the next row, works out the colour it will have there
// after any gate on the way, and steers like a thumb on the joystick into a lane of its own colour
// (a gem or an empty lane when there is none). It smashes its blocks and switches colour at gates;
// now and then it misjudges a lane and the ball shatters, and a new road starts quietly. It never
// touches the score, the best, the platform or the sound. It opens a few levels in, sits at depth
// -99 and below, under the menu theme's vignette (-50), and stops with the menu. It keeps the
// 720 x 1280 field: full screen on a phone, framed in the middle of a landscape screen on a camera of
// its own, with the synthwave night and the kerb on both sides (frame.ts).

const D = -130;

export function attractRoad(scene: Phaser.Scene): void {
  makeSymbols(scene);
  const frame = frameDemo(scene, D - 20, D + 32, '#120c2a');
  const sides = frame.land ? synthSides(scene, frame, D - 200) : null;
  let road = new Road(scene, D);
  const shadow = scene.add.ellipse(CX, GROUND + 4, BALL_R * 2.1, 22, 0x000000, 0.45).setDepth(19 + D);
  const ballG = scene.add.graphics();
  const ballSym = scene.add.image(0, 0, 'sym-0').setScale(0.78);
  const ball = scene.add.container(CX, GROUND - BALL_R, [ballG, ballSym]).setDepth(20 + D);
  const trail = scene.add.particles(0, 0, ensurePixel(scene), {
    x: { min: -20, max: 20 }, lifespan: 380, frequency: 26, speedY: { min: 120, max: 220 }, speedX: { min: -40, max: 40 },
    scale: { start: 4, end: 0 }, alpha: { start: 0.6, end: 0 },
  }).setDepth(18 + D);
  trail.startFollow(ball, 0, BALL_R - 6);
  let sparkCols = [0xffffff];
  const sparks = scene.add.particles(0, 0, ensurePixel(scene), {
    speed: { min: 120, max: 460 }, angle: { min: 0, max: 360 }, scale: { start: 2.6, end: 0 },
    alpha: { start: 1, end: 0 }, lifespan: { min: 250, max: 650 }, emitting: false,
    tint: { onEmit: () => sparkCols[(Math.random() * sparkCols.length) | 0] },
  } as Phaser.Types.GameObjects.Particles.ParticleEmitterConfig).setDepth(32 + D);

  let colour = 0, bx = 0, dead = 0, slip = false, aimRow: Row | null = null, aimX = 0;

  const paint = (): void => {
    ballSym.setTexture(`sym-${colour}`);
    trail.particleTint = PALETTE[colour];
  };

  /** Where to steer for the next row: a lane of the colour the ball will have there. */
  const aim = (): void => {
    const row = road.rows.filter((r) => !r.done && r.z > 1).sort((a, b) => a.z - b.z)[0];
    if (!row) return;
    let c = colour;
    let side = bx < 0 ? 0 : 1;
    for (const g of road.gates.filter((q) => !q.done && q.z > 1 && q.z < row.z)) {
      // a split gate: take the side whose colour has a lane in the row
      if (g.cols.length === 2) side = row.cells.includes(g.cols[0]) ? 0 : 1;
      c = g.cols.length === 1 ? g.cols[0] : g.cols[side];
    }
    if (row !== aimRow) {
      aimRow = row;
      // one row in thirty is misread
      slip = road.passedRows > 4 && rng.chance(0.033);
    }
    const lanes = [...row.cells.keys()];
    const near = (a: number, b: number) => Math.abs(a - laneOf(bx, row.n)) - Math.abs(b - laneOf(bx, row.n));
    const pick = (ok: (v: number) => boolean) => lanes.filter((i) => ok(row.cells[i])).sort(near)[0];
    let lane = slip ? pick((v) => v >= 0 && v !== GEM && v !== c) : undefined;
    lane ??= pick((v) => v === c) ?? pick((v) => v === GEM) ?? pick((v) => v === EMPTY) ?? laneOf(bx, row.n);
    aimX = -LW + ((lane + 0.5) * 2 * LW) / row.n;
    // before a split gate the ball must be on the chosen side as it passes the gate
    const gate = road.gates.filter((q) => !q.done && q.z > 1 && q.z < row.z && q.cols.length === 2)[0];
    if (gate) aimX = side === 0 ? Math.min(aimX, -40) : Math.max(aimX, 40);
  };

  const reset = (): void => {
    road.destroy();
    road = new Road(scene, D);
    // a few levels in: four or five lanes, more colours, a faster road
    const lvl = rng.int(3, 6);
    road.level = lvl;
    road.speed = Math.min(7.2, 3.2 + 0.4 * (lvl - 1));
    road.passedRows = (lvl - 1) * ROWS_PER_LEVEL;
    colour = rng.int(0, road.colourCount(lvl) - 1);
    road.genCols = [colour];
    road.fill();
    bx = 0; aimRow = null; dead = 0;
    paint();
    ball.setVisible(true).setScale(1);
    shadow.setVisible(true);
    trail.start();
  };

  const onRow = (r: Row): boolean => {
    r.done = true;
    const slot = laneOf(bx, r.n);
    const c = r.cells[slot];
    const px = sx(-LW + ((slot + 0.5) * 2 * LW) / r.n, 1), py = sy(1, BLOCK_H / 2);
    if (c === GEM) {
      road.take(r, slot);
      sparkCols = [0xffffff, 0x45dcf2, 0xffd83a]; sparks.explode(18, px, py);
    } else if (c === colour) {
      road.take(r, slot);
      sparkCols = [PALETTE[c], 0xffffff]; sparks.explode(26, px, py);
      scene.tweens.add({ targets: ball, scaleX: 1.2, scaleY: 0.85, duration: 60, yoyo: true });
    } else if (c !== EMPTY) {
      dead = 1.5;
      ball.setVisible(false); shadow.setVisible(false);
      trail.stop();
      sparkCols = [PALETTE[colour], 0xffffff]; sparks.explode(40, ball.x, ball.y);
      sparkCols = PALETTE.slice(0, 5); sparks.explode(30, px, py);
      return false;
    }
    road.passedRows++;
    if (road.passedRows % ROWS_PER_LEVEL === 0) road.levelUp();
    return true;
  };

  const onGate = (g: Gate): void => {
    g.done = true;
    const c = g.cols.length === 1 ? g.cols[0] : bx < 0 ? g.cols[0] : g.cols[1];
    if (c === colour) return;
    colour = c;
    paint();
    sparkCols = [PALETTE[c], 0xffffff]; sparks.explode(30, ball.x, ball.y);
    scene.tweens.add({ targets: ball, scale: 1.35, duration: 90, yoyo: true });
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0) return;
    if (dead > 0) {
      dead -= dt;
      if (dead <= 0) reset();
    } else {
      aim();
      // the thumb: full tilt towards the lane, easing off as it arrives (the joystick's analog axis)
      const axis = Phaser.Math.Clamp((aimX - bx) / 90, -1, 1);
      bx = Phaser.Math.Clamp(bx + axis * 1150 * dt, -LW + BALL_R * 0.6, LW - BALL_R * 0.6);
      road.advance(dt, onRow, onGate);
      // the road starts over before it reaches its top speed and five lanes of five colours
      if (road.level > 8 && dead <= 0) dead = 0.01;
    }
    ball.x = CX + bx;
    shadow.x = ball.x;
    drawBall(ballG, colour, road.roll);
    road.drawRoad();
    road.drawThings();
    sides?.scroll(road.dist);
  };

  reset();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
    road.destroy();
  });
}
