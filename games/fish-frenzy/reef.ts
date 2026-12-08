import Phaser from 'phaser';
import { rng, txt, t } from '@core';

// The reef: its scenery and its fish (spawning and every fish's swim, puff, chase and red glow),
// shared by the Play scene and the menu's attract-mode demo (demo.ts). The Play scene adds the
// player, eating, bites, scoring and the levels on top; the demo adds a bot in the player's place.
// Every depth is `d` plus the Play scene's own depth, so the demo can draw the same reef below the
// menu (d = -300) and the Play scene where it always was (d = 0).

/** Swimming species: texture key, fish tile number and the fish's visible width inside the 64px tile. */
export const SPECIES = [
  { key: 'ff-fish-green', tile: 73, w: 58 },
  { key: 'ff-fish-pink', tile: 75, w: 44 },
  { key: 'ff-fish-blue', tile: 77, w: 62 },
  { key: 'ff-fish-red', tile: 79, w: 60 },
];
export const PLAYER_W = 58;
const PUFFER_W = 58;
export const SHARK_W = 236;

export const SEA_TOP = 70;
export const SEA_BOTTOM = 640;
export const START_SIZE = 56;
export const MAX_LIVES = 3;
export const TOP_LEVEL = 10;  // the reef stops getting meaner here

type Kind = 'fish' | 'puffer' | 'shark';
export interface Fish {
  img: Phaser.GameObjects.Image;
  kind: Kind;
  size: number;        // body length in px (what is compared with the player)
  baseW: number;       // visible width of the texture at scale 1
  vx: number;
  vy: number;
  t: number;
  puffed: boolean;
  chase: number;       // seconds of chasing left (sharks)
  dead: boolean;
  glow?: Phaser.GameObjects.Ellipse;
  threat?: boolean;    // has glowed red at the player (a meal once the player outgrows it)
}

/** 136, 152 ... 200 at level 5, then 8 px more a level up to 240 at level 10. */
export function targetFor(level: number): number {
  return Math.min(200, 120 + level * 16) + 8 * Phaser.Math.Clamp(level - 5, 0, TOP_LEVEL - 5);
}

/** The shark, drawn once in code. */
export function makeSharkTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('ff-shark')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const body = 0x6f8aa3, dark = 0x4c6378, belly = 0xdfe8ef;
  g.fillStyle(dark).fillTriangle(0, 8, 0, 104, 52, 58);                       // tail
  g.fillStyle(dark).fillTriangle(104, 30, 140, 0, 150, 34);                    // dorsal fin
  g.fillStyle(body).fillEllipse(130, 60, 212, 76);
  g.fillStyle(belly).fillEllipse(150, 74, 150, 34);
  g.fillStyle(body).fillRect(60, 40, 60, 24);
  g.fillStyle(dark).fillTriangle(116, 76, 150, 74, 120, 106);                  // pectoral fin
  g.fillStyle(0xffffff).fillCircle(196, 50, 8);
  g.fillStyle(0x000000).fillCircle(198, 50, 5);
  g.lineStyle(3, dark).lineBetween(160, 46, 156, 66).lineBetween(150, 46, 146, 66).lineBetween(140, 46, 136, 66);
  g.lineStyle(3, 0x2b3a47).lineBetween(204, 72, 232, 66);
  g.fillStyle(0xffffff).fillTriangle(206, 71, 210, 71, 208, 77).fillTriangle(214, 70, 218, 70, 216, 76).fillTriangle(222, 69, 226, 69, 224, 75);
  g.generateTexture('ff-shark', 240, 110);
  g.destroy();
}

/** The water, light rays, sand floor, swaying seaweed and coral and the rising bubbles. */
export function buildSea(scene: Phaser.Scene, d = 0): Phaser.GameObjects.Particles.ParticleEmitter {
  const { width, height } = scene.scale;
  makeSharkTexture(scene);
  const sea = scene.add.graphics().setDepth(d - 20);
  sea.fillGradientStyle(0x56c2ee, 0x56c2ee, 0x0b3560, 0x0b3560, 1).fillRect(0, 0, width, height);
  // light rays
  for (let i = 0; i < 5; i++) {
    const ray = scene.add.triangle(0, 0, 0, 0, 120, 0, 260, 620, 0xffffff, 0.06).setOrigin(0).setPosition(80 + i * 260, -10).setDepth(d - 19);
    scene.tweens.add({ targets: ray, alpha: 0.25, duration: 2000 + i * 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  // sand floor
  for (let x = 32; x < width + 64; x += 64) {
    scene.add.image(x, height - 32, 'ff-sand' + rng.pick([2, 3, 4, 5, 6, 7, 8, 9])).setDepth(d - 5);
  }
  // seaweed, coral and rocks sway gently
  const decos = [28, 29, 30, 32, 34, 48, 10, 11, 12, 14, 64, 65, 70, 47, 51, 82, 84, 86];
  for (let x = 30; x < width; x += rng.int(70, 130)) {
    const k = rng.pick(decos);
    const dc = scene.add.image(x, height - 52, 'ff-deco' + k).setOrigin(0.5, 1).setScale(rng.int(12, 18) / 10).setDepth(d - 6);
    if (k < 80) scene.tweens.add({ targets: dc, angle: rng.pick([-6, 6]), duration: rng.int(1200, 2000), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  return scene.add.particles(0, height - 50, 'ff-bubble', {
    x: { min: 0, max: width }, speedY: { min: -60, max: -130 }, speedX: { min: -12, max: 12 },
    scale: { min: 0.2, max: 0.55 }, alpha: { start: 0.7, end: 0 }, lifespan: 6000, frequency: 260,
  }).setDepth(d - 4);
}

/** What the reef needs from its host each frame: the swimmer it reacts to. */
export interface Swimmer { x: number; y: number; size: number }

export interface ReefHooks {
  /** A positional sound (the Play scene's sfxAt); the demo leaves it out. */
  sfxAt?: (key: string, x: number, o: { volume: number }) => void;
  /** False once the round is over (a shark warned of then stays away). */
  live: () => boolean;
}

/** The reef's fish: spawning, sharks and their warning, and every fish's movement and glow. */
export class Reef {
  fish: Fish[] = [];
  level = 1;

  constructor(private scene: Phaser.Scene, private hooks: ReefHooks, private d = 0) {}

  /** A fish from an edge (or fading in at `atX`): small (35-85% of `p`) or, by the level's odds, bigger. */
  spawnFish(p: number, small = false, atX?: number): void {
    const { width } = this.scene.scale;
    const lvl = this.level;
    const bigShare = Math.min(0.5, 0.3 + lvl * 0.03);
    const bigger = !small && rng.chance(bigShare);
    let size = bigger ? p * rng.int(118, 200) / 100 : p * rng.int(35, 85) / 100;
    size = Phaser.Math.Clamp(size, 26, 300);
    const puffer = !bigger && lvl >= 2 && rng.chance(0.18);
    const sp = rng.pick(SPECIES);
    const fromLeft = rng.chance(0.5);
    const x = atX ?? (fromLeft ? -size : width + size);
    const y = rng.int(SEA_TOP + 40, SEA_BOTTOM - 20);
    const img = this.scene.add.image(x, y, puffer ? 'ff-puffer' : sp.key).setDepth(this.d + 10).setAlpha(atX !== undefined ? 0 : 1);
    if (atX !== undefined) this.scene.tweens.add({ targets: img, alpha: 1, duration: 500 });
    const baseW = puffer ? PUFFER_W : sp.w;
    img.setScale(size / baseW);
    const speed = (puffer ? 55 : 150 - Math.min(80, size * 0.3)) * (1 + 0.07 * (Math.min(lvl, TOP_LEVEL) - 1)) * rng.int(80, 125) / 100;
    const dir = atX !== undefined ? (rng.chance(0.5) ? 1 : -1) : fromLeft ? 1 : -1;
    img.setFlipX(dir < 0);
    this.fish.push({ img, kind: puffer ? 'puffer' : 'fish', size, baseW, vx: speed * dir, vy: 0, t: rng.int(0, 100) / 10, puffed: false, chase: 0, dead: false });
  }

  /** A red "!" and SHARK! on one edge at the swimmer's height, then the shark 1.1 s later. */
  spawnShark(s: Swimmer): void {
    const { width } = this.scene.scale;
    const fromLeft = rng.chance(0.5);
    const y = Phaser.Math.Clamp(s.y + rng.int(-80, 80), SEA_TOP + 60, SEA_BOTTOM - 40);
    const size = Math.max(230, s.size * 2.1);
    // warning arrow on the side it will come from
    const wx = fromLeft ? 60 : width - 60;
    const warn = txt(this.scene, wx, y, '!', { title: true, size: 56, color: '#ec3013' }).setDepth(this.d + 50);
    const label = txt(this.scene, wx + (fromLeft ? 120 : -120), y, t('shark'), { title: true, size: 18, color: '#ffffff' }).setDepth(this.d + 50);
    this.scene.tweens.add({ targets: [warn, label], alpha: 0.2, duration: 160, yoyo: true, repeat: 3, onComplete: () => { warn.destroy(); label.destroy(); } });
    this.hooks.sfxAt?.('warn', wx, { volume: 0.45 });
    this.scene.time.delayedCall(1100, () => {
      if (!this.hooks.live()) return;
      const img = this.scene.add.image(fromLeft ? -size : width + size, y, 'ff-shark').setDepth(this.d + 15).setScale(size / SHARK_W).setFlipX(!fromLeft);
      const speed = Math.min(420, 250 + this.level * 18);
      this.fish.push({ img, kind: 'shark', size, baseW: SHARK_W, vx: fromLeft ? speed : -speed, vy: 0, t: 0, puffed: false, chase: this.level >= 3 ? 1.6 : 0, dead: false });
    });
  }

  /** Non-shark fish on screen, and how many of them the swimmer could eat. */
  counts(size: number): { all: number; edible: number } {
    let all = 0, edible = 0;
    for (const f of this.fish) {
      if (f.kind === 'shark') continue;
      all++;
      if (f.kind === 'fish' && f.size < size * 0.92) edible++;
    }
    return { all, edible };
  }

  /** The size a fish counts as right now (a puffed puffer is 1.7x). */
  static eff(f: Fish): number {
    return f.kind === 'puffer' && f.puffed ? f.size * 1.7 : f.size;
  }

  /**
   * One frame of every fish: sharks steer at the swimmer while they chase, fish bob (and dodge it
   * from level 2), puffers puff near it, anything bigger glows red. `touch` gets each fish within
   * reach of the swimmer (unless `calm`); fish that left the screen are removed.
   */
  step(dt: number, s: Swimmer, calm: boolean, touch: (f: Fish, eff: number, danger: boolean) => void): void {
    const { width } = this.scene.scale;
    for (const f of this.fish) {
      if (f.dead) continue;
      f.t += dt;
      const dx = f.img.x - s.x, dy = f.img.y - s.y;
      const dist = Math.hypot(dx, dy);
      if (f.kind === 'shark') {
        if (f.chase > 0 && Math.sign(-dx) === Math.sign(f.vx)) {
          f.chase -= dt;
          f.vy += Phaser.Math.Clamp(-dy, -1, 1) * 260 * dt;
          f.vy = Phaser.Math.Clamp(f.vy, -150, 150);
        } else f.vy *= 0.97;
      } else {
        f.vy = Math.sin(f.t * 2) * 20;
        // small fish flee when the player is close (level 2+)
        if (this.level >= 2 && f.size < s.size * 0.92 && dist < 170) f.vy += Math.sign(dy || 1) * 110;
        if (f.kind === 'puffer') {
          const near = dist < 170;
          if (near !== f.puffed) {
            f.puffed = near;
            if (near) this.hooks.sfxAt?.('puff', f.img.x, { volume: 0.3 });
            this.scene.tweens.add({ targets: f.img, scale: (f.size * (near ? 1.7 : 1)) / f.baseW, duration: 200, ease: 'Back.easeOut' });
          }
        }
      }
      f.img.x += f.vx * dt;
      f.img.y = Phaser.Math.Clamp(f.img.y + f.vy * dt, SEA_TOP + 20, SEA_BOTTOM);
      const eff = Reef.eff(f);
      // danger tint: anything bigger than you glows reddish
      const danger = eff > s.size * 1.08;
      if (danger) {
        f.threat = true;
        if (!f.glow) f.glow = this.scene.add.ellipse(0, 0, 100, 100, 0xff2a2a, 0.3).setStrokeStyle(4, 0xff4040, 0.9).setDepth(this.d + 9);
        f.glow.setPosition(f.img.x, f.img.y)
          .setScale(f.img.displayWidth * 1.05 / 100, f.img.displayHeight * (f.kind === 'shark' ? 0.8 : 0.75) / 100)
          .setAlpha(0.55 + Math.sin(f.t * 8) * 0.3).setVisible(true);
      } else f.glow?.setVisible(false);
      const reach = s.size * 0.36 + eff * (f.kind === 'shark' ? 0.3 : 0.36);
      if (dist < reach && !calm) touch(f, eff, danger);
      if ((f.vx > 0 && f.img.x > width + f.size + 40) || (f.vx < 0 && f.img.x < -f.size - 40)) {
        f.dead = true;
        f.img.destroy();
      }
    }
    for (const f of this.fish) if (f.dead) f.glow?.destroy();
    this.fish = this.fish.filter((f) => !f.dead);
  }

  /** The reef clears: everyone swims away from `x` fast. */
  scatter(x: number): void {
    for (const f of this.fish) {
      f.vx = (f.img.x < x ? -1 : 1) * 700;
      f.img.setFlipX(f.vx < 0);
    }
  }
}
