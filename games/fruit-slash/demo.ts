import Phaser from 'phaser';
import {
  FRUITS, ICE, STAR, makeFruitTextures, type FruitKind, type Pt, type Piece, G,
  drawBoard, toss, itemSprite, fusePoint, splitFruit, paintTrail, distToSegment,
} from './art';
import { frameDemo } from './frame';
import { counterSides } from './panels';

// The menu's live backdrop, an arcade cabinet's attract mode: fruit and bombs are tossed up over the
// real chopping board (the Play scene's board, fruit, halves, splats, glows, fuses and blade trail,
// with its gravity and toss arcs) in waves like the Play scene's around wave 8, and a bot swipes the
// blade through the fruit near the top of their arcs, often two or three in one stroke, steering
// its strokes clear of the bombs. Missed fruit just fall away. It never touches the score, the best,
// the platform or the sound, opens with a wave in the air, sits at depth -100 and below, under the
// menu theme's vignette (-50), and stops with the menu. It keeps the 720 x 1280 board: full screen on
// a phone, framed in the middle of a landscape screen on a camera of its own, with the fruit bar's
// counter at both sides (frame.ts, panels.ts).

interface Item {
  img: Phaser.GameObjects.Image; kind: FruitKind | null; vx: number; vy: number; spin: number; r: number;
  glow?: Phaser.GameObjects.Image; fuse?: Phaser.GameObjects.Particles.ParticleEmitter;
}
interface Stroke { x1: number; y1: number; x2: number; y2: number; t: number; dur: number }

const D = -100;
const WAVE = 8;
/** The Play scene's simulation speed at wave 8 (1 + min(0.4, 0.018 × wave)). */
const RAMP = 1 + Math.min(0.4, WAVE * 0.018);
const BOMB_P = Math.min(0.3, 0.06 + WAVE * 0.018);

export function attractBoard(scene: Phaser.Scene): void {
  makeFruitTextures(scene);
  const base = D - 40;
  const frame = frameDemo(scene, base - 1, D, '#24140a');
  if (frame.land) counterSides(scene, frame, D - 200, false);
  drawBoard(scene, base);
  const juice = scene.add.particles(0, 0, 'spark', {
    speed: { min: 90, max: 300 }, angle: { min: 0, max: 360 }, scale: { start: 1, end: 0 }, lifespan: { min: 250, max: 600 },
    alpha: { start: 1, end: 0 }, emitting: false,
  }).setDepth(D - 6);
  const trailG = scene.add.graphics().setDepth(D - 4);
  let items: Item[] = [];
  let pieces: Piece[] = [];
  const trail: Pt[] = [];
  let stroke: Stroke | null = null;
  let waveT = 0.6, botCd = 0.4, wave = 0;

  const spawn = (kind: FruitKind | null, x0: number, frenzy = false): void => {
    const r = kind ? kind.r : 46;
    const apex = Phaser.Math.Between(frenzy ? 240 : 200, frenzy ? 480 : 560);
    const target = Phaser.Math.Clamp(x0 + Phaser.Math.Between(-260, 260), 120, 600);
    const { y0, vx, vy } = toss(r, x0, apex, target);
    const { img, glow, fuse } = itemSprite(scene, kind, x0, y0, base + 20);
    items.push({ img, kind, vx, vy, spin: Phaser.Math.Between(-200, 200), r, glow, fuse });
  };

  const remove = (it: Item): void => {
    it.img.destroy();
    it.glow?.destroy();
    if (it.fuse) { it.fuse.stop(); const f = it.fuse; scene.time.delayedCall(300, () => f.destroy()); }
    items = items.filter((o) => o !== it);
  };

  /** One wave, as PlayScene.launchWave around wave 8: 2–5 items, a quarter of them bombs, some in a stream; every sixth a fruit frenzy. */
  const launch = (): void => {
    wave++;
    const frenzy = wave % 6 === 0;
    const n = frenzy ? 8 : Phaser.Math.Between(2, 5);
    const stream = !frenzy && Math.random() < 0.4;
    const kinds: Array<FruitKind | null> = [];
    for (let i = 0; i < n; i++) kinds.push(!frenzy && Math.random() < BOMB_P ? null : Phaser.Utils.Array.GetRandom(FRUITS));
    if (!kinds.some((k) => k !== null)) kinds[0] = Phaser.Utils.Array.GetRandom(FRUITS);
    if (Math.random() < 0.1) kinds.push(STAR);
    if (Math.random() < 0.08) kinds.push(ICE);
    const step = frenzy ? 0.12 : stream ? 0.26 : 0.06;
    const fromLeft = Math.random() < 0.5;
    kinds.forEach((k, i) => {
      scene.time.delayedCall(i * step * 1000 + Math.random() * 60, () => {
        const x0 = stream ? 110 + (((fromLeft ? i : kinds.length - 1 - i) * 90) % 500) : Phaser.Math.Between(110, 610);
        spawn(k, x0, frenzy);
      });
    });
    waveT = (frenzy ? 2.6 : 2.1) + kinds.length * step;
  };

  /** The bot's next stroke: through a fruit near its apex (and any fruit on the same line), clear of the bombs. */
  const plan = (): void => {
    const fruit = items.filter((it) => it.kind && it.vy > -520 && it.img.y < 1120 && it.img.y > 150);
    if (!fruit.length) return;
    const lead = 0.09;
    const at = (it: Item) => ({ x: it.img.x + it.vx * lead * RAMP, y: it.img.y + (it.vy + G * lead * RAMP * 0.5) * lead * RAMP });
    for (const f of Phaser.Utils.Array.Shuffle(fruit)) {
      const p = at(f);
      // aim the stroke at a second fruit if one is near, else across at a random slant
      const other = fruit.find((o) => o !== f && Math.hypot(at(o).x - p.x, at(o).y - p.y) < 260);
      let ang = other ? Math.atan2(at(other).y - p.y, at(other).x - p.x) : Phaser.Math.FloatBetween(-0.7, 0.7) + (Math.random() < 0.5 ? 0 : Math.PI);
      if (Math.abs(Math.cos(ang)) < 0.25) ang += 0.5;
      const len = other ? Math.hypot(at(other).x - p.x, at(other).y - p.y) + 130 : 220;
      const x1 = p.x - Math.cos(ang) * 110, y1 = p.y - Math.sin(ang) * 110;
      const x2 = x1 + Math.cos(ang) * (len + 110), y2 = y1 + Math.sin(ang) * (len + 110);
      const bombNear = items.some((b) => !b.kind && distToSegment(b.img.x, b.img.y, x1, y1, x2, y2) < b.r + 90);
      if (bombNear) continue;
      stroke = { x1, y1, x2, y2, t: 0, dur: 0.15 + len / 4000 };
      trail.length = 0;
      return;
    }
  };

  const cut = (x1: number, y1: number, x2: number, y2: number): void => {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    for (const it of [...items]) {
      if (!it.kind || distToSegment(it.img.x, it.img.y, x1, y1, x2, y2) > it.r * 0.9 + 8) continue;
      const { x, y } = it.img;
      const k = it.kind;
      remove(it);
      pieces.push(...splitFruit(scene, k, x, y, ang, it.vx, it.vy, base + 22, () => Phaser.Math.Between(120, 260)));
      juice.setParticleTint(k.juice); juice.explode(10, x, y);
      juice.setParticleTint(0xffffff); juice.explode(5, x, y);
    }
  };

  const update = (_t: number, delta: number): void => {
    const real = Math.min(0.05, delta / 1000);
    if (real <= 0) return;
    const dt = real * RAMP;
    waveT -= dt;
    if (waveT <= 0) launch();
    // the blade
    if (stroke) {
      const s = stroke;
      const k0 = s.t / s.dur;
      s.t = Math.min(s.dur, s.t + real);
      const k1 = s.t / s.dur;
      const ease = (k: number) => 1 - (1 - k) * (1 - k);
      const ax = s.x1 + (s.x2 - s.x1) * ease(k0), ay = s.y1 + (s.y2 - s.y1) * ease(k0);
      const bx = s.x1 + (s.x2 - s.x1) * ease(k1), by = s.y1 + (s.y2 - s.y1) * ease(k1);
      trail.push({ x: bx, y: by, t: scene.time.now });
      cut(ax, ay, bx, by);
      if (s.t >= s.dur) { stroke = null; botCd = 0.16 + Math.random() * 0.3; }
    } else {
      botCd -= real;
      if (botCd <= 0) { botCd = 0.06; plan(); }
    }
    for (const it of [...items]) {
      it.vy += G * dt;
      it.img.x += it.vx * dt;
      it.img.y += it.vy * dt;
      it.img.angle += it.spin * dt;
      it.glow?.setPosition(it.img.x, it.img.y);
      if (it.fuse) { const f = fusePoint(it.img); it.fuse.setPosition(f.x, f.y); }
      if (it.vy > 0 && it.img.y > 1280 + it.r + 30) remove(it);
    }
    for (const p of [...pieces]) {
      p.vy += G * dt;
      p.img.x += p.vx * dt;
      p.img.y += p.vy * dt;
      p.img.angle += p.spin * dt;
      if (p.img.y > 1280 + 120) { p.img.destroy(); pieces = pieces.filter((q) => q !== p); }
    }
    paintTrail(trailG, trail, scene.time.now);
  };

  // it opens mid-wave: a few fruit and a bomb already in the air, high on their arcs
  for (const [x, k] of [[170, FRUITS[0]], [330, FRUITS[1]], [460, null], [580, FRUITS[3]]] as Array<[number, FruitKind | null]>) {
    spawn(k, x);
    const it = items[items.length - 1];
    const tUp = 0.45 + Math.random() * 0.15;
    it.img.x += it.vx * tUp; it.img.y += it.vy * tUp + 0.5 * G * tUp * tUp; it.vy += G * tUp;
  }
  waveT = 1.6;
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
