import Phaser from 'phaser';
import {
  CX, CY, R0, RMIN, WR, DASH_CD, RED, BLUE, type Body, type In, makeSumoTextures, drawDohyo, driveBody, collideBodies, rivalInput,
} from './dohyo';
import { menuFieldCamera } from './frame';
import { FIELD_REGION, paintSides } from './sides';

// The menu's live backdrop, an arcade cabinet's attract mode: two bots wrestle on the real dohyo
// (dohyo.ts: the Play scene's hall, platform, ring, wrestlers, movement, contact and the rival's AI,
// at the Play scene's place). Each bout runs as in play: the ring shrinks after 5 s, a wrestler
// pushed past the rope loses, then both go back to their marks. It never touches the score, the
// best, the platform or the sound; it opens mid-bout, sits at depth -100 and below under the menu
// theme's vignette (-50) and stops with the menu.

const D = -100;
const SHRINK_AT = 5, SHRINK_RATE = 6;

interface Bot extends Body {
  img: Phaser.GameObjects.Image; base: Phaser.GameObjects.Ellipse;
  inp: In; think: number; skill: number; spin: number;
}

export function attractBout(scene: Phaser.Scene): void {
  makeSumoTextures(scene);
  // landscape: the dohyo framed as in the Play scene, by a camera of its own, in the same hall
  const view = menuFieldCamera(scene, FIELD_REGION, -50);
  if (view.land) {
    const key = 'sm-sides';
    if (!scene.textures.exists(key)) {
      const tex = scene.textures.createCanvas(key, scene.scale.width, scene.scale.height);
      if (tex) { paintSides(tex.getContext(), tex.width, tex.height, view.screen); tex.refresh(); }
    }
    scene.add.image(FIELD_REGION.x + FIELD_REGION.w / 2, FIELD_REGION.y + FIELD_REGION.h / 2, key).setScale(1 / view.zoom).setDepth(D - 20);
  }
  scene.add.image(0, 0, 'sm-hall').setOrigin(0).setDepth(D - 8);
  scene.add.image(CX, CY, 'sm-plat').setDisplaySize(R0 * 2 + 90, R0 * 2 + 90).setDepth(D - 7);
  const ringG = scene.add.graphics().setDepth(D - 6);
  const fxG = scene.add.graphics().setDepth(D);
  const dust = scene.add.particles(0, 0, 'sm-dust', {
    lifespan: 420, speed: { min: 20, max: 90 }, scale: { start: 0.9, end: 0 }, alpha: { start: 0.55, end: 0 }, emitting: false,
  }).setDepth(D - 5);
  const burst = scene.add.particles(0, 0, 'sm-dust', {
    lifespan: 380, speed: { min: 80, max: 260 }, scale: { start: 1, end: 0 }, alpha: { start: 0.9, end: 0 }, emitting: false,
    tint: [0xffd23f, 0xffffff, 0xe0c090],
  }).setDepth(D - 1);
  const bot = (x: number, y: number, face: number, key: string, col: number, skill: number): Bot => ({
    x, y, vx: 0, vy: 0, face, dashT: 0, cd: 0, out: false, spin: 0, inp: { x: 0, y: 0, dash: false }, think: 0, skill,
    base: scene.add.ellipse(x, y + 6, WR * 2 + 16, WR * 2 + 10, col, 0.35).setStrokeStyle(4, col, 0.9).setDepth(D - 4),
    img: scene.add.image(x, y, key).setDisplaySize(WR * 2.6, WR * 2.6).setRotation(face).setDepth(D - 2),
  });
  const red = bot(CX - 60, CY + 40, -2.4, 'sm-red', RED, 0.62);
  const blue = bot(CX + 30, CY - 40, 0.8, 'sm-blue', BLUE, 0.55);
  const both = [red, blue];
  let phase: 'count' | 'live' | 'over' = 'live', phaseT = 0, boutT = 3, ring = R0, bumpT = 0;

  const reset = (): void => {
    for (const [w, y, face] of [[red, CY + 95, -Math.PI / 2], [blue, CY - 95, Math.PI / 2]] as const) {
      w.x = CX; w.y = y; w.vx = w.vy = 0; w.face = face; w.dashT = 0; w.cd = 0; w.out = false; w.spin = 0;
      w.img.setAlpha(1).setScale(1).setDisplaySize(WR * 2.6, WR * 2.6);
      w.base.setAlpha(1).setScale(1);
    }
    // the rivals' skills swap a little each bout, so either side can win
    red.skill = 0.45 + Math.random() * 0.3; blue.skill = 0.45 + Math.random() * 0.3;
    phase = 'count'; phaseT = 0; boutT = 0; ring = R0;
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    phaseT += dt;
    if (phase === 'count') {
      if (phaseT >= 1.2) { phase = 'live'; phaseT = 0; (Math.random() < 0.5 ? red : blue).cd = 1; }
    } else if (phase === 'live') {
      boutT += dt;
      if (boutT > SHRINK_AT) ring = Math.max(RMIN, R0 - (boutT - SHRINK_AT) * SHRINK_RATE);
      for (const [w, o] of [[red, blue], [blue, red]] as const) {
        w.think -= dt;
        if (w.think <= 0) { w.think = 0.22 - w.skill * 0.15; w.inp = rivalInput(w, o, ring, w.skill, 1); }
      }
      const SUB = 4, h = dt / SUB;
      for (let s = 0; s < SUB; s++) {
        for (const w of both) {
          const d = driveBody(w, s === 0 ? w.inp : { ...w.inp, dash: false }, h);
          if (d) { burst.setParticleTint(0xe0c090); burst.explode(8, d.x - d.dx * WR, d.y - d.dy * WR); }
        }
        const hit = collideBodies(red, blue);
        if (hit && hit.vn > 60 && scene.time.now - bumpT > 120) { bumpT = scene.time.now; burst.explode(hit.vn > 500 ? 16 : 7, hit.x, hit.y); }
      }
      for (const w of both) w.inp.dash = false;
      const outR = Math.hypot(red.x - CX, red.y - CY) > ring + WR * 0.2, outB = Math.hypot(blue.x - CX, blue.y - CY) > ring + WR * 0.2;
      if (outR || outB) {
        let loser = outR ? red : blue;
        if (outR && outB) loser = Math.hypot(red.x - CX, red.y - CY) > Math.hypot(blue.x - CX, blue.y - CY) ? red : blue;
        loser.out = true;
        phase = 'over'; phaseT = 0;
        scene.tweens.add({ targets: loser.img, scale: loser.img.scale * 0.75, alpha: 0.6, duration: 500, ease: 'Quad.easeIn' });
        scene.tweens.add({ targets: loser.base, alpha: 0, duration: 400 });
        burst.explode(24, loser.x, loser.y);
      }
    } else {
      for (const w of both) { w.x += w.vx * dt; w.y += w.vy * dt; w.vx *= Math.exp(-3 * dt); w.vy *= Math.exp(-3 * dt); }
      if (phaseT >= 2) reset();
    }
    // the images, the dust behind fast wrestlers, the ring and the dash cooldown arcs (as in play)
    for (const w of both) {
      if (w.out) w.spin += 0.06;
      w.img.setPosition(w.x, w.y).setRotation(w.face + w.spin);
      w.base.setPosition(w.x, w.y + 6);
      const sp = Math.hypot(w.vx, w.vy);
      if (sp > 240 && Math.random() < 0.5) dust.emitParticleAt(w.x - (w.vx / sp) * WR, w.y - (w.vy / sp) * WR, 1);
    }
    drawDohyo(ringG, ring, scene.time.now);
    fxG.clear();
    for (const w of both) {
      if (w.out) continue;
      const k = 1 - w.cd / DASH_CD;
      if (k < 1) fxG.lineStyle(5, 0xffffff, 0.7).beginPath().arc(w.x, w.y + 6, WR + 14, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2).strokePath();
      if (w.dashT > 0) fxG.lineStyle(6, 0xffd23f, 0.8).strokeCircle(w.x, w.y, WR + 6);
    }
  };

  update(0, 16);
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
