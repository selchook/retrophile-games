import Phaser from 'phaser';
import { ArcadeScene, TurnClock, burst, shake, flash, txt, t, rng, net, isEasy, showKeyHelp, hudChip, HudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_GAP } from '@core';
import { Brain, COLS, ROWS, winLine } from './ai';
import { BoardView, Legend, YELLOW as AI_TINT } from './board';

// [search depth, random-move chance] per difficulty level
const LEVELS: Array<[number, number]> = [[1, 0.45], [2, 0.25], [3, 0.12], [4, 0.05], [5, 0], [6, 0], [9, 0]];
// Easy (practice): a short, gentle ladder that never searches deeper than 2 and often plays at random
const EASY_LEVELS: Array<[number, number]> = [[1, 0.6], [1, 0.45], [2, 0.35]];

type State = 'player' | 'ai' | 'busy';
/** Online move message: column + move number (guards against stale messages after a rematch). */
interface DropMsg { c: number; n: number }

export class PlayScene extends ArcadeScene {
  private cells: number[] = [];
  /** The board's drawing (board.ts): room, frame, chips, hover chip; the menu's backdrop uses it too. */
  board!: BoardView;
  private state: State = 'busy';
  private hoverCol = 3;
  private status!: TurnChip;
  private rivalChip!: HudChip;
  private streakChip!: HudChip;
  private banner!: Phaser.GameObjects.Text;
  private level = 0;
  private levels = LEVELS;
  private lives = 3;
  private streak = 0;
  private round = 0;
  private playerMoves = 0;
  // online two-player state (net.active): host = red (1), guest = yellow (2); net.starter moves first
  private online = false;
  private mine = 1;
  private moveNo = 0;
  private inbox: DropMsg[] = [];
  private clock!: TurnClock;          // online: 30 s a move (src/core/turn-clock.ts)

  createGame(): void {
    this.cells = new Array(COLS * ROWS).fill(0);
    this.state = 'busy'; this.hoverCol = 3;
    this.level = 0; this.lives = 3; this.streak = 0; this.round = 0; this.playerMoves = 0;
    this.levels = isEasy() ? EASY_LEVELS : LEVELS;
    this.online = net.active;
    this.mine = this.online && net.seat === 1 ? 2 : 1;
    this.moveNo = 0; this.inbox = [];
    this.useHud = !this.online;

    this.cameras.main.setBackgroundColor('#101a3a');
    const board = this.board = new BoardView(this);
    const L = board.L;
    board.setHover(this.hoverCol, this.mine);

    // HUD: whose turn in a highlighted chip over the board (landscape: atop the side column); the
    // rival and the streak in chips (portrait: the HUD's second row; landscape: the side column;
    // online: the opponent's name on the top row, as there is no core HUD)
    this.status = new TurnChip(this, L.col, L.statusY, { align: 'center', size: 26, height: 52, minWidth: 200, depth: 30 }).setText('');
    const chipsY = L.land ? L.chipsY : HUD_ROW2_Y;
    this.rivalChip = hudChip(this, L.col, this.online ? (L.land ? L.chipsY : HUD_ROW_Y) : chipsY, { align: 'center', color: '#3ee6ff' });
    this.streakChip = hudChip(this, L.col, chipsY, { align: 'center', color: '#ffd23f' }).setVisible(!this.online);
    // online: the move clock (portrait: on the second row, where the streak sits offline;
    // landscape: under the rival in the side column)
    this.clock = new TurnClock(this, { x: L.col, y: L.land ? L.chipsY + 64 : HUD_ROW2_Y, tick: 'move', onTimeout: () => this.autoDrop() });
    this.banner = txt(this, L.bx + COLS * L.cell / 2, L.by + ROWS * L.cell / 2, '', { title: true, size: 50, strokeThickness: 10 }).setDepth(40).setVisible(false);

    // legend: each side's chip and name
    const peer = clip(net.peerName || t('opponent'), 9);
    const redName = !this.online ? t('you') : this.mine === 1 ? t('you') : peer;
    const yellowName = !this.online ? t('cpu') : this.mine === 2 ? t('you') : peer;
    new Legend(this, L, redName, yellowName);
    // on touch screens how to drop a chip; desktops get the key caps, once per browser
    if (this.sys.game.device.input.touch) txt(this, L.col, L.hintY, t('touchHint'), { size: 24, color: '#8890b8', wrap: L.hintW });
    showKeyHelp(this, L.land ? { x: L.col, maxW: 440, bottom: 24 } : {});

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const c = this.board.colAt(p.x);
      if (c >= 0 && c !== this.hoverCol) { this.hoverCol = c; this.placeHover(); }
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.y < 110) return;
      const c = this.board.colAt(p.x);
      if (c < 0) return;
      this.hoverCol = c; this.placeHover();
      this.playerDrop();
    });
    const kb = this.input.keyboard;
    const step = (d: number) => {
      this.hoverCol = Phaser.Math.Wrap(this.hoverCol + d, 0, COLS);
      this.placeHover();
      if (this.state === 'player') this.sfx('move', { volume: 0.4 });
    };
    kb?.on('keydown-LEFT', () => step(-1));
    kb?.on('keydown-A', () => step(-1));
    kb?.on('keydown-RIGHT', () => step(1));
    kb?.on('keydown-D', () => step(1));
    for (const k of ['SPACE', 'ENTER', 'DOWN', 'S', 'Z']) kb?.on(`keydown-${k}`, () => this.playerDrop());
    ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN'].forEach((k, i) => kb?.on(`keydown-${k}`, () => {
      this.hoverCol = i; this.placeHover(); this.playerDrop();
    }));

    if (this.online) {
      net.onScene(this, 'drop', (d: DropMsg) => {
        if (!d || typeof d.c !== 'number') return;
        this.inbox.push(d);
        this.takeRemote();
      });
    }

    this.updateHud();
    this.startRound();
  }

  /** Online: applies the opponent's queued move once it is their turn here too. */
  private takeRemote(): void {
    while (this.state === 'ai' && !this.isOver && this.inbox.length) {
      const d = this.inbox.shift()!;
      if (d.n !== this.moveNo || d.c < 0 || d.c >= COLS || this.height(d.c) >= ROWS) continue;
      this.hoverCol = d.c;
      this.drop(d.c, 3 - this.mine);
    }
  }

  cellX(c: number): number { return this.board.cellX(c); }
  cellY(r: number): number { return this.board.cellY(r); }
  private height(c: number): number {
    let h = 0;
    while (h < ROWS && this.cells[c * ROWS + h]) h++;
    return h;
  }

  private placeHover(): void {
    this.board.setHover(this.hoverCol, this.mine);
  }

  private updateHud(): void {
    if (this.online) {
      this.rivalChip.setText(t('vs', { name: net.peerName || t('opponent') }));
      return;
    }
    this.hud.setLives(this.lives);
    this.hud.setLevel(this.level + 1);
    this.rivalChip.setText(t('rival', { name: t('d' + Math.min(this.level, this.levels.length - 1)) }));
    this.streakChip.setText(t('streak', { n: this.streak }));
    // the two sit side by side, centred (portrait: the HUD's second row; landscape: the side column)
    const L = this.board.L, y = L.land ? L.chipsY : HUD_ROW2_Y;
    const w = this.rivalChip.chipWidth + HUD_GAP + this.streakChip.chipWidth, x0 = L.col - w / 2;
    this.rivalChip.setAnchor(x0, y, 'left');
    this.streakChip.setAnchor(x0 + this.rivalChip.chipWidth + HUD_GAP, y, 'left');
  }

  /** The turn chip shows the colour of the side to move. */
  private turnIcon(who: number): void {
    this.status.setIcon(who === 1 ? 'chip-p' : 'chip-ai', undefined, 32);
    if (who === 2) this.status.icon?.setTint(AI_TINT); else this.status.icon?.clearTint();
  }

  private setTurn(s: State): void {
    this.state = s;
    const mine = s === 'player';
    this.board.showHover(mine);
    if (this.online) {
      this.status.setText(mine ? t('netMine') : s === 'ai' ? t('netTheirs') : '');
      this.status.setTextColor(mine ? (this.mine === 1 ? '#ff5a4a' : '#ffd23f') : '#8890b8');
      if (s !== 'busy') this.turnIcon(mine ? this.mine : 3 - this.mine);
      if (mine) {
        if (this.moveNo > 0) this.sfx('turn', { volume: 0.45 });
      }
      if (s === 'busy') this.clock.hold(); else this.clock.start(mine);
      if (s === 'ai') this.takeRemote();
      return;
    }
    this.status.setText(mine ? t('yourTurn') : s === 'ai' ? t('aiTurn') : '');
    this.status.setTextColor(mine ? '#ff5a4a' : '#ffd23f');
    if (s !== 'busy') this.turnIcon(mine ? 1 : 2);
    if (s === 'ai') this.time.delayedCall(rng.int(350, 650), () => this.aiMove());
  }

  private startRound(): void {
    this.round++;
    this.playerMoves = 0;
    this.placeHover();
    if (this.online) this.setTurn(net.myTurnFirst ? 'player' : 'ai');   // the round's starter moves first
    else this.setTurn(this.round % 2 === 1 ? 'player' : 'ai');
  }

  private playerDrop(): void {
    if (this.state !== 'player' || this.isOver) return;
    if (this.height(this.hoverCol) >= ROWS) {
      this.sfx('error', { volume: 0.5 });
      this.tweens.add({ targets: this.board.hover, x: this.board.hover.x + 10, duration: 50, yoyo: true, repeat: 2 });
      return;
    }
    this.playerMoves++;
    if (this.online) net.send('drop', { c: this.hoverCol, n: this.moveNo } satisfies DropMsg);
    this.drop(this.hoverCol, this.mine);
  }

  /** Online: my move clock ran out, so a random open column drops for me. */
  private autoDrop(): void {
    const open = [...Array(COLS).keys()].filter((c) => this.height(c) < ROWS);
    if (this.state !== 'player' || !open.length) return;
    this.hoverCol = rng.pick(open);
    this.placeHover();
    this.playerDrop();
  }

  /** The AI at the current level: search depth and the chance of a random move. */
  ai(): { depth: number; random: number } {
    const [depth, random] = this.levels[Math.min(this.level, this.levels.length - 1)];
    return { depth, random };
  }

  private aiMove(): void {
    if (this.isOver || this.state !== 'ai') return;
    const { depth, random } = this.ai();
    const col = new Brain(this.cells).choose(2, depth, random, 90);
    if (col < 0) return this.finishRound(0, null);
    this.hoverCol = col;
    this.drop(col, 2);
  }

  private drop(col: number, who: number): void {
    const r = this.height(col);
    const idx = col * ROWS + r;
    this.cells[idx] = who;
    this.moveNo++;
    this.state = 'busy';
    this.clock.hold();
    if (this.online && who === this.mine) { this.status.setText(t('netTheirs')).setTextColor('#8890b8'); this.turnIcon(3 - this.mine); }
    this.board.showHover(false);
    this.board.drop(col, r, who, () => {
      this.sfx(rng.chance(0.5) ? 'drop1' : 'drop2', { volume: 0.7 });
      if (this.isOver) return;
      const line = winLine(this.cells, idx);
      if (this.online) {
        if (line) return this.finishOnline(who, line);
        if (this.cells.every((v) => v !== 0)) return this.finishOnline(0, null);
        return this.setTurn(who === this.mine ? 'ai' : 'player');
      }
      if (line) return this.finishRound(who, line);
      if (this.cells.every((v) => v !== 0)) return this.finishRound(0, null);
      this.setTurn(who === 1 ? 'ai' : 'player');
    });
  }

  private finishRound(winner: number, line: number[] | null): void {
    this.state = 'busy';
    this.status.setText('');
    if (line) this.winLine(line, winner);
    let msg: string, color: string;
    if (winner === 1) {
      this.streak++;
      const bonus = Math.max(0, 22 - this.playerMoves) * 10;
      this.addScore(100 * (this.level + 1) + bonus + this.streak * 25, this.board.cellX(3), this.board.L.by - 20);
      this.level = Math.min(this.level + 1, this.levels.length - 1);
      msg = t('roundWin'); color = '#5dff7a';
      this.sfx('win'); flash(this, 0x5dff7a, 150);
    } else if (winner === 2) {
      this.lives--; this.streak = 0;
      msg = t('roundLose'); color = '#ec3013';
      this.sfx('lose'); flash(this, 0xec3013, 200); shake(this, 0.02, 350);
    } else {
      this.addScore(25, this.board.cellX(3), this.board.L.by - 20);
      msg = t('roundDraw'); color = '#3ee6ff';
      this.sfx('draw');
    }
    this.updateHud();
    this.banner.setText(msg).setColor(color).setVisible(true).setScale(0.3).setAlpha(1);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 400, ease: 'Back.easeOut' });
    if (this.lives <= 0) {
      this.endGame({ delay: 1600 });
      return;
    }
    this.time.delayedCall(1800, () => this.clearBoard());
  }

  /** Online result: both screens run the same rules, so both reach the same verdict here. */
  private finishOnline(winner: number, line: number[] | null): void {
    this.state = 'busy';
    this.status.setText('');
    this.board.showHover(false);
    if (line) this.winLine(line, winner);
    let msg: string, color: string, title: string;
    const win = winner === this.mine;
    if (winner === 0) {
      msg = t('roundDraw'); color = '#3ee6ff'; title = t('draw');
      this.setScore(25);
      this.sfx('draw');
    } else if (win) {
      msg = t('roundWin'); color = '#5dff7a'; title = t('youWin');
      this.setScore(100 + Math.max(0, 22 - this.playerMoves) * 10);
      this.sfx('win'); flash(this, 0x5dff7a, 150);
    } else {
      msg = t('roundLose'); color = '#ec3013'; title = t('youLose');
      this.sfx('lose'); flash(this, 0xec3013, 200); shake(this, 0.02, 350);
    }
    this.banner.setText(msg).setColor(color).setVisible(true).setScale(0.3).setAlpha(1);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 400, ease: 'Back.easeOut' });
    this.endGame({ win, title, draw: winner === 0, delay: 1800 });
  }

  private clearBoard(): void {
    if (this.isOver) return;
    this.tweens.add({ targets: this.banner, alpha: 0, duration: 250, onComplete: () => this.banner.setVisible(false) });
    this.sfx('clear', { volume: 0.6 });
    this.board.clear();
    this.cells.fill(0);
    this.time.delayedCall(800, () => { if (!this.isOver) this.startRound(); });
  }

  /** The winning four pulse over the frame, with bursts in the winner's colours. */
  private winLine(line: number[], winner: number): void {
    this.board.highlight(line);
    for (const i of line) {
      const c = this.board.chips[i];
      if (c) burst(this, c.x, c.y, winner === 1 ? [0xec3013, 0xffffff, 0xffd23f] : [AI_TINT, 0xffffff], 14, 260);
    }
    shake(this, 0.012, 300);
  }

  updateGame(_time: number, delta: number): void {
    // turn-based: everything else runs from input events and tweens
    this.clock.update(delta);
  }
}

function clip(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

/**
 * Whose turn it is, in a HUD chip over the board: hidden while empty, it pops when the text
 * changes and carries the mover's chip as its icon.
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
}
