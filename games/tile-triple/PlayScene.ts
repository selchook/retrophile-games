import Phaser from 'phaser';
import { ArcadeScene, TouchFace, burst, shake, popup, txt, t, rng, COLORS, hudChip, HudChip, showKeyHelp } from '@core';
import { ANIMALS, TRAY_SLOTS, generateLevel, levelSpec, overlaps } from './logic';
import {
  TINTS, TW, TH, layout, drawRoom, drawTray, slotX, boardOrigin, boardPos, depthOf, makeTile, makeTileTexture, coverTint,
  type Layout,
} from './board';

interface Tile {
  id: number;
  type: number;
  gx: number;                // half-tile grid units
  gy: number;
  layer: number;
  onBoard: boolean;
  inTray: boolean;
  free: boolean;
  view: Phaser.GameObjects.Container;
  face: Phaser.GameObjects.Image;
  pic: Phaser.GameObjects.Image;
}

export class PlayScene extends ArcadeScene {
  private level = 1;
  private tiles: Tile[] = [];
  private tray: Tile[] = [];
  private history: Tile[] = [];
  private undos = 3;
  private shuffles = 2;
  private busy = false;
  private combo = 0;
  private lastClearAt = -99;
  private origin = { x: 0, y: 0 };
  private L!: Layout;
  private totalTiles = 0;
  private cursor: Tile | null = null;
  private kbActive = false;

  private trayWarn!: Phaser.GameObjects.Rectangle;
  private cursorBox!: Phaser.GameObjects.Rectangle;
  private progress!: Phaser.GameObjects.Rectangle;
  private leftChip: HudChip | null = null;
  private undoBtn!: TouchFace;
  private shuffleBtn!: TouchFace;
  private undoChip!: HudChip;
  private shuffleChip!: HudChip;
  private flashRect!: Phaser.GameObjects.Rectangle;

  createGame(): void {
    makeTileTexture(this);
    this.level = 1;
    this.tiles = [];
    this.tray = [];
    this.history = [];
    this.undos = 3;
    this.shuffles = 2;
    this.busy = false;
    this.combo = 0;
    this.lastClearAt = -99;
    this.cursor = null;
    this.kbActive = false;

    const { width, height } = this.scale;
    const L = this.L = layout();
    drawRoom(this, L, -10);
    // progress bar (tiles left): portrait across the top, landscape in the left column under a chip
    // with the count
    if (L.land) this.leftChip = hudChip(this, L.leftX, L.leftChipY, { align: 'center', label: t('tilesLeft'), text: '0', minWidth: 220 });
    else this.leftChip = null;
    this.add.rectangle(L.barX + L.barW / 2 - 2, L.barY, L.barW + 4, 14, 0x000000, 0.55).setStrokeStyle(2, 0xffffff, 0.35);
    this.progress = this.add.rectangle(L.barX, L.barY, L.barW, 8, COLORS.cyan).setOrigin(0, 0.5);

    // tray
    this.trayWarn = this.add.rectangle(L.cx, L.trayY, L.trayW + 16, L.trayH + 12, COLORS.red, 0).setDepth(1990);
    drawTray(this, L, 1995);

    this.cursorBox = this.add.rectangle(0, 0, (TW + 8) * L.k, (TH + 4) * L.k).setStrokeStyle(6 * L.k, COLORS.magenta).setDepth(1900).setVisible(false);
    this.tweens.add({ targets: this.cursorBox, alpha: 0.4, duration: 350, yoyo: true, repeat: -1 });

    // UNDO and SHUFFLE: round touch faces with the house icons, the counts left in chips under them
    this.undoBtn = this.faceButton(L.undoX, L.undoY, 'undo', () => this.undo());
    this.shuffleBtn = this.faceButton(L.shuffleX, L.shuffleY, 'swap', () => this.shuffle());
    this.undoChip = hudChip(this, L.undoX, L.undoY + L.chipDY, { align: 'center', label: t('undo'), text: '3', minWidth: 150, depth: 2100 });
    this.shuffleChip = hudChip(this, L.shuffleX, L.shuffleY + L.chipDY, { align: 'center', label: t('shuffle'), text: '2', minWidth: 150, depth: 2100 });
    this.flashRect = this.add.rectangle(0, 0, width, height, 0xffffff, 0).setOrigin(0).setDepth(7000);
    // desktop: the keys, once per browser (landscape: in the left column)
    showKeyHelp(this, L.land ? { x: L.leftX, maxW: 250, bottom: 150 } : { bottom: 236 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onPointer(p));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));

    this.buildLevel();
  }

  // ---------------------------------------------------------------- level generation

  private levelSpec(): ReturnType<typeof levelSpec> {
    return levelSpec(this.level);
  }

  private buildLevel(): void {
    this.tiles.forEach((tl) => tl.view.destroy());
    this.tiles = [];
    this.tray = [];
    this.history = [];
    this.cursor = null;
    this.combo = 0;

    const L = this.L;
    const S = this.levelSpec();
    const { pos, types } = generateLevel(this.level);

    // centre the board
    this.origin = boardOrigin(L, pos);

    pos.forEach((p, i) => {
      const type = types[i];
      const { view, face, pic } = makeTile(this, L, type);
      const tile: Tile = { id: i, type, gx: p.gx, gy: p.gy, layer: p.layer, onBoard: true, inTray: false, free: false, view, face, pic };
      const [x, y] = this.boardPos(tile);
      view.setPosition(x, y - 400 * L.k).setAlpha(0).setDepth(this.depthOf(tile));
      this.tweens.add({ targets: view, y, alpha: 1, duration: 420, delay: p.layer * 160 + (p.gy * 7 + p.gx) * 6, ease: 'Bounce.easeOut' });
      this.tiles.push(tile);
    });
    this.totalTiles = this.tiles.length;
    this.refreshFree();
    this.refreshUi();
    this.busy = true;
    this.time.delayedCall(700 + S.layers * 160, () => { this.busy = false; });
    this.sfx('deal', { volume: 0.5 });

    const banner = txt(this, L.cx, L.bannerY, `${t('level')} ${this.level}`, { title: true, size: 48, color: '#ffd23f' }).setDepth(3000).setScale(0);
    this.tweens.add({ targets: banner, scale: 1, duration: 380, ease: 'Back.easeOut', yoyo: true, hold: 500, onComplete: () => banner.destroy() });
  }

  private overlaps(a: { gx: number; gy: number }, b: { gx: number; gy: number }): boolean {
    return overlaps(a, b);
  }

  private boardPos(tl: Tile): [number, number] {
    return boardPos(this.L, this.origin, tl);
  }

  private depthOf(tl: Tile): number {
    return depthOf(tl);
  }

  private slotX(i: number): number {
    return slotX(this.L, i);
  }

  private refreshFree(): void {
    for (const tl of this.tiles) {
      if (!tl.onBoard) continue;
      const free = !this.tiles.some((o) => o.onBoard && o.layer > tl.layer && this.overlaps(o, tl));
      if (free !== tl.free || !tl.face.getData('init')) {
        tl.free = free;
        tl.face.setData('init', true);
        const tint = coverTint(tl.layer, free);   // deeper layers sit darker
        tl.face.setTint(tint);
        tl.pic.setTint(tint);
      }
    }
    if (this.cursor && (!this.cursor.onBoard || !this.cursor.free)) this.cursor = this.nearestFree(this.cursor.view.x, this.cursor.view.y);
    this.drawCursor();
  }

  private refreshUi(): void {
    const left = this.tiles.filter((x) => x.onBoard || x.inTray).length;
    this.hud.setLevel(this.level);
    this.progress.width = this.L.barW * (this.totalTiles ? left / this.totalTiles : 0);
    this.leftChip?.setText(String(this.tiles.filter((x) => x.onBoard).length));
    this.undoChip.setText(String(this.undos));
    this.shuffleChip.setText(String(this.shuffles));
    this.undoBtn.setAvailable(this.undos > 0);
    this.shuffleBtn.setAvailable(this.shuffles > 0);
    const danger = this.tray.length >= TRAY_SLOTS - 2;
    this.tweens.killTweensOf(this.trayWarn);
    if (danger) {
      this.trayWarn.setFillStyle(COLORS.red, 0.6);
      this.tweens.add({ targets: this.trayWarn, alpha: 0.15, duration: 260, yoyo: true, repeat: -1 });
    } else this.trayWarn.setFillStyle(COLORS.red, 0).setAlpha(1);
  }

  // ---------------------------------------------------------------- input

  private tileAt(x: number, y: number): Tile | null {
    let best: Tile | null = null;
    for (const tl of this.tiles) {
      if (!tl.onBoard) continue;
      const [tx, ty] = this.boardPos(tl);
      if (Math.abs(x - tx) <= TW * this.L.k / 2 && Math.abs(y - ty) <= TH * this.L.k / 2 && (!best || this.depthOf(tl) > this.depthOf(best))) best = tl;
    }
    return best;
  }

  private onPointer(p: Phaser.Input.Pointer): void {
    if (this.isOver || this.busy) return;
    const tl = this.tileAt(p.x, p.y);
    if (!tl) return;
    this.kbActive = false;
    this.cursorBox.setVisible(false);
    this.pick(tl);
  }

  private onKey(e: KeyboardEvent): void {
    if (this.isOver) return;
    const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (dirs[e.code]) {
      if (!this.kbActive || !this.cursor) {
        this.kbActive = true;
        this.cursor = this.cursor?.onBoard && this.cursor.free ? this.cursor : this.nearestFree(this.L.cx, this.L.cy);
      } else this.moveCursor(...dirs[e.code]);
      this.sfx('tick', { volume: 0.35 });
      this.drawCursor();
    } else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyZ') {
      if (this.busy) return;
      this.kbActive = true;
      if (!this.cursor || !this.cursor.onBoard) this.cursor = this.nearestFree(this.L.cx, this.L.cy);
      if (this.cursor) this.pick(this.cursor);
    } else if (e.code === 'KeyU' || e.code === 'KeyX' || e.code === 'Backspace') this.keyPress(this.undoBtn, () => this.undo());
    else if (e.code === 'KeyS' || e.code === 'KeyC') this.keyPress(this.shuffleBtn, () => this.shuffle());
  }

  /** A key presses a face button: it sinks for a moment and acts. */
  private keyPress(face: TouchFace, act: () => void): void {
    face.setHeld(true);
    this.time.delayedCall(110, () => face.setHeld(false));
    act();
  }

  /** A round button: the face presses while held and acts on release over it. */
  private faceButton(x: number, y: number, icon: 'undo' | 'swap', act: () => void): TouchFace {
    const face = new TouchFace(this, x, y, { icon, radius: this.L.faceR, depth: 2100 });
    let held = false;
    const hold = (v: boolean) => { held = v; face.setHeld(v); };
    face.disc.setInteractive({ useHandCursor: true });
    face.disc.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      hold(true);
    });
    face.disc.on('pointerout', () => hold(false));
    face.disc.on('pointerup', () => {
      if (!held) return;
      hold(false);
      act();
    });
    return face;
  }

  private nearestFree(x: number, y: number): Tile | null {
    let best: Tile | null = null, bd = Infinity;
    for (const tl of this.tiles) {
      if (!tl.onBoard || !tl.free) continue;
      const d = Phaser.Math.Distance.Between(x, y, tl.view.x, tl.view.y);
      if (d < bd) { bd = d; best = tl; }
    }
    return best;
  }

  private moveCursor(dx: number, dy: number): void {
    if (!this.cursor) return;
    const cx = this.cursor.view.x, cy = this.cursor.view.y;
    let best: Tile | null = null, bs = Infinity;
    for (const tl of this.tiles) {
      if (!tl.onBoard || !tl.free || tl === this.cursor) continue;
      const vx = tl.view.x - cx, vy = tl.view.y - cy;
      const along = vx * dx + vy * dy;
      if (along <= 10) continue;
      const side = Math.abs(vx * dy - vy * dx);
      const s = along + side * 2.2;
      if (s < bs) { bs = s; best = tl; }
    }
    if (best) this.cursor = best;
  }

  private drawCursor(): void {
    if (!this.kbActive || !this.cursor || !this.cursor.onBoard) { this.cursorBox.setVisible(false); return; }
    const [x, y] = this.boardPos(this.cursor);
    this.cursorBox.setPosition(x, y + 2).setVisible(true).setDepth(this.depthOf(this.cursor) + 0.5);
  }

  // ---------------------------------------------------------------- game logic

  private pick(tl: Tile): void {
    if (!tl.free) {
      this.sfxAt('blocked', tl.view.x, { volume: 0.35 });
      this.tweens.add({ targets: tl.view, x: tl.view.x + 6, duration: 40, yoyo: true, repeat: 2 });
      return;
    }
    if (this.tray.length >= TRAY_SLOTS) return;
    tl.onBoard = false;
    tl.inTray = true;
    this.history.push(tl);
    // insert next to its twins
    let at = this.tray.length;
    for (let i = this.tray.length - 1; i >= 0; i--) if (this.tray[i].type === tl.type) { at = i + 1; break; }
    this.tray.splice(at, 0, tl);
    tl.view.setDepth(2000 + at);
    this.addScore(5);
    // the pick tone climbs as the tray fills: an audible warning before it overflows
    this.sfxAt('pick', tl.view.x, { volume: 0.55, rate: 1 + (this.tray.length - 1) * 0.06, exact: true });
    burst(this, tl.view.x, tl.view.y, TINTS[ANIMALS[tl.type]] ?? 0xffffff, 8, 160);

    const same = this.tray.filter((x) => x.type === tl.type);
    let cleared: Tile[] = [];
    if (same.length >= 3) {
      cleared = same.slice(0, 3);
      this.tray = this.tray.filter((x) => !cleared.includes(x));
      cleared.forEach((c) => { c.inTray = false; });
      this.history = this.history.filter((x) => !cleared.includes(x));
    }
    this.layoutTray(cleared, at);
    this.refreshFree();

    if (cleared.length) this.time.delayedCall(260, () => this.clearTriple(cleared));
    if (this.tray.length >= TRAY_SLOTS) this.lose();
    else if (!cleared.length && this.tray.length === TRAY_SLOTS - 1) this.sfx('warn', { volume: 0.5 });
    this.refreshUi();
    if (!this.tiles.some((x) => x.onBoard || x.inTray)) this.time.delayedCall(700, () => this.levelClear());
  }

  /** Tweens every tray tile to its slot; cleared triples gather on their middle slot. */
  private layoutTray(cleared: Tile[], insertAt: number): void {
    this.tray.forEach((x, i) => {
      x.view.setDepth(2000 + i);
      this.tweens.add({ targets: x.view, x: this.slotX(i), y: this.L.trayY, scale: 0.92 * this.L.k, duration: 220, ease: 'Quad.easeOut' });
    });
    if (cleared.length) {
      const mid = this.slotX(Math.min(insertAt, TRAY_SLOTS - 1));
      cleared.forEach((x, i) => {
        x.view.setDepth(2050 + i);
        this.tweens.add({ targets: x.view, x: mid + (i - 1) * 60 * this.L.k, y: this.L.trayY, scale: 0.92 * this.L.k, duration: 220, ease: 'Quad.easeOut' });
      });
    }
  }

  private clearTriple(cleared: Tile[]): void {
    if (!cleared[0]?.view.active) return;
    const cx = cleared[1].view.x, cy = this.L.trayY;
    this.tweens.add({
      targets: cleared.map((c) => c.view), x: cx, scale: 1.2 * this.L.k, duration: 140, ease: 'Quad.easeIn',
      onComplete: () => {
        cleared.forEach((c) => this.tweens.add({ targets: c.view, scale: 0, alpha: 0, duration: 160, onComplete: () => c.view.setVisible(false) }));
        burst(this, cx, cy, [TINTS[ANIMALS[cleared[0].type]] ?? 0xffffff, 0xffd23f, 0xffffff], 26, 340);
        shake(this, 0.005, 120);
      },
    });
    this.combo = this.elapsed - this.lastClearAt < 3.5 ? this.combo + 1 : 1;
    this.lastClearAt = this.elapsed;
    const pts = (30 + this.level * 10) * Math.min(this.combo, 5);
    this.addScore(pts, cx, cy - 80);
    if (this.combo > 1) popup(this, cx, cy - 140, `${t('combo')} x${Math.min(this.combo, 5)}`, '#ff4fa3', 22);
    if (this.combo > 1) this.sfxAt('combo', cx, { volume: 0.6, rate: 1 + (Math.min(this.combo, 5) - 2) * 0.06, exact: true });
    else this.sfxAt('match', cx, { volume: 0.55 });
  }

  private undo(): void {
    if (this.isOver || this.busy) return;
    const tl = this.history[this.history.length - 1];
    if (this.undos <= 0 || !tl || !tl.inTray) {
      this.sfx('blocked', { volume: 0.4 });
      return;
    }
    this.undos--;
    this.history.pop();
    this.tray = this.tray.filter((x) => x !== tl);
    tl.inTray = false;
    tl.onBoard = true;
    const [x, y] = this.boardPos(tl);
    tl.view.setDepth(this.depthOf(tl));
    this.tweens.add({ targets: tl.view, x, y, scale: this.L.k, duration: 260, ease: 'Back.easeOut' });
    this.layoutTray([], 0);
    this.refreshFree();
    this.refreshUi();
    this.sfx('undo', { volume: 0.5 });
  }

  private shuffle(): void {
    if (this.isOver || this.busy) return;
    const board = this.tiles.filter((x) => x.onBoard);
    if (this.shuffles <= 0 || board.length < 2) {
      this.sfx('blocked', { volume: 0.4 });
      return;
    }
    this.shuffles--;
    this.busy = true;
    const kinds = rng.shuffle(board.map((x) => x.type));
    this.sfx('shuffle', { volume: 0.55 });
    this.flashLocal(0x3ee6ff, 0.25);
    board.forEach((tl, i) => {
      this.tweens.add({
        targets: tl.view, scaleX: 0, duration: 150, delay: (i % 12) * 12, yoyo: true,
        onYoyo: () => {
          tl.type = kinds[i];
          const base = 62 / Math.max(this.textures.getFrame('an-' + ANIMALS[tl.type]).width, this.textures.getFrame('an-' + ANIMALS[tl.type]).height);
          tl.pic.setTexture('an-' + ANIMALS[tl.type]).setScale(base);
        },
      });
    });
    this.time.delayedCall(450, () => { this.busy = false; });
    this.refreshUi();
  }

  private lose(): void {
    this.busy = true;
    this.cursorBox.setVisible(false);
    shake(this, 0.014, 320);
    this.flashLocal(COLORS.red, 0.35);
    this.sfx('lose', { volume: 0.6 });
    this.tray.forEach((x, i) => this.tweens.add({ targets: x.view, angle: rng.int(-25, 25), y: this.L.trayY + 10, duration: 200, delay: i * 50 }));
    this.endGame({ title: t('trayFull'), delay: 1200 });
  }

  private levelClear(): void {
    if (this.isOver) return;
    this.busy = true;
    const L = this.L;
    const bonus = 200 * this.level;
    this.flashLocal(0xffffff, 0.35);
    shake(this, 0.008, 200);
    this.sfx('clear', { volume: 0.7, exact: true });
    const bw = L.land ? 320 : 260, bh = (L.boardBottom - L.boardTop) / 2 - 60;
    for (let i = 0; i < 6; i++) this.time.delayedCall(i * 110, () => burst(this, rng.int(L.cx - bw, L.cx + bw), rng.int(L.cy - bh, L.cy + bh), [0xffd23f, 0xff4fa3, 0x5dff7a, 0x3ee6ff], 24, 380));
    const banner = txt(this, L.cx, L.clearY, t('levelClear'), { title: true, size: 40, color: '#5dff7a', wrap: L.sw - 60 }).setDepth(3000).setScale(0);
    this.tweens.add({ targets: banner, scale: 1, duration: 420, ease: 'Back.easeOut' });
    this.time.delayedCall(400, () => this.addScore(bonus, L.cx, L.bonusY));
    this.time.delayedCall(1800, () => {
      banner.destroy();
      this.level++;
      this.undos = Math.min(this.undos + 1, 5);
      this.shuffles = Math.min(this.shuffles + 1, 5);
      this.buildLevel();
    });
  }

  private flashLocal(color: number, alpha: number): void {
    this.flashRect.setFillStyle(color, 1).setAlpha(alpha);
    this.tweens.add({ targets: this.flashRect, alpha: 0, duration: 260 });
  }

  updateGame(): void {
    /* turn-based: everything happens in input handlers and tweens */
  }
}
