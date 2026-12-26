// Purple Sector: the mirrors as the driver sees them: one wide picture of what is behind the car, its left
// half in the left mirror and its right half in the right one. Drawn only from the cockpit, on every device:
// every other frame on a computer, a smaller picture every third one on a phone, and less often still on
// a device that falls behind (pace.ts). From outside the glass reflects the surroundings (cars.ts).
import { THREE, type World3D } from '@core/three';
import type { Car } from './race';
import type { Rows } from './ground';

const W = 560, H = 100, HALF = 0.58;
/** Frames between two pictures at each step of pace.ts: on a computer, on a phone. */
const EVERY = [[2, 3, 4, 5], [3, 4, 5, 6]];

export class Mirrors {
  readonly material: THREE.MeshBasicMaterial;
  private rt: THREE.WebGLRenderTarget; private cam = new THREE.PerspectiveCamera(13.5, W / H, 0.3, 1200); private n = 0; private at = new THREE.Vector3();

  /** `small`: for a phone. */
  constructor(private small: boolean) {
    if (small) this.cam.far = 420; const k = small ? 0.7 : 1; this.rt = new THREE.WebGLRenderTarget(W * k, H * k, { samples: small ? 0 : 4, colorSpace: THREE.SRGBColorSpace });
    // drawn like the screen (tone mapping and colour space included), so the materials' shaders are the ones the
    // screen already uses; the glass undoes it and shows the picture as it is
    (this.rt as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    // three gives the picture and its smoothed buffer different formats here, and the GPU will not copy one to the other: name it
    this.rt.texture.internalFormat = 'RGBA8';
    this.material = new THREE.MeshBasicMaterial({ map: this.rt.texture, toneMapped: false });
    this.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = pow(texture2D(map, vMapUv).rgb, vec3(2.2)) * vec3(.86, .89, .95);'); };
    this.material.customProgramCacheKey = () => 'ps-mirror'; this.material.addEventListener('dispose', () => this.rt.dispose());
  }

  /** The mirrors' geometry for the picture: its uv run across from the outer edge and down from the top; the left mirror is at x > 0. */
  static fit(src: THREE.BufferGeometry): THREE.BufferGeometry { const g = src.clone(), uv = g.getAttribute('uv').clone() as THREE.BufferAttribute, p = g.getAttribute('position'); for (let i = 0; i < uv.count; i++) { const u = uv.getX(i) * HALF; uv.setXY(i, p.getX(i) > 0 ? 1 - u : u, 1 - uv.getY(i)); } g.setAttribute('uv', uv); g.deleteAttribute('color'); return g; }

  /** Keeps the rows from `lo` to `hi` of a strip. */
  private keep(q: Rows, lo: number, hi: number): void {
    const n = q.at.length, find = (v: number): number => { let a = 0, b = n - 1; while (a < b) { const m = (a + b) >> 1; if (q.at[m] < v) a = m + 1; else b = m; } return a; };
    const a = Math.max(0, find(lo) - 1), b = Math.min(n - 1, find(hi) + 1), k = (q.cols - 1) * 6; q.g.setDrawRange(a * k, Math.max(1, b - a) * k);
  }

  /** `step`: how far the picture is cut back; `leave`: what a phone leaves out of the mirrors; `rows`: the road and the land. */
  draw(w: World3D, c: Car, pitch: number, step: number, leave: THREE.Object3D[], rows: Rows[]): void {
    if (this.n++ % EVERY[this.small ? 1 : 0][step]) return; const out = this.small ? leave.filter((o) => o.visible) : []; for (const o of out) o.visible = false; const r = w.renderer, sn = Math.sin(c.h), cs = Math.cos(c.h), k = this.cam, old = r.shadowMap.autoUpdate;
    k.position.set(c.x - sn * 2.7, c.y + 0.95 - 2.7 * Math.tan(pitch), c.z - cs * 2.7); k.lookAt(this.at.set(c.x - sn * 42, c.y + 0.55 - 42 * Math.tan(pitch), c.z - cs * 42));
    // only the ground behind the car: a stretch of the lap, a band of the map
    const far = k.far, z = [-0.6, 0.6].map((a) => k.position.z - (Math.cos(c.h + a) * far) / Math.cos(0.6)), z0 = Math.min(k.position.z, ...z) - 30, z1 = Math.max(k.position.z, ...z) + 30;
    for (const q of rows) { if (q.by === 'z') this.keep(q, z0, z1); else if (c.s > far + 5) this.keep(q, c.s - far, c.s + 5); }
    r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.render(w.scene, k); r.setRenderTarget(null); r.shadowMap.autoUpdate = old; for (const o of out) o.visible = true; for (const q of rows) q.g.setDrawRange(0, Infinity);
  }
}
