import Phaser from 'phaser';
import { ArcadeScene, TurnClock, burst, shake, flash, popup, txt, t, rng, net, isEasy, showKeyHelp, HudChip, hudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_GAP } from '@core';
import { W, BL, LEVELS, EASY_LEVELS, DRAW_PLIES, REPETITIONS, DrawWatch, initial, legalMoves, apply, choose, count, sameMove, isProgress, type Move } from './rules';
import { BoardView, CountTray, type Layout } from './board';

type State = 'player' | 'ai' | 'busy';
/** Online move message: from square, landing squares and move number. */
interface MoveMsg { f: number; p: number[]; n: number }

export class PlayScene extends ArcadeScene {
  private board: Int8Array<ArrayBuffer> = new Int8Array(64);
  /** The board's drawing (board.ts): table, frame, squares, pieces; the menu's backdrop uses it too. */
  view!: BoardView;
  private L!: Layout;
  private tray!: CountTray;
  private state: State = 'busy';
  private mine = W;
  private legal: Move[] = [];
  private sel = -1;
  private prefix: number[] = [];
  private cur = 52;
  private cursor!: Phaser.GameObjects.Rectangle;
  private marks: Phaser.GameObjects.GameObject[] = [];
  private status!: TurnChip;
  private rivalChip!: HudChip;
  private streakChip!: HudChip;
  private banner!: Phaser.GameObjects.Text;
  private bannerSub!: Phaser.GameObjects.Text;
  private level = 0;
  private levels = LEVELS;
  private lives = 2;
  private streak = 0;
  private round = 0;
  /** the draw rules: plies without progress and repeated positions */
  private draws = new DrawWatch();
  private captured = 0;
  private online = false;
  private moveNo = 0;
  private inbox: MoveMsg[] = [];
  private clock!: TurnClock;          // online: 30 s a move (src/core/turn-clock.ts)

  createGame(): void {
    this.board = initial();
    this.state = 'busy'; this.legal = []; this.sel = -1; this.prefix = []; this.cur = 52;
    this.marks = [];
    this.level = 0; this.lives = 2; this.streak = 0; this.round = 0; this.captured = 0;
    this.draws = new DrawWatch();
    this.levels = isEasy() ? EASY_LEVELS : LEVELS;
    this.online = net.active;
    this.mine = W;
    this.moveNo = 0; this.inbox = [];
    this.useHud = !this.online;
    this.cameras.main.setBackgroundColor('#22140b');
    // the board: the table, the lacquered board and the pieces (board.ts)
    const view = this.view = new BoardView(this);
    const L = this.L = view.L;
    const CELL = L.cell, BY = L.by, S = L.size;

    this.cursor = this.add.rectangle(0, 0, CELL - 6, CELL - 6).setStrokeStyle(5, 0xffd23f).setDepth(15).setVisible(false);
    this.tweens.add({ targets: this.cursor, alpha: 0.45, duration: 420, yoyo: true, repeat: -1 });

    // HUD: whose turn in a highlighted chip over the board (landscape: atop the side column); the
    // rival and the streak in chips (portrait: the HUD's second row; landscape: the side column;
    // online: the opponent's name on the top row, as there is no core HUD)
    this.status = new TurnChip(this, L.col, L.statusY, { align: 'center', size: 26, height: 52, minWidth: 200, depth: 30 }).setText('');
    const chipsY = L.land ? L.chipsY : HUD_ROW2_Y;
    this.rivalChip = hudChip(this, L.col, this.online ? (L.land ? L.chipsY : HUD_ROW_Y) : chipsY, { align: 'center', color: '#f0c890' });
    this.streakChip = hudChip(this, L.col, chipsY, { align: 'center', color: '#ffd23f' }).setVisible(!this.online);
    // online: the move clock (portrait: on the second row, where the streak sits offline;
    // landscape: under the rival in the side column)
    this.clock = new TurnClock(this, { x: L.col, y: L.land ? L.chipsY + 64 : HUD_ROW2_Y, seconds: 30, tick: 'move', onTimeout: () => this.autoMove() });
    const bx = L.bx + S / 2;
    this.banner = txt(this, bx, BY + S / 2, '', { title: true, size: 50, strokeThickness: 10 }).setDepth(40).setVisible(false);
    this.bannerSub = txt(this, bx, BY + S / 2 + 62, '', { size: 28, color: '#3ee6ff', strokeThickness: 7, wrap: S - 40 }).setDepth(40).setVisible(false);

    // the piece-count tray, and on touch screens how to move (desktops get the key caps, below)
    this.tray = new CountTray(this, L, this.online ? clip(net.peerName || t('opponent'), 10) : t('cpu'));
    if (this.sys.game.device.input.touch) txt(this, L.col, L.hintY, t('touchHint'), { size: 24, color: '#d8b080', wrap: L.hintW });
    // desktop: the keys, once per browser (landscape: at the foot of the side column)
    showKeyHelp(this, L.land ? { x: L.col, maxW: 440, bottom: 24 } : {});

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const sq = this.view.squareAt(p.x, p.y);
      if (sq < 0) return;
      this.cur = sq;
      this.tap(this.cur);
    });
    const kb = this.input.keyboard;
    const mv = (dx: number, dy: number) => {
      // with a piece selected the arrows cycle through its destinations
      if (this.state === 'player' && this.sel >= 0) {
        const opts = [...new Set(this.candidates().map((m) => m.path[this.prefix.length]))]
          .sort((a, b) => this.vw(a) - this.vw(b));
        if (opts.length) {
          const k = opts.indexOf(this.cur);
          this.cur = opts[Phaser.Math.Wrap(k + (dx + dy > 0 ? 1 : -1), 0, opts.length)];
          this.placeCursor();
          this.sfx('move', { volume: 0.3 });
          return;
        }
      }
      const v = this.vw(this.cur);
      const c = Phaser.Math.Wrap((v % 8) + dx, 0, 8), r = Phaser.Math.Wrap(Math.floor(v / 8) + dy, 0, 8);
      this.cur = this.abs(r * 8 + c);
      this.placeCursor();
      if (this.state === 'player') this.sfx('move', { volume: 0.3 });
    };
    kb?.on('keydown-LEFT', () => mv(-1, 0)); kb?.on('keydown-A', () => mv(-1, 0));
    kb?.on('keydown-RIGHT', () => mv(1, 0)); kb?.on('keydown-D', () => mv(1, 0));
    kb?.on('keydown-UP', () => mv(0, -1)); kb?.on('keydown-W', () => mv(0, -1));
    kb?.on('keydown-DOWN', () => mv(0, 1)); kb?.on('keydown-S', () => mv(0, 1));
    for (const k of ['SPACE', 'ENTER', 'Z']) kb?.on(`keydown-${k}`, () => this.tap(this.cur));
    kb?.on('keydown-X', () => this.deselect());
    kb?.on('keydown-BACKSPACE', () => this.deselect());

    if (this.online) {
      net.onScene(this, 'mv', (d: MoveMsg) => {
        if (!d || typeof d.f !== 'number' || !Array.isArray(d.p)) return;
        this.inbox.push(d);
        this.takeRemote();
      });
    }
    this.startRound();
  }

  /** Board square (absolute) -> on-screen square (each player sees their own pieces at the bottom). */
  private vw(i: number): number { return this.view.view(i); }
  private abs(v: number): number { return this.view.abs(v); }
  private sx(i: number): number { return this.view.sx(i); }
  private sy(i: number): number { return this.view.sy(i); }

  private placeCursor(): void {
    this.cursor.setPosition(this.sx(this.cur), this.sy(this.cur)).setVisible(this.state === 'player');
  }

  private resetPieces(): void {
    this.view.reset(this.board);
  }

  private takeRemote(): void {
    while (this.state === 'ai' && !this.isOver && this.inbox.length) {
      const d = this.inbox.shift()!;
      if (d.n !== this.moveNo) continue;
      const m = legalMoves(this.board, -this.mine).find((x) => sameMove(x, d.f, d.p));
      if (!m) continue;
      this.play(m);
    }
  }

  private updateHud(): void {
    const me = count(this.board, this.mine), them = count(this.board, -this.mine);
    this.tray.set(me.men + me.kings, them.men + them.kings);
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
    this.board = initial();
    this.draws.reset(this.board, W);
    // white moves first: online the round's starter plays white; solo the player takes white and
    // opens odd rounds, the CPU takes white and opens even ones (the board turns so the player's
    // pieces stay at the bottom)
    const first = this.online ? net.myTurnFirst : this.round % 2 === 1;
    this.mine = first ? W : BL;
    this.view.flip = this.mine === BL;
    this.tray.sides(this.mine === W);
    this.resetPieces();
    this.cur = this.mine === W ? 52 : 11;
    this.updateHud();
    this.time.delayedCall(500, () => this.nextTurn(W));
  }

  private nextTurn(side: number): void {
    if (this.isOver) return;
    const moves = legalMoves(this.board, side);
    if (!moves.length) return this.finish(-side);
    const a = count(this.board, W), b = count(this.board, BL);
    // draws: 50 plies without progress, the same position a third time, or a lone dama on each side
    const why = this.draws.verdict(this.board, side) ?? (a.men + a.kings === 1 && b.men + b.kings === 1 && a.kings && b.kings ? 'damas' : null);
    if (why) return this.finish(0, why);
    if (side === this.mine) {
      this.state = 'player';
      this.legal = moves;
      this.sel = -1; this.prefix = [];
      const forced = moves[0].caps.length > 0;
      this.status.setText(forced ? t('mustTake') : t('yourTurn')).setColor(forced ? '#ff7a4a' : '#ffd23f');
      this.status.setIcon(this.mine === W ? 'pc-w' : 'pc-b', undefined, 30);
      if (this.online && this.moveNo > 0) this.sfx('turn', { volume: 0.45 });
      if (!moves.some((m) => m.from === this.cur)) this.cur = moves[0].from;
      this.placeCursor();
      this.showMarks();
      this.clock.start(true);
    } else {
      this.state = 'ai';
      this.legal = [];
      this.cursor.setVisible(false);
      this.clearMarks();
      this.status.setText(this.online ? t('theirTurn') : t('aiTurn')).setColor('#c49a6a');
      this.status.setIcon(this.mine === W ? 'pc-b' : 'pc-w', undefined, 30);
      this.clock.start(false);
      if (this.online) this.takeRemote();
      else this.time.delayedCall(rng.int(350, 600), () => this.aiMove());
    }
  }

  /** The AI at the current level: search depth and the chance of a random move. */
  ai(): { depth: number; random: number } {
    const [depth, random] = this.levels[Math.min(this.level, this.levels.length - 1)];
    return { depth, random };
  }

  private aiMove(): void {
    if (this.isOver || this.state !== 'ai') return;
    const { depth, random } = this.ai();
    // standing better, the rival steers clear of a move that would draw at once
    const m = choose(this.board, -this.mine, [depth, random], (mv, after) =>
      !isProgress(this.board, mv) && (this.draws.quiet + 1 >= DRAW_PLIES || this.draws.count(after, this.mine) + 1 >= REPETITIONS));
    if (!m) return this.finish(this.mine);
    this.play(m);
  }

  private clearMarks(): void {
    this.marks.forEach((m) => m.destroy());
    this.marks = [];
  }

  /** Movable pieces glow; the selected piece shows its destinations (and the pieces it takes). */
  private showMarks(): void {
    this.clearMarks();
    if (this.state !== 'player') return;
    const froms = [...new Set(this.legal.map((m) => m.from))];
    for (const f of froms) {
      const ring = this.add.circle(this.sx(f), this.sy(f), this.L.piece / 2 + 4).setStrokeStyle(4, f === this.sel ? 0xffd23f : 0x5dff7a, f === this.sel ? 1 : 0.7).setDepth(9);
      this.marks.push(ring);
      if (f !== this.sel) this.tweens.add({ targets: ring, scale: 1.08, duration: 500, yoyo: true, repeat: -1 });
    }
    if (this.sel < 0) return;
    const cands = this.candidates();
    const k = this.prefix.length;
    for (const m of cands) {
      const next = m.path[k];
      const final = k === m.path.length - 1;
      const k2 = this.L.cell / 82;
      const dot = this.add.circle(this.sx(next), this.sy(next), (final ? 14 : 10) * k2, m.caps.length ? 0xff7a4a : 0x5dff7a, 0.85).setDepth(9).setStrokeStyle(3, 0x000000, 0.5);
      this.marks.push(dot);
      this.tweens.add({ targets: dot, scale: 1.3, duration: 400, yoyo: true, repeat: -1 });
      for (const x of m.caps) {
        const xm = this.add.image(this.sx(x), this.sy(x), 'xmark').setDisplaySize(30, 30).setDepth(16).setAlpha(0.7);
        this.marks.push(xm);
      }
    }
  }

  private candidates(): Move[] {
    return this.legal.filter((m) => m.from === this.sel && this.prefix.every((x, k) => m.path[k] === x));
  }

  private deselect(): void {
    if (this.state !== 'player' || this.sel < 0) return;
    this.sel = -1; this.prefix = [];
    this.showMarks();
  }

  private select(f: number): void {
    this.sel = f; this.prefix = [];
    this.sfxAt('pick', this.sx(f), { volume: 0.5 });
    const s = this.view.sprites[f];
    if (s) this.tweens.add({ targets: s, scale: 1.12, duration: 90, yoyo: true });
    // keyboard flow: the cursor jumps to the first destination, Space plays it
    const c = this.candidates();
    if (c.length) this.cur = c[0].path[0];
    this.placeCursor();
    this.showMarks();
  }

  private nearest(from: number, list: number[]): number {
    const vr = Math.floor(this.vw(from) / 8), vc = this.vw(from) % 8;
    let best = list[0], bd = 1e9;
    for (const x of list) {
      const d = Math.abs(Math.floor(this.vw(x) / 8) - vr) + Math.abs((this.vw(x) % 8) - vc);
      if (d < bd) { bd = d; best = x; }
    }
    return best;
  }

  private tap(i: number): void {
    if (this.state !== 'player' || this.isOver) return;
    this.placeCursor();
    const froms = [...new Set(this.legal.map((m) => m.from))];
    if (froms.includes(i) && i !== this.sel) { this.select(i); return; }
    // nothing selected and the square is the destination of exactly one move: play it
    if (this.sel < 0 && !this.board[i]) {
      const direct = this.legal.filter((m) => m.path[m.path.length - 1] === i);
      if (direct.length === 1) { this.commit(direct[0]); return; }
    }
    if (this.sel >= 0) {
      const cands = this.candidates();
      const k = this.prefix.length;
      const ends = cands.filter((m) => m.path[m.path.length - 1] === i);
      if (ends.length && (ends.length === 1 || ends.every((m) => m.caps.join() === ends[0].caps.join()) || !cands.some((m) => m.path[k] === i && m.path.length - 1 > k))) {
        this.commit(ends[0]);
        return;
      }
      const steps = cands.filter((m) => m.path[k] === i);
      if (steps.length) {
        this.prefix.push(i);
        this.sfx('move', { volume: 0.4 });
        const left = this.candidates();
        if (left.length === 1) { this.commit(left[0]); return; }
        this.cur = left[0].path[k + 1];
        this.placeCursor();
        this.showMarks();
        return;
      }
      if (i === this.sel) {
        // the cursor sits on the selected piece: Space plays its first move
        const first = cands[0];
        if (first) { this.cur = first.path[k]; this.placeCursor(); }
        return;
      }
    }
    // not a legal choice: own piece that can't move, or an empty square
    const p = this.board[i];
    if (p && Math.sign(p) === this.mine) {
      this.sfx('error', { volume: 0.5 });
      if (this.legal[0]?.caps.length) popup(this, this.sx(i), this.sy(i) - 40, t('mustTake'), '#ff7a4a', 22);
      this.marks.forEach((m) => { if (m instanceof Phaser.GameObjects.Arc) this.tweens.add({ targets: m, alpha: 0.2, duration: 120, yoyo: true, repeat: 1 }); });
      return;
    }
    // assist: jump to the nearest sensible square (a destination, or a movable piece)
    if (this.sel >= 0) {
      const c = this.candidates().map((m) => m.path[this.prefix.length]);
      if (c.length) { this.cur = this.nearest(i, c); this.placeCursor(); this.sfx('move', { volume: 0.35 }); return; }
    }
    this.select(this.nearest(i, froms));
  }

  /** Online: my move clock ran out, so a random legal move (the longest capture when one is due) plays for me. */
  private autoMove(): void {
    if (this.state !== 'player' || this.isOver || !this.legal.length) return;
    this.commit(rng.pick(this.legal));
  }

  private commit(m: Move): void {
    if (this.online) net.send('mv', { f: m.from, p: m.path, n: this.moveNo } satisfies MoveMsg);
    this.play(m);
  }

  private play(m: Move): void {
    this.state = 'busy';
    this.clock.hold();
    this.moveNo++;
    this.cursor.setVisible(false);
    this.clearMarks();
    const mover = this.board[m.from] > 0 ? W : BL;
    if (this.online && mover === this.mine) this.status.setText(t('theirTurn')).setColor('#c49a6a').setIcon(this.mine === W ? 'pc-b' : 'pc-w', undefined, 30);
    const progress = isProgress(this.board, m);
    const promote = apply(this.board, m);
    this.draws.record(progress, this.board, -mover);

    // hop along the path (board.ts); each jumped piece leaves the board as soon as it is taken
    this.view.animate(m, mover, (k, x) => {
      this.sfxAt(m.caps.length ? 'jump' : rng.chance(0.5) ? 'place' : 'place2', x, { volume: 0.7, rate: m.caps.length ? 1 + k * 0.08 : undefined });
      if (m.caps[k] !== undefined) this.sfxAt('capture', this.sx(m.caps[k]), { volume: 0.5, rate: 1 + k * 0.08 });
    }, (sprite) => {
      if (m.caps.length) {
        shake(this, 0.003 + m.caps.length * 0.003, 160);
        if (mover === this.mine) {
          this.captured += m.caps.length;
          if (!this.online) this.addScore(10 * m.caps.length * m.caps.length, sprite.x, sprite.y - 50);
          if (m.caps.length >= 2) popup(this, sprite.x, sprite.y - 90, `x${m.caps.length}!`, '#ff7a4a', 30);
        }
      }
      if (promote) {
        this.view.crown(sprite, mover === W ? 'pc-w' : 'pc-b');
        this.sfx('king', { volume: 0.6 });
        burst(this, sprite.x, sprite.y, [0xffd23f, 0xffffff], 22, 280);
        popup(this, sprite.x, sprite.y - 60, t('dama'), '#ffd23f', 30);
        if (mover === this.mine && !this.online) this.addScore(50);
      }
      this.updateHud();
      this.time.delayedCall(120, () => this.nextTurn(-mover));
    });
  }

  private showBanner(s: string, color: string): void {
    this.banner.setText(s).setColor(color).setVisible(true).setAlpha(1).setScale(0.3);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 400, ease: 'Back.easeOut' });
  }

  /** winner: W / BL, or 0 for a draw (why: which draw rule). */
  private finish(winner: number, why?: 'fifty' | 'repeat' | 'damas'): void {
    this.state = 'busy';
    this.clock.hold();
    this.status.setText('');
    this.cursor.setVisible(false);
    this.clearMarks();
    const L = this.L, cx = L.bx + L.size / 2, BY = L.by;
    const win = winner === this.mine;
    const me = count(this.board, this.mine);
    if (winner === 0) {
      this.showBanner(t('roundDraw'), '#3ee6ff'); this.sfx('draw');
      // the rule that drew it, under the banner
      if (why) {
        this.bannerSub.setText(t('why_' + why)).setVisible(true).setAlpha(0);
        this.tweens.add({ targets: this.bannerSub, alpha: 1, delay: 250, duration: 250 });
      }
    }
    else if (win) {
      this.showBanner(t('roundWin'), '#5dff7a'); flash(this, 0x5dff7a, 150);
      this.time.delayedCall(300, () => this.sfx('win'));
      for (let k = 0; k < 6; k++) this.time.delayedCall(k * 120, () => burst(this, rng.int(L.bx, L.bx + L.size), rng.int(L.by, L.by + L.size), [0xffd23f, 0xffffff, 0x5dff7a], 20, 300));
    } else {
      this.showBanner(t('roundLose'), '#ec3013'); flash(this, 0xec3013, 200); shake(this, 0.02, 350);
      this.time.delayedCall(300, () => this.sfx('lose'));
    }
    if (this.online) {
      this.setScore(win ? 200 + (me.men + me.kings) * 15 : this.captured * 10);
      this.endGame({ win, title: winner === 0 ? t('draw') : win ? t('youWin') : t('youLose'), draw: winner === 0, delay: 2200 });
      return;
    }
    if (win) {
      this.streak++;
      this.addScore(200 * (this.level + 1) + (me.men + me.kings * 2) * 15 + this.streak * 50, cx, BY - 20);
      this.level = Math.min(this.level + 1, this.levels.length - 1);
    } else if (winner) { this.lives--; this.streak = 0; }
    else this.addScore(60, cx, BY - 20);
    this.updateHud();
    if (this.lives <= 0) { this.endGame({ delay: 2200 }); return; }
    this.time.delayedCall(2400, () => {
      if (this.isOver) return;
      this.tweens.add({ targets: [this.banner, this.bannerSub], alpha: 0, duration: 250, onComplete: () => { this.banner.setVisible(false); this.bannerSub.setVisible(false); } });
      this.sfx('clear', { volume: 0.6 });
      this.view.sprites.forEach((s) => { if (s) this.tweens.add({ targets: s, scale: 0, angle: 180, duration: 300, delay: rng.int(0, 250) }); });
      this.time.delayedCall(650, () => { if (!this.isOver) this.startRound(); });
    });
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
