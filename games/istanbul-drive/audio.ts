// Istanbul Drive: the sounds made at start-up (no pack has them): five engines on and off the throttle, tyres, wind,
// rain, the streets by day and the crickets by night, the sea, horns, the indicator's relay, doors, knocks. All follow
// the core's mute switch and go quiet with the pause.
import Phaser from 'phaser';
import type { CarSpec } from './cars';

const TAU = Math.PI * 2, clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
type Fn = (t: number, i: number) => number;
export type ToneKind = CarSpec['tone'];
const seeded = (seed: number) => (): number => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ (seed >>> 15), seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function mono(ctx: BaseAudioContext, sec: number, f: Fn): AudioBuffer { const rate = ctx.sampleRate, n = Math.floor(sec * rate), b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = f(i / rate, i); return b; }
/** Band-limited noise; a loop crosses its end into its start. */
function noise(ctx: BaseAudioContext, sec: number, low: number, high: number, gain: number, shape: (t: number) => number, loop: boolean): AudioBuffer {
  const rate = ctx.sampleRate, n = Math.floor(sec * rate), fade = loop ? Math.floor(rate * 0.3) : 0, raw = new Float32Array(n + fade); let a = 0, b = 0, h = 0; for (let i = 0; i < raw.length; i++) { a += low * (Math.random() * 2 - 1 - a); b += low * (a - b); h += high * (b - h); raw[i] = (b - h) * gain; }
  return mono(ctx, sec, (t, i) => (i < fade ? raw[i] * (i / fade) + raw[n + i] * (1 - i / fade) : raw[i]) * shape(t));
}
/** How each engine is built: cycles a second in the sample (rpm / 120), how much its odd beats show, how hard and how dull it sounds, the rattle of a diesel. */
const ENGINE: Record<ToneKind, { base: number; cyl: number; odd: number; open: number; drive: number; clat: number }> = {
  old: { base: 25, cyl: 4, odd: 0.3, open: 9, drive: 1.5, clat: 0.10 }, turbo: { base: 28, cyl: 4, odd: 0.16, open: 7, drive: 1.3, clat: 0 }, smooth: { base: 22, cyl: 12, odd: 0.05, open: 10, drive: 0.7, clat: 0 }, diesel: { base: 18, cyl: 6, odd: 0.14, open: 8, drive: 1.1, clat: 0.22 }, truck: { base: 22, cyl: 6, odd: 0.24, open: 9, drive: 1.6, clat: 0.08 },
};
/** One second of engine: whole cycles of every partial, so the loop has no seam; the firing beat is the strongest. */
function engine(ctx: BaseAudioContext, k: ToneKind, load: number): AudioBuffer {
  const o = ENGINE[k], rnd = seeded(7 + o.base * 3 + (load ? 1 : 0)), n = ctx.sampleRate, out = new Float32Array(n), sine = new Float32Array(n), top = Math.min(72, Math.floor((load ? 5200 : 2400) / o.base)); for (let i = 0; i < n; i++) sine[i] = Math.sin((TAU * i) / n);
  for (let p = 1; p <= top; p++) { const beat = p % o.cyl === 0 ? 1 : p % (o.cyl / 2) === 0 ? 0.34 : o.odd * (0.4 + rnd()), amp = beat / (1 + (p / (o.open * (load ? 1.6 : 0.8))) ** 1.6), f = o.base * p; let j = Math.floor(rnd() * n); for (let i = 0; i < n; i++) { out[i] += sine[j] * amp; j += f; if (j >= n) j -= n; } }
  // every stroke a little different, the same at both ends; a diesel knocks at each one
  const beats = o.base * (o.cyl / 2), step = n / beats, jit = Array.from({ length: beats + 1 }, () => 0.84 + rnd() * 0.32); jit[beats] = jit[0]; let c = 0; const grit = seeded(5);
  return mono(ctx, 1, (_t, i) => { const q = i / step, a = Math.min(beats - 1, Math.floor(q)), u = q - a, g = jit[a] + (jit[a + 1] - jit[a]) * u; c += 0.55 * (grit() * 2 - 1 - c); return (Math.tanh(out[i] * g * o.drive * (load ? 0.8 : 0.5)) * 0.6 + c * o.clat * Math.exp(-u * 7) * (load ? 1.4 : 1)) * 0.95; });
}
const bell = (f: number, at: number, len: number) => (t: number): number => { const q = t - at; return q < 0 ? 0 : (Math.sin(TAU * f * q) + 0.35 * Math.sin(TAU * f * 2.01 * q) + 0.14 * Math.sin(TAU * f * 3.98 * q)) * Math.exp((-q * 5) / len) * Math.min(1, q * 300); };
/** A horn: two reeds that buzz together. */
const horn = (a: number, b: number, sec: number) => (t: number): number => { const r = (f: number): number => Math.tanh((Math.sin(TAU * f * t) + 0.6 * Math.sin(TAU * f * 2 * t + 0.4) + 0.45 * Math.sin(TAU * f * 3 * t + 1.1) + 0.25 * Math.sin(TAU * f * 5 * t)) * 1.3); return (r(a) + r(b)) * 0.26 * Math.min(1, t * 70) * Math.min(1, (sec - t) * 22); };
export const HORN: Record<string, string> = { leylak: 'ist-horn-old', poyraz: 'ist-horn', mehtap: 'ist-horn-deep', lodos: 'ist-horn', kackar: 'ist-horn-deep' };

const context = (game: Phaser.Game): AudioContext | undefined => (game.sound as Phaser.Sound.WebAudioSoundManager).context;
/** The engine of a car, made when it is first needed. */
export function makeEngine(game: Phaser.Game, k: ToneKind): void { const ctx = context(game), key = 'ist-eng-' + k; if (!ctx || game.cache.audio.exists(key + '-on')) return; try { game.cache.audio.add(key + '-on', engine(ctx, k, 1)); game.cache.audio.add(key + '-off', engine(ctx, k, 0)); } catch { /* a silent drive */ } }
export function makeSounds(game: Phaser.Game): void {
  const ctx = context(game); if (!ctx || game.cache.audio.exists('ist-wind')) return; const add = (k: string, b: AudioBuffer): void => { game.cache.audio.add('ist-' + k, b); };
  try {
    add('wind', noise(ctx, 3, 0.10, 0.008, 3.2, () => 1, true)); add('road', noise(ctx, 2, 0.06, 0.012, 5.2, () => 1, true)); add('rain', noise(ctx, 3, 0.75, 0.2, 1.1, () => 1, true)); add('spray', noise(ctx, 2, 0.5, 0.08, 1.4, () => 1, true));
    const grit = seeded(3); let g = 0; add('gravel', noise(ctx, 2, 0.4, 0.05, 1.5, () => { if (grit() < 0.004) g = 0.7 + grit() * 0.9; g *= 0.9985; return 0.35 + g; }, true));
    add('squeal', mono(ctx, 1, (t) => { const v = 0.4 * Math.sin(TAU * 7 * t); return (Math.sin(TAU * 702 * t + v * 3) + 0.7 * Math.sin(TAU * 939 * t + v * 4) + 0.4 * Math.sin(TAU * 1404 * t + v * 2)) * (0.72 + 0.28 * Math.sin(TAU * 31 * t)) * 0.24; }));
    // the streets: a low hum that swells as cars go by far off; at night crickets in the gardens; the sea on its stones
    const slow = (a: number, b: number, sec: number) => (t: number): number => 0.62 + 0.2 * Math.sin((TAU * a * t) / sec) + 0.18 * Math.sin((TAU * b * t) / sec + 2); add('city', noise(ctx, 6, 0.045, 0.006, 6.4, slow(2, 5, 6), true)); add('sea', noise(ctx, 7, 0.16, 0.012, 2.6, (t) => 0.25 + 0.75 * Math.max(0, Math.sin((TAU * 2 * t) / 7)) ** 2, true));
    add('cricket', mono(ctx, 2, (t) => { const one = (f: number, r: number, p: number): number => { const q = (t * r + p) % 1; return q > 0.45 ? 0 : Math.sin(TAU * f * t) * Math.sin((q / 0.45) * Math.PI) * (0.5 + 0.5 * Math.sin(TAU * 38 * t)); }; return (one(4200, 2, 0) + 0.6 * one(4650, 1.5, 0.3) + 0.4 * one(3900, 2.5, 0.6)) * 0.2; }));
    add('whine', mono(ctx, 1, (t) => (Math.sin(TAU * 1500 * t) + 0.4 * Math.sin(TAU * 3000 * t)) * 0.24)); add('blow', noise(ctx, 0.5, 0.5, 0.12, 2, (t) => Math.min(1, t * 60) * Math.exp(-t * 9) * (0.7 + 0.3 * Math.sin(TAU * 26 * t)), false));
    add('horn', mono(ctx, 0.62, horn(415, 495, 0.62))); add('horn-old', mono(ctx, 0.5, horn(466, 470, 0.5))); add('horn-deep', mono(ctx, 0.7, horn(311, 392, 0.7))); add('honk', mono(ctx, 0.34, horn(392, 466, 0.34)));
    let e = 0; const rnd = (k: number): number => (e += k * (Math.random() * 2 - 1 - e)); const one = (sec: number, f: Fn): AudioBuffer => { e = 0; return mono(ctx, sec, f); };
    add('tick', one(0.06, (t) => rnd(0.8) * Math.exp(-t * 190) * 0.8 + Math.sin(TAU * 2300 * t) * 0.2 * Math.exp(-t * 160))); add('tock', one(0.06, (t) => rnd(0.6) * Math.exp(-t * 190) * 0.7 + Math.sin(TAU * 1650 * t) * 0.2 * Math.exp(-t * 160)));
    add('shift', one(0.12, (t) => (rnd(0.35) * 1.5 + Math.sin(TAU * 96 * t) * 0.7) * Math.exp(-t * 40) * Math.min(1, t * 900)));
    add('door', one(0.42, (t) => (Math.sin(TAU * 82 * t) * 1.2 * Math.exp(-t * 26) + rnd(0.25) * 2.2 * Math.exp(-t * 34) + (t > 0.05 ? Math.sin(TAU * 640 * t) * 0.12 * Math.exp(-(t - 0.05) * 60) : 0)) * 0.8));
    add('knock', one(0.5, (t) => (rnd(0.18) * 2.4 * Math.exp(-t * 15) + (Math.sin(TAU * 74 * t) * 1.1 + Math.sin(TAU * 221 * t) * 0.3) * Math.exp(-t * 12)) * 0.8)); add('scrape', one(0.6, (t) => (rnd(0.5) * 0.9 + Math.sin(TAU * 1670 * t + 3 * Math.sin(TAU * 43 * t)) * 0.12) * Math.min(1, t * 60) * Math.exp(-t * 5)));
    add('crash', one(1.3, (t) => (Math.sin(TAU * 56 * t) * 1.1 * Math.exp(-t * 8) + rnd(0.28) * 2.6 * Math.exp(-t * 9) + (Math.sin(TAU * 640 * t) + 0.6 * Math.sin(TAU * 1430 * t) + 0.4 * Math.sin(TAU * 2310 * t)) * 0.13 * Math.exp(-t * 5)) * 0.75));
    const shards = Array.from({ length: 16 }, () => [2600 + Math.random() * 4200, 0.04 + Math.random() * 0.4, 0.3 + Math.random() * 0.7]); add('glass', one(0.9, (t) => shards.reduce((s, [f, a, v]) => (t < a ? s : s + Math.sin(TAU * f * (t - a)) * Math.exp(-(t - a) * 26) * v), 0) * 0.13 + rnd(0.7) * 0.7 * Math.exp(-t * 16)));
    add('clank', one(0.9, (t) => (Math.sin(TAU * 412 * t) + 0.7 * Math.sin(TAU * 1033 * t) + 0.5 * Math.sin(TAU * 1777 * t)) * 0.3 * Math.exp(-t * 7) + rnd(0.4) * 0.9 * Math.exp(-t * 30))); add('leaves', noise(ctx, 0.9, 0.6, 0.15, 1.6, (t) => Math.min(1, t * 20) * Math.exp(-t * 4), false)); add('splash', noise(ctx, 1.2, 0.35, 0.02, 3, (t) => Math.min(1, t * 30) * Math.exp(-t * 3.4), false));
    add('shutter', one(0.22, (t) => rnd(0.75) * (Math.exp(-t * 120) + (t > 0.09 ? Math.exp(-(t - 0.09) * 90) : 0)) * 0.9)); add('gate', mono(ctx, 0.8, (t) => (bell(784, 0, 0.8)(t) + bell(1175, 0.09, 1.2)(t)) * 0.28)); add('coin', mono(ctx, 0.9, (t) => (bell(1319, 0, 0.7)(t) + bell(1760, 0.07, 1.1)(t) + 0.5 * bell(2637, 0.14, 0.9)(t)) * 0.22)); add('swish', noise(ctx, 0.5, 0.22, 0.03, 2.2, (t) => Math.sin(Math.PI * Math.min(1, t / 0.5)) ** 2, false));
    add('gull', mono(ctx, 1.4, (t) => [0, 0.36, 0.66, 0.92].reduce((s, a, i) => { const q = (t - a) / (0.3 - i * 0.03); if (q < 0 || q > 1) return s; const f = 1150 + 420 * Math.sin(q * 2.6) - i * 40; return s + (Math.sin(TAU * f * (t - a)) + 0.5 * Math.sin(TAU * f * 2 * (t - a)) + 0.3 * Math.sin(TAU * f * 3 * (t - a))) * Math.sin(Math.PI * q) * 0.22; }, 0)));
  } catch { /* no Web Audio: a silent drive */ }
}

export type Loop = 'on' | 'off' | 'whine' | 'wind' | 'road' | 'gravel' | 'squeal' | 'rain' | 'spray' | 'city' | 'sea' | 'cricket' | 'near';
/** The running sounds: set a loudness, pitch and side, they ease there. */
export class Loops {
  private snd = new Map<Loop, Phaser.Sound.WebAudioSound>(); private now = new Map<Loop, [number, number, number]>(); private want = new Map<Loop, [number, number, number]>(); private tone: ToneKind = 'old';
  constructor(private s: Phaser.Scene) { const E = Phaser.Scenes.Events, pause = (): void => this.snd.forEach((q) => { q.pause(); }), resume = (): void => this.snd.forEach((q) => { q.resume(); }); s.events.on(E.PAUSE, pause); s.events.on(E.RESUME, resume); s.events.once(E.SHUTDOWN, () => { s.events.off(E.PAUSE, pause); s.events.off(E.RESUME, resume); this.snd.forEach((q) => q.destroy()); this.snd.clear(); }); }
  /** Another car, another engine. */
  engine(k: ToneKind): void { makeEngine(this.s.game, k); if (k === this.tone) return; this.tone = k; for (const q of ['on', 'off'] as Loop[]) { this.snd.get(q)?.destroy(); this.snd.delete(q); this.now.delete(q); } }
  private key(k: Loop): string { return k === 'on' || k === 'off' ? `ist-eng-${this.tone}-${k}` : k === 'near' ? 'ist-road' : 'ist-' + k; }
  set(k: Loop, volume: number, rate = 1, pan = 0): void { this.want.set(k, [volume, rate, pan]); }
  /** The engine at this speed, load 0 … 1. */
  revs(rpm: number, load: number, loud: number): void { const r = rpm / 120 / ENGINE[this.tone].base; this.set('on', loud * load, r); this.set('off', loud * (1 - load * 0.8) * 0.85, r); }
  quiet(): void { this.want.forEach((v) => { v[0] = 0; }); }
  update(dt: number): void {
    const k1 = (r: number): number => 1 - Math.exp(-r * dt); this.want.forEach(([v, r, p], k) => {
      const q = this.now.get(k) ?? [0, r, p]; q[0] += (v - q[0]) * k1(k === 'on' || k === 'off' ? 13 : 6); q[1] += (r - q[1]) * k1(24); q[2] += (p - q[2]) * k1(8); this.now.set(k, q); let s = this.snd.get(k); if (q[0] < 0.003 && !s) return;
      if (!s) { if (!this.s.cache.audio.exists(this.key(k))) return; s = this.s.sound.add(this.key(k), { loop: true, volume: 0 }) as Phaser.Sound.WebAudioSound; try { s.play(); } catch { /* audio locked */ } this.snd.set(k, s); } s.setVolume(clamp(q[0])); s.setRate(clamp(q[1], 0.2, 3.2)); if (Math.abs(s.pan - q[2]) > 0.02) s.setPan(clamp(q[2], -1, 1));
    });
  }
}
