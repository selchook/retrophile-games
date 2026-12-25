// Purple Sector: flags that wave. A cloth is a small grid bent in the vertex shader: on a pole it runs
// out with the wind, ripples and drops when a gust ends; in a spectator's hands it trails behind the
// swinging pole (crowd.ts holds the hands to the same rhythm). One draw call for all of them.
import { THREE } from '@core/three';
import { TEAMS } from './defs';
import { SWING } from './crowd';
import { sunDir } from './ground';
import { paint } from './kit';
import type { Look } from './looks';

/** Pictures of the sheet: 0..5 the teams, then the race's own. */
export const DESIGNS = { chequer: 6, purple: 7, mor: 8, ayvago: 9, slant: 10, sectors: 11, ring: 12, bolt: 13, bands: 14, go: 15 } as const;
export const PICTURES = 16;
export interface Flag { x: number; y: number; z: number; /** In hands: where the person faces. */ h: number; hand: boolean; design: number; /** Height of the cloth (m), half as long again. */ size: number; seed: number; /** Top of the pole over the foot. */ tall: number; sun: number }

const FONT = '"Arial Black", "Helvetica Neue", Arial, sans-serif';
/** The sheet: 4 x 4 cloths of 256 x 170. */
function sheet(): THREE.CanvasTexture {
  const W = 256, H = 170;
  const t = paint(W * 4, H * 4 + 344, (c) => {
    const cell = (i: number, draw: () => void): void => { c.save(); c.translate((i % 4) * W, Math.floor(i / 4) * H); c.beginPath(); c.rect(0, 0, W, H); c.clip(); draw(); c.restore(); };
    const fill = (k: string, x = 0, y = 0, w = W, h = H): void => { c.fillStyle = k; c.fillRect(x, y, w, h); }, text = (s: string, k: string, x: number, y: number, size: number, room: number): void => { c.fillStyle = k; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${size}px ${FONT}`; const m = c.measureText(s).width; c.save(); c.translate(x, y); c.scale(Math.min(1, room / m), 1); c.fillText(s, 0, 0); c.restore(); }, poly = (k: string, p: number[]): void => { c.fillStyle = k; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
    TEAMS.forEach((m, i) => cell(i, () => { const [first, last] = m.name.toUpperCase().split(' '); fill(m.main); if (i % 3 === 0) { fill(m.second, 0, H - 46, W, 46); fill(m.third, 0, H - 54, W, 8); } else if (i % 3 === 1) { poly(m.second, [0, 0, 96, 0, 34, H, 0, H]); poly(m.third, [96, 0, 112, 0, 50, H, 34, H]); } else { poly(m.second, [W, 0, W - 110, 0, W, 96]); poly(m.second, [0, H, 110, H, 0, 74]); } const word = first === 'ATELIER' ? last : first; text(word, m.ink, W / 2 + (i % 3 === 1 ? 26 : 0), i % 3 === 0 ? 62 : H / 2, 56, i % 3 === 1 ? 168 : 224); }));
    cell(6, () => { fill('#f6f6f4'); c.fillStyle = '#16161a'; for (let y = 0; y < 6; y++) for (let x = 0; x < 9; x++) if ((x + y) % 2) c.fillRect((x * W) / 9, (y * H) / 6, W / 9 + 0.5, H / 6 + 0.5); });
    cell(7, () => { fill('#6d22d6'); poly('#8f46f2', [0, 0, 150, 0, 60, H, 0, H]); text('PURPLE', '#ffffff', W / 2, 60, 58, 220); text('SECTOR', '#e6d2ff', W / 2, 114, 58, 220); });
    cell(8, () => { fill('#ffffff'); fill('#6d22d6', 0, 0, W, 24); fill('#6d22d6', 0, H - 24, W, 24); text('MOR', '#5a18b8', W / 2, 64, 56, 200); text('SEKTÖR', '#5a18b8', W / 2, 112, 56, 220); });
    cell(9, () => { fill('#f2b90f'); poly('#ffd552', [W, 0, W, H, 150, H]); text('AYVAGO', '#1d1b22', W / 2, H / 2, 62, 226); });
    cell(10, () => { fill('#ffffff'); poly('#8a3ff0', [0, 0, W, 0, 0, H]); });
    cell(11, () => { fill('#17121f'); ['#8a3ff0', '#23b26b', '#f2b90f'].forEach((k, i) => poly(k, [40 + i * 58, 24, 80 + i * 58, 24, 118 + i * 58, H / 2, 80 + i * 58, H - 24, 40 + i * 58, H - 24, 78 + i * 58, H / 2])); });
    cell(12, () => { fill('#f2b90f'); for (const [r, k] of [[66, '#17181c'], [40, '#8a3ff0'], [30, '#e9e6f2'], [10, '#8a3ff0']] as const) { c.fillStyle = k; c.beginPath(); c.arc(W / 2, H / 2, r, 0, 7); c.fill(); } });
    cell(13, () => { fill('#1a1038'); poly('#7ff0c0', [150, 8, 78, 94, 122, 94, 100, 162, 180, 70, 134, 70]); });
    cell(14, () => { fill('#17121f'); for (let i = -2; i < 6; i++) poly(i % 2 ? '#8a3ff0' : '#7ff0c0', [i * 64, H, i * 64 + 34, H, i * 64 + 134, 0, i * 64 + 100, 0]); });
    cell(15, () => { fill('#ff5f4a'); text('GO GO', '#ffffff', W / 2, 60, 62, 226); text('GO!', '#22304e', W / 2, 116, 58, 200); });
  }, { aniso: 4 });
  return t;
}

const NX = 9, NY = 4;
export class Flags {
  readonly u: Record<string, THREE.IUniform>; count = 0;
  constructor(scene: THREE.Scene, look: Look, list: Flag[]) {
    const PI = Math.PI;
    this.u = { map: { value: null }, uTime: { value: 0 }, uWind: { value: new THREE.Vector3(0.86, 0.72, 0.5) }, uDir: { value: sunDir(look) }, uSun: { value: new THREE.Color(look.sun.color).multiplyScalar(look.sun.power / PI) }, uAmb: { value: new THREE.Color(look.sky).lerp(new THREE.Color(look.bounce), 0.25).multiplyScalar((look.ambient * 1.5) / PI) }, uDry: { value: 1 }, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) };
    if (!list.length) return; const n = list.length, g = new THREE.InstancedBufferGeometry(), pos: number[] = [], idx: number[] = [];
    // the cloth (x along it, y up the pole), then the pole (z = 1: x to the sides, y up)
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) pos.push(i / NX, j / NY, 0);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); }
    const k = pos.length / 3; pos.push(-1, 0, 1, 1, 0, 1, 1, 1, 1, -1, 1, 1); idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const P = new Float32Array(n * 4), I = new Float32Array(n * 4), S = new Float32Array(n);
    list.forEach((e, i) => { P.set([e.x, e.y, e.z, e.h], i * 4); I.set([e.design + (e.hand ? 32 : 0), e.size, e.seed, e.tall], i * 4); S[i] = e.sun; });
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('aI', new THREE.InstancedBufferAttribute(I, 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(S, 1)); g.instanceCount = n; this.u.map.value = sheet();
    const m = new THREE.ShaderMaterial({
      fog: true, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `attribute vec4 aP,aI; attribute float aS; varying vec2 vU; varying vec3 vN,vW; varying float vP,vS; uniform float uTime; uniform vec3 uWind;
        #include <fog_pars_vertex>
        ${SWING}
        void main(){ float hand=step(31.5,aI.x), pic=aI.x-hand*32., size=aI.y, seed=aI.z, W=size*1.5, x=position.x, y=position.y; vP=position.z; vS=aS; vec3 up=vec3(0.,1.,0.), wd=normalize(vec3(uWind.x,0.,uWind.z)), side=vec3(wd.z,0.,-wd.x), p, n;
          vec3 cam=normalize(cameraPosition-aP.xyz), right=normalize(cross(up,cam)); float wide=max(.5*mix(.09,.028,hand),distance(cameraPosition,aP.xyz)*.0007);
          if(hand<.5){
            float gust=uWind.y*(.80+.20*sin(uTime*.55+seed*6.3)+.10*sin(uTime*1.3+seed*17.)), T=uTime*(4.2+3.4*uWind.y)+seed*40.; float drop=clamp(1.05-gust,.08,1.3), ph=x*5.6-T+y*.9;
            float amp=W*.105*pow(x,.75)*(.55+.6*gust), lat=amp*(sin(ph)+.38*sin(ph*2.1+y*2.4)), dl=amp*(5.6*cos(ph)+.38*11.8*cos(ph*2.1+y*2.4))/W; vec3 run=wd*cos(drop)-up*sin(drop)*(.55+.45*x);
            p=aP.xyz+up*(aI.w-size+y*size)+run*(W*x*.96)+side*lat+up*(.03*W*x*sin(ph*.7+2.)); n=normalize(side-run*dl); if(vP>.5) p=aP.xyz+up*(y*(aI.w+.12))+right*x*wide;
          } else {
            float h=aP.w, lag=vP>.5?0.:x*.34, a=swing(uTime-lag,seed), v=swing(uTime-lag+.06,seed)-swing(uTime-lag-.06,seed); vec3 f=vec3(sin(h),0.,cos(h)), l=vec3(cos(h),0.,-sin(h)), low=aP.xyz+up*1.29+f*.30, d=normalize(l*.72*a+up*.86+f*.16*(1.-a*a));
            float q=vP>.5?-.18+y*(aI.w+.18):aI.w-size+y*size; p=low+d*q+l*.04*a; vec3 e=normalize(-l*v*3.6+up*(-.42)+wd*.45+f*.12); vec3 nn=normalize(cross(d,e)); float ph=x*6.2-uTime*9.+seed*30.+y; if(vP>.5) p+=right*x*wide; else p+=e*W*x*.95+nn*(sin(ph)*.075*W*pow(x,.8)); n=normalize(nn-e*cos(ph)*.42*x);
          }
          vN=n; vW=p; vU=vec2((mod(pic,4.)+.006+x*.988)/4.,1.-(floor(pic/4.)+.99-y*.98)*170./1024.); vec4 mvPosition=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 uSun,uAmb,uDir; uniform float uDry; varying vec2 vU; varying vec3 vN,vW; varying float vP,vS;
        #include <common>
        #include <fog_pars_fragment>
        void main(){ vec3 V=normalize(cameraPosition-vW), n=normalize(vN); if(dot(n,V)<0.) n=-n; float d=dot(n,uDir); float lit=d>0.?d:-d*.52; vec3 k=vP>.5?vec3(.62,.64,.68):texture2D(map,vU).rgb; if(vP>.5) lit=.6; vec3 c=k*(uAmb*(.78+.30*n.y+.12*d)+uSun*uDry*vS*(.12+.88*lit)); gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; o.name = 'flags'; scene.add(o); this.count = n;
  }
}
