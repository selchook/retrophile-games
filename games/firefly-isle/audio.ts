// Firefly Isle: the sounds the packs do not have, made at start-up: the sea, the wind, the river,
// the camp fire, falling rock (filtered noise), birds by day and crickets by night (short whistles), and the bell
// a firefly rings (a note; the scene plays a tune with it). The loops follow the core's mute switch
// and go quiet with the pause.
import Phaser from 'phaser';
import { clamp, lerp } from './defs';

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

/** Takes the peaks off a sound, so that a loud knock in it does not crackle. */
function round(buf: AudioBuffer): AudioBuffer {
  for (let ch = 0; ch < buf.numberOfChannels; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i]); }
  return buf;
}

/** A loop of whistles: [start s, length s, from Hz, to Hz, loudness, left..right 0..1]. */
function whistles(ctx: BaseAudioContext, sec: number, list: number[][], trill = 0): AudioBuffer {
  const rate = ctx.sampleRate, buf = ctx.createBuffer(2, Math.floor(sec * rate), rate), L = buf.getChannelData(0), R = buf.getChannelData(1);
  for (const [t0, len, f0, f1, vol, pan] of list) {
    let ph = 0;
    for (let i = 0, n = Math.floor(len * rate); i < n; i++) {
      const k = i / n, q = Math.floor(t0 * rate) + i;
      if (q >= L.length) break;
      ph += ((f0 + (f1 - f0) * k) * (1 + (trill ? 0.02 * Math.sin((i / rate) * trill * 6.283) : 0)) * 6.283) / rate;
      const v = Math.sin(ph) * Math.sin(k * Math.PI) ** 0.8 * vol;
      L[q] += v * (1 - pan); R[q] += v * pan;
    }
  }
  return buf;
}

export function makeSounds(game: Phaser.Game): void {
  const ctx = (game.sound as Phaser.Sound.WebAudioSoundManager).context;
  if (!ctx || game.cache.audio.exists('fi-sea')) return;
  try {
    const add = (k: string, b: AudioBuffer): void => { game.cache.audio.add(k, b); };
    add('fi-sea', noise(ctx, 7, 0.16, 0.006, (t, ch) => 0.3 + 0.7 * Math.max(0, Math.sin((t / 7) * 6.283 + ch * 0.5)) ** 1.6 + 0.35 * Math.max(0, Math.sin((t / 3.5) * 6.283 + 2)), 2.2, true));
    add('fi-wind', noise(ctx, 5, 0.05, 0.004, (t, ch) => 0.6 + 0.4 * Math.sin((t / 5) * 12.566 + ch * 0.7), 5, true));
    add('fi-river', noise(ctx, 3, 0.4, 0.06, (t, ch) => 0.7 + 0.2 * Math.sin((t / 3) * 25.13 + ch) + 0.1 * Math.sin((t / 3) * 69.1), 1.3, true));
    add('fi-fire', noise(ctx, 3, 0.3, 0.05, () => (Math.random() < 0.0009 ? 14 : 0.32), 1.3, true));
    add('fi-splash', noise(ctx, 0.9, 0.42, 0.02, (t) => Math.min(1, t / 0.02) * Math.exp(-t * 5.5), 2.6, false));
    // rockfalls: loose rock grinding (it swells, with knocks in it), a boulder on its way, a deep blow
    add('fi-loose', round(noise(ctx, 1.9, 0.035, 0.004, (t) => Math.min(1, t / 0.7) * Math.min(1, (1.9 - t) / 0.5) * (0.6 + 0.4 * Math.sin(t * 39) * Math.sin(t * 23)) + (Math.random() < 0.0016 ? 7 : 0), 7, false)));
    add('fi-roll', round(noise(ctx, 1.6, 0.045, 0.006, (t) => 0.55 + 0.45 * Math.abs(Math.sin((t / 1.6) * 12.566)) ** 3 + (Math.random() < 0.001 ? 3 : 0), 6.5, true)));
    add('fi-boom', round(noise(ctx, 0.8, 0.05, 0.003, (t) => Math.min(1, t / 0.006) * Math.exp(-t * 7), 15, false)));
    { // an angry hive: two reedy notes that waver
      const r = ctx.sampleRate, b = ctx.createBuffer(1, Math.floor(r * 1.3), r), d = b.getChannelData(0);
      for (let i = 0, p = 0, q = 0; i < d.length; i++) { const t = i / r; p += (205 + 22 * Math.sin(t * 31)) / r; q += (311 + 26 * Math.sin(t * 23 + 1)) / r; d[i] = ((p % 1) - 0.5 + ((q % 1) - 0.5) * 0.7) * 0.4 * Math.min(1, t / 0.12) * Math.min(1, (1.3 - t) / 0.4); }
      add('fi-buzz', b);
    }
    const birds: number[][] = [];
    for (let q = 0; q < 9; q++) { const t0 = 0.4 + q * 1.25 + Math.random() * 0.6, f = 2300 + Math.random() * 1900, p = Math.random(), n = 2 + Math.floor(Math.random() * 4); for (let k = 0; k < n; k++) birds.push([t0 + k * 0.16, 0.1, f * (1 + (k % 2) * 0.16), f * (1.1 - (k % 3) * 0.12), 0.1 + Math.random() * 0.12, p]); }
    add('fi-birds', whistles(ctx, 12.4, birds, 22));
    const crick: number[][] = [];
    for (let q = 0; q < 10; q++) for (let k = 0; k < 4; k++) crick.push([q * 0.6 + k * 0.045 + (q % 3) * 0.05, 0.034, 4150 + (q % 2) * 420, 4150 + (q % 2) * 420, 0.075, q % 2 ? 0.8 : 0.2]);
    add('fi-crickets', whistles(ctx, 6, crick));
    // the firefly's bell: a soft marimba note with a high shimmer
    const rate = ctx.sampleRate, bell = ctx.createBuffer(2, Math.floor(rate * 1.1), rate);
    for (let ch = 0; ch < 2; ch++) { const d = bell.getChannelData(ch); for (let i = 0; i < d.length; i++) { const t = i / rate; d[i] = Math.min(1, t / 0.004) * (0.34 * Math.sin(t * 523.25 * 6.283) * Math.exp(-t * 5) + 0.17 * Math.sin(t * 1046.5 * 6.283) * Math.exp(-t * 6.5) + 0.09 * Math.sin(t * 2093 * 6.283 + ch) * Math.exp(-t * 9) + 0.05 * Math.sin(t * 3140 * 6.283) * Math.exp(-t * 14)); } }
    add('fi-bell', bell);
  } catch { /* no Web Audio: the island is quiet */ }
}

/** Semitones over the bell's C: a tune that climbs as fireflies are found one after the other. */
export const TUNE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
export const note = (n: number): number => 2 ** (TUNE[Math.min(TUNE.length - 1, n)] / 12);

export type Loop = 'fi-sea' | 'fi-wind' | 'fi-river' | 'fi-fire' | 'fi-birds' | 'fi-crickets' | 'fi-roll';

/** The loops of the play scene: set a loudness and a pitch, they ease there. */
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
      const now = lerp(this.vol.get(k) ?? 0, v, Math.min(1, dt * 2.4));
      this.vol.set(k, now);
      if (now < 0.004 && !s) return;
      if (!s) {
        if (!this.scene.cache.audio.exists(k)) return;
        s = this.scene.sound.add(k, { loop: true, volume: 0 }) as Phaser.Sound.WebAudioSound;
        try { s.play(); } catch { /* audio locked */ }
        this.snd.set(k, s);
      }
      s.setVolume(clamp(now, 0, 1));
      s.setRate(clamp(r, 0.4, 2.2));
    });
  }
}
