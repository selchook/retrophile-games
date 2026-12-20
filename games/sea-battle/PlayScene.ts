import Phaser from 'phaser';
import { ArcadeScene, TurnClock, PEER_GRACE, SkinButton, burst, shake, flash, popup, txt, t, rng, net, isEasy, showKeyHelp, HudChip, hudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_GAP } from '@core';
import { SETUP_BTN_H, SETUP_BLUE, SETUP_GREEN } from './theme';
import { N, FLEET, LEVEL_TOP, EASY_TOP, EASY_WILD, fits, randomFleet, occupancy, resolve, newGunner, aim, learn, type Ship, type ShotResult, type Gunner } from './fleet';
import { SeaView, type Grid, type Layout } from './sea';

const PLACE_SECONDS = 75;

type Phase = 'place' | 'battle' | 'done';
type Turn = 'aim' | 'wait' | 'theirs' | 'busy';
interface ShotMsg { i: number; k: number }
interface ResMsg { i: number; k: number; r: 0 | 1 | 2; s?: number[]; l?: number; w?: 1 }

export class PlayScene extends ArcadeScene {
  private phase: Phase = 'place';
  private turn: Turn = 'busy';
  private ships: Ship[] = [];
  private occ = new Int8Array(N * N);
  private incoming = new Int8Array(N * N);   // shots received on my sea
  private known = new Int8Array(N * N);      // my shots: 0 unknown, 1 miss, 2 hit, 3 sunk
  private enemy: Ship[] = [];                // solo: the CPU's fleet
  private enemyOcc = new Int8Array(N * N);
  private enemyShots = new Int8Array(N * N);
  private enemyLeft: number[] = [];
  private gunner!: Gunner;
  private shipImgs: Phaser.GameObjects.Image[] = [];
  /** The seas, ships, marks and fleet list (sea.ts, shared with the menu backdrop). */
  view!: SeaView;
  L!: Layout;
  /** The placement sea, then the target sea; your own fleet during the battle. */
  BIG!: Grid;
  SMALL!: Grid;
  private sel = 0;
  private drag: { idx: number; ox: number; oy: number; sx: number; sy: number; moved: boolean } | null = null;
  private cur = 44;
  private cross!: Phaser.GameObjects.Image;
  private status!: TurnChip;
  private rivalChip!: HudChip;
  private streakChip!: HudChip;
  private banner!: Phaser.GameObjects.Text;
  private level = 0;
  private easy = false;
  private lives = 2;
  private streak = 0;
  private round = 0;
  private shots = 0;
  private hits = 0;
  private combo = 0;
  // online
  private online = false;
  private myReady = false;
  private theirReady = false;
  private shotNo = 0;
  private shotsIn: ShotMsg[] = [];
  private resIn: ResMsg[] = [];
  private placeLeft = PLACE_SECONDS;
  private landAt = 0;
  private clock!: TurnClock;          // online: 30 s a shot (src/core/turn-clock.ts)
  private placeWaited = 0;            // online: seconds since this deployment (or the rival's) began
  private answerWait = 0;             // online: ms since my shot went out without its answer

  createGame(): void {
    this.phase = 'place'; this.turn = 'busy';
    this.ships = []; this.enemy = []; this.enemyLeft = [];
    this.shipImgs = [];
    this.sel = 0; this.drag = null; this.cur = 44;
    this.level = 0; this.lives = 2; this.streak = 0; this.round = 0;
    this.easy = isEasy();
    this.shots = 0; this.hits = 0; this.combo = 0;
    this.online = net.active;
    this.myReady = false; this.theirReady = false; this.shotNo = 0; this.shotsIn = []; this.resIn = []; this.landAt = 0;
    this.placeWaited = 0; this.answerWait = 0;
    this.useHud = !this.online;
    this.cameras.main.setBackgroundColor('#06172e');
    const view = this.view = new SeaView(this);
    const L = this.L = view.L;
    this.BIG = L.big; this.SMALL = L.small;

    // HUD: the rival and the streak (portrait online: the opponent's name on the top row, as there
    // is no core HUD, and the deployment clock under it; landscape: side by side in the column) in
    // chips; whose turn in a highlighted chip over the sea (landscape: at the top of the column)
    this.status = new TurnChip(this, L.col, L.statusY, { align: 'center', size: 24, height: 46, minWidth: 200, depth: 30 }).setText('');
    this.rivalChip = hudChip(this, L.col, this.online && !L.land ? HUD_ROW_Y : L.chipsY, { align: 'center', color: '#8fc8ff' });
    this.streakChip = hudChip(this, L.col, L.chipsY, { align: 'center', color: '#ffd23f' });
    // online: the shot clock in the deployment clock's place once the battle starts (landscape:
    // under the fleet list)
    this.clock = new TurnClock(this, { x: L.col, y: L.clockY, seconds: 30, tick: 'tick', onTimeout: () => this.autoFire() });
    this.banner = txt(this, view.midX, view.midY, '', { title: true, size: 46, strokeThickness: 10 }).setDepth(60).setVisible(false);
    this.cross = this.add.image(0, 0, 'cross').setDisplaySize(L.big.cell, L.big.cell).setDepth(40).setVisible(false);
    this.tweens.add({ targets: this.cross, angle: 90, duration: 2400, repeat: -1 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(p));
    const kb = this.input.keyboard;
    const arrow = (dx: number, dy: number) => this.onArrow(dx, dy);
    kb?.on('keydown-LEFT', () => arrow(-1, 0)); kb?.on('keydown-A', () => arrow(-1, 0));
    kb?.on('keydown-RIGHT', () => arrow(1, 0)); kb?.on('keydown-D', () => arrow(1, 0));
    kb?.on('keydown-UP', () => arrow(0, -1)); kb?.on('keydown-W', () => arrow(0, -1));
    kb?.on('keydown-DOWN', () => arrow(0, 1)); kb?.on('keydown-S', () => arrow(0, 1));
    for (const k of ['SPACE', 'ENTER']) kb?.on(`keydown-${k}`, () => this.onConfirm());
    kb?.on('keydown-R', () => this.rotateSel()); kb?.on('keydown-Z', () => this.rotateSel());
    kb?.on('keydown-X', () => { if (this.phase === 'place' && !this.myReady) this.autoPlace(); });
    kb?.on('keydown-SHIFT', () => this.cycleSel()); kb?.on('keydown-TAB', () => this.cycleSel());
    kb?.addCapture('TAB');   // Tab is a game key here, not browser focus navigation

    if (this.online) {
      net.onScene(this, 'rdy', () => {
        this.theirReady = true;
        if (this.phase === 'place' && !this.myReady) { popup(this, this.view.midX, this.view.midY, t('rivalReady'), '#5dff7a', 30); this.sfx('tick', { volume: 0.4 }); }
        this.tryBattle();
      });
      // the rival's deployment clock started: count their 75 s from here, never from before
      net.onScene(this, 'plc', () => { if (this.phase === 'place') this.placeWaited = 0; });
      net.onScene(this, 'shot', (d: ShotMsg) => { if (d && typeof d.i === 'number') { this.shotsIn.push(d); this.takeShots(); } });
      net.onScene(this, 'res', (d: ResMsg) => { if (d && typeof d.i === 'number') { this.resIn.push(d); this.takeResults(); } });
      this.time.addEvent({ delay: 1000, loop: true, callback: () => this.tickPlaceTimer() });
    }
    this.ships = randomFleet();
    this.startPlacement();
  }

  // ------------------------------------------------------------------ sea drawing (sea.ts)

  private cx(g: Grid, i: number): number { return this.view.cx(g, i); }
  private cy(g: Grid, i: number): number { return this.view.cy(g, i); }
  private cellAt(g: Grid, x: number, y: number): number { return this.view.cellAt(g, x, y); }
  private shipImage(g: Grid, s: { len: number; x: number; y: number; h: boolean }, depth = 5): Phaser.GameObjects.Image { return this.view.shipImage(g, s, depth); }
  private placeShipImage(img: Phaser.GameObjects.Image, g: Grid, s: { len: number; x: number; y: number; h: boolean }): void { this.view.placeShipImage(img, g, s); }

  private clearPhase(): void {
    this.view.clear(this.shipImgs);
    this.shipImgs = [];
  }

  // ------------------------------------------------------------------ placement

  private startPlacement(): void {
    this.round++;
    this.phase = 'place'; this.turn = 'busy';
    this.myReady = false; this.theirReady = false;
    this.placeLeft = PLACE_SECONDS;
    this.placeWaited = 0;
    if (this.online) net.send('plc', {});
    this.clearPhase();
    this.cross.setVisible(false);
    this.ships.forEach((s) => { s.hits = 0; });
    this.view.drawSea(this.BIG, true);
    this.shipImgs = this.ships.map((s) => this.shipImage(this.BIG, s));
    this.shipImgs.forEach((img, k) => {
      const y = img.y;
      img.setAlpha(0).setY(y - 30);
      this.tweens.add({ targets: img, alpha: 1, y, duration: 300, delay: k * 70, ease: 'Back.easeOut' });
    });
    this.sel = 0;
    // ROTATE, AUTO, READY in a row under the sea (landscape: in the side column)
    const L = this.L, by = L.btnY, bw = L.btnW, step = bw + L.btnGap;
    const b1 = new SkinButton(this, L.col - step, by, t('rotate'), () => this.rotateSel(), { width: bw, height: SETUP_BTN_H, size: 20, color: SETUP_BLUE });
    const b2 = new SkinButton(this, L.col, by, t('auto'), () => this.autoPlace(), { width: bw, height: SETUP_BTN_H, size: 20, color: SETUP_BLUE });
    const b3 = new SkinButton(this, L.col + step, by, t('ready'), () => this.confirmPlacement(), { width: bw, height: SETUP_BTN_H, size: 22, color: SETUP_GREEN });
    b1.setDepth(20); b2.setDepth(20); b3.setDepth(20);
    b3.setName('readyBtn');
    this.view.objs.push(b1, b2, b3);
    const touch = this.sys.game.device.input.touch;
    this.view.objs.push(txt(this, L.col, L.hintY, touch ? t('placeTouch') : t('placeKeys'), { size: L.land ? 22 : 24, color: '#8fc8ff', wrap: L.hintW }).setDepth(20));
    // desktop: the key caps along the bottom, the first time a run starts on this browser
    if (this.round === 1) showKeyHelp(this, L.land ? { x: L.col, maxW: 540, bottom: 18 } : { bottom: 36 });
    this.status.setText(t('placeTitle')).setColor('#ffd23f');
    this.updateInfo();
    this.highlightSel();
  }

  private updateInfo(): void {
    if (this.online) {
      this.rivalChip.setText(t('vs', { name: net.peerName || t('opponent') }));
      // the deployment clock
      this.streakChip.setText(t('timeLeft', { n: this.placeLeft })).setVisible(this.phase === 'place');
      this.streakChip.setTextColor(this.placeLeft <= 10 ? '#ff7a6a' : '#ffd23f');
    } else {
      this.hud.setLives(this.lives);
      this.hud.setLevel(this.level + 1);
      this.rivalChip.setText(t('rival', { name: t('d' + this.level) }));
      this.streakChip.setText(t('streak', { n: this.streak }));
    }
    // side by side round the column's centre (portrait online: one under the other, as before)
    if (this.online && !this.L.land) return;
    const both = this.streakChip.visible;
    const w = this.rivalChip.chipWidth + (both ? HUD_GAP + this.streakChip.chipWidth : 0), x0 = this.L.col - w / 2;
    this.rivalChip.setAnchor(x0, this.L.chipsY, 'left');
    this.streakChip.setAnchor(x0 + this.rivalChip.chipWidth + HUD_GAP, this.L.chipsY, 'left');
  }

  private tickPlaceTimer(): void {
    if (this.phase !== 'place' || this.isOver) return;
    this.placeWaited++;
    if (this.myReady) {
      // the rival's own deployment clock sends their fleet by PLACE_SECONDS: no fleet PEER_GRACE
      // seconds after that means their game is not running (a frozen background tab)
      if (!this.theirReady && this.placeWaited > PLACE_SECONDS + PEER_GRACE) this.claimTimeout();
      return;
    }
    this.placeLeft--;
    this.updateInfo();
    if (this.placeLeft <= 10 && this.placeLeft > 0) this.sfx('tick', { volume: 0.35 });
    if (this.placeLeft <= 0) this.confirmPlacement();
  }

  private highlightSel(): void {
    this.shipImgs.forEach((img, k) => img.setTint(k === this.sel && this.phase === 'place' && !this.myReady ? 0xfff2a0 : 0xffffff));
  }

  private cycleSel(): void {
    if (this.phase !== 'place' || this.myReady) return;
    this.sel = (this.sel + 1) % this.ships.length;
    this.highlightSel();
    this.sfx('move', { volume: 0.35 });
  }

  private rotateSel(): void {
    if (this.phase !== 'place' || this.myReady) return;
    const s = this.ships[this.sel];
    const h = !s.h;
    // keep the ship in the sea: slide it back inside when the turn pokes out
    let x = s.x, y = s.y;
    if (h) x = Math.min(x, N - s.len); else y = Math.min(y, N - s.len);
    if (!fits(this.ships, this.sel, x, y, h)) { this.sfx('error', { volume: 0.5 }); this.wiggle(this.sel); return; }
    Object.assign(s, { x, y, h });
    this.placeShipImage(this.shipImgs[this.sel], this.BIG, s);
    this.sfx('rotate', { volume: 0.5 });
  }

  private wiggle(k: number): void {
    const img = this.shipImgs[k];
    if (img) this.tweens.add({ targets: img, x: img.x + 8, duration: 45, yoyo: true, repeat: 2 });
  }

  private autoPlace(): void {
    if (this.phase !== 'place' || this.myReady) return;
    this.ships = randomFleet();
    this.ships.forEach((s, k) => {
      const img = this.shipImgs[k];
      this.placeShipImage(img, this.BIG, s);
      const sx = img.scaleX, sy = img.scaleY;
      img.setScale(sx * 0.2, sy * 0.2);
      this.tweens.add({ targets: img, scaleX: sx, scaleY: sy, duration: 220, delay: k * 50, ease: 'Back.easeOut' });
    });
    this.sfx('auto', { volume: 0.5 });
  }

  private moveSel(dx: number, dy: number): void {
    const s = this.ships[this.sel];
    // step over other ships when the next square is taken
    for (let k = 1; k < N; k++) {
      const x = s.x + dx * k, y = s.y + dy * k;
      if (!fits(this.ships, this.sel, x, y, s.h)) {
        if (x < 0 || y < 0 || x >= N || y >= N) break;
        continue;
      }
      s.x = x; s.y = y;
      this.placeShipImage(this.shipImgs[this.sel], this.BIG, s);
      this.sfx('move', { volume: 0.3 });
      return;
    }
    this.sfx('error', { volume: 0.4 });
  }

  private confirmPlacement(): void {
    if (this.phase !== 'place' || this.myReady || this.isOver) return;
    this.myReady = true;
    this.drag = null;
    this.highlightSel();
    this.sfx('ready', { volume: 0.6 });
    this.occ = occupancy(this.ships);
    this.incoming = new Int8Array(N * N);
    this.known = new Int8Array(N * N);
    this.shots = 0; this.hits = 0; this.combo = 0; this.shotNo = 0;
    const btn = this.children.getByName('readyBtn') as SkinButton | null;
    btn?.setAlpha(0.4);
    if (this.online) {
      net.send('rdy', {});
      this.status.setText(t('waitingFleet')).setColor('#8fc8ff');
      this.tryBattle();
    } else {
      this.enemy = randomFleet();
      this.enemyOcc = occupancy(this.enemy);
      this.enemyShots = new Int8Array(N * N);
      const { level, wild } = this.ai();
      this.gunner = newGunner(level, wild);
      this.time.delayedCall(350, () => this.startBattle(this.round % 2 === 1));
    }
  }

  private tryBattle(): void {
    if (this.phase === 'place' && this.myReady && this.theirReady) this.time.delayedCall(250, () => this.startBattle(net.myTurnFirst));
  }

  // ------------------------------------------------------------------ battle

  private startBattle(meFirst: boolean): void {
    if (this.phase !== 'place' || this.isOver) return;
    this.phase = 'battle';
    this.status.setText('');
    this.clearPhase();
    this.enemyLeft = [...FLEET];
    // the target sea, your fleet's small sea and the enemy fleet list (sea.ts)
    this.view.battleBoards();
    this.shipImgs = this.ships.map((s) => this.shipImage(this.SMALL, s, 3));
    this.cross.setPosition(this.cx(this.BIG, this.cur), this.cy(this.BIG, this.cur));
    this.sfx('horn', { volume: 0.6 });
    const go = txt(this, this.view.midX, this.view.midY, t('battle'), { title: true, size: 44, color: '#ffd23f', strokeThickness: 10 }).setDepth(60).setScale(0.3);
    this.tweens.add({ targets: go, scale: 1, duration: 350, ease: 'Back.easeOut', hold: 600, yoyo: true, onComplete: () => go.destroy() });
    this.updateInfo();
    this.time.delayedCall(900, () => this.setTurn(meFirst ? 'aim' : 'theirs', false));
  }

  private setTurn(s: Turn, again: boolean): void {
    if (this.isOver || this.phase !== 'battle') return;
    const was = this.turn;
    this.turn = s;
    this.cross.setVisible(s === 'aim');
    this.clock.start(s === 'aim');
    if (s === 'aim') {
      this.status.setText(again ? t('again') : t('yourTurn')).setColor('#ffd23f');
      if (this.online && was === 'theirs') this.sfx('turn', { volume: 0.5 });
      return;
    }
    if (s === 'theirs') {
      this.status.setText(this.online ? t('theirTurn') : t('aiTurn')).setColor('#ff9a8a');
      if (this.online) this.takeShots();
      else this.time.delayedCall(again ? rng.int(450, 650) : rng.int(650, 950), () => this.aiShoot());
    }
  }

  private fire(i: number): void {
    if (this.phase !== 'battle' || this.turn !== 'aim' || this.isOver) return;
    if (this.known[i]) { this.sfx('error', { volume: 0.45 }); return; }
    this.turn = 'wait';
    this.clock.hold();
    this.answerWait = 0;
    this.cross.setVisible(false);
    this.shots++;
    const x = this.cx(this.BIG, i), y = this.cy(this.BIG, i);
    this.known[i] = 1;   // pending: no double shots
    const landAt = this.time.now + 420;
    this.view.shell(this.SMALL.x + this.SMALL.cell * 5, this.SMALL.y, x, y, 420);
    this.sfx('fire', { volume: 0.55 });
    if (this.online) {
      net.send('shot', { i, k: this.shotNo } satisfies ShotMsg);
      this.landAt = landAt;
      return;
    }
    const res = resolve(this.enemy, this.enemyOcc, this.enemyShots, i);
    this.time.delayedCall(420, () => this.applyMyShot(i, res));
  }

  private takeResults(): void {
    while (this.turn === 'wait' && !this.isOver && this.resIn.length) {
      const d = this.resIn.shift()!;
      if (d.k !== this.shotNo) continue;
      const wait = Math.max(0, this.landAt - this.time.now);
      const res: ShotResult = { r: d.r, cells: d.s, len: d.l, all: !!d.w };
      this.turn = 'busy';
      this.time.delayedCall(wait, () => this.applyMyShot(d.i, res));
    }
  }

  /** Result of my shot at cell i (from the CPU's fleet or the opponent's answer). */
  private applyMyShot(i: number, res: ShotResult): void {
    if (this.isOver) return;
    this.shotNo++;
    const x = this.cx(this.BIG, i), y = this.cy(this.BIG, i);
    if (res.r === 0) {
      this.known[i] = 1;
      this.combo = 0;
      this.splash(this.BIG, i);
      this.sfxAt('miss', x, { volume: 0.55 });
      this.setTurn('theirs', false);
      return;
    }
    this.hits++; this.combo++;
    this.known[i] = 2;
    this.explode(this.BIG, i, true);
    if (!this.online) this.addScore(10 * Math.min(this.combo, 5), x, y - 30);
    if (res.r === 2 && res.cells) {
      for (const c of res.cells) this.known[c] = 3;
      this.sinkReveal(res.cells);
      const k = this.enemyLeft.indexOf(res.len ?? res.cells.length);
      if (k >= 0) this.enemyLeft.splice(k, 1);
      this.markFleetList(res.len ?? res.cells.length);
      if (!this.online) this.addScore(40 * (res.len ?? 2), x, y - 70);
    }
    if (res.all) { this.time.delayedCall(700, () => this.finish(true)); return; }
    this.time.delayedCall(res.r === 2 ? 650 : 250, () => this.setTurn('aim', true));
  }

  private markFleetList(len: number): void {
    this.view.markFleetList(len);
  }

  private sinkReveal(cells: number[]): void {
    this.view.sinkShip(cells);
    cells.forEach((c, k) => this.time.delayedCall(k * 90, () => {
      burst(this, this.cx(this.BIG, c), this.cy(this.BIG, c), [0xff7a2a, 0xffd23f, 0x444444], 16, 260);
      this.view.smoke(this.BIG, c);
    }));
    shake(this, 0.014, 320);
    flash(this, 0xffa040, 140);
    this.sfx('sink', { volume: 0.7 });
    popup(this, this.view.midX, this.view.midY - 40, t('sunk'), '#ffd23f', 40);
  }

  private splash(g: Grid, i: number): void {
    this.view.splash(g, i);
    const big = g === this.BIG;
    burst(this, this.cx(g, i), this.cy(g, i), [0xbfe3ff, 0xffffff], big ? 10 : 5, big ? 140 : 70);
  }

  private explode(g: Grid, i: number, fire: boolean): void {
    const x = this.cx(g, i), y = this.cy(g, i);
    const big = g === this.BIG;
    this.view.explode(g, i, fire);
    burst(this, x, y, [0xff7a2a, 0xffd23f, 0xffffff], big ? 18 : 10, big ? 280 : 160);
    shake(this, big ? 0.008 : 0.012, 160);
    this.sfxAt('hit', x, { volume: 0.65 });
  }

  // ---- incoming shots (CPU or opponent)

  /** The AI at the current level: gunnery level and the chance of a wild shot. */
  ai(): { level: number; wild: number } {
    return { level: Math.min(this.level, this.easy ? EASY_TOP : LEVEL_TOP), wild: this.easy ? EASY_WILD : 0 };
  }

  private aiShoot(): void {
    if (this.isOver || this.turn !== 'theirs' || this.phase !== 'battle') return;
    const i = aim(this.gunner);
    if (i < 0) return;
    this.takeIncoming(i, (res) => learn(this.gunner, i, res));
  }

  private takeShots(): void {
    while (this.turn === 'theirs' && !this.isOver && this.shotsIn.length) {
      const d = this.shotsIn.shift()!;
      if (d.k !== this.shotNo || d.i < 0 || d.i >= N * N || this.incoming[d.i]) continue;
      this.takeIncoming(d.i, (res) => {
        const msg: ResMsg = { i: d.i, k: d.k, r: res.r };
        if (res.cells) { msg.s = res.cells; msg.l = res.len; }
        if (res.all) msg.w = 1;
        net.send('res', msg);
      });
    }
  }

  private takeIncoming(i: number, report: (res: ShotResult) => void): void {
    this.turn = 'busy';
    this.clock.hold();
    const res = resolve(this.ships, this.occ, this.incoming, i);
    report(res);
    const x = this.cx(this.SMALL, i), y = this.cy(this.SMALL, i);
    this.view.shell(this.L.inX, this.L.inY, x, y, 380);
    this.sfx('incoming', { volume: 0.4 });
    this.time.delayedCall(380, () => {
      if (this.isOver) return;
      this.shotNo++;
      if (res.r === 0) {
        this.splash(this.SMALL, i);
        this.sfxAt('miss', x, { volume: 0.45 });
        this.time.delayedCall(300, () => this.setTurn('aim', false));
        return;
      }
      this.explode(this.SMALL, i, false);
      flash(this, 0xec3013, 90, 0.25);
      if (res.r === 2) {
        const k = this.occ[i] - 1;
        this.shipImgs[k]?.setTint(0x8a4a40);
        shake(this, 0.02, 300);
        this.sfx('sink', { volume: 0.6 });
        popup(this, this.SMALL.x + this.SMALL.cell * 5, this.SMALL.y + this.SMALL.cell * 5, t('lostShip'), '#ff7a7a', 26);
      }
      if (res.all) { this.time.delayedCall(700, () => this.finish(false)); return; }
      this.time.delayedCall(250, () => this.setTurn('theirs', true));
    });
  }

  // ------------------------------------------------------------------ input

  private onDown(p: Phaser.Input.Pointer): void {
    if (this.isOver) return;
    if (this.phase === 'place' && !this.myReady) {
      const i = this.cellAt(this.BIG, p.x, p.y);
      if (i < 0) return;
      const k = occupancy(this.ships)[i] - 1;
      if (k >= 0) {
        const s = this.ships[k];
        this.drag = { idx: k, ox: (i % N) - s.x, oy: Math.floor(i / N) - s.y, sx: s.x, sy: s.y, moved: false };
        if (k !== this.sel) { this.sel = k; this.highlightSel(); this.sfx('pick', { volume: 0.5 }); this.drag.moved = true; }
        this.shipImgs[k].setDepth(12);
        return;
      }
      // tap on open water: move the selected ship there
      const s = this.ships[this.sel];
      const x = Math.min(i % N, s.h ? N - s.len : N - 1), y = Math.min(Math.floor(i / N), s.h ? N - 1 : N - s.len);
      if (fits(this.ships, this.sel, x, y, s.h)) { s.x = x; s.y = y; this.placeShipImage(this.shipImgs[this.sel], this.BIG, s); this.sfx('move', { volume: 0.4 }); }
      else this.sfx('error', { volume: 0.4 });
      return;
    }
    if (this.phase === 'battle') {
      const i = this.cellAt(this.BIG, p.x, p.y);
      if (i < 0) return;
      this.cur = i;
      this.cross.setPosition(this.cx(this.BIG, i), this.cy(this.BIG, i));
      this.fire(i);
    }
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (this.phase === 'battle' && this.turn === 'aim' && !p.wasTouch) {
      const i = this.cellAt(this.BIG, p.x, p.y);
      if (i >= 0 && i !== this.cur) { this.cur = i; this.cross.setPosition(this.cx(this.BIG, i), this.cy(this.BIG, i)); }
      return;
    }
    const d = this.drag;
    if (!d || !p.isDown || this.phase !== 'place') return;
    const s = this.ships[d.idx];
    const c = Math.floor((p.x - this.BIG.x) / this.BIG.cell) - d.ox, r = Math.floor((p.y - this.BIG.y) / this.BIG.cell) - d.oy;
    const x = Phaser.Math.Clamp(c, 0, s.h ? N - s.len : N - 1), y = Phaser.Math.Clamp(r, 0, s.h ? N - 1 : N - s.len);
    if (x === s.x && y === s.y) return;
    d.moved = true;
    const ok = fits(this.ships, d.idx, x, y, s.h);
    s.x = x; s.y = y;
    this.placeShipImage(this.shipImgs[d.idx], this.BIG, s);
    this.shipImgs[d.idx].setTint(ok ? 0xfff2a0 : 0xff6a5a);
  }

  private onUp(_p: Phaser.Input.Pointer): void {
    const d = this.drag;
    this.drag = null;
    if (!d || this.phase !== 'place' || this.myReady) return;
    const s = this.ships[d.idx];
    this.shipImgs[d.idx].setDepth(5);
    if (!d.moved && s.x === d.sx && s.y === d.sy) { this.rotateSel(); this.highlightSel(); return; }
    if (!fits(this.ships, d.idx, s.x, s.y, s.h)) {
      s.x = d.sx; s.y = d.sy;
      this.placeShipImage(this.shipImgs[d.idx], this.BIG, s);
      this.sfx('error', { volume: 0.5 });
      this.wiggle(d.idx);
    } else if (s.x !== d.sx || s.y !== d.sy) this.sfx('drop', { volume: 0.5 });
    this.highlightSel();
  }

  private onArrow(dx: number, dy: number): void {
    if (this.phase === 'place' && !this.myReady) { this.moveSel(dx, dy); return; }
    if (this.phase === 'battle') {
      const x = Phaser.Math.Wrap((this.cur % N) + dx, 0, N), y = Phaser.Math.Wrap(Math.floor(this.cur / N) + dy, 0, N);
      this.cur = y * N + x;
      this.cross.setPosition(this.cx(this.BIG, this.cur), this.cy(this.BIG, this.cur));
      if (this.turn === 'aim') this.sfx('move', { volume: 0.25 });
    }
  }

  /** Online: my shot clock ran out, so a shot goes out at a random untried cell. */
  private autoFire(): void {
    if (this.phase !== 'battle' || this.turn !== 'aim' || this.isOver) return;
    const open = [...Array(N * N).keys()].filter((i) => !this.known[i]);
    if (!open.length) return;
    this.cur = rng.pick(open);
    this.cross.setPosition(this.cx(this.BIG, this.cur), this.cy(this.BIG, this.cur));
    this.fire(this.cur);
  }

  private onConfirm(): void {
    if (this.phase === 'place') this.confirmPlacement();
    else if (this.phase === 'battle') this.fire(this.cur);
  }

  // ------------------------------------------------------------------ end of a battle

  private finish(win: boolean): void {
    if (this.isOver || this.phase !== 'battle') return;
    this.phase = 'done';
    this.turn = 'busy';
    this.clock.hold();
    this.cross.setVisible(false);
    this.status.setText('');
    const acc = this.shots ? Math.round((this.hits / this.shots) * 100) : 0;
    this.banner.setText(win ? t('victory') : t('defeat')).setColor(win ? '#5dff7a' : '#ec3013').setVisible(true).setAlpha(1).setScale(0.3);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 400, ease: 'Back.easeOut' });
    popup(this, this.view.midX, this.view.midY + 70, t('accuracy', { n: acc }), '#8fc8ff', 30);
    if (win) {
      this.sfx('win'); flash(this, 0x5dff7a, 150);
      for (let k = 0; k < 6; k++) this.time.delayedCall(k * 130, () => burst(this, rng.int(this.BIG.x + 20, this.BIG.x + this.BIG.cell * N - 20), rng.int(this.BIG.y + 30, this.BIG.y + this.BIG.cell * N - 30), [0xffd23f, 0xffffff, 0x5dff7a], 22, 320));
    } else { this.sfx('lose'); flash(this, 0xec3013, 200); shake(this, 0.02, 400); }
    // the defender's whole fleet comes up when the CPU wins
    if (!win && !this.online) this.enemy.forEach((s) => {
      if (s.hits >= s.len) return;
      const img = this.shipImage(this.BIG, s, 6).setAlpha(0);
      this.view.objs.push(img);
      this.tweens.add({ targets: img, alpha: 0.75, duration: 500 });
    });
    if (this.online) {
      this.setScore(win ? 300 + acc * 3 : this.hits * 10);
      this.endGame({ win, title: win ? t('youWin') : t('youLose'), delay: 2400 });
      return;
    }
    if (win) {
      this.streak++;
      this.addScore(300 * (this.level + 1) + acc * 5 + this.streak * 50, this.view.midX, this.BIG.y + 40);
      this.level = Math.min(this.level + 1, this.easy ? EASY_TOP : LEVEL_TOP);
    } else { this.lives--; this.streak = 0; }
    this.updateInfo();
    if (this.lives <= 0) { this.endGame({ delay: 2600 }); return; }
    this.time.delayedCall(2800, () => {
      if (this.isOver) return;
      this.tweens.add({ targets: this.banner, alpha: 0, duration: 250, onComplete: () => this.banner.setVisible(false) });
      this.startPlacement();
    });
  }

  updateGame(_time: number, delta: number): void {
    // turn-based: everything else is driven by input, timers and tweens
    this.clock.update(delta);
    // online: my shot went out and its answer never came (the rival's game stopped mid-turn)
    if (this.online && this.phase === 'battle' && this.turn === 'wait') {
      this.answerWait += this.realDelta;   // real time, as the clocks count
      if (this.answerWait > (this.clock.seconds + PEER_GRACE) * 1000) this.claimTimeout();
    }
  }
}

/**
 * Whose turn it is, in a HUD chip over the board: hidden while empty, it pops when the text
 * changes; its icon shows the side to move.
 */
class TurnChip extends HudChip {
  setText(s: string | number): this {
    // compared after the chip's own case (a caps-only face upper-cases it)
    const v = String(s), before = this.text.text;
    super.setText(v);
    const changed = this.text.text !== before;
    this.setVisible(v !== '');
    if (changed && v) this.scene.tweens.add({ targets: this, scale: { from: 1.18, to: 1 }, duration: 260, ease: 'Back.easeOut' });
    return this;
  }

  /** Same as setTextColor, so the turn line keeps the Text API it had. */
  setColor(color: string): this {
    return this.setTextColor(color);
  }
}
