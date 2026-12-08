import Phaser from 'phaser';
import { rng } from '@core';
import { WORLD_W, BLAST, makeRound, fly, crater, tankPose, groundAt, aiAim, type Shot } from './world';
import { makeArt } from './art';
import {
  drawSky, paintGroundCanvas, tankView, crewPose, placeTankView, treeImage, fellTree, puff, muzzleFlash, blast, wreckTank, drawTrail,
  type TankView,
} from './view';

// The menu's live backdrop: an attract mode. Two computer gunners trade shots across a real round
// (world.ts: the same hills, flight, craters and aim search; view.ts: the Play scene's sky, ground,
// trees, tanks, commanders, smoke and blasts), each turning its barrel, charging its power and
// firing as the CPU does in play, a little sharper with every shot. The round is framed as the Play
// camera frames it (the lower tank's ground about where play puts it), centred on the duel, with
// the second round's spread so the tanks stand at the sides, beside the menu's buttons. It opens
// mid-round (craters already dug), and when a tank is destroyed a new round is dealt quietly. No sound, score or platform calls; everything sits below the menu's
// vignette (depth -50) and stops with the menu.

const D = -200;
const W = 1280, H = 720;
const CHARGE_MS = 1700;
const GROUND_Y = 452;          // where the lower tank stands on the screen (about where play puts it)

interface Gunner { v: TankView; x: number; y: number; rot: number; deg: number; shownDeg: number; alive: boolean; shots: number }
interface Tree { img: Phaser.GameObjects.Image; x: number }

export function duelDemo(scene: Phaser.Scene): void {
  makeArt(scene);
  const dirt = scene.textures.get('tt-dirt').getSourceImage() as HTMLImageElement;
  if (!scene.textures.exists('tt-ground-menu')) scene.textures.createCanvas('tt-ground-menu', W, H);
  const groundTex = scene.textures.get('tt-ground-menu') as Phaser.Textures.CanvasTexture;
  scene.add.image(0, 0, 'tt-ground-menu').setOrigin(0).setDepth(D + 10);
  const trail = scene.add.graphics().setDepth(D + 29);
  const meter = scene.add.graphics().setDepth(D + 46);
  const shellGlow = scene.add.image(0, 0, 'tt-glow').setDepth(D + 30).setTint(0xffb347).setBlendMode(Phaser.BlendModes.ADD).setScale(0.35).setVisible(false);
  const shell = scene.add.image(0, 0, 'tt-shell').setDepth(D + 31).setVisible(false);
  const tanks: Gunner[] = [0, 1].map((seat) => ({
    v: tankView(scene, seat as 0 | 1, seat === 0 ? 'pc' : 'op', D), x: 0, y: 0, rot: 0, deg: 45, shownDeg: 45, alive: true, shots: 0,
  }));

  let heights = new Float32Array(WORLD_W + 1);
  const grass = new Uint8Array(WORLD_W + 1);
  let sky: Phaser.GameObjects.GameObject[] = [];
  let clouds: Phaser.GameObjects.Image[] = [];
  let trees: Tree[] = [];
  let phase: 'wait' | 'turn' | 'charge' | 'flight' | 'end' = 'wait';
  let turn: 0 | 1 = 0, wind = 0, timer = 0, gen = 0;
  let degFrom = 0, degTo = 0, turnT = 0, turnMs = 1, power = 50, chargeT = 0, chargeMs = 1, standIn = 0, smokeCd = 0;
  let shot: Shot | null = null, flightIdx = 0;
  const ground = (x: number): number => groundAt(heights, x);

  const paint = (): void => { paintGroundCanvas(groundTex.getContext(), heights, grass, dirt, W); groundTex.refresh(); };
  const nextWind = (): number => Math.round((Math.random() - 0.5) * 2 * 0.031 * 1000) / 1000;
  const place = (g: Gunner): void => { const p = placeTankView(g.v, heights, g.x, g.shownDeg); g.y = p.y; g.rot = p.rot; };

  /** A new round, part-way through: the hills shifted so the duel fills the screen, craters dug. */
  const build = (): void => {
    gen++;
    for (const o of sky) o.destroy();
    for (const t of trees) { scene.tweens.killTweensOf(t.img); t.img.destroy(); }
    // the second round's spread: the tanks stand at the screen's sides, beside the menu's buttons
    const round = makeRound(rng.seeded(rng.int(1, 2 ** 30)), 1);
    const mid = (round.x[0] + round.x[1]) / 2, ox = Math.round(mid - W / 2);
    const dy = GROUND_Y - Math.max(round.heights[round.x[0]], round.heights[round.x[1]]);
    heights = new Float32Array(WORLD_W + 1);
    for (let x = 0; x <= WORLD_W; x++) heights[x] = Math.min(712, round.heights[Math.max(0, Math.min(WORLD_W, x + ox))] + dy);
    grass.fill(1);
    tanks.forEach((g, i) => {
      g.x = round.x[i] - ox; g.deg = g.shownDeg = i === 0 ? 45 : 135; g.alive = true; g.shots = rng.int(0, 2);
      scene.tweens.killTweensOf([g.v.c, g.v.barrel]);
      g.v.c.setAlpha(1).setScale(1).setAngle(0); g.v.barrel.setX(0);
      g.v.body.clearTint(); g.v.barrel.setVisible(true); g.v.crew.setVisible(true);
      crewPose(g.v, 'front');
      place(g);
    });
    // a few craters already dug between the tanks
    for (let k = rng.int(2, 4); k > 0; k--) {
      const cx = rng.int(Math.round(tanks[0].x + 90), Math.round(tanks[1].x - 90));
      const [c0, c1] = crater(heights, cx, ground(cx));
      for (let x = c0; x <= c1; x++) grass[x] = 0;
    }
    trees = round.trees.map((spec) => ({ spec, x: spec.x - ox })).filter((t) => t.x > -60 && t.x < W + 60)
      .map((t) => ({ img: treeImage(scene, { ...t.spec, x: t.x }, ground(t.x), D), x: t.x }));
    const parts = drawSky(scene, rng.int(0, 3), { D, dy: dy * 0.9, key: 'tt-mtn-menu' });
    sky = parts.objs; clouds = parts.clouds;
    paint();
    for (const g of tanks) place(g);
    turn = rng.chance(0.5) ? 0 : 1; wind = nextWind();
    phase = 'wait'; timer = 0.7; shot = null;
    shell.setVisible(false); shellGlow.setVisible(false); trail.clear(); meter.clear();
  };

  const fire = (g: Gunner): void => {
    g.shownDeg = g.deg;
    place(g);
    const s = fly(heights, tanks.map((o) => o.x), g.x, g.deg, power, wind);
    shot = s; flightIdx = 0; phase = 'flight'; g.shots++;
    crewPose(g.v, 'action2'); standIn = 0.45;
    const mx = s.path[0], my = s.path[1], a = (g.deg * Math.PI) / 180;
    muzzleFlash(scene, mx, my, D);
    for (let i = 0; i < 4; i++) puff(scene, mx + Math.cos(a) * i * 8, my - Math.sin(a) * i * 8, 'smokewhite', 0.25 + i * 0.05, 700 + i * 120, wind, D);
    const bx = g.v.barrel.x;
    scene.tweens.add({ targets: g.v.barrel, x: bx - 7, duration: 60, yoyo: true, ease: 'Quad.easeOut' });
    scene.tweens.add({ targets: g.v.c, angle: g.v.c.angle + (g.v.seat === 0 ? -2.5 : 2.5), duration: 70, yoyo: true });
    shell.setVisible(true).setPosition(mx, my); shellGlow.setVisible(true).setPosition(mx, my);
    trail.clear().setAlpha(1);
  };

  const impact = (s: Shot): void => {
    shell.setVisible(false); shellGlow.setVisible(false);
    scene.tweens.add({ targets: trail, alpha: 0, duration: 500, onComplete: () => { trail.clear().setAlpha(1); } });
    phase = 'wait'; timer = 1.1;
    turn = turn === 0 ? 1 : 0;
    wind = nextWind();
    if (s.kind === 'out') return;
    blast(scene, s.x, s.y, s.kill !== null ? 1.35 : 1, wind, ground, D);
    const [c0, c1] = crater(heights, s.x, s.y, BLAST);
    for (let x = Math.max(0, c0); x <= Math.min(WORLD_W, c1); x++) grass[x] = 0;
    paint();
    trees = trees.filter((t) => {
      const d = Math.hypot(t.x - s.x, ground(t.x) - s.y);
      if (d < 75) { fellTree(scene, t.img, t.x >= s.x ? 1 : -1); return false; }
      if (d < 140) t.img.setY(ground(t.x) + 4);
      return true;
    });
    for (const g of tanks) {
      const p = tankPose(heights, g.x);
      if (Math.abs(p.y - g.y) > 1 || Math.abs(p.rot - g.rot) > 0.01) {
        g.y = p.y; g.rot = p.rot;
        scene.tweens.add({ targets: g.v.c, y: p.y, rotation: p.rot, duration: 260, ease: 'Bounce.easeOut' });
      }
    }
    if (s.kill !== null) {
      const dead = tanks[s.kill];
      dead.alive = false;
      blast(scene, dead.x, dead.y - 20, 1.6, wind, ground, D);
      const at = gen;
      scene.time.delayedCall(260, () => { if (at === gen) blast(scene, dead.x + rng.int(-30, 30), dead.y - 30, 1.1, wind, ground, D); });
      wreckTank(scene, dead.v, dead.x, dead.y, dead.rot, dead.shownDeg, ground, (fx, fy) => puff(scene, fx, fy, 'smokegrey', 0.3, 700, wind, D), D);
      const champ = tanks[1 - s.kill];
      if (champ.alive) crewPose(champ.v, 'cheer1');
      phase = 'end'; timer = 3.4;
    }
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    const g = tanks[turn];
    if (phase === 'wait' || phase === 'end') {
      timer -= dt;
      if (phase === 'end') {
        smokeCd -= dt;
        const dead = tanks.find((o) => !o.alive);
        if (dead && smokeCd <= 0) { smokeCd = 0.26; puff(scene, dead.x + rng.int(-14, 14), dead.y - 34, 'smokegrey', 0.32, 1500, wind, D); }
        const champ = tanks.find((o) => o.alive);
        if (champ) crewPose(champ.v, Math.floor(timer * 4) % 2 ? 'cheer1' : 'cheer2');
        if (timer <= 0) build();
      } else if (timer <= 0) {
        // the CPU's own aim search, a little sharper with every shot
        const skill = Math.min(0.85, 0.15 + g.shots * 0.14);
        const aim = aiAim(heights, tanks.map((o) => o.x), g.v.seat, wind, skill, Math.random);
        for (const o of tanks) if (o.alive) crewPose(o.v, o === g ? 'stand' : 'front');
        degFrom = g.deg; degTo = aim.deg; power = Math.round(aim.power);
        turnMs = Math.min(900, 250 + Math.abs(aim.deg - g.deg) * 12) + 150; turnT = 0;
        phase = 'turn';
      }
    } else if (phase === 'turn') {
      turnT += delta;
      const k = Math.min(1, turnT / (turnMs - 150));
      g.deg = degFrom + (degTo - degFrom) * (0.5 - Math.cos(Math.PI * k) / 2);
      if (turnT >= turnMs) { phase = 'charge'; chargeT = 0; chargeMs = ((power - 10) / 90) * CHARGE_MS; crewPose(g.v, 'action1'); }
    } else if (phase === 'charge') {
      chargeT += delta;
      if (chargeT >= chargeMs) { meter.clear(); fire(g); }
    } else if (phase === 'flight' && shot) {
      const s = shot;
      const prev = Math.floor(flightIdx);
      flightIdx = Math.min(s.steps - 1, flightIdx + dt * 60 * (s.steps > 260 ? 1.45 : 1.15));
      const i = Math.floor(flightIdx);
      const x = s.path[i * 2], y = s.path[i * 2 + 1];
      const px = s.path[Math.max(0, i - 1) * 2], py = s.path[Math.max(0, i - 1) * 2 + 1];
      shell.setPosition(x, y).setRotation(Math.atan2(y - py, x - px));
      shellGlow.setPosition(x, y);
      if (i > prev) drawTrail(trail, s.path, i);
      if (i >= s.steps - 1) { shot = null; impact(s); }
    }
    // the power bar over the charging tank, as in play
    meter.clear();
    if (phase === 'charge') {
      const f = Math.min(1, chargeT / CHARGE_MS);
      const x = g.x - 40, y = g.y - 112;
      meter.fillStyle(0x0b1020, 0.7).fillRoundedRect(x - 3, y - 3, 86, 16, 8);
      meter.fillStyle(f < 0.5 ? 0x5dff7a : f < 0.85 ? 0xffd23f : 0xff5a5a, 1).fillRoundedRect(x, y, Math.max(8, 80 * f), 10, 5);
    }
    if (standIn > 0) { standIn -= dt; if (standIn <= 0 && tanks.every((o) => o.alive)) for (const o of tanks) crewPose(o.v, o === tanks[turn] ? 'stand' : 'front'); }
    // barrels turn smoothly towards their aim; tanks follow the ground; the engines rumble
    for (const o of tanks) {
      if (!o.alive) continue;
      o.shownDeg += (o.deg - o.shownDeg) * Math.min(1, dt * 18);
      if (!scene.tweens.isTweening(o.v.c)) place(o);
      else o.v.barrel.setRotation(-(o.shownDeg * Math.PI) / 180 - o.v.c.rotation);
      o.v.body.setY(Math.sin(scene.time.now / 70 + o.v.seat) * 0.6);
    }
    for (const c of clouds) {
      c.x += (wind * 2600 + 6) * dt;
      if (c.x > WORLD_W + 300) c.x = -300;
      if (c.x < -300) c.x = WORLD_W + 300;
    }
  };

  build();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
