import Phaser from 'phaser';
import { ensurePixel } from '@core';
import { frameDemo, sidePanels } from './frame';
import { panelLook } from './panels';
import { makeTextures, Cave, H, HX, ZONE_LEN, LIFT, SINK, VY_MIN, VY_MAX, speedAt, makeHeli, makePuffs, spinRotor } from './cave';

// The menu's live backdrop, an arcade cabinet's attract mode: a bot flies the real helicopter through
// the real cave (cave.ts: the Play scene's generator, walls, spikes, stars, zone colours, lift and
// sink, speed ramp and collision outline). It looks ahead along the tunnel, aims for the middle or
// for the free side of a spike, and holds the rotor whenever the copter would sink below that line,
// so it weaves through most of the cave and now and then scrapes a wall; then the copter tumbles
// and a new flight starts quietly somewhere else in the cave (a different zone, a narrower tunnel).
// It opens mid-cave, never touches the score, the best, the platform or the sound, sits at depth
// -200 to -180 (under the menu theme's vignette at -50) and stops with the menu. The cave keeps its
// 720 x 1280 field: full screen on a phone, framed in the middle of a landscape screen on its own
// camera, the back rocks continuing dimmed on both sides (frame.ts).

const D = -200;
const LOOK = 230;

export function attractCave(scene: Phaser.Scene): void {
  const frame = frameDemo(scene, D, D + 40, '#1a110c');
  makeTextures(scene);
  const side = frame.land ? sidePanels(scene, frame, D - 100, panelLook(0)) : [];
  const cave = new Cave(scene, D);
  const puffs = makePuffs(scene, D);
  const { heli, rotor } = makeHeli(scene, HX, H / 2, D);
  const sparks = scene.add.particles(0, 0, ensurePixel(scene), {
    speed: { min: 60, max: 300 }, angle: { min: 0, max: 360 }, scale: { start: 2.4, end: 0 }, lifespan: { min: 250, max: 650 },
    emitting: false,
  }).setDepth(D + 25);
  let hy = H / 2, vy = 0, clock = 0, waitT = 0, wobble = 0;
  let dead = false;

  /** A new flight somewhere in the first five zones, the copter in the middle of the tunnel. */
  const start = (): void => {
    cave.restart(Phaser.Math.Between(0, 19) * 1000 + 600);
    for (const s of side) s.setTint(panelLook(cave.zone).tint);
    const w = cave.wallAt(HX + cave.camX);
    hy = (w.top + w.bot) / 2; vy = 0;
    scene.tweens.killTweensOf(heli);
    heli.setPosition(HX, hy).setAngle(0).setAlpha(0);
    scene.tweens.add({ targets: heli, alpha: 1, duration: 300 });
    dead = false;
    cave.draw();
  };

  /** Where the bot wants to be: the tunnel's middle ahead, or the free side of a spike coming up. */
  const target = (): number => {
    const x = HX + LOOK + cave.camX;
    const w = cave.wallAt(x);
    let y = (w.top + w.bot) / 2;
    const spike = cave.spikes.find((s) => s.x - cave.camX > HX - 70 && s.x - cave.camX < HX + 420);
    if (spike) {
      const ws = cave.wallAt(spike.x);
      y = spike.fromTop ? (spike.tip + ws.bot) / 2 : (spike.tip + ws.top) / 2;
    }
    return y + wobble;
  };

  const crash = (): void => {
    dead = true;
    sparks.setParticleTint(0xec3013); sparks.explode(22, heli.x, heli.y);
    sparks.setParticleTint(0xffd23f); sparks.explode(16, heli.x, heli.y);
    for (let i = 0; i < 5; i++) puffs.emitParticleAt(heli.x + Phaser.Math.Between(-30, 30), heli.y + Phaser.Math.Between(-20, 20), 1);
    scene.tweens.add({ targets: heli, angle: 160, y: heli.y + 120, alpha: 0, duration: 700, ease: 'Quad.easeIn' });
    waitT = 1.4;
  };

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (dt <= 0) return;
    clock += dt;
    spinRotor(rotor, clock);
    if (dead) {
      waitT -= dt;
      if (waitT <= 0) start();
      return;
    }
    // the bot: hold whenever the copter would sink below its line a moment from now; it drifts a
    // little off the line now and then, and that is when it scrapes a wall
    if (Math.random() < dt * 0.25) wobble = Math.random() < 0.3 ? Phaser.Math.Between(-150, 150) : 0;
    const hold = hy + vy * 0.22 > target();
    vy = Phaser.Math.Clamp(vy + (hold ? LIFT : SINK) * dt, VY_MIN, VY_MAX);
    hy += vy * dt;
    heli.setPosition(HX, hy).setAngle(vy * 0.025);
    if (hold && Math.random() < 0.7) puffs.emitParticleAt(HX - 60, hy + 2, 1);

    cave.scrollTo(cave.camX + speedAt(cave.camX) * dt);
    const z = Math.floor(cave.camX / ZONE_LEN);
    if (z !== cave.zone) { cave.zone = z; cave.paintZone(); for (const s of side) s.setTint(panelLook(z).tint); }
    for (const s of side) s.tilePositionX = cave.camX * 0.3 / s.tileScaleX + s.x / s.tileScaleX;
    cave.stars = cave.stars.filter((s) => {
      if (s.x - cave.camX < -60 || Phaser.Math.Distance.Between(s.img.x, s.y, HX, hy) < 52) {
        if (s.x - cave.camX >= -60) { sparks.setParticleTint(0xffd23f); sparks.explode(14, s.img.x, s.y); }
        scene.tweens.killTweensOf(s.img);
        s.img.destroy();
        return false;
      }
      return true;
    });
    cave.draw();
    if (cave.hitTest(HX, hy, heli.angle)) crash();
  };

  start();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
