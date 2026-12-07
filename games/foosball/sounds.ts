// Sounds the CC0 packs do not have, synthesised once into Phaser's audio cache (so they follow the
// sound switch like any loaded sound):
//   'cheer'    a happy crowd: many voices rising into an "aaah!" over a soft roar
//   'applause' clapping that swells and fades
//   'roll'     the ball rumbling over the felt (looped; its level follows the ball's speed)
import Phaser from 'phaser';

function cheerBuffer(ctx: BaseAudioContext): AudioBuffer {
  const rate = ctx.sampleRate, secs = 2.4, n = Math.floor(rate * secs);
  const buf = ctx.createBuffer(2, n, rate);
  const SIN = new Float32Array(4096);
  for (let i = 0; i < 4096; i++) SIN[i] = Math.sin((i / 4096) * Math.PI * 2);
  const sin = (ph: number) => SIN[Math.floor((ph - Math.floor(ph)) * 4096)];
  // an "ah" vowel: harmonics weighted by two formants
  const formant = (f: number) => Math.exp(-(((f - 780) / 260) ** 2)) + 0.7 * Math.exp(-(((f - 1250) / 320) ** 2)) + 0.12;
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let v = 0; v < 22; v++) {
      const f0 = 170 + Math.random() * 230;
      const start = Math.random() * 0.25, att = 0.12 + Math.random() * 0.25, len = 1.2 + Math.random() * 0.9;
      const glide = 1.12 + Math.random() * 0.18, vib = 4 + Math.random() * 3;
      const amps: number[] = [];
      for (let h = 1; h <= 7; h++) amps.push(formant(f0 * h) / h ** 0.6);
      let ph = 0;
      const i0 = Math.floor(start * rate), i1 = Math.min(n, Math.floor((start + len) * rate));
      for (let i = i0; i < i1; i++) {
        const t = (i - i0) / rate;
        const f = f0 * (1 + (glide - 1) * Math.min(1, t / 0.35)) * (1 + 0.012 * Math.sin(t * vib * 6.283));
        ph += f / rate;
        let s = 0;
        for (let h = 0; h < 7; h++) s += amps[h] * sin(ph * (h + 1));
        const env = Math.min(1, t / att) * Math.min(1, (len - t) / 0.5);
        d[i] += s * env * 0.035;
      }
    }
    // the roar under the voices
    let lp = 0, lp2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      lp += 0.08 * (Math.random() * 2 - 1 - lp);
      lp2 += 0.3 * (lp - lp2);
      const env = Math.min(1, t / 0.25) * Math.exp(-Math.max(0, t - 0.9) * 1.8);
      d[i] += (lp - lp2 * 0.6) * env * 0.5;
    }
  }
  return buf;
}

function applauseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const rate = ctx.sampleRate, secs = 2.6, n = Math.floor(rate * secs);
  const buf = ctx.createBuffer(2, n, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let k = 0; k < 1000; k++) {
      const t0 = Math.pow(Math.random(), 1.3) * (secs - 0.1);
      const env = Math.min(1, t0 / 0.2) * Math.exp(-Math.max(0, t0 - 0.8) * 1.5);
      const start = Math.floor(t0 * rate), len = Math.floor(rate * (0.007 + Math.random() * 0.01));
      const amp = (0.2 + Math.random() * 0.3) * env;
      let lp = 0;
      for (let i = 0; i < len && start + i < n; i++) {
        lp += 0.55 * (Math.random() * 2 - 1 - lp);
        d[start + i] += lp * amp * Math.exp(-i / (len * 0.35));
      }
    }
  }
  return buf;
}

function rollBuffer(ctx: BaseAudioContext): AudioBuffer {
  const rate = ctx.sampleRate, n = Math.floor(rate * 1.6);
  const buf = ctx.createBuffer(1, n, rate);
  const d = buf.getChannelData(0);
  let lp1 = 0, lp2 = 0, hp = 0;
  for (let i = 0; i < n; i++) {
    lp1 += 0.07 * (Math.random() * 2 - 1 - lp1);
    lp2 += 0.09 * (lp1 - lp2);
    hp += 0.005 * (lp2 - hp);
    d[i] = (lp2 - hp) * 8 * (0.85 + 0.15 * Math.sin((i / rate) * Math.PI * 2 * 31));
  }
  const fade = Math.floor(rate * 0.2);
  for (let i = 0; i < fade; i++) { const k = i / fade; d[i] = d[i] * k + d[n - fade + i] * (1 - k); }
  const out = ctx.createBuffer(1, n - fade, rate);
  out.getChannelData(0).set(d.subarray(0, n - fade));
  return out;
}

export function makeSounds(game: Phaser.Game): void {
  const mgr = game.sound as Phaser.Sound.WebAudioSoundManager;
  const ctx = mgr.context;
  if (!ctx || game.cache.audio.exists('cheer')) return;
  try {
    game.cache.audio.add('cheer', cheerBuffer(ctx));
    game.cache.audio.add('applause', applauseBuffer(ctx));
    game.cache.audio.add('roll', rollBuffer(ctx));
  } catch {
    /* no Web Audio: no crowd */
  }
}
