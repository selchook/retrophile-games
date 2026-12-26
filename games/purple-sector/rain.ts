// Purple Sector: the rain as you see it: streaks as long as a camera's shutter makes them, crowns and
// rings where drops hit the road, the glow of rear lamps in the spray, drops on the visor, and the cars
// mirrored in the wet asphalt (the asphalt's own water is in ground.ts, the spray of the wheels in fx.ts).
import { THREE, type World3D } from '@core/three';
import type { Car, Session } from './race';
import { clamp, lerp } from './defs';

/** What a mirrored picture shows: this layer, which the cars and the barriers are on as well as the usual one. */
export const MIRRORED = 1;
const FALL = 9.5, SPLASH = 0.24;

const STREAK = `attribute vec4 aS; uniform float uT,uAmt,uPx,uEx,uW,uA; uniform vec3 uV,uC,uB,uWind; varying vec2 vQ; varying float vA;
void main(){ vQ=vec2(position.x,uv.y); vec3 fall=vec3(uWind.x,-${FALL.toFixed(1)}*(.86+.28*fract(aS.w*13.)),uWind.z); vec3 p=mod(aS.xyz*uB+fall*uT-uC,uB)-uB*.5+uC; vec3 rel=fall-uV;
  vec3 a=(viewMatrix*vec4(p,1.)).xyz,b=(viewMatrix*vec4(p-rel*uEx,1.)).xyz; float off=step(uAmt,aS.w)+step(-.3,a.z)+step(-.3,b.z);
  vec2 dir=b.xy/-b.z-a.xy/-a.z; dir=normalize(dir+vec2(0.,1e-5)); vec3 q=mix(a,b,uv.y); float w=max(uW,uPx*.62*-q.z); q.xy+=vec2(-dir.y,dir.x)*w*position.x*2.;
  vec3 edge=abs(p-uC)/(uB*.5); vA=uA*(.55+.45*fract(aS.w*31.))*pow(uW/w,.55)*smoothstep(1.,.75,max(edge.x,edge.z))*smoothstep(.4,1.6,-q.z); gl_Position=off>.5?vec4(2.,2.,2.,1.):projectionMatrix*vec4(q,1.); }`;

export class Rain {
  private u = { uT: { value: 0 }, uAmt: { value: 0 }, uPx: { value: 0.001 }, uEx: { value: 0.02 }, uV: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3(1.4, 0, 0.8) }, uCol: { value: new THREE.Color() }, uDark: { value: new THREE.Color() } };
  private sheets: THREE.Mesh[] = []; private crowns: THREE.Mesh; private born: Float32Array; private at: Float32Array; private aAt: THREE.InstancedBufferAttribute; private n: number;
  private glow: THREE.Mesh; private gAt: THREE.InstancedBufferAttribute; private visor: THREE.Mesh; private uL = { value: 0 }; private uGo = { value: 0 }; private uGlow = { value: 0 }; private P = { x: 0, y: 0, z: 0 };

  constructor(private w: World3D, low: boolean, private night: boolean, cars: number) {
    const add = (o: THREE.Mesh, order: number): THREE.Mesh => { o.frustumCulled = false; o.renderOrder = order; o.visible = false; w.scene.add(o); return o; }, quad = (): THREE.InstancedBufferGeometry => { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('uv', q.getAttribute('uv')); return g; };
    // two boxes of drops travel with the eye: a near one with few thick streaks, a far one with many thin ones
    for (const [n, box, width, alpha] of [[low ? 260 : 460, [9, 7, 9], 0.0019, 0.5], [low ? 1300 : 3800, [40, 18, 40], 0.0052, 0.62]] as const) {
      const g = quad(), s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
      this.sheets.push(add(new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...this.u, uB: { value: new THREE.Vector3(...box) }, uW: { value: width }, uA: { value: alpha } }, vertexShader: STREAK, fragmentShader: 'uniform vec3 uCol; varying vec2 vQ; varying float vA; void main(){ float a=vA*(1.-4.*vQ.x*vQ.x)*smoothstep(0.,.25,vQ.y)*smoothstep(1.,.45,vQ.y); gl_FragColor=vec4(uCol,a);\n#include <colorspace_fragment>\n}' })), 45));
    }
    // where drops land: a ring lying on the road and a small crown standing in it
    const n = this.n = low ? 160 : 620, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1, -1, 0, 2, 1, 0, 2, -1, 1, 2, 1, 1, 2], 3)); g.setIndex([0, 2, 1, 1, 2, 3, 4, 5, 6, 6, 5, 7]);
    this.born = new Float32Array(n).fill(-9); this.at = new Float32Array(n * 4); this.aAt = new THREE.InstancedBufferAttribute(this.at, 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.aAt); g.instanceCount = n; const size = new Float32Array(n); for (let i = 0; i < n; i++) size[i] = 0.45 + 0.75 * Math.random() ** 2; g.setAttribute('aZ', new THREE.InstancedBufferAttribute(size, 1));
    this.crowns = add(new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `attribute vec4 aP; attribute float aZ; uniform float uT; varying vec3 vK; varying vec2 vU; varying float vS; void main(){ float k=(uT-aP.w)/${SPLASH}; vS=aZ; float up=step(1.5,position.z); vK=vec3(k,up,fract(aP.w*91.7)); vU=up>.5?position.xy:position.xz; vec4 q;
        if(up<.5) q=viewMatrix*vec4(aP.xyz+vec3(position.x,0.,position.z)*(.02+.09*k)*aZ+vec3(0.,.012,0.),1.); else { q=viewMatrix*vec4(aP.xyz+vec3(0.,.008+position.y*.085*aZ,0.),1.); q.x+=position.x*.052*aZ; }
        gl_Position=k<0.||k>1.?vec4(2.,2.,2.,1.):projectionMatrix*q; }`,
      fragmentShader: `uniform vec3 uCol; varying vec3 vK; varying vec2 vU; varying float vS; void main(){ float k=vK.x,a=0.; if(vK.y<.5){ float r=length(vU); a=smoothstep(.30,.0,abs(r-.70))*(1.-k)*(1.-k)*.42; }
        else { float top=1.-pow(k*1.6-.75,2.); a=smoothstep(.75,.0,length(vec2(vU.x*1.3,vU.y*1.8)))*(1.-k)*.6; float an=atan(vU.x,vU.y+.12),r=length(vec2(vU.x,vU.y+.12)); float w=fract(vK.z*37.),ray=pow(abs(cos(an*(4.+2.*w)+w*6.)),6.); a=max(a,ray*smoothstep(top,top*.35,r)*smoothstep(1.5,.9,abs(an))*(1.-k)*.85); }
        if(a<.01) discard; gl_FragColor=vec4(uCol*1.15,a*.62);\n#include <colorspace_fragment>\n}` })), 42);
    // the rear lamps: a red halo that hangs in the water the car throws up
    const h = quad(); this.gAt = new THREE.InstancedBufferAttribute(new Float32Array(cars * 4), 4).setUsage(THREE.DynamicDrawUsage); h.setAttribute('aP', this.gAt); h.instanceCount = cars;
    this.glow = add(new THREE.Mesh(h, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uGlow: this.uGlow }, vertexShader: 'attribute vec4 aP; varying vec2 vU; varying float vA; void main(){ vU=position.xy*2.; vA=aP.w; vec4 q=viewMatrix*vec4(aP.xyz,1.); q.xy+=position.xy*(1.5+.012*-q.z); gl_Position=aP.w<=0.?vec4(2.,2.,2.,1.):projectionMatrix*q; gl_Position.z-=.004*gl_Position.w; }', fragmentShader: 'uniform float uGlow; varying vec2 vU; varying float vA; void main(){ float r=length(vU); float a=max(0.,1.-r); a=(a*a*.55+pow(a,9.)*1.6)*vA*uGlow; gl_FragColor=vec4(vec3(1.,.07,.06)*a,a); }' })), 41); this.glow.layers.enable(MIRRORED);
    // the visor (or the camera's glass): each drop shows the picture upside down, bright below and dark above
    this.visor = add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { ...this.u, uL: this.uL, uGo: this.uGo, uR: { value: 1.78 } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `uniform float uT,uL,uGo,uR; uniform vec3 uCol,uDark; varying vec2 v; vec4 h4(vec2 p){ vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
        vec4 drops(vec2 p,float n,float t,float seed){ vec2 c=floor(p*n); vec4 h=h4(c+seed); float life=2.4+h.z*4.; float k=t/life+h.w; vec4 g=h4(c+seed+floor(k)*7.3); k=fract(k); if(g.w>uL) return vec4(0.); vec2 o=.28+.44*g.xy; vec2 out1=normalize(v*vec2(uR,1.)+vec2(0.,.25)+1e-3); o+=out1*k*k*uGo*.5; vec2 d=fract(p*n)-o; float along=dot(d,out1); d-=out1*along*(.35*uGo); float r=(.05+.13*g.z*g.z)*smoothstep(0.,.03,k)*smoothstep(1.,.8,k); float m=length(d*vec2(1.,.86)); return vec4(d/max(r,1e-3),smoothstep(r,r*.72,m),m/max(r,1e-3)); }
        void main(){ vec2 p=v*vec2(uR,1.); vec4 a=drops(p,3.1,uT,1.),b=drops(p+.37,6.3,uT*1.3,9.); vec4 q=a.z>.01?a:b; float al=q.z; if(al<.01) discard; float up=clamp(q.y*.5+.5,0.,1.); vec3 c=mix(uCol*1.05,uDark,smoothstep(.25,.85,up)); c+=vec3(1.)*smoothstep(.35,.1,length(q.xy-vec2(-.35,.42)))*.5; float rim=smoothstep(.35,1.,q.w); al*=mix(.16,.52,rim)*(.65+.35*uL); gl_FragColor=vec4(c,al);\n#include <colorspace_fragment>\n}` })), 90);
  }

  /** `haze`: the colour of the air, which the water has taken on; `glass`: how much of the drops lands on the glass (0: another camera); `lamp`: where a car's rear lamp is. */
  update(dt: number, s: Session, c: Car, vel: THREE.Vector3, haze: THREE.Color, height: number, glass: number, lamp: (i: number) => THREE.Vector3): void {
    const u = this.u, cam = this.w.camera, rain = s.rain, on = rain > 0.01; u.uT.value += dt; const T = u.uT.value;
    for (const o of this.sheets) o.visible = on; this.crowns.visible = on; this.visor.visible = glass > 0 && (rain > 0.02 || this.uL.value > 0.03);
    // gusts: the rain never falls evenly
    const gust = 0.86 + 0.1 * Math.sin(T * 0.7) + 0.08 * Math.sin(T * 1.9 + 1.3); u.uAmt.value = clamp(rain ** 1.15 * gust, 0, 1); u.uPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / Math.max(200, height); u.uC.value.copy(cam.position); u.uV.value.copy(vel).clampLength(0, 75); u.uEx.value = lerp(0.03, 0.017, clamp(vel.length() / 60, 0, 1)); u.uWind.value.set(1.4 + Math.sin(T * 0.31) * 1.1, 0, 0.8 + Math.sin(T * 0.23 + 2) * 0.9);
    u.uCol.value.copy(haze).multiplyScalar(this.night ? 2.2 : 1.18).lerp(new THREE.Color(1, 1, 1), this.night ? 0.12 : 0.22); u.uDark.value.copy(haze).multiplyScalar(0.3);
    this.uL.value += (rain * glass * 0.46 - this.uL.value) * Math.min(1, dt * (rain > 0.02 ? 0.5 : 0.25)); this.uGo.value = clamp(Math.abs(c.v) / 60, 0, 1);
    if (on) {
      // land new drops ahead of the eye, more of them close by
      const tr = s.track, fwd = cam.getWorldDirection(new THREE.Vector3()), along = fwd.x * Math.sin(tr.heading(c.s)) + fwd.z * Math.cos(tr.heading(c.s)), dir = along < 0 ? -1 : 1, lead = clamp(vel.length() * 0.12, 0, 9), s0 = c.s + tr.diff(c.s, c.s) + (cam.position.x - c.x) * Math.sin(c.h) + (cam.position.z - c.z) * Math.cos(c.h); let fresh = false; const live = Math.ceil(this.n * u.uAmt.value);
      for (let i = 0; i < live; i++) { if (T - this.born[i] < SPLASH + (i % 7) * 0.012) continue; const p = tr.point(tr.wrap(s0 + dir * (1.2 + lead + Math.random() ** 1.7 * 24)), (Math.random() * 2 - 1) * (tr.hw + 1.4), this.P); this.born[i] = T + Math.random() * 0.05; this.at[i * 4] = p.x; this.at[i * 4 + 1] = p.y; this.at[i * 4 + 2] = p.z; this.at[i * 4 + 3] = this.born[i]; fresh = true; }
      if (fresh) this.aAt.needsUpdate = true;
    }
    const mist = clamp(s.wet * 1.3, 0, 1); this.glow.visible = mist > 0.2 || this.night; this.uGlow.value = Math.max(mist, this.night ? 0.35 : 0);
    if (this.glow.visible) { s.cars.forEach((q, i) => { const sn = Math.sin(q.h), cs = Math.cos(q.h), front = (cam.position.x - q.x) * sn + (cam.position.z - q.z) * cs > -1.6, blink = q.v < 25 || Math.sin(performance.now() * 0.02 + i) > -0.2; const p = lamp(i); this.gAt.setXYZW(i, p.x, p.y, p.z, q.gone || front || !blink ? 0 : 0.85); }); this.gAt.needsUpdate = true; }
  }
}

/** The cars and the barriers upside down under the road, for the wet asphalt to show. Only at full quality. */
export class Sheen {
  readonly u = { uRef: { value: null as THREE.Texture | null }, uRefM: { value: new THREE.Matrix4() }, uRefA: { value: 0 } };
  private rt: THREE.WebGLRenderTarget; private cam = new THREE.PerspectiveCamera(); private n = new THREE.Vector3(); private p = new THREE.Vector3(); private t = new THREE.Vector3(); private plane = new THREE.Plane(); private clip = new THREE.Vector4(); private q = new THREE.Vector4(); private hold = new THREE.Object3D();
  constructor(w: World3D) {
    this.rt = new THREE.WebGLRenderTarget(640, 360, { colorSpace: THREE.SRGBColorSpace }); this.rt.texture.internalFormat = 'RGBA8'; (this.rt as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true; this.u.uRef.value = this.rt.texture; this.cam.layers.set(MIRRORED);
    // the world frees materials, not targets: this one goes with a material of its own
    const m = new THREE.MeshBasicMaterial(); m.addEventListener('dispose', () => this.rt.dispose()); const o = new THREE.Mesh(new THREE.BufferGeometry(), m); o.visible = false; this.hold.add(o); w.scene.add(this.hold);
  }
  /** `ground`: a point of the road under the car, `h` its heading there, `slope` rise over run. */
  draw(w: World3D, x: number, y: number, z: number, h: number, slope: number, wet: number): void {
    const a = clamp(wet * 1.6 - 0.15, 0, 1); this.u.uRefA.value = a; if (a <= 0) return; const src = w.camera, n = this.n.set(-Math.sin(h) * slope, 1, -Math.cos(h) * slope).normalize(), k = this.cam, r = w.renderer;
    const flip = (v: THREE.Vector3, dir = false): THREE.Vector3 => { const d = dir ? v.dot(n) : (v.x - x) * n.x + (v.y - y) * n.y + (v.z - z) * n.z; return v.addScaledVector(n, -2 * d); };
    src.updateMatrixWorld(); const eye = this.p.setFromMatrixPosition(src.matrixWorld).clone(); if ((eye.x - x) * n.x + (eye.y - y) * n.y + (eye.z - z) * n.z < 0.1) { this.u.uRefA.value = 0; return; }
    const at = this.t.set(0, 0, -1).applyQuaternion(src.quaternion).add(eye); k.position.copy(flip(eye.clone())); k.up.copy(flip(new THREE.Vector3(0, 1, 0).applyQuaternion(src.quaternion), true)); k.lookAt(flip(at.clone())); k.updateMatrixWorld(); k.projectionMatrix.copy(src.projectionMatrix); k.matrixWorldInverse.copy(k.matrixWorld).invert();
    this.u.uRefM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse);
    // nothing from under the road: the near plane lies in it (Lengyel's oblique clipping)
    this.plane.setFromNormalAndCoplanarPoint(n, this.p.set(x, y + 0.01, z)).applyMatrix4(k.matrixWorldInverse); const c = this.clip.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant), m = k.projectionMatrix.elements, q = this.q; q.set((Math.sign(c.x) + m[8]) / m[0], (Math.sign(c.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); c.multiplyScalar(2 / c.dot(q)); m[2] = c.x; m[6] = c.y; m[10] = c.z + 1; m[14] = c.w; k.projectionMatrixInverse.copy(k.projectionMatrix).invert();
    const auto = r.shadowMap.autoUpdate, bg = w.scene.background, al = r.getClearAlpha(); r.shadowMap.autoUpdate = false; w.scene.background = null; r.setClearAlpha(0); r.setRenderTarget(this.rt); r.clear(); r.render(w.scene, k); r.setRenderTarget(null); r.setClearAlpha(al); w.scene.background = bg; r.shadowMap.autoUpdate = auto;
  }
}
