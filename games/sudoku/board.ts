// The grid as the player sees it: the room, the board's frame, the cell shading, the box lines,
// the selection ring, the digits and pencil notes, and the pad (the 9 digit keys and the notes,
// erase and hint buttons). The Play scene and the menu's live backdrop (main.ts) draw through the
// same classes, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the grid under the HUD, the tools
// row and the 5 + 4 digit keys under it; landscape 1280 x 720 has the grid on the left and a side
// column with the clock, puzzle and mistake chips, the tools row and a 3 x 3 keypad on the right.
import Phaser from 'phaser';
import { TouchFace, burst, isLandscape, HUD_ROW2_Y } from '@core';
import { rowOf, colOf, boxOf } from './generator';

export const C = {
  cell: 0x1b1e3a, cellAlt: 0x20244a, peer: 0x2b3266, same: 0x45509c, sel: 0x6b4fd0, line: 0x6a73c4, thick: 0xd8dcff,
};
const DIGIT = '"Press Start 2P", monospace';

export interface Layout {
  land: boolean;
  /** Side of a cell, and the grid's top-left corner. */
  cell: number;
  x0: number;
  y0: number;
  /** Centre x of the side column (landscape) or the screen (portrait). */
  col: number;
  /** The clock, puzzle and mistake chips. */
  chipsY: number;
  /** The tools row (notes, erase, hint): centre line, button radius and spacing. */
  toolsY: number;
  toolR: number;
  toolDX: number;
  /** The digit keys' centres (1 to 9) and size. */
  keys: Array<{ x: number; y: number }>;
  keyW: number;
  keyH: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    // the side column stops above y 540, where the first round's key caps appear on desktops
    const col = 960, keyW = 124, keyH = 76;
    const keys = Array.from({ length: 9 }, (_, i) => ({ x: col + ((i % 3) - 1) * (keyW + 14), y: 294 + Math.floor(i / 3) * (keyH + 10) }));
    return { land: true, cell: 66, x0: 56, y0: 98, col, chipsY: 128, toolsY: 206, toolR: 40, toolDX: 138, keys, keyW, keyH };
  }
  const keyW = 124, keyH = 110, gap = 10;
  const keys = Array.from({ length: 9 }, (_, i) => {
    const d = i + 1, row = d <= 5 ? 0 : 1, idx = row === 0 ? d - 1 : d - 6, n = row === 0 ? 5 : 4;
    return { x: 360 - (n * keyW + (n - 1) * gap) / 2 + keyW / 2 + idx * (keyW + gap), y: 1062 + row * 122 };
  });
  return { land: false, cell: 78, x0: 9, y0: 168, col: 360, chipsY: HUD_ROW2_Y, toolsY: 940, toolR: 44, toolDX: 200, keys, keyW, keyH };
}

/** The room behind everything, painted once per orientation: a midnight gradient ruled like grid paper. */
function room(scene: Phaser.Scene, land: boolean): string {
  const key = `sdk-room-${land ? 'l' : 'p'}`;
  if (scene.textures.exists(key)) return key;
  const W = land ? 1280 : 720, H = land ? 720 : 1280;
  const tex = scene.textures.createCanvas(key, W, H)!;
  const c = tex.getContext();
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#141734'); bg.addColorStop(1, '#090a1c');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  const s = 40;
  for (let x = 0, k = 0; x < W; x += s, k++) { c.fillStyle = k % 3 ? 'rgba(106,115,196,0.05)' : 'rgba(216,220,255,0.06)'; c.fillRect(x, 0, k % 3 ? 1 : 2, H); }
  for (let y = 0, k = 0; y < H; y += s, k++) { c.fillStyle = k % 3 ? 'rgba(106,115,196,0.05)' : 'rgba(216,220,255,0.06)'; c.fillRect(0, y, W, k % 3 ? 1 : 2); }
  const glow = c.createRadialGradient(W * (land ? 0.27 : 0.5), H * (land ? 0.55 : 0.4), 20, W * (land ? 0.27 : 0.5), H * (land ? 0.55 : 0.4), land ? 560 : 640);
  glow.addColorStop(0, 'rgba(107,79,208,0.16)'); glow.addColorStop(1, 'rgba(107,79,208,0)');
  c.fillStyle = glow; c.fillRect(0, 0, W, H);
  tex.refresh();
  return key;
}

/** The board's frame: a dark slab with a soft violet glow and a lavender rim, sized to the grid. */
function frame(scene: Phaser.Scene, L: Layout): string {
  const key = `sdk-frame-${L.land ? 'l' : 'p'}`;
  if (scene.textures.exists(key)) return key;
  const m = L.land ? 14 : 8, pad = 30, side = L.cell * 9 + m * 2;
  const tex = scene.textures.createCanvas(key, side + pad * 2, side + pad * 2)!;
  const c = tex.getContext();
  const p = new Path2D();
  p.roundRect(pad, pad, side, side, L.land ? 18 : 10);
  c.save();
  c.shadowColor = 'rgba(107,79,208,0.55)'; c.shadowBlur = 26;
  c.fillStyle = '#0b0d22'; c.fill(p);
  c.restore();
  c.lineWidth = 3; c.strokeStyle = 'rgba(216,220,255,0.55)'; c.stroke(p);
  tex.refresh();
  return key;
}

/** A digit key's face (up, the selected digit's highlight, pressed), painted once per size. */
function keyFace(scene: Phaser.Scene, w: number, h: number, look: 'up' | 'hi' | 'down'): string {
  const key = `sdk-key-${w}x${h}-${look}`;
  if (scene.textures.exists(key)) return key;
  const pad = 6;
  const tex = scene.textures.createCanvas(key, w + pad * 2, h + pad * 2 + 6)!;
  const c = tex.getContext();
  const col = look === 'hi' ? [69, 80, 156] : [38, 43, 87];
  const dy = look === 'down' ? 4 : 0;
  const face = (y: number): Path2D => { const p = new Path2D(); p.roundRect(pad, pad + y, w, h, 14); return p; };
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fill(face(6));
  const g = c.createLinearGradient(0, pad + dy, 0, pad + dy + h);
  g.addColorStop(0, `rgb(${col.map((v) => Math.min(255, v + 34)).join(',')})`);
  g.addColorStop(0.6, `rgb(${col.join(',')})`);
  g.addColorStop(1, `rgb(${col.map((v) => Math.round(v * 0.75)).join(',')})`);
  c.fillStyle = g; c.fill(face(dy));
  if (look !== 'down') {
    c.save(); c.clip(face(dy));
    const gl = c.createLinearGradient(0, pad, 0, pad + h * 0.45);
    gl.addColorStop(0, 'rgba(255,255,255,0.18)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(0, pad, w + pad * 2, h * 0.45);
    c.restore();
  }
  c.lineWidth = 2.5; c.strokeStyle = look === 'hi' ? 'rgba(255,210,63,0.95)' : 'rgba(216,220,255,0.55)'; c.stroke(face(dy));
  tex.refresh();
  return key;
}

/** The tools' art, white on the touch face: a pencil (notes), an eraser and a light bulb (hint). */
function toolIcons(scene: Phaser.Scene): void {
  if (scene.textures.exists('sdk-pencil')) return;
  const make = (key: string, draw: (c: CanvasRenderingContext2D) => void): void => {
    const tex = scene.textures.createCanvas(key, 96, 96)!;
    const c = tex.getContext();
    c.fillStyle = '#ffffff'; c.strokeStyle = '#ffffff'; c.lineJoin = 'round'; c.lineCap = 'round';
    draw(c);
    tex.refresh();
  };
  make('sdk-pencil', (c) => {
    c.translate(48, 48); c.rotate(-Math.PI / 4);
    c.fillRect(-10, -34, 20, 46);
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(-10, -42, 20, 6);
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(-10, 16); c.lineTo(10, 16); c.lineTo(0, 38); c.closePath(); c.fill();
  });
  make('sdk-eraser', (c) => {
    c.translate(48, 50); c.rotate(-Math.PI / 6);
    c.beginPath(); c.roundRect(-30, -16, 60, 32, 7); c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.fillRect(-6, -18, 4, 36);
    c.globalCompositeOperation = 'source-over';
    c.rotate(Math.PI / 6);
    c.lineWidth = 5; c.beginPath(); c.moveTo(-36, 32); c.lineTo(30, 32); c.stroke();
  });
  make('sdk-bulb', (c) => {
    c.beginPath(); c.arc(48, 40, 22, 0, Math.PI * 2); c.fill();
    c.fillRect(37, 52, 22, 14);
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(39, 69, 18, 5); c.fillRect(41, 77, 14, 5);
    c.lineWidth = 6; c.beginPath();
    c.moveTo(48, 2); c.lineTo(48, 10); c.moveTo(14, 16); c.lineTo(20, 22); c.moveTo(82, 16); c.lineTo(76, 22); c.stroke();
  });
}

/** What the board shows: the grid, which cells are given or hinted, the notes and the selection. */
export interface GridState {
  grid: number[];
  given: boolean[];
  hinted: boolean[];
  notes: number[];
  sel: number;
}

/** The grid: frame, cells, lines, selection ring, digits and notes. */
export class SudokuView {
  readonly L: Layout;
  readonly cellBg: Phaser.GameObjects.Graphics;
  readonly selBox: Phaser.GameObjects.Rectangle;
  readonly digits: Phaser.GameObjects.Text[] = [];
  readonly noteTexts: Phaser.GameObjects.Text[] = [];
  /** Everything of the grid (not the room), for showing and hiding it. */
  readonly parts: Phaser.GameObjects.GameObject[] = [];

  /** `base` lifts every depth (the menu draws the grid under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0) {
    this.L = L;
    const { cell, x0, y0 } = L, k = this.k;
    scene.add.image(0, 0, room(scene, L.land)).setOrigin(0).setDepth(base - 3);
    const fr = scene.add.image(x0 + cell * 4.5, y0 + cell * 4.5, frame(scene, L)).setDepth(base - 2);
    this.cellBg = scene.add.graphics().setDepth(base + 1);
    const lines = scene.add.graphics().setDepth(base + 3);
    for (let i = 0; i <= 9; i++) {
      const thick = i % 3 === 0;
      lines.lineStyle(thick ? 5 * k : 2, thick ? C.thick : C.line, thick ? 1 : 0.55);
      lines.lineBetween(x0 + i * cell, y0, x0 + i * cell, y0 + 9 * cell);
      lines.lineBetween(x0, y0 + i * cell, x0 + 9 * cell, y0 + i * cell);
    }
    this.selBox = scene.add.rectangle(0, 0, cell - 4, cell - 4).setStrokeStyle(5 * k, 0xffd23f).setDepth(base + 4);
    scene.tweens.add({ targets: this.selBox, alpha: 0.55, duration: 500, yoyo: true, repeat: -1 });
    this.parts.push(fr, this.cellBg, lines, this.selBox);
    for (let i = 0; i < 81; i++) {
      const { x, y } = this.pos(i);
      const d = scene.add.text(x, y + 3 * k, '', { fontFamily: DIGIT, fontSize: `${Math.round(38 * k)}px`, color: '#f3f2f2' }).setOrigin(0.5).setDepth(base + 5);
      const n = scene.add.text(x, y + k, '', {
        fontFamily: DIGIT, fontSize: `${Math.round(13 * k)}px`, color: '#9fb4ff', align: 'center', lineSpacing: Math.round(9 * k),
      }).setOrigin(0.5).setDepth(base + 5);
      this.digits.push(d); this.noteTexts.push(n);
      this.parts.push(d, n);
    }
  }

  /** Scale of the pieces against the portrait grid (cell 78). */
  get k(): number { return this.L.cell / 78; }

  pos(i: number): { x: number; y: number } {
    const { cell, x0, y0 } = this.L;
    return { x: x0 + colOf(i) * cell + cell / 2, y: y0 + rowOf(i) * cell + cell / 2 };
  }

  /** The cell under a point, or -1 off the grid. */
  cellAt(px: number, py: number): number {
    const { cell, x0, y0 } = this.L;
    const c = Math.floor((px - x0) / cell), r = Math.floor((py - y0) / cell);
    if (c < 0 || r < 0 || c > 8 || r > 8) return -1;
    return r * 9 + c;
  }

  setVisible(v: boolean): void {
    for (const o of this.parts) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(v);
  }

  /** Shades the cells (the selection's row, column and box, copies of its digit) and writes the digits and notes. */
  paint(s: GridState): void {
    const selVal = s.sel >= 0 ? s.grid[s.sel] : 0;
    const g = this.cellBg, { cell } = this.L;
    g.clear();
    for (let i = 0; i < 81; i++) {
      const { x, y } = this.pos(i);
      let col = (Math.floor(rowOf(i) / 3) + Math.floor(colOf(i) / 3)) % 2 ? C.cellAlt : C.cell;
      if (s.sel >= 0 && (rowOf(i) === rowOf(s.sel) || colOf(i) === colOf(s.sel) || boxOf(i) === boxOf(s.sel))) col = C.peer;
      if (selVal && s.grid[i] === selVal) col = C.same;
      if (i === s.sel) col = C.sel;
      g.fillStyle(col).fillRect(x - cell / 2, y - cell / 2, cell, cell);
      const v = s.grid[i];
      this.digits[i].setText(v ? String(v) : '').setColor(s.given[i] ? '#f3f2f2' : s.hinted[i] ? '#ffd23f' : '#5ee8ff');
      const m = v ? 0 : s.notes[i];
      if (m) {
        let str = '';
        for (let d = 1; d <= 9; d++) {
          str += m & (1 << d) ? String(d) : ' ';
          if (d % 3 === 0 && d < 9) str += '\n'; else if (d % 3) str += ' ';
        }
        this.noteTexts[i].setText(str);
      } else this.noteTexts[i].setText('');
    }
    if (s.sel >= 0) { const p = this.pos(s.sel); this.selBox.setPosition(p.x, p.y); }
  }

  /** The digits pop in corner to corner (a new puzzle). */
  popIn(): void {
    for (let i = 0; i < 81; i++) {
      const tx = this.digits[i];
      tx.setScale(0);
      this.scene.tweens.add({ targets: tx, scale: 1, duration: 260, delay: (rowOf(i) + colOf(i)) * 25, ease: 'Back.easeOut' });
    }
  }

  /** A digit just placed: it lands from large with a burst in its colour. */
  land(i: number, hint: boolean): void {
    const { x, y } = this.pos(i);
    const tx = this.digits[i];
    tx.setScale(1.7);
    this.scene.tweens.add({ targets: tx, scale: 1, duration: 260, ease: 'Back.easeOut' });
    burst(this.scene, x, y, hint ? [0xffd23f, 0xffffff] : [0x5ee8ff, 0xffffff], 10, 180);
  }

  /** A gold wave across some cells, spreading from `from`. */
  wave(cells: number[], from: number, delay: number): void {
    const o = this.pos(from), { cell } = this.L;
    for (const k of cells) {
      const p = this.pos(k);
      const dist = Math.hypot(p.x - o.x, p.y - o.y) / cell;
      const r = this.scene.add.rectangle(p.x, p.y, cell - 4, cell - 4, 0xffd23f, 0).setDepth(this.base + 4);
      this.scene.tweens.add({ targets: r, fillAlpha: 0.55, duration: 110, delay: delay + dist * 45, yoyo: true, onComplete: () => r.destroy() });
    }
  }

  /** The solved grid's cheer: every digit bounces, corner to corner. */
  bounce(): void {
    for (let k = 0; k < 81; k++) this.scene.tweens.add({ targets: this.digits[k], scale: 1.35, duration: 140, yoyo: true, delay: (rowOf(k) + colOf(k)) * 30 });
  }
}

/** The completed units (row, column, box) through cell i on this grid. */
export function unitsDone(grid: number[], i: number): number[][] {
  const rowCells = Array.from({ length: 9 }, (_, k) => rowOf(i) * 9 + k);
  const colCells = Array.from({ length: 9 }, (_, k) => k * 9 + colOf(i));
  const br = Math.floor(rowOf(i) / 3) * 3, bc = Math.floor(colOf(i) / 3) * 3;
  const boxCells = Array.from({ length: 9 }, (_, k) => (br + Math.floor(k / 3)) * 9 + bc + (k % 3));
  return [rowCells, colCells, boxCells].filter((u) => u.every((k) => grid[k]));
}

interface DigitKey { img: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; sub: Phaser.GameObjects.Text; y: number; w: number; h: number }

/** The pad: the tools row (notes, erase, hint as touch faces) and the 9 digit keys. */
export class SudokuPad {
  readonly keys: DigitKey[] = [];
  readonly notes: TouchFace;
  readonly erase: TouchFace;
  readonly hint: TouchFace;
  /** The gold ring round the notes button while notes are on, and the hints-left badge. */
  readonly notesRing: Phaser.GameObjects.Arc;
  readonly badge: Phaser.GameObjects.Container;
  private badgeText: Phaser.GameObjects.Text;
  readonly parts: Phaser.GameObjects.GameObject[] = [];
  private hi = -1;

  constructor(private scene: Phaser.Scene, readonly L: Layout, private base = 0) {
    toolIcons(scene);
    const { col, toolsY: y, toolDX: dx, toolR: r, keyW: w, keyH: h } = L;
    this.notes = new TouchFace(scene, col - dx, y, { texture: 'sdk-pencil', color: 0x3b4188, radius: r, depth: base + 7 });
    this.erase = new TouchFace(scene, col, y, { texture: 'sdk-eraser', color: 0x3b4188, radius: r, depth: base + 7 });
    this.hint = new TouchFace(scene, col + dx, y, { texture: 'sdk-bulb', color: 0x8a5a12, radius: r, depth: base + 7 });
    this.notesRing = scene.add.circle(col - dx, y, r + 7).setStrokeStyle(5, 0xffd23f).setDepth(base + 7).setVisible(false);
    this.badgeText = scene.add.text(0, 1, '3', { fontFamily: DIGIT, fontSize: '18px', color: '#1b1e3a' }).setOrigin(0.5);
    const disc = scene.add.circle(0, 0, 17, 0xffd23f).setStrokeStyle(3, 0x0b0d22);
    this.badge = scene.add.container(col + dx + r * 0.72, y - r * 0.72, [disc, this.badgeText]).setDepth(base + 8);
    this.parts.push(this.notes.root, this.erase.root, this.hint.root, this.notesRing, this.badge);
    for (let d = 1; d <= 9; d++) {
      const p = L.keys[d - 1];
      const img = scene.add.image(p.x, p.y, keyFace(scene, w, h, 'up')).setDepth(base + 6);
      const label = scene.add.text(p.x, p.y - h * 0.08, String(d), { fontFamily: DIGIT, fontSize: `${Math.round(h * 0.36)}px`, color: '#ffffff' }).setOrigin(0.5).setDepth(base + 8);
      const sub = scene.add.text(p.x, p.y + h * 0.3, '', { fontFamily: DIGIT, fontSize: `${Math.round(Math.max(15, h * 0.15))}px`, color: '#aab0d0' }).setOrigin(0.5).setDepth(base + 8);
      this.keys.push({ img, label, sub, y: p.y, w, h });
      this.parts.push(img, label, sub);
    }
  }

  setVisible(v: boolean): void {
    for (const o of this.parts) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(v);
    if (v) this.notesRing.setVisible(this.notesOn);
  }

  private notesOn = false;

  /** Counts left per digit (dims a finished one), the selected digit's highlight, notes on/off and hints left. */
  update(grid: number[], selVal: number, notesOn: boolean, hintsLeft: number): void {
    for (let d = 1; d <= 9; d++) {
      const k = this.keys[d - 1];
      const left = 9 - grid.filter((v) => v === d).length;
      k.sub.setText(left > 0 ? String(left) : '');
      k.img.setAlpha(left > 0 ? 1 : 0.35);
      k.label.setAlpha(left > 0 ? 1 : 0.35);
      // a key mid-press keeps its pressed face (press() restores it)
      if (this.hi !== d - 1) k.img.setTexture(keyFace(this.scene, k.w, k.h, selVal === d ? 'hi' : 'up'));
    }
    this.notesOn = notesOn;
    this.notes.setColor(notesOn ? 0x8b5cff : 0x3b4188).setHeld(notesOn);
    this.notesRing.setVisible(notesOn && this.notes.root.visible);
    this.badgeText.setText(String(hintsLeft));
    this.hint.setAvailable(hintsLeft > 0);
    this.badge.setAlpha(hintsLeft > 0 ? 1 : 0.5);
  }

  /** The digit key under a point (0-8), or -1. */
  keyAt(px: number, py: number): number {
    return this.keys.findIndex((k) => Math.abs(px - k.img.x) <= k.w / 2 && Math.abs(py - k.y) <= k.h / 2 + 2);
  }

  /** A key's press: it sinks for a moment with its label. */
  press(i: number, selVal: number): void {
    const k = this.keys[i];
    if (!k) return;
    this.hi = i;
    k.img.setTexture(keyFace(this.scene, k.w, k.h, 'down'));
    k.label.y += 4; k.sub.y += 4;
    this.scene.time.delayedCall(110, () => {
      k.label.y -= 4; k.sub.y -= 4;
      this.hi = -1;
      k.img.setTexture(keyFace(this.scene, k.w, k.h, selVal === i + 1 ? 'hi' : 'up'));
    });
  }

  /** A tool's press: held for a moment. */
  tap(face: TouchFace): void {
    face.setHeld(true);
    this.scene.time.delayedCall(120, () => face.setHeld(face === this.notes && this.notesOn));
  }

  /** A digit fully placed: its key's label jumps. */
  cheer(d: number): void {
    this.scene.tweens.add({ targets: this.keys[d - 1].label, scale: 1.4, duration: 140, yoyo: true });
  }
}
