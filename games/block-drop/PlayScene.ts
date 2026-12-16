import Phaser from 'phaser';
import { ArcadeScene, burst, shake, flash, popup, t, txt, hudChip, HudChip, TouchFace, showKeyHelp } from '@core';
import { THEMES, gemKey, makeGlass } from './art';
import {
  W, H, HIDDEN, CELL, BX, BY, ADD, PIECES, SHAPES, SPAWN_X, WellView, emptyGrid, fits, rotatePiece, fullRows, wellRegion, type Active,
} from './board';
import { FieldFrame } from './frame';

const PANEL_X = 612;
/** The side panels' width (STASH, NEXT, the LINES chip). */
const PANEL_W = 176;

/** Points for one piece clearing 1, 2, 3 or 4 rows, times the level. */
export const LINE_POINTS = [0, 100, 280, 520, 900];
/** A STREAK (a four-row clear right after another) multiplies the second one. */
export const STREAK_MULT = 1.5;
/** A chain (pieces clearing rows one after another) adds this × chain × level. */
export const CHAIN_POINTS = 40;

/**
 * Where the side panel's pieces sit. Portrait: in the field, right of the well (as before 1.3).
 * Landscape: on the screen camera, STASH in the left panel and NEXT with the LINES chip in the right.
 */
interface Panel { holdX: number; nextX: number; top: number; nextTop: number; linesY: number; screen: boolean }
const PORTRAIT_PANEL: Panel = { holdX: PANEL_X, nextX: PANEL_X, top: 146, nextTop: 318, linesY: 730, screen: false };

type Phase = 'play' | 'clearing' | 'spawn';
type Act = 'left' | 'right' | 'down';

export class PlayScene extends ArcadeScene {
  private grid: number[][] = [];                     // -1 empty, else piece index
  private cells: Phaser.GameObjects.Image[][] = [];
  private active: Active | null = null;
  private pieceImgs: Phaser.GameObjects.Image[] = [];
  private ghostImgs: Phaser.GameObjects.Image[] = [];
  private nextImgs: Phaser.GameObjects.Image[] = [];
  private holdImgs: Phaser.GameObjects.Image[] = [];
  private bag: number[] = [];
  private queue: number[] = [];
  private holdP = -1;
  private holdUsed = false;
  private level = 1;
  private lines = 0;
  private combo = -1;
  /** The last clear was four rows: another one now is a STREAK. */
  private streak = false;
  private fallT = 0;
  private lockT = 0;
  private lockResets = 0;
  private phase: Phase = 'play';
  private phaseT = 0;
  private clearRows: number[] = [];
  private held: Record<Act, number | null> = { left: null, right: null, down: null };
  private touchHeld: Record<Act, boolean> = { left: false, right: false, down: false };
  private linesChip!: HudChip;
  private drag: { x: number; y: number; t: number; mx: number; my: number; moved: boolean } | null = null;
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  /** The well, the stack and the falling piece (board.ts, shared with the menu's live backdrop). */
  private view!: WellView;
  private dangerGlow!: Phaser.GameObjects.Image;
  private faces: TouchFace[] = [];
  /** Landscape: the well framed in the middle of the screen, the panels beside it (frame.ts). */
  private frame!: FieldFrame;
  private panel: Panel = PORTRAIT_PANEL;

  createGame(): void {
    this.grid = []; this.cells = []; this.pieceImgs = []; this.ghostImgs = []; this.nextImgs = []; this.holdImgs = [];
    this.bag = []; this.queue = []; this.holdP = -1; this.holdUsed = false; this.level = 1; this.lines = 0;
    this.danger = false;
    this.combo = -1; this.streak = false; this.fallT = 0; this.lockT = 0; this.lockResets = 0; this.active = null;
    this.phase = 'play'; this.phaseT = 0; this.clearRows = []; this.drag = null;
    this.held = { left: null, right: null, down: null };
    this.touchHeld = { left: false, right: false, down: false };

    // adaptive: portrait shows the 720 × 1280 field as the screen; landscape frames the well (and a
    // band above it for the level badge) in the middle at 2/3 (frame.ts), the night fills the screen
    const region = wellRegion(BX);
    this.frame = new FieldFrame(this, region);
    const land = this.frame.land, side = this.frame.screen.x;
    this.panel = land
      ? { holdX: side / 2, nextX: this.scale.width - side / 2, top: 146, nextTop: 146, linesY: 556, screen: true }
      : PORTRAIT_PANEL;
    this.view = new WellView(this);
    if (land) this.view.frameBackdrop(this.frame.zoom, region.x + region.w / 2, region.y + region.h / 2);
    this.grid = emptyGrid();
    this.cells = this.view.cells;
    this.pieceImgs = this.view.pieceImgs;
    this.dangerGlow = this.view.dangerGlow;
    const sf = this.panel.screen ? 0 : 1;
    for (let i = 0; i < 12; i++) this.nextImgs.push(this.add.image(0, 0, gemKey(0, 0)).setDepth(3).setVisible(false).setScrollFactor(sf));
    for (let i = 0; i < 4; i++) this.holdImgs.push(this.add.image(0, 0, gemKey(0, 0)).setDepth(3).setVisible(false).setScrollFactor(sf));

    this.buildPanel();
    this.buildButtons();
    this.bindKeys();
    this.bindGestures();
    for (let i = 0; i < 4; i++) this.queue.push(this.fromBag());
    this.updateHud();
    this.spawn();
    // the keyboard controls, once per desktop browser, under the well (no touch buttons there);
    // landscape: at the foot of the left panel
    showKeyHelp(this, land ? { x: side / 2, maxW: side - 40, bottom: 40 } : { bottom: 40 });
  }

  // ---------- layout ----------

  private px(x: number): number { return this.view.px(x); }
  private py(y: number): number { return this.view.py(y); }

  private buildPanel(): void {
    const P = this.panel, sf = P.screen ? 0 : 1;
    const box = (x: number, y: number, h: number) => this.add.image(x, y + h / 2, makeGlass(this, PANEL_W, h)).setDepth(-0.5).setScrollFactor(sf);
    txt(this, P.holdX, P.top - 18, t('stash'), { title: true, size: 18, color: '#ff4fa3' }).setScrollFactor(sf);
    box(P.holdX, P.top, 120);
    const holdZone = this.add.zone(P.holdX, P.top + 60, PANEL_W, 150).setScrollFactor(sf).setInteractive();
    holdZone.on('pointerdown', () => this.hold());
    txt(this, P.nextX, P.nextTop - 18, t('next'), { title: true, size: 18, color: '#3ee6ff' }).setScrollFactor(sf);
    box(P.nextX, P.nextTop, 360);
    // the level is the HUD's flag chip; the cleared lines get a chip of their own under NEXT
    this.linesChip = hudChip(this, P.nextX, P.linesY, { align: 'center', label: t('lines'), text: '0', size: 24, minWidth: PANEL_W, height: 56, accent: 0x5dff7a });
  }

  /**
   * Six round touch faces under the well (touch devices only; a keyboard plays without them): left,
   * right and soft drop (held, with auto-repeat), stash (the house swap icon), hard drop and rotate.
   * The soft drop is the house arrow turned down, the rotation the house round arrow. Landscape:
   * on the screen camera, the moves (left, right, soft drop) at the foot of the left panel and stash,
   * hard drop and rotate at the foot of the right one.
   */
  private buildButtons(): void {
    this.faces = [];
    if (!this.sys.game.device.input.touch) return;
    const land = this.panel.screen;
    const y = land ? 650 : 1150, r = 52, step = 116;
    const specs: Array<{ icon: 'left' | 'right' | 'swap' | 'drop' | 'recover'; color?: number; turn?: number; down?: () => void; act?: Act }> = [
      { icon: 'left', act: 'left' },
      { icon: 'right', act: 'right' },
      { icon: 'right', turn: 90, color: 0x2f9e7a, act: 'down' },
      { icon: 'swap', down: () => this.hold() },
      { icon: 'drop', down: () => this.hardDrop() },
      { icon: 'recover', color: 0xd8662a, down: () => this.rotate(1) },
    ];
    const x0 = 360 - ((specs.length - 1) * step) / 2;
    specs.forEach((s, i) => {
      const x = land ? (i < 3 ? this.panel.holdX : this.panel.nextX) + ((i % 3) - 1) * step : x0 + i * step;
      const face = new TouchFace(this, x, y, { icon: s.icon, color: s.color, radius: r, depth: 20 });
      if (s.turn) face.root.setAngle(s.turn);
      this.faces.push(face);
      // a generous tap area: the whole column under the well (landscape: round the button, on screen)
      const hit = this.add.zone(x, y, step - 4, 150).setScrollFactor(land ? 0 : 1).setInteractive();
      const press = () => {
        face.setHeld(true);
        if (s.act) { this.touchHeld[s.act] = true; this.held[s.act] = null; } else s.down?.();
      };
      const release = () => {
        face.setHeld(false);
        if (s.act) this.touchHeld[s.act] = false;
      };
      hit.on('pointerdown', press);
      hit.on('pointerup', release);
      hit.on('pointerout', release);
    });
  }

  private bindKeys(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      left: kb.addKey(K.LEFT, true, false), right: kb.addKey(K.RIGHT, true, false), down: kb.addKey(K.DOWN, true, false),
      a: kb.addKey(K.A, true, false), d: kb.addKey(K.D, true, false), s: kb.addKey(K.S, true, false),
    };
    kb.on('keydown-UP', () => this.rotate(1));
    kb.on('keydown-W', () => this.rotate(1));
    kb.on('keydown-X', () => this.rotate(1));
    kb.on('keydown-Z', () => this.rotate(-1));
    kb.on('keydown-Q', () => this.rotate(-1));
    kb.on('keydown-SPACE', () => this.hardDrop());
    kb.on('keydown-C', () => this.hold());
    kb.on('keydown-SHIFT', () => this.hold());
  }

  /**
   * Gestures on the well: drag to move and soft drop, flick down to hard drop, flick up to stash, tap
   * to rotate. Landscape: the pointer maps through the well's zoom into field units first, so every
   * distance is measured in cells as in portrait; a touch beside the well (the panels) is no gesture.
   */
  private bindGestures(): void {
    const top = BY + HIDDEN * CELL, bottom = top + (H - HIDDEN) * CELL;
    const land = this.frame.land;
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      const p = this.frame.toField(ptr);
      if (p.x > BX + W * CELL + 8 || p.y < top - 8 || p.y > bottom + 8 || (land && p.x < BX - 8)) { this.drag = null; return; }
      this.drag = { x: p.x, y: p.y, t: this.time.now, mx: p.x, my: p.y, moved: false };
    });
    this.input.on('pointermove', (ptr: Phaser.Input.Pointer) => {
      const d = this.drag;
      if (!d || !ptr.isDown || this.phase !== 'play') return;
      const p = this.frame.toField(ptr);
      while (p.x - d.mx > CELL * 0.8) { d.mx += CELL * 0.8; this.shift(1); d.moved = true; }
      while (d.mx - p.x > CELL * 0.8) { d.mx -= CELL * 0.8; this.shift(-1); d.moved = true; }
      while (p.y - d.my > CELL) {
        d.my += CELL; d.moved = true;
        if (this.softDrop()) this.addScore(1);
      }
    });
    this.input.on('pointerup', (ptr: Phaser.Input.Pointer) => {
      const d = this.drag;
      this.drag = null;
      if (!d) return;
      const p = this.frame.toField(ptr);
      const dt = this.time.now - d.t, dx = p.x - d.x, dy = p.y - d.y;
      if (dt < 260 && dy > 110 && Math.abs(dy) > Math.abs(dx)) this.hardDrop();
      else if (dt < 300 && dy < -90 && Math.abs(dy) > Math.abs(dx)) this.hold();
      else if (!d.moved && Math.hypot(dx, dy) < 24) this.rotate(1);
    });
  }

  // ---------- pieces ----------

  private fromBag(): number {
    if (!this.bag.length) this.bag = Phaser.Utils.Array.Shuffle([0, 1, 2, 3, 4, 5, 6]);
    return this.bag.pop()!;
  }

  private fits(p: number, rot: number, x: number, y: number): boolean {
    return fits(this.grid, p, rot, x, y);
  }

  private spawn(p?: number): void {
    const piece = p ?? this.queue.shift()!;
    if (p === undefined) this.queue.push(this.fromBag());
    const a: Active = { p: piece, rot: 0, x: SPAWN_X, y: 0 };
    this.fallT = 0; this.lockT = 0; this.lockResets = 0;
    if (!this.fits(a.p, a.rot, a.x, a.y)) {
      this.active = a;
      this.render();
      this.gameOver();
      return;
    }
    // drop one row straight away if there is room so the piece shows at the top edge
    if (this.fits(a.p, a.rot, a.x, a.y + 1)) a.y++;
    this.active = a;
    this.renderPreviews();
    this.render();
  }

  private shift(dir: number): boolean {
    const a = this.active;
    if (!a || this.phase !== 'play' || this.isOver) return false;
    if (!this.fits(a.p, a.rot, a.x + dir, a.y)) return false;
    a.x += dir;
    this.touchLock();
    this.sfx('move', { volume: 0.3 });
    this.render();
    return true;
  }

  private softDrop(): boolean {
    const a = this.active;
    if (!a || this.phase !== 'play' || this.isOver) return false;
    if (!this.fits(a.p, a.rot, a.x, a.y + 1)) return false;
    a.y++;
    this.fallT = 0;
    this.render();
    return true;
  }

  private rotate(dir: 1 | -1): void {
    const a = this.active;
    if (!a || this.phase !== 'play' || this.isOver) return;
    if (PIECES[a.p].name === 'O') { this.sfx('rotate', { volume: 0.25 }); return; }
    if (rotatePiece(this.grid, a, dir)) {
      this.touchLock();
      this.sfx('rotate', { volume: 0.35 });
      this.render();
      return;
    }
    this.sfx('bad', { volume: 0.25 });
  }

  private hardDrop(): void {
    const a = this.active;
    if (!a || this.phase !== 'play' || this.isOver) return;
    const y0 = a.y;
    while (this.fits(a.p, a.rot, a.x, a.y + 1)) a.y++;
    const n = a.y - y0;
    if (n > 0) this.addScore(n * 2);
    // falling trail
    for (const [cx, cy] of SHAPES[a.p][a.rot]) {
      const tr = this.add.rectangle(this.px(a.x + cx), (this.py(y0 + cy) + this.py(a.y + cy)) / 2, CELL - 10, Math.max(CELL, n * CELL), this.view.color(a.p), 0.25).setDepth(1);
      this.tweens.add({ targets: tr, alpha: 0, scaleX: 0.2, duration: 220, onComplete: () => tr.destroy() });
    }
    // impact: dust under the bottom cells and a flash along the landing edge
    const cells = SHAPES[a.p][a.rot];
    let minX = W - 1, maxX = 0, bottom = 0;
    for (const [cx, cy] of cells) {
      minX = Math.min(minX, a.x + cx); maxX = Math.max(maxX, a.x + cx); bottom = Math.max(bottom, a.y + cy);
      if (!cells.some(([ox, oy]) => ox === cx && oy === cy + 1)) burst(this, this.px(a.x + cx), this.py(a.y + cy) + CELL / 2, [0xffffff, this.view.color(a.p)], 6, 180);
    }
    if (n > 1) {
      const beam = this.add.image((this.px(minX) + this.px(maxX)) / 2, this.py(bottom) + CELL / 2, 'bd-beam').setBlendMode(ADD).setTint(this.view.color(a.p))
        .setDisplaySize((maxX - minX + 1) * CELL + 40, 40).setDepth(5);
      this.tweens.add({ targets: beam, alpha: 0, scaleY: 0.1, duration: 240, onComplete: () => beam.destroy() });
    }
    this.sfx('harddrop', { volume: 0.55 });
    shake(this, 0.004 + Math.min(0.006, n * 0.0004), 90);
    this.lock();
  }

  private hold(): void {
    const a = this.active;
    if (!a || this.phase !== 'play' || this.isOver || this.holdUsed) { if (this.holdUsed) this.sfx('bad', { volume: 0.25 }); return; }
    this.holdUsed = true;
    this.sfx('stash', { volume: 0.45 });
    const prev = this.holdP;
    this.holdP = a.p;
    this.active = null;
    if (prev >= 0) this.spawn(prev); else this.spawn();
    this.renderPreviews();
    this.onPanel(() => burst(this, this.panel.holdX, this.panel.top + 60, this.view.color(this.holdP), 10, 160));
  }

  private touchLock(): void {
    const a = this.active!;
    if (!this.fits(a.p, a.rot, a.x, a.y + 1) && this.lockResets < 15) { this.lockT = 0; this.lockResets++; }
  }

  private lock(): void {
    const a = this.active;
    if (!a) return;
    let above = true;
    for (const [cx, cy] of SHAPES[a.p][a.rot]) {
      const gx = a.x + cx, gy = a.y + cy;
      if (gy >= 0) this.grid[gy][gx] = a.p;
      if (gy >= HIDDEN) above = false;
    }
    this.active = null;
    this.holdUsed = false;
    this.sfx(Math.random() < 0.5 ? 'lock1' : 'lock2', { volume: 0.45 });
    this.renderBoard();
    this.render();
    // squash the freshly locked cells
    for (const [cx, cy] of SHAPES[a.p][a.rot]) {
      const gy = a.y + cy;
      if (gy < 0) continue;
      const im = this.cells[gy][a.x + cx];
      im.setTintFill(0xffffff);
      this.time.delayedCall(70, () => { const p = this.grid[gy]?.[a.x + cx]; if (p !== undefined && p >= 0 && !this.clearRows.includes(gy)) this.styleCell(im, p); });
    }
    if (above) { this.gameOver(); return; }

    const full = fullRows(this.grid);
    if (full.length) {
      this.clearRows = full;
      this.phase = 'clearing';
      this.phaseT = 0.28;
      const quad = full.length === 4;
      for (const y of full) this.view.clearRowFx(y, this.grid, quad);
      this.scoreLines(full);
    } else {
      this.combo = -1;
      this.phase = 'spawn';
      this.phaseT = 0.05;
      this.checkDanger();
    }
  }

  private scoreLines(full: number[]): void {
    const n = full.length;
    this.combo++;
    const base = LINE_POINTS[n];
    const quad = n === 4;
    let pts = base * this.level;
    const streak = quad && this.streak;
    if (streak) pts = Math.round(pts * STREAK_MULT);
    this.streak = quad;
    if (this.combo > 0) pts += CHAIN_POINTS * this.combo * this.level;
    const midY = this.py(full[Math.floor(n / 2)]);
    this.addScore(pts, BX + W * CELL / 2, midY - 40);
    const label = t(['', 'clear1', 'clear2', 'clear3', 'quad'][n]);
    const extra = streak ? `\n${t('streak')}` : this.combo > 0 ? `\n${t('combo')} x${this.combo}` : '';
    const big = quad || streak || this.combo >= 2;
    const msg = txt(this, BX + W * CELL / 2, midY + 20, label + extra, { title: true, size: quad ? 34 : 26, color: quad ? '#ffd23f' : '#3ee6ff' }).setDepth(50);
    // landscape: the banner keeps its portrait screen size (scaled against the zoom), inside the well
    const k = this.frame.land ? Math.min(1 / this.frame.zoom, (W * CELL) / Math.max(1, msg.width)) : 1;
    msg.setScale(0.3 * k);
    // landscape: the screen ends at the framed region's foot, so a banner low in the well rises to fit
    const by = this.frame.land ? Math.min(midY + 20, this.frame.region.y + this.frame.region.h - (msg.height * k) / 2 - 12) : midY + 20;
    msg.setY(by);
    this.tweens.add({ targets: msg, scale: k, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: msg, alpha: 0, y: midY - 60, delay: 700, duration: 400, onComplete: () => msg.destroy() });
    if (big) {
      const rib = this.add.image(BX + W * CELL / 2, by, 'bd-ribbon').setDisplaySize(W * CELL + 16, (extra ? 130 : 96) * k)
        .setTint(quad ? 0xffd23f : 0x3ee6ff).setDepth(49);
      const sy = rib.scaleY;
      rib.scaleY = 0;
      this.tweens.add({ targets: rib, scaleY: sy, duration: 160, ease: 'Quad.easeOut' });
      this.tweens.add({ targets: rib, alpha: 0, y: midY - 60, delay: 700, duration: 400, onComplete: () => rib.destroy() });
    }
    if (quad) {
      const ring = this.add.image(BX + W * CELL / 2, midY, 'bd-ring').setBlendMode(ADD).setTint(0xffd23f).setScale(0.2).setDepth(48);
      this.tweens.add({ targets: ring, scale: 6, alpha: 0, duration: 600, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    }
    for (const y of full) for (let x = 0; x < W; x += 2) burst(this, this.px(x), this.py(y), [this.view.color(this.grid[y][x]), 0xffffff], 6, 260);
    if (quad) { shake(this, 0.014, 260); flash(this, 0xffd23f, 160); this.sfx('quad', { volume: 0.75, exact: true }); }
    else { shake(this, 0.004 * n, 140); this.sfx('line', { volume: 0.55, rate: 1 + (n - 1) * 0.12 }); }
    if (this.combo > 0) this.sfx('combo', { volume: 0.5, exact: true, rate: Math.min(1.5, 1 + this.combo * 0.07), delay: 0.18 });

    const before = this.level;
    this.lines += n;
    this.level = Math.floor(this.lines / 10) + 1;
    if (this.level > before) {
      this.time.delayedCall(350, () => {
        this.sfx('levelup', { volume: 0.65 });
        flash(this, THEMES[(this.level - 1) % THEMES.length].rim, 200);
        this.popAt(BX + W * CELL / 2, 520, t('levelUp'), '#ff4fa3', 30);
        this.view.applyTheme(this.level - 1);
      });
    }
    this.updateHud();
  }

  private collapse(): void {
    const cleared = this.clearRows;
    const rows = new Set(cleared);
    const kept = this.grid.filter((_, y) => !rows.has(y));
    while (kept.length < H) kept.unshift(new Array(W).fill(-1));
    this.grid = kept;
    this.clearRows = [];
    // the stack above the cleared rows drops into place
    this.view.collapseFx(this.grid, cleared);
    this.checkDanger();
  }

  /** One warning beep when the stack first climbs near the top; re-arms once it is lower again. */
  private danger = false;
  private checkDanger(): void {
    const top = this.grid.findIndex((row) => row.some((c) => c >= 0));
    const height = top < 0 ? 0 : H - top;
    if (!this.danger && height >= H - HIDDEN - 4) { this.danger = true; this.sfx('danger', { volume: 0.4 }); }
    else if (this.danger && height <= H - HIDDEN - 7) this.danger = false;
  }

  private gameOver(): void {
    if (this.isOver) return;
    this.sfx('topout', { volume: 0.65 });
    shake(this, 0.02, 400);
    flash(this, 0xec3013, 200);
    // grey out the stack row by row
    for (let y = H - 1; y >= 0; y--) {
      this.time.delayedCall((H - y) * 25, () => { for (const im of this.cells[y]) if (im.visible) im.setTint(0x555566); });
    }
    this.endGame({ delay: 900 });
  }

  // ---------- rendering ----------

  private styleCell(im: Phaser.GameObjects.Image, p: number): void {
    this.view.styleCell(im, p);
  }

  private renderBoard(): void {
    this.view.renderBoard(this.grid);
  }

  private render(): void {
    this.view.render(this.grid, this.active);
  }

  /** Runs `fn` and puts what it made (a burst) on the screen camera when the panels are there. */
  private onPanel(fn: () => void): void {
    const mark = this.children.list.length;
    fn();
    if (!this.panel.screen) return;
    for (const o of this.children.list.slice(mark)) (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor?.(0);
  }

  /**
   * The core's floating popup at a field point. Landscape: drawn on the screen camera over that
   * point at its portrait size (text in the field would shrink with the zoom).
   */
  private popAt(x: number, y: number, s: string, color = '#ffd23f', size = 28): void {
    if (!this.frame.land) { popup(this, x, y, s, color, size); return; }
    const p = this.frame.toScreen(x, y);
    this.onPanel(() => popup(this, p.x, p.y, s, color, size));
  }

  addScore(n: number, x?: number, y?: number): void {
    if (x === undefined || y === undefined || !this.frame?.land) { super.addScore(n, x, y); return; }
    if (this.isOver) return;
    super.addScore(n);
    if (n !== 0) this.popAt(x, y, (n > 0 ? '+' : '') + n);
  }

  private drawMini(imgs: Phaser.GameObjects.Image[], p: number, cx: number, cy: number, size: number): void {
    const cells = SHAPES[p][0];
    const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
    const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1;
    cells.forEach(([x, y], i) => {
      const im = imgs[i];
      this.styleCell(im, p);
      im.setDisplaySize(size - 2, size - 2).setVisible(true)
        .setPosition(cx + (x - Math.min(...xs) - (w - 1) / 2) * size, cy + (y - Math.min(...ys) - (h - 1) / 2) * size);
    });
  }

  private renderPreviews(): void {
    const P = this.panel;
    for (let i = 0; i < 3; i++) this.drawMini(this.nextImgs.slice(i * 4, i * 4 + 4), this.queue[i], P.nextX, P.nextTop + 66 + i * 116, i === 0 ? 38 : 30);
    if (this.holdP >= 0) {
      this.drawMini(this.holdImgs, this.holdP, P.holdX, P.top + 60, 36);
      for (const im of this.holdImgs) im.setAlpha(this.holdUsed ? 0.4 : 1);
    }
  }

  private updateHud(): void {
    this.hud.setLevel(this.level);
    if (this.linesChip.text.text !== String(this.lines)) {
      this.linesChip.setText(this.lines);
      this.tweens.add({ targets: this.linesChip, scale: { from: 1.15, to: 1 }, duration: 200, ease: 'Back.easeOut' });
    }
  }

  /**
   * Second stage of the ramp: 0 up to level 12 (where the gravity curve reaches its 0.03 s floor),
   * then rising toward 1 (0.63 at level 20, 0.86 at level 28). It lowers that floor toward 0.015 s a
   * row and shortens the lock delay from 0.5 s toward 0.3 s, so long runs keep getting harder.
   */
  private late(): number {
    return 1 - Math.exp(-Math.max(0, this.level - 12) / 8);
  }

  private gravity(): number {
    return Math.max(0.03 - 0.015 * this.late(), Math.pow(0.8 - (this.level - 1) * 0.007, this.level - 1));
  }

  /** Seconds a grounded piece waits before it locks. */
  private lockDelay(): number {
    return 0.5 - 0.2 * this.late();
  }

  // ---------- loop ----------

  private repeat(act: Act, dt: number, isDown: boolean, fn: () => void, das: number, arr: number): void {
    if (!isDown) { this.held[act] = null; return; }
    let h = this.held[act];
    if (h === null) { this.held[act] = 0; fn(); return; }
    h += dt;
    for (let i = 0; h >= das && i < 20; i++) { fn(); h -= arr; }
    this.held[act] = h;
  }

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.dangerGlow.setAlpha(this.danger && !this.isOver ? 0.22 + 0.14 * Math.sin(this.time.now / 140) : Math.max(0, this.dangerGlow.alpha - dt));
    if (this.phase === 'clearing') {
      this.phaseT -= dt;
      if (this.phaseT <= 0) { this.collapse(); this.phase = 'spawn'; this.phaseT = 0.08; }
      return;
    }
    if (this.phase === 'spawn') {
      this.phaseT -= dt;
      if (this.phaseT <= 0) { this.phase = 'play'; this.spawn(); }
      return;
    }
    const a = this.active;
    if (!a) return;
    const k = this.keys;
    const leftDown = !!(k.left?.isDown || k.a?.isDown) || this.touchHeld.left;
    const rightDown = !!(k.right?.isDown || k.d?.isDown) || this.touchHeld.right;
    const downDown = !!(k.down?.isDown || k.s?.isDown) || this.touchHeld.down;
    this.repeat('left', dt, leftDown && !rightDown, () => this.shift(-1), 0.17, 0.05);
    this.repeat('right', dt, rightDown && !leftDown, () => this.shift(1), 0.17, 0.05);
    this.repeat('down', dt, downDown, () => { if (this.softDrop()) this.addScore(1); }, 0.0, 0.035);
    if (!this.active || this.phase !== 'play') return;

    const grounded = !this.fits(a.p, a.rot, a.x, a.y + 1);
    if (grounded) {
      this.lockT += dt;
      // pulse the piece while it is about to lock
      const k2 = 0.6 + 0.4 * Math.cos(this.lockT * 20);
      for (const im of this.pieceImgs) im.setAlpha(k2);
      if (this.lockT >= this.lockDelay()) { for (const im of this.pieceImgs) im.setAlpha(1); this.lock(); }
    } else {
      for (const im of this.pieceImgs) im.setAlpha(1);
      this.fallT += dt;
      const g = this.gravity();
      while (this.fallT >= g && this.fits(a.p, a.rot, a.x, a.y + 1)) { this.fallT -= g; a.y++; this.render(); }
      if (!this.fits(a.p, a.rot, a.x, a.y + 1)) this.fallT = 0;
    }
  }
}
