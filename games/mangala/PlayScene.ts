import Phaser from 'phaser';
import { ArcadeScene, TurnClock, burst, shake, flash, popup, txt, t, rng, net, upper, isEasy, showKeyHelp, HudChip, hudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_GAP } from '@core';
import { LEVELS, EASY_LEVELS, initial, legal, play, store, pitsOf, other, choose, isStore, type Board, type Side, type AiLevel } from './rules';
import { BoardView, namePlate, type Layout, type SowHooks } from './board';

type State = 'player' | 'ai' | 'busy';
/** Online move: absolute pit and move number (guards against stale messages). */
interface MoveMsg { p: number; n: number }

export class PlayScene extends ArcadeScene {
  private board: Board = initial();
  /** The board's drawing (board.ts): table, board, stones, counts, sowing; the menu's backdrop uses it too. */
  view!: BoardView;
  private L!: Layout;
  private state: State = 'busy';
  private mine: Side = 0;
  private turn: Side = 0;
  private cur = 0;
  private cursor!: Phaser.GameObjects.Rectangle;
  private marks!: Phaser.GameObjects.Graphics;
  private status!: TurnChip;
  private rivalChip!: HudChip;
  private streakChip!: HudChip;
  private banner!: Phaser.GameObjects.Text;
  private plateMe!: Phaser.GameObjects.Container;
  private plateThem!: Phaser.GameObjects.Container;
  private level = 0;
  private levels = LEVELS;
  private lives = 2;
  private streak = 0;
  private round = 0;
  private online = false;
  private moveNo = 0;
  private inbox: MoveMsg[] = [];
  private captured = 0;
  private clock!: TurnClock;          // online: 30 s a move (src/core/turn-clock.ts)

  createGame(): void {
    const { width } = this.scale;
    this.board = initial();
    this.state = 'busy'; this.mine = 0; this.turn = 0; this.cur = 0;
    this.level = 0; this.lives = 2; this.streak = 0; this.round = 0; this.captured = 0;
    this.levels = isEasy() ? EASY_LEVELS : LEVELS;
    this.online = net.active;
    this.moveNo = 0; this.inbox = [];
    this.mine = this.online ? (net.seat as Side) : 0;
    this.cameras.main.setBackgroundColor('#1d120b');

    const view = this.view = new BoardView(this, undefined, 0, this.sowHooks());
    view.off = this.mine === 0 ? 0 : 7;
    const L = this.L = view.L, k = L.k;

    this.marks = this.add.graphics().setDepth(4);
    this.cursor = this.add.rectangle(0, 0, (78 + 14) * k, (184 + 14) * k).setStrokeStyle(5, 0xffd23f).setDepth(40).setVisible(false);
    this.tweens.add({ targets: this.cursor, alpha: 0.4, duration: 420, yoyo: true, repeat: -1 });

    // HUD: whose turn (and the final count) in a highlighted chip (portrait: between the rival's
    // plate and the board; landscape: between the plates in the side column); the rival and the
    // streak in chips (portrait: the HUD's second row; landscape: the side column; online: the
    // opponent's name on the top row in portrait, as there is no core HUD)
    this.status = new TurnChip(this, L.col, L.statusY, { align: 'center', size: 26, height: 52, minWidth: 200, depth: 30 }).setText('');
    const chipsY = L.land ? L.chipsY : HUD_ROW2_Y;
    this.rivalChip = hudChip(this, L.col, this.online && !L.land ? HUD_ROW_Y : chipsY, { align: 'center', color: '#f0c890' });
    this.streakChip = hudChip(this, L.col, chipsY, { align: 'center', color: '#ffd23f' }).setVisible(!this.online);
    // online: the move clock where the streak sits offline (landscape: under the rival)
    this.clock = new TurnClock(this, { x: L.col, y: L.land ? chipsY + 58 : HUD_ROW2_Y, tick: 'move', onTimeout: () => this.autoMove() });
    this.banner = txt(this, L.bx + L.bw / 2, L.mid, '', { title: true, size: 48, strokeThickness: 10 }).setDepth(60).setVisible(false);

    const rival = this.online ? clip(net.peerName || t('opponent'), 14) : t('cpu');
    this.plateThem = this.plate(L.col, L.plateThemY, upper(rival), 0x3ee6ff);
    this.plateMe = this.plate(L.col, L.plateMeY, t('you'), 0xff7a4a);
    // on touch screens how to sow, desktops get the key caps once (landscape: at the foot of the
    // side column); the capture rules under it all
    const hint = this.sys.game.device.input.touch ? txt(this, L.col, L.hintY, t('touchHint'), { size: L.land ? 22 : 26, color: '#c49a6a', wrap: L.textW }) : undefined;
    const rules = txt(this, L.col, L.rulesY, t('rules'), { size: L.land ? 20 : 22, color: '#a07a55', wrap: L.textW + 20 });
    // portrait: the rules under the hint, however many lines either wraps to
    if (hint && !L.land) rules.setY(Math.max(L.rulesY, hint.y + hint.height / 2 + 6 + rules.height / 2));
    showKeyHelp(this, L.land ? { x: L.col, maxW: 440, bottom: 18 } : { bottom: 150 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x > width - 120 && p.y < 120) return;
      for (let v = 0; v < 13; v++) {
        if (isStore(v)) continue;
        const c = this.view.cell(v);
        if (Math.abs(p.x - c.x) <= c.w / 2 + 4 && Math.abs(p.y - c.y) <= c.h / 2 + 10) { this.tapView(v); return; }
      }
    });
    const kb = this.input.keyboard;
    const mv = (d: number) => {
      if (this.state !== 'player') return;
      const opts = legal(this.board, this.mine).sort((a, b) => this.view_(a) - this.view_(b));
      if (!opts.length) return;
      const k = opts.indexOf(this.cur);
      this.cur = opts[Phaser.Math.Wrap((k < 0 ? 0 : k) + d, 0, opts.length)];
      this.placeCursor();
      this.sfx('move', { volume: 0.3 });
    };
    kb?.on('keydown-LEFT', () => mv(-1)); kb?.on('keydown-A', () => mv(-1));
    kb?.on('keydown-RIGHT', () => mv(1)); kb?.on('keydown-D', () => mv(1));
    for (const k of ['SPACE', 'ENTER', 'Z', 'UP', 'W']) kb?.on(`keydown-${k}`, () => this.pick(this.cur));

    if (this.online) {
      net.onScene(this, 'mv', (d: MoveMsg) => {
        if (!d || typeof d.p !== 'number' || typeof d.n !== 'number') return;
        this.inbox.push(d);
        this.takeRemote();
      });
    }
    this.startRound();
  }

  private plate(x: number, y: number, name: string, color: number): Phaser.GameObjects.Container {
    return namePlate(this, x, y, this.L.plateW, name, color);
  }

  // ---------------------------------------------------------------- view helpers
  private view_(i: number): number { return this.view.view(i); }
  private abs(v: number): number { return this.view.abs(v); }
  syncSprites(): void { this.view.syncSprites(this.board); }

  /** What the board's sowing tells the scene: sounds, points, particles and popups. */
  private sowHooks(): SowHooks {
    return {
      alive: () => !this.isOver,
      glow: (side) => (side === this.mine ? 0x5dff7a : 0xff4f5e),
      pick: (x, y) => {
        this.sfxAt('pick', x, { volume: 0.6 });
        burst(this, x, y, [0xffcf8a, 0xffffff], 6, 120);
      },
      drop: (cell, k, s) => {
        this.sfxAt(isStore(cell) ? 'store' : 'drop', s.x, { volume: 0.55, rate: Math.min(1.6, 0.92 + k * 0.035) });
        if (isStore(cell)) {
          burst(this, s.x, s.y, [0xffd23f, 0xffffff], 5, 120);
          this.gain(cell, 1, s.x, s.y);
        }
      },
      collect: (to, side, label, total, x, y) => {
        const mine = side === this.mine, cx = this.L.bx + this.L.bw / 2;
        this.sfxAt(mine ? 'capture' : 'steal', x, { volume: 0.6 });
        popup(this, x < cx ? x + 90 * this.L.k : x - 90 * this.L.k, y - 120 * this.L.k, `${label} +${total}`, mine ? '#5dff7a' : '#ff7a4a', 26);
        if (total >= 6) shake(this, 0.004 + Math.min(0.012, total * 0.0008), 200);
        if (to === store(this.mine)) this.gain(to, total, x, y - 120 * this.L.k);
      },
      land: (_to, side, k, total, x, y) => {
        const mine = side === this.mine;
        if (k % 3 === 0) this.sfxAt('store', x, { volume: 0.35, rate: 1 + Math.min(0.5, k * 0.02) });
        if (k === total - 1) burst(this, x, y, mine ? [0x5dff7a, 0xffd23f, 0xffffff] : [0xff4f5e, 0xffffff], 18, 240);
      },
    };
  }

  private placeCursor(): void {
    if (this.state !== 'player') { this.cursor.setVisible(false); return; }
    const c = this.view.cell(this.view_(this.cur));
    this.cursor.setPosition(c.x, c.y).setVisible(true);
  }

  private showMarks(): void {
    const g = this.marks;
    g.clear();
    if (this.state !== 'player') return;
    for (const i of legal(this.board, this.mine)) {
      const c = this.view.cell(this.view_(i));
      g.lineStyle(4, 0x5dff7a, 0.75).strokeRoundedRect(c.x - c.w / 2 - 3, c.y - c.h / 2 - 3, c.w + 6, c.h + 6, c.w / 2);
    }
  }

  private setActive(side: Side): void {
    const me = side === this.mine;
    for (const [p, on] of [[this.plateMe, me], [this.plateThem, !me]] as const) {
      this.tweens.killTweensOf(p);
      this.tweens.add({ targets: p, alpha: on ? 1 : 0.5, scale: on ? 1.06 : 1, duration: 200 });
    }
  }

  // ---------------------------------------------------------------- round flow
  private resetStones(): void {
    this.view.resetStones(this.board);
  }

  private updateInfo(): void {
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
    this.moveNo = 0;
    this.resetStones();
    this.updateInfo();
    this.banner.setVisible(false);
    // online: the round's starter (net.starter) moves first; solo: the player opens odd rounds
    const first: Side = this.online ? (net.starter as Side) : this.round % 2 === 1 ? this.mine : other(this.mine);
    this.cur = pitsOf(this.mine)[0];
    this.time.delayedCall(500, () => this.nextTurn(first));
  }

  private nextTurn(side: Side): void {
    if (this.isOver) return;
    this.turn = side;
    this.setActive(side);
    if (!legal(this.board, side).length) return this.finish();
    if (side === this.mine) {
      this.state = 'player';
      this.status.setText(t('yourTurn')).setColor('#ffd23f');
      if (this.moveNo > 0) this.sfx('turn', { volume: 0.45 });
      const opts = legal(this.board, this.mine);
      if (!opts.includes(this.cur)) this.cur = opts[0];
      this.placeCursor();
      this.showMarks();
      this.clock.start(true);
    } else {
      this.state = 'ai';
      this.cursor.setVisible(false);
      this.marks.clear();
      this.status.setText(this.online ? t('theirTurn') : t('aiTurn')).setColor('#7fd8ff');
      this.clock.start(false);
      if (this.online) this.takeRemote();
      else this.time.delayedCall(rng.int(450, 800), () => this.aiMove());
    }
  }

  /** The AI at the current level: search depth and the chance of a random pit. */
  ai(): AiLevel {
    return this.levels[Math.min(this.level, this.levels.length - 1)];
  }

  private aiMove(): void {
    if (this.isOver || this.state !== 'ai') return;
    this.move(other(this.mine), choose(this.board, other(this.mine), this.ai()));
  }

  private takeRemote(): void {
    while (this.state === 'ai' && !this.isOver && this.inbox.length) {
      const d = this.inbox.shift()!;
      if (d.n !== this.moveNo) continue;
      if (!legal(this.board, other(this.mine)).includes(d.p)) continue;
      this.move(other(this.mine), d.p);
    }
  }

  private tapView(v: number): void {
    if (this.isOver) return;
    const i = this.abs(v);
    if (v >= 7) {
      if (this.state === 'player') {
        this.sfx('error', { volume: 0.4 });
        const c = this.view.cell(v);
        popup(this, c.x, c.y - 40, t('notYours'), '#ff7a4a', 22);
      }
      return;
    }
    this.cur = i;
    this.pick(i);
  }

  /** Online: my move clock ran out, so a random pit with stones is sown for me. */
  private autoMove(): void {
    if (this.state !== 'player' || this.isOver) return;
    const opts = legal(this.board, this.mine);
    if (!opts.length) return;
    this.cur = rng.pick(opts);
    this.pick(this.cur);
  }

  private pick(i: number): void {
    if (this.state !== 'player' || this.isOver) return;
    if (!pitsOf(this.mine).includes(i)) return;
    if (this.board[i] === 0) {
      this.sfx('error', { volume: 0.4 });
      const c = this.view.cell(this.view_(i));
      this.tweens.add({ targets: this.view.labels[this.view_(i)], x: c.x + 6, duration: 50, yoyo: true, repeat: 2 });
      return;
    }
    if (this.online) net.send('mv', { p: i, n: this.moveNo } satisfies MoveMsg);
    this.move(this.mine, i);
  }

  private move(side: Side, pit: number): void {
    this.state = 'busy';
    this.clock.hold();
    this.moveNo++;
    this.cursor.setVisible(false);
    this.marks.clear();
    if (side === this.mine) this.status.setText('');
    const r = play(this.board, side, pit);
    this.view.sow(side, pit, r, { capture: (kind) => (kind === 'even' ? t('even') : t('emptyPit')), sweep: t('sweep') }, () => {
      if (this.isOver) return;
      this.board = r.board;
      this.syncSprites();
      if (r.over) { this.finish(); return; }
      if (r.again) {
        const c = this.view.cell(this.view_(store(side)));
        popup(this, c.x, c.y - 180 * this.L.k, t('again'), side === this.mine ? '#5dff7a' : '#7fd8ff', 26);
        this.sfx('again', { volume: 0.5 });
      }
      this.time.delayedCall(r.again ? 350 : 150, () => this.nextTurn(r.again ? side : other(side)));
    });
  }

  /** Stones of `i` that land in the local player's store score 5 each. */
  private gain(cell: number, n: number, x: number, y: number): void {
    if (cell !== store(this.mine) || n <= 0) return;
    this.captured += n;
    this.addScore(5 * n);
    if (n > 1) popup(this, x, y - 40, `+${5 * n}`, '#ffd23f', 26);
  }

  /** The round banner and the final count fade before the result screen opens over them. */
  private fadeBanner(after: number): void {
    this.time.delayedCall(after, () => this.tweens.add({ targets: [this.banner, this.status], alpha: 0, duration: 250 }));
  }

  private showBanner(s: string, color: string): void {
    this.banner.setText(s).setColor(color).setVisible(true).setAlpha(1).setScale(0.3);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 400, ease: 'Back.easeOut' });
  }

  private finish(): void {
    if (this.isOver) return;
    this.state = 'busy';
    this.clock.hold();
    this.cursor.setVisible(false);
    this.marks.clear();
    const me = this.board[store(this.mine)], them = this.board[store(other(this.mine))];
    this.status.setText(`${t('you')} ${me} – ${them} ${this.online ? clip(upper(net.peerName || t('opponent')), 10) : t('cpu')}`).setColor('#ffffff');
    const L = this.L, cx = L.bx + L.bw / 2;
    const win = me > them, draw = me === them;
    if (draw) { this.showBanner(t('roundDraw'), '#3ee6ff'); this.sfx('draw'); }
    else if (win) {
      this.showBanner(t('roundWin'), '#5dff7a'); flash(this, 0x5dff7a, 150);
      this.time.delayedCall(250, () => this.sfx('win'));
      for (let k = 0; k < 6; k++) this.time.delayedCall(k * 120, () => burst(this, rng.int(L.bx + 60, L.bx + L.bw - 60), rng.int(L.by + 40, L.by + L.bh - 40), [0xffd23f, 0xffffff, 0x5dff7a], 20, 300));
    } else {
      this.showBanner(t('roundLose'), '#ec3013'); flash(this, 0xec3013, 200); shake(this, 0.015, 300);
      this.time.delayedCall(250, () => this.sfx('lose'));
    }
    if (this.online) {
      if (win) this.addScore(200 + (me - them) * 10);
      this.fadeBanner(2000);
      this.endGame({ win, draw, title: draw ? t('draw') : win ? t('youWin') : t('youLose'), delay: 2400 });
      return;
    }
    if (win) {
      this.streak++;
      this.addScore(100 * (this.level + 1) + (me - them) * 10 + this.streak * 25, cx, L.popY);
      this.level = Math.min(this.level + 1, this.levels.length - 1);
    } else if (!draw) { this.lives--; this.streak = 0; }
    else this.addScore(50, cx, L.popY);
    this.updateInfo();
    if (this.lives <= 0) { this.fadeBanner(2000); this.endGame({ delay: 2400 }); return; }
    this.time.delayedCall(2600, () => {
      if (this.isOver) return;
      this.tweens.add({ targets: this.banner, alpha: 0, duration: 250, onComplete: () => this.banner.setVisible(false) });
      this.sfx('clear', { volume: 0.6 });
      this.view.sweepAway();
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
