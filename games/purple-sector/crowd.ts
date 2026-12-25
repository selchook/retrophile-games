// Purple Sector: the people round the circuit. Every one is a picture of a posed figure (crowd.webp,
// tools/purple-sector/build-crowd.py) that turns to the camera; the vertex shader picks the side and the
// moment: they sit and lean, follow the nearest car with their eyes, jump up, clap, film, wave and swing
// flags when it comes past, when the lights go out and at the flag. One draw call per stand.
import { THREE } from '@core/three';
import { sunDir } from './ground';
import type { Look } from './looks';

/** sit: a seat in a stand; stand: on the grass behind the barriers; film: with a phone; fan: up at once; flag: swings a flag; crew: works here; perch: crew on a chair. */
export const ROLES = ['sit', 'stand', 'film', 'fan', 'flag', 'crew', 'perch'] as const;
export type Role = (typeof ROLES)[number];
/** What the figures wear (crowd.webp's rows): a cap hides the hair of 1, 2, 3 and 5; 0 and 6 have ear defenders; 4 a dress, 7 a coat. */
export const FIGURES = 8;
export interface Fan { x: number; y: number; z: number; /** Where the body faces. */ h: number; /** Distance along the lap (the wave runs along it). */ s: number; role: Role; fig: number; /** 0..1, what makes this one different. */ seed: number; /** 1 in the sun, 0 under a roof. */ sun: number; top: THREE.Color; legs: THREE.Color; hair: THREE.Color; /** 0..6, light to dark. */ skin: number }

/** The cars the crowd watches: where they are and, 0..1, how fast (nobody jumps up for a parked one). */
export const EYES = 6;
const SKIN = [[0.72, 0.47, 0.34], [0.62, 0.38, 0.26], [0.50, 0.29, 0.18], [0.36, 0.19, 0.11], [0.22, 0.11, 0.065], [0.12, 0.06, 0.036], [0.76, 0.53, 0.42]];

/** The rhythm of someone who swings a flag: flags.ts moves the pole with the same numbers. */
export const SWING = 'float swing(float t,float seed){ return sin(t*(3.1+1.3*fract(seed*91.7))+seed*6.283); }';

export class Crowd {
  readonly u: Record<string, THREE.IUniform>; private m: THREE.ShaderMaterial; count = 0;
  constructor(private scene: THREE.Scene, map: THREE.Texture, kind: THREE.Texture, look: Look) {
    const PI = Math.PI, sun = new THREE.Color(look.sun.color).multiplyScalar(look.sun.power / PI), amb = new THREE.Color(look.sky).lerp(new THREE.Color(look.bounce), 0.3).multiplyScalar((look.ambient * 1.5 / PI) * 1.18);
    this.u = {
      map: { value: map }, kind: { value: kind }, uSun: { value: sun }, uAmb: { value: amb }, uDir: { value: sunDir(look) }, uDry: { value: 1 }, uTime: { value: 0 }, uHype: { value: 0 }, uWave: { value: -1e5 },
      uEyes: { value: Array.from({ length: EYES }, () => new THREE.Vector4(1e6, 0, 1e6, 0)) }, uSkin: { value: SKIN.map((c) => new THREE.Vector3(...(c as [number, number, number]))) }, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    };
    this.m = new THREE.ShaderMaterial({
      fog: true, side: THREE.DoubleSide, uniforms: this.u,
      // soft outlines through the multisampled canvas; the canvas's own alpha stays what the sky left there
      alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `attribute vec4 aP, aI, aT, aL; varying vec2 vU; varying vec3 vTop,vLeg,vHair,vSkin,vLit; uniform float uTime,uHype,uWave; uniform vec4 uEyes[${EYES}]; uniform vec3 uSkin[7]; uniform vec3 uDir;
        #include <fog_pars_vertex>
        ${SWING}
        float beat(float a,float b,float hz,float r){ return mix(a,b,step(.5,fract(uTime*hz+r))); }
        void main(){
          float role=floor(aI.x/8.+.01), fig=aI.x-role*8., r1=aI.y, r2=fract(r1*17.31), r3=fract(r1*91.7), r4=fract(r1*377.1);
          vec2 to=vec2(0.,1.); float q=1e9, near=0.; for(int i=0;i<${EYES};i++){ vec2 d=uEyes[i].xz-aP.xz; float e=dot(d,d); if(e<q){ q=e; to=d; } near=max(near,uEyes[i].w*(1.-smoothstep(24.,92.,sqrt(e)))); } float far=sqrt(q);
          float seated=role<.5||role>5.5?1.:0., crew=step(4.5,role); float thr=role<.5?.34+.62*r2:role<1.5?.22+.6*r2:role<2.5?9.:.06+.35*r2; if(crew>.5) thr=9.;
          float wave=1.-smoothstep(1.4,3.6,abs(aI.w-uWave+r4*1.2)); float up=max(max(uHype*1.1,near*.86)-thr,(wave*1.2-.35)*(1.-crew)*step(role,3.5));
          float m, sink=0., hop=0.;
          if(role>3.5&&role<4.5){ m=17.+floor((swing(uTime,r1)*.5+.5)*3.99); }
          else if(up>0.){ // on the feet
            sink=(1.-smoothstep(0.,.10,up))*.30*seated; float k=uTime*(1.15+.45*r3)+r1*9.;
            if(r3<.56||wave>.4){ float f=fract(k); m=9.+floor(f*4.99); hop=max(0.,sin(f*6.283-1.1))*(.05+.10*r2); } else if(r3<.80) m=beat(7.,8.,4.2+r2,r4); else if(r3<.93) m=14.+floor(abs(fract(k*.8)*2.-1.)*2.99); else m=6.; }
          else if(role>1.5&&role<2.5) m=near+uHype>.12?6.:beat(4.,5.,.05,r1);
          else if(seated>.5) m=near+uHype*.8>.3&&r3<.42&&crew<.5?beat(2.,3.,3.6+1.4*r2,r4):(fract(uTime*(.035+.05*r2)+r1)<.66?0.:1.);
          else m=near+uHype*.8>.3&&r3<.35&&crew<.5?beat(7.,8.,3.6+1.4*r2,r4):(fract(uTime*(.03+.04*r2)+r1)<.7?4.:5.);
          // the body turns after the car, a sitting one less
          float want=atan(to.x,to.y)-aP.w; want-=6.2832*floor(want/6.2832+.5); float lim=seated>.5?.55:1.25; float h=aP.w+clamp(want,-lim,lim)*(1.-smoothstep(70.,130.,far))*(role>3.5&&role<4.5?0.:1.)+(r2-.5)*.25;
          vec2 c=normalize(cameraPosition.xz-aP.xz+1e-3), f=vec2(sin(h),cos(h)); vec3 r=vec3(c.y,0.,-c.x); float a=atan(dot(f,r.xz),dot(f,c)), A=abs(a)+(r4-.5)*.24, side=A<.33?0.:A<1.?1.:2., mir=a<0.?-1.:1.;
          float size=m<3.5?1.70:m<8.5?1.92:2.44, tall=.93+.12*r4; if(seated<.5&&crew<.5&&role<3.5&&r2<.10) tall=.70+.5*r2; size*=tall;
          float y=position.y*size-.0175*size; vec3 p=aP.xyz+r*(position.x*size*.5+sin(uTime*(.9+r3)+r1*20.)*.014*position.y*position.y)+vec3(0.,y-sink+hop,0.);
          float cell=fig*64.+side*21.+m, cx=mod(cell,32.), cy=floor(cell/32.+.001); vU=vec2((cx+.5+position.x*mir*.984)/32.,1.-(cy+1.-(.004+position.y*.992))/16.);
          // the sun in the picture's own frame: from its left, from its right, from behind
          float sx=dot(uDir.xz,r.xz)*mir, sz=dot(uDir.xz,c), front=smoothstep(-.42,.20,sz), w=clamp(.5+sx*.85,0.,1.); vLit=vec3((1.-w)*front,w*front,(1.-front)*.20)*aI.z;
          vTop=aT.rgb*aT.rgb; vLeg=aL.rgb*aL.rgb; int sk=int(floor(aT.w*255./16.+.1)); vSkin=uSkin[sk]; float hr=aL.w*255.; vHair=vec3(floor(hr/36.+.001),mod(floor(hr/6.+.001),6.),mod(hr+.1,6.))/5.; vHair=floor(vHair*5.+.01)/5.; vHair*=vHair;
          vec4 mvPosition=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform sampler2D map,kind; uniform vec3 uSun,uAmb; uniform float uDry; varying vec2 vU; varying vec3 vTop,vLeg,vHair,vSkin,vLit;
        #include <common>
        #include <fog_pars_fragment>
        void main(){ vec4 t=texture2D(map,vU); vec2 g=fwidth(vU)*2048.; float a=t.a*(1.+max(0.,log2(max(g.x,g.y)))*.22); a=clamp((a-.45)/max(fwidth(a),.02)+.5,0.,1.); if(a<.08) discard;
          vec3 l=t.rgb*t.rgb, k=texture2D(kind,vU).rgb; float rest=max(0.,1.-k.r-k.g-k.b); vec3 dye=vTop*k.r+vSkin*k.g+vHair*k.b+vLeg*rest;
          vec3 c=dye*(uAmb*l.r+uSun*uDry*(l.g*vLit.x+l.b*vLit.y+l.r*vLit.z)); gl_FragColor=vec4(c,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
  }

  /** Puts a group in the scene (a stand, a bank, the pit wall): drawn together, left out when it is out of sight. */
  add(list: Fan[]): void {
    if (!list.length) return; const n = list.length, g = new THREE.InstancedBufferGeometry(), P = new Float32Array(n * 4), I = new Float32Array(n * 4), T = new Uint8Array(n * 4), L = new Uint8Array(n * 4), b = new THREE.Box3(), v = new THREE.Vector3(), R = (x: number): number => Math.round(Math.sqrt(Math.min(1, Math.max(0, x))) * 255), S = (x: number): number => Math.round(Math.sqrt(Math.min(1, Math.max(0, x))) * 5);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    list.forEach((e, i) => { P.set([e.x, e.y, e.z, e.h], i * 4); I.set([ROLES.indexOf(e.role) * 8 + e.fig, e.seed, e.sun, e.s], i * 4); T.set([R(e.top.r), R(e.top.g), R(e.top.b), e.skin * 16], i * 4); L.set([R(e.legs.r), R(e.legs.g), R(e.legs.b), S(e.hair.r) * 36 + S(e.hair.g) * 6 + S(e.hair.b)], i * 4); b.expandByPoint(v.set(e.x, e.y, e.z)); b.expandByPoint(v.set(e.x, e.y + 2.4, e.z)); });
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('aI', new THREE.InstancedBufferAttribute(I, 4)); g.setAttribute('aT', new THREE.InstancedBufferAttribute(T, 4, true)); g.setAttribute('aL', new THREE.InstancedBufferAttribute(L, 4, true)); g.instanceCount = n;
    g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 1.5; g.boundingBox = b; const o = new THREE.Mesh(g, this.m); o.renderOrder = 5; o.name = 'crowd'; this.scene.add(o); this.count += n;
  }
}

/** Umbrellas over those who stand and sit in the open: they go up one by one as the rain comes. */
export class Umbrellas {
  private o: THREE.InstancedMesh | null = null; private u = { value: 0 };
  constructor(scene: THREE.Scene, at: { x: number; y: number; z: number; color: THREE.Color; turn: number }[]) {
    if (!at.length) return; const pos: number[] = [0, 0.2, 0], col: number[] = [1, 1, 1], idx: number[] = [], N = 8, ring = (r: number, y: number, k: number): void => { for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; pos.push(Math.sin(a) * r, y, Math.cos(a) * r); col.push(k, k, k); } };
    ring(0.30, 0.15, 0.95); ring(0.54, 0, 0.78); for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(0, 1 + i, 1 + j, 1 + i, 1 + N + i, 1 + N + j, 1 + i, 1 + N + j, 1 + j); }
    const k = pos.length / 3; for (const [x, z] of [[-0.012, 0], [0.012, 0], [0, -0.012], [0, 0.012]]) { pos.push(x, 0.18, z, x, -0.85, z); col.push(0.25, 0.25, 0.27, 0.25, 0.25, 0.27); } idx.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 4, k + 5, k + 7, k + 4, k + 7, k + 6);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.uUp = this.u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float when=.12+.5*fract(instanceMatrix[3].x*3.17+instanceMatrix[3].z*1.71), k=smoothstep(when,when+.12,uUp); transformed.xz*=.05+.95*k; transformed*=step(.01,k); }'); };
    const o = this.o = new THREE.InstancedMesh(g, m, at.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(); at.forEach((a, i) => { M.compose(p.set(a.x, a.y, a.z), q.setFromEuler(e.set(0.14 * Math.sin(a.turn), a.turn, 0.14 * Math.cos(a.turn))), one); o.setMatrixAt(i, M); o.setColorAt(i, a.color); });
    o.frustumCulled = false; o.visible = false; o.name = 'umbrellas'; scene.add(o);
  }
  update(rain: number): void { this.u.value = rain; if (this.o) this.o.visible = rain > 0.1; }
}
