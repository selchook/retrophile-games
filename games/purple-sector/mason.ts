// Purple Sector: collects boxes, tubes, cones and flat pictures into a few merged meshes with colours
// in their corners (one draw call per bucket of ground and material).
import { THREE } from '@core/three';
import { TAU } from './defs';

export interface Spot { x: number; y: number; z: number; /** Heading: forward is (sin h, cos h), left is (cos h, -sin h). */ h: number }
class Bin { pos: number[] = []; nor: number[] = []; col: number[] = []; uv: number[] = []; idx: number[] = [] }

export class Mason {
  private bins = new Map<string, Bin>();
  private c = new THREE.Color();
  /** `size`: ground covered by one bucket (m), so that what is behind the camera is not drawn. */
  constructor(private size = 420) {}

  private bin(x: number, z: number, lay: string): Bin { const k = `${lay}|${Math.floor(x / this.size)}|${Math.floor(z / this.size)}`; let b = this.bins.get(k); if (!b) this.bins.set(k, b = new Bin()); return b; }

  /** A flat face from four corners: seen from the front, bottom left, bottom right, top right, top left (a corner may repeat at the top). `low` shades the bottom corners. */
  face(lay: string, at: Spot, p: number[][], color: number | string, uv: number[] = [0, 0, 1, 1], low = 1): void {
    const b = this.bin(at.x, at.z, lay), q = b.pos.length / 3, sn = Math.sin(at.h), cs = Math.cos(at.h);
    // local: l forward, w left, y up
    const w = p.map(([l, s, y]) => [at.x + sn * l + cs * s, at.y + y, at.z + cs * l - sn * s]);
    const u = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], v = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const m = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map((e) => e / m);
    this.c.set(color); const [u0, v0, u1, v1] = uv, us = [u0, u1, u1, u0], vs = [v0, v0, v1, v1];
    w.forEach((e, i) => { const k = i < 2 ? low : 1; b.pos.push(e[0], e[1], e[2]); b.nor.push(n[0], n[1], n[2]); b.col.push(this.c.r * k, this.c.g * k, this.c.b * k); b.uv.push(us[i], vs[i]); });
    b.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
  }
  /** A box: centre of its foot (l, w, y), size along l, w and up. `faces`: colours of single faces. */
  box(at: Spot, l: number, w: number, y: number, L: number, W: number, H: number, color: number | string, o: { lay?: string; top?: number | string; uvW?: number; uvH?: number; u0?: number; noTop?: boolean; low?: number } = {}): void {
    const a = L / 2, b = W / 2, lay = o.lay ?? 'flat', t = o.lay && o.lay !== 'room' ? 'flat' : lay, u0 = o.u0 ?? 0, k = o.low ?? 0.82, uv = (len: number): number[] => [u0, 0, u0 + (o.uvW ? len / o.uvW : 1), o.uvH ? H / o.uvH : 1];
    const P = (dl: number, dw: number, dy: number): number[] => [l + dl, w + dw, y + dy];
    this.face(lay, at, [P(a, -b, 0), P(a, b, 0), P(a, b, H), P(a, -b, H)], color, uv(W), k);
    this.face(lay, at, [P(-a, b, 0), P(-a, -b, 0), P(-a, -b, H), P(-a, b, H)], color, uv(W), k);
    this.face(lay, at, [P(a, b, 0), P(-a, b, 0), P(-a, b, H), P(a, b, H)], color, uv(L), k);
    this.face(lay, at, [P(-a, -b, 0), P(a, -b, 0), P(a, -b, H), P(-a, -b, H)], color, uv(L), k);
    if (!o.noTop) this.face(t, at, [P(-a, -b, H), P(a, -b, H), P(a, b, H), P(-a, b, H)], o.top ?? color);
    if (y > 1.5) this.face(t, at, [P(-a, b, 0), P(a, b, 0), P(a, -b, 0), P(-a, -b, 0)], color, [0, 0, 1, 1], 0.6);
  }
  /** A tube or cone standing at (l, w, y): radius below and above, height, number of sides. */
  tube(at: Spot, l: number, w: number, y: number, r0: number, r1: number, H: number, color: number | string, n = 8, cap = true, lay = 'flat'): void {
    const P = (r: number, a: number, dy: number): number[] => [l + Math.cos(a) * r, w + Math.sin(a) * r, y + dy];
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; this.face(lay, at, [P(r0, a, 0), P(r0, b, 0), P(r1, b, H), P(r1, a, H)], color, [0, 0, 1, 1], 0.86); if (cap && r1 > 0.05) this.face(lay, at, [P(0, 0, H), P(r1, a, H), P(r1, b, H), P(r1, b, H)], color); }
  }
  /** A beam between two points (l, w, y); thin ones (wires) go to their own layer, which casts no shadow. */
  beam(at: Spot, a: number[], b: number[], t: number, color: number | string): void {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], up = Math.abs(d[2]) > Math.hypot(d[0], d[1]) ? [1, 0, 0] : [0, 0, 1], cr = (p: number[], q: number[]): number[] => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], nm = (p: number[]): number[] => { const m = Math.hypot(p[0], p[1], p[2]) || 1; return p.map((e) => (e / m) * (t / 2)); }, s = nm(cr(d, up)), u = nm(cr(s, d));
    const lay = t < 0.2 ? 'thin' : 'flat', C = (p: number[], i: number, j: number): number[] => [p[0] + s[0] * i + u[0] * j, p[1] + s[1] * i + u[1] * j, p[2] + s[2] * i + u[2] * j];
    for (const [i0, j0, i1, j1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) this.face(lay, at, [C(a, i0, j0), C(a, i1, j1), C(b, i1, j1), C(b, i0, j0)], color);
  }

  /** A flat face seen from both sides. */
  sheet(lay: string, at: Spot, p: number[][], color: number | string): void { this.face(lay, at, p, color); this.face(lay, at, [p[1], p[0], p[3], p[2]], color); }

  /** Makes the meshes; `mats` gives the material of each layer ('flat' and the game's own). */
  build(scene: THREE.Scene, mats: Record<string, THREE.Material>, shadow: (lay: string) => boolean = () => true): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const [k, b] of this.bins) {
      const lay = k.split('|')[0], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setIndex(b.idx);
      const m = new THREE.Mesh(g, mats[lay]); m.name = lay; m.castShadow = shadow(lay); m.receiveShadow = true; scene.add(m); out.push(m);
    }
    this.bins.clear(); return out;
  }
}
