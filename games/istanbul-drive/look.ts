// Istanbul Drive: the light of an hour of an October day at 41 degrees north, clear or raining: where the sun
// stands, what colour it and the sky have, how thick the haze is. Pure numbers for the view.

export type V3 = [number, number, number];
export interface Light {
  /** Towards the sun (or the moon at night). */ dir: V3; sun: V3; power: number; /** Sky above, sky at the horizon, sky near the sun; linear colours. */ zenith: V3; horizon: V3; glow: V3; ground: V3;
  ambient: number; haze: number; exposure: number; /** 0 day … 1 night: windows and lamps. */ night: number; stars: number; cloud: number; cloudColor: V3; cloudDark: V3; wet: number; elevation: number;
}
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v)), smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Rows: the sun's height in degrees, its colour, zenith, horizon, glow, sky light, exposure. */
const ROWS: { e: number; sun: V3; p: number; z: V3; h: V3; g: V3; a: number; x: number }[] = [
  { e: -18, sun: [0.55, 0.66, 1], p: 0.16, z: [0.004, 0.007, 0.018], h: [0.030, 0.030, 0.050], g: [0.035, 0.030, 0.045], a: 0.30, x: 1.35 },
  { e: -9, sun: [0.55, 0.66, 1], p: 0.12, z: [0.010, 0.018, 0.050], h: [0.085, 0.065, 0.090], g: [0.24, 0.12, 0.09], a: 0.40, x: 1.32 },
  { e: -3, sun: [1, 0.48, 0.22], p: 0.05, z: [0.045, 0.085, 0.21], h: [0.42, 0.27, 0.24], g: [1.0, 0.42, 0.16], a: 0.66, x: 1.18 },
  { e: 2, sun: [1, 0.50, 0.22], p: 1.5, z: [0.10, 0.19, 0.42], h: [0.86, 0.50, 0.30], g: [1.7, 0.70, 0.24], a: 1.05, x: 1.06 },
  { e: 9, sun: [1, 0.72, 0.44], p: 3.1, z: [0.12, 0.26, 0.58], h: [0.78, 0.64, 0.50], g: [1.6, 0.95, 0.48], a: 1.32, x: 1.0 },
  { e: 22, sun: [1, 0.88, 0.72], p: 4.1, z: [0.105, 0.265, 0.64], h: [0.60, 0.72, 0.84], g: [1.25, 1.1, 0.88], a: 1.40, x: 0.83 },
  { e: 50, sun: [1, 0.95, 0.86], p: 4.6, z: [0.085, 0.245, 0.64], h: [0.55, 0.72, 0.90], g: [1.15, 1.1, 1.0], a: 1.36, x: 0.75 },
];

/** hour 0 … 24; rain 0 … 1. */
export function lightAt(hour: number, rain = 0): Light {
  const lat = (41 * Math.PI) / 180, dec = (-9 * Math.PI) / 180, w = ((hour - 13.1) / 12) * Math.PI, sinE = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(w), el = Math.asin(sinE), east = -Math.cos(dec) * Math.sin(w), south = Math.sin(lat) * Math.cos(dec) * Math.cos(w) - Math.cos(lat) * Math.sin(dec), deg = (el * 180) / Math.PI;
  let i = 0; while (i < ROWS.length - 2 && ROWS[i + 1].e < deg) i++; const a = ROWS[i], b = ROWS[i + 1], t = clamp((deg - a.e) / (b.e - a.e)); const night = 1 - smooth(-5, 3, deg);
  // the sun until it is well down, then a moon high in the south
  const moon = deg < -5, dir: V3 = moon ? [0.35, 0.80, 0.49] : [east, Math.max(0.035, sinE), south], l = Math.hypot(...dir); dir[0] /= l; dir[1] /= l; dir[2] /= l;
  const grey = (v: V3, k: number): V3 => { const y = v[0] * 0.3 + v[1] * 0.55 + v[2] * 0.15; return mix(v, [y * 0.94, y, y * 1.05], k); }, q = rain;
  const zen = grey(mix(a.z, b.z, t), q * 0.88), hor = grey(mix(a.h, b.h, t), q * 0.85), day = 1 - night;
  return {
    dir, sun: mix(a.sun, b.sun, t), power: (moon ? smooth(-5, -9, deg) * 0.16 : (a.p + (b.p - a.p) * t) * smooth(-4, 1.5, deg)) * (1 - 0.90 * q), zenith: mix(zen, [hor[0] * 0.62, hor[1] * 0.62, hor[2] * 0.64], q * 0.85), horizon: [hor[0] * (1 - 0.28 * q), hor[1] * (1 - 0.28 * q), hor[2] * (1 - 0.26 * q)], glow: mix(mix(a.g, b.g, t), hor, q * 0.95),
    ground: mix([0.012, 0.012, 0.015], [0.21, 0.20, 0.185], day), ambient: (a.a + (b.a - a.a) * t) * (1 - 0.14 * q), haze: (0.00030 + 0.00016 * smooth(12, 1, deg) * day + 0.0011 * q), exposure: (a.x + (b.x - a.x) * t) * (1 + 0.12 * q), night, stars: smooth(-4, -11, deg) * (1 - q), cloud: 0.36 + 0.64 * q,
    cloudColor: mix(mix([0.045, 0.045, 0.06], mix([1.5, 0.75, 0.45], [1.25, 1.24, 1.22], smooth(2, 18, deg)), smooth(-7, 4, deg)), [0.5 * day + 0.03, 0.53 * day + 0.03, 0.57 * day + 0.035], q), cloudDark: mix(mix([0.012, 0.012, 0.02], mix([0.42, 0.30, 0.34], [0.55, 0.62, 0.72], smooth(2, 18, deg)), smooth(-7, 4, deg)), [0.28 * day + 0.014, 0.30 * day + 0.014, 0.335 * day + 0.02], q), wet: q, elevation: deg,
  };
}
