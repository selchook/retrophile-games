import Phaser from 'phaser';
import { getLang, isLandscape } from '@core';
import { BALL_R, DRAIN_Y, LANES, LANE_X, LANE_Y, PIVOT_Y, PLUNGER_Y, TH, flipperTip, step, type Flipper, type Hit, type Pt, type Seg, type World } from './table';
import { TABLES, bankTargets, buildTable, tuning, type TableDef } from './tables';
import { makeTextures, paintCabinet } from './art';
import { buildTableView, drawPlunger, drawSlingsAndGuard, type TableView } from './view';
import { HOLD, holdBall, holeToCatch, pathLengths, pullBall, rampToRide, releaseBall, rideAdvance, rideExit, type Ride } from './motion';

// The menu's live backdrop, a pinball machine's attract mode: a bot plays the real tables (tables.ts)
// on the real physics (table.ts `step`) with the Play scene's own drawing (view.ts) and ball moves
// (motion.ts: the vortex's pull, the holes, the ramps). It works the real flippers: whenever the
// ball comes down onto a flipper it flips that side (every flipper on the side, like the player's
// button), now and then a moment late; it pulls the plunger back by a random amount and lets go.
// Bumpers pop, slingshots flash, drop targets fall and come back, lanes light and ramps carry the
// ball, and the view follows the ball up and down the table as in play. A drained ball is served
// again quietly; after three it moves on to another table. It opens mid-game (a ball already loose
// on the playfield), never touches the score, the best, the platform or the sound, sits at depth
// -200 (under the menu theme's vignette at -50) and stops with the menu.

const D = -200;
// the Play scene's camera stops (PlayScene.ts SCROLL_MIN / SCROLL_MAX), except that the lowest stop
// sits 180 px higher, so the flippers show between the menu's how-to card and its bottom row
const SCROLL_MIN = -110, SCROLL_MAX_PORTRAIT = TH - 1180 - 180;
const VIEW_H = 1280;
// landscape (the Play scene's VIEW_TOP / BAR_TOP): the portrait window between the display and the
// control bar fills the screen's height in the middle, as in play, down to play's lowest stop
const VIEW_TOP = 110, BAR_TOP = 1180;

export function attractTable(scene: Phaser.Scene): void {
  makeTextures(scene);
  const lang = getLang() === 'tr' ? 'tr' : 'en';
  const table = scene.add.container(0, 0).setDepth(D);
  let def: TableDef = TABLES[0];
  let world!: World, view!: TableView, paths: Pt[][] = [], lens: number[][] = [];
  let guard: Seg | null = null, bankOf: number[] = [], bankTimers: number[] = [], holeCd: number[] = [];
  let hold: { i: number; t: number } | null = null, ride: Ride | null = null;
  let lit = [false, false, false, false], inLane = -1, litReset = 0;
  let slingFlash = [0, 0], spinPending: number[] = [], spinPhase: number[] = [];
  let guardT = 0, clock = 0, camY = 0;
  let inPlay = false, waiting = 0, drains = 0, stall = 0, switching = false;
  let shooterT = 0, charge = 0, chargeTo = 0, charging = false;
  const holdT = [0, 0], late = [0, 0], cool = [0, 0];
  const tu = tuning(0);
  // landscape: the table framed as in the Play scene (zoomed, centred), the cabinet round it on top
  const { width: sw, height: sh } = scene.scale;
  const land = isLandscape() && sw > sh;
  const zoom = land ? Math.round((720 * sh) / (BAR_TOP - VIEW_TOP)) / 720 : 1;
  const fx = Math.round((sw - 720 * zoom) / 2);
  const SCROLL_MAX = land ? TH - BAR_TOP : SCROLL_MAX_PORTRAIT;
  if (land) {
    table.setScale(zoom).setX(fx);
    if (!scene.textures.exists('pb-cabinet')) {
      const tex = scene.textures.createCanvas('pb-cabinet', sw, sh);
      if (tex) { paintCabinet(tex.getContext(), sw, sh, { x: fx, y: 0, w: Math.round(720 * zoom), h: sh }); tex.refresh(); }
    }
    scene.add.image(0, 0, 'pb-cabinet').setOrigin(0).setDepth(D + 10);
  }
  /** The view at camY: portrait scrolls the table; landscape shows the portrait window, zoomed. */
  const place = (): void => { table.y = land ? -Math.round((camY + VIEW_TOP) * zoom) : -Math.round(camY); };

  const loadTable = (i: number): void => {
    scene.tweens.killTweensOf(table.list);
    def = TABLES[i];
    const bt = buildTable(def, tu.gravity, tu.kick);
    world = bt.world; paths = bt.rampPaths; lens = pathLengths(paths);
    guard = bt.guard; bankOf = bt.bankOf; guardT = 0;
    bankTimers = def.banks.map(() => 0);
    holeCd = def.holes.map(() => 0);
    spinPending = def.spinners.map(() => 0); spinPhase = def.spinners.map(() => 0);
    hold = null; ride = null; lit = [false, false, false, false]; inLane = -1; litReset = 0; slingFlash = [0, 0];
    view = buildTableView(scene, table, def, world, paths, lang);
    view.saveText.setAlpha(0.15);
    refreshLanes();
  };

  /** A ball: on the plunger, or (the opening) already loose on the upper playfield. */
  const serve = (loose: boolean): void => {
    const b = world.ball;
    if (loose) { b.x = Phaser.Math.Between(240, 460); b.y = Phaser.Math.Between(560, 760); b.vx = Phaser.Math.Between(-260, 260); b.vy = Phaser.Math.Between(-300, 100); }
    else { b.x = LANE_X; b.y = PLUNGER_Y; b.vx = 0; b.vy = 0; }
    hold = null; ride = null; stall = 0; shooterT = 0; charging = false; charge = 0;
    view.ballImg.setVisible(true).setPosition(b.x, b.y).setScale(1).setAlpha(1);
    view.ballGlow.setVisible(true);
    view.riderImg.setVisible(false); view.riderGlow.setVisible(false);
    inPlay = true;
  };

  const refreshLanes = (): void => {
    const th = def.theme;
    const dark = (c: number) => (Math.round(((c >> 16) & 255) * 0.3) << 16) | (Math.round(((c >> 8) & 255) * 0.3) << 8) | Math.round((c & 255) * 0.3);
    lit.forEach((on, i) => {
      view.lamps[i].setTint(on ? th.lamp : dark(th.lamp));
      view.lampGlows[i].setAlpha(on ? 0.9 : 0);
      view.laneTexts[i].setColor(on ? '#' + th.lamp.toString(16).padStart(6, '0') : '#4a4170');
    });
  };

  const ring = (x: number, y: number, tint: number, from: number, to: number, dur: number): void => {
    const r = scene.add.image(x, y, 'pb-ring').setTint(tint).setScale(from).setBlendMode(Phaser.BlendModes.ADD);
    table.add(r);
    table.moveBelow(r as Phaser.GameObjects.GameObject, view.trail as Phaser.GameObjects.GameObject);
    scene.tweens.add({ targets: r, scale: to, alpha: 0, duration: dur, ease: 'Cubic.easeOut', onComplete: () => r.destroy() });
  };

  const onHit = (h: Hit): void => {
    const th = def.theme;
    if (h.kind === 'bumper') {
      const v = view.bumpers[h.id], s = v.r / 36;
      scene.tweens.killTweensOf([v.body, v.cap, v.halo]);
      v.body.setScale(0.82 * s * 1.18); v.cap.setScale(0.95 * s * 1.25); v.halo.setAlpha(1).setScale(1.6 * s);
      scene.tweens.add({ targets: v.body, scale: 0.82 * s, duration: 170, ease: 'Back.easeOut' });
      scene.tweens.add({ targets: v.cap, scale: 0.95 * s, duration: 170, ease: 'Back.easeOut' });
      scene.tweens.add({ targets: v.halo, alpha: 0.25, scale: 1.1 * s, duration: 380 });
      ring(v.body.x, v.body.y, th.bumper, 0.6 * s, 1.3 * s, 300);
    } else if (h.kind === 'sling') {
      slingFlash[h.id] = 0.14;
    } else if (h.kind === 'target') {
      const s = world.targets[h.id];
      if (!s.active) return;
      s.active = false;
      view.targetImgs[h.id].setTexture('pb-slot');
      const g = view.targetGlows[h.id];
      g.setAlpha(1);
      scene.tweens.add({ targets: g, alpha: 0, duration: 450 });
      const bi = bankOf[h.id];
      if (world.targets.every((tg, k) => bankOf[k] !== bi || !tg.active)) bankTimers[bi] = 2.2;
    } else if (h.kind === 'wall' && h.speed > 900) ring(h.x, h.y, 0xffffff, 0.1, 0.35, 220);
  };

  /** The bot: a flipper side goes up when the ball comes down onto one of its flippers. */
  const botFlip = (dt: number): void => {
    const b = world.ball;
    for (let side = 0; side < 2; side++) {
      // a flipper that was up comes all the way down before it flips again, so a ball never cradles for long
      if (holdT[side] > 0 && holdT[side] - dt <= 0) cool[side] = 0.25 + Math.random() * 0.35;
      holdT[side] -= dt;
      late[side] -= dt;
      cool[side] -= dt;
    }
    if (inPlay && !ride && !hold) {
      for (const f of world.flippers) {
        const side = f.side === 'L' ? 0 : 1;
        if (holdT[side] > 0 || cool[side] > 0) continue;
        if (near(f, b.x, b.y) && b.vy > -150) {
          // a reaction now and then a little late, so a ball still gets past now and then
          if (late[side] > 0) continue;
          if (late[side] < -0.4 && Math.random() < 0.2) { late[side] = 0.13; continue; }
          holdT[side] = 0.16 + Math.random() * 0.14;
          late[side] = 0;
        }
      }
    }
    const held = [holdT[0] > 0, holdT[1] > 0];
    for (let i = 0; i < 2; i++) {
      // a flip with all four lanes unlit moves the lit lamps along, as in play
      const was = world.flippers.find((f) => (f.side === 'L' ? 0 : 1) === i)!.held;
      if (held[i] && !was && inPlay && !lit.every(Boolean)) {
        lit = i === 0 ? [...lit.slice(1), lit[0]] : [lit[3], ...lit.slice(0, 3)];
        refreshLanes();
      }
    }
    for (const f of world.flippers) f.held = held[f.side === 'L' ? 0 : 1];
  };

  /** The plunger: a moment's wait, a pull of random strength, then let go. */
  const botPlunger = (dt: number, inShooter: boolean): void => {
    const b = world.ball;
    if (!inShooter) { shooterT = 0; charging = false; charge = 0; return; }
    shooterT += dt;
    if (!charging && shooterT > 0.7) { charging = true; charge = 0; chargeTo = 0.55 + Math.random() * 0.45; }
    if (!charging) return;
    charge = Math.min(1, charge + dt / 1.1);
    b.vy = Math.min(b.vy, 0); b.y = Math.min(b.y, PLUNGER_Y + charge * 26);
    if (charge >= chargeTo) {
      b.vy = -(1000 + 1700 * charge);
      ring(LANE_X, PLUNGER_Y, 0xffffff, 0.15, 0.5, 260);
      charging = false; charge = 0; shooterT = -99;
    }
  };

  const drain = (): void => {
    inPlay = false;
    view.ballImg.setVisible(false); view.ballGlow.setVisible(false);
    view.trail.stop();
    drains++;
    if (drains < 3) { waiting = 1.1; return; }
    // three balls on this table: on to another one, quietly
    drains = 0;
    switching = true;
    scene.tweens.add({
      targets: table, alpha: 0, duration: 350,
      onComplete: () => {
        if (!table.active) return;
        loadTable((TABLES.indexOf(def) + 1 + Phaser.Math.Between(0, TABLES.length - 2)) % TABLES.length);
        serve(true);
        camY = Phaser.Math.Clamp(world.ball.y - 640, SCROLL_MIN, SCROLL_MAX);
        switching = false;
        scene.tweens.add({ targets: table, alpha: 1, duration: 450 });
      },
    });
  };

  const holes = (dt: number): void => {
    const b = world.ball;
    holeCd = holeCd.map((v) => Math.max(0, v - dt));
    if (hold) {
      const h = def.holes[hold.i];
      hold.t -= dt;
      const life = 1 - hold.t / HOLD[h.kind];
      holdBall(h, b, life, clock);
      if (h.kind === 'wormhole') view.ballImg.setScale(Math.max(0.1, 1 - life));
      if (hold.t <= 0) {
        holeCd[hold.i] = 0.8;
        hold = null;
        releaseBall(h, b);
        view.ballImg.setScale(1);
        ring(b.x, b.y, def.theme.lamp, 0.1, 0.9, 400);
      }
      return;
    }
    const i = holeToCatch(def, b, holeCd);
    if (i >= 0) {
      hold = { i, t: HOLD[def.holes[i].kind] };
      view.trail.stop();
      ring(def.holes[i].x, def.holes[i].y, def.theme.lamp, 0.2, 1.1, 500);
    }
  };

  const lanes = (): void => {
    const b = world.ball;
    let lane = -1;
    if (Math.abs(b.y - LANE_Y) < 18) LANES.forEach((x, i) => { if (Math.abs(b.x - x) < 26) lane = i; });
    if (lane >= 0 && lane !== inLane && !lit[lane]) {
      lit[lane] = true;
      ring(LANES[lane], LANE_Y + 4, def.theme.lamp, 0.2, 0.6, 300);
      if (lit.every(Boolean)) litReset = 0.9;
      refreshLanes();
    }
    inLane = lane;
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0 || !world) return;
    clock += dt;
    const b = world.ball;
    if (switching) return;
    botFlip(dt);
    const inShooter = inPlay && !ride && b.x > 652 && b.y > PLUNGER_Y - 40;
    botPlunger(dt, inShooter);
    slingFlash = slingFlash.map((v) => Math.max(0, v - dt));
    if (guard && def.guard) {
      const g = def.guard;
      guardT += dt * g.speed * tu.guard;
      const cx = g.cx + Math.sin(guardT) * g.sweep;
      guard.ax = cx - g.half; guard.bx = cx + g.half;
    }
    if (inPlay) {
      const free = !ride && !hold;
      if (free) pullBall(def, b, dt);
      const prevY = b.y;
      for (const h of step(world, dt, free)) onHit(h);
      if (ride) {
        const done = rideAdvance(ride, paths[ride.r], lens[ride.r], b, dt);
        view.riderImg.setPosition(b.x, b.y); view.riderGlow.setPosition(b.x, b.y);
        if (done) {
          rideExit(def, ride, paths[ride.r], b);
          ride = null;
          view.riderImg.setVisible(false); view.riderGlow.setVisible(false);
          view.ballImg.setVisible(true); view.ballGlow.setVisible(true);
        }
      } else {
        holes(dt);
        if (!hold) {
          const r = rampToRide(def, b);
          if (r) {
            ride = r;
            view.ballImg.setVisible(false); view.ballGlow.setVisible(false);
            view.riderImg.setVisible(true); view.riderGlow.setVisible(true);
            view.trail.stop();
          }
          def.spinners.forEach((sp, i) => {
            if (b.x > sp.x0 && b.x < sp.x1 && (prevY - sp.y) * (b.y - sp.y) < 0) spinPending[i] += Phaser.Math.Clamp(Math.round(Math.abs(b.vy) / 140), 2, 22);
          });
          lanes();
        }
      }
      // the Play scene's anti-stall shove for a ball resting off the flippers
      if (Math.hypot(b.vx, b.vy) < 25 && free && !inShooter && !world.flippers.some((f) => f.held) && b.y < PIVOT_Y - 60) {
        stall += dt;
        if (stall > 1.5) { stall = 0; b.vx += (Math.random() < 0.5 ? -1 : 1) * 120; b.vy -= 200; }
      } else stall = 0;
      if (!ride && b.y > DRAIN_Y) drain();
    } else {
      step(world, dt, false);
      if (waiting > 0) { waiting -= dt; if (waiting <= 0) serve(false); }
    }
    if (litReset > 0) { litReset -= dt; if (litReset <= 0) { lit = [false, false, false, false]; refreshLanes(); } }
    bankTimers.forEach((tmr, bi) => {
      if (tmr <= 0) return;
      bankTimers[bi] = tmr - dt;
      if (bankTimers[bi] > 0) return;
      const near = bankTargets(def.banks[bi]).some(([x, y]) => Math.hypot(b.x - x, b.y - y) < 50);
      if (near) { bankTimers[bi] = 0.3; return; }
      world.targets.forEach((s, k) => { if (bankOf[k] === bi) { s.active = true; view.targetImgs[k].setTexture('pb-target'); } });
    });
    def.spinners.forEach((_, i) => {
      const img = view.spinnerImgs[i];
      if (spinPending[i] <= 0) { spinPhase[i] = 0; img.setScale(img.scaleX, 1); return; }
      spinPhase[i] += dt * 22;
      while (spinPhase[i] >= Math.PI && spinPending[i] > 0) { spinPhase[i] -= Math.PI; spinPending[i]--; }
      img.setScale(img.scaleX, Math.max(0.12, Math.abs(Math.cos(spinPhase[i]))));
    });
    render(inShooter, dt);
  };

  const render = (inShooter: boolean, dt: number): void => {
    const b = world.ball, th = def.theme;
    view.ballImg.setPosition(b.x, b.y);
    view.ballGlow.setPosition(b.x, b.y);
    const fast = Math.hypot(b.vx, b.vy) > 800;
    if (inPlay && fast && !ride && !hold) { view.trail.setPosition(b.x, b.y); if (!view.trail.emitting) view.trail.start(); }
    else if (view.trail.emitting) view.trail.stop();
    view.flipImgs.forEach((img, i) => img.setRotation(world.flippers[i].angle));
    drawSlingsAndGuard(view.fxGfx, th, slingFlash, guard);
    drawPlunger(view.plungerGfx, th, inShooter ? charge * 26 : 0);
    const blink = (Math.sin(clock * 7) + 1) / 2;
    def.holes.forEach((h, i) => {
      view.holeGlows[i].setAlpha(hold?.i === i ? 1 : 0.3 + blink * 0.35);
      const spin = view.holeSpins[i];
      if (spin) spin.rotation += dt * (h.kind === 'vortex' ? (hold?.i === i ? 9 : 2.5) : -1.5);
    });
    for (const ins of view.inserts) { ins.lamp.setAlpha(0.4 + blink * 0.6); ins.glow.setAlpha(blink * 0.7); }
    const on = Math.floor(clock / 1.5) % 4;
    view.arrows.forEach((a, i) => a.setAlpha(i < on ? 1 : i === on ? 0.3 + blink * 0.6 : 0.18));
    // the view follows the ball up and down the table, as the Play scene's camera does
    const focus = inPlay ? b.y : PLUNGER_Y;
    const target = Phaser.Math.Clamp(focus - VIEW_H / 2, SCROLL_MIN, SCROLL_MAX);
    camY += (target - camY) * (1 - Math.exp(-dt * 7));
    place();
  };

  loadTable(Phaser.Math.Between(0, TABLES.length - 1));
  serve(true);
  camY = Phaser.Math.Clamp(world.ball.y - VIEW_H / 2, SCROLL_MIN, SCROLL_MAX);
  place();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}

/** Whether the ball is over a flipper at rest, close enough for a flip to strike it. */
function near(f: Flipper, x: number, y: number): boolean {
  const [tx, ty] = flipperTip({ ...f, angle: f.rest });
  const dx = tx - f.px, dy = ty - f.py, l2 = dx * dx + dy * dy;
  const k = Math.max(0, Math.min(1, ((x - f.px) * dx + (y - f.py) * dy) / l2));
  const cx = f.px + dx * k, cy = f.py + dy * k;
  return Math.hypot(x - cx, y - cy) < f.r0 + BALL_R + 30 * f.scale && y < cy + 6;
}
