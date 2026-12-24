// Purple Sector: the sounds made at start-up (no pack has a racing engine): the engine on and off the
// throttle, the boost, wind, kerbs, gravel, tyres, rain, the crowd, and the short ones (light beeps,
// sector chimes, gear shifts, knocks, the wheel gun, the radio). All follow the core's mute switch and
// go quiet with the pause.
import Phaser from 'phaser';
import { clamp, damp, seeded } from './defs';

const TAU = Math.PI * 2;
type Fn = (t: number, i: number) => number;

function mono(ctx: BaseAudioContext, sec: number, f: Fn): AudioBuffer {
  const rate = ctx.sampleRate, n = Math.floor(sec * rate), b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = f(i / rate, i);
  return b;
}
/** Band-limited noise; a loop crosses its end into its start. */
function noise(ctx: BaseAudioContext, sec: number, low: number, high: number, gain: number, shape: (t: number) => number, loop: boolean): AudioBuffer {
  const rate = ctx.sampleRate, n = Math.floor(sec * rate), fade = loop ? Math.floor(rate * 0.3) : 0, raw = new Float32Array(n + fade); let a = 0, b = 0, h = 0;
  for (let i = 0; i < raw.length; i++) { a += low * (Math.random() * 2 - 1 - a); b += low * (a - b); h += high * (b - h); raw[i] = (b - h) * gain; }
  return mono(ctx, sec, (t, i) => (i < fade ? raw[i] * (i / fade) + raw[n + i] * (1 - i / fade) : raw[i]) * shape(t));
}
/** One second of engine: half orders of a six-cylinder, the firing order strongest. `bright` opens the top. */
function engine(ctx: BaseAudioContext, base: number, bright: number, seed: number): AudioBuffer {
  const rnd = seeded(seed), rate = ctx.sampleRate, n = rate, out = new Float32Array(n), top = Math.min(48, Math.floor(9000 / base));
  // a table of one second of sine: every partial is a whole number of cycles, so the loop is seamless
  const sine = new Float32Array(n); for (let i = 0; i < n; i++) sine[i] = Math.sin((TAU * i) / n);
  for (let k = 1; k <= top; k++) {
    const fire = k % 6 === 0 ? 1 : k % 3 === 0 ? 0.42 : 0.10 + rnd() * 0.09, amp = (fire / (1 + (k / (5 + bright * 13)) ** 1.7)) * (k < 3 ? 0.5 : 1), f = base * k, ph = Math.floor(rnd() * n); let j = ph;
    for (let i = 0; i < n; i++) { out[i] += sine[j] * amp; j += f; if (j >= n) j -= n; }
  }
  // a little unevenness from stroke to stroke, the same at both ends of the loop
  const step = Math.floor(rate / base), jit = Array.from({ length: base + 1 }, () => 0.86 + rnd() * 0.28); jit[base] = jit[0];
  return mono(ctx, 1, (_t, i) => { const q = i / step, c = Math.min(base - 1, Math.floor(q)), g = jit[c] + (jit[c + 1] - jit[c]) * (q - c); return Math.tanh(out[i] * g * (0.75 + bright * 0.5)) * 0.62; });
}
const bell = (f: number, at: number, len: number) => (t: number): number => { const q = t - at; return q < 0 ? 0 : (Math.sin(TAU * f * q) + 0.35 * Math.sin(TAU * f * 2.01 * q) + 0.14 * Math.sin(TAU * f * 3.98 * q)) * Math.exp((-q * 5) / len) * Math.min(1, q * 300); };
const sum = (...f: ((t: number) => number)[]) => (g: number) => (t: number): number => f.reduce((s, q) => s + q(t), 0) * g;

export function makeSounds(game: Phaser.Game): void {
  const ctx = (game.sound as Phaser.Sound.WebAudioSoundManager).context;
  if (!ctx || game.cache.audio.exists('ps-on')) return;
  const add = (k: string, b: AudioBuffer): void => { game.cache.audio.add(k, b); };
  try {
    add('ps-on', engine(ctx, 44, 1, 5)); add('ps-off', engine(ctx, 44, 0.12, 9));
    add('ps-whine', mono(ctx, 1, (t) => (Math.sin(TAU * 1480 * t) + 0.5 * Math.sin(TAU * 2220 * t) + 0.25 * Math.sin(TAU * 2960 * t)) * 0.3));
    add('ps-wind', noise(ctx, 3, 0.12, 0.01, 3.4, () => 1, true));
    add('ps-kerb', noise(ctx, 1, 0.1, 0.01, 6, (t) => { const q = (t * 24) % 1; return Math.exp(-q * 5); }, false));
    const grit = seeded(3); let g = 0; add('ps-gravel', noise(ctx, 2, 0.4, 0.05, 1.5, () => { if (grit() < 0.004) g = 0.7 + grit() * 0.9; g *= 0.9985; return 0.35 + g; }, true));
    add('ps-squeal', mono(ctx, 1, (t) => { const v = 0.4 * Math.sin(TAU * 7 * t); return (Math.sin(TAU * 742 * t + v * 3) + 0.7 * Math.sin(TAU * 989 * t + v * 4) + 0.4 * Math.sin(TAU * 1484 * t + v * 2)) * (0.72 + 0.28 * Math.sin(TAU * 31 * t)) * 0.26; }));
    add('ps-rain', noise(ctx, 3, 0.75, 0.2, 1.1, () => 1, true));
    const voices = Array.from({ length: 7 }, () => [Math.round(1 + Math.random() * 7) / 4, Math.random() * TAU]);
    const people = (t: number): number => 0.5 + 0.6 * (voices.reduce((s, [f, p]) => s + 0.5 + 0.5 * Math.sin(t * f * TAU + p), 0) / voices.length);
    add('ps-crowd', noise(ctx, 4, 0.16, 0.012, 2.4, people, true));
    add('ps-roar', noise(ctx, 3, 0.2, 0.012, 2.8, (t) => people(t) * Math.min(1, t / 0.25) * Math.exp(-Math.max(0, t - 0.7) * 1.1), false));
    add('ps-light', mono(ctx, 0.24, (t) => Math.sin(TAU * 523 * t) * Math.min(1, t * 200) * Math.min(1, (0.24 - t) * 40) * 0.5));
    add('ps-go', mono(ctx, 0.7, (t) => (Math.sin(TAU * 1046 * t) + 0.3 * Math.sin(TAU * 2092 * t)) * Math.min(1, t * 200) * Math.min(1, (0.7 - t) * 6) * 0.42));
    add('ps-yellow', mono(ctx, 0.5, sum(bell(587, 0, 0.8), bell(494, 0.1, 0.9))(0.26)));
    add('ps-green', mono(ctx, 0.7, sum(bell(659, 0, 0.8), bell(880, 0.1, 1.2))(0.28)));
    add('ps-purple', mono(ctx, 1.1, sum(bell(784, 0, 0.8), bell(988, 0.09, 0.9), bell(1318, 0.18, 1.8), bell(1568, 0.27, 2))(0.25)));
    let e = 0; add('ps-shift', mono(ctx, 0.12, (t) => { e += 0.35 * (Math.random() * 2 - 1 - e); return (e * 1.6 + Math.sin(TAU * 92 * t) * 0.8) * Math.exp(-t * 38) * Math.min(1, t * 900); }));
    let k = 0; add('ps-knock', mono(ctx, 0.6, (t) => { k += 0.18 * (Math.random() * 2 - 1 - k); return (k * 2.4 * Math.exp(-t * 14) + (Math.sin(TAU * 71 * t) * 1.1 + Math.sin(TAU * 213 * t) * 0.3) * Math.exp(-t * 11) + Math.sin(TAU * 1130 * t) * 0.10 * Math.exp(-t * 8)) * 0.8; }));
    let s = 0; add('ps-scrape', mono(ctx, 0.7, (t) => { s += 0.5 * (Math.random() * 2 - 1 - s); return (s * 0.9 + Math.sin(TAU * 1870 * t + 3 * Math.sin(TAU * 43 * t)) * 0.12) * Math.min(1, t * 60) * Math.exp(-t * 4.6); }));
    let w = 0; add('ps-gun', mono(ctx, 1.7, (t) => { w += 0.45 * (Math.random() * 2 - 1 - w); const q = t < 0.42 ? t : t > 1.05 && t < 1.5 ? t - 1.05 : -1; if (q < 0) return 0; const f = 150 + q * 260; return (Math.sign(Math.sin(TAU * f * q)) * 0.22 + w * 0.6 * (0.5 + 0.5 * Math.sign(Math.sin(TAU * 34 * q)))) * Math.min(1, q * 60) * Math.min(1, (0.45 - q) * 30); }));
    // what breaks: carbon that snaps, a tyre that bursts, a wheel torn off; a flat tyre's thump and a bent wheel's rattle
    let c = 0; add('ps-crack', mono(ctx, 0.75, (t) => { c += 0.62 * (Math.random() * 2 - 1 - c); const snap = [0, 0.045, 0.11, 0.21].reduce((q, a, i) => q + (t < a ? 0 : Math.exp(-(t - a) * (70 - i * 9)) * (1 - i * 0.17)), 0); return (c * 1.5 * snap + Math.sin(TAU * 310 * t) * 0.35 * Math.exp(-t * 26) + c * 0.18 * Math.exp(-t * 5)) * 0.8; }));
    let p = 0; add('ps-pop', mono(ctx, 1.1, (t) => { p += 0.3 * (Math.random() * 2 - 1 - p); return (Math.sin(TAU * 96 * t * Math.exp(-t * 3)) * 1.1 * Math.exp(-t * 13) + p * 2 * Math.exp(-t * 20) + p * 0.7 * Math.min(1, t * 20) * Math.exp(-t * 3.4)) * 0.8; }));
    let b = 0; add('ps-bang', mono(ctx, 1.5, (t) => { b += 0.24 * (Math.random() * 2 - 1 - b); return (Math.sin(TAU * 54 * t) * 1.1 * Math.exp(-t * 7) + b * 2.6 * Math.exp(-t * 9) + (Math.sin(TAU * 620 * t) + 0.6 * Math.sin(TAU * 1410 * t) + 0.4 * Math.sin(TAU * 2230 * t)) * 0.14 * Math.exp(-t * 4) + b * 0.8 * Math.max(0, Math.sin(TAU * 5.5 * t)) ** 8 * Math.exp(-t * 2)) * 0.75; }));
    let l = 0; add('ps-flap', mono(ctx, 1, (t) => { l += 0.14 * (Math.random() * 2 - 1 - l); const q = (t * 8) % 1; return (Math.sin(TAU * 62 * q * 0.125) * Math.exp(-q * 5) * 0.9 + l * 2.2 * Math.exp(-q * 7)) * 0.8; }));
    let j = 0; add('ps-rattle', mono(ctx, 1, (t) => { j += 0.5 * (Math.random() * 2 - 1 - j); const q = (t * 17) % 1, z = (t * 23) % 1; return j * (Math.exp(-q * 9) + 0.6 * Math.exp(-z * 11)) * 0.7; }));
    add('swish', noise(ctx, 0.6, 0.22, 0.03, 2.2, (t) => Math.sin(Math.PI * Math.min(1, t / 0.6)) ** 2, false));
    let r = 0; add('ps-talk', mono(ctx, 0.26, (t) => { r += 0.6 * (Math.random() * 2 - 1 - r); return (t < 0.07 ? r * 0.35 : t < 0.15 ? Math.sin(TAU * 1180 * t) * 0.3 : t < 0.17 ? 0 : Math.sin(TAU * 1480 * t) * 0.26) * Math.min(1, (0.26 - t) * 50); }));
  } catch { /* no Web Audio: a silent race */ }
}

export type Loop = 'on' | 'off' | 'whine' | 'rivalOn' | 'wind' | 'kerb' | 'gravel' | 'squeal' | 'rain' | 'crowd' | 'flap' | 'rattle';
const KEY = (k: Loop): string => (k === 'rivalOn' ? 'ps-on' : 'ps-' + k);

/** The running sounds: set a loudness, pitch and side, they ease there. */
export class Loops {
  private snd = new Map<Loop, Phaser.Sound.WebAudioSound>(); private now = new Map<Loop, [number, number, number]>(); private want = new Map<Loop, [number, number, number]>();
  constructor(private s: Phaser.Scene) {
    const E = Phaser.Scenes.Events, pause = (): void => this.snd.forEach((q) => { q.pause(); }), resume = (): void => this.snd.forEach((q) => { q.resume(); });
    s.events.on(E.PAUSE, pause); s.events.on(E.RESUME, resume);
    s.events.once(E.SHUTDOWN, () => { s.events.off(E.PAUSE, pause); s.events.off(E.RESUME, resume); this.snd.forEach((q) => q.destroy()); this.snd.clear(); });
  }
  set(k: Loop, volume: number, rate = 1, pan = 0): void { this.want.set(k, [volume, rate, pan]); }
  quiet(): void { this.want.forEach((v) => { v[0] = 0; }); }
  update(dt: number): void {
    this.want.forEach(([v, r, p], k) => {
      const q = this.now.get(k) ?? [0, r, p]; q[0] = damp(q[0], v, k === 'on' || k === 'off' ? 14 : 7, dt); q[1] = damp(q[1], r, 22, dt); q[2] = damp(q[2], p, 8, dt); this.now.set(k, q);
      let s = this.snd.get(k); if (q[0] < 0.003 && !s) return;
      if (!s) { if (!this.s.cache.audio.exists(KEY(k))) return; s = this.s.sound.add(KEY(k), { loop: true, volume: 0 }) as Phaser.Sound.WebAudioSound; try { s.play(); } catch { /* audio locked */ } this.snd.set(k, s); }
      s.setVolume(clamp(q[0], 0, 1)); s.setRate(clamp(q[1], 0.2, 3)); if (Math.abs(s.pan - q[2]) > 0.02) s.setPan(clamp(q[2], -1, 1));
    });
  }
}
