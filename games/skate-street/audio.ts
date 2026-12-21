// Skate Street: the looping sounds. The wheels' roll and the grind scrapes are cut once at start-up
// from Kenney Foley recordings (the steady middle of a drag, its ends cross-faded so the loop has no
// seam; the roll low-passed into a rumble), and the passers-by cheer is shaped noise. They go into
// Phaser's audio cache and play like any loaded sound, so they follow the one mute switch.
import Phaser from 'phaser';

function loopFrom(ctx: BaseAudioContext, src: AudioBuffer, from: number, to: number, fade: number, lowpass = 0): AudioBuffer {
  const rate = src.sampleRate;
  const a = Math.floor(from * rate), b = Math.min(src.length, Math.floor(to * rate));
  const f = Math.floor(fade * rate);
  const n = Math.max(1, b - a - f);
  const out = ctx.createBuffer(src.numberOfChannels, n, rate);
  for (let ch = 0; ch < src.numberOfChannels; ch++) {
    const s = src.getChannelData(ch), d = out.getChannelData(ch);
    for (let i = 0; i < n; i++) d[i] = s[a + i] ?? 0;
    for (let i = 0; i < f; i++) { const k = i / f; d[i] = (s[a + i] ?? 0) * k + (s[a + n + i] ?? 0) * (1 - k); }
    if (lowpass > 0) {
      let y = d[n - 1];
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { y += lowpass * (d[i] - y); d[i] = y; }
    }
    let peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
    if (peak > 0) for (let i = 0; i < n; i++) d[i] *= 0.8 / peak;
  }
  return out;
}

/** A short crowd "yeah!": band-passed noise swelling and falling. */
function cheerBuffer(ctx: BaseAudioContext): AudioBuffer {
  const rate = ctx.sampleRate, n = Math.floor(1.6 * rate);
  const buf = ctx.createBuffer(2, n, rate);
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp1 = 0, lp2 = 0, hp = 0;
    const voices = Array.from({ length: 7 }, () => ({ f: 3 + rnd() * 5, p: rnd() * 6.28 }));
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      lp1 += 0.2 * (rnd() * 2 - 1 - lp1);
      lp2 += 0.28 * (lp1 - lp2);
      hp += 0.02 * (lp2 - hp);
      let mod = 0;
      for (const v of voices) mod += 0.5 + 0.5 * Math.sin(t * v.f * 6.28 + v.p + ch);
      mod /= voices.length;
      const env = Math.min(1, t / 0.18) * Math.exp(-Math.max(0, t - 0.35) * 2.2);
      d[i] = (lp2 - hp) * (0.5 + 0.7 * mod) * env * 2.6;
    }
  }
  return buf;
}

/** Builds the loops once (needs roll-src, grind-src and ledge-src loaded). */
export function makeLoops(game: Phaser.Game): void {
  const mgr = game.sound as Phaser.Sound.WebAudioSoundManager;
  const ctx = mgr.context;
  const cache = game.cache.audio;
  if (!ctx || cache.exists('roll-loop')) return;
  try {
    const roll = cache.get('roll-src') as AudioBuffer | undefined;
    if (roll?.getChannelData) cache.add('roll-loop', loopFrom(ctx, roll, 0.35, 1.45, 0.25, 0.08));
    const rail = cache.get('grind-src') as AudioBuffer | undefined;
    if (rail?.getChannelData) cache.add('grind-loop', loopFrom(ctx, rail, 0.12, 0.62, 0.12));
    const ledge = cache.get('ledge-src') as AudioBuffer | undefined;
    if (ledge?.getChannelData) cache.add('ledge-loop', loopFrom(ctx, ledge, 0.35, 1.5, 0.25, 0.3));
    cache.add('cheer', cheerBuffer(ctx));
  } catch {
    /* no Web Audio: no loops */
  }
}

/** A looping sound whose level and pitch the game eases every frame. */
export class Loop {
  private snd: Phaser.Sound.WebAudioSound | null = null;
  private vol = 0;
  private rate = 1;

  constructor(scene: Phaser.Scene, key: string) {
    if (!scene.cache.audio.exists(key)) return;
    try {
      this.snd = scene.sound.add(key, { loop: true, volume: 0 }) as Phaser.Sound.WebAudioSound;
      this.snd.play();
    } catch {
      this.snd = null;
    }
    const onPause = () => this.snd?.pause(), onResume = () => { if (this.snd?.isPaused) this.snd.resume(); };
    scene.events.on(Phaser.Scenes.Events.PAUSE, onPause);
    scene.events.on(Phaser.Scenes.Events.RESUME, onResume);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.PAUSE, onPause);
      scene.events.off(Phaser.Scenes.Events.RESUME, onResume);
      this.snd?.destroy();
      this.snd = null;
    });
  }

  set(volume: number, rate: number, dt: number, k = 10): void {
    if (!this.snd) return;
    this.vol += (volume - this.vol) * Math.min(1, dt * k);
    this.rate += (rate - this.rate) * Math.min(1, dt * k);
    this.snd.setVolume(Math.max(0, this.vol));
    this.snd.setRate(Math.max(0.3, this.rate));
  }

  /** Silent at once (the result screen, a course over). */
  hush(): void { this.vol = 0; this.snd?.setVolume(0); }
}
