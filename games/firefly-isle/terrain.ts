// Firefly Isle: the land as geometry. The island is cut into square chunks. Near the walker a chunk is
// built in full (kit cliffs with their grass lips, every tree, plant and stone, crisp paths); everywhere
// else a light version stands in for it (one face per cell, plain walls, simple trees), so the whole
// island is always in sight from the peak. A chunk is one mesh with one shared material.
import { THREE } from '@core/three';
import { C, HALF, HL, N, ci, clamp, cx, lerp } from './defs';
import { DIRS, type Prop, type World } from './world';
import { BED, LIN, SAND, SAND_WET, flat, matColor, type Flat } from './kit';

export const CHUNK = 8;
export const CN = N / CHUNK;
type RGB = [number, number, number];

/** Things that stand on the island for good but do not grow (tents, fences, bridges …), sized freely. */
export interface Fixed { kind: string; x: number; y: number; z: number; rot: number; s: number | [number, number, number]; region: number; raw?: boolean; tilt?: number }

/** Growing vertex arrays, packed small: 12 + 4 + 4 + 4 bytes a corner. */
export class Pack {
  pos = new Float32Array(30000); nor = new Int8Array(40000); col = new Uint8Array(40000); mix = new Uint8Array(40000);
  n = 0;
  room(add: number): void {
    const need = this.n + add;
    if (need * 3 <= this.pos.length) return;
    const size = Math.max(need, Math.ceil((this.pos.length / 3) * 1.7));
    const a = new Float32Array(size * 3); a.set(this.pos); this.pos = a;
    for (const k of ['col', 'mix'] as const) { const b = new Uint8Array(size * 4); b.set(this[k]); this[k] = b; }
    const c = new Int8Array(size * 4); c.set(this.nor); this.nor = c;
  }
  /** One corner: colour c (linear), second colour d shown where `edge` > 0 (a path's side), sway 0..1. */
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: RGB, sway = 0, d: RGB = c, edge = -1): void {
    const i = this.n++, p = i * 3, q = i * 4;
    this.pos[p] = x; this.pos[p + 1] = y; this.pos[p + 2] = z;
    this.nor[q] = nx * 127; this.nor[q + 1] = ny * 127; this.nor[q + 2] = nz * 127;
    this.col[q] = Math.sqrt(c[0]) * 255; this.col[q + 1] = Math.sqrt(c[1]) * 255; this.col[q + 2] = Math.sqrt(c[2]) * 255; this.col[q + 3] = sway * 255;
    this.mix[q] = Math.sqrt(d[0]) * 255; this.mix[q + 1] = Math.sqrt(d[1]) * 255; this.mix[q + 2] = Math.sqrt(d[2]) * 255; this.mix[q + 3] = clamp((edge + 1) / 2, 0, 1) * 255;
  }
  tri(a: number[], b: number[], c: number[], col: RGB, sway = 0): void {
    this.room(3);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    for (const p of [a, b, c]) this.vert(p[0], p[1], p[2], nx / l, ny / l, nz / l, col, sway);
  }
  quad(a: number[], b: number[], c: number[], d: number[], col: RGB): void { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  /** A kit piece: turned by rot, scaled, its foot (or the kit's own origin) at x, y, z. */
  put(f: Flat, x: number, y: number, z: number, rot: number, sx: number, sy: number, sz: number, region: number, sway = 0, tint = 1, tilt = 0): void {
    this.room(f.verts);
    const cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt), h = f.max[1] * sy || 1, uneven = sx !== sy || sx !== sz;
    for (const p of f.parts) {
      const base = matColor(p.mat, region), c: RGB = [Math.min(1, base[0] * tint), Math.min(1, base[1] * tint), Math.min(1, base[2] * tint)];
      for (let i = 0; i < p.pos.length; i += 3) {
        let px = p.pos[i] * sx, py = p.pos[i + 1] * sy; const pz = p.pos[i + 2] * sz;
        let nx = p.nor[i], ny = p.nor[i + 1], nz = p.nor[i + 2];
        if (uneven) { nx /= sx; ny /= sy; nz /= sz; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; }
        const sw = sway < 0 ? 0 : Math.max(0.0045, sway * clamp(py / h, 0, 1)); // never 0 in a prop: it thins out in front of the walker
        if (tilt) { const a = px * ct - py * st; py = px * st + py * ct; px = a; const b = nx * ct - ny * st; ny = nx * st + ny * ct; nx = b; }
        this.vert(x + px * cr + pz * sr, y + py, z - px * sr + pz * cr, nx * cr + nz * sr, ny, -nx * sr + nz * cr, c, sw);
      }
    }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col.slice(0, n * 4), 4, true));
    g.setAttribute('aMix', new THREE.BufferAttribute(this.mix.slice(0, n * 4), 4, true));
    g.computeBoundingSphere();
    return g;
  }
  reset(): this { this.n = 0; return this; }
}

/** The one material of the land: flat colours, a crisp path edge, plants that sway, and trees that thin out in front of the walker. */
export function landMaterial(): { mat: THREE.MeshLambertMaterial; uni: { uTime: { value: number }; uEye: { value: THREE.Vector3 }; uHero: { value: THREE.Vector3 } } } {
  const uni = { uTime: { value: 0 }, uEye: { value: new THREE.Vector3() }, uHero: { value: new THREE.Vector3(0, -999, 0) } };
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aCol; attribute vec4 aMix; uniform float uTime; uniform vec3 uEye; uniform vec3 uHero;
        varying vec3 vCol; varying vec3 vMix; varying float vEdge; varying float vProp; varying vec3 vAt;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vCol = aCol.rgb * aCol.rgb; vMix = aMix.rgb * aMix.rgb; vEdge = aMix.a * 2. - 1.; vProp = aCol.a > 0. ? 1. : 0.;
        if (aCol.a > 0.) {
          float w = aCol.a * aCol.a;
          transformed.x += (sin(uTime * 1.3 + position.x * .21 + position.z * .17) + .4 * sin(uTime * 3.1 + position.x * .9)) * .16 * w;
          transformed.z += cos(uTime * 1.1 + position.x * .13 + position.z * .27) * .12 * w;
        }
        vAt = transformed;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uEye; uniform vec3 uHero; varying vec3 vCol; varying vec3 vMix; varying float vEdge; varying float vProp; varying vec3 vAt;')
      .replace('#include <color_fragment>', `
        { // a window through whatever stands between the camera and the walker: a tree, or the land itself
          vec3 d = uHero - uEye; float l = max(length(d), .01); d /= l; vec3 q = vAt - uEye; float t = dot(q, d), o = length(q - d * t), r = mix(.7, 1.5, clamp(t / l, 0., 1.)) * (vProp > .5 ? 1. : .8);
          float thin = (vProp > .5 ? 1. - smoothstep(l - 1., l - .3, t) : (1. - smoothstep(l - .8, l - .1, t)) * smoothstep(uHero.y - .8, uHero.y - .5, vAt.y)) * (1. - smoothstep(r * .6, r, o)); // never the ground underfoot
          if (vProp < .5) thin *= smoothstep(-1.1, -.8, uEye.y + q.y * l / max(t, .05) - uHero.y); // nor the inside of a cliff, below the walker's feet
          if (thin > .05) { vec2 g = mod(gl_FragCoord.xy, 4.); float th = fract(dot(floor(g), vec2(.3125, .5625)) + .1); if (th < thin * .95) discard; }
        }
        float ew = max(fwidth(vEdge), .001);
        float ek = smoothstep(-ew, ew, vEdge);
        diffuseColor.rgb = mix(vCol, vMix, ek);
        diffuseColor.rgb *= 1. - .13 * ek * (1. - smoothstep(.06, .06 + ew, vEdge));`);
  };
  mat.customProgramCacheKey = () => 'fi-land';
  return { mat, uni };
}

const cellHash = (i: number, j: number): number => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const mixc = (a: RGB, b: RGB, k: number): RGB => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

export class Land {
  private byChunk: Prop[][] = Array.from({ length: CN * CN }, () => []);
  private fixed: Fixed[][] = Array.from({ length: CN * CN }, () => []);
  private fall = new Set<number>();
  private pack = new Pack();

  constructor(readonly w: World, fixed: Fixed[]) {
    const at = (x: number, z: number): number => clamp(Math.floor(ci(z) / CHUNK), 0, CN - 1) * CN + clamp(Math.floor(ci(x) / CHUNK), 0, CN - 1);
    for (const p of w.props) this.byChunk[at(p.x, p.z)].push(p);
    for (const p of fixed) this.fixed[at(p.x, p.z)].push(p);
    for (const f of w.falls) { const i = ci(f.x - DIRS[f.dir][0]), j = ci(f.z - DIRS[f.dir][1]); this.fall.add((j * N + i) * 4 + f.dir); }
  }

  /** The grass's colour at a cell corner: the regions round it, blended, with a little unevenness. */
  private grass(a: number, b: number): RGB {
    let r = 0, g = 0, bl = 0, n = 0;
    const v = cellHash(a, b);
    for (let q = -1; q <= 0; q++) for (let p = -1; p <= 0; p++) {
      const i = clamp(a + p, 0, N - 1), j = clamp(b + q, 0, N - 1), h = LIN[this.w.region[j * N + i]];
      r += lerp(h.ground[0], h.ground2[0], v); g += lerp(h.ground[1], h.ground2[1], v); bl += lerp(h.ground[2], h.ground2[2], v); n++;
    }
    return [r / n, g / n, bl / n];
  }
  private sand(x: number, z: number): RGB { const d = this.w.coastDist(x, z); return d > 2.4 ? SAND : d > 0 ? mixc(SAND_WET, SAND, clamp((d - 0.6) / 1.4, 0, 1)) : mixc(BED, SAND_WET, clamp(1 + d / 3, 0, 1)); }

  empty(c: number): boolean {
    const a = (c % CN) * CHUNK, b = Math.floor(c / CN) * CHUNK;
    for (let j = b; j < b + CHUNK; j++) for (let i = a; i < a + CHUNK; i++) if (this.w.lv[j * N + i] > 0 || this.w.coastDist(cx(i), cx(j)) > -9) return false;
    return !this.byChunk[c].length;
  }

  // ---------------------------------------------------------------- the full chunk

  near(c: number): THREE.BufferGeometry {
    const k = this.pack.reset(), w = this.w, a0 = (c % CN) * CHUNK, b0 = Math.floor(c / CN) * CHUNK;
    for (let j = b0; j < b0 + CHUNK; j++) for (let i = a0; i < a0 + CHUNK; i++) { this.ground(k, i, j); this.walls(k, i, j); }
    for (const p of this.byChunk[c]) this.prop(k, p);
    for (const p of this.fixed[c]) {
      const s = typeof p.s === 'number' ? [p.s, p.s, p.s] : p.s;
      k.put(flat(p.kind, p.raw), p.x, p.y, p.z, p.rot, s[0], s[1], s[2], p.region, 0, 1, p.tilt ?? 0);
    }
    void w;
    return k.geometry();
  }

  private prop(k: Pack, p: Prop): void {
    const v = cellHash(Math.round(p.x * 7), Math.round(p.z * 7)), tint = (p.big ? 0.9 : 0.82) + v * 0.2;
    if (p.kind === 'bigshroom') {
      const f = flat(v > 0.35 ? 'mushroom_red' : 'mushroom_tan'), r = (p.s * 1.12) / Math.max(f.max[0], f.max[2]), h = p.region / 10 / f.max[1];
      k.put(f, p.x, p.y - 0.05, p.z, p.rot, r, h * 1.02, r, 5);
      return;
    }
    const sway = p.kind.startsWith('tree') ? 0.75 : p.kind.startsWith('plant') || p.kind.startsWith('grass') || p.kind.startsWith('flower') ? 0.5 : 0;
    k.put(flat(p.kind), p.x, p.y - (p.big ? 0.06 : 0.02), p.z, p.rot, p.s, p.s * (0.92 + v * 0.18), p.s, p.region, sway, tint);
  }

  private carved(i: number, j: number): boolean {
    const V = N * C + 1, f = this.w.carve;
    for (let b = 0; b <= C; b++) for (let a = 0; a <= C; a++) if (f[(j * C + b) * V + i * C + a] < -0.01) return true;
    return false;
  }

  private ground(k: Pack, i: number, j: number): void {
    const w = this.w, L = w.lv[j * N + i], x0 = i * C - HALF, z0 = j * C - HALF;
    if (L === 0 && w.coastDist(x0 + 2, z0 + 2) < -16) return;
    const V = N * C + 1, path = w.path[(j * C + 2) * V + i * C + 2] < 5.5, fine = this.carved(i, j) || path, n = fine ? 4 : L === 0 ? 2 : 1, s = C / n;
    const reg = LIN[w.region[j * N + i]], gc = L > 0 ? [this.grass(i, j), this.grass(i + 1, j), this.grass(i, j + 1), this.grass(i + 1, j + 1)] : null;
    const pts: { p: number[]; c: RGB; e: number }[] = [];
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) {
      const x = x0 + a * s, z = z0 + b * s, u = a / n, v = b / n;
      let c = gc ? mixc(mixc(gc[0], gc[1], u), mixc(gc[2], gc[3], u), v) : this.sand(x, z), e = -1;
      const gx = Math.round(x + HALF), gz = Math.round(z + HALF), cv = w.carve[gz * V + gx];
      if (path) e = clamp(1.42 + (cellHash(gx, gz) - 0.5) * 0.5 - w.path[gz * V + gx], -1, 1);
      if (cv < -0.3) { c = mixc(c, mixc(reg.path, BED, 0.4), clamp((-cv - 0.3) / 0.5, 0, 1)); e = -1; }
      pts.push({ p: [x, w.cellGround(i, j, x, z), z], c, e });
    }
    const pc = L > 0 ? reg.path : mixc(SAND, reg.path, 0.5);
    const face = (a: number, b: number, c: number): void => {
      const A = pts[a], B = pts[b], D = pts[c], ux = B.p[0] - A.p[0], uy = B.p[1] - A.p[1], uz = B.p[2] - A.p[2], vx = D.p[0] - A.p[0], vy = D.p[1] - A.p[1], vz = D.p[2] - A.p[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
      for (const q of [A, B, D]) k.vert(q.p[0], q.p[1], q.p[2], nx / l, ny / l, nz / l, q.c, 0, pc, q.e);
    };
    k.room(n * n * 6);
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const o = b * (n + 1) + a;
      if ((a + b) & 1) { face(o, o + n + 1, o + 1); face(o + 1, o + n + 1, o + n + 2); } else { face(o, o + n + 1, o + n + 2); face(o, o + n + 2, o + 1); }
    }
  }

  /** The level a cell's edge towards `dir` stands at (a ramp's upper edge is one higher; its sides count as low). */
  private edge(i: number, j: number, dir: number): number { const L = this.w.level(i, j); return i >= 0 && j >= 0 && i < N && j < N && this.w.ramp[j * N + i] === dir ? L + 1 : L; }

  private walls(k: Pack, i: number, j: number): void {
    const w = this.w, L = w.level(i, j);
    if (L === 0 && w.coastDist(cx(i), cx(j)) < -16) return;
    DIRS.forEach(([dx, dz], dir) => {
      const ni = i + dx, nj = j + dz, back = (dir + 2) & 3, reg = LIN[w.region[clamp(nj, 0, N - 1) * N + clamp(ni, 0, N - 1)]];
      const mine = this.edge(i, j, dir), other = this.edge(ni, nj, back), ex = cx(i) + dx * 2, ez = cx(j) + dz * 2;
      // a plain face right on the edge wherever the two grounds differ (behind the kit's cliffs, beside ramps, under rivers)
      for (let q = 0; q < 4; q++) {
        const s0 = q - 2, s1 = q - 1, ax = ex - dz * s0, az = ez + dx * s0, bx = ex - dz * s1, bz = ez + dx * s1;
        const la = w.cellGround(i, j, ax, az), lb = w.cellGround(i, j, bx, bz), ha = w.cellGround(ni, nj, ax, az), hb = w.cellGround(ni, nj, bx, bz);
        if (ha - la < 0.02 && hb - lb < 0.02) continue;
        k.quad([ax, la, az], [bx, lb, bz], [bx, Math.max(hb, lb), bz], [ax, Math.max(ha, la), az], reg.rockDark);
      }
      const d = other - mine;
      if (d <= 0) return;
      const rock = w.region[nj * N + ni] === 3 || w.region[nj * N + ni] === 6 ? 'stone' : 'rock', fall = this.fall.has((nj * N + ni) * 4 + back);
      const low = L === 0 ? w.cellGround(i, j, ex, ez) : mine * HL;
      if (other * HL - low < 0.5) return;
      this.stack(k, fall ? 'fall' : 'side', rock, cx(i), cx(j), Math.atan2(dx, dz), mine, other, w.region[nj * N + ni]);
    });
    // corners: only the diagonal cell is higher
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const top = w.level(i + dx, j + dz), a = Math.max(L, w.level(i + dx, j), w.level(i, j + dz));
      if (top <= a) continue;
      const reg = w.region[clamp(j + dz, 0, N - 1) * N + clamp(i + dx, 0, N - 1)];
      this.stack(k, 'corner', reg === 3 || reg === 6 ? 'stone' : 'rock', cx(i), cx(j), Math.atan2(dx, dz) + Math.PI / 4, a, top, reg);
    }
  }

  /** Kit cliff pieces from half-level lo up to hi, the grass lip on top. */
  private stack(k: Pack, kind: 'side' | 'corner' | 'fall', rock: string, x: number, z: number, rot: number, lo: number, hi: number, region: number): void {
    const mid = kind === 'corner' ? 'cliff_corner_' + rock : 'cliff_' + rock, topPiece = kind === 'corner' ? 'cliff_cornertop_' + rock : kind === 'fall' ? mid : 'cliff_top_' + rock;
    let at = hi, first = true;
    while (at > lo) {
      const n = Math.min(2, at - lo), f = flat(first ? topPiece : mid, true), h = n * HL, sy = h / (f.max[1] - f.min[1]);
      const drop = kind === 'fall' && first ? 0.75 : 0;
      k.put(f, x, at * HL - h - f.min[1] * sy, z, rot, C, sy * (drop ? (h - drop) / h : 1), C, region, 0, 0.95 + cellHash(Math.round(x), Math.round(z) + at) * 0.1);
      at -= n; first = false;
    }
  }

  // ---------------------------------------------------------------- the light chunk

  far(c: number): THREE.BufferGeometry | null {
    const k = this.pack.reset(), w = this.w, a0 = (c % CN) * CHUNK, b0 = Math.floor(c / CN) * CHUNK;
    const h = (i: number, j: number, x: number, z: number): number => w.plane(i, j, x, z);
    for (let j = b0; j < b0 + CHUNK; j++) for (let i = a0; i < a0 + CHUNK; i++) {
      const L = w.lv[j * N + i], x = cx(i), z = cx(j);
      if (L === 0 && w.coastDist(x, z) < -6) continue;
      const v = cellHash(i, j), reg = LIN[w.region[j * N + i]];
      let col = L === 0 ? SAND : mixc(reg.ground, reg.ground2, v);
      if (w.onPath[j * N + i] === 1) col = mixc(col, reg.path, 0.6);
      const p = [[x - 2, z - 2], [x - 2, z + 2], [x + 2, z + 2], [x + 2, z - 2]].map(([a, b]) => [a, h(i, j, a, b) - 0.04, b]);
      k.quad(p[0], p[1], p[2], p[3], col);
      DIRS.forEach(([dx, dz]) => {
        const ni = i + dx, nj = j + dz, ex = x + dx * 2, ez = z + dz * 2, ax = ex + dz * 2, az = ez - dx * 2, bx = ex - dz * 2, bz = ez + dx * 2;
        const la = h(i, j, ax, az), lb = h(i, j, bx, bz), ha = h(ni, nj, ax, az), hb = h(ni, nj, bx, bz);
        if (ha - la < 0.3 && hb - lb < 0.3) return;
        const r = LIN[w.region[clamp(nj, 0, N - 1) * N + clamp(ni, 0, N - 1)]], top = r.rock;
        k.quad([ax, la, az], [bx, lb, bz], [bx, Math.max(hb, lb), bz], [ax, Math.max(ha, la), az], top);
      });
    }
    for (const p of this.byChunk[c]) if (p.big) this.simple(k, p);
    return k.n ? k.geometry() : null;
  }

  /** A far-off tree or rock: a few faces in its colours. */
  private simple(k: Pack, p: Prop): void {
    const cone = (y0: number, y1: number, r: number, n: number, col: RGB, y2 = 0): void => {
      for (let q = 0; q < n; q++) {
        const a = (q / n) * 6.283 + p.rot, b = ((q + 1) / n) * 6.283 + p.rot, A = [p.x + Math.sin(a) * r, p.y + y0, p.z + Math.cos(a) * r], B = [p.x + Math.sin(b) * r, p.y + y0, p.z + Math.cos(b) * r];
        k.tri(A, B, [p.x, p.y + y1, p.z], col);
        if (y2) k.tri(B, A, [p.x, p.y + y2, p.z], col);
      }
    };
    if (p.kind === 'bigshroom') { const h = p.region / 10; cone(h * 0.45, h * 1.1, p.s * 1.1, 6, matColor('colorRed', 5)); cone(0, h, p.s * 0.35, 4, matColor('_defaultMat', 5)); return; }
    const f = flat(p.kind), h = f.max[1] * p.s, r = Math.max(f.max[0], f.max[2]) * p.s, reg = p.region;
    let leaf = 'stone', area = 0;
    for (const q of f.parts) if (q.pos.length > area && (!q.mat.startsWith('wood') || f.parts.length === 1)) { area = q.pos.length; leaf = q.mat; }
    const col = matColor(leaf, reg);
    if (p.kind.startsWith('tree_pine')) { cone(h * 0.18, h * 0.72, r, 6, col); cone(h * 0.5, h, r * 0.72, 5, col); } else if (p.kind.startsWith('tree_palm')) { cone(h * 0.78, h, r * 0.9, 5, col, h * 0.86); cone(0, h * 0.9, r * 0.12, 3, matColor('woodBark', reg)); } else if (p.kind.startsWith('tree')) { cone(h * 0.6, h * 1.05, r, 6, col, h * 0.24); cone(0, h * 0.5, r * 0.18, 3, matColor('woodBark', reg)); } else cone(0, h * 1.15, r * 0.95, 5, col);
  }
}
