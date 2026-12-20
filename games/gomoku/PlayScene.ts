import Phaser from 'phaser';
import { ArcadeScene, TurnClock, burst, shake, flash, popup, txt, t, rng, net, isEasy, showKeyHelp, HudChip, hudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_GAP } from '@core';
import { N, LEVELS, EASY_LEVELS, choose, winLine, type Level } from './ai';
import { BoardView, Legend } from './board';

type State = 'player' | 'ai' | 'busy';
/** Online move message: intersection + move number (guards against stale messages after a rematch). */
interface MoveMsg { i: number; n: number }

export class PlayScene extends ArcadeScene {
  private board: number[] = [];
  /** The board's drawing (board.ts): room, kaya board, stones, ghost stone; the menu's backdrop uses it too. */
  view!: BoardView;
  private legend!: Legend;
  private state: State = 'busy';
  private cur = 112;
  private status!: TurnChip;
  private rivalChip!: HudChip;
  private streakChip!: HudChip;
  private banner!: Phaser.GameObjects.Text;
  private level = 0;
  private levels = LEVELS;
  private lives = 3;
  private streak = 0;
  private round = 0;
  private moves = 0;
  private playerMoves = 0;
  /** The colour this player plays this round: 1 black (moves first), 2 white. */
  private mine = 1;
  private online = false;
  private moveNo = 0;
  private inbox: MoveMsg[] = [];
  private clock!: TurnClock;          // online: 30 s a move (src/core/turn-clock.ts)

  createGame(): void {
    this.board = new Array(N * N).fill(0);
    this.state = 'busy'; this.cur = 112;
    this.level = 0; this.lives = 3; this.streak = 0; this.round = 0; this.moves = 0; this.playerMoves = 0;
    this.levels = isEasy() ? EASY_LEVELS : LEVELS;
    this.online = net.active;
    this.mine = 1;
    this.moveNo = 0; this.inbox = [];
    this.useHud = !this.online;
    this.cameras.main.setBackgroundColor('#1c140c');

    // the wood room, the kaya board, its grid and star points (board.ts)
    const view = this.view = new BoardView(this);
    const L = view.L;

    // HUD: whose turn in a highlighted chip over the board (landscape: atop the side column); the
    // rival and the streak in chips (portrait: the HUD's second row; landscape: the side column;
    // online: the opponent's name, on the top row as there is no core HUD)
    this.status = new TurnChip(this, L.col, L.statusY, { align: 'center', size: 26, height: 52, minWidth: 200, depth: 30 }).setText('');
    const chipsY = L.land ? L.chipsY : HUD_ROW2_Y;
    this.rivalChip = hudChip(this, L.col, this.online ? (L.land ? L.chipsY : HUD_ROW_Y) : chipsY, { align: 'center', color: '#ffcf8a' });
    this.streakChip = hudChip(this, L.col, chipsY, { align: 'center', color: '#ffd23f' }).setVisible(!this.online);
    // online: the move clock (portrait: on the second row, where the streak sits offline;
    // landscape: under the rival in the side column)
    this.clock = new TurnClock(this, { x: L.col, y: L.land ? L.chipsY + 64 : HUD_ROW2_Y, tick: 'move', onTimeout: () => this.autoMove() });
    // in the status slot (cleared when a round ends), so it never hides the winning five
    this.banner = txt(this, L.col, L.bannerY, '', { title: true, size: 50, strokeThickness: 10 }).setDepth(40).setVisible(false);

    // legend: who plays which colour
    this.legend = new Legend(this, L);
    // on touch screens how to aim and place; desktops get the key caps, once per browser
    if (this.sys.game.device.input.touch) txt(this, L.col, L.hintY, t('touchHint'), { size: 24, color: '#d8b483', wrap: L.hintW });
    showKeyHelp(this, L.land ? { x: L.col, maxW: 440, bottom: 24 } : {});

    // input: mouse places at once; a touch first aims (ghost stone), a second tap places
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch) return;
      const i = this.cellAt(p.x, p.y);
      if (i >= 0 && i !== this.cur) { this.cur = i; this.placeCursor(); }
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const i = this.cellAt(p.x, p.y);
      if (i < 0) return;
      if (p.wasTouch && (i !== this.cur || !this.cursor.visible)) {
        this.cur = i; this.placeCursor();
        if (this.state === 'player') this.sfx('move', { volume: 0.35 });
        return;
      }
      this.cur = i; this.placeCursor();
      this.playerMove();
    });
    const kb = this.input.keyboard;
    const mv = (dx: number, dy: number) => {
      const x = Phaser.Math.Wrap((this.cur % N) + dx, 0, N), y = Phaser.Math.Wrap(Math.floor(this.cur / N) + dy, 0, N);
      this.cur = y * N + x; this.placeCursor();
      if (this.state === 'player') this.sfx('move', { volume: 0.3 });
    };
    kb?.on('keydown-LEFT', () => mv(-1, 0)); kb?.on('keydown-A', () => mv(-1, 0));
    kb?.on('keydown-RIGHT', () => mv(1, 0)); kb?.on('keydown-D', () => mv(1, 0));
    kb?.on('keydown-UP', () => mv(0, -1)); kb?.on('keydown-W', () => mv(0, -1));
    kb?.on('keydown-DOWN', () => mv(0, 1)); kb?.on('keydown-S', () => mv(0, 1));
    for (const k of ['SPACE', 'ENTER', 'Z']) kb?.on(`keydown-${k}`, () => this.playerMove());

    if (this.online) {
      net.onScene(this, 'mv', (d: MoveMsg) => {
        if (!d || typeof d.i !== 'number') return;
        this.inbox.push(d);
        this.takeRemote();
      });
    }

    this.startRound();
  }

  private cellAt(px: number, py: number): number { return this.view.cellAt(px, py); }
  px(i: number): number { return this.view.px(i); }
  py(i: number): number { return this.view.py(i); }

  /** The stones on the board, by intersection (the view's). */
  get stones(): Array<Phaser.GameObjects.Image | null> { return this.view.stones; }
  private get cursor(): Phaser.GameObjects.Image { return this.view.cursor; }
  private get cursorRing(): Phaser.GameObjects.Arc { return this.view.cursorRing; }

  private placeCursor(): void {
    this.view.aim(this.cur);
    this.cursor.setVisible(this.state === 'player' && !this.board[this.cur]);
  }

  /** Online: applies the opponent's queued move once it is their turn here too. */
  private takeRemote(): void {
    while (this.state === 'ai' && !this.isOver && this.inbox.length) {
      const d = this.inbox.shift()!;
      if (d.n !== this.moveNo || d.i < 0 || d.i >= N * N || this.board[d.i]) continue;
      this.place(d.i, 3 - this.mine);
    }
  }

  private updateHud(): void {
    const peer = clip(net.peerName || t('opponent'), 10);
    const other = this.online ? peer : t('cpu');
    this.legend.set(this.mine === 1 ? t('you') : other, this.mine === 2 ? t('you') : other);
    if (this.online) { this.rivalChip.setText(t('vs', { name: net.peerName || t('opponent') })); return; }
    this.hud.setLives(this.lives);
    this.hud.setLevel(this.level + 1);
    this.rivalChip.setText(t('rival', { name: t('d' + this.level) }));
    this.streakChip.setText(t('streak', { n: this.streak }));
    // side by side, centred (portrait: the HUD's second row; landscape: the side column)
    const L = this.view.L, y = L.land ? L.chipsY : HUD_ROW2_Y;
    const w = this.rivalChip.chipWidth + HUD_GAP + this.streakChip.chipWidth, x0 = L.col - w / 2;
    this.rivalChip.setAnchor(x0, y, 'left');
    this.streakChip.setAnchor(x0 + this.rivalChip.chipWidth + HUD_GAP, y, 'left');
  }

  private startRound(): void {
    this.round++;
    this.moves = 0; this.playerMoves = 0;
    // the round's starter plays black, and black moves first
    this.mine = this.online ? (net.myTurnFirst ? 1 : 2) : (this.round % 2 === 1 ? 1 : 2);
    this.cursor.setTexture(this.mine === 1 ? 'gm-b' : 'gm-w');
    this.cur = 112;
    this.view.lastMark.setVisible(false);
    this.updateHud();
    this.time.delayedCall(250, () => this.setTurn(this.mine === 1 ? 'player' : 'ai'));
  }

  private setTurn(s: State): void {
    if (this.isOver) return;
    this.state = s;
    const mine = s === 'player';
    this.cursorRing.setVisible(mine);
    this.placeCursor();
    this.clock.start(mine);
    if (mine) {
      this.status.setText(t('yourTurn')).setColor('#ffd23f');
      this.status.setIcon(this.mine === 1 ? 'gm-b' : 'gm-w', undefined, 32);
      if (this.online && this.moveNo > 0) this.sfx('turn', { volume: 0.45 });
      return;
    }
    this.status.setText(this.online ? t('theirTurn') : t('aiTurn')).setColor('#c9a77a');
    this.status.setIcon(this.mine === 1 ? 'gm-w' : 'gm-b', undefined, 32);
    if (this.online) this.takeRemote();
    else this.time.delayedCall(rng.int(380, 650), () => this.aiMove());
  }

  private playerMove(): void {
    if (this.state !== 'player' || this.isOver) return;
    if (this.board[this.cur]) {
      this.sfx('error', { volume: 0.5 });
      this.tweens.add({ targets: this.cursorRing, x: this.cursorRing.x + 6, duration: 45, yoyo: true, repeat: 2 });
      return;
    }
    this.playerMoves++;
    if (this.online) net.send('mv', { i: this.cur, n: this.moveNo } satisfies MoveMsg);
    this.place(this.cur, this.mine);
  }

  /** Online: my move clock ran out, so the easiest computer level places my stone. */
  private autoMove(): void {
    if (this.state !== 'player' || this.isOver) return;
    let i = -1;
    try { i = choose(this.board, this.mine, EASY_LEVELS[0]); } catch { /* no candidate: random below */ }
    if (i < 0 || this.board[i]) {
      const open = this.board.flatMap((v, k) => (v ? [] : [k]));
      if (!open.length) return;
      i = rng.pick(open);
    }
    this.cur = i;
    this.placeCursor();
    this.playerMove();
  }

  /** The AI at the current level (noise, defence weight, blunder chance, look-ahead, forcing search). */
  ai(): Level {
    return this.levels[Math.min(this.level, this.levels.length - 1)];
  }

  private aiMove(): void {
    if (this.isOver || this.state !== 'ai') return;
    const i = choose(this.board, 3 - this.mine, this.ai());
    if (i < 0 || this.board[i]) return this.finish(0, null);
    this.place(i, 3 - this.mine);
  }

  private place(i: number, who: number): void {
    this.state = 'busy';
    this.clock.hold();
    this.board[i] = who;
    this.moveNo++; this.moves++;
    this.cursor.setVisible(false); this.cursorRing.setVisible(false);
    this.view.place(i, who, (st) => {
      this.sfxAt(rng.chance(0.5) ? 'place' : 'place2', st.x, { volume: 0.75 });
      burst(this, st.x, st.y, who === 1 ? [0x333333, 0x777777] : [0xffffff, 0xddd6c4], 6, 110);
      if (this.isOver) return;
      const line = winLine(this.board, i);
      if (line) return this.finish(who, line);
      if (this.board.every((v) => v !== 0)) return this.finish(0, null);
      this.setTurn(who === this.mine ? 'ai' : 'player');
    });
  }

  private showBanner(s: string, color: string): void {
    this.banner.setText(s).setColor(color).setVisible(true).setAlpha(1).setScale(0.3);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 400, ease: 'Back.easeOut' });
  }

  private celebrateLine(line: number[], winner: number): void {
    // the glow sweeps along the line from one end to the other
    this.view.celebrate(line, winner === this.mine ? 0x5dff7a : 0xec3013, (s, n) => {
      burst(this, s.x, s.y, [0xffd23f, 0xffffff], 12, 220);
      this.sfx('chime', { volume: 0.35, rate: 1 + n * 0.08 });
    });
    shake(this, 0.01, 280);
  }

  private finish(winner: number, line: number[] | null): void {
    this.state = 'busy';
    this.clock.stop();                 // the result banner takes its row
    this.status.setText('');
    this.cursor.setVisible(false); this.cursorRing.setVisible(false);
    if (line) this.celebrateLine(line, winner);
    const { bx: BX, by: BY, gap } = this.view.L, cx = BX + (N - 1) * gap / 2;
    if (this.online) {
      const win = winner === this.mine;
      if (winner === 0) { this.showBanner(t('roundDraw'), '#3ee6ff'); this.setScore(25); this.sfx('draw'); }
      else if (win) {
        this.showBanner(t('roundWin'), '#5dff7a'); flash(this, 0x5dff7a, 150);
        this.setScore(100 + Math.max(0, 60 - this.playerMoves) * 5);
        this.time.delayedCall(500, () => this.sfx('win'));
      } else { this.showBanner(t('roundLose'), '#ec3013'); flash(this, 0xec3013, 200); this.time.delayedCall(500, () => this.sfx('lose')); }
      this.endGame({ win, title: winner === 0 ? t('draw') : win ? t('youWin') : t('youLose'), draw: winner === 0, delay: 2200 });
      return;
    }
    if (winner === this.mine) {
      this.streak++;
      const pts = 100 * (this.level + 1) + Math.max(0, 40 - this.playerMoves) * 5 + this.streak * 25;
      this.time.delayedCall(500, () => { this.addScore(pts, cx, BY - 40); this.sfx('win'); });
      this.level = Math.min(this.level + 1, this.levels.length - 1);
      this.showBanner(t('roundWin'), '#5dff7a'); flash(this, 0x5dff7a, 150);
      if (this.streak >= 2) popup(this, cx, BY + 120, t('streak', { n: this.streak }), '#ffd23f', 34);
    } else if (winner) {
      this.lives--; this.streak = 0;
      this.showBanner(t('roundLose'), '#ec3013'); flash(this, 0xec3013, 200); shake(this, 0.02, 350);
      this.time.delayedCall(500, () => this.sfx('lose'));
    } else {
      this.addScore(25, cx, BY - 40);
      this.showBanner(t('roundDraw'), '#3ee6ff'); this.sfx('draw');
    }
    this.updateHud();
    if (this.lives <= 0) { this.endGame({ delay: 2200 }); return; }
    this.time.delayedCall(2400, () => this.clearBoard());
  }

  private clearBoard(): void {
    if (this.isOver) return;
    this.tweens.add({ targets: this.banner, alpha: 0, duration: 250, onComplete: () => this.banner.setVisible(false) });
    this.sfx('clear', { volume: 0.6 });
    this.view.clear();
    this.board.fill(0);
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
