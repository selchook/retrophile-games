// A dev page to look at the people of Istanbul Drive without the city (not a game, not shipped): npm run dev, then
// /tools/people-preview/?who=deniz&act=none&v=1.4 draws a strip of what somebody does, frame by frame.
// window.lab.film(...) gives the same as a picture for scripts.
import Phaser from 'phaser';
import { THREE, model } from '../../src/core/three';
import { asset } from '../../src/core';
import { HeroView, loadHero, HERO_IDS } from '../../games/istanbul-drive/hero';
import { FolkView } from '../../games/istanbul-drive/folkview';
import { CAST, type Folk, type Soul } from '../../games/istanbul-drive/folk';
import type { City } from '../../games/istanbul-drive/city';
import { build, Walker, type Act } from '../../games/istanbul-drive/gait';
import type { ClipId, How } from '../../games/istanbul-drive/motion';
import { OnFoot } from '../../games/istanbul-drive/onfoot';
import type { Floors } from '../../games/istanbul-drive/floors';
import type { HeroId } from '../../games/istanbul-drive/heroes';
import { lightAt } from '../../games/istanbul-drive/look';
import { setLight } from '../../games/istanbul-drive/stuff';

const DIR = 'ayvago/istanbul-drive/';
export interface Film { who?: string; act?: Act; v?: number; n?: number; cols?: number; w?: number; h?: number; /** Seconds before the first picture, between two. */ from?: number; step?: number; /** Where the camera is: degrees round the figure (0 = before its face), height, metres away, what height it looks at, field of view. */ round?: number; up?: number; far?: number; aim?: number; fov?: number; hour?: number; turn?: number; clip?: ClipId; how?: How; at?: number; seed?: number; look?: number; dye?: number; /** Through the body of the player instead: what it does when. [second, 'go' | 'run' | 'stop' | 'jump' | 'sit' | 'rise' | 'dive']; a wall stands this far ahead. */ play?: [number, string][]; wall?: number; fixed?: boolean }
class Lab extends Phaser.Scene {
  constructor() { super('Lab'); }
  preload(): void { for (const id of HERO_IDS) loadHero(this.load, id); this.load.image('ist-people', asset(DIR + 'people.webp')); this.load.image('ist-people-n', asset(DIR + 'people-n.webp')); loadKit(this.load); }
  create(): void { void ready(this.game); }
}
import { loadModel } from '../../src/core/three';
function loadKit(l: Phaser.Loader.LoaderPlugin): void { loadModel(l, 'ist-peoplekit', asset(DIR + 'people.glb')); }
const game = new Phaser.Game({ type: Phaser.CANVAS, width: 16, height: 16, parent: 'game', scene: [Lab], audio: { noAudio: true }, banner: false });

async function ready(g: Phaser.Game): Promise<void> {
  for (let i = 0; i < 400; i++) { try { model('ist-peoplekit'); for (const id of HERO_IDS) model('ist-hero-' + id); break; } catch { await new Promise((r) => setTimeout(r, 50)); } }
  const canvas = document.createElement('canvas'), R = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping;
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 30 }); sun.shadow.normalBias = 0.012; scene.add(sun, sun.target);
  const tile = document.createElement('canvas'); tile.width = tile.height = 256; const c = tile.getContext('2d')!; c.fillStyle = '#a9a49a'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#8f8a80'; c.fillRect(0, 0, 256, 3); c.fillRect(0, 0, 3, 256); const floorT = new THREE.CanvasTexture(tile); floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(160, 160); floorT.colorSpace = THREE.SRGBColorSpace; const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.9 })); floor.receiveShadow = true; scene.add(floor);
  const env = (hour: number): void => { const l = lightAt(hour, 0); setLight(l); sun.color.setRGB(...l.sun); sun.intensity = l.power; sun.userData.dir = l.dir; R.toneMappingExposure = l.exposure; const room = new THREE.Scene(), top = new THREE.Color(...l.zenith).lerp(new THREE.Color(...l.horizon), 0.5).multiplyScalar(l.ambient * 1.25), low = new THREE.Color(...l.ground).multiplyScalar(0.9); room.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: top }, b: { value: low } }, vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float h; uniform vec3 a, b; void main(){ gl_FragColor = vec4(mix(b, a, smoothstep(-.05, .25, h)), 1.); }' }))); const pm = new THREE.PMREMGenerator(R); R.toneMapping = THREE.NoToneMapping; scene.environment = pm.fromScene(room).texture; R.toneMapping = THREE.ACESFilmicToneMapping; scene.background = top; };
  let hourNow = -1; const heroes = new Map<string, HeroView>(); const souls: Soul[] = [], folk = { souls, guests: [] as Soul[] }, city = { world: { scene }, surf: { height: () => 0 } } as unknown as City, crowd = new FolkView(city, folk as unknown as Folk, g);
  const film = (o: Film = {}): string => {
    const who = o.who ?? 'deniz', n = o.n ?? 8, cols = o.cols ?? n, w = o.w ?? 200, h = o.h ?? 320, hero = (HERO_IDS as string[]).includes(who); if ((o.hour ?? 15) !== hourNow) env((hourNow = o.hour ?? 15)); R.setPixelRatio(1); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = o.fov ?? 30; cam.updateProjectionMatrix();
    const sheet = document.createElement('canvas'); sheet.width = w * cols; sheet.height = h * Math.ceil(n / cols); const S = sheet.getContext('2d')!, walker = new Walker(build(who), o.seed ?? 0.37), dt = 1 / 60; let far0 = 0; const flat = { height: () => 0, inside: () => null, surf: { at: () => 1 }, push: (p: { x: number; z: number }, r: number): boolean => { if (o.wall !== undefined && p.z > o.wall - r) { p.z = o.wall - r; return true; } return false; } } as unknown as Floors, me = o.play ? new OnFoot(walker, flat) : null, want = { x: 0, z: 0, run: false }, todo = [...(o.play ?? [])]; if (me) me.put(0, 0, 0); let x = 0, z = 0, yaw = 0, t = 0, next = o.from ?? 2, shown = 0, done = false; const v = o.v ?? 0; for (const [id, q] of heroes) q.root.visible = id === who; if (hero && !heroes.has(who)) { const q = new HeroView(who as HeroId, g); heroes.set(who, q); scene.add(q.root); }
    while (shown < n) {
      if (me) { while (todo.length && t >= todo[0][0]) { const w = todo.shift()![1]; if (w === 'go' || w === 'run') { want.z = 1; want.run = w === 'run'; } else if (w === 'stop') want.z = 0; else if (w === 'jump') me.jump(); else if (w === 'rise') me.rise(); else if (w === 'dive') me.dive(Math.PI / 2); else if (w === 'sit') me.sit({ x: 0, z: me.z - 0.6, yaw: 0, y: 0 }); } me.step(dt, want, []); t += dt; if (t >= next) { x = me.x; z = me.z; yaw = me.yaw; far0 = me.y; } } else { yaw += (o.turn ?? 0) * dt; x += Math.sin(yaw) * v * dt; z += Math.cos(yaw) * v * dt; t += dt; } if (o.clip && !done && t >= (o.at ?? next)) { walker.shots.play(o.clip, o.how ?? {}); done = true; } if (!me) walker.update(dt, x, z, yaw, v, o.act ?? 'none', o.look ?? 0, 1, () => 0); if (t < next) continue; next += o.step ?? 0.15;
      if (hero) { const q = heroes.get(who)!; q.root.position.set(x, me ? far0 : walker.y, z); q.root.rotation.y = yaw; q.show(walker, 2, true, 0); } else put(who, walker, x, z, yaw, o.dye ?? 0.2);
      const a = ((o.round ?? 30) * Math.PI) / 180 + (o.fixed ? 0 : yaw), far = o.far ?? 4.2; cam.position.set(x + Math.sin(a) * far, o.up ?? 1.3, z + Math.cos(a) * far); cam.lookAt(x, o.aim ?? 0.92, z); const d = sun.userData.dir as number[]; sun.target.position.set(x, 1, z); sun.position.set(x + d[0] * 12, 1 + d[1] * 12, z + d[2] * 12); floor.position.set(Math.round(x), 0, Math.round(z)); R.render(scene, cam); S.drawImage(canvas, (shown % cols) * w, Math.floor(shown / cols) * h); shown++;
    } if (!hero) crowd.update(0, cam, 0, 0); return sheet.toDataURL('image/jpeg', 0.92);
  };
  const put = (name: string, w: Walker, x: number, z: number, yaw: number, seed: number): void => { const kind = (CAST as readonly string[]).indexOf(name); crowd.near = [15, 38]; const at = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z); (cam as THREE.Object3D).updateMatrixWorld(); crowd.place(at, 0, w.y, 0, { bones: w.bones, hip: 0, z: 0 }, seed, 0, kind); const c = cam.clone(); c.position.set(x, 1.3, z + 3); c.lookAt(x, 1, z); c.updateMatrixWorld(); crowd.update(0, c, 0, 90); };
  const q = new URLSearchParams(location.search), num = (k: string): number | undefined => (q.has(k) ? Number(q.get(k)) : undefined), from = (): Film => ({ who: q.get('who') ?? 'deniz', act: (q.get('act') as Act) ?? 'none', v: num('v'), round: num('round'), clip: (q.get('clip') as ClipId) ?? undefined, n: num('n'), step: num('step') });
  (window as unknown as { lab: unknown }).lab = { film, R, scene }; const img = document.getElementById('out') as HTMLImageElement, bar = document.getElementById('bar')!; if (!q.has('quiet')) { img.src = film(from()); bar.textContent = [...HERO_IDS, ...CAST].join(' · '); }
}
void game;
