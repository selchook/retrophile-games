// Firefly Isle: the sky, the light of the hours, the sea and the running water. One colour table over
// the hours of the day drives the dome, the fog, the sun (or moon) and the tint of the water.
import { THREE, type World3D } from '@core/three';
import { C, HALF, N, V, clamp, cx, lerp, smooth } from './defs';
import { DIRS, type World } from './world';

interface Key { h: number; top: number; low: number; fog: number; sun: number; sunI: number; sky: number; ground: number; hemi: number; star: number; sea: number }
const KEYS: Key[] = [
  { h: 0, top: 0x0d1748, low: 0x35509a, fog: 0x2f4688, sun: 0xa9c0ff, sunI: 1.25, sky: 0x7f97e6, ground: 0x3a4270, hemi: 1.35, star: 1, sea: 0x7484b4 },
  { h: 5, top: 0x14205c, low: 0x5a6cb4, fog: 0x4a5da4, sun: 0xb4c4ff, sunI: 1.1, sky: 0x8a9ce2, ground: 0x444a76, hemi: 1.35, star: 0.8, sea: 0x828fc2 },
  { h: 6.6, top: 0x5b8ad8, low: 0xffcfa2, fog: 0xf2c5a8, sun: 0xffcf98, sunI: 1.9, sky: 0xe6d2ea, ground: 0x8a7a74, hemi: 1.45, star: 0.05, sea: 0xffe4d0 },
  { h: 9, top: 0x2f92e6, low: 0xc4ecff, fog: 0xbfe6f7, sun: 0xfff1d4, sunI: 2.35, sky: 0xe4f5ff, ground: 0x9aa57c, hemi: 1.5, star: 0, sea: 0xffffff },
  { h: 15.5, top: 0x2f8fe2, low: 0xcaeeff, fog: 0xc6e8f4, sun: 0xffeec8, sunI: 2.35, sky: 0xe6f4ff, ground: 0xa09f7c, hemi: 1.45, star: 0, sea: 0xffffff },
  { h: 18.2, top: 0x4a74cc, low: 0xffb37a, fog: 0xf3b592, sun: 0xffb066, sunI: 2.2, sky: 0xe8c2cc, ground: 0x8f7466, hemi: 1.35, star: 0, sea: 0xffd9bd },
  { h: 19.6, top: 0x27367f, low: 0xc7789c, fog: 0x8f6f9e, sun: 0xff9a78, sunI: 0.9, sky: 0xa693cf, ground: 0x54496c, hemi: 1.3, star: 0.35, sea: 0xb79bd0 },
  { h: 20.8, top: 0x0f1a50, low: 0x3d57a4, fog: 0x334a90, sun: 0xa9c0ff, sunI: 1.15, sky: 0x8298e6, ground: 0x3c4472, hemi: 1.35, star: 1, sea: 0x7687b8 },
  { h: 24, top: 0x0d1748, low: 0x35509a, fog: 0x2f4688, sun: 0xa9c0ff, sunI: 1.25, sky: 0x7f97e6, ground: 0x3a4270, hemi: 1.35, star: 1, sea: 0x7484b4 },
];
const A = new THREE.Color(), B = new THREE.Color();

const NOISE = `
  float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }`;

export class Sky {
  readonly fog: THREE.Fog;
  readonly hemi: THREE.HemisphereLight;
  readonly sun: THREE.DirectionalLight;
  /** 0 by day, 1 in the dark. */
  dark = 0;
  hour = 9;
  private dome: THREE.Mesh; private clouds: THREE.Mesh[] = [];
  private uTime = { value: 0 }; private uFog = { value: new THREE.Color() }; private uFogR = { value: new THREE.Vector2(80, 620) }; private uTint = { value: new THREE.Color(1, 1, 1) };
  private uTop = { value: new THREE.Color() }; private uLow = { value: new THREE.Color() }; private uStar = { value: 0 }; private uDir = { value: new THREE.Vector3(0, 1, 0) }; private uSunC = { value: new THREE.Color() };
  private dir = new THREE.Vector3(0.4, 1, 0.3);
  private sea: THREE.Mesh;

  constructor(private world: World3D, w: World, private extent = 32) {
    const sun = world.addLights({ extent, dir: [0.4, 1, 0.3], intensity: 2.3, ambient: 1.4 });
    this.sun = sun;
    sun.shadow.normalBias = 0.05;
    this.hemi = world.scene.children.find((o) => (o as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight;
    this.fog = new THREE.Fog(0xbfe6f7, 80, 620);
    world.scene.fog = this.fog;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false,
      uniforms: { uTop: this.uTop, uLow: this.uLow, uStar: this.uStar, uDir: this.uDir, uSunC: this.uSunC, uTime: this.uTime, uFog: this.uFog },
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vD; uniform vec3 uTop, uLow, uDir, uSunC, uFog; uniform float uStar, uTime; ${NOISE}
        void main() {
          vec3 d = normalize(vD); float y = max(d.y, 0.);
          vec3 c = mix(uLow, uTop, 1. - pow(1. - y, 2.6));
          c = mix(uFog, c, smoothstep(-.005, .07, d.y));
          float s = dot(d, uDir);
          c += uSunC * (pow(max(s, 0.), 22.) * .22 + pow(max(s, 0.), 260.) * .4);
          c = mix(c, mix(uSunC, vec3(1.), .55), smoothstep(.9982, .9986, s));
          if (uStar > .01) {
            vec2 g = vec2(atan(d.z, d.x) * 26., d.y * 44.); vec2 id = floor(g), f = fract(g) - .5; float r = h21(id);
            vec2 o = vec2(h21(id + 3.1), h21(id + 7.7)) - .5; float tw = .65 + .35 * sin(uTime * (1. + r * 2.) + r * 40.);
            c += vec3(1., .97, .85) * step(.72, r) * (1. - smoothstep(.02, .09 + .07 * fract(r * 9.), length(f - o * .7))) * uStar * tw * smoothstep(.02, .3, d.y);
          }
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    dome.renderOrder = -20; dome.frustumCulled = false;
    this.dome = dome;
    world.scene.add(dome);

    // the sea, its shallows and foam read from the distance to the shore
    const data = new Uint8Array(V * V);
    for (let k = 0; k < V * V; k++) data[k] = clamp((w.coast[k] + 24) / 32, 0, 1) * 255;
    const tex = new THREE.DataTexture(data, V, V, THREE.RedFormat, THREE.UnsignedByteType);
    tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
    const geo = new THREE.PlaneGeometry(2700, 2700, 1, 1).rotateX(-Math.PI / 2);
    this.sea = new THREE.Mesh(geo, this.water(`
      vec2 uv = (vW.xz + ${HALF}.) / ${(V - 1).toFixed(1)}; float edge = max(abs(vW.x), abs(vW.z)) - ${HALF - 2}.;
      float dep = edge > 0. ? 24. : 24. - texture2D(uShore, uv).r * 32.;
      float n = ns(vW.xz * .28 + uTime * .07), m = ns(vW.xz * .9 - uTime * .16);
      vec3 c = mix(vec3(.34, .86, .82), vec3(.10, .62, .82), smoothstep(.2, 6., dep)); c = mix(c, vec3(.035, .36, .66), smoothstep(5., 20., dep + n * 3.));
      float a = mix(.5, .97, smoothstep(0., 5.5, dep));
      float f = 1. - step(.32 + .3 * sin(uTime * .75 + n * 5.), dep + (m - .5) * .7);
      float ph = 5.2 - mod(uTime * .62 + n * 2.2, 5.2); f = max(f, (1. - step(.12 * smoothstep(5.2, 2.5, ph) + .015, abs(dep - ph + (m - .5) * .8))) * smoothstep(5.2, 3.6, ph) * step(.36, m));
      float gl = step(.8, ns(vec2(vW.x * .42 + uTime * .12, vW.z * 1.7 - uTime * .2))) * step(.62, ns(vW.xz * .13 + 9.)) * (1. - smoothstep(40., 120., vDist));
      c += gl * .16; c = mix(c, vec3(.96, 1., .98), f * .92); a = max(a, f * .92);`, { uShore: { value: tex } }));
    this.sea.renderOrder = 2;
    world.scene.add(this.sea);
    const run = this.runs(w);
    if (run) world.scene.add(run);
    this.makeClouds();
    this.set(9);
  }

  private water(body: string, extra: Record<string, THREE.IUniform> = {}, attrs = false): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: this.uTime, uFog: this.uFog, uFogR: this.uFogR, uTint: this.uTint, ...extra },
      vertexShader: `${attrs ? 'attribute vec4 aW; varying vec4 vA; attribute vec2 aUv; varying vec2 vU;' : ''} varying vec3 vW; varying float vDist;
        void main() { ${attrs ? 'vA = aW; vU = aUv;' : ''} vec4 p = modelMatrix * vec4(position, 1.); vW = p.xyz; vec4 q = viewMatrix * p; vDist = -q.z; gl_Position = projectionMatrix * q; }`,
      fragmentShader: `${attrs ? 'varying vec4 vA; varying vec2 vU;' : 'uniform sampler2D uShore;'} varying vec3 vW; varying float vDist; uniform float uTime; uniform vec3 uFog, uTint; uniform vec2 uFogR; ${NOISE}
        void main() { ${body}
          c *= uTint; float fg = smoothstep(uFogR.x, uFogR.y, vDist); c = mix(c, uFog, fg); a = mix(a, 1., fg);
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    });
  }

  /** Rivers, ponds and falls in one mesh: aW = depth, foam, speed, pond. */
  private runs(w: World): THREE.Mesh | null {
    const pos: number[] = [], aw: number[] = [], uv: number[] = [];
    const flow = new Map<number, [number, number]>();
    for (const run of w.runs) for (let q = 0; q < run.length - 1; q++) { const [x, z] = run[q], [a, b] = run[q + 1]; flow.set(Math.round((z + HALF - 2) / C) * N + Math.round((x + HALF - 2) / C), [Math.sign(a - x), Math.sign(b - z)]); }
    const foam = (x: number, z: number): number => { let f = 0; for (const o of w.falls) { const [dx, dz] = DIRS[o.dir]; f = Math.max(f, 1 - smooth(0.6, 3.4, Math.hypot(x - o.x - dx * 1.4, z - o.z - dz * 1.4))); } return f; };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, y = w.water[k];
      if (y < -90 || w.lv[k] === 0) continue;
      let d = flow.get(k);
      if (!d && !w.pool[k]) for (const [dx, dz] of DIRS) { const o = flow.get(k + dz * N + dx); if (o) d = o; }
      const at = (a: number, b: number): void => {
        const x = cx(i) - 2 + a, z = cx(j) - 2 + b, pond = w.pool[k] ? 1 : 0;
        pos.push(x, y, z); aw.push(y - w.cellGround(i, j, x, z), foam(x, z), d ? 1 : 0.1, pond);
        const [dx, dz] = d ?? [0, 1]; uv.push(x * dz - z * dx, x * dx + z * dz);
      };
      for (let b = 0; b < C; b++) for (let a = 0; a < C; a++) { at(a, b); at(a, b + 1); at(a + 1, b + 1); at(a, b); at(a + 1, b + 1); at(a + 1, b); }
    }
    for (const f of w.falls) {
      const [dx, dz] = DIRS[f.dir], sx = -dz, sz = dx, prof: [number, number][] = [[-1.6, f.y1 + 0.03], [0.4, f.y1 + 0.02], [0.95, f.y1 - 0.25], [1.2, f.y1 - 0.9], [1.32, f.y0 - 0.1]];
      let run = 0;
      for (let q = 0; q < prof.length - 1; q++) {
        const [a, ya] = prof[q], [b, yb] = prof[q + 1], l = Math.hypot(a - b, ya - yb), wa = 1.75, wb = q < 1 ? 1.75 : 1.6;
        const at = (o: number, y: number, s: number, r: number): void => { pos.push(f.x + dx * o + sx * s, y, f.z + dz * o + sz * s); aw.push(q ? 0.5 : 0.8, 0.35 + 0.5 * smooth(0.5, 0, (y - f.y0) / Math.max(1, f.y1 - f.y0)), 3.2, 0); uv.push(s, r); };
        for (const [p, u, v] of [[0, -1, 0], [1, -1, 0], [1, 1, 0], [0, -1, 0], [1, 1, 0], [0, 1, 0]] as [number, number, number][]) { void v; if (p) at(b, yb, u * wb, run + l); else at(a, ya, u * wa, run); }
        run += l;
      }
    }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(aw, 4)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2));
    const m = this.water(`
      float dep = vA.x, sp = vA.z; if (dep < 0.) discard;
      float n = ns(vec2(vU.x * 1.5, vU.y * .42 - uTime * sp * 1.25)), q = ns(vec2(vU.x * 3.4 + 7., vU.y * .8 - uTime * sp * 1.9));
      vec3 c = mix(vec3(.42, .86, .86), vec3(.16, .62, .78), smoothstep(.1, 1.1, dep)); c = mix(c, vec3(.18, .55, .52), vA.w * .6);
      float a = mix(.55, .9, smoothstep(.05, .8, dep));
      float f = max(1. - step(.09 + .06 * q, dep), step(1.02 - vA.y * .62, n * .55 + q * .45 + vA.y * .22)); f = max(f, step(.79, q * n * 1.35) * min(sp, 1.) * .55 * (1. - vA.w));
      c = mix(c, vec3(.97, 1., 1.), f * .85); a = max(a, f * .9);`, {}, true);
    m.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(g, m);
    mesh.renderOrder = 1; mesh.frustumCulled = false;
    return mesh;
  }

  private makeClouds(): void {
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8899aa, emissiveIntensity: 0.35, fog: false });
    for (let n = 0; n < 9; n++) {
      const g = new THREE.Group(), a = n * 0.698 + 0.3, r = 240 + ((n * 67) % 190);
      for (let q = 0; q < 5; q++) {
        const s = 13 - Math.abs(q - 2) * 3.4 + ((n * 3 + q * 5) % 4), m = new THREE.Mesh(CLOUD.geo ??= new THREE.IcosahedronGeometry(1, 1), mat);
        m.scale.set(s * 1.5, s * 0.72, s); m.position.set((q - 2) * 13, ((n + q) % 3) * 1.6 - Math.abs(q - 2), ((q * 7 + n) % 5) * 2.4 - 5); g.add(m);
      }
      g.position.set(Math.sin(a) * r, 96 + ((n * 29) % 46), Math.cos(a) * r); g.rotation.y = a + 1.57;
      this.world.scene.add(g); this.clouds.push(g as unknown as THREE.Mesh);
    }
    CLOUD.geo = null;
    this.cloudMat = mat;
  }
  private cloudMat!: THREE.MeshLambertMaterial;

  /** The light of an hour of the day. */
  set(hour: number): void {
    this.hour = hour;
    let n = 0;
    while (n < KEYS.length - 2 && KEYS[n + 1].h <= hour) n++;
    const a = KEYS[n], b = KEYS[n + 1], k = smooth(0, 1, (hour - a.h) / (b.h - a.h)), mix = (out: THREE.Color, p: keyof Key): void => { out.copy(A.setHex(a[p])).lerp(B.setHex(b[p]), k); };
    mix(this.uTop.value, 'top'); mix(this.uLow.value, 'low'); mix(this.uFog.value, 'fog'); mix(this.sun.color, 'sun'); mix(this.hemi.color, 'sky'); mix(this.hemi.groundColor, 'ground'); mix(this.uTint.value, 'sea');
    this.sun.intensity = lerp(a.sunI, b.sunI, k); this.hemi.intensity = lerp(a.hemi, b.hemi, k); this.uStar.value = lerp(a.star, b.star, k);
    this.uSunC.value.copy(this.sun.color); this.fog.color.copy(this.uFog.value);
    this.dark = smooth(18.8, 20.4, hour) + (1 - smooth(4.8, 6.4, hour));
    // the sun from 5:30 to 19:45, then the moon
    const day = hour > 5.5 && hour < 19.75, u = day ? (hour - 5.5) / 14.25 : ((hour + 24 - 19.75) % 24) / 9.75, az = lerp(-1.25, 1.35, u), el = lerp(0.36, 1.02, Math.sin(Math.PI * u));
    this.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el) * 0.8 + 0.1).normalize();
    this.uDir.value.copy(this.dir);
    this.cloudMat.color.copy(this.uTint.value).lerp(A.setHex(0xffffff), 0.35); this.cloudMat.emissive.copy(this.uLow.value);
  }

  /** Follows the camera and keeps the shadows round `p`, on whole shadow texels so that they do not crawl. */
  update(dt: number, p: THREE.Vector3): void {
    this.uTime.value += dt;
    this.dome.position.copy(this.world.camera.position);
    this.uFogR.value.set(this.fog.near, this.fog.far);
    const t = (this.extent * 2) / 1024 * 4, s = this.sun;
    s.target.position.set(Math.round(p.x / t) * t, Math.round(p.y / t) * t, Math.round(p.z / t) * t);
    s.position.copy(s.target.position).addScaledVector(this.dir, 60);
    this.clouds.forEach((c, n) => { c.position.x += dt * (0.7 + (n % 3) * 0.3); if (c.position.x > 460) c.position.x = -460; });
  }
}
const CLOUD: { geo: THREE.IcosahedronGeometry | null } = { geo: null };
