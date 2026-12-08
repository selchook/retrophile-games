import Phaser from 'phaser';
import { FW, FH } from './frame';

// The garden's view, shared by the Play scene and the menu's attract mode (demo.ts): the scenery,
// the nine holes with their masked critters, the mallet and how a critter pops up. The rules (round
// timer, quota, pop rate, bomb odds, scoring) stay in PlayScene.ts.

export const ANIMALS = ['bear', 'chick', 'cow', 'dog', 'duck', 'frog', 'monkey', 'panda', 'penguin', 'pig', 'rabbit', 'owl', 'hippo', 'zebra'];
export type Kind = 'animal' | 'gold' | 'bomb';

export const XS = [150, 360, 570];
export const YS = [520, 760, 1000];
export const ANIMAL_W = 132;
export const GRASS = 0x6cbf4f;
/** How long a critter takes to pop up, in ms. */
export const POP_MS = 170;

/**
 * The garden behind the holes: sky, hedge line, trees, lighter grass stripes and foliage. `base` is
 * added to every depth (the Play scene uses 0; the menu puts it all under its vignette); `lawn`
 * paints the grass as a rectangle for a scene whose camera has another colour.
 */
export function buildScenery(scene: Phaser.Scene, base = 0, lawn = false): void {
  // the field's own size in both orientations (frame.ts frames it in landscape)
  const width = FW, height = FH;
  // the lawn (the Play scene paints it as its camera's background colour, GRASS)
  if (lawn) scene.add.rectangle(width / 2, height / 2, width, height, GRASS).setDepth(base - 11);
  scene.add.rectangle(width / 2, 140, width, 280, 0x9ed8f5).setDepth(base - 10);
  scene.add.rectangle(width / 2, 300, width, 60, 0x5aa83f).setDepth(base - 9);
  const trees: Array<[string, number, number]> = [
    ['wm-f007', 40, 0.9], ['wm-f010', 150, 1], ['wm-f038', 270, 0.85], ['wm-f041', 420, 1], ['wm-f007', 540, 0.8], ['wm-f010', 660, 0.95],
  ];
  for (const [k, x, s] of trees) scene.add.image(x, 300, k).setOrigin(0.5, 1).setScale(s).setDepth(base - 8);
  // stripes of lighter grass
  for (let y = 330; y < height; y += 120) scene.add.rectangle(width / 2, y + 30, width, 60, 0x76c958, 0.5).setDepth(base - 7);
  const deco: Array<[string, number, number]> = [
    ['wm-f001', 22, 665], ['wm-f062', 700, 655], ['wm-f003', 702, 900], ['wm-f001', 20, 905],
    ['wm-f053', 250, 1130], ['wm-f062', 470, 1120], ['wm-f049', 610, 1170], ['wm-f050', 360, 1230],
    ['wm-f051', 110, 1200], ['wm-f001', 690, 1250], ['wm-f003', 40, 1110],
  ];
  for (const [k, x, y] of deco) scene.add.image(x, y, k).setOrigin(0.5, 1).setScale(1.1).setDepth(base);
}

/** One hole (dirt rim, earth, the dark mouth) and its critter image, masked to show only above the rim. */
export function makeHole(scene: Phaser.Scene, x: number, y: number, base = 0): Phaser.GameObjects.Image {
  scene.add.ellipse(x, y + 12, 210, 92, 0x8a5a35).setDepth(base + 1);
  scene.add.ellipse(x, y + 4, 196, 78, 0x9c6a40).setDepth(base + 1);
  scene.add.ellipse(x, y, 162, 56, 0x2a1a0e).setDepth(base + 1);
  const img = scene.add.image(x, y + 120, 'wm-bear').setDepth(base + 2).setVisible(false);
  const m = scene.make.graphics({ x: 0, y: 0 }, false).fillRect(x - 130, y - 260, 260, 266);
  img.setMask(m.createGeometryMask());
  return img;
}

/** The mallet texture (wm-mallet, drawn once). */
export function makeMalletTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('wm-mallet')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0x8b5a2b).fillRoundedRect(42, 40, 16, 100, 6);          // handle
  g.fillStyle(0x6b3e1f).fillRect(42, 120, 16, 20);
  g.fillStyle(0xc0392b).fillRoundedRect(0, 0, 100, 50, 12);           // head
  g.fillStyle(0xe74c3c).fillRoundedRect(4, 4, 92, 18, 8);
  g.fillStyle(0xf1c40f).fillRect(16, 0, 10, 50).fillRect(74, 0, 10, 50);
  g.generateTexture('wm-mallet', 100, 140);
  g.destroy();
}

/**
 * Pops a critter out of the hole at (x, y): a bomb (dark, with a sparking fuse, returned), a gold
 * critter (tinted) or a plain one. The image rises from below the rim to its peak in POP_MS.
 */
export function raiseCritter(
  scene: Phaser.Scene, img: Phaser.GameObjects.Image, x: number, y: number, kind: Kind, animal: string, fuseDepth: number,
): Phaser.GameObjects.Particles.ParticleEmitter | undefined {
  let fuse: Phaser.GameObjects.Particles.ParticleEmitter | undefined;
  scene.tweens.killTweensOf(img);
  img.clearTint().setAngle(0).setAlpha(1).setVisible(true);
  if (kind === 'bomb') {
    img.setTexture('wm-bomb').setTint(0x4a4a5a);
    img.setScale(1);
    fuse = scene.add.particles(x - 18, y - 120, 'wm-spark', {
      speed: { min: 20, max: 90 }, scale: { start: 0.1, end: 0 }, lifespan: 300, frequency: 40, tint: [0xffd23f, 0xff8c00], blendMode: 'ADD',
    }).setDepth(fuseDepth);
  } else {
    img.setTexture('wm-' + animal);
    img.setScale(ANIMAL_W / img.width);
    if (kind === 'gold') img.setTint(0xffe27a);
  }
  img.y = y + 130;
  img.scaleY = img.scaleX;
  scene.tweens.add({ targets: img, y: y - 46, duration: POP_MS, ease: 'Back.easeOut' });
  return fuse;
}

/** A critter ducks back into its hole. */
export function lowerCritter(scene: Phaser.Scene, img: Phaser.GameObjects.Image, y: number, done: () => void): void {
  scene.tweens.add({ targets: img, y: y + 130, duration: 140, ease: 'Quad.easeIn', onComplete: () => { img.setVisible(false); done(); } });
}

/** The mallet's swing at a hole: it comes down beside the critter and fades. */
export function swingMallet(scene: Phaser.Scene, m: Phaser.GameObjects.Image, x: number, y: number): void {
  scene.tweens.killTweensOf(m);
  m.setVisible(true).setAlpha(1).setPosition(x + 92, y + 10).setAngle(15);
  scene.tweens.add({ targets: m, angle: -58, duration: 70, ease: 'Quad.easeIn' });
  scene.tweens.add({ targets: m, alpha: 0, delay: 220, duration: 150, onComplete: () => m.setVisible(false) });
}
