// Istanbul Drive: signs in the street only the driver sees: columns of light where a job, a stop or a workshop waits,
// with a badge that turns to the driver and a ring that fills while the car stands; the gates of a regularity run; the
// line of the way on the road.
import { THREE } from '@core/three';
import { pin } from './atlas';
import type { City } from './city';
import type { Guide } from './guide';
import { css, type Icon } from './paint';
import type { Edge } from './map';

/** A column for a car, a gate over the road, a small ring for somebody on foot (seen through walls). */
export interface Mark3 { at: { x: number; z: number; e?: Edge; s?: number }; /** The floor there, if it is not the street. */ y?: number; icon: Icon; color: number; kind: 'column' | 'gate' | 'spot'; /** 0 … 1. */ fill: number; big: boolean }
const CAP = 8, V = new THREE.Vector3(), LIFT = 0.05;
interface Post { root: THREE.Group; col: THREE.Mesh; ring: THREE.Mesh; tag: THREE.Sprite; gate: THREE.Mesh; u: { uC: { value: THREE.Color }; uK: { value: number }; uF: { value: number }; uT: { value: number } }; y: number; at: Mark3['at'] | null; key: string; wide: number }

export class Marks {
  private posts: Post[] = []; private tags = new Map<string, THREE.Texture>(); private line: THREE.Mesh; private pos: Float32Array; private seen = -1; private t = 0; private wait = 0; private lineU = { uT: { value: 0 }, uC: { value: new THREE.Color(0xe23a2c).convertLinearToSRGB() }, uK: { value: 0 } };
  constructor(readonly city: City) {
    const sc = city.world.scene, col = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0), ring = new THREE.RingGeometry(0.80, 1, 48).rotateX(-Math.PI / 2), gate = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), base = { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false } as const;
    for (let i = 0; i < CAP; i++) {
      const u = { uC: { value: new THREE.Color() }, uK: { value: 0 }, uF: { value: 0 }, uT: { value: 0 } }, root = new THREE.Group(), vs = 'varying vec2 vU; varying vec3 vP; void main(){ vU = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
      const m1 = new THREE.ShaderMaterial({ ...base, uniforms: u, vertexShader: 'varying vec2 vU; varying float vF; void main(){ vU = uv; vec4 q = modelViewMatrix * vec4(position, 1.); vF = abs(dot(normalize((modelViewMatrix * vec4(normal, 0.)).xz), normalize(q.xz))); gl_Position = projectionMatrix * q; }', fragmentShader: 'uniform vec3 uC; uniform float uK, uT; varying vec2 vU; varying float vF; void main(){ float a = pow(1. - vU.y, 2.2) * (.52 + .10 * sin(vU.y * 26. - uT * 3.)) * smoothstep(0., .55, vF); gl_FragColor = vec4(uC * 1.25, a * uK); }' });
      const m2 = new THREE.ShaderMaterial({ ...base, uniforms: u, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: vs, fragmentShader: 'uniform vec3 uC; uniform float uK, uF; varying vec3 vP; void main(){ float a = atan(vP.x, -vP.z) / 6.28318 + .5; gl_FragColor = vec4(a < uF ? vec3(1.) : uC * 1.2, (a < uF ? .95 : .75) * uK); }' });
      const m3 = new THREE.ShaderMaterial({ ...base, uniforms: u, vertexShader: vs, fragmentShader: 'uniform vec3 uC; uniform float uK, uT; varying vec2 vU; void main(){ float e = abs(vU.x - .5) * 2., post = smoothstep(.93, .96, e), top = smoothstep(.80, .82, vU.y), q = step(.5, fract(vU.x * 14.)) ; q = abs(q - step(.905, vU.y)); vec3 c = mix(uC * 1.2, mix(vec3(.95), vec3(.05), q), top); float a = max(max(post * .8, top * .82), (1. - vU.y) * .20); gl_FragColor = vec4(c, a * uK); }' });
      const p: Post = { root, col: new THREE.Mesh(col, m1), ring: new THREE.Mesh(ring, m2), tag: new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false })), gate: new THREE.Mesh(gate, m3), u, y: 0, at: null, key: '', wide: 6 }; for (const o of [p.col, p.ring, p.tag, p.gate]) { o.renderOrder = 6; o.frustumCulled = false; root.add(o); } root.visible = false; sc.add(root); this.posts.push(p);
    }
    const n = 90; this.pos = new Float32Array(n * 6); const g = new THREE.BufferGeometry(), a = new Float32Array(n * 4), ix: number[] = []; for (let i = 0; i < n; i++) { a.set([i, 0, i, 1], i * 4); if (i + 1 < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } g.setIndex(ix); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aV', new THREE.BufferAttribute(a, 2)); g.setDrawRange(0, 0);
    this.line = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...base, uniforms: this.lineU, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'attribute vec2 aV; varying vec2 vU; varying float vD; void main(){ vU = aV; vec4 q = modelViewMatrix * vec4(position, 1.); vD = -q.z; gl_Position = projectionMatrix * q; }', fragmentShader: 'uniform vec3 uC; uniform float uT, uK; varying vec2 vU; varying float vD; void main(){ float e = abs(vU.y - .5) * 2., q = fract((vU.x + e * .35) * .5 - uT * .9); float a = smoothstep(1., .8, e) * (.30 + .45 * smoothstep(.35, .5, q) * smoothstep(1., .85, q)) * smoothstep(3., 9., vD) * (1. - smoothstep(110., 210., vD)); gl_FragColor = vec4(uC, a * uK); }' })); this.line.frustumCulled = false; this.line.renderOrder = 5; sc.add(this.line);
  }
  private tag(icon: Icon, color: number): THREE.Texture { const k = icon + color, old = this.tags.get(k); if (old) return old; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; g.shadowColor = css(0, 0.4); g.shadowBlur = 6; pin(g, 64, 56, 46, icon, color); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.tags.set(k, t); return t; }
  /** Shows these, nearest first; whoever is no longer listed fades. */
  update(dt: number, list: Mark3[], guide: Guide | null): void {
    this.t += dt; const cam = this.city.world.camera, eye = V.setFromMatrixPosition(cam.matrixWorld), near = list.map((m) => ({ m, d: Math.hypot(m.at.x - eye.x, m.at.z - eye.z) })).filter((q) => q.d < 420).sort((a, b) => a.d - b.d).slice(0, CAP);
    for (const p of this.posts) { const hit = near.find((q) => q.m.at === p.at); if (hit) continue; p.u.uK.value = Math.max(0, p.u.uK.value - dt * 4); if (p.u.uK.value <= 0) { p.root.visible = false; p.at = null; } else (p.tag.material as THREE.SpriteMaterial).opacity = p.u.uK.value; }
    for (const { m, d } of near) {
      let p = this.posts.find((q) => q.at === m.at); if (!p) { p = this.posts.find((q) => !q.at); if (!p) continue; p.at = m.at; p.u.uK.value = 0; p.y = m.y ?? this.city.surf.height(m.at.x, m.at.z); p.root.position.set(m.at.x, p.y, m.at.z); p.root.visible = true; p.key = ''; }
      const key = m.icon + m.color + m.kind; if (key !== p.key) { p.key = key; p.u.uC.value.set(m.color).convertLinearToSRGB(); const gate = m.kind === 'gate' && !!m.at.e, foot = m.kind === 'spot', e = m.at.e!, a = gate ? this.city.map.along(e, m.at.s ?? 0) : null; p.gate.visible = gate; p.col.visible = !gate; p.ring.visible = !gate; (p.tag.material as THREE.SpriteMaterial).depthTest = !foot; p.wide = gate ? e.w : 6; if (gate && a) { p.root.position.set(a.x, this.city.surf.height(a.x, a.z), a.z); p.gate.scale.set(e.w + 1.6, 5.4, 1); p.root.rotation.y = Math.atan2(a.tx, a.tz); } else { p.root.rotation.y = 0; const r = foot ? 0.46 : m.big ? 2.7 : 2.2; p.col.scale.set(r, foot ? 1.5 : m.big ? 26 : 15, r); p.ring.scale.setScalar(r * 1.12); p.ring.position.y = LIFT; } (p.tag.material as THREE.SpriteMaterial).map = this.tag(m.icon, m.color); (p.tag.material as THREE.SpriteMaterial).needsUpdate = true; }
      p.u.uT.value = this.t; p.u.uF.value += (m.fill - p.u.uF.value) * Math.min(1, dt * 14); const foot = m.kind === 'spot', want = foot ? 0.9 : Math.min(1, Math.max(0.12, (d - 2) / 12)); p.u.uK.value += (want - p.u.uK.value) * Math.min(1, dt * 5); const s = foot ? Math.max(0.34, d * 0.05) : Math.max(1.15, d * (m.big ? 0.052 : 0.042)); p.tag.scale.set(s, s, 1); p.tag.position.y = (foot ? 2.05 : m.kind === 'gate' ? 6.2 : 3.6) + s * 0.5 + Math.sin(this.t * 2 + m.at.x) * (foot ? 0.04 : 0.12); (p.tag.material as THREE.SpriteMaterial).opacity = p.u.uK.value;
    }
    this.way(dt, guide);
  }
  private way(dt: number, g: Guide | null): void {
    const on = !!g?.way && g.pts.length > 1; this.lineU.uT.value = this.t; this.lineU.uK.value = Math.max(0, Math.min(1, this.lineU.uK.value + (on ? dt : -dt) * 3)); this.line.visible = this.lineU.uK.value > 0.01; if (!on || !g) return; this.wait -= dt; if (this.wait > 0 && g.fresh === this.seen) return; this.wait = 0.2; this.seen = g.fresh;
    const pts = g.pts, geo = this.line.geometry as THREE.BufferGeometry, surf = this.city.surf, W = 0.42, n = Math.min(45, pts.length); let k = 0; const put = (x: number, z: number, nx: number, nz: number, id: number): void => { const y = surf.height(x, z) + 0.06; this.pos.set([x - nx * W, y, z - nz * W, x + nx * W, y, z + nz * W], k * 6); const a = geo.attributes.aV as THREE.BufferAttribute; a.setXY(k * 2, id, 0); a.setXY(k * 2 + 1, id, 1); k++; };
    // the points' own number from the end keeps the arrows from crawling when the start is dropped
    const last = pts.length; for (let i = 0; i + 1 < n; i++) { const a = pts[i], b = pts[i + 1], p = pts[Math.max(0, i - 1)], dx = b.x - p.x, dz = b.z - p.z, L = Math.hypot(dx, dz) || 1, id = 4000 - (last - i); put(a.x, a.z, -dz / L, dx / L, id); const c = pts[Math.min(n - 1, i + 1)], ex = c.x - a.x, ez = c.z - a.z, E = Math.hypot(ex, ez) || 1; put((a.x + b.x) / 2, (a.z + b.z) / 2, -ez / E, ex / E, id + 0.5); }
    geo.attributes.position.needsUpdate = true; geo.attributes.aV.needsUpdate = true; geo.setDrawRange(0, Math.max(0, k - 1) * 6);
  }
  clear(): void { for (const p of this.posts) { p.at = null; p.u.uK.value = 0; p.root.visible = false; } this.lineU.uK.value = 0; this.line.visible = false; }
  free(): void { this.tags.forEach((q) => q.dispose()); }
}
