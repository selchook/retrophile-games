// The sky behind every island: a chapter gradient, a few far-off islets and drifting clouds
// (some behind the island, a thin veil in front). Fixed to the camera.
import Phaser from 'phaser';
import { PALETTES } from './builder';

/** The chapter whose sky is night with stars. */
const STARLIGHT = 7;

interface Drift { obj: Phaser.GameObjects.Image | Phaser.GameObjects.Container; speed: number; w: number }

export class Sky {
  private bg: Phaser.GameObjects.Image;
  private fade?: Phaser.GameObjects.Image;
  private drifts: Drift[] = [];
  private isles: Phaser.GameObjects.Container[] = [];
  /** Twinkling stars, shown on the Starlight chapter's night sky. */
  private stars: Phaser.GameObjects.Image[] = [];
  chapter: number;

  constructor(private scene: Phaser.Scene, chapter: number, o: { front?: boolean } = {}) {
    const { width: W, height: H } = scene.scale;
    this.chapter = chapter;
    this.bg = scene.add.image(0, 0, `pi-sky-${chapter}`).setOrigin(0).setDisplaySize(W, H).setDepth(-1000).setScrollFactor(0);
    // three far islets: little cube clusters, faded into the sky
    const spots = W > H ? [[0.12, 0.28, 0.34], [0.86, 0.2, 0.26], [0.7, 0.86, 0.3]] : [[0.18, 0.2, 0.3], [0.84, 0.36, 0.24], [0.24, 0.88, 0.28]];
    spots.forEach(([fx, fy, s], i) => {
      const c = this.islet(chapter, i).setPosition(W * fx, H * fy).setScale(s).setAlpha(0.42).setDepth(-950).setScrollFactor(0);
      this.isles.push(c);
      scene.tweens.add({ targets: c, y: c.y - 10, duration: 3200 + i * 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
    for (let i = 0; i < 28; i++) {
      const st = scene.add.image(Math.random() * W, Math.random() * H * 0.75, 'pi-spark')
        .setScale(0.25 + Math.random() * 0.35).setDepth(-990).setScrollFactor(0).setAlpha(0.8).setVisible(chapter === STARLIGHT);
      scene.tweens.add({ targets: st, alpha: 0.2, duration: 900 + Math.random() * 1600, yoyo: true, repeat: -1, delay: Math.random() * 1500, ease: 'Sine.easeInOut' });
      this.stars.push(st);
    }
    const n = W > H ? 7 : 8;
    for (let i = 0; i < n; i++) {
      const img = scene.add.image(Math.random() * W, (0.08 + Math.random() * 0.84) * H, `pi-cloud-${i % 3}`)
        .setScale(0.55 + Math.random() * 0.8).setAlpha(0.35 + Math.random() * 0.4).setDepth(-900).setScrollFactor(0);
      this.drifts.push({ obj: img, speed: 6 + Math.random() * 14, w: img.displayWidth });
    }
    if (o.front !== false) {
      for (let i = 0; i < 2; i++) {
        const img = scene.add.image(Math.random() * W, H * (0.78 + i * 0.12), `pi-cloud-${(i + 1) % 3}`)
          .setScale(1.3 + i * 0.4).setAlpha(0.22).setDepth(500).setScrollFactor(0);
        this.drifts.push({ obj: img, speed: 18 + i * 8, w: img.displayWidth });
      }
    }
  }

  private islet(chapter: number, seed: number): Phaser.GameObjects.Container {
    const p = PALETTES[chapter];
    const sc = this.scene;
    const parts: Phaser.GameObjects.Image[] = [];
    const cells = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, -1], [0, 0, -1], [seed % 2, 1 - (seed % 2), 1]];
    cells.sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
    for (const [x, y, z] of cells) parts.push(sc.add.image((x - y) * 55.5, (x + y) * 32 - z * 64, 'iso', z < 0 ? p.fill : p.top).setOrigin(0.5, 0.25));
    return sc.add.container(0, 0, parts);
  }

  /** Cross-fades to another chapter's sky. */
  setChapter(chapter: number): void {
    if (chapter === this.chapter) return;
    this.chapter = chapter;
    const { width: W, height: H } = this.scene.scale;
    this.fade?.destroy();
    const old = this.bg;
    this.bg = this.scene.add.image(0, 0, `pi-sky-${chapter}`).setOrigin(0).setDisplaySize(W, H).setDepth(-999).setScrollFactor(0).setAlpha(0);
    this.fade = old;
    this.scene.tweens.add({
      targets: this.bg, alpha: 1, duration: 600,
      onComplete: () => { old.destroy(); if (this.fade === old) this.fade = undefined; this.bg.setDepth(-1000); },
    });
    for (const st of this.stars) st.setVisible(chapter === STARLIGHT);
    const p = PALETTES[chapter];
    this.isles.forEach((c) => c.each((img: Phaser.GameObjects.Image) => {
      img.setFrame(PALETTES.some((q) => q.fill === img.frame.name) ? p.fill : p.top);
    }));
  }

  update(dt: number): void {
    const W = this.scene.scale.width;
    for (const d of this.drifts) {
      d.obj.x += d.speed * dt;
      if (d.obj.x - d.w / 2 > W) d.obj.x = -d.w / 2;
    }
  }
}
