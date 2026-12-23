// The sea's shape. The same four long swells are written twice: here for the boats, the buoys and the
// wakes (JavaScript) and in WAVE_GLSL for the water's vertices and its light (the shader), so whatever
// floats sits exactly on the surface that is drawn.
export interface Swell { kx: number; kz: number; w: number; p: number; a: number }
export const SWELLS: Swell[] = [
  { kx: 0.155, kz: 0.02, w: 0.95, p: 0, a: 0.44 },
  { kx: -0.03, kz: 0.125, w: -1.1, p: 1.3, a: 0.32 },
  { kx: 0.1, kz: 0.11, w: 1.5, p: 2.1, a: 0.2 },
  { kx: 0.24, kz: -0.21, w: 2.05, p: 0.6, a: 0.13 },
];

/** Height of the sea at (x, z) at time t; `amp` is the harbour's wave height. */
export function waveY(x: number, z: number, t: number, amp: number): number {
  let y = 0;
  for (const s of SWELLS) y += s.a * Math.sin(s.kx * x + s.kz * z + s.w * t + s.p);
  return y * amp;
}

/** Slope of the sea at (x, z): dy/dx and dy/dz. */
export function waveSlope(x: number, z: number, t: number, amp: number, out: { x: number; z: number }): { x: number; z: number } {
  out.x = 0; out.z = 0;
  for (const s of SWELLS) {
    const c = s.a * Math.cos(s.kx * x + s.kz * z + s.w * t + s.p) * amp;
    out.x += c * s.kx;
    out.z += c * s.kz;
  }
  return out;
}

const f = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : String(n));
/** waveAt(p, t, amp) → (height, dy/dx, dy/dz). */
export const WAVE_GLSL = `
vec3 waveAt(vec2 p, float t, float amp) {
  vec3 r = vec3(0.0); float a;
${SWELLS.map((s) => `  a = ${f(s.kx)} * p.x + ${f(s.kz)} * p.y + ${f(s.w)} * t + ${f(s.p)}; r += ${f(s.a)} * vec3(sin(a), ${f(s.kx)} * cos(a), ${f(s.kz)} * cos(a));`).join('\n')}
  return r * amp;
}`;
