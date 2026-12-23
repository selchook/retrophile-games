// Making Waves: the sounds that run on: the motors, the water along the hull, the wind and the stands.
// Water, wind and crowd are filtered noise made at start-up (the CC0 packs have none); the motors are
// loops from the sound pack. All follow the core's mute switch and go quiet with the pause.
import Phaser from 'phaser';
import { clamp, damp } from './defs';

function noise(ctx: BaseAudioContext, sec: number, low: number, high: number, swell: (t: number, ch: number) => number, gain: number, loop: boolean): AudioBuffer {
  const rate = ctx.sampleRate, fade = loop ? Math.floor(rate * 0.4) : 0, n = Math.floor(sec * rate), buf = ctx.createBuffer(2, n, rate);
  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(n + fade);
    let a = 0, b = 0, h = 0;
    for (let i = 0; i < raw.length; i++) { a += low * (Math.random() * 2 - 1 - a); b += low * (a - b); h += high * (b - h); raw[i] = (b - h) * swell(i / rate, ch) * gain; }
    const d = buf.getChannelData(ch);
    for (let i = 0; i < n; i++) d[i] = i < fade ? raw[i] * (i / fade) + raw[n + i] * (1 - i / fade) : raw[i];
  }
  return buf;
}

export function makeSounds(game: Phaser.Game): void {
  const ctx = (game.sound as Phaser.Sound.WebAudioSoundManager).context;
  if (!ctx || game.cache.audio.exists('water')) return;
  try {
    const voices = Array.from({ length: 8 }, () => [0.6 + Math.random() * 2.2, Math.random() * 6.28]);
    const people = (t: number, ch: number): number => voices.reduce((s, [f, p]) => s + 0.5 + 0.5 * Math.sin(t * f * 6.28 + p + ch), 0) / voices.length;
    const add = (k: string, b: AudioBuffer): void => { game.cache.audio.add(k, b); };
    add('water', noise(ctx, 3, 0.55, 0.05, (t, ch) => 0.75 + 0.25 * Math.sin(t * 2.1 * 6.28 / 3 * 3 + ch), 1.5, true));
    add('wind', noise(ctx, 4, 0.06, 0.004, (t, ch) => 0.6 + 0.4 * Math.sin((t / 4) * 6.28 * 2 + ch * 0.7), 5, true));
    add('crowd', noise(ctx, 4, 0.16, 0.012, (t, ch) => 0.55 + 0.6 * people(t, ch), 2.2, true));
    add('roar', noise(ctx, 2.8, 0.2, 0.012, (t, ch) => (0.55 + 0.6 * people(t, ch)) * Math.min(1, t / 0.25) * Math.exp(-Math.max(0, t - 0.6) * 1.2), 2.6, false));
    add('splash', noise(ctx, 0.9, 0.45, 0.02, (t) => Math.min(1, t / 0.02) * Math.exp(-t * 5.5), 2.6, false));
  } catch { /* no Web Audio: the water is silent */ }
}

type Loop = 'motor' | 'fan' | 'water' | 'wind' | 'crowd';
const KEYS: Record<Loop, string> = { motor: 'motor', fan: 'fan', water: 'water', wind: 'wind', crowd: 'crowd' };

/** The running loops of the play scene: set a target loudness and pitch, they ease there. */
export class Loops {
  private snd = new Map<Loop, Phaser.Sound.WebAudioSound>();
  private vol = new Map<Loop, number>();
  private want = new Map<Loop, [number, number]>();

  constructor(private scene: Phaser.Scene) {
    const all = (f: (s: Phaser.Sound.WebAudioSound) => void) => () => this.snd.forEach(f);
    const pause = all((s) => { s.pause(); }), resume = all((s) => { s.resume(); });
    scene.events.on(Phaser.Scenes.Events.PAUSE, pause);
    scene.events.on(Phaser.Scenes.Events.RESUME, resume);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.PAUSE, pause);
      scene.events.off(Phaser.Scenes.Events.RESUME, resume);
      this.snd.forEach((s) => s.destroy());
      this.snd.clear();
    });
  }

  set(k: Loop, volume: number, rate = 1): void { this.want.set(k, [volume, rate]); }
  quiet(): void { this.want.forEach((v) => { v[0] = 0; }); }

  update(dt: number): void {
    this.want.forEach(([v, r], k) => {
      let s = this.snd.get(k);
      const now = damp(this.vol.get(k) ?? 0, v, 5, dt);
      this.vol.set(k, now);
      if (now < 0.004 && !s) return;
      if (!s) {
        if (!this.scene.cache.audio.exists(KEYS[k])) return;
        s = this.scene.sound.add(KEYS[k], { loop: true, volume: 0 }) as Phaser.Sound.WebAudioSound;
        try { s.play(); } catch { /* audio locked */ }
        this.snd.set(k, s);
      }
      s.setVolume(clamp(now, 0, 1));
      s.setRate(clamp(r, 0.4, 2.2));
    });
  }
}
