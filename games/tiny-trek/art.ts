// Tiny Trek: the 2D art.
//   - Painted once under the Ayvago boot screen (makeArt, from the theme's prebake): the tray's
//     tiles (tt-tile-<state>-<w>: moulded toy plastic, a colour band tinted per helper), stars, a
//     padlock, the HUD glyphs (a trekker's face, a clock), footprints, hearts, a spark, a key cap, a
//     count badge, the turn badge and the chevron that shows an arrow's way.
//   - The helpers' pictures are the helpers themselves: each is built from the kit and rendered once
//     with the game's own three.js renderer into a canvas texture (tt-thumb-<kind>) for the tray, the
//     map and the coach (ensureThumbs; the first world to start makes them, every later one finds them).
import Phaser from 'phaser';
import { bake, isLandscape } from '@core';
import { THREE } from '@core/three';
import { PIECES, type PieceKind } from './defs';
import { kitGroup, kitMap, kitReady } from './kit';
import { INK, SUN, CREAM, LILAC, css, shade, star, lock, clockGlyph, alienFace, feetGlyph, heart, stud } from './paint';

export type TileState = 'up' | 'sel' | 'off';
export const TILE_STATES: TileState[] = ['up', 'sel', 'off'];

/** The tray's tile size in this orientation (a column on the right in landscape, a row along the bottom in portrait). */
export const tileSize = (): { w: number; h: number } => (isLandscape() ? { w: 156, h: 86 } : { w: 128, h: 118 });

export const tileKey = (st: TileState): string => `tt-tile-${st}-${tileSize().w}`;
export const thumbKey = (k: PieceKind): string => 'tt-thumb-' + k;

export function makeArt(scene: Phaser.Scene): void {
  bake(scene, 'tt-star', 96, 96, (c) => star(c, 96, true));
  bake(scene, 'tt-star-dim', 96, 96, (c) => star(c, 96, false));
  bake(scene, 'tt-lock', 64, 64, (c) => lock(c, 64));
  bake(scene, 'tt-clock', 64, 64, (c) => clockGlyph(c, 64));
  bake(scene, 'tt-alien', 64, 64, (c) => alienFace(c, 32, 33, 28));
  bake(scene, 'tt-feet', 64, 64, (c) => feetGlyph(c, 64));
  bake(scene, 'tt-heart', 64, 64, (c) => heart(c, 64));
  bake(scene, 'tt-spark', 32, 32, (c) => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
  bake(scene, 'tt-keycap', 26, 28, (c) => { c.fillStyle = 'rgba(42,26,74,0.9)'; c.beginPath(); c.roundRect(0, 2, 26, 26, 7); c.fill(); c.fillStyle = '#fff6e6'; c.beginPath(); c.roundRect(0, 0, 26, 24, 7); c.fill(); });
  bake(scene, 'tt-badge', 40, 40, (c) => { c.fillStyle = INK; c.beginPath(); c.arc(20, 20, 19, 0, Math.PI * 2); c.fill(); c.fillStyle = css(SUN); c.beginPath(); c.arc(20, 20, 16, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(15, 12, 6, 3, -0.5, 0, Math.PI * 2); c.fill(); });
  bake(scene, 'tt-dot', 14, 14, (c) => { c.fillStyle = css(SUN); c.beginPath(); c.arc(7, 7, 5.5, 0, Math.PI * 2); c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); });
  bake(scene, 'tt-pill', 76, 30, (c) => { c.fillStyle = INK; c.beginPath(); c.roundRect(0, 0, 76, 30, 14); c.fill(); c.fillStyle = css(SUN); c.beginPath(); c.roundRect(2, 2, 72, 26, 12); c.fill(); });
  // the turn badge: a curved arrow on a little disc
  bake(scene, 'tt-turn', 34, 34, (c) => {
    c.fillStyle = INK; c.beginPath(); c.arc(17, 17, 16, 0, Math.PI * 2); c.fill();
    c.fillStyle = css(LILAC); c.beginPath(); c.arc(17, 17, 13.5, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(17, 18, 7, Math.PI * 1.1, Math.PI * 2.55); c.stroke();
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(6, 15); c.lineTo(11, 9); c.lineTo(13, 17); c.closePath(); c.fill();
  });
  // the chevron that shows an arrow's way on its tray tile (points right; turned per way)
  bake(scene, 'tt-chev', 44, 44, (c) => {
    c.beginPath(); c.moveTo(8, 16); c.lineTo(24, 16); c.lineTo(24, 7); c.lineTo(40, 22); c.lineTo(24, 37); c.lineTo(24, 28); c.lineTo(8, 28); c.closePath();
    c.fillStyle = '#ffb43c'; c.fill(); c.lineWidth = 3.5; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke();
  });
  const { w, h } = tileSize();
  for (const st of TILE_STATES) bake(scene, tileKey(st), w + 24, h + 24, (c) => paintTile(c, st, w, h));
}

/** A tray tile: 12 px of room round a w × h tile for its glow; moulded toy plastic with a white band (tinted per helper). */
function paintTile(c: CanvasRenderingContext2D, st: TileState, w: number, h: number): void {
  c.save();
  c.translate(12, 12);
  const r = 18;
  if (st === 'sel') { c.save(); c.shadowColor = css(SUN); c.shadowBlur = 18; c.fillStyle = css(SUN); c.beginPath(); c.roundRect(0, 0, w, h, r); c.fill(); c.restore(); }
  // the lip underneath
  c.fillStyle = css(shade(0xb8a8ff, -0.45)); c.beginPath(); c.roundRect(0, 6, w, h - 6, r); c.fill();
  const face = st === 'off' ? 0xb8b0c8 : st === 'sel' ? 0xfff2c8 : CREAM;
  const g = c.createLinearGradient(0, 0, 0, h - 6);
  g.addColorStop(0, css(shade(face, 0.3))); g.addColorStop(1, css(shade(face, -0.06)));
  c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, w, h - 6, r); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.roundRect(6, 4, w - 12, (h - 6) * 0.3, r - 6); c.fill();
  c.lineWidth = st === 'sel' ? 4.5 : 3.5; c.strokeStyle = st === 'sel' ? '#ff9a1a' : INK;
  c.beginPath(); c.roundRect(1.5, 1.5, w - 3, h - 7.5, r - 1); c.stroke();
  c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.roundRect(1.5, 1.5, w - 3, h - 3, r); c.stroke();
  if (st !== 'off') { stud(c, w - 16, 14, 5, 0xff8ac0); stud(c, w - 32, 14, 5, 0x8af0c8); }
  c.restore();
}

// ------------------------------------------------------------------ the helpers' pictures

/** Renders every helper once into its texture (no-op once they exist or before the kit is parsed). */
export function ensureThumbs(scene: Phaser.Scene, renderer: THREE.WebGLRenderer): void {
  if (scene.textures.exists(thumbKey('stop')) || !kitReady()) return;
  const S = 160;
  const rt = new THREE.WebGLRenderTarget(S, S, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const px = new Uint8Array(S * S * 4);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 100);
  const mat = new THREE.MeshLambertMaterial({ map: kitMap() });
  const old = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), shadow: renderer.shadowMap.enabled };
  renderer.shadowMap.enabled = false;
  for (const kind of PIECES) {
    const scene3 = new THREE.Scene();
    scene3.add(new THREE.HemisphereLight(0xfff4ff, 0x6a5080, 2.0));
    const sun = new THREE.DirectionalLight(0xffffff, 1.9);
    sun.position.set(-1.2, 2.2, 2);
    scene3.add(sun);
    const g = new THREE.Group();
    const name = kind === 'arrow' ? 'arrow' : kind === 'spring' ? 'spring' : kind === 'plank' ? 'platform' : kind === 'ladder' ? 'ladder' : 'crate-strong';
    const m = kitGroup(name, mat, false);
    g.add(m);
    if (kind === 'ladder') m.rotation.z = 0.18;
    scene3.add(g);
    g.rotation.y = kind === 'arrow' ? -0.5 : kind === 'ladder' ? 0.5 : 0.62;
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g, true);
    const ctr = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    const pitch = kind === 'plank' ? 0.7 : 0.42;
    const dist = (size / 2) / Math.tan(THREE.MathUtils.degToRad(12)) * 0.98;
    cam.position.set(ctr.x, ctr.y + Math.sin(pitch) * dist, ctr.z + Math.cos(pitch) * dist);
    cam.lookAt(ctr);
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene3, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, S, S, px);
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++) img.data.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);
    ctx.putImageData(img, 0, 0);
    const out = document.createElement('canvas');
    out.width = out.height = S;
    const o = out.getContext('2d')!;
    o.shadowColor = 'rgba(30,10,60,0.55)'; o.shadowBlur = 8; o.shadowOffsetY = 4;
    o.drawImage(cv, 0, 0);
    scene.textures.addCanvas(thumbKey(kind), out);
    g.removeFromParent();
  }
  mat.dispose();
  renderer.setRenderTarget(old.target);
  renderer.setClearColor(old.color, old.alpha);
  renderer.shadowMap.enabled = old.shadow;
  rt.dispose();
}
