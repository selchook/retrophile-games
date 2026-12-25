// Istanbul Drive: what hands do at a table, behind a counter and before a rail: they rest on the cloth, lift a cup, cut and eat,
// carry a tray, feel a sleeve. Sets the grips of a figure (gait.ts) for this moment and says what it holds. Pure numbers, no view.
import type { Mood } from './company';
import type { Grip, Walker } from './gait';

const mix = (a: number, b: number, k: number): number => a + (b - a) * k, ease = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
type V3 = [number, number, number];
/** What is in the hands: a cup (how far it tips), knife and fork, a tray. */
export interface Held { cup: number; tip: number; cutlery: boolean; tray: boolean }
const HELD: Held = { cup: 0, tip: 0, cutlery: false, tray: false };
const T: { at: V3; thumb: V3; fingers: V3; k: number }[] = [0, 1].map(() => ({ at: [0, 0, 0], thumb: [0, 1, 0], fingers: [0, 0, 1], k: 0 }));
const put = (i: number, at: V3, thumb: V3, fingers: V3): void => { const o = T[i]; o.at = at; o.thumb = thumb; o.fingers = fingers; o.k = 1; };
/** Palm down on a table. */
const flat = (i: number, at: V3): void => { const s = i ? -1 : 1; put(i, at, [-s, 0.15, 0.25], [-s * 0.34, -0.06, 1]); };

/** mood, for how long, how long it takes; top: the table's height in the figure's own measure; now: the clock. */
export function manners(w: Walker, dt: number, mood: Mood, t: number, len: number, top: number, now: number): Held {
  const s = w.seed, h = w.b.hip, J = w.b.J, H = HELD; H.cup = 0; H.tip = 0; H.cutlery = H.tray = false; T[0].k = T[1].k = 0; let bow = 0, gaze: number | null = null; const mouth = (): V3 => w.carried('head', J[12], J[13] + 0.035, J[14] + 0.145), way = Math.floor(s * 97) % 4, y = top + 0.03;
  const lie = (): void => { if (way === 0) { flat(0, [0.11, y, 0.33]); flat(1, [-0.10, y, 0.36]); } else if (way === 1) { flat(0, [-0.03, y, 0.31]); flat(1, [0.02, y + 0.022, 0.35]); } else if (way === 2) { flat(0, [0.13, y, 0.31]); } else { flat(1, [-0.12, y, 0.33]); } };
  switch (mood) {
    case 'rest': if (top) lie(); break;
    case 'chat': if (top && way !== 3) flat(0, [0.12, y, 0.31]); break;
    case 'sip': {
      if (!top) break; const up = ease(0.7, 1.5, t) * (1 - ease(len - 1.5, len - 0.7, t)), on = ease(0, 0.55, t) * (1 - ease(len - 0.35, len, t)), a: V3 = [-0.12, y + 0.035, 0.36], m = mouth(), k = up; put(1, [mix(a[0], m[0] - 0.035, k), mix(a[1], m[1] - 0.045, k) + 0.03 * Math.sin(Math.PI * k), mix(a[2], m[2] + 0.035, k)], [0.1, 1, -0.1 + 0.35 * k], [mix(0.55, 0.95, k), 0.05, mix(0.85, 0.15, k)]); T[1].k = on; if (t > 0.45 && t < len - 0.45) { H.cup = 1; H.tip = up * ease(1.4, 1.9, t) * (1 - ease(len - 2.0, len - 1.6, t)); } if (way !== 3) flat(0, [0.12, y, 0.31]); gaze = 0.12 * up; break;
    }
    case 'eat': {
      if (!top) break; const c = (now * 0.27 + s * 7) % 1, up = ease(0.55, 0.68, c) * (1 - ease(0.80, 0.93, c)), saw = c < 0.5 ? Math.sin(now * 9) * 0.012 : 0, m = mouth(); put(0, [mix(0.085, m[0] + 0.05, up), mix(y + 0.075, m[1] - 0.055, up), mix(0.36, m[2] + 0.075, up)], [-0.8, 0.5, 0.35], [-0.4, mix(-0.55, 0.1, up), mix(1, 0.2, up)]); put(1, [-0.085, y + 0.075, 0.355 + saw], [0.8, 0.5, 0.35], [0.4, -0.55, 1]); H.cutlery = true; bow = 0.10 + 0.05 * up; gaze = 0.42 * (1 - up) + 0.16; break;
    }
    case 'clasp': put(0, [0.035, h + 0.075, 0.175], [-0.35, 0.85, 0.3], [-0.95, -0.35, 0.35]); put(1, [-0.02, h + 0.095, 0.20], [0.35, 0.85, 0.3], [0.95, -0.35, 0.30]); break;
    case 'work': { const a = Math.sin(now * 1.3 + s * 9), b = Math.sin(now * 2.1 + s * 5); flat(0, [0.15 + 0.03 * a, y + 0.03 + 0.02 * Math.max(0, b), 0.33 + 0.03 * b]); flat(1, [-0.13 - 0.05 * b, y + 0.03 + 0.03 * Math.max(0, a), 0.34 + 0.04 * a]); bow = 0.07; gaze = 0.38 + 0.12 * a; break; }
    case 'tray': put(0, [0.205, h + 0.235, 0.27], [1, 0.12, 0.05], [0.12, 0.06, 1]); H.tray = true; break;
    case 'serve': { const k = ease(0.25, 1.0, t) * (1 - ease(len - 0.9, len - 0.2, t)); put(0, [0.205, h + 0.235, 0.26], [1, 0.12, 0.05], [0.12, 0.06, 1]); put(1, [mix(-0.10, -0.06, k), mix(h + 0.16, top + 0.07, k), mix(0.24, 0.56, k)], [0.25, 0.9, 0.2], [0.45, -0.25, 1]); H.tray = true; bow = 0.30 * k; gaze = 0.30 + 0.2 * k; break; }
    case 'bag': case 'bags': { const k = ease(0.9, 1.6, t), hang = (i: number): void => { const e = i ? -1 : 1; put(i, [e * mix(0.13, 0.285 * w.b.k, k), mix(h + 0.16, h - 0.135, k), mix(0.46, 0.035, k)], [-e * 0.12, 0.05, 1], [-e * mix(0.2, 0.12, k), -1, mix(0.3, 0.05, k)]); }; hang(1); if (mood === 'bags') hang(0); break; } // reaches out, then lets it hang
    case 'box': { const z = mix(0.44, 0.33, ease(0.9, 1.5, t)); for (const i of [0, 1]) { const e = i ? -1 : 1; put(i, [e * 0.105, h + 0.13, z - 0.02], [e, 0.15, 0.25], [-e * 0.15, -0.05, 1]); } gaze = 0.2; break; }
    case 'greet': { const k = ease(0, 0.35, t) * (1 - ease(1.1, 1.6, t)), a = Math.sin(t * 11) * 0.05; if (k > 0.02) put(1, [-0.27 + a, h + 0.52, 0.24], [-0.9, 0.1, -0.3], [0.05 + a * 3, 1, 0.12]); T[1].k = k; break; } // a wave
    case 'look': { const c = (now * 0.16 + s * 5) % 1, k = ease(0.08, 0.2, c) * (1 - ease(0.72, 0.86, c)), x = 0.05 * Math.sin(now * 0.7 + s * 8); if (k > 0.02) put(1, [-0.10 + x, h + 0.20 + 0.05 * Math.sin(now * 0.5), mix(0.24, 0.43, k)], [0.55, 0.75, 0.2], [0.35, -0.15, 1]); T[1].k = k; gaze = 0.28 + 0.1 * Math.sin(now * 0.4 + s * 4); bow = 0.05 * k; break; }
  }
  const r = Math.min(1, dt * 6.5); T.forEach((o, i) => { const g: Grip = w.grips[i], e = i ? -1 : 1; if (o.k && g.k < 0.02) { g.at = [...o.at]; g.thumb = [...o.thumb]; g.fingers = [...o.fingers]; } if (o.k) for (let q = 0; q < 3; q++) { g.at[q] += (o.at[q] - g.at[q]) * Math.min(1, r * 1.5); g.thumb[q] += (o.thumb[q] - g.thumb[q]) * r; g.fingers[q] += (o.fingers[q] - g.fingers[q]) * r; } g.k += (o.k - g.k) * r; if (g.k < 0.01) g.k = 0; g.elbow = mood === 'look' || mood === 'serve' ? [e * 0.5, -1, -0.4] : [e * 0.75, -1, -0.25]; g.close = mood === 'bag' || mood === 'bags' ? 0.95 : mood === 'greet' ? 0.08 : mood === 'box' ? 0.12 : 0.6; });
  w.sway[1] += (bow - w.sway[1]) * Math.min(1, dt * 4); w.gaze = gaze; return H;
}
