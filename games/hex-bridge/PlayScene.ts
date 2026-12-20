import Phaser from 'phaser';
import { ArcadeScene, TurnClock, TouchFace, burst, shake, flash, popup, txt, t, rng, net, isEasy, showKeyHelp, HudChip, hudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_GAP } from '@core';
import { N, CELLS, RED, BLUE, LEVELS, EASY_LEVELS, chooseMove, winPath, openingMove, wantsSwap, swapCell, type Level } from './hex';
import { think, nextToken } from './ai-client';
import { BoardView, Legend, RED_COL, BLUE_COL, texOf, type Layout } from './board';

type Turn = 'player' | 'ai' | 'busy';
/** Online move: cell index, or -1 for the swap; n = move number. */
interface MoveMsg { i: number; n: number }

export class PlayScene extends ArcadeScene {
  private board = new Int8Array(CELLS);
  /** The board's drawing (board.ts): room, cells, stones, chain; the menu's backdrop uses it too. */
  view!: BoardView;
  private L!: Layout;
  private legend!: Legend;
  private turn: Turn = 'busy';
  private cur = 60;
  private cursor!: Phaser.GameObjects.Graphics;
  private ghost!: Phaser.GameObjects.Image;
  private status!: TurnChip;
  private rivalChip!: HudChip;
  private streakChip!: HudChip;
  private banner!: Phaser.GameObjects.Text;
  /** The swap, offered to blue after red's first stone: a house-icon face (tap or click; X on the keyboard). */
  private swapBtn!: TouchFace;
  private level = 0;
  private levels = LEVELS;
  private lives = 3;
  private streak = 0;
  private round = 0;
  private myStones = 0;
  private mine = RED;
  private online = false;
  private moveNo = 0;
  private inbox: MoveMsg[] = [];
  private swapped = false;
  /** Id of the AI request this turn waits for (answers to older ones are dropped). */
  private aiToken = 0;
  private clock!: TurnClock;          // online: 30 s a move (src/core/turn-clock.ts)

  createGame(): void {
    this.board = new Int8Array(CELLS);
    this.turn = 'busy'; this.cur = 60;
    this.level = 0; this.lives = 3; this.streak = 0; this.round = 0; this.myStones = 0;
    this.levels = isEasy() ? EASY_LEVELS : LEVELS;
    this.online = net.active; this.mine = RED; this.moveNo = 0; this.inbox = []; this.swapped = false; this.aiToken = 0;
    this.useHud = !this.online;
    this.cameras.main.setBackgroundColor('#0f1424');
    const view = this.view = new BoardView(this);
    const L = this.L = view.L;

    this.cursor = this.add.graphics().setDepth(15).setVisible(false);
    this.cursor.lineStyle(5, 0xffd23f, 1);
    this.cursor.strokePoints(view.corners(0, 0, L.S - 3), true, true);
    this.tweens.add({ targets: this.cursor, alpha: 0.45, duration: 420, yoyo: true, repeat: -1 });
    this.ghost = this.add.image(0, 0, 'hx-red').setDisplaySize(L.stone, L.stone).setAlpha(0.45).setDepth(14).setVisible(false);

    // HUD: whose turn in a highlighted chip (portrait: between the HUD rows and the board;
    // landscape: atop the side column); the rival and the streak in chips (portrait: the HUD's
    // second row; landscape: the side column; online: the opponent's name on the top row in
    // portrait, as there is no core HUD)
    this.status = new TurnChip(this, L.col, L.statusY, { align: 'center', size: 24, height: 48, minWidth: 200, depth: 30 }).setText('');
    const chipsY = L.land ? L.chipsY : HUD_ROW2_Y;
    this.rivalChip = hudChip(this, L.col, this.online && !L.land ? HUD_ROW_Y : chipsY, { align: 'center', color: '#b8c8ff' });
    this.streakChip = hudChip(this, L.col, chipsY, { align: 'center', color: '#ffd23f' }).setVisible(!this.online);
    // online: the move clock where the streak sits offline (landscape: under the rival)
    this.clock = new TurnClock(this, { x: L.col, y: L.land ? chipsY + 58 : HUD_ROW2_Y, tick: 'move', onTimeout: () => this.autoMove() });
    this.banner = txt(this, L.bannerX, L.bannerY, '', { title: true, size: 46, strokeThickness: 10 }).setDepth(40).setVisible(false);

    this.swapBtn = new TouchFace(this, L.swapX, L.swapY, { icon: 'swap', radius: L.swapR, depth: 35 });
    this.swapBtn.setVisible(false);

    // the legend (who plays which colour, the edges each joins); on touch screens how to place a
    // stone, desktops get the key caps once (landscape: under the board)
    this.legend = new Legend(this, L);
    if (this.sys.game.device.input.touch) txt(this, L.col, L.hintY, t('touchHint'), { size: 22, color: '#8a98c8', wrap: L.hintW });
    showKeyHelp(this, L.land ? { x: 430, maxW: 800, bottom: 14 } : {});

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch) return;
      const i = this.view.cellAt(p.x, p.y);
      if (i >= 0 && i !== this.cur) { this.cur = i; this.placeCursor(); }
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.swapBtn.contains(p.x, p.y)) {
        this.swapBtn.setHeld(true);
        this.time.delayedCall(120, () => this.swapBtn.setHeld(false));
        this.playerSwap();
        return;
      }
      const i = this.view.cellAt(p.x, p.y);
      if (i < 0) return;
      // a touch first aims (the cells are small on a phone), a second tap on the same cell places
      if (p.wasTouch && (i !== this.cur || !this.ghost.visible)) {
        this.cur = i; this.placeCursor();
        if (this.turn === 'player') this.sfx('move', { volume: 0.35 });
        return;
      }
      this.cur = i; this.placeCursor();
      this.playerMove();
    });
    const kb = this.input.keyboard;
    const mv = (dr: number, dc: number) => {
      const r = Phaser.Math.Clamp(Math.floor(this.cur / N) + dr, 0, N - 1), c = Phaser.Math.Clamp((this.cur % N) + dc, 0, N - 1);
      this.cur = r * N + c; this.placeCursor();
      if (this.turn === 'player') this.sfx('move', { volume: 0.3 });
    };
    kb?.on('keydown-LEFT', () => mv(-1, 0)); kb?.on('keydown-A', () => mv(-1, 0));
    kb?.on('keydown-RIGHT', () => mv(1, 0)); kb?.on('keydown-D', () => mv(1, 0));
    kb?.on('keydown-UP', () => mv(0, -1)); kb?.on('keydown-W', () => mv(0, -1));
    kb?.on('keydown-DOWN', () => mv(0, 1)); kb?.on('keydown-S', () => mv(0, 1));
    for (const k of ['SPACE', 'ENTER', 'Z']) kb?.on(`keydown-${k}`, () => this.playerMove());
    kb?.on('keydown-X', () => this.playerSwap());

    if (this.online) {
      net.onScene(this, 'mv', (d: MoveMsg) => {
        if (!d || typeof d.i !== 'number') return;
        this.inbox.push(d);
        this.takeRemote();
      });
    }
    this.startRound();
  }

  // ---------------------------------------------------------------- geometry
  px(i: number): number { return this.view.px(i); }
  py(i: number): number { return this.view.py(i); }

  private placeCursor(): void {
    const x = this.px(this.cur), y = this.py(this.cur);
    const mine = this.turn === 'player';
    this.cursor.setPosition(x, y).setVisible(mine);
    this.ghost.setPosition(x, y).setVisible(mine && !this.board[this.cur]);
  }

  // ---------------------------------------------------------------- flow
  private updateHud(): void {
    const peer = clip(net.peerName || t('opponent'), 10);
    const other = this.online ? peer : t('cpu');
    this.legend.setNames(this.mine === RED ? t('you') : other, this.mine === BLUE ? t('you') : other);
    if (this.online) { this.rivalChip.setText(t('vs', { name: net.peerName || t('opponent') })); return; }
    this.hud.setLives(this.lives);
    this.hud.setLevel(this.level + 1);
    this.rivalChip.setText(t('rival', { name: t('d' + this.level) }));
    this.streakChip.setText(t('streak', { n: this.streak }));
    const L = this.L, y = L.land ? L.chipsY : HUD_ROW2_Y;
    const w = this.rivalChip.chipWidth + HUD_GAP + this.streakChip.chipWidth, x0 = L.col - w / 2;
    this.rivalChip.setAnchor(x0, y, 'left');
    this.streakChip.setAnchor(x0 + this.rivalChip.chipWidth + HUD_GAP, y, 'left');
  }

  private startRound(): void {
    this.round++;
    this.myStones = 0; this.moveNo = 0; this.swapped = false;
    this.board.fill(0);
    // the round's starter plays red, and red moves first
    this.mine = this.online ? (net.myTurnFirst ? RED : BLUE) : (this.round % 2 === 1 ? RED : BLUE);
    this.ghost.setTexture(texOf(this.mine));
    this.cur = 60;
    this.view.lastMark.setVisible(false);
    this.updateHud();
    this.time.delayedCall(300, () => this.setTurn(this.mine === RED ? 'player' : 'ai'));
  }

  private mover(): number { return this.moveNo % 2 === 0 ? RED : BLUE; }

  private setTurn(s: Turn): void {
    if (this.isOver) return;
    this.turn = s;
    this.placeCursor();
    this.clock.start(s === 'player');
    const canSwap = s === 'player' && this.moveNo === 1 && this.mine === BLUE;
    this.swapBtn.setVisible(canSwap);
    if (canSwap) {
      this.swapBtn.root.setScale(0.4);
      this.tweens.add({ targets: this.swapBtn.root, scale: 1, duration: 300, ease: 'Back.easeOut' });
    }
    if (s === 'player') {
      this.status.setText(canSwap ? t('swapOr') : t('yourTurn')).setColor('#ffd23f');
      this.status.setIcon(this.mine === RED ? 'hx-red' : 'hx-blue', undefined, 30);
      if (this.moveNo > 0) this.sfx('turn', { volume: 0.4 });
      return;
    }
    this.status.setText(this.online ? t('theirTurn') : t('aiTurn')).setColor('#8a98c8');
    this.status.setIcon(this.mine === RED ? 'hx-blue' : 'hx-red', undefined, 30);
    if (this.online) this.takeRemote();
    else this.aiMove();
  }

  private takeRemote(): void {
    while (this.turn === 'ai' && !this.isOver && this.inbox.length) {
      const d = this.inbox.shift()!;
      if (d.n !== this.moveNo) continue;
      if (d.i === -1) { if (this.moveNo === 1) this.doSwap(); continue; }
      if (d.i < 0 || d.i >= CELLS || this.board[d.i]) continue;
      this.place(d.i);
    }
  }

  private playerMove(): void {
    if (this.turn !== 'player' || this.isOver) return;
    if (this.board[this.cur]) {
      this.sfx('error', { volume: 0.5 });
      this.tweens.add({ targets: this.cursor, x: this.cursor.x + 6, duration: 45, yoyo: true, repeat: 2 });
      return;
    }
    this.myStones++;
    if (this.online) net.send('mv', { i: this.cur, n: this.moveNo } satisfies MoveMsg);
    this.place(this.cur);
  }

  /** Online: my move clock ran out, so a stone goes on a random empty cell for me (never the swap). */
  private autoMove(): void {
    const open: number[] = [];
    this.board.forEach((v, k) => { if (!v) open.push(k); });
    if (this.turn !== 'player' || this.isOver || !open.length) return;
    this.cur = rng.pick(open);
    this.placeCursor();
    this.playerMove();
  }

  private playerSwap(): void {
    if (this.turn !== 'player' || this.isOver || this.moveNo !== 1 || this.mine !== BLUE) return;
    if (this.online) net.send('mv', { i: -1, n: this.moveNo } satisfies MoveMsg);
    this.myStones++;
    this.doSwap();
  }

  /** The AI at the current level: search depth, width, noise and the pool it picks lesser moves from. */
  ai(): Level {
    return this.levels[Math.min(this.level, this.levels.length - 1)];
  }

  /** Solo: the AI's turn. The search runs in a worker while a short "thinking" pause plays. */
  private aiMove(): void {
    if (this.isOver || this.turn !== 'ai') return;
    const token = (this.aiToken = nextToken());
    const delay = rng.int(350, 550), t0 = this.time.now;
    const act = (fn: () => void) => this.time.delayedCall(Math.max(0, delay - (this.time.now - t0)), () => {
      if (token === this.aiToken && !this.isOver && this.turn === 'ai') fn();
    });
    const p = this.mover();
    if (this.moveNo === 0) { const i = openingMove(this.level); act(() => this.place(i)); return; }
    if (this.moveNo === 1) {
      const first = this.board.findIndex((v) => v === RED);
      if (first >= 0 && wantsSwap(first, this.level)) { act(() => this.doSwap()); return; }
    }
    const lvl = this.ai(), budget = 600;
    const board = this.board.slice();
    think<number>({ board: Array.from(board), p, lvl, budget }, () => chooseMove(board, p, lvl, budget), budget + 1500)
      .then((i) => {
        if (token !== this.aiToken || (!this.sys.isActive() && !this.sys.isPaused())) return;
        act(() => { if (i >= 0 && !this.board[i]) this.place(i); });
      });
  }

  /** The first red stone becomes a blue one, mirrored across the long diagonal. */
  private doSwap(): void {
    const from = this.board.findIndex((v) => v === RED);
    if (from < 0) return;
    this.turn = 'busy';
    this.clock.hold();
    this.swapBtn.setVisible(false);
    this.cursor.setVisible(false); this.ghost.setVisible(false);
    const to = swapCell(from);
    this.board[from] = 0; this.board[to] = BLUE;
    this.moveNo++;
    this.swapped = true;
    this.sfx('swap', { volume: 0.6 });
    const st = this.view.swap(from, to, () => {
      burst(this, st.x, st.y, [BLUE_COL, 0xffffff, RED_COL], 18, 220);
      popup(this, st.x, st.y - 50, t('swapped'), '#c9a7ff', 30);
      this.time.delayedCall(250, () => this.setTurn(this.mine === RED ? 'player' : 'ai'));
    });
  }

  private place(i: number): void {
    const who = this.mover();
    this.turn = 'busy';
    this.clock.hold();
    this.swapBtn.setVisible(false);
    this.board[i] = who;
    this.moveNo++;
    this.cursor.setVisible(false); this.ghost.setVisible(false);
    const x = this.px(i), y = this.py(i);
    this.view.drop(i, who, () => {
      this.sfxAt(rng.chance(0.5) ? 'place' : 'place2', x, { volume: 0.7 });
      burst(this, x, y, who === RED ? [RED_COL, 0xffffff] : [BLUE_COL, 0xffffff], 6, 110);
      if (this.isOver) return;
      const path = winPath(this.board, who);
      if (path) return this.finish(who, path);
      this.setTurn(who === this.mine ? 'ai' : 'player');
    });
  }

  private showBanner(s: string, color: string): void {
    this.banner.setText(s).setColor(color).setVisible(true).setAlpha(1).setScale(0.3);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 400, ease: 'Back.easeOut' });
  }

  private finish(winner: number, path: number[]): void {
    this.turn = 'busy';
    this.clock.hold();
    this.status.setText('');
    this.swapBtn.setVisible(false);
    this.view.chain(path, winner === this.mine ? 0x5dff7a : 0xffd23f, (s, n) => {
      burst(this, s.x, s.y, [0xffd23f, 0xffffff], 8, 180);
      if (n % 2 === 0) this.sfx('chime', { volume: 0.3, rate: 1 + Math.min(n, 16) * 0.05 });
    });
    shake(this, 0.012, 300);
    const win = winner === this.mine;
    const cx = this.L.popX, py = this.L.popY;
    if (this.online) {
      if (win) {
        this.showBanner(t('roundWin'), '#5dff7a'); flash(this, 0x5dff7a, 150);
        this.setScore(100 + Math.max(0, 60 - this.myStones) * 4);
        this.time.delayedCall(500, () => this.sfx('win'));
      } else { this.showBanner(t('roundLose'), '#ec3013'); flash(this, 0xec3013, 200); this.time.delayedCall(500, () => this.sfx('lose')); }
      this.endGame({ win, title: win ? t('youWin') : t('youLose'), delay: 2400 });
      return;
    }
    if (win) {
      this.streak++;
      const pts = 100 * (this.level + 1) + Math.max(0, 60 - this.myStones) * 4 + this.streak * 25 + (this.swapped && this.mine === BLUE ? 25 : 0);
      this.time.delayedCall(500, () => { this.addScore(pts, cx, py); this.sfx('win'); });
      this.level = Math.min(this.level + 1, this.levels.length - 1);
      this.showBanner(t('roundWin'), '#5dff7a'); flash(this, 0x5dff7a, 150);
      if (this.streak >= 2) popup(this, cx, py + 70, t('streak', { n: this.streak }), '#ffd23f', 34);
    } else {
      this.lives--; this.streak = 0;
      this.showBanner(t('roundLose'), '#ec3013'); flash(this, 0xec3013, 200); shake(this, 0.02, 350);
      this.time.delayedCall(500, () => this.sfx('lose'));
    }
    this.updateHud();
    if (this.lives <= 0) { this.endGame({ delay: 2400 }); return; }
    this.time.delayedCall(2600, () => this.clearBoard());
  }

  private clearBoard(): void {
    if (this.isOver) return;
    this.tweens.add({ targets: this.banner, alpha: 0, duration: 250, onComplete: () => this.banner.setVisible(false) });
    this.sfx('clear', { volume: 0.6 });
    this.view.clear();
    this.time.delayedCall(700, () => { if (!this.isOver) this.startRound(); });
  }

  updateGame(_time: number, delta: number): void {
    // turn-based: everything else is driven by input, timers and tweens
    this.clock.update(delta);
  }
}

function clip(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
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
