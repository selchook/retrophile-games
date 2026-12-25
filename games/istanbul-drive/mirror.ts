// Istanbul Drive: what the cars mirror. The street round the player's car is drawn into the six sides of a small cube, a
// side or two a frame, with the very shaders of the picture itself: each side is drawn in a corner of the canvas before the
// frame and copied over, so nothing has to be compiled twice.
import { THREE, type World3D } from '@core/three';
import { U } from './stuff';

const N = 256, V = new THREE.Vector4(), S = new THREE.Vector4(), DIRS: [number, number, number, number, number, number][] = [[1, 0, 0, 0, -1, 0], [-1, 0, 0, 0, -1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, -1], [0, 0, 1, 0, -1, 0], [0, 0, -1, 0, -1, 0]];
/** The order of the sides: what moves past the flanks comes round more often than the ground. */
const TURN = [0, 4, 1, 5, 2, 0, 4, 1, 5, 3];

export class Mirror {
  private rt = new THREE.WebGLCubeRenderTarget(N, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); private cams = DIRS.map((d) => { const c = new THREE.PerspectiveCamera(90, 1, 0.25, 20000); c.up.set(d[3], d[4], d[5]); return c; }); private at = 0; private seen = 0; private wait = 2; private ready = false;
  constructor(readonly world: World3D) { U.uAround.value = this.rt.texture; U.uSee.value.set(0, 1); }
  /** Draws the next `n` sides from `p`, without the things in `hide`. */
  step(p: THREE.Vector3, hide: THREE.Object3D[], n: number, all = false): void {
    if (this.wait > 0) { this.wait--; return; } const u = U.uSee.value; if (!n) { u.x = 0; this.seen = 0; return; }
    const r = this.world.renderer, w = r.domElement.width, h = r.domElement.height; if (w < N || h < N) { u.x = 0; return; } const gl = r.getContext() as WebGL2RenderingContext, auto = r.shadowMap.autoUpdate, was = hide.map((o) => o.visible); if (!this.ready) { r.initRenderTarget(this.rt); this.ready = true; }
    const tex = (r.properties.get(this.rt.texture) as { __webglTexture?: WebGLTexture }).__webglTexture; if (!tex) return; hide.forEach((o) => (o.visible = false)); r.getViewport(V); r.getScissor(S); const st = r.getScissorTest(); r.shadowMap.autoUpdate = false; r.setViewport(0, 0, N, N); r.setScissor(0, 0, N, N); r.setScissorTest(true);
    for (let k = 0; k < (all ? 6 : n); k++) { const f = all || this.seen < 6 ? this.seen % 6 : TURN[(this.at = (this.at + 1) % TURN.length)], c = this.cams[f], d = DIRS[f]; c.position.copy(p); c.lookAt(p.x + d[0], p.y + d[1], p.z + d[2]); c.updateMatrixWorld(); r.render(this.world.scene, c); r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_CUBE_MAP, tex); gl.copyTexSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, 0, 0, 0, 0, N, N); this.seen++; }
    if (this.seen >= 6) gl.generateMipmap(gl.TEXTURE_CUBE_MAP); r.state.unbindTexture(); r.setViewport(V); r.setScissor(S); r.setScissorTest(st); r.shadowMap.autoUpdate = auto; hide.forEach((o, i) => (o.visible = was[i])); u.set(this.seen >= 6 ? 1 : 0, 0.6 / r.toneMappingExposure);
  }
  /** Somewhere else at once: what was seen is worth nothing. */
  stale(): void { this.seen = 0; }
  free(): void { this.rt.dispose(); U.uAround.value = null; U.uSee.value.set(0, 1); }
}

/** The shade under a car, as if the sky were kept off the road: `s` holds how far the sheet reaches past the car. */
export const UNDER = 0.7;
export function underMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader: 'varying vec2 vP; varying vec2 vS; varying vec3 vI; void main(){ vS = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz)) * .5; vP = position.xz * vS * 2.; vI = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; varying vec2 vS; varying vec3 vI; void main(){ vec2 a = vS - ${UNDER.toFixed(2)}, q = abs(vP) - a + .45; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .45, k = (1. - smoothstep(-.42, .50, d)); k = k * k * .86; vec2 w = abs(vP) - vec2(a.x - .12, a.y * .60); float c = exp(-dot(w / vec2(.16, .24), w / vec2(.16, .24))) * .55; gl_FragColor = vec4(.002, .002, .003, (1. - (1. - k) * (1. - c)) * vI.r); }` });
}
