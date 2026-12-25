// Purple Sector: the engines. What is heard was recorded at a race track (a CC0 recording of cars with V8s that turn
// 18,000 times a minute, docs/assets/LICENSES.md); tools/purple-sector/build-engine.py cut them into five loops
// that are equally long and in step beat for beat: the engine idling, at low, middle and high revs on the throttle,
// and with the throttle shut. One source plays all five at once as the channels of one buffer, so there is one
// speed (the revs) and the tone comes from how loud each channel is; nothing beats or cancels while one fades
// into the next. On top: the cut and the blow of a gear change, the blip and the cracks on the way down, the
// limiter, Doppler, distance, and which end of the car is towards the ear.
import Phaser from 'phaser';
import { loadAudio } from '@core';
import { clamp, lerp } from './defs';
import type { Car, Session } from './race';

const KEY = 'ps-engine';
/** Beats of one bank of cylinders a second: in the loops, and at full revs in the game (18,000 a minute). */
const BEAT = 490, TOP = 600;
// where everything is in the file, in seconds (printed by build-engine.py)
const LOOP = 2.3510204, LOOPS = [0.11429, 2.73923, 5.36417, 7.98912, 10.61406], SHIFTS = [13.1247, 13.3247, 13.5247, 13.7247], POPS = [13.9247, 14.0847, 14.2447, 14.4047, 14.5647, 14.7247];
/** How loud the engines are beside everything else. */
export const ENGINE = 0.46;
/** The beats a second at which each loop on the throttle sounds as recorded. */
const AT = [225, 330, 480, 600];

export const loadEngine = (l: Phaser.Loader.LoaderPlugin): void => loadAudio(l, KEY, 'ayvago/purple-sector/engine');

interface Cuts { loops: AudioBuffer; shifts: AudioBuffer[]; pops: AudioBuffer[] }
const cuts = new WeakMap<BaseAudioContext, Cuts>();
function cut(ctx: BaseAudioContext, all: AudioBuffer): Cuts {
  let c = cuts.get(ctx); if (c) return c;
  const r = all.sampleRate, d = all.getChannelData(0), n = Math.round(LOOP * r), loops = ctx.createBuffer(LOOPS.length, n, r);
  LOOPS.forEach((t, i) => { const a = Math.round(t * r); loops.copyToChannel(d.subarray(a, a + n), i); });
  const shot = (sec: number) => (t: number): AudioBuffer => { const a = Math.round(t * r), b = ctx.createBuffer(1, Math.round(sec * r), r); b.copyToChannel(d.subarray(a, a + b.length), 0); return b; };
  c = { loops, shifts: SHIFTS.map(shot(0.19)), pops: POPS.map(shot(0.13)) }; cuts.set(ctx, c); return c;
}

/** What one engine does this frame. */
export interface Drive {
  /** 0 standing still, 0.22 idling, 1 at the limiter. */ rev: number; /** 0..1 */ gas: number; gear: number;
  /** Loudness, side (-1..1) and pitch (Doppler, 1 = none). */ vol: number; pan: number; pitch: number;
  /** Metres to the ear; 1 the exhaust points at it, 0 the nose; heard from inside the helmet. */ far: number; rear: number; helmet: boolean;
  /** The limiter cuts in: the pit lane, or a gear held too long. */ limit: boolean;
}

/** One engine. */
class Motor {
  car = -1; private src: AudioBufferSourceNode; private layer: GainNode[]; private gate: GainNode; private low: BiquadFilterNode; private high: BiquadFilterNode; private air: BiquadFilterNode; private out: GainNode; private pan: StereoPannerNode; private lfo: OscillatorNode; private stutter: GainNode;
  private load = 0; private gear = 0; private shiftT = 9; private blip = 0; private pops = 0; private popT = 0; private calm = 0; private drift = 0; private own = 1; vol = 0;

  constructor(private ctx: AudioContext, private c: Cuts, to: AudioNode, /** 0..1: how much of the cracks and blows is heard (all of it for the player's own). */ private busy: number) {
    const g = (v: number): GainNode => { const q = ctx.createGain(); q.gain.value = v; return q; }, f = (type: BiquadFilterType, hz: number): BiquadFilterNode => { const q = ctx.createBiquadFilter(); q.type = type; q.frequency.value = hz; return q; };
    const split = ctx.createChannelSplitter(LOOPS.length); this.src = ctx.createBufferSource(); this.src.buffer = c.loops; this.src.loop = true; this.src.connect(split);
    this.gate = g(1); this.layer = LOOPS.map((_, i) => { const q = g(0); split.connect(q, i); q.connect(this.gate); return q; });
    this.low = f('lowshelf', 280); this.high = f('highshelf', 2600); this.air = f('lowpass', 18000); this.air.Q.value = 0.3; this.out = g(0); this.pan = ctx.createStereoPanner();
    this.gate.connect(this.low).connect(this.high).connect(this.air).connect(this.out).connect(this.pan).connect(to);
    this.lfo = ctx.createOscillator(); this.lfo.type = 'triangle'; this.lfo.frequency.value = 21; this.stutter = g(0); this.lfo.connect(this.stutter).connect(this.gate.gain);
    this.src.start(0, Math.random() * LOOP); this.lfo.start();
  }
  /** Another car takes this engine over: every one is tuned a little differently. */
  take(car: number, d: Drive): void { this.car = car; this.gear = d.gear; this.load = d.gas; this.own = 1 + (((car * 37) % 11) - 5) * 0.0035; this.shiftT = 9; this.pops = this.blip = 0; }

  private shot(b: AudioBuffer, vol: number, rate: number, wait = 0): void {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(this.low); s.onended = () => { s.disconnect(); g.disconnect(); }; s.start(this.ctx.currentTime + wait);
  }
  update(d: Drive, dt: number): void {
    const now = this.ctx.currentTime, ease = (p: AudioParam, v: number, sec: number): void => { p.setTargetAtTime(v, now, sec); }, pick = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
    this.shiftT += dt; this.calm -= dt; this.blip = Math.max(0, this.blip - dt);
    if (d.gear !== this.gear) {
      const up = d.gear > this.gear; this.gear = d.gear;
      if (this.shiftT > 0.07 && d.rev > 0.35) {
        this.shiftT = 0;
        if (up && d.gas > 0.25) {
          // the ignition is cut for a moment while the next gear goes in, then all of it is back at once
          const g = this.gate.gain; g.cancelScheduledValues(now); g.setValueAtTime(1, now); g.linearRampToValueAtTime(0.3, now + 0.007); g.setValueAtTime(0.3, now + 0.03); g.linearRampToValueAtTime(1.12, now + 0.042); g.linearRampToValueAtTime(1, now + 0.16);
          this.shot(pick(this.c.shifts), lerp(0.45, 0.85, this.busy), 0.94 + Math.random() * 0.14);
        } else if (!up) { this.blip = 0.1; this.shot(pick(this.c.shifts), 0.24 * lerp(0.2, 1, this.busy), 1.2 + Math.random() * 0.2); if (Math.random() < 0.5 * this.busy) { this.pops = 1 + Math.floor(Math.random() * 2); this.popT = 0.05 + Math.random() * 0.05; } }
      }
    }
    // the throttle: fire behind the notes or not; lifting off at high revs sends fuel into a hot exhaust
    const want = Math.max(d.gas, this.blip > 0 ? 0.8 : 0), was = this.load; this.load += (want - this.load) * (1 - Math.exp(-dt / (want > this.load ? 0.028 : 0.045)));
    if (was > 0.55 && this.load <= 0.55 && want < 0.2 && d.rev > 0.55 && this.calm <= 0 && Math.random() < this.busy) { this.calm = 0.9; this.pops = 1 + Math.floor(Math.random() * 3); this.popT = 0.03 + Math.random() * 0.06; }
    if (this.load < 0.2 && d.rev > 0.6 && !this.pops && Math.random() < dt * 0.8 * this.busy) { this.pops = 1; this.popT = 0; }
    if (this.pops && (this.popT -= dt) <= 0) { this.pops--; this.popT = 0.035 + Math.random() ** 2 * 0.16; this.shot(pick(this.c.pops), (0.22 + Math.random() * 0.38) * clamp(d.rev, 0.4, 1), 0.8 + Math.random() * 0.5); }
    // the revs: idling at 6,700, from there on as the wheels turn
    const turn = d.rev < 0.65 ? lerp(0.37, 0.65, clamp((d.rev - 0.22) / 0.43, 0, 1)) : Math.min(1.04, d.rev), beat = TOP * turn * this.own * (d.rev < 0.1 ? 0.2 + d.rev * 8 : 1);
    this.drift += (Math.random() - 0.5) * 0.004 - this.drift * Math.min(1, dt * 6); ease(this.src.playbackRate, (beat / BEAT) * d.pitch * (1 + this.drift), 0.012);
    let i = 0; while (i < 2 && beat > AT[i + 1]) i++; const k = clamp((beat - AT[i]) / (AT[i + 1] - AT[i]), 0, 1), still = clamp((300 - beat) / 70, 0, 1), on = Math.max(this.load, still * 0.55), loud = lerp(0.55, 1, clamp((beat - 220) / 330, 0, 1));
    for (let j = 0; j < 4; j++) ease(this.layer[j].gain, (j === i ? 1 - k : j === i + 1 ? k : 0) * Math.sqrt(on) * loud, 0.01);
    ease(this.layer[4].gain, Math.sqrt(1 - on) * 0.62 * loud, 0.014);
    ease(this.stutter.gain, d.limit && d.gas > 0.1 ? 0.42 : 0, 0.02);
    // where it is heard from
    const near = clamp(1 - d.far / 40, 0, 1); ease(this.low.gain, d.helmet ? 5 : 2.5 * near, 0.05); ease(this.high.gain, d.helmet ? -2 : lerp(-4, 3.5, d.rear) * (0.4 + 0.6 * near), 0.05);
    ease(this.air.frequency, d.helmet ? 9000 : clamp(17000 / (1 + d.far / 55), 1800, 17000) * lerp(0.6, 1, d.rear), 0.05); ease(this.pan.pan, clamp(d.pan, -1, 1), 0.04); this.vol = d.vol; ease(this.out.gain, d.vol, 0.03);
  }
  /** Fades out; free for another car a moment later. */
  hush(): void { this.vol = 0; this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04); }
  end(): void { for (const s of [this.src, this.lfo]) { try { s.stop(); } catch { /* never started */ } s.disconnect(); } this.stutter.disconnect(); this.pan.disconnect(); }
}

interface Heard extends Drive { car: number }
/** Where the ear is, which way is right, whether it rides with the player (then it moves with the car) and how loud all of it is. */
export interface Ear { x: number; z: number; rx: number; rz: number; aboard: boolean; helmet: boolean; loud: number }

/** One car as the ear hears it: where from, and the pitch bent by the car's speed towards the ear and the ear's own. */
function heard(r: Car, s: Session, ear: Ear): Heard {
  const own = r === s.me, free = own && ear.aboard, dx = ear.x - r.x, dz = ear.z - r.z, d = Math.max(0.1, Math.hypot(dx, dz)), nx = dx / d, nz = dz / d, to = r.v * (Math.sin(r.dir) * nx + Math.cos(r.dir) * nz), away = ear.aboard ? s.me.v * (Math.sin(s.me.dir) * nx + Math.cos(s.me.dir) * nz) : 0;
  return { car: r.id, rev: r.rpm, gas: r.gas, gear: r.gear, vol: ear.loud * (own ? 1 : 0.9) * (free ? 1 : 1 / (1 + (d / (own ? 26 : 17)) ** 1.5)) * clamp(r.rpm * 12, 0, 1), pan: free ? 0 : clamp(-(dx * ear.rx + dz * ear.rz) / Math.max(5, d), -0.85, 0.85),
    pitch: free ? 1 : clamp((343 - away) / (343 - to), 0.74, 1.36), far: free ? 0 : d, rear: free ? 1 : 0.5 - 0.5 * (Math.sin(r.h) * nx + Math.cos(r.h) * nz), helmet: free && ear.helmet, limit: r.mode === 'pit' ? r.v > 6 : r.human && s.o.manual && r.rpm > 1.005 };
}

/** All engines within earshot: the player's own and the nearest others. */
export class Engines {
  private bus: GainNode | null = null; private mine: Motor | null = null; private others: Motor[] = []; private rest = new Map<Motor, number>();
  constructor(s: Phaser.Scene, n = 3) {
    const m = s.sound as Phaser.Sound.WebAudioSoundManager, ctx = m.context, all = s.cache.audio.get(KEY) as AudioBuffer | undefined; if (!ctx || !all || !('getChannelData' in all)) return;
    try {
      // into the manager's mute switch, so the player's sound button, the volume and the master compressor work as for every sound
      const c = cut(ctx, all), bus = ctx.createGain(); bus.connect(m.destination); this.bus = bus; this.mine = new Motor(ctx, c, bus, 1); this.others = Array.from({ length: n }, () => new Motor(ctx, c, bus, 0.2));
      const E = Phaser.Scenes.Events, off = (): void => { bus.gain.setTargetAtTime(0, ctx.currentTime, 0.02); }, on = (): void => { bus.gain.setTargetAtTime(1, ctx.currentTime, 0.05); };
      s.events.on(E.PAUSE, off); s.events.on(E.RESUME, on);
      s.events.once(E.SHUTDOWN, () => { s.events.off(E.PAUSE, off); s.events.off(E.RESUME, on); this.mine?.end(); this.others.forEach((q) => q.end()); bus.disconnect(); this.mine = this.bus = null; this.others = []; });
    } catch { this.mine = null; this.others = []; }
  }
  /** Called every frame; without a session everything falls silent. */
  hear(s: Session | null, ear: Ear | null, dt: number): void {
    if (!this.mine) return; let me: Heard | null = null, near: Heard[] = [];
    if (s && ear) { me = heard(s.me, s, ear); near = s.cars.filter((r) => r !== s.me && !(r.mode === 'hold' && s.phase !== 'grid') && r.rpm > 0.05).map((r) => ({ r, d: Math.hypot(r.x - ear.x, r.z - ear.z) })).filter((q) => q.d < 160).sort((p, q) => p.d - q.d).slice(0, this.others.length).map((q) => heard(q.r, s, ear)); }
    if (me) { if (this.mine.car !== me.car) this.mine.take(me.car, me); this.mine.update(me, dt); } else this.mine.hush();
    const want = new Map(near.map((h) => [h.car, h]));
    for (const m of this.others) { const h = want.get(m.car); if (h) { m.update(h, dt); want.delete(m.car); this.rest.set(m, 0); } else { if (m.car >= 0) { m.hush(); m.car = -1; } this.rest.set(m, (this.rest.get(m) ?? 1) + dt); } }
    for (const m of this.others) if (m.car < 0 && (this.rest.get(m) ?? 1) > 0.15) { const h = want.values().next().value; if (!h) break; want.delete(h.car); m.take(h.car, h); m.update(h, dt); }
  }
}
