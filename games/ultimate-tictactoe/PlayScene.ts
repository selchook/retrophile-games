import Phaser from 'phaser';
import { ArcadeScene, TurnClock, burst, shake, flash, popup, txt, t, rng, net, isEasy, showKeyHelp, HudChip, hudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_GAP } from '@core';
import { State, newState, play, legal, isLegal, winLine, Mcts, LEVELS, EASY_LEVELS, tactical, type AiLevel } from './rules';
import { think, nextToken } from './ai-client';
import { BoardView, Legend, X_COL, O_COL } from './board';

/** Fallback only (no Web Worker): longest the frame-sliced main-thread search thinks per move (wall time, ms). */
const AI_WALL_MS = 950;
/** The rival never answers faster than this (ms), so its move reads as a move. */
const AI_MIN_MS = 450;
/** The worker's answer when the search has to run on the main thread instead. */
const SLICED = -2;

type Turn = 'player' | 'ai' | 'busy';
interface MoveMsg { i: number; n: number }

export class PlayScene extends ArcadeScene {
  private st: State = newState();
  /** The board's drawing (board.ts): room, boards, marks, frames, cursor; the menu's backdrop uses it too. */
  view!: BoardView;
  private legend!: Legend;
  private turn: Turn = 'busy';
  private cur = 40;
  private status!: TurnChip;
  private rivalChip!: HudChip;
  private streakChip!: HudChip;
  private banner!: Phaser.GameObjects.Text;
  private level = 0;
  private levels = LEVELS;
  private lives = 3;
  private streak = 0;
  private round = 0;
  private myMoves = 0;
  private mine: 1 | 2 = 1;
  private online = false;
  private moveNo = 0;
  private inbox: MoveMsg[] = [];
  private mcts: Mcts | null = null;
  private aiAt = 0;
  private dots = 0;
  /** Id of the AI request this turn waits for (answers to older ones are dropped). */
  private aiToken = 0;
  private clock!: TurnClock;          // online: 30 s a move (src/core/turn-clock.ts)

  createGame(): void {
    this.st = newState();
    this.turn = 'busy'; this.cur = 40;
    this.level = 0; this.lives = 3; this.streak = 0; this.round = 0; this.myMoves = 0;
    this.levels = isEasy() ? EASY_LEVELS : LEVELS;
    this.online = net.active; this.mine = 1; this.moveNo = 0; this.inbox = [];
    this.mcts = null; this.aiAt = 0; this.dots = 0; this.aiToken = 0;
    this.useHud = !this.online;
    this.cameras.main.setBackgroundColor('#12102a');

    // the violet room, the big board and its nine small boards (board.ts)
    const view = this.view = new BoardView(this);
    const L = view.L;

    // HUD: whose turn in a highlighted chip over the board (wide enough for the thinking dots;
    // landscape: atop the side column); the rival and the streak in chips (portrait: the HUD's
    // second row; landscape: the side column; online: the opponent's name, on the top row as there
    // is no core HUD)
    this.status = new TurnChip(this, L.col, L.statusY, { align: 'center', size: 26, height: 52, minWidth: 300, depth: 30 }).setText('');
    const chipsY = L.land ? L.chipsY : HUD_ROW2_Y;
    this.rivalChip = hudChip(this, L.col, this.online ? (L.land ? L.chipsY : HUD_ROW_Y) : chipsY, { align: 'center', color: '#c9c3ff' });
    this.streakChip = hudChip(this, L.col, chipsY, { align: 'center', color: '#ffd23f' }).setVisible(!this.online);
    // online: the move clock (portrait: on the second row, where the streak sits offline;
    // landscape: under the rival in the side column)
    this.clock = new TurnClock(this, { x: L.col, y: L.land ? L.chipsY + 64 : HUD_ROW2_Y, tick: 'move', onTimeout: () => this.autoMove() });
    this.banner = txt(this, L.col, L.bannerY, '', { title: true, size: 46, strokeThickness: 10 }).setDepth(40).setVisible(false);

    // legend: who plays which mark, and small boards won
    this.legend = new Legend(this, L);
    // on touch screens where to tap; desktops get the key caps, once per browser
    if (this.sys.game.device.input.touch) txt(this, L.col, L.hintY, t('touchHint'), { size: 24, color: '#a9a3d8', wrap: L.hintW });
    showKeyHelp(this, L.land ? { x: L.col, maxW: 440, bottom: 24 } : {});

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch) return;
      const m = this.cellAt(p.x, p.y);
      if (m >= 0 && m !== this.cur) { this.cur = m; this.placeCursor(); }
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const m = this.cellAt(p.x, p.y);
      if (m < 0) return;
      this.cur = m; this.placeCursor();
      this.playerMove();
    });
    const kb = this.input.keyboard;
    const mv = (dx: number, dy: number) => this.moveCursor(dx, dy);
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

  // ---------------------------------------------------------------- geometry
  private boardX(b: number): number { return this.view.boardX(b); }
  private boardY(b: number): number { return this.view.boardY(b); }
  cx(m: number): number { return this.view.cx(m); }
  cy(m: number): number { return this.view.cy(m); }
  /** The marks on the board, by cell (the view's). */
  get marks(): Array<Phaser.GameObjects.Image | null> { return this.view.marks; }
  private get cursor(): Phaser.GameObjects.Rectangle { return this.view.cursor; }
  private get ghost(): Phaser.GameObjects.Image { return this.view.ghost; }
  /** Global 9x9 grid position of a cell. */
  private gxy(m: number): [number, number] { const b = (m / 9) | 0, c = m % 9; return [(b % 3) * 3 + (c % 3), Math.floor(b / 3) * 3 + Math.floor(c / 3)]; }
  private fromG(gx: number, gy: number): number { return (Math.floor(gy / 3) * 3 + Math.floor(gx / 3)) * 9 + (gy % 3) * 3 + (gx % 3); }

  private cellAt(px: number, py: number): number { return this.view.cellAt(px, py); }

  private moveCursor(dx: number, dy: number): void {
    let [gx, gy] = this.gxy(this.cur);
    if (this.st.next >= 0) {
      // confined to the small board that must be played
      const b = this.st.next, ox = (b % 3) * 3, oy = Math.floor(b / 3) * 3;
      if (gx < ox || gx > ox + 2 || gy < oy || gy > oy + 2) { gx = ox + 1; gy = oy + 1; }
      else { gx = ox + Phaser.Math.Wrap(gx - ox + dx, 0, 3); gy = oy + Phaser.Math.Wrap(gy - oy + dy, 0, 3); }
    } else {
      gx = Phaser.Math.Wrap(gx + dx, 0, 9); gy = Phaser.Math.Wrap(gy + dy, 0, 9);
    }
    this.cur = this.fromG(gx, gy);
    this.placeCursor();
    if (this.turn === 'player') this.sfx('move', { volume: 0.3 });
  }

  private placeCursor(): void {
    const x = this.cx(this.cur), y = this.cy(this.cur);
    const mine = this.turn === 'player';
    this.cursor.setPosition(x, y).setVisible(mine);
    this.cursor.setStrokeStyle(4, isLegal(this.st, this.cur) ? 0xffd23f : 0x6a6490);
    this.ghost.setPosition(x, y).setVisible(mine && isLegal(this.st, this.cur));
  }

  /** At the start of my turn, put the cursor inside the board I must play (keyboard players). */
  private snapCursor(): void {
    if (isLegal(this.st, this.cur)) return;
    const moves = legal(this.st);
    if (!moves.length) return;
    if (this.st.next >= 0) {
      const centre = this.st.next * 9 + 4;
      this.cur = moves.includes(centre) ? centre : moves[0];
    } else {
      this.cur = moves.reduce((a, m) => (Math.hypot(this.cx(m) - this.cx(this.cur), this.cy(m) - this.cy(this.cur)) < Math.hypot(this.cx(a) - this.cx(this.cur), this.cy(a) - this.cy(this.cur)) ? m : a), moves[0]);
    }
  }

  // ---------------------------------------------------------------- flow
  private updateHud(): void {
    const peer = clip(net.peerName || t('opponent'), 10);
    const other = this.online ? peer : t('cpu');
    this.legend.nameX.setText(this.mine === 1 ? t('you') : other);
    this.legend.nameO.setText(this.mine === 2 ? t('you') : other);
    let x = 0, o = 0;
    for (let b = 0; b < 9; b++) { if (this.st.macro[b] === 1) x++; if (this.st.macro[b] === 2) o++; }
    this.legend.countX.setText(t('boards', { n: x }));
    this.legend.countO.setText(t('boards', { n: o }));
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
    this.myMoves = 0;
    this.st = newState();
    this.mine = this.online ? (net.myTurnFirst ? 1 : 2) : (this.round % 2 === 1 ? 1 : 2);
    this.ghost.setTexture(this.mine === 1 ? 'ut-x' : 'ut-o');
    this.cur = 40;
    this.view.lastMark.setVisible(false);
    this.updateHud();
    this.showAllowed();
    this.time.delayedCall(300, () => this.setTurn(this.mine === 1 ? 'player' : 'ai'));
  }

  private showAllowed(): void {
    const going = !this.st.winner;
    const col = this.turn === 'player' ? 0xffd23f : this.turn === 'ai' ? (this.mine === 1 ? O_COL : X_COL) : 0xffd23f;
    const allowed = [...Array(9).keys()].map((b) => going && this.turn !== 'busy' && !this.st.macro[b] && (this.st.next < 0 || this.st.next === b));
    this.view.showAllowed(allowed, col);
  }

  private setTurn(s: Turn): void {
    if (this.isOver) return;
    this.turn = s;
    if (s === 'player') this.snapCursor();
    this.placeCursor();
    this.showAllowed();
    const anywhere = this.st.next < 0 && this.moveNo > 0;
    if (s === 'player') {
      this.status.setText(anywhere ? t('anywhere') : t('yourTurn')).setColor('#ffd23f');
      this.status.setIcon(this.mine === 1 ? 'ut-x' : 'ut-o', undefined, 28);
      if (this.moveNo > 0) this.sfx('turn', { volume: 0.4 });
      this.clock.start(true);
      return;
    }
    if (s === 'ai') {
      this.status.setText(this.online ? t('theirTurn') : t('aiTurn')).setColor('#a9a3d8');
      this.status.setIcon(this.mine === 1 ? 'ut-o' : 'ut-x', undefined, 28);
      this.clock.start(false);
      if (this.online) this.takeRemote();
      else this.aiMove();
    }
  }

  private cloneState(): State {
    const s = this.st;
    return { cells: s.cells.slice(), macro: s.macro.slice(), next: s.next, turn: s.turn, winner: s.winner };
  }

  private takeRemote(): void {
    while (this.turn === 'ai' && !this.isOver && this.inbox.length) {
      const d = this.inbox.shift()!;
      if (d.n !== this.moveNo || !isLegal(this.st, d.i)) continue;
      this.place(d.i);
    }
  }

  private playerMove(): void {
    if (this.turn !== 'player' || this.isOver) return;
    if (!isLegal(this.st, this.cur)) {
      this.sfx('error', { volume: 0.5 });
      this.tweens.add({ targets: this.cursor, x: this.cursor.x + 6, duration: 45, yoyo: true, repeat: 2 });
      const b = (this.cur / 9) | 0;
      if (this.st.next >= 0 && b !== this.st.next) {
        const hl = this.view.highlights[this.st.next];
        this.tweens.add({ targets: hl, scale: 1.06, duration: 90, yoyo: true, repeat: 1 });
      }
      return;
    }
    this.myMoves++;
    if (this.online) net.send('mv', { i: this.cur, n: this.moveNo } satisfies MoveMsg);
    this.place(this.cur);
  }

  /** Online: my move clock ran out, so a random legal cell (inside the forced small board) is marked for me. */
  private autoMove(): void {
    if (this.turn !== 'player' || this.isOver) return;
    const moves = legal(this.st);
    if (!moves.length) return;
    this.cur = rng.pick(moves);
    this.placeCursor();
    this.playerMove();
  }

  /** The AI at the current level: search budget (ms) and the chance of a careless move. */
  ai(): AiLevel {
    return this.levels[Math.min(this.level, this.levels.length - 1)];
  }

  /**
   * Solo: the rival's turn. The search runs for the level's whole budget in a Web Worker
   * (`ai-worker.ts`), off the frame, so Tough, Expert and Grandmaster really think 0.65, 1 and 1.5 s;
   * without a worker it falls back to the frame-sliced search in updateGame.
   */
  private aiMove(): void {
    const token = (this.aiToken = nextToken());
    const lvl = this.ai(), t0 = this.time.now, s = this.st;
    this.aiAt = t0;
    const req = { cells: Array.from(s.cells), macro: Array.from(s.macro), next: s.next, turn: s.turn, ms: lvl.ms };
    think<number>(req, () => SLICED, lvl.ms + 2000).then((m) => {
      if (token !== this.aiToken || (!this.sys.isActive() && !this.sys.isPaused())) return;
      if (this.isOver || this.turn !== 'ai') return;
      if (m === SLICED) { this.mcts = new Mcts(this.cloneState()); this.aiAt = this.time.now; return; }
      this.time.delayedCall(Math.max(0, AI_MIN_MS - (this.time.now - t0)), () => {
        if (token !== this.aiToken || this.isOver || this.turn !== 'ai') return;
        this.aiChoose(typeof m === 'number' && isLegal(this.st, m) ? m : -1);
      });
    });
  }

  /** Plays the rival's move: a round-winning move first, else the search's pick (`searched`, or the sliced search's). */
  private aiChoose(searched = -1): void {
    if (this.isOver || this.turn !== 'ai') return;
    const lvl = this.ai();
    let m = tactical(this.st);
    if (m < 0) m = searched >= 0 ? searched : this.mcts ? this.mcts.best() : -1;
    if (m < 0) m = rng.pick(legal(this.st)) ?? -1;
    if (lvl.slip && rng.chance(lvl.slip)) m = rng.pick(legal(this.st));
    this.mcts = null; this.aiAt = 0;
    if (m < 0) return;
    this.place(m);
  }

  private place(m: number): void {
    const who = this.st.turn;
    this.turn = 'busy';
    this.clock.hold();
    this.showAllowed();
    this.cursor.setVisible(false); this.ghost.setVisible(false);
    const closed = play(this.st, m);
    this.moveNo++;
    const x = this.cx(m), y = this.cy(m);
    this.view.put(m, who, () => {
      this.sfxAt(who === 1 ? 'markX' : 'markO', x, { volume: 0.6 });
      burst(this, x, y, who === 1 ? [X_COL, 0xffffff] : [O_COL, 0xffffff], 6, 120);
      if (closed) this.closeBoard((m / 9) | 0, closed);
      this.updateHud();
      if (this.st.winner) { this.time.delayedCall(closed ? 450 : 100, () => this.finish()); return; }
      this.time.delayedCall(closed ? 380 : 60, () => this.setTurn(who === this.mine ? 'ai' : 'player'));
    });
  }

  /** A small board was won (1/2) or filled (3). */
  private closeBoard(b: number, how: number): void {
    const [x, y] = this.view.close(b, how);
    if (how === 3) { this.sfx('fill', { volume: 0.5 }); return; }
    burst(this, x, y, how === 1 ? [X_COL, 0xffd23f, 0xffffff] : [O_COL, 0xffd23f, 0xffffff], 26, 300);
    shake(this, 0.008, 180);
    const mineWon = how === this.mine;
    this.sfx(mineWon ? 'boardWin' : 'boardLose', { volume: 0.6 });
    if (!this.online && mineWon) this.addScore(10 * (this.level + 1), x, y - 40);
  }

  private showBanner(s: string, color: string): void {
    this.banner.setText(s).setColor(color).setVisible(true).setAlpha(1).setScale(0.3);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 400, ease: 'Back.easeOut' });
  }

  private finish(): void {
    this.turn = 'busy';
    this.clock.stop();   // the round banner takes its place on the second row
    this.showAllowed();
    this.status.setText('');
    const winner = this.st.winner === 3 ? 0 : this.st.winner;
    const line = winLine(this.st);
    if (line) {
      this.view.winLine(line, winner === this.mine ? 0x5dff7a : 0xec3013);
      line.forEach((b, k) => this.time.delayedCall(k * 120, () => {
        const [x, y] = this.view.centre(b);
        burst(this, x, y, [0xffd23f, 0xffffff], 18, 260);
        this.sfx('chime', { volume: 0.35, rate: 1 + k * 0.1 });
      }));
      shake(this, 0.012, 300);
    }
    const L = this.view.L, BY = L.by, cx = L.bx + (L.sb * 3 + L.gap * 2) / 2;
    if (this.online) {
      const win = winner === this.mine;
      if (!winner) { this.showBanner(t('roundDraw'), '#3ee6ff'); this.setScore(25); this.sfx('draw'); }
      else if (win) {
        this.showBanner(t('roundWin'), '#5dff7a'); flash(this, 0x5dff7a, 150);
        this.setScore(100 + Math.max(0, 40 - this.myMoves) * 5);
        this.time.delayedCall(500, () => this.sfx('win'));
      } else { this.showBanner(t('roundLose'), '#ec3013'); flash(this, 0xec3013, 200); this.time.delayedCall(500, () => this.sfx('lose')); }
      this.endGame({ win, title: !winner ? t('draw') : win ? t('youWin') : t('youLose'), draw: !winner, delay: 2200 });
      return;
    }
    if (winner === this.mine) {
      this.streak++;
      const pts = 100 * (this.level + 1) + Math.max(0, 40 - this.myMoves) * 5 + this.streak * 25;
      this.time.delayedCall(500, () => { this.addScore(pts, cx, BY - 40); this.sfx('win'); });
      this.level = Math.min(this.level + 1, this.levels.length - 1);
      this.showBanner(t('roundWin'), '#5dff7a'); flash(this, 0x5dff7a, 150);
      if (this.streak >= 2) popup(this, cx, BY + 120, t('streak', { n: this.streak }), '#ffd23f', 34);
    } else if (winner) {
      this.lives--; this.streak = 0;
      this.showBanner(t('roundLose'), '#ec3013'); flash(this, 0xec3013, 200); shake(this, 0.02, 350);
      this.time.delayedCall(500, () => this.sfx('lose'));
    } else {
      this.addScore(30, cx, BY - 40);
      this.showBanner(t('roundDraw'), '#3ee6ff'); this.sfx('draw');
    }
    this.updateHud();
    if (this.lives <= 0) { this.endGame({ delay: 2200 }); return; }
    this.time.delayedCall(2400, () => this.clearBoard());
  }

  private clearBoard(): void {
    if (this.isOver) return;
    this.tweens.add({ targets: this.banner, alpha: 0, duration: 250, onComplete: () => this.banner.setVisible(false) });
    this.sfx('clear', { volume: 0.5 });
    this.view.clear();
    this.time.delayedCall(700, () => { if (!this.isOver) this.startRound(); });
  }

  updateGame(time: number, delta: number): void {
    this.clock.update(delta);
    if (this.aiAt && this.turn === 'ai' && !this.online) {
      if (this.mcts) {
        // fallback without a worker: the search runs in slices of a frame and stops at AI_WALL_MS
        // of wall time, so the top levels are cut short here
        const lvl = this.ai();
        const waited = time - this.aiAt;
        if (this.mcts.spent < lvl.ms && waited < AI_WALL_MS) this.mcts.run(Math.min(12, lvl.ms - this.mcts.spent));
        else if (waited > AI_MIN_MS) this.aiChoose();
      }
      const d = Math.floor((time - this.aiAt) / 300) % 4;
      if (d !== this.dots) { this.dots = d; this.status.setText(t('aiTurn') + '.'.repeat(d), false); }
    }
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
  /** `pop: false` updates the text quietly (the thinking dots). */
  setText(s: string | number, pop = true): this {
    // compared after the chip's own case (a caps-only face upper-cases it)
    const v = String(s), before = this.text.text;
    super.setText(v);
    const changed = this.text.text !== before;
    this.setVisible(v !== '');
    if (pop && changed && v) this.scene.tweens.add({ targets: this, scale: { from: 1.18, to: 1 }, duration: 260, ease: 'Back.easeOut' });
    return this;
  }

  /** Same as setTextColor, so the turn line keeps the Text API it had. */
  setColor(color: string): this {
    return this.setTextColor(color);
  }
}
