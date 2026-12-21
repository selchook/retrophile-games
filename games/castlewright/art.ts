// Castlewright: the 2D art.
//   - Painted once under the Ayvago boot screen (makeArt, from the theme's prebake): the tray's tiles
//     (cw-tile-<state>-<w>: a parchment tile with a band in the piece's colour and a name ribbon; the
//     piece's colour is a tint laid over a white band), stars, a padlock, the HUD glyphs, a spark, a
//     key cap.
//   - The pieces' pictures are the pieces themselves: each is built from the kit (kit.ts pieceModel),
//     rendered once with the game's own three.js renderer into a canvas and kept as a texture
//     (cw-thumb-<id>) for the tray, the chart and the guide (ensureThumbs; the first world to start
//     makes them, every later one finds them).
import Phaser from 'phaser';
import { bake, isLandscape } from '@core';
import { THREE } from '@core/three';
import { PIECE_IDS, type PieceId } from './defs';
import { kitMats, pieceModel, kitReady, type PieceLook } from './kit';
import { INK, GOLD, css, star, lock, castleGlyph, blocksGlyph, parchment } from './paint';

export type TileState = 'up' | 'sel' | 'off';
export const TILE_STATES: TileState[] = ['up', 'sel', 'off'];

/** The tray's tile size in this orientation (a column on the right in landscape, a row in portrait). */
export const tileSize = (): { w: number; h: number } => (isLandscape() ? { w: 178, h: 146 } : { w: 212, h: 168 });

export const tileKey = (st: TileState): string => `cw-tile-${st}-${tileSize().w}`;
export const thumbKey = (id: PieceId): string => 'cw-thumb-' + id;

export function makeArt(scene: Phaser.Scene): void {
  bake(scene, 'cw-star', 96, 96, (c) => star(c, 96, true));
  bake(scene, 'cw-star-dim', 96, 96, (c) => star(c, 96, false));
  bake(scene, 'cw-lock', 64, 64, (c) => lock(c, 64));
  bake(scene, 'cw-target', 64, 64, (c) => castleGlyph(c, 64));
  bake(scene, 'cw-blocks', 64, 64, (c) => blocksGlyph(c, 64));
  bake(scene, 'cw-spark', 32, 32, (c) => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
  bake(scene, 'cw-keycap', 26, 28, (c) => { c.fillStyle = 'rgba(58,30,16,0.9)'; c.beginPath(); c.roundRect(0, 2, 26, 26, 6); c.fill(); c.fillStyle = '#fff4dc'; c.beginPath(); c.roundRect(0, 0, 26, 24, 6); c.fill(); });
  bake(scene, 'cw-pill', 72, 30, (c) => { c.fillStyle = INK; c.beginPath(); c.roundRect(0, 0, 72, 30, 14); c.fill(); c.fillStyle = css(GOLD); c.beginPath(); c.roundRect(2, 2, 68, 26, 12); c.fill(); });
  bake(scene, 'cw-dot', 12, 12, (c) => { c.fillStyle = 'rgba(255,214,120,0.9)'; c.beginPath(); c.arc(6, 6, 5, 0, Math.PI * 2); c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); });
  bake(scene, 'cw-badge', 36, 36, (c) => { c.fillStyle = INK; c.beginPath(); c.arc(18, 18, 17, 0, Math.PI * 2); c.fill(); c.fillStyle = css(GOLD); c.beginPath(); c.arc(18, 18, 14.5, 0, Math.PI * 2); c.fill(); });
  const { w, h } = tileSize();
  for (const st of TILE_STATES) bake(scene, tileKey(st), w + 24, h + 24, (c) => paintTile(c, st, w, h));
}

/** A tray tile: 12 px of room round a w × h tile for its glow. The colour band is white (tinted per piece). */
function paintTile(c: CanvasRenderingContext2D, st: TileState, w: number, h: number): void {
  c.save();
  c.translate(12, 12);
  if (st === 'sel') { c.save(); c.shadowColor = css(GOLD); c.shadowBlur = 18; c.fillStyle = css(GOLD); c.beginPath(); c.roundRect(0, 0, w, h, 14); c.fill(); c.restore(); }
  parchment(c, 0, 0, w, h, w * 7 + h + (st === 'off' ? 3 : 0), 14);
  if (st === 'off') { c.fillStyle = 'rgba(70,60,60,0.45)'; c.beginPath(); c.roundRect(0, 0, w, h, 14); c.fill(); }
  // the name ribbon along the bottom
  c.save(); c.beginPath(); c.roundRect(0, 0, w, h, 14); c.clip();
  const g = c.createLinearGradient(0, h - 40, 0, h);
  g.addColorStop(0, st === 'off' ? '#6a5a50' : '#7a3a1a'); g.addColorStop(1, st === 'off' ? '#4a3e38' : '#4a200c');
  c.fillStyle = g; c.fillRect(0, h - 38, w, 38);
  c.restore();
  c.lineWidth = st === 'sel' ? 4 : 3;
  c.strokeStyle = st === 'sel' ? css(GOLD) : INK;
  c.beginPath(); c.roundRect(1.5, 1.5, w - 3, h - 3, 13); c.stroke();
  c.restore();
}

// ------------------------------------------------------------------ the pieces' pictures

const LOOKS: Record<PieceId, PieceLook> = {
  wall: { piece: 'wall', sides: { e: true, w: true, n: false, s: false }, level: 0, banner: false },
  tower: { piece: 'tower', sides: { e: false, w: false, n: false, s: false }, level: 1, banner: false },
  gate: { piece: 'gate', sides: { e: true, w: true, n: false, s: false }, level: 0, banner: false, axis: 'x' },
  keep: { piece: 'keep', sides: { e: false, w: false, n: false, s: false }, level: 0, banner: false },
  cottage: { piece: 'cottage', sides: { e: false, w: false, n: false, s: false }, level: 0, banner: false },
  bridge: { piece: 'bridge', sides: { e: true, w: true, n: false, s: false }, level: 0, banner: false },
  banner: { piece: 'tower', sides: { e: false, w: false, n: false, s: false }, level: 1, banner: true },
};

/** Renders every piece once into its texture (no-op once they exist or before the kit is parsed). */
export function ensureThumbs(scene: Phaser.Scene, renderer: THREE.WebGLRenderer): void {
  if (scene.textures.exists(thumbKey('banner')) || !kitReady()) return;
  const S = 192;
  const rt = new THREE.WebGLRenderTarget(S, S, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const px = new Uint8Array(S * S * 4);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 100);
  const mats = kitMats();
  const old = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), shadow: renderer.shadowMap.enabled };
  renderer.shadowMap.enabled = false;
  for (const id of PIECE_IDS) {
    const scene3 = new THREE.Scene();
    scene3.add(new THREE.HemisphereLight(0xfff4e6, 0x6a5040, 1.9));
    const sun = new THREE.DirectionalLight(0xffffff, 1.9);
    sun.position.set(-1.2, 2.2, 2);
    scene3.add(sun);
    const m = pieceModel(LOOKS[id], mats.castle, mats.town);
    scene3.add(m.g);
    if (id === 'banner') m.g.children.forEach((ch) => { if (ch !== m.flag) ch.visible = false; });
    m.g.rotation.y = id === 'banner' ? -0.4 : id === 'bridge' ? 0.62 + Math.PI / 2 : 0.62;
    m.g.updateMatrixWorld(true);
    const box = new THREE.Box3();
    m.g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible && o.parent?.visible !== false) box.expandByObject(o, true); });
    if (id === 'banner' && m.flag) { box.makeEmpty(); box.expandByObject(m.flag, true); }
    const ctr = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    const pitch = 0.5;
    const dist = (size / 2) / Math.tan(THREE.MathUtils.degToRad(12)) * 0.95;
    cam.position.set(ctr.x, ctr.y + Math.sin(pitch) * dist, ctr.z + Math.cos(pitch) * dist);
    cam.lookAt(ctr);
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene3, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, S, S, px);
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const g = cv.getContext('2d')!;
    const img = g.createImageData(S, S);
    for (let y = 0; y < S; y++) img.data.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);
    g.putImageData(img, 0, 0);
    // a soft drop shadow under the picture
    const out = document.createElement('canvas');
    out.width = out.height = S;
    const o = out.getContext('2d')!;
    o.shadowColor = 'rgba(40,20,5,0.55)'; o.shadowBlur = 8; o.shadowOffsetY = 4;
    o.drawImage(cv, 0, 0);
    scene.textures.addCanvas(thumbKey(id), out);
    m.g.removeFromParent();
  }
  for (const mat of Object.values(mats)) mat.dispose();
  renderer.setRenderTarget(old.target);
  renderer.setClearColor(old.color, old.alpha);
  renderer.shadowMap.enabled = old.shadow;
  rt.dispose();
}
