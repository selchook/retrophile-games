// Purple Sector: what stands round a circuit: trees and their shade, stands with their crowds, the pit
// lane and its building, the start gantry, bridges, advertising boards, marker boards, floodlights,
// and each circuit's own sights (sights.ts).
import Phaser from 'phaser';
import { THREE, type World3D } from '@core/three';
import { TEAMS, clamp, seeded, smooth } from './defs';
import type { Land } from './land';
import { TREES, type Look, type TreeId } from './looks';
import { owns, paint, tex } from './kit';
import { Mason, type Spot } from './mason';
import { rgb, sunDir, strip, type Fine } from './ground';
import { Crowd, EYES, Umbrellas, type Fan } from './crowd';
import { DESIGNS, Flags } from './flags';
import { BANK, People, bank, crews, seatPicture, stand, type Site } from './stands';
import { sights } from './sights';
import { PIT_IN, PIT_OUT, type Track } from './track';

/** The boards along the track: the studio's own names and the game's made-up teams. */
export const BOARDS: [string, string, string][] = [
  ['AYVAGO', '#f2b90f', '#1d1b22'], ['PURPLE SECTOR', '#8a3ff0', '#ffffff'], ['NOVA VOLT', '#2b1a6b', '#7df9ff'], ['KESTREL', '#f4f1ec', '#e2553d'],
  ['AYVAGO GAMES', '#1d1b22', '#f2b90f'], ['BOREAL', '#d9f0f7', '#14506e'], ['MERIDIAN', '#123f2f', '#e9c46a'], ['FIREFLY ISLE', '#1c4f46', '#ffe27a'],
  ['ATELIER EMBER', '#1b1a1d', '#ff7a2e'], ['MAKING WAVES', '#0d6fa8', '#ffffff'], ['BELT WORKS', '#ffb020', '#33220a'], ['APEX CUP', '#b3202c', '#ffffff'],
  ['MOR SEKTÖR', '#ffffff', '#6a22c8'], ['AYVAGO.COM', '#0f7b5f', '#ffffff'], ['CORNER MARKET', '#d9f27e', '#2e4b12'], ['MARBLE MAZE', '#3a2a63', '#ffd1f0'],
];
const COLS = 2, ROWS = 8;
const adUv = (i: number, flip = false): number[] => { const c = i % COLS, r = Math.floor(i / COLS), u0 = c / COLS, u1 = u0 + 1 / COLS, v1 = 1 - r / ROWS, v0 = v1 - 1 / ROWS; return flip ? [u1, v0, u0, v1] : [u0, v0, u1, v1]; };

export interface StartLights { set(on: number): void }

export class Scenery {
  readonly lights: THREE.Mesh[] = [];
  private spin: { o: THREE.Object3D; axis: 'x' | 'y' | 'z'; v: number }[] = []; private drift: ((t: number) => void)[] = []; private time = 0;
  readonly clear: { x: number; z: number; r: number }[] = [];
  /** Who stands round the circuit, and the flags; the marshal with the chequered one waits for the first car home. */
  readonly people: People; readonly crowd: Crowd; readonly flags: Flags; private finish: { on: THREE.Object3D[]; off: THREE.Object3D[] } = { on: [], off: [] }; private site: Site;

  constructor(private w: World3D, private game: Phaser.Game, readonly track: Track, readonly land: Land, readonly look: Look, private fine: Fine, private low: boolean) {
    const m = new Mason(), rnd = seeded(track.def.seed * 13 + 5); this.people = new People(seeded(track.def.seed * 31 + 9), low);
    this.site = { m, t: track, look, people: this.people, spot: (s, d) => this.spot(s, d), wall: (s, side) => this.wall(s, side), keep: (x, z, r) => this.keep(x, z, r), ad: (i) => adUv(((i % BOARDS.length) + BOARDS.length) % BOARDS.length) };
    this.pits(m); this.stands(rnd); this.gantry(m); this.boards(m, rnd); this.marks(m); if (look.night) this.floods(m);
    sights({ m, track, land, look, rnd, world: w, game, keep: (x, z, r) => this.keep(x, z, r), spin: (o, axis, v) => { this.spin.push({ o, axis, v }); }, drift: (f) => { this.drift.push(f); }, spot: (s, d, turn) => this.spot(s, d, turn) });
    const facade = tex(game, 'ps-facade', { repeat: true, aniso: 4 });
    const ads = paint(1024, 1024, (c) => BOARDS.forEach(([name, bg, ink], i) => { const x = (i % COLS) * 512, y = Math.floor(i / COLS) * 128; c.fillStyle = bg; c.fillRect(x, y, 512, 128); c.save(); c.beginPath(); c.rect(x, y, 512, 128); c.clip(); c.fillStyle = ink; c.globalAlpha = 0.16; c.beginPath(); c.moveTo(x + 400, y); c.lineTo(x + 470, y); c.lineTo(x + 420, y + 128); c.lineTo(x + 350, y + 128); c.fill(); c.globalAlpha = 1; c.font = 'italic 900 84px "Exo 2", "Nunito", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const w0 = c.measureText(name).width; c.translate(x + 256, y + 68); c.scale(Math.min(1.15, 460 / w0), 1); c.fillText(name, 0, 0); c.restore(); }), { aniso: 4 });
    const night = look.night, glow = night ? { emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.55 } : {};
    const flat = new THREE.MeshLambertMaterial({ vertexColors: true });
    m.build(w.scene, {
      flat, thin: flat, seats: new THREE.MeshLambertMaterial({ map: paint(64, 64, seatPicture, { repeat: true }), vertexColors: true, alphaTest: 0.5 }), ads: new THREE.MeshLambertMaterial({ map: ads, vertexColors: true, ...glow, ...(night ? { emissiveMap: ads } : {}) }),
      house: new THREE.MeshLambertMaterial({ map: facade, vertexColors: true, ...(night ? { emissive: new THREE.Color(0xffffff), emissiveMap: tex(game, 'ps-windows', { repeat: true, aniso: 4 }), emissiveIntensity: 1.5 } : {}) }),
      glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.3 }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }), room: new THREE.MeshBasicMaterial({ vertexColors: true }),
    }, (l) => l !== 'glow' && l !== 'ads' && l !== 'thin' && l !== 'seats' && !(night && l === 'house'));
    this.crowd = new Crowd(w.scene, tex(game, 'ps-crowd', { linear: true, aniso: 2 }), tex(game, 'ps-crowd-kind', { linear: true }), look); for (const g of this.people.groups) this.crowd.add(g);
    this.flags = new Flags(w.scene, look, this.people.flags); this.chequered(); this.umbrellas = new Umbrellas(w.scene, this.people.dry);
    this.trees(rnd); if (night) this.glows();
  }

  /** Keeps trees out of a circle of ground. */
  private keep(x: number, z: number, r: number): void { this.clear.push({ x, z, r }); }
  /** A spot at distance s along the lap, d metres to the left of the middle, on the road's own height. */
  spot(s: number, d: number, turn = 0): Spot { const p = this.track.point(s, d); return { x: p.x, y: p.y, z: p.z, h: this.track.heading(s) + turn }; }
  private wall(s: number, side: number): number { return this.track.read(side > 0 ? this.track.wallL : this.track.wallR, s); }
  private room(s: number, side: number): number { return this.track.read(side > 0 ? this.track.roomL : this.track.roomR, s); }

  // ---------------------------------------------------------------- pits

  private pits(m: Mason): void {
    this.m0 = m;    const t = this.track, side = t.def.pit, f = this.fine, rows: number[] = [];
    for (let ds = -PIT_IN; ds <= PIT_OUT; ds += 2) rows.push(ds);
    // the lane and the apron of the boxes
    const cols = 6, pos = new Float32Array(rows.length * cols * 3), at = new Float32Array(rows.length * cols * 2); void f;
    rows.forEach((ds, i) => {
      const c = Math.abs(t.pitOffset(ds, side * (t.hw - 2.2))), ap = smooth(-172, -150, ds) * smooth(72, 50, ds), a = [c - 3.6, c - 2.4, c, c + 2.4, c + 3.4 + ap * 1.2, c + 3.6 + ap * 6.4];
      for (let j = 0; j < cols; j++) { const p = t.point(ds, side * Math.max(a[j], t.hw + 0.02)), q = i * cols + j; pos[q * 3] = p.x; pos[q * 3 + 1] = p.y + (a[j] < t.hw + 0.4 ? 0.004 : 0.022); pos[q * 3 + 2] = p.z; at[q * 2] = ds; at[q * 2 + 1] = a[j] - c; }
    });
    const g = strip(rows.length, cols, pos, side > 0); g.setAttribute('aP', new THREE.BufferAttribute(at, 2)); g.computeVertexNormals();
    const asp = tex(this.game, 'ps-asphalt', { repeat: true, aniso: 4 }), mat = new THREE.MeshLambertMaterial(); owns(mat, asp); mat.polygonOffset = true; mat.polygonOffsetFactor = -1; mat.polygonOffsetUnits = -1;
    const cols6 = TEAMS.map((x) => new THREE.Color(x.main));
    mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uA: { value: asp }, uTint: { value: rgb(this.look.asphalt).multiplyScalar(1.12) }, uTeam: { value: cols6 } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aP; varying vec2 vP; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=aP; vW=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vP; varying vec3 vW; uniform sampler2D uA; uniform vec3 uTint; uniform vec3 uTeam[6]; float bar(float x,float c,float h){ float w=fwidth(x)+1e-4; return clamp((h-abs(x-c))/w+.5,0.,1.); }`).replace('#include <map_fragment>', `vec3 a1=texture2D(uA,vW.xz*.31).rgb,a2=texture2D(uA,vW.zx*.04).rgb; vec3 col=uTint*(.42+.62*a1.g)*(.72+.62*a2.g);
        float inside=step(${(-PIT_IN + 92).toFixed(1)},vP.x)*step(vP.x,${(PIT_OUT - 92).toFixed(1)}); float white=(bar(vP.y,-2.45,.08)+bar(vP.y,2.45,.08)*step(.35,fract(vP.x/4.)))*inside; white=max(white,bar(vP.x,${(-PIT_IN + 100).toFixed(1)},.22)*step(abs(vP.y),2.4)); white=max(white,bar(vP.x,${(PIT_OUT - 100).toFixed(1)},.22)*step(abs(vP.y),2.4));
        float bx=(vP.x+112.)/24.; float bi=floor(bx+.5); if(bi>=0.&&bi<=5.){ float q=(bx-bi)*24.; vec3 tc=bi<.5?uTeam[0]:bi<1.5?uTeam[1]:bi<2.5?uTeam[2]:bi<3.5?uTeam[3]:bi<4.5?uTeam[4]:uTeam[5]; float fr=max(bar(abs(q),3.6,.11)*step(vP.y,7.4)*step(2.9,vP.y),max(bar(vP.y,2.95,.11),bar(vP.y,7.3,.11))*step(abs(q),3.7)); col=mix(col,tc*.8,fr); col=mix(col,tc*(.35+.4*a1.g),.35*step(abs(q),3.5)*step(3.1,vP.y)*step(vP.y,7.2)); }
        col=mix(col,vec3(.78)*(.62+.4*a1.g),clamp(white,0.,1.)*.9); diffuseColor.rgb*=col;`); };
    const o = new THREE.Mesh(g, mat); o.receiveShadow = true; o.renderOrder = 4; o.frustumCulled = false; this.w.scene.add(o);

    // the building: garages below, glass above, a roof with a long eave, a tower at the end
    const a = -148, b = 58, face = Math.abs(t.pitD) + 10, deep = 15, wall0 = 0xe9ebef, dark = 0x23262d;
    const L = (l0: number, l1: number, w0: number, w1: number, y0: number, y1: number, col: number | string, o2: { lay?: string; top?: number | string } = {}): void => { const s = this.spot((l0 + l1) / 2, side * ((w0 + w1) / 2)); m.box(s, 0, 0, y0, l1 - l0, Math.abs(w1 - w0), y1 - y0, col, o2); };
    const step = 24, base = (l: number): number => l;
    // the building is level while the lane may slope: what hangs on it follows the building, what stands on the lane reaches up to it
    const level = this.spot((a + b) / 2, side * face).y, up = (l: number): number => level - this.spot(l, side * face).y, low = Math.max(up(a), up(b), 0) + 2.5;
    L(a, b, face + 6.4, face + deep, -low, 4.2, dark); L(a, b, face, face + 6.4, 3.3, 4.6, wall0);
    for (let i = 0; i <= 8; i++) { const l = base(a + 0.5 + i * ((b - a - 1) / 8)); L(l - 0.6, l + 0.6, face, face + 1.8, -1, up(l) + 3.4, wall0); }
    TEAMS.forEach((team, i) => { const c = -112 + i * step; L(c - 9.4, c + 9.4, face - 0.06, face + 0.2, up(c) + 3.42, up(c) + 4.48, team.main); for (const q of [-9.15, 9.15]) L(c + q - 0.25, c + q + 0.25, face + 0.4, face + 1.7, -0.3, up(c + q) + 3.3, team.second); this.garage(L, c, face, up, team, i); });
    // between the garages, and at both ends
    for (let i = 0; i <= 6; i++) { const c0 = i ? -112 + (i - 1) * step + 9.4 : a, c1 = i < 6 ? -112 + i * step - 9.4 : b; for (let l = c0; l < c1 - 0.1; l += 6) L(l, Math.min(c1, l + 6), face + 0.05, face + 6.4, -low, Math.min(up(l), up(Math.min(c1, l + 6))) + 3.4, wall0); }
    L(a + 2, b - 2, face + 2.4, face + deep - 1, 4.6, 7.6, 0x6f93ad, { lay: 'glass' }); L(a - 1, b + 1, face - 1.8, face + deep, 7.6, 8.1, 0xf4f5f7);
    for (let l = a + 6; l < b; l += 12) L(l - 0.12, l + 0.12, face - 1.5, face - 1.2, up(l) + 4.5, up(l) + 7.6, 0xc7ccd3); L(a + 1, b - 1, face - 1.5, face - 1.35, 5.3, 5.42, 0xc7ccd3);
    { const l0 = b + 4, l1 = b + 16; L(l0, l1, face + 1, face + 13, -2.5, 12, wall0); L(l0 - 1, l1 + 1, face, face + 14, 12, 15.4, 0x5b7f9a, { lay: 'glass' }); L(l0 - 1.6, l1 + 1.6, face - 0.6, face + 14.6, 15.4, 16, 0x8a3ff0); const s = this.spot((l0 + l1) / 2, side * (face + 7)); m.tube(s, 0, 0, 16, 0.12, 0.05, 9, 0xd0d4da, 6); }
    // the pit wall with its little roofs
    { const w0 = this.wall(-40, side) + 0.5; TEAMS.forEach((team, i) => { const c = -112 + i * step; L(c - 2.6, c + 2.6, w0 + 0.3, w0 + 1.7, 1.0, 1.1, 0x9aa1ab); L(c - 2.9, c + 2.9, w0 - 0.2, w0 + 2.0, 2.7, 2.85, team.main); for (const q of [-2.5, 2.5]) L(c + q - 0.05, c + q + 0.05, w0 + 1.5, w0 + 1.6, 0, 2.7, 0x7a818c); L(c - 2.2, c + 2.2, w0 + 0.3, w0 + 0.4, 1.4, 2.2, 0x1c2230); }); }
    for (let ds = -PIT_IN; ds < PIT_OUT; ds += 40) { const p = this.spot(ds, side * (face + 6)); this.keep(p.x, p.z, 34); }
    crews(this.site, face, this.wall(-40, side) + 0.5);
    // flags on the roof
    for (let i = 0; i < 14; i++) { const p = t.point(a + 8 + i * 15, side * (face - 1.4)); this.people.pole(p.x, level + 8, p.z, 4.6, 1.5, i % 7 === 3 ? DESIGNS.purple : i % 7 === 6 ? DESIGNS.ayvago : (i - Math.floor(i / 7)) % 6); }
  }

  /** Inside a team's garage: lit panels in its colours, tool cabinets, screens, racks of tyres under lamps. */
  private garage(L: (l0: number, l1: number, w0: number, w1: number, y0: number, y1: number, col: number | string, o?: { lay?: string; top?: number | string }) => void, c: number, face: number, up: (l: number) => number, team: (typeof TEAMS)[number], n: number): void {
    const R = { lay: 'room' }, k = new THREE.Color(), tone = (x: number | string, b: number): string => `#${k.set(x).multiplyScalar(b).getHexString()}`, W = 9.35, top = up(c) + 3.32, back = face + 6.3, B = (l0: number, l1: number, d0: number, d1: number, y0: number, y1: number, col: number | string, b = 1, cap = b * 1.25): void => L(c + l0, c + l1, face + d0, face + d1, y0, y1, tone(col, b), { ...R, top: tone(col, cap) });
    B(-W, W, 0.0, 6.4, -0.6, 0.03, 0x8d939b, 0.6, 0.62); L(c - W, c + W, back, back + 0.1, 0, top, tone(0xaab0b8, 0.75), R); B(-W, W, 6.2, 6.3, 1.32, 1.62, team.main, 0.95); B(-W, W, 6.2, 6.3, 1.66, 1.74, team.second, 0.95);
    for (const e of [-1, 1]) { B(Math.min(e * W, e * (W - 0.12)), Math.max(e * W, e * (W - 0.12)), 0.1, 6.3, 0, top, 0x9da3ab, 0.55); B(Math.min(e * (W - 0.12), e * (W - 0.16)), Math.max(e * (W - 0.12), e * (W - 0.16)), 0.3, 6.2, 1.32, 1.62, team.main, 0.7); }
    B(-W, W, 0.2, 6.3, top - 0.10, top - 0.02, 0x5a5f67, 0.55); for (const d of [1.5, 3.6, 5.4]) for (const l of [-6.6, -2.2, 2.2, 6.6]) B(l - 1.5, l + 1.5, d - 0.09, d + 0.09, top - 0.16, top - 0.08, 0xffffff, 1);
    // cabinets with their drawers along the back, a worktop, screens above
    for (let q = 0; q < 6; q++) { const l = -4.9 + q * 1.62; B(l, l + 1.5, 5.45, 6.2, 0.10, 0.92, team.main, 0.62); B(l - 0.02, l + 1.52, 5.40, 6.2, 0.92, 0.97, 0x24272d, 0.9, 1.3); for (let r = 0; r < 4; r++) B(l + 0.08, l + 1.42, 5.42, 5.45, 0.17 + r * 0.19, 0.18 + r * 0.19, 0x14161a, 1); B(l + 0.5, l + 1.0, 5.40, 5.45, 0.82, 0.85, 0xc9ced6, 0.9); }
    for (let q = 0; q < 4; q++) { const l = -3.9 + q * 2.0; B(l, l + 1.5, 6.10, 6.2, 1.86, 2.72, 0x14161b, 1); const hue = ['#1f6f8f', '#2b7a4b', '#7a3fb0', '#1f6f8f'][(q + n) % 4]; B(l + 0.06, l + 1.44, 6.07, 6.10, 1.92, 2.66, hue, 0.95); for (let r = 0; r < 4; r++) B(l + 0.16, l + 0.45 + ((q * 7 + r * 5 + n * 3) % 8) * 0.11, 6.05, 6.07, 2.03 + r * 0.15, 2.08 + r * 0.15, 0xe8f2ff, 0.95); }
    // tyres in their racks by the side walls
    for (const e of [-1, 1]) for (let q = 0; q < 3; q++) for (let r = 0; r < 3; r++) { const l = e * (W - 0.75), d = 2.0 + q * 0.95, s = this.spot(c + l, this.track.def.pit * (face + d)), band = ['#e8433a', '#f2c230', '#e9e9ec'][(q + (e > 0 ? 1 : 0)) % 3]; this.m0!.tube(s, 0, 0, 0.14 + r * 0.42, 0.355, 0.355, 0.36, tone(0x24262b, 0.8 + r * 0.12), 14, false, 'room'); this.m0!.tube(s, 0, 0, 0.502 + r * 0.42, 0.34, 0.20, 0.012, tone(0x2b2e34, 1.2), 14, false, 'room'); this.m0!.tube(s, 0, 0, 0.516 + r * 0.42, 0.30, 0.285, 0.004, tone(band, 0.95), 14, false, 'room'); }
  }
  private m0: Mason | null = null;

  // ---------------------------------------------------------------- stands

  /** Can a stand of this depth stand here? */
  private free(s0: number, s1: number, side: number, deep: number): boolean { for (let s = s0 - 8; s <= s1 + 8; s += 6) if (this.wall(s, side) + deep + 6 > this.room(s, side) || (this.land.sea !== null && this.land.height(this.spot(s, side * (this.wall(s, side) + deep)).x, this.spot(s, side * (this.wall(s, side) + deep)).z) < this.land.sea + 1)) return false; return true; }

  private stand(s0: number, s1: number, side: number, tiers: number, roof: boolean, color: number | string): void { stand(this.site, s0, s1, side, tiers, roof, color, (roof ? 0.97 : 0.86) * (this.low ? 0.86 : 1)); this.taken.push({ s0: s0 - 14, s1: s1 + 14, side }); }
  private taken: { s0: number; s1: number; side: number; bank?: boolean }[] = [];
  private stands(rnd: () => number): void {
    const t = this.track, side = -t.def.pit, c = this.look.kerb[0], c2 = 0x8a3ff0;
    // opposite the pits: the big ones; by the sea a low one
    const deep = this.free(-150, 90, side, 20) ? 3 : this.free(-150, 90, side, 14) ? 2 : 1;
    if (this.free(-160, 100, side, deep * 6.4)) { this.stand(-160, -52, side, deep, true, c); this.stand(-40, 60, side, deep, true, c2); if (this.free(72, 140, side, 8)) this.stand(72, 140, side, 1, false, c); } else if (this.free(-90, 40, side, 7)) this.stand(-90, 40, side, 1, false, c2);
    // outside of the slow corners
    const spots = [...t.bends].sort((a, b) => a.speed - b.speed).slice(0, 7); let left = t.def.id === 'lantern' ? 5 : 4;
    for (const b of spots) { if (left <= 0) break; const out = -b.side, len = 34 + Math.floor(rnd() * 3) * 10, two = rnd() < 0.5 ? 2 : 1, s = b.from - 14; for (const [k, l] of [[two, len], [1, len], [1, 26]] as const) if (!t.inPitZone(s) && this.free(s - l / 2, s + l / 2, out, k * 6.4)) { this.stand(s - l / 2, s + l / 2, out, k, k === 2, left % 2 ? c : c2); left--; break; } }
    this.banks();
  }

  /** Grass banks full of people outside the other bends and here and there along the straights. */
  private banks(): void {
    const t = this.track, id = t.def.id, r = seeded(t.def.seed * 7 + 3); if (id === 'lantern') return; const grass = tex(this.game, id === 'copper' ? 'ps-gravel' : 'ps-grass', { repeat: true, aniso: 4 }), mat: { m: THREE.Material | null } = { m: null }; let left = this.low ? 7 : 10;
    const want: { s: number; side: number; l: number }[] = [...t.bends].sort((a, b) => a.speed - b.speed).map((b) => ({ s: (b.from + b.apex) / 2, side: -b.side, l: 40 + r() * 34 })); for (let s = 260; s < t.len - 330; s += 190 + r() * 160) want.push({ s, side: r() < 0.5 ? 1 : -1, l: 36 + r() * 30 });
    for (const q of want) { if (left <= 0) break; for (const l of [q.l, 34]) { const a = q.s - l / 2, b = q.s + l / 2; if (t.inPitZone(a) || t.inPitZone(b) || !this.free(a, b, q.side, BANK) || this.taken.some((o) => o.side === q.side && Math.abs(t.diff((o.s0 + o.s1) / 2, q.s)) < (o.s1 - o.s0) / 2 + l / 2)) continue; bank(this.site, a, b, q.side, grass, this.w.scene, mat, this.low ? 0.62 : 0.85); this.taken.push({ s0: a - 8, s1: b + 8, side: q.side, bank: true }); left--; break; } }
    if (!mat.m) grass.dispose();
  }

  /** At the line: a marshal on a step; when the first car is home the chequered flag comes out. */
  private chequered(): void {
    const t = this.track, side = t.def.pit, d = side * (this.wall(1, side) + 0.9), p = t.point(1, d), h = t.heading(1) - side * (Math.PI / 2) * 1.25, before = this.w.scene.children.length, at = { x: p.x, y: p.y + 0.9, z: p.z, h, s: 1 }, C = (k: string): THREE.Color => new THREE.Color(k).multiplyScalar(0.8), who = { ...at, fig: 1, seed: 0.31, sun: 1, top: C('#f2722b'), legs: C('#c95a1e'), hair: C('#f1f1ee'), skin: 1 };
    this.crowd.add([{ ...who, role: 'crew' }]); this.finish.off = this.w.scene.children.slice(before); const mid = this.w.scene.children.length; this.crowd.add([{ ...who, role: 'flag' }]); this.home = new Flags(this.w.scene, this.look, [{ ...at, hand: true, design: DESIGNS.chequer, size: 0.95, seed: 0.31, tall: 2.0, sun: 1 }]); this.finish.on = this.w.scene.children.slice(mid); for (const o of this.finish.on) o.visible = false;
  }
  /** Stretches of the lap with people beside them. */
  get stretches(): readonly { s0: number; s1: number; side: number; bank?: boolean }[] { return this.taken; }
  private home!: Flags; private umbrellas: Umbrellas;
  /** How close the people are to a place on the lap, 0..1 (their noise). */
  loud(s: number): number { let k = 0; for (const q of this.taken) k = Math.max(k, 1 - Math.max(0, Math.abs(this.track.diff((q.s0 + q.s1) / 2, s)) - (q.s1 - q.s0) / 2) / 90); return k; }

  // ---------------------------------------------------------------- over and beside the road

  private gantry(m: Mason): void {
    const t = this.track, s = this.spot(6, 0), a = Math.min(this.wall(6, 1), t.hw + 5) + 0.9, b = Math.min(this.wall(6, -1), t.hw + 5) + 0.9;
    for (const [w, k] of [[a, 1], [-b, -1]]) { m.box(s, 0, w, -0.5, 0.9, 0.9, 8.6, 0x2a2d36); m.box(s, 0, w - k * 0.1, 7.2, 1.1, 1.3, 1.6, 0x8a3ff0); }
    m.box(s, 0, (a - b) / 2, 6.3, 0.8, a + b, 1.9, 0x2a2d36); const L = a + b - 2, c = (a - b) / 2;
    const ad = (i: number, x: number, w: number, back: boolean): void => { const d = back ? 0.43 : -0.43; const p = [[d, x + (back ? -w : w) / 2, 6.45], [d, x - (back ? -w : w) / 2, 6.45], [d, x - (back ? -w : w) / 2, 8.05], [d, x + (back ? -w : w) / 2, 8.05]]; m.face('ads', s, p, 0xffffff, adUv(i)); };
    ad(1, c + L * 0.28, L * 0.4, false); ad(0, c - L * 0.28, L * 0.4, false); ad(4, c + L * 0.26, L * 0.44, true); ad(12, c - L * 0.26, L * 0.44, true);
    // the five start lights
    for (let i = 0; i < 5; i++) { const w = (2 - i) * 1.15; m.box(s, -0.5, w, 4.5, 0.35, 0.95, 1.75, 0x14161b); for (const y of [4.92, 5.72]) { const q = new THREE.Mesh(new THREE.CircleGeometry(0.33, 18), new THREE.MeshBasicMaterial({ color: 0x3a1012 })); const sn = Math.sin(s.h), cs = Math.cos(s.h); q.position.set(s.x - sn * 0.69 + cs * w, s.y + y, s.z - cs * 0.69 - sn * w); q.rotation.y = s.h + Math.PI; this.w.scene.add(q); this.lights.push(q); } }
    // a foot bridge somewhere on another straight
    const z = this.track.wings.find((q) => { const l = (q.to - q.from + t.len) % t.len; return l > 180 && !t.inPitZone(q.from + 60) && !t.inPitZone(q.to - 60); });
    if (z) { const at = t.wrap(z.from + ((z.to - z.from + t.len) % t.len) * 0.6), q = this.spot(at, 0), wa = this.wall(at, 1) + 2.4, wb = this.wall(at, -1) + 2.4; if (wa < this.room(at, 1) && wb < this.room(at, -1)) { m.box(q, 0, (wa - wb) / 2, 6.2, 3, wa + wb, 0.5, 0xd5dae1); for (const d of [-1.5, 1.5]) { m.box(q, d, (wa - wb) / 2, 6.7, 0.12, wa + wb, 1.5, 0x2a2d36); } const W = Math.min(wa + wb - 1, 26), c0 = (wa - wb) / 2; m.face('ads', q, [[-1.6, c0 + W / 2, 6.6], [-1.6, c0, 6.6], [-1.6, c0, 8.3], [-1.6, c0 + W / 2, 8.3]], 0xffffff, adUv(13)); m.face('ads', q, [[-1.6, c0, 6.6], [-1.6, c0 - W / 2, 6.6], [-1.6, c0 - W / 2, 8.3], [-1.6, c0, 8.3]], 0xffffff, adUv(1)); m.face('ads', q, [[1.6, c0 - W / 2, 6.6], [1.6, c0, 6.6], [1.6, c0, 8.3], [1.6, c0 - W / 2, 8.3]], 0xffffff, adUv(0)); m.face('ads', q, [[1.6, c0, 6.6], [1.6, c0 + W / 2, 6.6], [1.6, c0 + W / 2, 8.3], [1.6, c0, 8.3]], 0xffffff, adUv(12)); for (const w of [wa, -wb]) { m.box(q, 0, w, -1, 3.4, 2.2, 7.4, 0xb4bac3); m.box(q, 0, w, 6.4, 3.6, 2.6, 2.7, 0x8a3ff0); this.keep(q.x + Math.cos(q.h) * w, q.z - Math.sin(q.h) * w, 9); } } }
  }

  /** Advertising along the barriers: runs of boards outside the bends and on the straights. */
  private boards(m: Mason, rnd: () => number): void {
    const t = this.track; let k = Math.floor(rnd() * 16);
    const run = (s0: number, n: number, side: number): void => { for (let i = 0; i < n; i++) { const a = s0 + i * 8.2, b = a + 7.8; if (this.room(a, side) < this.wall(a, side) + 2.4) continue; const da = this.wall(a, side) + 0.75, db = this.wall(b, side) + 0.75, p = t.point(a, side * da), q = t.point(b, side * db), mid: Spot = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2, h: Math.atan2(q.x - p.x, q.z - p.z) }, L = Math.hypot(q.x - p.x, q.z - p.z) / 2, dy = (q.y - p.y) / 2, y = 0.98, H = 1.15; const f = side < 0 ? [[L, 0, y + dy], [-L, 0, y - dy], [-L, 0, y + H - dy], [L, 0, y + H + dy]] : [[-L, 0, y - dy], [L, 0, y + dy], [L, 0, y + H + dy], [-L, 0, y + H - dy]]; m.face('ads', mid, f, 0xffffff, adUv(k % 16)); m.face('flat', mid, [f[1], f[0], f[3], f[2]], 0x4a4f58); } };
    for (const b of t.bends) { const out = -b.side; if (t.inPitZone(b.apex) && out === t.def.pit) continue; k += 3; run(b.from - 26, 4, out); k += 5; run(b.apex + 6, Math.min(6, 2 + Math.floor((b.to - b.from) / 40)), out); }
    for (let s = 300; s < t.len - 400; s += 150 + rnd() * 120) if (Math.abs(t.read(t.k, s)) < 0.002) { k += 1; run(s, 3, rnd() < 0.5 ? 1 : -1); }
    k = 0; for (let s = PIT_OUT + 10; s < PIT_OUT + 60; s += 16.4) { k++; run(s, 2, -t.def.pit); }
  }

  /** Boards that count down to the hard braking points, and the marshals' posts. */
  private marks(m: Mason): void {
    const t = this.track; for (const b of t.bends) {
      let s = b.from; const v = t.read(t.v, b.apex); if (v > 52) continue; for (let q = 0; q < 220; q += 4) if (t.read(t.v, b.apex - q) > t.read(t.v, b.apex - q - 8) + 0.2) { s = b.apex - q; } void s;
      const from = t.wrap(b.apex - 30), top = t.read(t.v, b.from - 160); if (top - v < 14) continue; const side = b.side; for (const [i, d] of [[0, 150], [1, 100], [2, 50]] as const) { const at = this.spot(from - d, side * (t.hw + 3.1 > this.wall(from - d, side) - 0.4 ? this.wall(from - d, side) + 0.7 : t.hw + 3.1)); const high = t.hw + 3.1 > this.wall(from - d, side) - 0.4 ? 1.1 : 0.25; m.box(at, 0, 0, high, 0.08, 1.1, 1.5, 0xf4f4f0); for (let j = 0; j <= 2 - i; j++) m.face('flat', at, [[-0.06, 0.45, high + 0.2 + j * 0.42], [-0.06, -0.45, high + 0.32 + j * 0.42], [-0.06, -0.45, high + 0.52 + j * 0.42], [-0.06, 0.45, high + 0.4 + j * 0.42]], 0xe23a2e); m.tube(at, 0, 0.4, 0, 0.05, 0.05, high, 0x555a63, 5, false); m.tube(at, 0, -0.4, 0, 0.05, 0.05, high, 0x555a63, 5, false); }
      const post = this.spot(b.apex, -b.side * (this.wall(b.apex, -b.side) + 2.6)); if (this.room(b.apex, -b.side) > this.wall(b.apex, -b.side) + 6 && !t.inPitZone(b.apex)) { m.box(post, 0, 0, -1, 2.2, 1.8, 2.2, 0xf08a1e); m.box(post, 0, 0, 2.7, 2.6, 2.2, 0.15, 0xf4f4f0); m.box(post, -1, 0.8, 1.2, 0.1, 0.1, 1.5, 0x555a63); m.box(post, 1, 0.8, 1.2, 0.1, 0.1, 1.5, 0x555a63); const l = -b.side, g: Fan[] = []; this.people.crew(g, { x: post.x, y: post.y + 1.2, z: post.z, h: post.h - l * (Math.PI / 2), s: b.apex }, '#f2722b', '#c95a1e', '#f1f1ee', 0.3); const q = t.point(b.apex + 2.2, l * (this.wall(b.apex, l) + 2.4)); this.people.crew(g, { x: q.x, y: q.y, z: q.z, h: post.h - l * (Math.PI / 2), s: b.apex }, '#f2722b', '#c95a1e', '#f1f1ee', 1); this.people.groups.push(g); }
    }
  }

  private floods(m: Mason): void {
    const t = this.track, side = t.def.pit; for (let s = 23; s < t.len; s += 46) { const k = side, w = this.wall(s, k) + 1.4, q = this.spot(s, k * w); if (t.inPitZone(s)) { const p = this.spot(s, k * (t.hw + 3.4 + 0.9)); m.tube(p, 0, 0, 0, 0.13, 0.08, 11, 0x6c7079, 6); m.beam(p, [0, 0, 11], [0, -k * 4.2, 11.8], 0.12, 0x6c7079); m.box(p, 0, -k * 4.4, 11.7, 1.6, 0.6, 0.16, 0xfff2d8, { lay: 'glow' }); continue; } m.tube(q, 0, 0, -1, 0.13, 0.08, 12, 0x6c7079, 6); m.beam(q, [0, 0, 11], [0, -k * 4.2, 11.8], 0.12, 0x6c7079); m.box(q, 0, -k * 4.4, 11.7, 1.6, 0.6, 0.16, 0xfff2d8, { lay: 'glow' }); }
  }
  /** Soft halos round the floodlights (one draw call). */
  private glows(): void {
    const t = this.track, pts: number[] = [], k = t.def.pit; for (let s = 23; s < t.len; s += 46) { const w = t.inPitZone(s) ? t.hw + 4.3 : this.wall(s, k) + 1.4, p = t.point(s, k * (w - 4.4)); pts.push(p.x, p.y + 11.7, p.z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const map = paint(64, 64, (c) => { const r = c.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, 'rgba(255,240,215,1)'); r.addColorStop(0.18, 'rgba(255,220,170,.42)'); r.addColorStop(1, 'rgba(255,200,140,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); });
    const o = new THREE.Points(g, new THREE.PointsMaterial({ map, size: 11, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.8 })); o.renderOrder = 30; o.frustumCulled = false; this.w.scene.add(o);
  }

  // ---------------------------------------------------------------- trees

  private trees(rnd: () => number): void {
    const L = this.land, t = this.track, l = this.look, list: { x: number; y: number; z: number; h: number; c: number; w: number; tint: number }[] = [], total = l.trees.reduce((s, [, k]) => s + k, 0);
    const pick = (): TreeId => { let q = rnd() * total; for (const [id, k] of l.trees) { q -= k; if (q <= 0) return id; } return l.trees[0][0]; };
    const cover = (x: number, z: number): number => 0.5 + 0.5 * Math.sin(x * 0.013 + 1.7 + Math.sin(z * 0.011) * 1.6) * Math.cos(z * 0.0155 - 0.6 + Math.sin(x * 0.007));
    const add = (x: number, z: number, id: TreeId, k = 1): void => { const d = L.behind(x, z), T = TREES[id], small = id === 'bush' || id === 'scrub'; if (d < (small ? 9 : 13)) return; const y = L.height(x, z); if (L.sea !== null && y < L.sea + (id === 'palm' ? 1.2 : 2)) return; for (const c of this.clear) if ((x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r) return; if (t.def.id === 'highmoor' && (y > 78 || L.distance(x, z) > 500)) return; if (t.def.id === 'copper') { const e = 5, sl = Math.abs(L.height(x + e, z) - y) + Math.abs(L.height(x, z + e) - y); if (sl > 3) return; } const h = T.h * k * (small ? 0.55 + rnd() * 0.6 : 0.78 + rnd() * 0.45); list.push({ x, y: y - 0.12 * k, z, h, c: T.cell, w: rnd() < 0.5 ? 1 : -1, tint: 0.82 + rnd() * 0.3 }); };
    const n = this.low ? 0.5 : 1, cell = Math.sqrt(10000 / (l.wood * n)), far = 330;
    for (let z = L.z0 + 60; z < L.z0 + L.nz * 12 - 60; z += cell) for (let x = L.x0 + 60; x < L.x0 + L.nx * 12 - 60; x += cell) { const px = x + rnd() * cell, pz = z + rnd() * cell, d = L.distance(px, pz); if (d > far) continue; if (rnd() > 1.15 - d / far) continue; if (cover(px, pz) < 1 - l.cover) continue; add(px, pz, pick()); }
    // a loose row close behind the barriers so that the road has something beside it everywhere
    for (let s = 0; s < t.len; s += this.low ? 22 : 13) for (const side of [1, -1]) { if (rnd() > (t.def.id === 'copper' || t.def.id === 'tulip' ? 0.45 : 0.75)) continue; const w = this.wall(s, side), d = w + 14 + rnd() * 16, p = t.point(s + rnd() * 9, side * d); add(p.x, p.z, t.def.id === 'tulip' && rnd() < 0.6 ? (Math.floor(s / 260) % 2 ? 'poplar' : 'blossom') : pick()); }
    if (!list.length) return;
    const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.getAttribute('position')); const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 3);
    list.sort((p, q) => (Math.floor(p.x / 200) - Math.floor(q.x / 200)) || p.z - q.z); list.forEach((e, i) => { a.set([e.x, e.y, e.z, e.h], i * 4); b.set([e.c, e.w, e.tint], i * 3); });
    g.setAttribute('aT', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(b, 3)); g.instanceCount = list.length;
    const map = tex(this.game, 'ps-trees', { aniso: 2 }), sd = sunDir(l), sun = new THREE.Color(l.sun.color).multiplyScalar(l.sun.power * 0.29), amb = new THREE.Color(l.sky).lerp(new THREE.Color(l.bounce), 0.35).multiplyScalar(l.ambient * 0.62);
    this.treeU = { map: { value: map }, uSun: { value: sun }, uAmb: { value: amb }, uDir: { value: sd }, uDry: { value: 1 }, uTime: { value: 0 }, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) };
    const m = new THREE.ShaderMaterial({ fog: true, side: THREE.DoubleSide, uniforms: this.treeU, vertexShader: `attribute vec4 aT; attribute vec3 aC; varying vec2 vU; varying float vT; varying vec2 vQ; varying float vS; uniform vec3 uDir; uniform float uTime;
        #include <fog_pars_vertex>
        void main(){ vec3 to=cameraPosition-aT.xyz; vec2 f=normalize(to.xz+1e-3); vec3 r=vec3(f.y,0.,-f.x); float sway=sin(uTime*1.3+aT.x*.7+aT.z)*.012*position.y*position.y; vec3 p=aT.xyz+r*(position.x+sway)*aT.w*.6667+vec3(0.,position.y*aT.w,0.);
          vQ=vec2(position.x*2.,position.y); vS=dot(normalize(uDir.xz+1e-4),f); vT=aC.z; float c=mod(aC.x,6.),q=floor(aC.x/6.); vec2 u=vec2(position.x*aC.y+.5,position.y); vU=vec2((c+(2.+u.x*252.)/256.)/6.,1.-(q+(6.+(1.-u.y)*376.)/384.)/2.);
          vec4 mvPosition=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`, fragmentShader: `uniform sampler2D map; uniform vec3 uSun,uAmb,uDir; uniform float uDry; varying vec2 vU; varying float vT; varying vec2 vQ; varying float vS;
        #include <common>
        #include <fog_pars_fragment>
        void main(){ vec4 t=texture2D(map,vU); float a=t.a; if(a<.42) discard; float lit=clamp(.62+.42*vS+.30*(vQ.y-.45),.12,1.25); vec3 c=t.rgb*vT*(uAmb*(.62+.55*vQ.y)+uSun*lit*uDry)*1.75; gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; o.name = 'trees'; this.w.scene.add(o); this.count = list.length;
    // shade on the ground: a soft patch thrown away from the sun
    const len = clamp(1 / Math.tan((Math.max(12, l.sun.el) * Math.PI) / 180), 0.6, 3.2), sg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), near = list.filter((e) => L.distance(e.x, e.z) < 130), sm = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ map: paint(64, 64, (c) => { const r = c.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.95)'); r.addColorStop(0.5, 'rgba(0,0,0,.6)'); r.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); }), color: 0x000000, transparent: true, depthWrite: false, opacity: l.night ? 0.35 : 0.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), near.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), n3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), az = Math.atan2(-sd.x, -sd.z);
    near.forEach((e, i) => { const W = e.h * 0.42, S = W + e.h * len * 0.42, cx = e.x + Math.sin(az) * S * 0.4, cz = e.z + Math.cos(az) * S * 0.4, d = 4; n3.set(L.height(cx - d, cz) - L.height(cx + d, cz), 2 * d, L.height(cx, cz - d) - L.height(cx, cz + d)).normalize(); Q.setFromUnitVectors(up, n3).multiply(new THREE.Quaternion().setFromAxisAngle(up, az)); M.compose(new THREE.Vector3(cx, L.height(cx, cz) + 0.12, cz), Q, new THREE.Vector3(W, 1, S)); sm.setMatrixAt(i, M); });
    sm.renderOrder = 3; sm.frustumCulled = false; sm.name = 'shade'; this.w.scene.add(sm); this.shade = sm;
  }
  treeU!: Record<string, THREE.IUniform>; count = 0; private shade: THREE.InstancedMesh | null = null;

  /** Red lights of the gantry: how many columns are on (0..5). */
  setLights(n: number): void { this.lights.forEach((q, i) => (q.material as THREE.MeshBasicMaterial).color.set(Math.floor(i / 2) < n ? 0xff2424 : 0x3a1012)); }
  /** What the people see: the cars nearest to the camera, how excited they are (0..1), the wave's place on the lap (or none), whether a car is home. */
  watch(cars: { x: number; y: number; z: number; v: number; gone: boolean }[], eye: THREE.Vector3, hype: number, wave: number, home: boolean): void {
    const u = this.crowd.u, v = u.uEyes.value as THREE.Vector4[], near = cars.filter((c) => !c.gone).map((c) => ({ c, d: (c.x - eye.x) ** 2 + (c.z - eye.z) ** 2 })).sort((a, b) => a.d - b.d); for (let i = 0; i < EYES; i++) { const c = near[i]?.c; if (c) v[i].set(c.x, c.y, c.z, smooth(6, 30, c.v)); else v[i].set(1e6, 0, 1e6, 0); }
    u.uHype.value = hype; u.uWave.value = wave; for (const o of this.finish.on) o.visible = home; for (const o of this.finish.off) o.visible = !home;
  }
  update(dt: number, rain: number): void {
    this.time += dt; this.umbrellas.update(rain); const dry = 1 - rain * (this.look.night ? 0.2 : 0.72); for (const u of [this.crowd.u, this.flags.u, this.home.u]) { u.uTime.value = this.time; u.uDry.value = dry; }
    if (this.treeU) { this.treeU.uTime.value = this.time; this.treeU.uDry.value = 1 - rain * 0.72; } if (this.shade) (this.shade.material as THREE.MeshBasicMaterial).opacity = (this.look.night ? 0.35 : 0.5) * (1 - rain * 0.85);
    for (const s of this.spin) s.o.rotation[s.axis] += s.v * dt; for (const f of this.drift) f(this.time);
  }
}
