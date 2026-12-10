// Clover Farm: the land in 3D. One painted ground for the whole 80 × 80 m map (the home farm's
// yard, field and paths, every parcel's own grass), the far country round it in Kenney hex tiles
// (meadows, woods, hills to the north, a lake to the south), the home farm's buildings, the market
// stall, the pens' fences and troughs, each parcel's scenery (a stream under a bridge, a lake, a
// hill, woods of birch, pine or autumn trees …) merged into a few meshes; the water; the clouds and
// mist that hide the land the farm does not own yet (they drift away when a parcel is bought); and
// the light of the day. The Play scene and the menu's backdrop both build it.
import { THREE } from '@core/three';
import { StaticBatch, colorBox, colored, matte, partGeometry, bladesPivot, flat, HEX_TILES } from './kit';
import { troughGeometry } from './props';
import { PATH_CELL, PATH_N, cellX, cellZ, cellAt, defaultPaths } from './paths';
import {
  CELL, MAP, PARCELS, HOME, FIELD, PENS, LOTS, LOT_HALF, DECOR_SLOTS, PLOTS, TREE_SLOTS, WATERS, BRIDGES, HILLS, LAND_GATES,
  MARKET, POND, WELL, WINDMILL, HOME_BUSHES, BARN, SILO, TRACTOR, WATER_TOWER, COOP, COOP_TROUGH, HEN_YARD, SOLID_CIRCLES, inRect, type P2, type Rect, type ParcelTheme,
} from './layout';

export interface FarmWorld {
  root: THREE.Group;
  /** The home windmill's sails (turned every frame). */
  blades: THREE.Object3D;
  bladesAxis: 'x' | 'y' | 'z';
  /** The troughs' fill: one per pen, then the hen house's (scaled by the level). */
  fills: THREE.Mesh[];
  /** All the water (its shimmer). */
  water: THREE.Mesh;
  /** The stall's awning and sign: faded while the farmer works the stall behind them. */
  stallTop: THREE.Mesh[];
  clouds: CloudCover;
  /** Paints the ground again round path cells that changed (and the tufts under them). */
  repaintPaths(changed: number[], renderer: THREE.WebGLRenderer | null): void;
}

/** A tiny seeded random for the scenery (the same farm every time). */
function rnd(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const THEME_GRASS: Record<ParcelTheme | 'home', string> = {
  home: '#6fae46', meadow: '#7cba4a', stream: '#6aac48', flowers: '#86c252', orchard: '#74b04a', lake: '#66a846', forest: '#5a983e',
  hill: '#7ab24c', birches: '#82ba52', rocks: '#8c9e5c', pines: '#5c9440', autumn: '#a6aa4a', riverside: '#68ac4a',
};

/** Pixels per metre of the ground texture. */
const PPM = 12.8;
const STALL = { x: MARKET.x, z: MARKET.z + 1.4 };

/**
 * The painted ground without its paths is the same every time: painted once a session (the menu's
 * farm) and copied for every world (painting it took a slow runner most of a second).
 */
let baseCanvas: HTMLCanvasElement | null = null;

/**
 * How the paths are drawn: the cells are blurred into a smooth field (a Gaussian of PATH_SIGMA
 * cells) and the tread, the rim and the soft shadow under the rim are where the field passes each
 * level, so a path's edges and its joins with other paths come out round, not in steps of a cell.
 */
const PATH_SIGMA = 0.9;
const PATH_LEVEL = { shadow: 0.12, rim: 0.28, tread: 0.45 };
/** Half the width of an edge's fade, in field units (about a pixel). */
const PATH_SOFT = 0.06;

/** The paths' tread: packed earth with soft blotches and grit, a tile repeated over the map. */
function paintTread(): HTMLCanvasElement {
  const T = TREAD_SIZE;
  const c = document.createElement('canvas');
  c.width = c.height = T;
  const g = c.getContext('2d')!;
  const r = rnd(29);
  g.fillStyle = '#c2a06a';
  g.fillRect(0, 0, T, T);
  for (let i = 0; i < 18; i++) {
    const x = r() * T, y = r() * T, rr = 18 + r() * 60, col = r() < 0.5 ? 'rgba(222,196,140,0.35)' : 'rgba(150,112,64,0.25)';
    // drawn again across the tile's edges, so the tile repeats without a seam
    for (const ox of [-T, 0, T]) for (const oy of [-T, 0, T]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rr);
      gr.addColorStop(0, col);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x + ox - rr, y + oy - rr, rr * 2, rr * 2);
    }
  }
  for (let i = 0; i < 1900; i++) {
    g.fillStyle = r() < 0.6 ? 'rgba(120,88,48,0.28)' : 'rgba(236,214,166,0.3)';
    const d = 1 + r() * 1.2;
    g.fillRect(r() * (T - 2), r() * (T - 2), d, d);
  }
  return c;
}

/**
 * The ground of one world: the base copied, the paths painted over it. When cells change, the
 * square round them is painted again and only that square goes to the GPU.
 */
export class Ground {
  readonly tex: THREE.CanvasTexture;
  private readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly field = new Float32Array(PATH_N * PATH_N);
  private patch: HTMLCanvasElement | null = null;
  private patchTex: THREE.Texture | null = null;

  constructor(private readonly cells: Uint8Array) {
    const base = (baseCanvas ??= paintGround());
    const S = base.width;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = S;
    this.g = this.canvas.getContext('2d', { willReadFrequently: false })!;
    this.g.drawImage(base, 0, 0);
    this.blur();
    // only round the paths there are
    const N = PATH_N, cp = PATH_CELL * PPM, m = Math.ceil(PATH_SIGMA * 3) + 2;
    let g0 = N, g1 = -1, h0 = N, h1 = -1;
    for (let i = 0; i < cells.length; i++) if (cells[i]) { const gx = i % N, gz = (i - gx) / N; g0 = Math.min(g0, gx); g1 = Math.max(g1, gx); h0 = Math.min(h0, gz); h1 = Math.max(h1, gz); }
    if (g1 >= 0) {
      const x0 = Math.max(0, Math.floor((g0 - m) * cp)), x1 = Math.min(S, Math.ceil((g1 + 1 + m) * cp));
      const y0 = Math.max(0, Math.floor((h0 - m) * cp)), y1 = Math.min(S, Math.ceil((h1 + 1 + m) * cp));
      this.paint(x0, y0, x1 - x0, y1 - y0);
    }
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
  }

  /** Paints the ground again round cells that changed and sends that square to the GPU. */
  update(changed: number[], renderer: THREE.WebGLRenderer | null): void {
    if (!changed.length) return;
    this.blur();
    const S = this.canvas.width, cp = PATH_CELL * PPM, m = (Math.ceil(PATH_SIGMA * 3) + 1.5) * cp;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const i of changed) {
      const x = ((i % PATH_N) + 0.5) * cp, y = (Math.floor(i / PATH_N) + 0.5) * cp;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    x0 = Math.max(0, Math.floor(x0 - m)); y0 = Math.max(0, Math.floor(y0 - m));
    x1 = Math.min(S, Math.ceil(x1 + m)); y1 = Math.min(S, Math.ceil(y1 + m));
    const w = x1 - x0, h = y1 - y0;
    this.paint(x0, y0, w, h);
    if (!renderer) { this.tex.needsUpdate = true; return; }
    // the square on a canvas of its own: the texture's rows run from the bottom (flipY)
    const pc = (this.patch ??= document.createElement('canvas'));
    pc.width = w; pc.height = h;
    pc.getContext('2d')!.drawImage(this.canvas, x0, y0, w, h, 0, 0, w, h);
    const src = (this.patchTex ??= new THREE.Texture());
    src.image = pc;
    renderer.copyTextureToTexture(src, this.tex, null, new THREE.Vector2(x0, S - y0 - h));
  }

  /** The cells blurred (a separable Gaussian) into the field the paths are drawn from. */
  private blur(): void {
    const N = PATH_N, R = Math.ceil(PATH_SIGMA * 3), k: number[] = [];
    for (let d = -R; d <= R; d++) k.push(Math.exp(-(d * d) / (2 * PATH_SIGMA * PATH_SIGMA)));
    const sum = k.reduce((a, b) => a + b, 0);
    for (let j = 0; j < k.length; j++) k[j] /= sum;
    const tmp = new Float32Array(N * N), f = this.field, c = this.cells;
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      let v = 0;
      for (let d = -R; d <= R; d++) { const xx = x + d; if (xx >= 0 && xx < N && c[xx + z * N]) v += k[d + R]; }
      tmp[x + z * N] = v;
    }
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      let v = 0;
      for (let d = -R; d <= R; d++) { const zz = z + d; if (zz >= 0 && zz < N) v += tmp[x + zz * N] * k[d + R]; }
      f[x + z * N] = v;
    }
  }

  /** The base and the paths over one square of the canvas (pixels). */
  private paint(x0: number, y0: number, w: number, h: number): void {
    const base = baseData(), tread = treadData(), S = this.canvas.width, T = TREAD_SIZE;
    const img = new ImageData(w, h), out = img.data;
    for (let y = 0; y < h; y++) out.set(base.subarray(((y0 + y) * S + x0) * 4, ((y0 + y) * S + x0 + w) * 4), y * w * 4);
    const N = PATH_N, f = this.field, cp = PATH_CELL * PPM;
    const lo = PATH_LEVEL.shadow - PATH_SOFT * 2;
    const ss = (e0: number, e1: number, v: number) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
    // by the squares between four cells' middles: a square the field never reaches is left as it is
    const gx0 = Math.max(0, Math.floor(x0 / cp - 0.5)), gx1 = Math.min(N - 2, Math.floor((x0 + w) / cp - 0.5));
    const gz0 = Math.max(0, Math.floor(y0 / cp - 0.5)), gz1 = Math.min(N - 2, Math.floor((y0 + h) / cp - 0.5));
    for (let gz = gz0; gz <= gz1; gz++) for (let gx = gx0; gx <= gx1; gx++) {
      const a = f[gx + gz * N], b = f[gx + 1 + gz * N], c = f[gx + (gz + 1) * N], d = f[gx + 1 + (gz + 1) * N];
      if (Math.max(a, b, c, d) < lo) continue;
      const px0 = Math.max(x0, Math.ceil((gx + 0.5) * cp - 0.5)), px1 = Math.min(x0 + w, Math.ceil((gx + 1.5) * cp - 0.5));
      const py0 = Math.max(y0, Math.ceil((gz + 0.5) * cp - 0.5)), py1 = Math.min(y0 + h, Math.ceil((gz + 1.5) * cp - 0.5));
      for (let py = py0; py < py1; py++) {
        const v = (py + 0.5) / cp - 0.5 - gz;
        for (let px = px0; px < px1; px++) {
          const u = (px + 0.5) / cp - 0.5 - gx;
          const fv = (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
          if (fv < lo) continue;
          const sh = ss(PATH_LEVEL.shadow - PATH_SOFT * 2, PATH_LEVEL.rim, fv) * 0.35;
          const rim = ss(PATH_LEVEL.rim - PATH_SOFT, PATH_LEVEL.rim + PATH_SOFT, fv);
          const tr = ss(PATH_LEVEL.tread - PATH_SOFT, PATH_LEVEL.tread + PATH_SOFT, fv);
          const o = ((py - y0) * w + (px - x0)) * 4, q = (((py % T) * T) + (px % T)) * 4;
          for (let ch = 0; ch < 3; ch++) {
            let col = out[o + ch];
            col += (SHADOW_RGB[ch] - col) * sh;
            col += (RIM_RGB[ch] - col) * rim;
            col += (tread[q + ch] - col) * tr;
            out[o + ch] = col;
          }
        }
      }
    }
    this.g.putImageData(img, x0, y0);
  }
}

const SHADOW_RGB = [120, 92, 52], RIM_RGB = [0xa9, 0x86, 0x56];
const TREAD_SIZE = 512;
let basePixels: Uint8ClampedArray | null = null;
let treadPixels: Uint8ClampedArray | null = null;
function baseData(): Uint8ClampedArray {
  const c = (baseCanvas ??= paintGround());
  return (basePixels ??= c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data);
}
function treadData(): Uint8ClampedArray {
  return (treadPixels ??= paintTread().getContext('2d')!.getImageData(0, 0, TREAD_SIZE, TREAD_SIZE).data);
}

/** The ground under everything: the parcels' grass, the pens, fields, lots, the hen yard and the banks (the paths go over it). */
function paintGround(): HTMLCanvasElement {
  const S = Math.round(MAP * 2 * PPM);
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const r = rnd(7);
  const X = (x: number) => (x + MAP) * PPM, Z = (z: number) => (z + MAP) * PPM;
  const rect = (b: Rect, pad = 0) => [X(b.x0 - pad), Z(b.z0 - pad), (b.x1 - b.x0 + pad * 2) * PPM, (b.z1 - b.z0 + pad * 2) * PPM] as const;
  g.fillStyle = THEME_GRASS.home;
  g.fillRect(0, 0, S, S);
  for (const p of PARCELS) { g.fillStyle = THEME_GRASS[p.theme]; g.fillRect(...rect(p.rect)); }
  // soft light and dark blotches over everything (they also blur the parcels' edges)
  for (let i = 0; i < 900; i++) {
    const x = r() * S, y = r() * S, rr = 24 + r() * 110;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    const light = r() < 0.5;
    gr.addColorStop(0, light ? 'rgba(170,210,96,0.26)' : 'rgba(50,110,36,0.24)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  // the pens: mown stripes
  for (const pen of PENS) {
    g.fillStyle = 'rgba(176,220,104,0.22)';
    for (let x = pen.rect.x0; x < pen.rect.x1; x += 2) if (Math.round(x) % 4 === 0) g.fillRect(X(x), Z(pen.rect.z0), 2 * PPM, (pen.rect.z1 - pen.rect.z0) * PPM);
  }
  // fields: tilled dirt with furrows, round every block of plots
  const bed = (b: Rect) => {
    g.fillStyle = '#7a5434';
    g.beginPath();
    g.roundRect(X(b.x0), Z(b.z0), (b.x1 - b.x0) * PPM, (b.z1 - b.z0) * PPM, 14);
    g.fill();
    g.strokeStyle = 'rgba(60,38,20,0.35)';
    g.lineWidth = 2.5;
    for (let z = b.z0 + 0.4; z < b.z1; z += 0.5) { g.beginPath(); g.moveTo(X(b.x0 + 0.3), Z(z)); g.lineTo(X(b.x1 - 0.3), Z(z)); g.stroke(); }
  };
  bed(FIELD);
  for (const p of PARCELS) {
    const ps = PLOTS.filter((q) => q.parcel === p.i);
    if (!ps.length) continue;
    bed({ x0: Math.min(...ps.map((q) => q.x)) - 1.45, x1: Math.max(...ps.map((q) => q.x)) + 1.45, z0: Math.min(...ps.map((q) => q.z)) - 1.45, z1: Math.max(...ps.map((q) => q.z)) + 1.45 });
  }
  // the orchards' rows: darker grass under the trees
  for (const t of TREE_SLOTS) {
    const gr = g.createRadialGradient(X(t.x), Z(t.z), 0, X(t.x), Z(t.z), 2.2 * PPM);
    gr.addColorStop(0, 'rgba(70,110,40,0.45)'); gr.addColorStop(1, 'rgba(70,110,40,0)');
    g.fillStyle = gr; g.fillRect(X(t.x - 2.2), Z(t.z - 2.2), 4.4 * PPM, 4.4 * PPM);
  }
  // building lots: gravel pads
  for (const l of LOTS) {
    g.fillStyle = '#b8a27a';
    g.beginPath(); g.roundRect(X(l.x - LOT_HALF), Z(l.z - LOT_HALF), LOT_HALF * 2 * PPM, (LOT_HALF * 2 + 1.6) * PPM, 16); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.08)';
    for (let k = 0; k < 160; k++) g.fillRect(X(l.x - LOT_HALF + r() * LOT_HALF * 2), Z(l.z - LOT_HALF + r() * (LOT_HALF * 2 + 1.6)), 2, 2);
  }
  // the hen yard: scratched earth
  g.fillStyle = 'rgba(160,130,80,0.55)';
  g.beginPath(); g.roundRect(...rect(HEN_YARD, -0.3), 30); g.fill();
  // water's muddy banks
  const bank = (x: number, z: number, rr: number) => {
    const pg = g.createRadialGradient(X(x), Z(z), rr * PPM * 0.8, X(x), Z(z), (rr + 1.4) * PPM);
    pg.addColorStop(0, '#8a7448'); pg.addColorStop(1, 'rgba(138,116,72,0)');
    g.fillStyle = pg; g.fillRect(X(x - rr - 2), Z(z - rr - 2), (rr + 2) * 2 * PPM, (rr + 2) * 2 * PPM);
  };
  bank(POND.x, POND.z, POND.r);
  for (const w of WATERS) {
    if (w.kind === 'circle') bank(w.c.x, w.c.z, w.c.r);
    else { g.fillStyle = '#8a7448'; g.fillRect(...rect(w.r, 0.6)); }
  }
  // speckles
  for (let i = 0; i < 26000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,200,0.07)' : 'rgba(0,40,0,0.08)'; g.fillRect(r() * S, r() * S, 2, 2); }
  return c;
}

/** A canvas texture for the stall's awning (red and white stripes). */
function awningTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff4e2' : '#d8402e'; g.fillRect(i * 32, 0, 32, 64); }
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 52, 256, 12);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function signTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#7a4a26'; g.beginPath(); g.roundRect(4, 4, 504, 120, 22); g.fill();
  g.strokeStyle = '#4a2a12'; g.lineWidth = 8; g.stroke();
  g.fillStyle = '#fff2c8'; g.font = '800 72px "Fredoka", "Nunito", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 68, 470);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A fence of the pack's fence piece stretched from one point to another. */
function fence(st: StaticBatch, x0: number, z0: number, x1: number, z1: number, h = 1): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 0.3) return;
  const n = Math.max(1, Math.round(len / 5.9));
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    st.add('fb:Fence', x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, Math.atan2(-(z1 - z0), x1 - x0), [len / n / 5.89, h, 1]);
  }
}

/** Every pen's fence, its gate left open with a post each side. */
function penFences(st: StaticBatch): void {
  for (const pen of PENS) {
    const r = pen.rect, g = pen.gate;
    const side = (s: 'w' | 'e' | 'n' | 's', a0: number, a1: number, fix: number, horiz: boolean) => {
      const segs: [number, number][] = g.side === s ? [[a0, g.a], [g.b, a1]] : [[a0, a1]];
      for (const [a, b] of segs) horiz ? fence(st, a, fix, b, fix) : fence(st, fix, a, fix, b);
      if (g.side === s) for (const v of [g.a, g.b]) st.addGeometry(colorBox(0.24, 1.5, 0.24, 0x6a4024, horiz ? v : fix, 0.75, horiz ? fix : v));
    };
    side('n', r.x0, r.x1, r.z0, true);
    side('s', r.x0, r.x1, r.z1, true);
    side('w', r.z0, r.z1, r.x0, false);
    side('e', r.z0, r.z1, r.x1, false);
  }
}

const TREES_OF: Partial<Record<ParcelTheme | 'home', string[]>> = {
  home: ['nt:CommonTree_1', 'nt:CommonTree_2', 'nt:CommonTree_3'],
  meadow: ['nt:CommonTree_1', 'nt:CommonTree_2', 'nt:Bush_1'],
  stream: ['nt:Willow_1', 'nt:Willow_2', 'nt:CommonTree_3'],
  flowers: ['nt:BirchTree_1', 'nt:BushBerries_1', 'nt:Bush_2'],
  orchard: ['nt:CommonTree_2', 'nt:Bush_1'],
  lake: ['nt:Willow_2', 'nt:Willow_4', 'nt:CommonTree_1'],
  forest: ['nt:CommonTree_1', 'nt:CommonTree_2', 'nt:CommonTree_3', 'nt:PineTree_2'],
  hill: ['nt:PineTree_1', 'nt:CommonTree_4', 'nt:Bush_2'],
  birches: ['nt:BirchTree_1', 'nt:BirchTree_2', 'nt:BirchTree_3'],
  rocks: ['nt:CommonTree_Dead_1', 'nt:PineTree_4', 'nt:BirchTree_Dead_2'],
  pines: ['nt:PineTree_1', 'nt:PineTree_2', 'nt:PineTree_3', 'nt:PineTree_5'],
  autumn: ['nt:CommonTree_Autumn_1', 'nt:CommonTree_Autumn_2'],
  riverside: ['nt:Willow_1', 'nt:Willow_4', 'nt:CommonTree_5'],
};
const DENSE: Partial<Record<ParcelTheme, number>> = { forest: 26, pines: 26, birches: 22, autumn: 20, rocks: 12, flowers: 10, orchard: 10 };

/** Whether a spot is clear of the farm's working places (scenery only goes where nobody works). */
function clear(x: number, z: number, m: number): boolean {
  if (inRect({ x, z }, FIELD, m + 0.5)) return false;
  for (const p of PLOTS) if (Math.abs(p.x - x) < 1.3 + m && Math.abs(p.z - z) < 1.3 + m) return false;
  for (const t of TREE_SLOTS) if (Math.hypot(t.x - x, t.z - z) < 2.2 + m) return false;
  for (const l of LOTS) if (Math.abs(l.x - x) < LOT_HALF + 0.8 + m && z > l.z - LOT_HALF - 0.8 - m && z < l.z + LOT_HALF + 3.6 + m) return false;
  for (const d of DECOR_SLOTS) if (Math.hypot(d.x - x, d.z - z) < 1.8 + m) return false;
  for (const pen of PENS) if (inRect({ x, z }, pen.rect, 1.2 + m) || Math.hypot(pen.feeder.x - x, pen.feeder.z - z) < 2.2 + m) return false;
  for (const g of LAND_GATES) if (Math.hypot(g.x - x, g.z - z) < 4.2 + m) return false;
  for (const w of WATERS) {
    if (w.kind === 'circle' && Math.hypot(w.c.x - x, w.c.z - z) < w.c.r + 0.6 + m) return false;
    if (w.kind === 'rect' && inRect({ x, z }, w.r, 0.4 + m)) return false;
  }
  for (const b of BRIDGES) if (Math.hypot(b.x - x, b.z - z) < 3.5 + m) return false;
  for (const h of HILLS) if (Math.hypot(h.x - x, h.z - z) < h.r + m) return false;
  for (let k = 0; k < BASE_SOLIDS; k++) { const c = SOLID_CIRCLES[k]; if (Math.hypot(c.x - x, c.z - z) < c.r + 0.3 + m) return false; }
  return true;
}

/** Scenery placed with the trees: kept out of the farmer's way (solid). */
export const SCENERY_SOLIDS: { x: number; z: number; r: number }[] = [];
/** The layout's own solids (the scenery's trees join them once, after the first build). */
const BASE_SOLIDS = SOLID_CIRCLES.length;

function parcelScenery(st: StaticBatch, r: () => number, grass: Tufts): void {
  for (const p of PARCELS) {
    const trees = TREES_OF[p.theme] ?? TREES_OF.home!;
    const n = DENSE[p.theme] ?? 8;
    const R = p.rect;
    // trees along the parcel's edges (fewer on its south side: the camera looks north over it)
    let placedN = 0;
    for (let k = 0; k < n * 6 && placedN < n; k++) {
      const side = Math.floor(r() * 7);
      const t = 1.2 + r() * (CELL - 2.4), inset = 0.9 + r() * 2.2;
      const x = side === 0 || side === 4 ? R.x0 + inset : side === 1 || side === 5 ? R.x1 - inset : R.x0 + t;
      const z = side === 0 || side === 1 || side === 4 || side === 5 ? R.z0 + t : side === 6 ? R.z1 - inset : R.z0 + inset;
      if (!clear(x, z, 0.6)) continue;
      const name = trees[Math.floor(r() * trees.length)];
      const big = !name.includes('Bush');
      st.add(name, x, 0, z, r() * Math.PI * 2, big ? 1.5 + r() * 0.7 : 1 + r() * 0.3);
      if (big) SCENERY_SOLIDS.push({ x, z, r: 0.55 });
      placedN++;
    }
    // tufts, flowers and rocks inside
    const tufts = p.theme === 'flowers' ? 70 : p.theme === 'meadow' ? 50 : 34;
    for (let k = 0; k < tufts; k++) {
      const x = R.x0 + 1 + r() * (CELL - 2), z = R.z0 + 1 + r() * (CELL - 2);
      if (!clear(x, z, -0.4)) continue;
      const flower = p.theme === 'flowers' ? r() < 0.7 : p.theme === 'meadow' ? r() < 0.35 : r() < 0.12;
      const rock = p.theme === 'rocks' ? r() < 0.5 : r() < 0.08;
      const name = rock ? ['nt:Rock_1', 'nt:Rock_2', 'nt:Rock_3', 'nt:Rock_5', 'nt:Rock_Moss_2'][Math.floor(r() * 5)] : flower ? 'nt:Flowers' : r() < 0.5 ? 'nt:Grass_Short' : 'nt:Grass';
      grass.add(name, x, 0, z, r() * 6, rock && p.theme === 'rocks' ? 1.4 + r() * 1.4 : 0.7 + r() * 0.5);
    }
    if (p.theme === 'autumn') for (const [dx, dz, a] of [[6, 7, 0.3], [-8, 2, 1.4]]) if (clear(p.c.x + dx, p.c.z + dz, 0)) st.add('nt:WoodLog_Moss', p.c.x + dx, 0, p.c.z + dz, a, 1.1);
    if (p.theme === 'rocks') for (const c of SOLID_CIRCLES.slice(0, BASE_SOLIDS)) if (inRect(c, R)) st.add('nt:Rock_6', c.x, -0.1, c.z, r() * 6, c.r * 2.1);
    if (p.theme === 'forest' || p.theme === 'pines') for (const [dx, dz] of [[7.5, 7.5], [-7.8, 7.2]]) if (clear(p.c.x + dx, p.c.z + dz, 0)) st.add('nt:TreeStump_Moss', p.c.x + dx, 0, p.c.z + dz, r() * 6, 1.2);
  }
  // the hill: a grassy mound with rocks and a pine on top
  for (const h of HILLS) {
    const g = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
    g.scale(h.r, h.h, h.r);
    st.addGeometry(colored(g, 0x76b04a, h.x, 0, h.z));
    st.add('nt:PineTree_3', h.x + 0.6, h.h - 0.4, h.z - 0.4, 0.4, 1.7);
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; st.add(['nt:Rock_Moss_2', 'nt:Rock_3', 'nt:Grass_2'][k % 3], h.x + Math.cos(a) * h.r * 0.75, 0.2, h.z + Math.sin(a) * h.r * 0.75, a, 1.1); }
  }
  // the stream's bridge: planks between two rails
  for (const b of BRIDGES) {
    const len = b.w + 1.4;
    for (let k = 0; k < 9; k++) st.addGeometry(colorBox(len, 0.12, 0.26, k % 2 ? 0xa0703c : 0x8a5a30, b.x, 0.32, b.z - 1.1 + k * 0.275));
    for (const s of [-1, 1]) {
      st.addGeometry(colorBox(len, 0.12, 0.12, 0x6a4024, b.x, 1.0, b.z + s * 1.2));
      for (const dx of [-len / 2 + 0.1, 0, len / 2 - 0.1]) st.addGeometry(colorBox(0.14, 0.9, 0.14, 0x6a4024, b.x + dx, 0.6, b.z + s * 1.2));
    }
  }
  // reeds and rocks along the water
  for (const w of WATERS) {
    if (w.kind === 'circle') {
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2 + r() * 0.2, rr = w.c.r + 0.15 + r() * 0.4;
        st.add(['nt:Rock_1', 'nt:Rock_Moss_2', 'nt:Grass_2', 'nt:Grass_2', 'nt:Plant_1'][Math.floor(r() * 5)], w.c.x + Math.cos(a) * rr, 0, w.c.z + Math.sin(a) * rr, r() * 6, 0.8 + r() * 0.6);
      }
    } else {
      const R = w.r, long = R.x1 - R.x0 > R.z1 - R.z0;
      const L = long ? R.x1 - R.x0 : R.z1 - R.z0;
      for (let k = 0; k < L / 1.6; k++) {
        const t = r() * L;
        for (const s of [0, 1]) {
          const x = long ? R.x0 + t : s ? R.x1 + 0.3 : R.x0 - 0.3, z = long ? (s ? R.z1 + 0.3 : R.z0 - 0.3) : R.z0 + t;
          if (Math.abs(x) > MAP - 0.5 || Math.abs(z) > MAP - 0.5 || BRIDGES.some((b) => Math.hypot(b.x - x, b.z - z) < 2.4)) continue;
          if (r() < 0.5) st.add(r() < 0.75 ? 'nt:Grass_2' : 'nt:Rock_Moss_2', x, 0, z, r() * 6, 0.8 + r() * 0.5);
        }
      }
    }
  }
}

/** The far country: hex tiles from the map's edge out to where the cameras stop seeing. */
function hexBackdrop(parent: THREE.Object3D): void {
  const st = new StaticBatch();
  const S = 7.2, W = S, rowH = S * 1.15 * 0.75;
  const r = rnd(91);
  const noise = (x: number, z: number) => Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.06 - 0.4) + Math.sin((x + z) * 0.035) * 0.6;
  for (let row = -18; row <= 18; row++) {
    const z = row * rowH;
    for (let col = -18; col <= 18; col++) {
      const x = col * W + (row & 1 ? W / 2 : 0);
      const d = Math.max(Math.abs(x), Math.abs(z));
      if (d < MAP + 4.2 || Math.hypot(x, z) > 150) continue;
      // no camera (play, the map view, the moves between them, the menu) ever sees past this
      // trapezoid; the tiles beyond it would only cost frame time
      // and no play camera, turned any way and drawn back as far as it goes, past this ring round
      // the land its focus keeps to
      const ring = Math.hypot(Math.max(0, Math.abs(x) - 34), Math.max(0, z - 37, -35 - z)) < 50;
      if (!ring && (z < -81 || z > 56 || Math.abs(x) > 110 - 0.6 * z)) continue;
      const n = noise(x, z) + (r() - 0.5) * 0.5;
      let tile: (typeof HEX_TILES)[number] = 'grass';
      const far = d > MAP + 16;
      if (z > MAP + 6 && x > -50 && x < 70) tile = d > MAP + 22 ? (r() < 0.1 ? 'water-island' : r() < 0.18 ? 'water-rocks' : 'water') : r() < 0.35 ? 'sand' : 'grass';
      else if (z < -MAP - 8) tile = far ? (n > 0.2 ? 'stone-mountain' : 'stone-hill') : n > 0.3 ? 'stone-hill' : 'grass-hill';
      else if (x < -MAP - 4) tile = n > -0.3 ? 'grass-forest' : far ? 'grass-hill' : 'grass';
      else if (x > MAP + 4) tile = n > 0.4 ? 'grass-hill' : n < -0.5 ? 'grass-forest' : r() < 0.08 ? 'dirt' : 'grass';
      else tile = n > 0.6 ? 'grass-forest' : 'grass';
      st.add('hx:' + tile, x, -1.48, z, Math.floor(r() * 6) * (Math.PI / 3), S);
    }
  }
  for (const mesh of st.buildChunks(parent, 36, { shadows: false })) mesh.receiveShadow = false;
}

/**
 * The tufts, flowers and small rocks on the grass, by 16 m square of the map; none grows on a path,
 * and a square is built again when a path covers or uncovers one of them.
 */
class Tufts {
  private squares = new Map<string, { spots: [string, number, number, number, number][]; meshes: THREE.Mesh[] }>();
  constructor(private readonly root: THREE.Object3D, private readonly cells: Uint8Array) {}
  private static key(x: number, z: number): string { return Math.floor(x / 16) + ',' + Math.floor(z / 16); }
  add(name: string, x: number, _y: number, z: number, rot: number, scale: number): this {
    const k = Tufts.key(x, z);
    (this.squares.get(k) ?? this.squares.set(k, { spots: [], meshes: [] }).get(k)!).spots.push([name, x, z, rot, scale]);
    return this;
  }
  private onPath(x: number, z: number): boolean {
    for (const dz of [-0.5, 0, 0.5]) for (const dx of [-0.5, 0, 0.5]) { const i = cellAt(x + dx, z + dz); if (i >= 0 && this.cells[i]) return true; }
    return false;
  }
  private build(k: string): void {
    const sq = this.squares.get(k);
    if (!sq) return;
    for (const m of sq.meshes) { m.removeFromParent(); m.geometry.dispose(); }
    const st = new StaticBatch();
    for (const [name, x, z, rot, scale] of sq.spots) if (!this.onPath(x, z)) st.add(name, x, 0, z, rot, scale);
    sq.meshes = st.buildChunks(this.root, 16);
  }
  buildAll(): void { for (const k of this.squares.keys()) this.build(k); }
  /** Builds again the squares round cells that changed. */
  refresh(changed: number[]): void {
    const keys = new Set<string>();
    for (const i of changed) for (const d of [-0.6, 0.6]) for (const e of [-0.6, 0.6]) keys.add(Tufts.key(cellX(i) + d, cellZ(i) + e));
    for (const k of keys) this.build(k);
  }
}

/** Builds the whole map under `parent`. `marketLabel`: the stall's sign (MARKET / PAZAR). */
export function buildFarm(parent: THREE.Object3D, marketLabel: string, paths: Uint8Array = defaultPaths()): FarmWorld {
  const root = new THREE.Group();
  parent.add(root);
  const r = rnd(11);
  SCENERY_SOLIDS.length = 0;

  // the ground: the painted map; under it and round it the far country's grass
  const painted = new Ground(paths);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(MAP * 2, MAP * 2), new THREE.MeshLambertMaterial({ map: painted.tex }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), matte(0x5e9a3c));
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.6;
  root.add(outer);
  hexBackdrop(root);

  const st = new StaticBatch();
  const tufts = new Tufts(root, paths);
  // the home farm: the barn (storage), the silo, the hen house, the well, the old windmill
  st.add('fb:Barn', BARN.x, 0, BARN.z, 0);
  st.add('fb:Silo', SILO.x, 0, SILO.z, 0);
  st.add('fb:ChickenCoop', COOP.x, 0, COOP.z, 0, 1.6);
  st.add('fb:Well', WELL.x, 0, WELL.z, 0, 1.15);
  st.add('fb:WaterTower', WATER_TOWER.x, 0, WATER_TOWER.z, 0.2, 0.9);
  // the hen yard's fence on its far sides
  fence(st, HEN_YARD.x0, HEN_YARD.z0 - 0.3, HEN_YARD.x1 + 0.3, HEN_YARD.z0 - 0.3, 0.8);
  fence(st, HEN_YARD.x1 + 0.3, HEN_YARD.z0 - 0.3, HEN_YARD.x1 + 0.3, HEN_YARD.z1, 0.8);
  penFences(st);
  // the troughs (the pens' and the hens')
  const tg = troughGeometry();
  const trough = (x: number, z: number, rot = 0) => {
    const g = tg.clone();
    g.rotateY(rot);
    g.translate(x, 0, z);
    st.addGeometry(g);
  };
  for (const pen of PENS) trough(pen.trough.x, pen.trough.z);
  trough(COOP_TROUGH.x, COOP_TROUGH.z, Math.PI / 2);
  // hay bales at the silo's foot
  for (const [dx, dz, y, rot] of [[-1.2, 0.5, 0, 0.2], [0.1, 0.8, 0, -0.1], [1.3, 0.4, 0, 0.3], [-0.5, 0.6, 0.46, 0.05]]) {
    st.addGeometry(colorBox(1.0, 0.46, 0.66, 0xe2bf55, SILO.x + dx - 2.6, 0.23 + y, SILO.z + dz + 1.6, rot));
    st.addGeometry(colorBox(1.02, 0.06, 0.68, 0xb08a32, SILO.x + dx - 2.6, 0.12 + y, SILO.z + dz + 1.6, rot));
  }
  // the market stall: a counter, posts, crates of produce; the awning and the sign are textured
  const sx = STALL.x, sz = STALL.z;
  st.addGeometry(colorBox(3.6, 0.95, 1.2, 0x8a5a30, sx, 0.475, sz));
  st.addGeometry(colorBox(3.8, 0.08, 1.4, 0xb07a44, sx, 0.97, sz));
  for (const dx of [-1.8, 1.8]) for (const dz of [-0.6, 0.6]) st.addGeometry(colorBox(0.14, 2.6, 0.14, 0x6a4024, sx + dx, 1.3, sz + dz));
  for (const [dx, col] of [[-1.15, 0xff8c2a], [-0.05, 0xf2c94c], [1.05, 0xd94c2e]] as [number, number][]) {
    st.addGeometry(colorBox(0.8, 0.28, 0.6, 0xb78a52, sx + dx, 1.15, sz - 0.1));
    st.addGeometry(colorBox(0.66, 0.12, 0.46, col, sx + dx, 1.33, sz - 0.1));
  }
  st.addGeometry(colorBox(0.7, 0.5, 0.6, 0xa0703c, sx + 2.6, 0.25, sz - 0.6, 0.3));
  st.addGeometry(colorBox(0.7, 0.5, 0.6, 0xa0703c, sx - 2.5, 0.25, sz - 0.4, -0.2));
  // the tractor by the field, a few trees and bushes in the home farm's corners
  st.add('ck:tractor', TRACTOR.x, 0, TRACTOR.z, -0.35, 2.4);
  for (const [x, z, k] of [[-18.2, -18.4, 0], [-18.4, 18.2, 1], [2.6, 18.6, 2], [-6.6, -18.4, 1], [18.6, 18.4, 0]] as [number, number, number][]) {
    st.add(TREES_OF.home![k], x, 0, z, r() * Math.PI * 2, 1.8 + r() * 0.4);
    SCENERY_SOLIDS.push({ x, z, r: 0.55 });
  }
  for (const { x, z } of HOME_BUSHES) st.add(r() < 0.5 ? 'nt:Bush_1' : 'nt:BushBerries_1', x, 0, z, r() * 6, 0.9 + r() * 0.3);
  // the pond's rim: a closed ring of flat stones, mossy here and there, reeds in a few clumps outside
  const RIM = 34;
  for (let k = 0; k < RIM; k++) {
    const a = (k / RIM) * Math.PI * 2 + (r() - 0.5) * 0.05, rr = POND.r + 0.25 + r() * 0.08, s = 1.35 + r() * 0.3;
    const name = ['nt:Rock_1', 'nt:Rock_2', 'nt:Rock_3', 'nt:Rock_1', 'nt:Rock_Moss_2'][Math.floor(r() * 5)];
    st.add(name, POND.x + Math.cos(a) * rr, -0.06, POND.z + Math.sin(a) * rr, -a + (r() - 0.5) * 0.5, [s * 1.3, s * 0.5, s]);
  }
  for (const a0 of [0.5, 2.3, 4.1, 5.4]) for (let k = 0; k < 3; k++) {
    const a = a0 + (r() - 0.5) * 0.35, rr = POND.r + 0.75 + r() * 0.35;
    st.add(k ? 'nt:Grass_2' : 'nt:Plant_1', POND.x + Math.cos(a) * rr, 0, POND.z + Math.sin(a) * rr, r() * 6, 0.8 + r() * 0.4);
  }
  // tufts and flowers where nobody walks at home
  for (let k = 0; k < 120; k++) {
    const x = HOME.x0 + 1 + r() * 38, z = HOME.z0 + 1 + r() * 38;
    if (!clear(x, z, -0.3) || inRect({ x, z }, { x0: -4.6, x1: 4.6, z0: -16.4, z1: -7.4 }) || (Math.abs(x) < 2.4 && z > -8 && z < 10) || inRect({ x, z }, HEN_YARD, 0.5)
      || Math.hypot(x - POND.x, z - POND.z) < POND.r + 0.8 || inRect({ x, z }, { x0: -5, x1: 4, z0: 8, z1: 14 })) continue;
    tufts.add(r() < 0.65 ? (r() < 0.5 ? 'nt:Grass_Short' : 'nt:Grass') : 'nt:Flowers', x, 0, z, r() * 6, 0.7 + r() * 0.5);
  }
  parcelScenery(st, r, tufts);
  st.buildChunks(root, 16);
  tufts.buildAll();

  // the windmill by the barn, its sails turned in the wind
  const WM = WINDMILL;
  const wm = new StaticBatch().add('fb:Windmill', WM.x, 0, WM.z, WM.rot, 0.8);
  wm.build(root);
  const pv = bladesPivot('Windmill');
  const blades = new THREE.Mesh(partGeometry('fb:Windmill/blades'), flat());
  blades.castShadow = true;
  const holder = new THREE.Group();
  holder.position.set(WM.x, 0, WM.z);
  holder.rotation.y = WM.rot;
  holder.scale.setScalar(0.8);
  blades.position.copy(pv.pos);
  holder.add(blades);
  root.add(holder);

  // the water: the pond, the lake, the stream and the river in one mesh
  const wg: THREE.BufferGeometry[] = [];
  const circle = (x: number, z: number, rr: number) => { const g = new THREE.CircleGeometry(rr, 40); g.rotateX(-Math.PI / 2); g.translate(x, 0.04, z); wg.push(g.toNonIndexed()); };
  circle(POND.x, POND.z, POND.r);
  for (const w of WATERS) {
    if (w.kind === 'circle') circle(w.c.x, w.c.z, w.c.r);
    else {
      const R = { x0: Math.max(-MAP, w.r.x0), x1: Math.min(MAP, w.r.x1), z0: Math.max(-MAP, w.r.z0), z1: Math.min(MAP, w.r.z1) };
      const g = new THREE.PlaneGeometry(R.x1 - R.x0, R.z1 - R.z0); g.rotateX(-Math.PI / 2); g.translate((R.x0 + R.x1) / 2, 0.04, (R.z0 + R.z1) / 2); wg.push(g.toNonIndexed());
    }
  }
  for (const g of wg) { g.deleteAttribute('uv'); }
  const waterGeo = wg.length > 1 ? mergeAll(wg) : wg[0];
  const water = new THREE.Mesh(waterGeo, new THREE.MeshPhongMaterial({ color: 0x4aa3c8, shininess: 90, specular: 0xbfe8ff, transparent: true, opacity: 0.9 }));
  water.receiveShadow = true;
  root.add(water);
  const lilies = new StaticBatch();
  for (const [dx, dz, s] of [[-1, 0.6, 0.8], [0.9, -0.8, 0.6], [1.3, 1.1, 0.7], [-0.4, -1.5, 0.5]]) lilies.add('nt:Lilypad', POND.x + dx, 0.03, POND.z + dz, r() * 6, s);
  for (const w of WATERS) if (w.kind === 'circle') for (let k = 0; k < 6; k++) lilies.add('nt:Lilypad', w.c.x + (r() - 0.5) * w.c.r * 1.2, 0.03, w.c.z + (r() - 0.5) * w.c.r * 1.2, r() * 6, 0.5 + r() * 0.4);
  lilies.build(root, { shadows: false });

  // the stall's awning and sign
  const aw = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.9), new THREE.MeshLambertMaterial({ map: awningTexture(), side: THREE.DoubleSide, transparent: true }));
  aw.position.set(sx, 2.75, sz - 0.1);
  aw.rotation.x = -Math.PI / 2 + 0.38;
  aw.castShadow = true;
  root.add(aw);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshLambertMaterial({ map: signTexture(marketLabel), transparent: true }));
  sign.position.set(sx, 3.25, sz - 0.95);
  sign.rotation.x = -0.12;
  root.add(sign);

  // the troughs' contents
  const fills: THREE.Mesh[] = [];
  const fill = (x: number, z: number, rot: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1, 1.86), matte(0xe2bf55, { flat: true }));
    m.position.set(x, 0.12, z);
    m.rotation.y = rot;
    root.add(m);
    fills.push(m);
  };
  for (const pen of PENS) fill(pen.trough.x, pen.trough.z, 0);
  fill(COOP_TROUGH.x, COOP_TROUGH.z, Math.PI / 2);

  // the trees are solid for the farmer (the same trees every build: added once)
  if (SOLID_CIRCLES.length === BASE_SOLIDS) SOLID_CIRCLES.push(...SCENERY_SOLIDS);
  const clouds = new CloudCover(root);
  const repaintPaths = (changed: number[], renderer: THREE.WebGLRenderer | null) => { painted.update(changed, renderer); tufts.refresh(changed); };
  return { root, blades, bladesAxis: pv.axis, fills, water, stallTop: [aw, sign], clouds, repaintPaths };
}

function mergeAll(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const st = new StaticBatch();
  for (const g of list) {
    const col = new Float32Array(g.attributes.position.count * 3).fill(1);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    st.addGeometry(g);
  }
  const m = st.merge()!;
  m.deleteAttribute('color');
  m.computeVertexNormals();
  return m;
}

/** Sets a trough's fill height from its level (0..1). */
export function setFill(m: THREE.Mesh, level: number): void {
  const h = 0.02 + Math.max(0, Math.min(1, level)) * 0.34;
  m.scale.y = h;
  m.position.y = 0.12 + h / 2;
  m.visible = level > 0.01;
}

// ------------------------------------------------------------------ the clouds over land not owned

const PUFFS = 36;

/**
 * Clouds and a low mist over every parcel the farm does not own: one instanced mesh of puffs and
 * one of mist slabs. A parcel bought has its clouds roll away (they spread out, rise and shrink).
 */
export class CloudCover {
  private puffs: THREE.InstancedMesh;
  private mist: THREE.InstancedMesh;
  private base: { x: number; y: number; z: number; s: number; p: number }[] = [];
  /** Per parcel: 1 covered, 0 clear; animates down after a purchase. */
  private cover: number[] = PARCELS.map(() => 1);
  private going: boolean[] = PARCELS.map(() => false);
  private time = 0;
  /** Where the camera looks, on the ground (a unit vector; north at first). */
  private fx = 0;
  private fz = -1;

  constructor(parent: THREE.Object3D) {
    const r = rnd(5);
    const geo = new THREE.IcosahedronGeometry(1, 1);
    this.puffs = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8a96a8, flatShading: true }), PARCELS.length * PUFFS);
    this.puffs.frustumCulled = false;
    this.puffs.castShadow = false;
    this.mist = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xeef4fa, transparent: true, opacity: 0.62, depthWrite: false }), PARCELS.length);
    this.mist.frustumCulled = false;
    this.mist.renderOrder = 3;
    for (const p of PARCELS) {
      for (let k = 0; k < PUFFS; k++) {
        // half along the edges (they hide the mist's sides), half over the middle; a low blanket
        // that the camera sees over, so the farmer at the edge of the land stays in sight
        let x = p.rect.x0 + 1.5 + r() * (CELL - 3), z = p.rect.z0 + 1.5 + r() * (CELL - 3);
        if (k % 2 === 0) {
          const side = Math.floor(r() * 4), a = r() * (CELL - 2) + 1;
          x = side < 2 ? p.rect.x0 + a : side === 2 ? p.rect.x0 + 1.4 : p.rect.x1 - 1.4;
          z = side < 2 ? (side === 0 ? p.rect.z0 + 1.4 : p.rect.z1 - 1.4) : p.rect.z0 + a;
        }
        this.base.push({ x, y: 0.9 + r() * 1.9, z, s: 1.5 + r() * 1.7, p: r() * Math.PI * 2 });
      }
    }
    parent.add(this.puffs, this.mist);
    this.update(0);
  }

  /** Covers exactly the parcels not owned (no animation). */
  set(owned: boolean[]): void {
    PARCELS.forEach((_, i) => { this.cover[i] = owned[i] ? 0 : 1; this.going[i] = false; });
    this.update(0);
  }

  /** Rolls the clouds away from a parcel just bought. */
  reveal(i: number): void { this.going[i] = true; }

  isCovered(i: number): boolean { return this.cover[i] > 0.5; }

  /** The way the camera looks over the ground (x, z; any length). */
  setView(x: number, z: number): void {
    const l = Math.hypot(x, z) || 1;
    this.fx = x / l; this.fz = z / l;
  }

  update(dt: number): void {
    this.time += dt;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
    let n = 0;
    const fx = this.fx, fz = this.fz;
    PARCELS.forEach((p, i) => {
      if (this.going[i]) { this.cover[i] = Math.max(0, this.cover[i] - dt / 1.8); if (this.cover[i] <= 0) this.going[i] = false; }
      const k = this.cover[i];
      const out = 1 - k;
      const far = Math.max(p.rect.x0 * fx, p.rect.x1 * fx) + Math.max(p.rect.z0 * fz, p.rect.z1 * fz);
      for (let j = 0; j < PUFFS; j++) {
        const b = this.base[i * PUFFS + j];
        if (k <= 0.001) continue;
        const dx = b.x - p.c.x, dz = b.z - p.c.z, d = Math.hypot(dx, dz) || 1;
        const drift = Math.sin(this.time * 0.4 + b.p) * 0.5;
        // puffs near the parcel's far side (as the camera looks) stay low, so a farmer on the land
        // beyond it is never hidden behind them
        let y = b.y, bs = b.s;
        const cap = 0.8 + (far - (b.x * fx + b.z * fz)) * 0.75;
        if (y + bs * 0.72 > cap) { y = Math.max(0.4, Math.min(y, cap * 0.45)); bs = Math.max(0.9, (cap - y) / 0.72); }
        v.set(b.x + (dx / d) * out * 14 + drift, y + Math.sin(this.time * 0.6 + b.p) * 0.25 + out * 6, b.z + (dz / d) * out * 14);
        const sc = bs * (0.15 + 0.85 * k) * (1 + Math.sin(this.time * 0.8 + b.p) * 0.04);
        s.set(sc, sc * 0.72, sc);
        this.puffs.setMatrixAt(n++, m.compose(v, q.identity(), s));
      }
    });
    this.puffs.count = n;
    this.puffs.instanceMatrix.needsUpdate = true;
    let mn = 0;
    PARCELS.forEach((p, i) => {
      const k = this.cover[i];
      if (k <= 0.001) return;
      v.set(p.c.x, 1.1 * k, p.c.z);
      s.set(CELL - 1.2, 2.2 * k, CELL - 1.2);
      this.mist.setMatrixAt(mn++, m.compose(v, q.identity(), s));
    });
    this.mist.count = mn;
    this.mist.instanceMatrix.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ the light of the day

export interface DayLight { hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight }

const SKY = [
  { t: 0, sky: 0xf2c39a, sun: 0xffb07a, i: 1.4, h: 1.2 },
  { t: 0.18, sky: 0xa9d8f0, sun: 0xfff0d8, i: 2.1, h: 1.6 },
  { t: 0.5, sky: 0x95cdf2, sun: 0xffffff, i: 2.3, h: 1.75 },
  { t: 0.8, sky: 0xb9d2e6, sun: 0xffe2b8, i: 2.0, h: 1.55 },
  { t: 0.93, sky: 0xf0a27c, sun: 0xff9a5c, i: 1.5, h: 1.25 },
  { t: 1, sky: 0x8a7ab0, sun: 0xff8a6a, i: 1.0, h: 1.0 },
];
const _a = new THREE.Color(), _b = new THREE.Color();

/**
 * The light at `t` (0 dawn … 1 dusk): the sun swings from east to west and climbs to noon, warm
 * and low at both ends; the sky and fog follow. The farm works in a long, bright late morning;
 * the evening only comes when the player ends the day.
 */
export function setDayLight(scene: THREE.Scene, l: DayLight, t: number, focus: THREE.Vector3): void {
  t = Math.max(0, Math.min(1, t));
  let k = 0;
  while (k < SKY.length - 2 && t > SKY[k + 1].t) k++;
  const a = SKY[k], b = SKY[k + 1], u = (t - a.t) / (b.t - a.t || 1);
  _a.setHex(a.sky).lerp(_b.setHex(b.sky), u);
  (scene.background as THREE.Color | null)?.copy(_a);
  scene.fog?.color.copy(_a);
  l.sun.color.setHex(a.sun).lerp(_b.setHex(b.sun), u);
  l.sun.intensity = a.i + (b.i - a.i) * u;
  l.hemi.intensity = a.h + (b.h - a.h) * u;
  l.hemi.color.copy(_a).lerp(_b.setHex(0xffffff), 0.55);
  const az = -1.2 + t * 2.4, el = 0.45 + Math.sin(t * Math.PI) * 0.6;
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), 0.55 * Math.cos(el)).normalize();
  l.sun.target.position.copy(focus);
  l.sun.position.copy(focus).addScaledVector(dir, 40);
}

/** The fog for a camera this far from what it looks at (the map view sees much further). */
export function setFogFor(scene: THREE.Scene, dist: number): void {
  const f = scene.fog as THREE.Fog | null;
  if (!f) return;
  f.near = Math.max(48, dist * 1.25);
  f.far = Math.max(120, dist * 3.4);
}
