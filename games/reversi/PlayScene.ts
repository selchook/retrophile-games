import Phaser from 'phaser';
import { ArcadeScene, TurnClock, burst, shake, flash, txt, t, rng, net, isEasy, showKeyHelp, HudChip, hudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_GAP } from '@core';
import { Brain, N, flips, legalMoves, count } from './ai';
import { BoardView, CountPanel } from './board';
// [search depth, random-move chance] per level
const LEVELS: Array<[number, number]> = [[1, 0.4], [2, 0.15], [3, 0], [4, 0], [5, 0], [7, 0]];
// Easy (practice): a short ladder that never searches deeper than 2 and often plays at random
const EASY_LEVELS: Array<[number, number]> = [[1, 0.65], [1, 0.5], [2, 0.4]];

type State = 'player' | 'ai' | 'busy';
/** Online move message: square + move number (guards against stale messages after a rematch). */
interface MoveMsg { i: number; n: number }

export class PlayScene extends ArcadeScene {
  private board: number[] = [];
  /** The board's drawing (board.ts): room, felt, discs, hints, cursor; the menu's backdrop uses it too. */
  view!: BoardView;
  private panel!: CountPanel;
  private cur = 19;
  private state: State = 'busy';
  private status!: TurnChip;
  private rivalChip!: HudChip;
  private streakChip!: HudChip;
  private banner!: Phaser.GameObjects.Text;
  private level = 0;
  private levels = LEVELS;
  private lives = 2;
  private streak = 0;
  private round = 0;
  // black (1) always moves first. Online: the round's starter (net.starter) plays black, the
  // other player white (2). Solo: the player takes black in odd rounds and white in even ones,
  // so the CPU opens even rounds with black.
  private online = false;
  private mine = 1;
  private moveNo = 0;
  private inbox: MoveMsg[] = [];
  private clock!: TurnClock;          // online: 30 s a move (src/core/turn-clock.ts)

  createGame(): void {
    this.board = new Array(64).fill(0);
    this.state = 'busy'; this.cur = 19;
    this.level = 0; this.lives = 2; this.streak = 0; this.round = 0;
    this.levels = isEasy() ? EASY_LEVELS : LEVELS;
    this.online = net.active;
    this.mine = this.online && !net.myTurnFirst ? 2 : 1;
    this.moveNo = 0; this.inbox = [];
    this.useHud = !this.online;
    this.cameras.main.setBackgroundColor('#0d2418');

    // the club room, the walnut frame, the felt and its grid (board.ts)
    const view = this.view = new BoardView(this);
    const L = view.L, S = N * L.cell;

    // HUD: whose turn in a highlighted chip over the board (landscape: atop the side column); the
    // rival and the streak in chips (portrait: the HUD's second row; landscape: the side column;
    // online: the opponent's name, on the top row as there is no core HUD)
    this.status = new TurnChip(this, L.col, L.statusY, { align: 'center', size: 26, height: 52, minWidth: 200, depth: 30 }).setText('');
    const chipsY = L.land ? L.chipsY : HUD_ROW2_Y;
    this.rivalChip = hudChip(this, L.col, this.online ? (L.land ? L.chipsY : HUD_ROW_Y) : chipsY, { align: 'center', color: '#3ee6ff' });
    this.streakChip = hudChip(this, L.col, chipsY, { align: 'center', color: '#ffd23f' }).setVisible(!this.online);
    // online: the move clock (portrait: on the second row, where the streak sits offline;
    // landscape: under the rival in the side column)
    this.clock = new TurnClock(this, { x: L.col, y: L.land ? L.chipsY + 64 : HUD_ROW2_Y, tick: 'move', onTimeout: () => this.autoMove() });
    this.banner = txt(this, L.bx + S / 2, L.by + S / 2, '', { title: true, size: 50, strokeThickness: 10 }).setDepth(40).setVisible(false);

    // disc counters
    this.panel = new CountPanel(this, L);
    this.setNames();
    // on touch screens how to move; desktops get the key caps, once per browser
    if (this.sys.game.device.input.touch) txt(this, L.col, L.hintY, t('touchHint'), { size: 24, color: '#7fae90', wrap: L.hintW });
    showKeyHelp(this, L.land ? { x: L.col, maxW: 440, bottom: 24 } : {});

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const i = this.view.squareAt(p.x, p.y);
      if (i < 0) return;
      this.cur = i; this.placeCursor();
      this.playerMove(this.cur);
    });
    const kb = this.input.keyboard;
    const mv = (dx: number, dy: number) => {
      const c = Phaser.Math.Wrap((this.cur % N) + dx, 0, N), r = Phaser.Math.Wrap(Math.floor(this.cur / N) + dy, 0, N);
      this.cur = r * N + c; this.placeCursor();
      this.sfx('move', { volume: 0.35 });
    };
    kb?.on('keydown-LEFT', () => mv(-1, 0)); kb?.on('keydown-A', () => mv(-1, 0));
    kb?.on('keydown-RIGHT', () => mv(1, 0)); kb?.on('keydown-D', () => mv(1, 0));
    kb?.on('keydown-UP', () => mv(0, -1)); kb?.on('keydown-W', () => mv(0, -1));
    kb?.on('keydown-DOWN', () => mv(0, 1)); kb?.on('keydown-S', () => mv(0, 1));
    for (const k of ['SPACE', 'ENTER', 'Z']) kb?.on(`keydown-${k}`, () => this.playerMove(this.cur));

    if (this.online) {
      net.onScene(this, 'move', (d: MoveMsg) => {
        if (!d || typeof d.i !== 'number') return;
        this.inbox.push(d);
        this.takeRemote();
      });
    }

    this.updateHud();
    this.startRound();
  }

  /** Online: applies the opponent's queued move once it is their turn here too. */
  private takeRemote(): void {
    const opp = 3 - this.mine;
    while (this.state === 'ai' && !this.isOver && this.inbox.length) {
      const d = this.inbox.shift()!;
      if (d.n !== this.moveNo || d.i < 0 || d.i >= N * N) continue;
      const f = flips(this.board, d.i, opp);
      if (!f.length) continue;
      this.play(d.i, opp, f);
    }
  }

  private cx(i: number): number { return this.view.cx(i); }
  private cy(i: number): number { return this.view.cy(i); }

  /** The discs on the board, by square (the view's). */
  get discs(): Array<Phaser.GameObjects.Image | null> { return this.view.discs; }

  /** The names over the disc counters: who plays black and who white this round. */
  private setNames(): void {
    const rival = this.online ? clip(net.peerName || t('opponent'), 10) : t('cpu');
    this.panel.setNames(this.mine === 1 ? t('you') : rival, this.mine === 2 ? t('you') : rival);
  }

  private placeCursor(): void {
    this.view.setCursor(this.cur);
  }

  private updateHud(): void {
    this.hud.setLives(this.lives);
    if (this.online) this.rivalChip.setText(t('vs', { name: net.peerName || t('opponent') }));
    else {
      this.hud.setLevel(this.level + 1);
      this.rivalChip.setText(t('rival', { name: t('d' + this.level) }));
      this.streakChip.setText(t('streak', { n: this.streak }));
      // side by side, centred (portrait: the HUD's second row; landscape: the side column)
      const L = this.view.L, y = L.land ? L.chipsY : HUD_ROW2_Y;
      const w = this.rivalChip.chipWidth + HUD_GAP + this.streakChip.chipWidth, x0 = L.col - w / 2;
      this.rivalChip.setAnchor(x0, y, 'left');
      this.streakChip.setAnchor(x0 + this.rivalChip.chipWidth + HUD_GAP, y, 'left');
    }
    this.panel.set(count(this.board, 1), count(this.board, 2));
  }

  private putDisc(i: number, p: number, animate: boolean): void {
    this.board[i] = p;
    this.view.put(i, p, animate);
  }

  private startRound(): void {
    this.round++;
    this.view.clear(false);
    this.board.fill(0);
    this.putDisc(27, 2, true); this.putDisc(28, 1, true); this.putDisc(35, 1, true); this.putDisc(36, 2, true);
    // black always moves first. Online: black is the round's starter; solo: the player takes black
    // and starts odd rounds, the CPU takes black and starts even ones
    if (!this.online) { this.mine = this.round % 2 === 1 ? 1 : 2; this.setNames(); }
    this.updateHud();
    this.time.delayedCall(300, () => this.nextTurn(1, false));
  }

  private showHints(on: boolean): void {
    this.view.showHints(on ? legalMoves(this.board, this.mine) : []);
  }

  /** Sets up a turn for p, handling passes and the end of the round. */
  private nextTurn(p: number, prevPassed: boolean): void {
    if (this.isOver) return;
    const moves = legalMoves(this.board, p);
    if (!moves.length) {
      if (prevPassed || !legalMoves(this.board, 3 - p).length) return this.finishRound();
      this.state = 'busy';
      this.clock.hold();               // a forced pass: the other side moves again next
      this.showBanner(t('pass'), '#ffd23f');
      this.sfx('pass');
      this.time.delayedCall(1100, () => { this.hideBanner(); this.nextTurn(3 - p, true); });
      return;
    }
    this.clock.start(p === this.mine);
    if (p === this.mine) {
      this.state = 'player';
      this.status.setText(this.online ? t('netMine') : t('yourTurn')).setColor('#f3f2f2');
      this.status.setIcon(p === 1 ? 'disc-b' : 'disc-w', undefined, 32);
      if (this.online && this.moveNo > 0) this.sfx('turn', { volume: 0.45 });
      this.showHints(true);
      this.view.cursor.setVisible(true);
      if (!moves.includes(this.cur)) { this.cur = moves[0]; }
      this.placeCursor();
    } else {
      this.state = 'ai';
      this.status.setText(this.online ? t('netTheirs') : t('aiTurn')).setColor(this.online ? '#8fb8a0' : '#ffd23f');
      this.status.setIcon(p === 1 ? 'disc-b' : 'disc-w', undefined, 32);
      this.showHints(false);
      this.view.cursor.setVisible(false);
      if (this.online) this.takeRemote();
      else this.time.delayedCall(rng.int(400, 700), () => this.aiMove());
    }
  }

  private playerMove(i: number): void {
    if (this.state !== 'player' || this.isOver) return;
    const f = flips(this.board, i, this.mine);
    if (!f.length && this.online) {
      // online assist: jump to the nearest legal square; a second tap / Space plays it
      const moves = legalMoves(this.board, this.mine);
      const dist = (m: number) => Math.hypot((m % N) - (i % N), Math.floor(m / N) - Math.floor(i / N));
      this.cur = moves.reduce((best, m) => (dist(m) < dist(best) ? m : best), moves[0]);
      this.placeCursor();
      this.sfx('move', { volume: 0.4 });
      this.tweens.add({ targets: this.view.cursor, scale: { from: 1.3, to: 1 }, duration: 160, ease: 'Back.easeOut' });
      return;
    }
    if (!f.length) {
      this.sfx('error', { volume: 0.5 });
      this.tweens.add({ targets: this.view.cursor, angle: 8, duration: 50, yoyo: true, repeat: 2 });
      return;
    }
    if (this.online) net.send('move', { i, n: this.moveNo } satisfies MoveMsg);
    this.play(i, this.mine, f);
    this.addScore(f.length * 2, this.cx(i), this.cy(i) - 40);
  }

  /** Online: my move clock ran out, so a random legal square is played for me. */
  private autoMove(): void {
    const moves = legalMoves(this.board, this.mine);
    if (this.state !== 'player' || this.isOver || !moves.length) return;
    this.cur = rng.pick(moves);
    this.placeCursor();
    this.playerMove(this.cur);
  }

  /** The AI at the current level: search depth and the chance of a random move. */
  ai(): { depth: number; random: number } {
    const [depth, random] = this.levels[this.level];
    return { depth, random };
  }

  private aiMove(): void {
    if (this.isOver || this.state !== 'ai') return;
    const { depth, random } = this.ai();
    const cpu = 3 - this.mine;
    const m = new Brain().choose(this.board, cpu, depth, random, 80);
    if (m < 0) return this.nextTurn(this.mine, true);
    this.play(m, cpu, flips(this.board, m, cpu));
  }

  private play(i: number, p: number, f: number[]): void {
    this.state = 'busy';
    this.clock.hold();
    this.moveNo++;
    if (this.online && p === this.mine) this.status.setText(t('netTheirs')).setColor('#8fb8a0').setIcon(p === 1 ? 'disc-w' : 'disc-b', undefined, 32);
    this.showHints(false);
    this.view.cursor.setVisible(false);
    this.putDisc(i, p, true);
    this.sfx(rng.chance(0.5) ? 'place' : 'place2', { volume: 0.7 });
    let maxDelay = 0;
    for (const j of f) {
      this.board[j] = p;
      const dist = Math.max(Math.abs((j % N) - (i % N)), Math.abs(Math.floor(j / N) - Math.floor(i / N)));
      const delay = 120 + dist * 90;
      maxDelay = Math.max(maxDelay, delay);
      // flips climb in pitch as the wave spreads out from the new disc
      this.view.flip(j, p, delay, (d) => this.sfx('flip', { volume: 0.25, rate: 1 + Math.min(dist, 7) * 0.05, x: d.x }));
    }
    if (f.length >= 5) {
      shake(this, 0.006, 160);
      this.time.delayedCall(maxDelay + 160, () => this.sfx('big', { volume: 0.5 }));
    }
    this.time.delayedCall(maxDelay + 280, () => {
      this.updateHud();
      this.nextTurn(3 - p, false);
    });
  }

  private showBanner(s: string, color: string): void {
    this.banner.setText(s).setColor(color).setVisible(true).setAlpha(1).setScale(0.3);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 380, ease: 'Back.easeOut' });
  }

  private hideBanner(): void {
    this.tweens.add({ targets: this.banner, alpha: 0, duration: 220, onComplete: () => this.banner.setVisible(false) });
  }

  private finishRound(): void {
    this.state = 'busy';
    this.clock.hold();
    this.showHints(false);
    this.view.cursor.setVisible(false);
    this.status.setText('');
    if (this.online) return this.finishOnline();
    // b: my discs, w: the CPU's (my colour changes from round to round)
    const b = count(this.board, this.mine), w = count(this.board, 3 - this.mine);
    const { bx: BX, by: BY, cell } = this.view.L, cx = BX + N * cell / 2;
    if (b > w) {
      this.streak++;
      this.addScore(150 * (this.level + 1) + (b - w) * 10 + this.streak * 50, cx, BY - 10);
      this.level = Math.min(this.level + 1, this.levels.length - 1);
      this.showBanner(t('roundWin'), '#5dff7a');
      this.sfx('win'); flash(this, 0x5dff7a, 150);
      for (let k = 0; k < 6; k++) this.time.delayedCall(k * 120, () => burst(this, rng.int(BX, BX + N * cell), rng.int(BY, BY + N * cell), [0xffd23f, 0xffffff, 0x5dff7a], 20, 300));
    } else if (w > b) {
      this.lives--; this.streak = 0;
      this.showBanner(t('roundLose'), '#ec3013');
      this.sfx('lose'); flash(this, 0xec3013, 200); shake(this, 0.02, 350);
    } else {
      this.addScore(50, cx, BY - 10);
      this.showBanner(t('roundDraw'), '#3ee6ff');
      this.sfx('pass');
    }
    this.updateHud();
    if (this.lives <= 0) { this.endGame({ delay: 1800 }); return; }
    this.time.delayedCall(2000, () => {
      if (this.isOver) return;
      this.hideBanner();
      this.sfx('clear', { volume: 0.6 });
      this.view.clear();
      this.time.delayedCall(650, () => { if (!this.isOver) this.startRound(); });
    });
  }

  /** Online result: both screens run the same rules on the same moves, so both agree here. */
  private finishOnline(): void {
    const me = count(this.board, this.mine), them = count(this.board, 3 - this.mine);
    const win = me > them;
    const { bx: BX, by: BY, cell } = this.view.L;
    this.setScore(me);
    this.updateHud();
    if (win) {
      this.showBanner(t('roundWin'), '#5dff7a');
      this.sfx('win'); flash(this, 0x5dff7a, 150);
      for (let k = 0; k < 6; k++) this.time.delayedCall(k * 120, () => burst(this, rng.int(BX, BX + N * cell), rng.int(BY, BY + N * cell), [0xffd23f, 0xffffff, 0x5dff7a], 20, 300));
    } else if (them > me) {
      this.showBanner(t('roundLose'), '#ec3013');
      this.sfx('lose'); flash(this, 0xec3013, 200); shake(this, 0.02, 350);
    } else {
      this.showBanner(t('roundDraw'), '#3ee6ff');
      this.sfx('pass');
    }
    this.endGame({ win, title: win ? t('youWin') : them > me ? t('youLose') : t('draw'), draw: me === them, delay: 2000 });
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
