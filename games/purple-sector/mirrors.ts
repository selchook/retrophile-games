// Purple Sector: the mirrors as the driver sees them: one wide picture of what is behind the car, its left
// half in the left mirror and its right half in the right one. Drawn every other frame, only from the
// cockpit and only at full quality; otherwise the glass reflects the surroundings (cars.ts).
import { THREE, type World3D } from '@core/three';
import type { Car } from './race';

const W = 560, H = 100, HALF = 0.58;

export class Mirrors {
  readonly material: THREE.MeshBasicMaterial;
  private rt: THREE.WebGLRenderTarget; private cam = new THREE.PerspectiveCamera(13.5, W / H, 0.3, 1200); private n = 0; private at = new THREE.Vector3();

  constructor() {
    this.rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, colorSpace: THREE.SRGBColorSpace });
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

  draw(w: World3D, c: Car, pitch: number): void {
    if (this.n++ % 2) return; const r = w.renderer, sn = Math.sin(c.h), cs = Math.cos(c.h), k = this.cam, old = r.shadowMap.autoUpdate;
    k.position.set(c.x - sn * 2.7, c.y + 0.95 - 2.7 * Math.tan(pitch), c.z - cs * 2.7); k.lookAt(this.at.set(c.x - sn * 42, c.y + 0.55 - 42 * Math.tan(pitch), c.z - cs * 42));
    r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.render(w.scene, k); r.setRenderTarget(null); r.shadowMap.autoUpdate = old;
  }
}
