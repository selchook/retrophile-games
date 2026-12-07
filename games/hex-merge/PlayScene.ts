import Phaser from 'phaser';
import { ArcadeScene, TouchFace, burst, shake, popup, txt, t, rng, hudChip, HudChip, HUD_ROW2_Y, showKeyHelp } from '@core';
import { layout, makeCells, makeHexTextures, drawPiece, groupOf, room, HEX_COLORS, MAXV, BOMB, STONE, type HexCell, type Layout } from './board';

export { HEX_COLORS, makeHexTextures } from './board';

export class PlayScene extends ArcadeScene {
  private cells: HexCell[] = [];
  /** The layout for this run's orientation (board.ts). */
  private L!: Layout;
  private swapBtn!: TouchFace;
  private cur = 1;
  private next = 1;
  private curC!: Phaser.GameObjects.Container;
  private nextC!: Phaser.GameObjects.Container;
  private swapUsed = false;
  private locked = false;
  private placed = 0;
  private level = 1;
  private best = 1;
  private cursor = 0;
  private showCursor = false;
  private cursorImg!: Phaser.GameObjects.Image;
  private hintText!: Phaser.GameObjects.Text;
  private maxChip!: HudChip;
  private downX = 0;
  private downY = 0;
  private over = false;

  createGame(): void {
    const L = this.L = layout();
    makeHexTextures(this, L);
    this.lowWarned = false;
    this.textures.get('ob').setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.swapUsed = false; this.locked = false; this.placed = 0; this.level = 1; this.best = 1;
    this.showCursor = false; this.over = false;

    // the room, the board's plate and the tray box (board.ts), then the 37 slots
    this.add.image(0, 0, room(this, L)).setOrigin(0).setDepth(-10);
    this.cells = makeCells(L);
    this.cells.forEach((c, i) => {
      const s = this.add.image(c.x, c.y, 'hx-slot').setScale(0);
      this.tweens.add({ targets: s, scale: 1, duration: 300, delay: i * 14, ease: 'Back.easeOut' });
    });
    this.cursor = this.cells.findIndex((c) => c.q === 0 && c.r === 0);
    this.cursorImg = this.add.image(0, 0, 'hx-slot').setTint(0xffd23f).setScale(1.08).setDepth(8).setVisible(false).setBlendMode(Phaser.BlendModes.ADD);

    // the biggest tile so far, in a chip: portrait on the second HUD row, landscape in the side panel
    this.maxChip = hudChip(this, L.col, L.land ? L.maxY : HUD_ROW2_Y, { align: 'center', label: t('maxTile'), text: '1', color: '#ffd23f', minWidth: 140 });
    // tray: the piece in hand, the next one, the swap button (the house SWAP icon) and the bomb's hint
    txt(this, L.nextX, L.nextLabelY, t('nextPiece'), { title: true, size: 14, color: '#aab0d0' });
    this.hintText = txt(this, L.col, L.hintY, '', { title: true, size: 16, color: '#ff4fa3', wrap: L.land ? 320 : 640 });
    this.swapBtn = new TouchFace(this, L.swapX, L.swapY, { icon: 'swap', radius: L.land ? 40 : 44, depth: 20 });
    this.cur = this.gen(); this.next = this.gen();
    this.curC = this.add.container(L.curX, L.curY).setDepth(6);
    this.nextC = this.add.container(L.nextX, L.nextY).setDepth(6).setScale(0.62);
    this.drawPiece(this.curC, this.cur);
    this.drawPiece(this.nextC, this.next);
    this.tweens.add({ targets: this.curC, y: L.curY - 6, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // desktop: the keys, once per browser (landscape: at the foot of the side panel)
    showKeyHelp(this, L.land ? { x: L.col, maxW: 360, bottom: 14 } : { bottom: 8 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.downX = p.x; this.downY = p.y;
      if (this.swapBtn.contains(p.x, p.y)) this.swapBtn.setHeld(true);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      this.swapBtn.setHeld(false);
      if (Phaser.Math.Distance.Between(p.x, p.y, this.downX, this.downY) > 30) return;
      if (this.swapBtn.contains(p.x, p.y) || Phaser.Math.Distance.Between(p.x, p.y, L.curX, L.curY) < 70 || Phaser.Math.Distance.Between(p.x, p.y, L.nextX, L.nextY) < 60) { this.swap(); return; }
      const i = this.cellAt(p.x, p.y);
      if (i < 0) return;
      this.showCursor = false; this.cursorImg.setVisible(false); this.cursor = i;
      this.place(i);
    });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.updateHud();
  }

  updateGame(): void { /* event driven */ }

  // ---------- pieces ----------

  private gen(): number {
    if (this.level >= 2 && this.placed > 8 && rng.chance(0.05)) return BOMB;
    const maxV = Math.min(5, 3 + Math.floor((this.level - 1) / 2));
    const weights = [40, 30, 18, 8, 4].slice(0, maxV);
    let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let v = 0; v < weights.length; v++) { roll -= weights[v]; if (roll <= 0) return v + 1; }
    return 1;
  }

  private drawPiece(c: Phaser.GameObjects.Container, v: number): void {
    drawPiece(this, c, v, this.L);
  }

  private makePiece(i: number, v: number): Phaser.GameObjects.Container {
    const cell = this.cells[i];
    const c = this.add.container(cell.x, cell.y).setDepth(5);
    this.drawPiece(c, v);
    cell.piece = c;
    cell.v = v;
    return c;
  }

  private clearCell(i: number, fx = true): void {
    const cell = this.cells[i];
    const p = cell.piece;
    if (p) {
      if (fx) burst(this, cell.x, cell.y, cell.v === STONE ? [0x6d6878, 0x3a3642] : [HEX_COLORS[cell.v] ?? 0xffffff, 0xffffff], 12, 240);
      this.tweens.add({ targets: p, scale: 0, angle: 90, duration: 200, onComplete: () => p.destroy() });
    }
    cell.piece = null;
    cell.v = 0;
  }

  private cellAt(px: number, py: number): number {
    let best = -1, bd = this.L.size * 0.92;
    this.cells.forEach((c, i) => {
      const d = Phaser.Math.Distance.Between(px, py, c.x, c.y);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  // ---------- turn ----------

  /** Sound only: one warning beep when the board is nearly full. */
  private lowWarned = false;

  private swap(): void {
    if (this.locked || this.over) return;
    if (this.swapUsed) { this.sfx('nope', { volume: 0.4 }); this.tweens.add({ targets: this.swapBtn.root, x: this.L.swapX + 8, duration: 40, yoyo: true, repeat: 2 }); return; }
    this.swapUsed = true;
    [this.cur, this.next] = [this.next, this.cur];
    this.drawPiece(this.curC, this.cur);
    this.drawPiece(this.nextC, this.next);
    this.tweens.add({ targets: this.curC, angle: { from: -180, to: 0 }, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.nextC, angle: { from: 180, to: 0 }, duration: 260, ease: 'Back.easeOut' });
    this.sfx('swap', { volume: 0.45 });
    this.updateHud();
  }

  private place(i: number): void {
    if (this.locked || this.over) return;
    const cell = this.cells[i];
    if (this.cur === BOMB) { this.locked = true; this.bomb(i); return; }
    if (cell.v !== 0) {
      this.sfxAt('nope', cell.x, { volume: 0.4 });
      if (cell.piece) this.tweens.add({ targets: cell.piece, x: cell.x + 6, duration: 40, yoyo: true, repeat: 2 });
      return;
    }
    this.locked = true;
    const p = this.makePiece(i, this.cur);
    p.setPosition(cell.x, cell.y - 70).setScale(1.3).setAlpha(0);
    this.tweens.add({ targets: p, y: cell.y, scale: 1, alpha: 1, duration: 170, ease: 'Quad.easeIn' });
    this.sfxAt(['drop1', 'drop2', 'drop3'][Math.floor(Math.random() * 3)], cell.x, { volume: 0.5, delay: 0.12 });
    this.addScore(this.cur);
    this.time.delayedCall(190, () => {
      burst(this, cell.x, cell.y + 20, [0xffffff, HEX_COLORS[cell.v] ?? 0xffffff], 5, 110);
      this.resolve(i, 1);
    });
  }

  private group(i: number): number[] {
    return groupOf(this.cells, i);
  }

  private resolve(i: number, chain: number): void {
    const cell = this.cells[i];
    const v = cell.v;
    const grp = v > 0 && v <= MAXV ? this.group(i) : [i];
    if (grp.length < 3) { this.finishTurn(); return; }

    // stones touching the group crack and crumble
    const stones = new Set<number>();
    for (const g of grp) for (const n of this.cells[g].nb) if (this.cells[n].v === STONE) stones.add(n);
    stones.forEach((s) => this.clearCell(s));
    if (stones.size) this.sfxAt('crack', cell.x, { volume: 0.55 });

    if (v === MAXV) { this.supernova(i, grp, chain); return; }
    const nv = v + 1;
    const pts = nv * 10 * grp.length * chain;
    for (const g of grp) {
      if (g === i) continue;
      const o = this.cells[g];
      const p = o.piece;
      o.piece = null; o.v = 0;
      if (p) this.tweens.add({ targets: p, x: cell.x, y: cell.y, scale: 0.6, duration: 180, ease: 'Cubic.easeIn', onComplete: () => p.destroy() });
    }
    this.time.delayedCall(190, () => {
      cell.v = nv;
      if (cell.piece) this.drawPiece(cell.piece, nv);
      this.tweens.add({ targets: cell.piece, scale: { from: 1.45, to: 1 }, duration: 260, ease: 'Back.easeOut' });
      burst(this, cell.x, cell.y, [HEX_COLORS[nv], 0xffffff, HEX_COLORS[v]], 18 + chain * 6, 260 + chain * 40);
      this.sfxAt(chain > 1 ? 'chain' : 'merge', cell.x, { volume: 0.55, detune: (nv - 2) * 120 + (chain - 1) * 100, exact: true });
      this.addScore(pts, cell.x, cell.y - 50);
      if (chain > 1) {
        popup(this, this.msgX(), this.L.msgY, `${t('chain')} x${chain}`, '#ff4fa3', 26);
        shake(this, 0.004 * chain, 140);
      }
      if (nv > this.best) { this.best = nv; this.updateHud(); this.tweens.add({ targets: this.maxChip, scale: { from: 1.3, to: 1 }, duration: 300, ease: 'Back.easeOut' }); }
      this.time.delayedCall(240, () => this.resolve(i, chain + 1));
    });
  }

  private supernova(i: number, grp: number[], chain: number): void {
    const cell = this.cells[i];
    const area = new Set(grp);
    for (const g of grp) for (const n of this.cells[g].nb) area.add(n);
    const pts = 1000 * chain + area.size * 20;
    area.forEach((a, k) => this.time.delayedCall(k * 25, () => this.clearCell(a)));
    this.sfxAt('nova', cell.x, { volume: 0.75 });
    this.sfx('novaJingle', { volume: 0.65, exact: true, delay: 0.35 });
    shake(this, 0.025, 450);
    softFlash(this, HEX_COLORS[MAXV], 0.4);
    for (let k = 0; k < 5; k++) this.time.delayedCall(k * 90, () => burst(this, cell.x + rng.int(-80, 80), cell.y + rng.int(-80, 80), [0x8b5cff, 0xff4fa3, 0xffd23f, 0xffffff], 30, 460));
    popup(this, this.msgX(), this.L.msgY, t('nova'), '#8b5cff', 30);
    this.addScore(pts, cell.x, cell.y - 40);
    this.time.delayedCall(area.size * 25 + 250, () => this.finishTurn());
  }

  private bomb(i: number): void {
    const cell = this.cells[i];
    const area = [i, ...cell.nb];
    let pts = 0;
    for (const a of area) { const v = this.cells[a].v; if (v > 0 && v <= MAXV) pts += v * 5; }
    area.forEach((a) => this.clearCell(a));
    burst(this, cell.x, cell.y, [0xec3013, 0xffd23f, 0xffa53a, 0xffffff], 40, 420);
    shake(this, 0.02, 300);
    softFlash(this, 0xffa53a, 0.3);
    this.sfxAt('boom', cell.x, { volume: 0.7 });
    if (pts) this.addScore(pts, cell.x, cell.y - 40);
    this.time.delayedCall(260, () => this.finishTurn());
  }

  private finishTurn(): void {
    this.placed++;
    this.cur = this.next;
    this.next = this.gen();
    this.swapUsed = false;
    this.drawPiece(this.curC, this.cur);
    this.drawPiece(this.nextC, this.next);
    this.curC.setScale(0);
    this.tweens.add({ targets: this.curC, scale: 1, duration: 220, ease: 'Back.easeOut' });
    if (this.placed % 12 === 0) this.levelUp();
    this.locked = false;
    this.updateHud();
    const empty = this.cells.filter((c) => c.v === 0).length;
    if (empty > 0 && empty <= 3 && !this.lowWarned) { this.lowWarned = true; this.sfx('low', { volume: 0.35 }); }
    else if (empty >= 6) this.lowWarned = false;
    this.checkOver();
  }

  private levelUp(): void {
    this.level++;
    this.sfx('levelup', { volume: 0.6 });
    popup(this, this.msgX(), this.L.msgY, `${t('level')} ${this.level}`, '#3ee6ff', 28);
    if (this.level < 3) return;
    const empty = this.cells.map((c, i) => (c.v === 0 ? i : -1)).filter((i) => i >= 0);
    if (empty.length < 6) return;
    const s = rng.pick(empty);
    const cell = this.cells[s];
    const p = this.makePiece(s, STONE);
    p.setY(cell.y - 300).setAlpha(0);
    this.tweens.add({
      targets: p, y: cell.y, alpha: 1, duration: 420, ease: 'Bounce.easeOut', delay: 300,
      onComplete: () => { this.sfxAt('stone', cell.x, { volume: 0.6 }); shake(this, 0.01, 160); burst(this, cell.x, cell.y + 30, [0x6d6878, 0x3a3642], 12, 200); },
    });
    this.time.delayedCall(300, () => popup(this, this.msgX(), this.L.msg2Y, t('stoneWarn'), '#aab0d0', 20));
  }

  private checkOver(): void {
    if (this.cells.some((c) => c.v === 0)) return;
    if (this.cur === BOMB || (this.next === BOMB && !this.swapUsed)) return;
    this.over = true;
    this.locked = true;
    this.cursorImg.setVisible(false);
    this.sfx('full', { volume: 0.6 });
    shake(this, 0.02, 400);
    this.cells.forEach((c, k) => this.time.delayedCall(k * 30, () => c.piece?.list.forEach((o) => (o as Phaser.GameObjects.Image).setTint?.(0x555566))));
    const band = this.add.rectangle(this.L.cx, this.L.cy, this.L.land ? 700 : 720, 130, 0x000000, 0.8).setDepth(40);
    const msg = txt(this, this.L.cx, this.L.cy, t('boardFull'), { title: true, size: 38, color: '#ec3013' }).setDepth(41).setScale(0);
    this.tweens.add({ targets: msg, scale: 1, duration: 400, ease: 'Back.easeOut' });
    void band;
    this.endGame({ delay: 1800, title: t('boardFull') });
  }

  // ---------- keyboard ----------

  private onKey(e: KeyboardEvent): void {
    if (this.over) return;
    const dirs: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
    };
    const d = dirs[e.code];
    if (d) {
      const c = this.cells[this.cursor];
      let best = -1, bs = Infinity;
      this.cells.forEach((o, i) => {
        if (i === this.cursor) return;
        const dx = o.x - c.x, dy = o.y - c.y;
        const along = dx * d[0] + dy * d[1];
        if (along <= 10) return;
        const side = Math.abs(dx * d[1] - dy * d[0]);
        const score = along + side * 2;
        if (score < bs) { bs = score; best = i; }
      });
      if (best >= 0) this.cursor = best;
      this.showCursor = true;
      this.moveCursor();
      this.sfx('move', { volume: 0.25 });
    } else if (e.code === 'Space' || e.code === 'KeyZ' || e.code === 'Enter') {
      this.showCursor = true; this.moveCursor(); this.place(this.cursor);
    } else if (e.code === 'KeyX' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.swap();
  }

  private moveCursor(): void {
    const c = this.cells[this.cursor];
    this.cursorImg.setPosition(c.x, c.y).setVisible(this.showCursor);
  }

  private updateHud(): void {
    this.hud.setLevel(this.level);
    this.maxChip?.setText(this.best).setTextColor('#' + (HEX_COLORS[this.best] ?? 0xffd23f).toString(16).padStart(6, '0'));
    // the bomb's hint while a bomb is in hand; the swap button dims once the swap is used
    this.hintText?.setText(this.cur === BOMB ? t('bombHint') : '');
    this.swapBtn?.setAvailable(!this.swapUsed);
  }

  /** Where the round's messages pop: over the board (portrait) or at the top of the side panel. */
  private msgX(): number { return this.L.land ? this.L.col : this.L.cx; }
}

/** Semi-transparent screen flash (the camera flash starts fully opaque). */
function softFlash(scene: Phaser.Scene, color: number, alpha = 0.35, ms = 220): void {
  const { width, height } = scene.scale;
  const r = scene.add.rectangle(0, 0, width, height, color, alpha).setOrigin(0).setDepth(7000);
  scene.tweens.add({ targets: r, alpha: 0, duration: ms, onComplete: () => r.destroy() });
}
