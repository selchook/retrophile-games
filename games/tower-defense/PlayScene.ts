import Phaser from 'phaser';
import { ArcadeScene, burst, shake, flash, t, rng, COLORS, isEasy, hudChip, hudText, HudChip, HUD_ROW_Y, showKeyHelp } from '@core';
import { ftxt as txt, fpopup as popup, freshTextCanvases } from './fasttext';
import { makeFx, makeGate, makeSidebar, makeTopBar } from './art';
import { Battle, CELL, COLS, ROWS, TOP, FIELD_W, WAVES, ENEMY, TOWERS, rangeOf, upCost, type Kind, type Enemy, type Tower } from './battle';

const SIDE = FIELD_W + 120;                                               // sidebar centre x
const GOLD_Y = 124;                                                       // gold counter row
const PROG_W = 140;                                                       // wave progress bar in the wave chip
/**
 * Normal and Easy (practice). Easy: 260 starting gold instead of 170, 30 lives instead of 20,
 * enemies with 20% less health that move 15% slower, and enemy health that ramps at 85% speed
 * (wave w is as tough as wave 1 + (w - 1) * ramp). The waves bring the same enemies.
 */
const TUNING = {
  normal: { gold: 170, lives: 20, hp: 1, speed: 1, ramp: 1 },
  easy: { gold: 260, lives: 30, hp: 0.8, speed: 0.85, ramp: 0.85 },
};

interface SideBtn { box: Phaser.GameObjects.Container; face: Phaser.GameObjects.Container; bg: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text; icons: Phaser.GameObjects.Image[] }
interface Slot { box: Phaser.GameObjects.Container; a: Phaser.GameObjects.Image; b: Phaser.GameObjects.Image; n: Phaser.GameObjects.Text }

/** Enemy groups shown in the sidebar's wave preview. */
const GROUPS: { kinds: Kind[]; a: string; b?: string; scale: number; tint?: number }[] = [
  { kinds: ['soldier', 'runner', 'heavy'], a: 'td-e0', scale: 1 },
  { kinds: ['tank', 'tank2'], a: 'td-tank', b: 'td-tank-t', scale: 0.62 },
  { kinds: ['plane'], a: 'td-plane', scale: 0.6 },
  { kinds: ['boss'], a: 'td-tank2', b: 'td-tank2-t', scale: 0.7, tint: 0xff7070 },
];

export class PlayScene extends ArcadeScene {
  /** The map, enemies, towers and shots (battle.ts, shared with the menu's attract mode). */
  private battle!: Battle;
  private gold = 0;
  private lives = 0;
  private wave = 0;
  private phase: 'build' | 'wave' = 'build';
  private countdown = 0;
  private queue: { kind: Kind; gap: number }[] = [];
  private spawnT = 0;
  private selType = 0;
  private selTower: Tower | null = null;
  private cur = { c: 0, r: 0 };
  private cursorOn = false;
  private fx!: Phaser.GameObjects.Graphics;
  private bars!: Phaser.GameObjects.Graphics;
  private goldText!: Phaser.GameObjects.Text;
  private goldChip!: HudChip;
  private waveChip!: HudChip;
  private cards: SideBtn[] = [];
  private info!: Phaser.GameObjects.Text;
  private upBtn!: SideBtn;
  private sellBtn!: SideBtn;
  private waveBtn!: SideBtn;
  private lastSfx: Record<string, number> = {};
  private nextQueue: { kind: Kind; gap: number }[] = [];
  private waveTotal = 1;
  private countdownMax = 20;
  private slots: Slot[] = [];
  private goldIcon!: Phaser.GameObjects.Image;
  private prog!: Phaser.GameObjects.Graphics;
  private ghostBase!: Phaser.GameObjects.Image;
  private ghostHead!: Phaser.GameObjects.Image;
  private vig!: Phaser.GameObjects.Image;
  private clouds: Phaser.GameObjects.Image[] = [];
  private hurt = 0;
  private coinsFlying = 0;
  tune = TUNING.normal;

  // the battle's state, read by the scene and the finale recipe (scripts/finale/tower-defense.mjs)
  private get grid(): number[][] { return this.battle.grid; }
  private get pts(): Phaser.Math.Vector2[] { return this.battle.pts; }
  private get enemies(): Enemy[] { return this.battle.enemies; }
  private get towers(): Tower[] { return this.battle.towers; }
  private get gate(): Phaser.GameObjects.Image { return this.battle.gate; }

  createGame(): void {
    freshTextCanvases(this);
    this.queue = []; this.cards = []; this.lastSfx = {};
    this.slots = []; this.clouds = []; this.hurt = 0; this.coinsFlying = 0;
    this.tune = isEasy() ? TUNING.easy : TUNING.normal;
    this.gold = this.tune.gold; this.lives = this.tune.lives; this.wave = 0; this.phase = 'build'; this.countdown = 20; this.countdownMax = 20;
    this.spawnT = 0; this.selType = 0; this.selTower = null; this.cur = { c: 1, r: 3 }; this.cursorOn = false;
    this.battle = new Battle(this, {
      sfx: (key, volume, x, throttled) => (throttled ? this.throttledSfx(key, volume, x) : this.sfxAt(key, x, { volume })),
      burst: (x, y, tint, count, speed) => burst(this, x, y, tint, count, speed),
      shake: (k, ms) => shake(this, k, ms),
      leak: (e) => this.leak(e),
      killed: (e, x, y) => this.killed(e, x, y),
      spawned: (e) => this.spawned(e),
    }, this.tune);
    this.nextQueue = this.buildWave(1);

    makeFx(this); makeGate(this);
    makeSidebar(this, this.scale.width - FIELD_W, this.scale.height - TOP);
    makeTopBar(this, this.scale.width, TOP);
    this.battle.buildMap();
    this.fx = this.add.graphics().setDepth(40);
    this.bars = this.add.graphics().setDepth(60);
    this.ghostBase = this.add.image(0, 0, 'td-b0').setDepth(19).setAlpha(0.5).setVisible(false);
    this.ghostHead = this.add.image(0, 0, 'td-h0').setDepth(19).setAlpha(0.5).setVisible(false);
    for (let i = 0; i < 2; i++) {
      this.clouds.push(this.add.image(rng.int(0, FIELD_W), rng.int(TOP + 120, TOP + ROWS * CELL - 120), 'td-cloud')
        .setDepth(70).setScale(2.6 + i * 0.6).setAlpha(0.13));
    }
    this.vig = this.add.image(FIELD_W / 2, TOP + (ROWS * CELL) / 2, 'td-vig').setDisplaySize(FIELD_W, ROWS * CELL).setDepth(75).setAlpha(0);
    this.buildSidebar();
    this.add.image(0, 0, 'td-top').setOrigin(0).setDepth(80);
    // the wave counter with its progress bar in a chip in the middle of the top HUD row
    this.prog = this.add.graphics().setData('chipWidth', PROG_W);
    this.waveChip = hudChip(this, this.scale.width / 2, HUD_ROW_Y, { align: 'center', text: '', items: [this.prog] });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.x < FIELD_W && p.y >= TOP) { this.cur = this.cellAt(p.x, p.y); this.cursorOn = true; }
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x >= FIELD_W || p.y < TOP) return;
      this.cur = this.cellAt(p.x, p.y); this.cursorOn = true;
      this.actAt(this.cur.c, this.cur.r, false);
    });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));

    this.refreshUi();
    this.updateHud();
    showKeyHelp(this, { x: FIELD_W / 2, maxW: FIELD_W - 60 });
  }

  // ---------- map ----------
  private cellAt(x: number, y: number): { c: number; r: number } {
    return { c: Phaser.Math.Clamp(Math.floor(x / CELL), 0, COLS - 1), r: Phaser.Math.Clamp(Math.floor((y - TOP) / CELL), 0, ROWS - 1) };
  }

  // ---------- sidebar ----------
  private sideBtn(y: number, h: number, color: number, label: string, size: number, onClick: () => void): SideBtn {
    const box = this.add.container(SIDE, y).setDepth(90);
    const face = this.add.container(0, 0);
    const shadow = this.add.rectangle(0, 5, 220, h, 0x000000, 0.55);
    const bg = this.add.rectangle(0, 0, 220, h, color).setStrokeStyle(3, 0x000000);
    const hi = this.add.rectangle(0, -h / 2 + 5, 206, 4, 0xffffff, 0.18);
    const lo = this.add.rectangle(0, h / 2 - 5, 206, 4, 0x000000, 0.25);
    const lbl = txt(this, 0, 0, label, { title: true, size, strokeThickness: 0, shadow: false });
    face.add([bg, hi, lo, lbl]);
    box.add([shadow, face]).setSize(220, h + 5).setInteractive({ useHandCursor: true });
    box.on('pointerdown', () => { face.y = 3; });
    box.on('pointerout', () => { face.y = 0; });
    box.on('pointerup', () => { face.y = 0; onClick(); });
    return { box, face, bg, label: lbl, icons: [] };
  }

  private buildSidebar(): void {
    this.add.image(FIELD_W, TOP, 'td-side').setOrigin(0).setDepth(85);
    // gold counter: a chip with a spinning coin
    this.goldIcon = this.add.image(0, 0, 'td-coin').setScale(1.15).setData('chipWidth', 30);
    this.tweens.add({ targets: this.goldIcon, scaleX: 0.25, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.goldText = hudText(this, '0', 26, '#ffd23f');
    this.goldChip = hudChip(this, SIDE, GOLD_Y, { align: 'center', minWidth: 220, height: 56, items: [this.goldIcon, this.goldText] });
    // tower cards
    TOWERS.forEach((d, i) => {
      const b = this.sideBtn(205 + i * 90, 80, 0x2a2638, '', 1, () => this.pickType(i));
      b.label.destroy();
      const plate = this.add.circle(-70, 0, 31, 0x000000, 0.35).setStrokeStyle(2, 0xffffff, 0.12);
      const base = this.add.image(-70, 0, d.base).setScale(0.82);
      const head = this.add.image(-70, 0, d.head).setScale(0.82);
      const name = txt(this, -30, -14, t(d.name), { size: 24 }).setOrigin(0, 0.5);
      const coin = this.add.image(-20, 17, 'td-coin').setScale(0.42);
      const cost = txt(this, -6, 18, String(d.cost), { title: true, size: 16, color: '#ffd23f' }).setOrigin(0, 0.5);
      const keyBg = this.add.rectangle(-99, -29, 20, 20, 0x000000, 0.6).setStrokeStyle(2, 0xffffff, 0.25);
      const key = txt(this, -98, -28, String(i + 1), { title: true, size: 12, strokeThickness: 0, shadow: false, color: '#bdb8d0' });
      b.face.add([plate, base, head, name, coin, cost, keyBg, key]);
      if (d.air) b.face.add(this.add.image(86, -20, 'td-plane').setScale(0.34).setAngle(-45).setAlpha(0.9));
      b.label = cost;
      b.icons = [base, head];
      this.cards.push(b);
    });
    // info line / wave preview
    this.info = txt(this, SIDE, 458, '', { size: 20, color: '#bdb8d0', wrap: 220 }).setDepth(90);
    for (let i = 0; i < GROUPS.length; i++) {
      const box = this.add.container(SIDE - 81 + i * 54, 500).setDepth(90);
      const plate = this.add.rectangle(0, 0, 48, 48, 0x000000, 0.35).setStrokeStyle(2, 0xffffff, 0.1);
      const a = this.add.image(0, -2, 'td-e0');
      const b = this.add.image(0, -2, 'td-tank-t');
      const n = txt(this, 14, 18, '', { title: true, size: 12, strokeThickness: 4, shadow: false });
      box.add([plate, a, b, n]);
      this.slots.push({ box, a, b, n });
    }
    this.upBtn = this.sideBtn(575, 80, COLORS.purple, '', 16, () => this.upgrade());
    this.sellBtn = this.sideBtn(670, 64, 0x6b3a2a, '', 16, () => this.sell());
    this.waveBtn = this.sideBtn(630, 104, COLORS.red, '', 16, () => this.startWave(true));
  }

  private refreshUi(): void {
    this.goldText.setText(String(this.gold));
    this.goldChip.layout();
    this.cards.forEach((b, i) => {
      const on = i === this.selType && !this.selTower;
      const can = this.gold >= TOWERS[i].cost;
      b.bg.setStrokeStyle(on ? 5 : 3, on ? COLORS.yellow : 0x000000).setFillStyle(on ? 0x433b62 : 0x2a2638);
      b.label.setColor(can ? '#ffd23f' : '#ec3013');
      b.icons.forEach((o) => o.setAlpha(can ? 1 : 0.45));
    });
    const tw = this.selTower;
    this.upBtn.box.setVisible(!!tw); this.sellBtn.box.setVisible(!!tw); this.waveBtn.box.setVisible(!tw);
    if (tw) {
      const cost = this.upCost(tw);
      this.info.setText(`${t(tw.def.name)} ${t('lvl')}${tw.lv}\n${tw.def.air ? t('airGround') : t('groundOnly')}`).setY(470);
      this.upBtn.label.setText(cost ? `${t('upgrade')}\n$${cost}` : t('max'));
      this.upBtn.bg.setFillStyle(cost && this.gold >= cost ? COLORS.purple : 0x444455);
      this.sellBtn.label.setText(`${t('sell')} $${this.sellValue(tw)}`);
    } else if (this.phase === 'build') {
      this.waveBtn.label.setText(`${t('nextWave')} ${this.wave + 1}\n${t('nextIn', { n: Math.ceil(this.countdown) })}`);
      this.waveBtn.bg.setFillStyle(COLORS.red);
    } else {
      this.waveBtn.label.setText(t('waveOf', { n: this.wave, m: WAVES }));
      this.waveBtn.bg.setFillStyle(0x444455);
    }
    this.updatePreview();
  }

  /** Sidebar preview: what the next wave brings (between waves) or what is still coming (during one). */
  private updatePreview(): void {
    const show = !this.selTower;
    const kinds: Kind[] = this.phase === 'build' ? this.nextQueue.map((q) => q.kind) : [...this.queue.map((q) => q.kind), ...this.enemies.map((e) => e.kind)];
    if (show) this.info.setText(kinds.length ? t(this.phase === 'build' ? 'nextLbl' : 'incoming') : '').setY(458);
    let i = 0;
    GROUPS.forEach((g) => {
      const n = kinds.filter((k) => g.kinds.includes(k)).length;
      if (!n || !show) return;
      const s = this.slots[i++];
      s.a.setTexture(g.a).setScale(g.scale).setAngle(-90);
      if (g.tint) s.a.setTint(g.tint); else s.a.clearTint();
      s.b.setVisible(!!g.b);
      if (g.b) { s.b.setTexture(g.b).setScale(g.scale).setAngle(-90); if (g.tint) s.b.setTint(g.tint); else s.b.clearTint(); }
      s.n.setText('×' + n);
      s.box.setVisible(true);
    });
    for (; i < this.slots.length; i++) this.slots[i].box.setVisible(false);
  }

  private updateHud(): void {
    this.hud.setLives(this.lives);
    this.waveChip.setText(t('waveOf', { n: Math.max(1, this.wave), m: WAVES }));
  }

  // ---------- input ----------
  private onKey(e: KeyboardEvent): void {
    if (this.isOver) return;
    const k = e.code;
    const mv = (dc: number, dr: number) => {
      this.cur = { c: Phaser.Math.Clamp(this.cur.c + dc, 0, COLS - 1), r: Phaser.Math.Clamp(this.cur.r + dr, 0, ROWS - 1) };
      this.cursorOn = true;
    };
    if (k === 'ArrowLeft' || k === 'KeyA') mv(-1, 0);
    else if (k === 'ArrowRight' || k === 'KeyD') mv(1, 0);
    else if (k === 'ArrowUp' || k === 'KeyW') mv(0, -1);
    else if (k === 'ArrowDown' || k === 'KeyS') mv(0, 1);
    else if (k === 'Space' || k === 'Enter' || k === 'KeyZ') { this.cursorOn = true; this.actAt(this.cur.c, this.cur.r, true); }
    else if (k === 'Digit1' || k === 'Digit2' || k === 'Digit3') this.pickType(Number(k.slice(-1)) - 1);
    else if (k === 'KeyX' || k === 'ShiftLeft' || k === 'ShiftRight') this.pickType((this.selType + 1) % TOWERS.length);
    else if (k === 'KeyN') this.startWave(true);
    else if (k === 'KeyU') this.upgrade();
    else if (k === 'Backspace' || k === 'Delete') this.sell();
  }

  private pickType(i: number): void {
    this.selType = i; this.selTower = null;
    this.sfx('select', { volume: 0.35 });
    this.refreshUi();
  }

  private actAt(c: number, r: number, keyboard: boolean): void {
    const tw = this.towers.find((o) => o.c === c && o.r === r);
    if (tw) {
      if (keyboard && this.selTower === tw) this.upgrade();
      else { this.selTower = tw; this.sfxAt('select', tw.x, { volume: 0.35 }); }
      this.refreshUi();
      return;
    }
    if (this.selTower) { this.selTower = null; this.refreshUi(); if (!keyboard) return; }
    const cx = c * CELL + CELL / 2, cy = TOP + r * CELL + CELL / 2;
    if (this.grid[r][c] !== 0) { this.warn(t('cantBuild'), cx, cy); return; }
    const d = TOWERS[this.selType];
    if (this.gold < d.cost) { this.warn(t('noGold'), cx, cy); return; }
    this.gold -= d.cost;
    this.battle.placeTower(c, r, d);
    this.sfxAt('build', cx, { volume: 0.55 });
    this.refreshUi();
  }

  private warn(msg: string, x: number, y: number): void {
    popup(this, Phaser.Math.Clamp(x, 200, FIELD_W - 200), y, msg, '#ec3013', 18);
    this.sfxAt('error', x, { volume: 0.4 });
  }

  private upCost(tw: Tower): number {
    return upCost(tw);
  }

  private sellValue(tw: Tower): number {
    return Math.floor(tw.spent * 0.7);
  }

  private upgrade(): void {
    const tw = this.selTower;
    if (!tw) return;
    const cost = this.upCost(tw);
    if (!cost) { this.warn(t('max'), tw.x, tw.y - 40); return; }
    if (this.gold < cost) { this.warn(t('noGold'), tw.x, tw.y - 40); return; }
    this.gold -= cost;
    this.battle.raise(tw, cost);
    this.sfxAt('upgrade', tw.x, { volume: 0.55 });
    this.refreshUi();
  }

  private sell(): void {
    const tw = this.selTower;
    if (!tw) return;
    const v = this.sellValue(tw);
    this.gold += v;
    popup(this, tw.x, tw.y - 20, '+$' + v, '#ffd23f', 20);
    burst(this, tw.x, tw.y, [0xbfc7cc, COLORS.yellow], 18, 220);
    this.battle.removeTower(tw);
    this.battle.ring(tw.x, tw.y, COLORS.yellow, 0.9, 260);
    this.selTower = null;
    this.sfxAt('sell', tw.x, { volume: 0.55 });
    this.refreshUi();
  }

  // ---------- waves ----------
  private startWave(early: boolean): void {
    if (this.phase !== 'build' || this.wave >= WAVES || this.isOver) return;
    if (early && this.countdown > 1) {
      const bonus = Math.floor(this.countdown);
      this.gold += bonus;
      popup(this, SIDE, 560, '+$' + bonus, '#ffd23f', 20);
    }
    this.wave++;
    this.phase = 'wave';
    this.queue = this.nextQueue;
    this.waveTotal = Math.max(1, this.queue.length);
    this.nextQueue = this.wave < WAVES ? this.buildWave(this.wave + 1) : [];
    this.spawnT = 0.3;
    if (this.wave === WAVES) this.sfx('final', { volume: 0.5 });
    else this.sfx('wave', { volume: 0.4 });
    const final = this.wave === WAVES;
    this.banner(final ? t('finalWave') : `${t('wave')} ${this.wave}`, final ? '#ec3013' : '#ffd23f', final ? 0xec3013 : 0xffd23f);
    this.updateHud();
    this.refreshUi();
  }

  private buildWave(w: number): { kind: Kind; gap: number }[] {
    return this.battle.buildWave(w);
  }

  private spawn(kind: Kind): void {
    this.battle.spawn(kind, this.wave);
  }

  /** A new enemy on the field: the giant tank is announced; the sidebar preview counts it. */
  private spawned(e: Enemy): void {
    if (e.kind === 'boss') {
      const warn = txt(this, FIELD_W / 2, 300, t('bossIn'), { title: true, size: 36, color: '#ec3013' }).setDepth(200);
      this.tweens.add({ targets: warn, alpha: 0.2, duration: 250, yoyo: true, repeat: 3, onComplete: () => warn.destroy() });
      shake(this, 0.01, 400);
    }
    this.updatePreview();
  }

  // ---------- update ----------
  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    if (this.phase === 'build') {
      this.countdown -= dt;
      if (this.countdown <= 0) this.startWave(false);
      else if (Math.ceil(this.countdown) !== Math.ceil(this.countdown + dt)) {
        this.refreshUi();
        if (this.countdown <= 3 && this.wave > 0) this.sfx('tick', { volume: 0.3, exact: true });
      }
    } else if (this.queue.length) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) { const q = this.queue.shift()!; this.spawn(q.kind); this.spawnT = this.queue[0]?.gap ?? 0; }
    }

    this.battle.update(dt);
    this.drawOverlay();

    for (const c of this.clouds) {
      c.x += (10 + c.scale * 2) * dt;
      if (c.x - c.displayWidth / 2 > FIELD_W) { c.x = -c.displayWidth / 2; c.y = rng.int(TOP + 120, TOP + ROWS * CELL - 120); }
    }
    this.hurt = Math.max(0, this.hurt - dt * 1.6);
    const low = this.lives > 0 && this.lives <= 5 ? 0.22 + 0.12 * Math.sin(this.time.now / 160) : 0;
    this.vig.setAlpha(Math.max(this.hurt, low));

    if (this.phase === 'wave' && !this.queue.length && this.enemies.length === 0 && !this.isOver) this.waveCleared();
  }

  private leak(e: Enemy): void {
    if (!e.alive) return;
    this.removeEnemy(e);
    this.lives -= ENEMY[e.kind].lives;
    this.sfxAt('leak', e.spr.x, { volume: 0.6 });
    const before = this.lives + ENEMY[e.kind].lives;
    if (before > 5 && this.lives <= 5 && this.lives > 0) this.time.delayedCall(250, () => this.sfx('lowhp', { volume: 0.55 }));
    shake(this, 0.012, 200);
    this.hurt = 0.75;
    this.gate.setTintFill(0xffffff);
    this.tweens.add({ targets: this.gate, scale: { from: 1.25, to: 1 }, duration: 260, ease: 'Back.easeOut', onComplete: () => { if (this.gate.active) this.gate.clearTint(); } });
    this.updateHud();
    if (this.lives <= 0) {
      this.lives = 0; this.updateHud();
      this.endGame({ delay: 900 });
    }
  }

  private removeEnemy(e: Enemy): void {
    this.battle.removeEnemy(e);
  }

  private damage(e: Enemy, dmg: number): void {
    this.battle.damage(e, dmg);
  }

  /** An enemy destroyed: its gold, its score, a popup and a coin flying to the gold counter. */
  private killed(e: Enemy, x: number, y: number): void {
    const d = ENEMY[e.kind];
    this.gold += d.gold;
    this.addScore(d.gold * 10);
    popup(this, x, y - 20, '+' + d.gold * 10, '#ffd23f', 18);
    this.flyCoin(x, y);
    this.refreshUi();
  }

  private waveCleared(): void {
    const bonus = 20 + this.wave * 5;
    this.gold += bonus;
    this.addScore(this.wave * 100);
    this.sfx('clear', { volume: 0.6, exact: true });
    this.banner(`${t('clearBonus')}  +$${bonus}`, '#5dff7a', 0x5dff7a);
    if (this.wave >= WAVES) {
      this.addScore(this.lives * 250);
      burst(this, FIELD_W / 2, 360, [COLORS.yellow, COLORS.green, COLORS.cyan], 80, 500);
      flash(this, 0x5dff7a, 200);
      this.endGame({ win: true, title: t('victory'), delay: 1400 });
      return;
    }
    this.phase = 'build';
    this.countdown = 12; this.countdownMax = 12;
    this.refreshUi();
  }

  private throttledSfx(key: string, volume: number, x?: number): void {
    const now = this.time.now;
    if (now - (this.lastSfx[key] ?? 0) < 70) return;
    this.lastSfx[key] = now;
    this.sfx(key, { volume, x });
  }

  // ---------- effects ----------
  /** A coin flies from a kill to the gold counter. */
  private flyCoin(x: number, y: number): void {
    if (this.coinsFlying >= 10) return;
    this.coinsFlying++;
    const c = this.add.image(x, y, 'td-coin').setDepth(9001).setScale(0.55);
    const coinAt = this.goldIcon.getWorldTransformMatrix();   // the coin in the gold chip
    this.tweens.add({ targets: c, x: coinAt.tx, duration: 560, ease: 'Sine.easeIn' });
    this.tweens.add({
      targets: c, y: { from: y, to: coinAt.ty }, scale: 0.9, duration: 560, ease: 'Back.easeIn',
      onComplete: () => {
        c.destroy(); this.coinsFlying--;
        this.tweens.add({ targets: this.goldText, scale: { from: 1.25, to: 1 }, duration: 160, ease: 'Quad.easeOut' });
      },
    });
  }

  /** A ribbon across the battlefield with a title that slides in, holds and slides out. */
  private banner(title: string, color: string, tint: number): void {
    const y = TOP + (ROWS * CELL) / 2 - 40;
    const band = this.add.image(FIELD_W / 2, y, 'td-banner').setDisplaySize(FIELD_W, 96).setTint(tint).setDepth(199);
    const sy = band.scaleY;
    band.scaleY = 0;
    const lbl = txt(this, FIELD_W + 320, y + 2, title, { title: true, size: 40, color }).setDepth(200);
    this.tweens.add({ targets: band, scaleY: sy, duration: 160, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: lbl, x: FIELD_W / 2, duration: 340, ease: 'Back.easeOut' });
    this.time.delayedCall(1250, () => {
      this.tweens.add({ targets: lbl, x: -320, duration: 260, ease: 'Cubic.easeIn', onComplete: () => lbl.destroy() });
      this.tweens.add({ targets: band, scaleY: 0, delay: 140, duration: 180, onComplete: () => band.destroy() });
    });
  }

  private drawOverlay(): void {
    const g = this.fx;
    g.clear();
    const now = this.time.now;
    const show = (x: number, y: number, range: number, ok: boolean) => {
      const col = ok ? 0xffffff : 0xec3013;
      g.fillStyle(col, 0.08).fillCircle(x, y, range);
      g.lineStyle(3, col, 0.55);
      const n = 32, off = now / 2400;
      for (let i = 0; i < n; i += 2) {
        g.beginPath();
        g.arc(x, y, range, off + (i / n) * Math.PI * 2, off + ((i + 1) / n) * Math.PI * 2);
        g.strokePath();
      }
    };
    let ghost = false;
    if (this.selTower) {
      const tw = this.selTower;
      show(tw.x, tw.y, rangeOf(tw), true);
      const p = 2 + Math.sin(now / 150) * 2;
      g.lineStyle(4, COLORS.yellow, 1).strokeRect(tw.c * CELL + p, TOP + tw.r * CELL + p, CELL - p * 2, CELL - p * 2);
    } else if (this.cursorOn) {
      const { c, r } = this.cur;
      const d = TOWERS[this.selType];
      const ok = this.grid[r][c] === 0 && this.gold >= d.cost;
      if (this.grid[r][c] === 0) {
        const x = c * CELL + CELL / 2, y = TOP + r * CELL + CELL / 2;
        show(x, y, d.range, ok);
        ghost = true;
        this.ghostBase.setTexture(d.base).setPosition(x, y);
        this.ghostHead.setTexture(d.head).setPosition(x, y);
        for (const o of [this.ghostBase, this.ghostHead]) if (ok) o.clearTint(); else o.setTint(0xff6050);
      }
    }
    this.ghostBase.setVisible(ghost); this.ghostHead.setVisible(ghost);
    if (this.cursorOn) {
      const x = this.cur.c * CELL, y = TOP + this.cur.r * CELL, L = 18;
      g.lineStyle(4, COLORS.cyan, 0.95);
      for (const [cx, cy, sx, sy] of [[x + 4, y + 4, 1, 1], [x + CELL - 4, y + 4, -1, 1], [x + 4, y + CELL - 4, 1, -1], [x + CELL - 4, y + CELL - 4, -1, -1]]) {
        g.beginPath(); g.moveTo(cx, cy + sy * L); g.lineTo(cx, cy); g.lineTo(cx + sx * L, cy); g.strokePath();
      }
    }
    // rank chevrons under upgraded towers, health bars over hurt enemies
    this.battle.drawRanks(g);
    this.battle.drawBars(this.bars);

    // wave progress under the wave counter: countdown between waves, enemies dealt with during one
    const pg = this.prog;
    pg.clear();
    const pw = PROG_W, px = -pw / 2, py = -3;
    const frac = this.phase === 'build'
      ? Phaser.Math.Clamp(this.countdown / this.countdownMax, 0, 1)
      : Phaser.Math.Clamp(1 - (this.queue.length + this.enemies.length) / this.waveTotal, 0, 1);
    pg.fillStyle(0x000000, 0.9).fillRect(px - 3, py - 3, pw + 6, 12);
    pg.fillStyle(this.phase === 'build' ? 0xffd23f : 0xec3013, 1).fillRect(px, py, pw * frac, 6);
    pg.fillStyle(0xffffff, 0.3).fillRect(px, py, pw * frac, 2);
  }
}
