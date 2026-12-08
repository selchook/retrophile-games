// The table as the player sees it: the painted playfield and every part on it (inserts, holes,
// spinners, rollover lanes, drop targets, pop bumpers, the ball and its trail, the ramps, the apron
// and the flippers), plus the slingshots, the moving guard and the plunger drawn each frame. Shared
// by the Play scene and the menu's attract mode (demo.ts), so the backdrop is the real table.
import Phaser from 'phaser';
import { t, txt } from '@core';
import { BALL_R, LANE_X, LANES, LANE_Y, PIVOT_Y, PLUNGER_Y, SLING_L, SLING_R, type Pt, type Seg, type World } from './table';
import type { TableDef, Theme } from './tables';
import type { Mission } from './tables';
import { paintTable, paintApron, paintRamps, insertsOf, PROGRESS, APRON_Y } from './art';

export const LETTERS = ['A', 'Y', 'V', 'A'];

export interface BumperView { body: Phaser.GameObjects.Image; cap: Phaser.GameObjects.Image; halo: Phaser.GameObjects.Image; r: number }
export interface InsertView { lamp: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; missions: Mission[] }

export interface TableView {
  flipImgs: Phaser.GameObjects.Image[];
  bumpers: BumperView[];
  targetImgs: Phaser.GameObjects.Image[];
  targetGlows: Phaser.GameObjects.Image[];
  lamps: Phaser.GameObjects.Image[];
  lampGlows: Phaser.GameObjects.Image[];
  laneTexts: Phaser.GameObjects.Text[];
  inserts: InsertView[];
  arrows: Phaser.GameObjects.Image[];
  spinnerImgs: Phaser.GameObjects.Image[];
  holeGlows: Phaser.GameObjects.Image[];
  holeSpins: (Phaser.GameObjects.Image | null)[];
  fxGfx: Phaser.GameObjects.Graphics;
  plungerGfx: Phaser.GameObjects.Graphics;
  trail: Phaser.GameObjects.Particles.ParticleEmitter;
  ballGlow: Phaser.GameObjects.Image;
  ballImg: Phaser.GameObjects.Image;
  riderGlow: Phaser.GameObjects.Image;
  riderImg: Phaser.GameObjects.Image;
  saveGlow: Phaser.GameObjects.Image;
  saveText: Phaser.GameObjects.Text;
  launchHint: Phaser.GameObjects.Text;
}

export const hexColor = (s: string): number => Phaser.Display.Color.HexStringToColor(s).color;

/** Builds table `def` into `table` (emptied first) and returns its parts. */
export function buildTableView(scene: Phaser.Scene, table: Phaser.GameObjects.Container, def: TableDef, world: World, rampPaths: Pt[][], lang: 'tr' | 'en'): TableView {
  table.removeAll(true);
  const th = def.theme;
  const add = (o: Phaser.GameObjects.GameObject | Phaser.GameObjects.GameObject[]) => table.add(o);
  add(scene.add.image(0, 0, paintTable(scene, def, lang)).setOrigin(0));

  const inserts: InsertView[] = [];
  for (const ins of insertsOf(def)) {
    const glow = scene.add.image(ins.x, ins.y, 'pb-glow').setScale(0.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setTint(th.lamp);
    const lamp = scene.add.image(ins.x, ins.y + 2, 'pb-arrow').setRotation(ins.rot).setScale(0.72).setTint(th.lamp);
    inserts.push({ lamp, glow, missions: ins.missions });
    add([glow, lamp]);
  }
  const arrows: Phaser.GameObjects.Image[] = [];
  for (const [x, y] of PROGRESS) {
    const a = scene.add.image(x, y + 2, 'pb-arrow').setScale(0.72).setAlpha(0.25).setTint(th.lamp);
    arrows.push(a);
    add(a);
  }
  const holeGlows: Phaser.GameObjects.Image[] = [], holeSpins: (Phaser.GameObjects.Image | null)[] = [];
  def.holes.forEach((h) => {
    let spin: Phaser.GameObjects.Image | null = null;
    if (h.kind === 'vortex') spin = scene.add.image(h.x, h.y, 'pb-vortex').setScale(((h.pull ?? 90) * 2) / 220).setAlpha(0.45).setTint(hexColor(th.glow)).setBlendMode(Phaser.BlendModes.ADD);
    if (h.kind === 'wormhole') spin = scene.add.image(h.x, h.y, 'pb-portal').setScale(0.9).setAlpha(0.8).setTint(th.lamp).setBlendMode(Phaser.BlendModes.ADD);
    const glow = scene.add.image(h.x, h.y, 'pb-glow').setScale(0.75).setBlendMode(Phaser.BlendModes.ADD).setTint(th.lamp);
    holeGlows.push(glow); holeSpins.push(spin);
    add(spin ? [spin, glow] : [glow]);
    if (h.kind === 'saucer' || h.kind === 'cannon') add(scene.add.image(h.x, h.y, 'pb-saucer'));
  });
  const spinnerImgs: Phaser.GameObjects.Image[] = [];
  for (const sp of def.spinners) {
    const img = scene.add.image(sp.x, sp.y, 'pb-spinner').setDisplaySize(sp.x1 - sp.x0, 16);
    spinnerImgs.push(img);
    add(img);
  }
  const lamps: Phaser.GameObjects.Image[] = [], lampGlows: Phaser.GameObjects.Image[] = [], laneTexts: Phaser.GameObjects.Text[] = [];
  LANES.forEach((x, i) => {
    const glow = scene.add.image(x, LANE_Y + 4, 'pb-glow').setScale(0.55).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setTint(th.lamp);
    const lamp = scene.add.image(x, LANE_Y + 4, 'pb-lamp');
    const letter = txt(scene, x, LANE_Y + 52, LETTERS[i], { title: true, size: 24, color: '#4a4170', strokeThickness: 4 });
    lampGlows.push(glow); lamps.push(lamp); laneTexts.push(letter);
    add([glow, lamp, letter]);
  });
  const targetImgs: Phaser.GameObjects.Image[] = [], targetGlows: Phaser.GameObjects.Image[] = [];
  for (const s of world.targets) {
    const x = (s.ax + s.bx) / 2, y = (s.ay + s.by) / 2, vert = s.ax === s.bx;
    const glow = scene.add.image(x, y, 'pb-glow').setScale(vert ? 0.3 : 0.6, vert ? 0.6 : 0.3).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setTint(th.target);
    const img = scene.add.image(x, y, 'pb-target').setAngle(vert ? 90 : 0).setTint(th.target);
    targetGlows.push(glow); targetImgs.push(img);
    add([glow, img]);
  }
  const bumpers: BumperView[] = [];
  for (const b of world.bumpers) {
    const s = b.r / 36;
    const shadow = scene.add.image(b.x + 4, b.y + 8, 'pb-glow').setTint(0x000000).setScale(0.75 * s).setAlpha(0.7);
    const halo = scene.add.image(b.x, b.y, 'pb-glow').setScale(1.1 * s).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.25).setTint(th.bumper);
    const body = scene.add.image(b.x, b.y, 'pb-bumper').setScale(0.82 * s).setTint(th.bumper);
    const cap = scene.add.image(b.x, b.y - 2, 'pb-cap').setScale(0.95 * s);
    bumpers.push({ body, cap, halo, r: b.r });
    add([shadow, halo, body, cap]);
  }
  const fxGfx = scene.add.graphics();
  const plungerGfx = scene.add.graphics();
  add([fxGfx, plungerGfx]);

  const trail = scene.add.particles(0, 0, 'pb-glow', {
    speed: 0, lifespan: 260, scale: { start: 0.24, end: 0 }, alpha: { start: 0.5, end: 0 },
    blendMode: Phaser.BlendModes.ADD, frequency: 14, emitting: false, tint: hexColor(th.glow),
  });
  const ballGlow = scene.add.image(LANE_X, PLUNGER_Y, 'pb-glow').setScale(0.42).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD).setTint(hexColor(th.glow));
  const ballImg = scene.add.image(LANE_X, PLUNGER_Y, 'pb-ball');
  add([trail, ballGlow, ballImg]);
  // ramps run over the table; a ball riding one is drawn above it
  if (def.ramps.length) add(scene.add.image(0, 0, paintRamps(scene, def, rampPaths)).setOrigin(0));
  const riderGlow = scene.add.image(0, 0, 'pb-glow').setScale(0.5).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD).setVisible(false).setTint(hexColor(th.glow));
  const riderImg = scene.add.image(0, 0, 'pb-ball').setScale(1.12).setVisible(false);
  add([riderGlow, riderImg]);

  add(scene.add.image(0, APRON_Y, paintApron(scene, th)).setOrigin(0));
  const flipImgs: Phaser.GameObjects.Image[] = [];
  for (const f of world.flippers) {
    const img = scene.add.image(f.px, f.py, 'pb-flipper').setOrigin(16 / 148, 0.5).setRotation(f.angle).setScale(f.scale).setTint(th.flipper);
    flipImgs.push(img);
    add([img, scene.add.image(f.px, f.py, 'pb-pivot').setScale(f.scale)]);
  }
  const saveGlow = scene.add.image(340, PIVOT_Y + 81, 'pb-glow').setScale(1.4, 0.3).setTint(0x5dff7a).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
  const saveText = txt(scene, 340, PIVOT_Y + 81, t('ballSave'), { title: true, size: 12, color: '#5dff7a', strokeThickness: 3 });
  const launchHint = txt(scene, 340, 1690, t('holdLaunch'), { size: 24, color: '#f3f2f2', strokeThickness: 5, align: 'center' }).setVisible(false);
  add([saveGlow, saveText, launchHint]);
  return {
    flipImgs, bumpers, targetImgs, targetGlows, lamps, lampGlows, laneTexts, inserts, arrows, spinnerImgs, holeGlows, holeSpins,
    fxGfx, plungerGfx, trail, ballGlow, ballImg, riderGlow, riderImg, saveGlow, saveText, launchHint,
  };
}

/** The slingshots (lit for a moment after a kick) and the moving guard, drawn each frame. */
export function drawSlingsAndGuard(g: Phaser.GameObjects.Graphics, th: Theme, slingFlash: number[], guard: Seg | null): void {
  g.clear();
  [SLING_L, SLING_R].forEach((s, i) => {
    const lit = slingFlash[i] > 0;
    g.lineStyle(lit ? 22 : 14, th.sling, lit ? 0.55 : 0.2).lineBetween(s.a[0], s.a[1], s.c[0], s.c[1]);
    g.lineStyle(lit ? 9 : 7, lit ? 0xffffff : 0xf2f2f2, 1).lineBetween(s.a[0], s.a[1], s.c[0], s.c[1]);
  });
  if (guard) {
    g.lineStyle(26, th.bumper, 0.22).lineBetween(guard.ax, guard.ay, guard.bx, guard.by);
    g.lineStyle(14, th.bumper, 1).lineBetween(guard.ax, guard.ay, guard.bx, guard.by);
    g.lineStyle(4, 0xffffff, 0.85).lineBetween(guard.ax + 4, guard.ay - 3, guard.bx - 4, guard.by - 3);
  }
}

/** The plunger's spring and tip, pulled back by `pull` px. */
export function drawPlunger(p: Phaser.GameObjects.Graphics, th: Theme, pull: number): void {
  p.clear();
  const top = PLUNGER_Y + BALL_R + 2 + pull;
  p.lineStyle(3, 0xb9c3d1, 1);
  for (let y = top + 8; y < PLUNGER_Y + 60; y += 8) p.lineBetween(LANE_X - 12, y, LANE_X + 12, y + 4);
  p.fillStyle(0xffffff, 1).fillRoundedRect(LANE_X - 19, top - 1, 38, 10, 3);
  p.fillStyle(th.flipper, 1).fillRoundedRect(LANE_X - 18, top, 36, 8, 3);
}
