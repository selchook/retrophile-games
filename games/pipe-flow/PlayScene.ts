import Phaser from 'phaser';
import { ArcadeScene, TouchFace, burst, shake, popup, txt, t, rng, hudChip, HudChip, showKeyHelp } from '@core';
import { N, S, DIRS, DR, OPP, BASE, rot, generate, neighbor, type Kind } from './logic';
import { UNIT, layout, geom, cellXY, drawRoom, drawPanel, drawEnds, makePipe, tapArt, type Layout } from './board';

interface Cell {
  kind: Kind;
  r: number;
  c: Phaser.GameObjects.Container;
  grey: Phaser.GameObjects.Image;
  green: Phaser.GameObjects.Image;
  water: Phaser.GameObjects.Image;
  filled: boolean;
}

type Phase = 'build' | 'flow' | 'between' | 'over';

export class PlayScene extends ArcadeScene {
  private phase: Phase = 'build';
  private level = 1;
  private lives = 3;
  private cols = 5;
  private rows = 5;
  private cell = 100;
  private x0 = 0;
  private y0 = 0;
  private cs = 0;
  private cd = 0;
  private cells: Cell[] = [];
  private layer!: Phaser.GameObjects.Container;
  private countdown = 0;
  private countMax = 1;
  private flowStep = 0.5;
  private flowAcc = 0;
  private stall = 0;
  private leaks = new Set<number>();
  private linked = false;
  private cursor = 0;
  private showCursor = false;
  private cursorBox!: Phaser.GameObjects.Rectangle;
  private L!: Layout;
  private timerChip!: HudChip;
  private bar!: Phaser.GameObjects.Graphics;
  private flowBtn!: TouchFace;
  private earlyChip!: HudChip;
  private srcStub!: Phaser.GameObjects.Image;
  private drnStub!: Phaser.GameObjects.Image;
  private lastTick = 0;
  private earlySecs = 0;
  private srcFilled = false;
  /** Rotations of the generated solution (kept for QA scripts). */
  solution: number[] = [];

  createGame(): void {
    this.phase = 'build'; this.level = 1; this.lives = 3; this.cells = []; this.leaks = new Set(); this.linked = false;
    this.cursor = 0; this.showCursor = false; this.lastTick = 0; this.earlySecs = 0; this.srcFilled = false;
    this.input.mouse?.disableContextMenu();

    const L = this.L = layout();
    drawRoom(this, L, -10);
    this.layer = this.add.container(0, 0);
    // the countdown in a chip with its bar (portrait: the HUD's second row; landscape: the side column)
    this.bar = this.add.graphics().setData('chipWidth', L.barW);
    this.timerChip = hudChip(this, L.col, L.timerY, { align: 'center', text: '', size: 22, color: '#3ee6ff', items: [this.bar] });
    this.cursorBox = this.add.rectangle(0, 0, 10, 10).setStrokeStyle(6, 0xffd23f).setDepth(20).setVisible(false);
    this.tweens.add({ targets: this.cursorBox, alpha: 0.4, duration: 400, yoyo: true, repeat: -1 });
    // FLOW NOW: a round face with a tap on it, the early bonus it would pay in a chip beside it
    this.flowBtn = new TouchFace(this, L.faceX, L.faceY, { texture: tapArt(this), color: 0x1f6fd1, radius: L.faceR, depth: 9 });
    let held = false;
    this.flowBtn.disc.setInteractive({ useHandCursor: true });
    this.flowBtn.disc.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      held = true; this.flowBtn.setHeld(true);
    });
    this.flowBtn.disc.on('pointerout', () => { held = false; this.flowBtn.setHeld(false); });
    this.flowBtn.disc.on('pointerup', () => {
      if (!held) return;
      held = false; this.flowBtn.setHeld(false);
      this.startFlow(true);
    });
    this.earlyChip = hudChip(this, L.chipX, L.chipY, { align: L.chipAlign, label: t('earlyBonus'), text: '+0', size: 22, color: '#5dff7a', depth: 9 });
    // desktop: the keys, once per browser (landscape: at the foot of the side column)
    showKeyHelp(this, L.land ? { x: L.col, maxW: 400, bottom: 24 } : { bottom: 150 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const i = this.cellAt(p.x, p.y);
      if (i < 0) return;
      this.showCursor = false; this.cursorBox.setVisible(false); this.cursor = i;
      this.rotate(i, p.rightButtonDown() ? -1 : 1);
    });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.buildLevel();
  }

  // ---------- level generation ----------

  private buildLevel(): void {
    this.layer.removeAll(true);
    this.cells = [];
    this.leaks.clear();
    this.linked = false;
    this.srcFilled = false;
    this.stall = 0; this.flowAcc = 0; this.lastTick = 0; this.earlySecs = 0;
    const grid = generate(this.level);
    const { cols, rows, path, kinds, rots } = grid;
    this.cols = cols; this.rows = rows; this.cs = grid.cs; this.cd = grid.cd;
    const G = geom(this.L, cols, rows);
    this.cell = G.cell; this.x0 = G.x0; this.y0 = G.y0;
    const n = cols * rows;
    this.solution = grid.solution;

    this.layer.add(drawPanel(this, G));
    this.drawEnds();

    for (let i = 0; i < n; i++) {
      const { x, y } = this.cellXY(i);
      const kind = kinds[i];
      const { c, grey, green, water } = makePipe(this, x, y, kind, rots[i]);
      c.setScale(0);
      this.layer.add(c);
      this.tweens.add({ targets: c, scale: (this.cell - 2) / UNIT, duration: 260, delay: (i % cols + Math.floor(i / cols)) * 25, ease: 'Back.easeOut' });
      this.cells.push({ kind, r: rots[i], c, grey, green, water, filled: false });
    }

    this.flowStep = Math.max(0.22, 0.62 - 0.05 * (this.level - 1));
    this.countMax = Math.max(14, Math.round(10 + path.length * 1.9 - (this.level - 1) * 1.2));
    this.countdown = this.countMax;
    this.cursor = this.cs;
    this.phase = 'build';
    this.flowBtn.setVisible(true);
    this.earlyChip.setVisible(true);
    this.refreshLinks(false);
    this.updateHud();
  }

  private drawEnds(): void {
    const ends = drawEnds(this, { cell: this.cell, x0: this.x0, y0: this.y0, cols: this.cols, rows: this.rows }, this.cs, this.cd);
    this.srcStub = ends.srcStub; this.drnStub = ends.drnStub;
    this.layer.add(ends.objs);
  }

  private cellXY(i: number): { x: number; y: number } {
    return cellXY({ cell: this.cell, x0: this.x0, y0: this.y0, cols: this.cols, rows: this.rows }, i);
  }

  private cellAt(px: number, py: number): number {
    const c = Math.floor((px - this.x0) / this.cell), r = Math.floor((py - this.y0) / this.cell);
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return -1;
    return r * this.cols + c;
  }

  private mask(i: number): number {
    const cl = this.cells[i];
    return rot(BASE[cl.kind], cl.r);
  }

  private neighbor(i: number, d: number): number {
    return neighbor(this.cols, this.rows, i, d);
  }

  private isDrainExit(i: number, d: number): boolean {
    return d === S && i === (this.rows - 1) * this.cols + this.cd;
  }

  // ---------- input ----------

  private rotate(i: number, dir: 1 | -1): void {
    if (this.phase !== 'build' && this.phase !== 'flow') return;
    const cl = this.cells[i];
    if (cl.filled) {
      this.sfxAt('locked', cl.c.x, { volume: 0.35 });
      this.tweens.add({ targets: cl.c, x: cl.c.x + 5, duration: 40, yoyo: true, repeat: 1 });
      return;
    }
    cl.r = (cl.r + (dir > 0 ? 1 : 3)) % 4;
    this.tweens.killTweensOf(cl.c);
    const s = (this.cell - 2) / UNIT;
    cl.c.setScale(s);
    const target = cl.c.angle + dir * 90;
    this.tweens.add({ targets: cl.c, angle: target, duration: 120, ease: 'Back.easeOut', onComplete: () => cl.c.setAngle(cl.r * 90) });
    this.tweens.add({ targets: cl.c, scale: s * 0.9, duration: 60, yoyo: true });
    this.sfxAt(rng.pick(['rotate', 'rotate2', 'rotate3']), cl.c.x, { volume: 0.45 });
    this.refreshLinks(true);
  }

  private onKey(e: KeyboardEvent): void {
    if (this.phase !== 'build' && this.phase !== 'flow') return;
    let r = Math.floor(this.cursor / this.cols), c = this.cursor % this.cols;
    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': c = (c + this.cols - 1) % this.cols; break;
      case 'ArrowRight': case 'KeyD': c = (c + 1) % this.cols; break;
      case 'ArrowUp': case 'KeyW': r = (r + this.rows - 1) % this.rows; break;
      case 'ArrowDown': case 'KeyS': r = (r + 1) % this.rows; break;
      case 'Space': case 'KeyZ': this.showCursor = true; this.moveCursor(); this.rotate(this.cursor, 1); return;
      case 'KeyX': this.showCursor = true; this.moveCursor(); this.rotate(this.cursor, -1); return;
      case 'KeyF': case 'Enter': this.startFlow(true); return;
      default: return;
    }
    this.cursor = r * this.cols + c;
    this.showCursor = true;
    this.moveCursor();
    this.sfx('move', { volume: 0.3 });
  }

  private moveCursor(): void {
    const { x, y } = this.cellXY(this.cursor);
    this.cursorBox.setSize(this.cell - 4, this.cell - 4).setOrigin(0.5).setPosition(x, y).setVisible(this.showCursor);
  }

  /** Pipes reachable from the source turn green; announces a complete link. */
  private refreshLinks(announce: boolean): void {
    const start = this.cs;
    const seen = new Set<number>();
    let done = false;
    if (this.mask(start) & N) {
      const q = [start];
      seen.add(start);
      while (q.length) {
        const i = q.shift()!;
        const m = this.mask(i);
        for (const d of DIRS) {
          if (!(m & d)) continue;
          if (this.isDrainExit(i, d)) { done = true; continue; }
          const j = this.neighbor(i, d);
          if (j < 0 || seen.has(j) || !(this.mask(j) & OPP[d])) continue;
          seen.add(j); q.push(j);
        }
      }
    }
    this.cells.forEach((cl, i) => {
      const on = seen.has(i);
      cl.green.setVisible(on);
      cl.grey.setVisible(!on);
    });
    if (done && !this.linked && announce && this.phase === 'build') {
      this.sfx('link', { volume: 0.6 });
      popup(this, this.L.cx, this.y0 - 20, t('connected'), '#5dff7a', 26);
      this.drnStub.setTexture('pf-green-straight');
    } else if (!done) this.drnStub.setTexture('pf-grey-straight');
    else this.drnStub.setTexture('pf-green-straight');
    this.linked = done;
  }

  // ---------- flow ----------

  private startFlow(early: boolean): void {
    if (this.phase !== 'build') return;
    this.phase = 'flow';
    this.flowBtn.setVisible(false);
    this.earlyChip.setVisible(false);
    this.earlySecs = early ? Math.floor(this.countdown) : 0;
    // the early bonus is only paid when the water reaches the drain (success): say so now
    if (this.earlySecs > 0) popup(this, this.L.col, this.L.popY, t('earlyPending', { n: this.earlySecs * 10 * this.level }), '#3ee6ff', 18);
    this.countdown = 0;
    this.flowAcc = this.flowStep * 0.6;
    this.srcStub.setTexture('pf-water-straight');
    this.sfx('flow', { volume: 0.45 });
    shake(this, 0.006, 200);
    this.updateHud();
  }

  private fill(i: number): void {
    const cl = this.cells[i];
    cl.filled = true;
    cl.green.setVisible(true); cl.grey.setVisible(false);
    this.tweens.add({ targets: cl.water, alpha: 1, duration: this.flowStep * 900 });
    const s = (this.cell - 2) / UNIT;
    this.tweens.add({ targets: cl.c, scale: s * 1.1, duration: 120, yoyo: true });
    const { x, y } = this.cellXY(i);
    burst(this, x, y, [0x3ee6ff, 0x1f6fd1, 0xffffff], 6, 120);
    this.sfxAt('fill', x, { volume: 0.4, detune: Math.min(800, this.cells.filter((c) => c.filled).length * 30) });
    this.addScore(10 * this.level);
  }

  private flowTick(): void {
    if (!this.srcFilled) {
      if (this.mask(this.cs) & N && !this.cells[this.cs].filled) {
        this.srcFilled = true; this.stall = 0; this.fill(this.cs);
      } else this.stallOrFail(this.cs, N);
      return;
    }
    const add = new Set<number>();
    let drained = false;
    this.cells.forEach((cl, i) => {
      if (!cl.filled) return;
      const m = this.mask(i);
      for (const d of DIRS) {
        if (!(m & d)) continue;
        if (this.isDrainExit(i, d)) { drained = true; continue; }
        const j = this.neighbor(i, d);
        if (j >= 0 && this.mask(j) & OPP[d]) { if (!this.cells[j].filled) add.add(j); continue; }
        // open end with nothing to flow into
        const key = i * 16 + d;
        if (!this.leaks.has(key) && this.stall >= 1) { this.leaks.add(key); this.leakFx(i, d); }
      }
    });
    if (drained) { this.success(); return; }
    if (add.size) { this.stall = 0; add.forEach((j) => this.fill(j)); return; }
    this.stall++;
    if (this.stall >= 3) this.failLevel();
  }

  private stallOrFail(i: number, d: number): void {
    this.stall++;
    if (this.stall === 2) this.leakFx(i, d);
    if (this.stall >= 3) this.failLevel();
  }

  private leakFx(i: number, d: number): void {
    const { x, y } = this.cellXY(i);
    const ex = x + DR[d][1] * this.cell * 0.5, ey = y + DR[d][0] * this.cell * 0.5;
    burst(this, ex, ey, [0x3ee6ff, 0x1f6fd1, 0xffffff], 22, 260);
    this.sfxAt('leak', ex, { volume: 0.55 });
    popup(this, ex, ey - 20, t('leak'), '#3ee6ff', 18);
    const puddle = this.add.circle(ex, ey, this.cell * 0.18, 0x3ee6ff, 0.7).setScale(0);
    this.layer.add(puddle);
    this.tweens.add({ targets: puddle, scale: 1.4, alpha: 0.35, duration: 500 });
  }

  private success(): void {
    this.phase = 'between';
    this.drnStub.setTexture('pf-water-straight');
    const filled = this.cells.filter((c) => c.filled).length;
    const bonus = 250 * this.level + this.earlySecs * 10 * this.level;
    this.sfx('win', { volume: 0.8, exact: true });
    softFlash(this, 0x3ee6ff);
    const dx = this.x0 + this.cd * this.cell + this.cell / 2, yb = this.y0 + this.rows * this.cell;
    for (let k = 0; k < 5; k++) this.time.delayedCall(k * 120, () => burst(this, dx, yb + this.cell * 0.5, [0x3ee6ff, 0xffffff, 0x5dff7a], 20, 360));
    const L = this.L, my = L.cy - 30;
    this.addScore(bonus, L.bandX, my + 20);
    if (this.earlySecs > 0) popup(this, L.bandX, my + 100, `${t('earlyBonus')} +${this.earlySecs * 10 * this.level}`, '#5dff7a', 22);
    const band = this.add.rectangle(L.bandX, my, L.bandW, 150, 0x000000, 0.75).setDepth(29);
    const msg = txt(this, L.bandX, my - 20, t('levelClear'), { title: true, size: 38, color: '#5dff7a' }).setDepth(30).setScale(0);
    const sub = txt(this, L.bandX, my + 36, `${t('pipes')}: ${filled}`, { size: 28, color: '#ffd23f' }).setDepth(30);
    this.tweens.add({ targets: msg, scale: 1, duration: 360, ease: 'Back.easeOut' });
    this.time.delayedCall(2300, () => {
      band.destroy(); msg.destroy(); sub.destroy();
      if (this.isOver) return;
      this.level++;
      this.buildLevel();
    });
  }

  private failLevel(): void {
    this.phase = 'between';
    this.lives--;
    this.sfx('fail', { volume: 0.7 });
    shake(this, 0.02, 350);
    softFlash(this, 0xec3013);
    this.updateHud();
    const L = this.L, my = L.cy - 30;
    const band = this.add.rectangle(L.bandX, my, L.bandW, 130, 0x000000, 0.75).setDepth(29);
    const msg = txt(this, L.bandX, my, t('blocked'), { title: true, size: 34, color: '#ec3013' }).setDepth(30).setScale(0);
    this.tweens.add({ targets: msg, scale: 1, duration: 360, ease: 'Back.easeOut' });
    if (this.earlySecs > 0) popup(this, L.bandX, my + 80, t('earlyLost'), '#ec3013', 18);
    if (this.lives <= 0) { this.phase = 'over'; this.endGame({ delay: 1600 }); return; }
    this.time.delayedCall(2000, () => {
      band.destroy(); msg.destroy();
      if (!this.isOver) this.buildLevel();
    });
  }

  // ---------- loop ----------

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    if (this.phase === 'build') {
      this.countdown -= dt;
      if (this.countdown <= 5 && Math.ceil(this.countdown) !== this.lastTick && this.countdown > 0) {
        this.lastTick = Math.ceil(this.countdown);
        this.sfx('tick', { volume: this.lastTick <= 2 ? 0.6 : 0.45, rate: this.lastTick <= 2 ? 1.15 : 1 });
        this.tweens.add({ targets: this.timerChip.text, scale: { from: 1.3, to: 1 }, duration: 250 });
      }
      if (this.countdown <= 0) this.startFlow(false);
      this.updateHud();
    } else if (this.phase === 'flow') {
      this.flowAcc += dt;
      if (this.flowAcc >= this.flowStep) { this.flowAcc -= this.flowStep; this.flowTick(); }
    }
  }

  private updateHud(): void {
    this.hud.setLevel(this.level);
    this.hud.setLives(this.lives);
    const f = Phaser.Math.Clamp(this.countdown / this.countMax, 0, 1);
    const W = this.L.barW, g = this.bar;
    g.clear();
    g.fillStyle(0x000000, 0.45).fillRoundedRect(-W / 2, -8, W, 16, 8);
    if (f > 0) g.fillStyle(f > 0.3 ? 0x3ee6ff : 0xec3013, 1).fillRoundedRect(-W / 2, -8, Math.max(16, W * f), 16, 8);
    if (this.phase === 'build') this.timerChip.setText(t('flowIn', { s: Math.ceil(this.countdown) })).setTextColor(this.countdown <= 5 ? '#ff6a5a' : '#3ee6ff');
    else this.timerChip.setText(t('flowing')).setTextColor('#3ee6ff');
    // what FLOW NOW would pay now, at the drain
    if (this.phase === 'build') this.earlyChip.setText(`+${Math.floor(Math.max(0, this.countdown)) * 10 * this.level}`);
  }
}


/** Semi-transparent screen flash (the camera flash starts fully opaque). */
function softFlash(scene: Phaser.Scene, color: number, alpha = 0.35, ms = 220): void {
  const { width, height } = scene.scale;
  const r = scene.add.rectangle(0, 0, width, height, color, alpha).setOrigin(0).setDepth(7000);
  scene.tweens.add({ targets: r, alpha: 0, duration: ms, onComplete: () => r.destroy() });
}
