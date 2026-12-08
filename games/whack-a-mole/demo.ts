import Phaser from 'phaser';
import {
  type Kind, ANIMALS, XS, YS, POP_MS, buildScenery, makeHole, makeMalletTexture, raiseCritter, lowerCritter, swingMallet,
} from './view';
import { menuFrame, sidePanels } from './frame';
import { paintGarden } from './sides';

// The menu's live backdrop, an arcade cabinet's attract mode: critters pop out of the real garden's
// nine holes (the Play scene's scenery, holes, critter sprites, mallet, sparks and leaves, at the
// Play scene's places) at round 4's pace (its pop rate, critters up at once, up time and bomb odds),
// and a bot whacks them with the mallet after a human-like delay. It leaves the bombs alone and lets a
// critter get away now and then. It never touches the score, the best, the platform or the sound,
// opens with critters already up, sits at depth -100 and below, under the menu theme's vignette
// (-50), and stops with the menu. Landscape frames the garden in the middle as the Play scene
// does (frame.ts), with the side lawns and the picket fences beside it.

interface Spot { x: number; y: number; img: Phaser.GameObjects.Image; kind: Kind | null; up: boolean; t: number; fuse?: Phaser.GameObjects.Particles.ParticleEmitter }

const D = -100;
const ROUND = 4;
/** Round 4 of PlayScene.pop / updateGame. */
const MAX_UP = Math.min(4, 1 + Math.ceil(ROUND / 2));
const BOMB_CHANCE = Math.min(0.3, 0.1 + 0.035 * (ROUND - 1));
const UP_TIME = Math.max(0.5, 1.25 - 0.1 * (ROUND - 1));
const PACE = Math.max(0.32, 0.95 - 0.09 * (ROUND - 1));

export function attractGarden(scene: Phaser.Scene): void {
  const base = D - 30;
  const frame = menuFrame(scene);
  if (frame.land) sidePanels(scene, 'wm-sides-menu', frame.screen, -160, paintGarden(scene, false)).setData('screen', true);
  buildScenery(scene, base, true);
  makeMalletTexture(scene);
  const spots: Spot[] = [];
  for (let i = 0; i < 9; i++) {
    const x = XS[i % 3], y = YS[Math.floor(i / 3)];
    spots.push({ x, y, img: makeHole(scene, x, y, base), kind: null, up: false, t: 0 });
  }
  const mallet = scene.add.image(0, 0, 'wm-mallet').setOrigin(0.5, 1).setDepth(D - 2).setVisible(false);
  const sparks = scene.add.particles(0, 0, 'wm-spark', {
    speed: { min: 120, max: 320 }, scale: { start: 0.16, end: 0 }, lifespan: 450, blendMode: 'ADD',
    tint: [0xffd23f, 0xffffff], emitting: false,
  }).setDepth(D - 4);
  const leaves = scene.add.particles(0, 0, 'wm-leaf', {
    speed: { min: 60, max: 200 }, angle: { min: 200, max: 340 }, gravityY: 500, rotate: { min: 0, max: 360 },
    scale: { start: 0.5, end: 0.2 }, lifespan: 700, emitting: false,
  }).setDepth(D - 4);

  let spawnCd = 0.4, botCd = 0.3;

  const hide = (s: Spot): void => {
    if (s.kind === null) return;
    s.fuse?.destroy(); s.fuse = undefined;
    s.up = false;
    lowerCritter(scene, s.img, s.y, () => { s.kind = null; });
  };

  const pop = (s?: Spot): void => {
    const free = spots.filter((h) => h.kind === null);
    if (!free.length || 9 - free.length >= MAX_UP) return;
    const h = s ?? Phaser.Utils.Array.GetRandom(free);
    const kind: Kind = Math.random() < BOMB_CHANCE ? 'bomb' : Math.random() < 0.08 ? 'gold' : 'animal';
    h.kind = kind; h.up = true;
    h.fuse = raiseCritter(scene, h.img, h.x, h.y, kind, Phaser.Utils.Array.GetRandom(ANIMALS), base + 3);
    if (kind === 'gold') sparks.explode(10, h.x, h.y - 60);
    h.t = (POP_MS / 1000) + UP_TIME * (kind === 'gold' ? 0.7 : kind === 'bomb' ? 1.4 : 1) * Phaser.Math.Between(85, 115) / 100;
  };

  const whack = (s: Spot): void => {
    swingMallet(scene, mallet, s.x, s.y);
    const img = s.img;
    sparks.explode(s.kind === 'gold' ? 18 : 8, s.x, s.y - 60);
    leaves.explode(5, s.x, s.y);
    scene.tweens.killTweensOf(img);
    const sx = img.scaleX, gold = s.kind === 'gold';
    img.setTintFill(0xffffff);
    scene.time.delayedCall(60, () => { img.clearTint(); if (gold) img.setTint(0xffe27a); });
    scene.tweens.add({ targets: img, scaleY: sx * 0.65, scaleX: sx * 1.2, y: img.y + 18, duration: 80, yoyo: true });
    s.up = false;
    s.t = 0.2;
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0) return;
    for (const s of spots) {
      if (s.kind === null) continue;
      s.t -= dt;
      if (s.t <= 0) hide(s);
    }
    spawnCd -= dt;
    if (spawnCd <= 0) {
      pop();
      if (Math.random() < 0.25) pop();
      spawnCd = PACE * Phaser.Math.Between(80, 120) / 100;
    }
    // the bot: after a short reaction it whacks the critter that has been up longest; one in six gets away
    botCd -= dt;
    if (botCd <= 0) {
      const targets = spots.filter((s) => s.up && s.kind !== 'bomb' && s.kind !== null && s.img.y < s.y);
      if (targets.length) {
        const s = targets.reduce((a, b) => (a.t < b.t ? a : b));
        if (Math.random() < 0.84) whack(s);
        else s.up = false;
        botCd = 0.22 + Math.random() * 0.3;
      } else botCd = 0.08;
    }
  };

  // it opens mid-round: three critters already up
  for (const i of [0, 4, 8]) pop(spots[i]);
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
