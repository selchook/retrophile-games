import Phaser from 'phaser';
import { ArcadeScene, TurnClock, burst, shake, flash, popup, txt, t, rng, net, isEasy, showKeyHelp, HudChip, hudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_GAP } from '@core';
import { B, LINES, BOXES, LEVELS, EASY_LEVELS, choose, completes, isH, hLine, vLine, type Level } from './ai';
import { BoardView, ScorePanel, ME, THEM, ME_S, THEM_S } from './board';

type State = 'player' | 'ai' | 'busy';
/** Online move message: line + move number (guards against stale messages after a rematch). */
interface LineMsg { l: number; n: number }

export class PlayScene extends ArcadeScene {
  private lines = new Uint8Array(LINES);
  private owner: number[] = [];          // per box: 0 none, 1 me, 2 them
  /** The board's drawing (board.ts): frame, dots, lines, boxes; the menu's backdrop uses it too. */
  board!: BoardView;
  private state: State = 'busy';
  private hover = -1;
  private keyCur = { r: 0, c: 0, h: true };
  private status!: TurnChip;
  private rivalChip!: HudChip;
  private streakChip!: HudChip;
  private banner!: Phaser.GameObjects.Text;
  private panel!: ScorePanel;
  private level = 0;
  private levels = LEVELS;
  private lives = 3;
  private streak = 0;
  private round = 0;
  private chain = 0;
  private online = false;
  private moveNo = 0;
  private inbox: LineMsg[] = [];
  private clock!: TurnClock;          // online: 30 s a move (src/core/turn-clock.ts)

  createGame(): void {
    this.lines = new Uint8Array(LINES);
    this.owner = new Array(BOXES).fill(0);
    this.state = 'busy'; this.hover = -1; this.keyCur = { r: 0, c: 0, h: true };
    this.level = 0; this.lives = 3; this.streak = 0; this.round = 0; this.chain = 0;
    this.levels = isEasy() ? EASY_LEVELS : LEVELS;
    this.online = net.active;
    this.moveNo = 0; this.inbox = [];
    this.useHud = !this.online;
    this.cameras.main.setBackgroundColor('#0f1029');

    const board = this.board = new BoardView(this);
    const L = board.L;

    // HUD: whose turn in a highlighted chip over the board (landscape: atop the side column); the
    // rival and the streak in chips (portrait: the HUD's second row; landscape: the side column;
    // online: the opponent's name on the top row, as there is no core HUD)
    this.status = new TurnChip(this, L.col, L.statusY, { align: 'center', size: 26, height: 52, minWidth: 200, depth: 30 }).setText('');
    const chipsY = L.land ? L.chipsY : HUD_ROW2_Y;
    this.rivalChip = hudChip(this, L.col, this.online ? (L.land ? L.chipsY : HUD_ROW_Y) : chipsY, { align: 'center', color: '#9aa4ff' });
    this.streakChip = hudChip(this, L.col, chipsY, { align: 'center', color: '#ffd23f' }).setVisible(!this.online);
    // online: the move clock (portrait: on the second row, where the streak sits offline;
    // landscape: under the rival in the side column)
    this.clock = new TurnClock(this, { x: L.col, y: L.land ? L.chipsY + 64 : HUD_ROW2_Y, tick: 'move', onTimeout: () => this.autoLine() });
    this.banner = txt(this, L.bx + L.size / 2, L.by + L.size / 2, '', { title: true, size: 50, strokeThickness: 10 }).setDepth(40).setVisible(false);

    // score card, and on touch screens how to draw a line (desktops get the key caps, below)
    this.panel = new ScorePanel(this, L, this.online ? clip(net.peerName || t('opponent'), 10) : t('cpu'));
    if (this.sys.game.device.input.touch) txt(this, L.col, L.hintY, t('touchHint'), { size: 24, color: '#8890c8', wrap: L.hintW });
    // desktop: the keys, once per browser (landscape: at the foot of the side column)
    showKeyHelp(this, L.land ? { x: L.col, maxW: 440, bottom: 24 } : {});

    // pointer: nearest line under the finger / mouse
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.setHover(this.board.lineAt(p.x, p.y)));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const l = this.board.lineAt(p.x, p.y);
      if (l < 0) return;
      this.setHover(l);
      this.playerLine(l);
    });
    // keyboard: arrows move a line cursor, X flips it between horizontal and vertical, Space draws
    const kb = this.input.keyboard;
    const mv = (dr: number, dc: number) => {
      const k = this.keyCur;
      k.r = Phaser.Math.Clamp(k.r + dr, 0, k.h ? B : B - 1);
      k.c = Phaser.Math.Clamp(k.c + dc, 0, k.h ? B - 1 : B);
      this.setHover(k.h ? hLine(k.r, k.c) : vLine(k.r, k.c));
      if (this.state === 'player') this.sfx('move', { volume: 0.3 });
    };
    const flip = () => {
      const k = this.keyCur;
      k.h = !k.h;
      k.r = Math.min(k.r, k.h ? B : B - 1); k.c = Math.min(k.c, k.h ? B - 1 : B);
      mv(0, 0);
    };
    kb?.on('keydown-LEFT', () => mv(0, -1)); kb?.on('keydown-A', () => mv(0, -1));
    kb?.on('keydown-RIGHT', () => mv(0, 1)); kb?.on('keydown-D', () => mv(0, 1));
    kb?.on('keydown-UP', () => mv(-1, 0)); kb?.on('keydown-W', () => mv(-1, 0));
    kb?.on('keydown-DOWN', () => mv(1, 0)); kb?.on('keydown-S', () => mv(1, 0));
    kb?.on('keydown-X', flip); kb?.on('keydown-SHIFT', flip); kb?.on('keydown-TAB', flip);
    kb?.addCapture('TAB');   // Tab is a game key here, not browser focus navigation
    for (const k of ['SPACE', 'ENTER', 'Z']) kb?.on(`keydown-${k}`, () => { if (this.hover >= 0) this.playerLine(this.hover); else mv(0, 0); });

    if (this.online) {
      net.onScene(this, 'ln', (d: LineMsg) => {
        if (!d || typeof d.l !== 'number') return;
        this.inbox.push(d);
        this.takeRemote();
      });
    }
    this.startRound();
  }

  private setHover(l: number): void {
    this.hover = l;
    if (l < 0 || this.lines[l] || this.state !== 'player') { this.board.hover(-1); return; }
    this.board.hover(l);
    if (isH(l)) { this.keyCur = { r: Math.floor(l / B), c: l % B, h: true }; }
    else { const k = l - 30; this.keyCur = { r: Math.floor(k / (B + 1)), c: k % (B + 1), h: false }; }
  }

  private takeRemote(): void {
    // a chain of extra moves arrives as several messages in a row: apply them strictly in move
    // order, keep any that arrive ahead of their turn, drop only stale ones
    this.inbox = this.inbox.filter((d) => d.n >= this.moveNo).sort((a, b) => a.n - b.n);
    while (this.state === 'ai' && !this.isOver && this.inbox.length && this.inbox[0].n === this.moveNo) {
      const d = this.inbox.shift()!;
      if (d.l < 0 || d.l >= LINES || this.lines[d.l]) continue;
      this.draw(d.l, 2);
    }
  }

  private count(who: number): number { return this.owner.filter((o) => o === who).length; }

  private updateHud(): void {
    this.panel.set(this.count(1), this.count(2));
    if (this.online) { this.rivalChip.setText(t('vs', { name: net.peerName || t('opponent') })); return; }
    this.hud.setLives(this.lives);
    this.hud.setLevel(this.level + 1);
    // the Easy ladder has its own names, matched to how strong its rivals really are
    this.rivalChip.setText(t('rival', { name: t((this.levels === EASY_LEVELS ? 'e' : 'd') + this.level) }));
    this.streakChip.setText(t('streak', { n: this.streak }));
    const L = this.board.L, y = L.land ? L.chipsY : HUD_ROW2_Y;
    const w = this.rivalChip.chipWidth + HUD_GAP + this.streakChip.chipWidth, x0 = L.col - w / 2;
    this.rivalChip.setAnchor(x0, y, 'left');
    this.streakChip.setAnchor(x0 + this.rivalChip.chipWidth + HUD_GAP, y, 'left');
  }

  private startRound(): void {
    this.round++;
    this.updateHud();
    const first = this.online ? net.myTurnFirst : this.round % 2 === 1;
    this.time.delayedCall(300, () => this.setTurn(first ? 'player' : 'ai', false));
  }

  private setTurn(s: State, again: boolean): void {
    if (this.isOver) return;
    const was = this.state;
    this.state = s;
    if (s === 'player') {
      this.status.setText(again ? t('again') : t('yourTurn')).setColor(ME_S);
      this.status.setIcon('mark-me', undefined, 26).icon?.setTint(ME);
      if (this.online && this.moveNo > 0 && !again && was !== 'player') this.sfx('turn', { volume: 0.45 });
      this.setHover(this.hover);
      this.clock.start(true);
      return;
    }
    this.board.hover(-1);
    this.status.setText(this.online ? t('theirTurn') : t('aiTurn')).setColor(THEM_S);
    this.status.setIcon('mark-them', undefined, 26).icon?.setTint(THEM);
    this.clock.start(false);
    if (this.online) this.takeRemote();
    else this.time.delayedCall(again ? rng.int(260, 420) : rng.int(420, 700), () => this.aiMove());
  }

  private playerLine(l: number): void {
    if (this.state !== 'player' || this.isOver) return;
    if (this.lines[l]) {
      this.sfx('error', { volume: 0.45 });
      return;
    }
    if (this.online) net.send('ln', { l, n: this.moveNo } satisfies LineMsg);
    this.draw(l, 1);
  }

  /** Online: my move clock ran out, so a random free line is drawn for me. */
  private autoLine(): void {
    if (this.state !== 'player' || this.isOver) return;
    const open = [...Array(LINES).keys()].filter((l) => !this.lines[l]);
    if (!open.length) return;
    this.setHover(rng.pick(open));
    this.playerLine(this.hover);
  }

  /** The AI at the current level (take chance, safe-line preference, giveaway care, chain control, endgame). */
  ai(): Level {
    return this.levels[Math.min(this.level, this.levels.length - 1)];
  }

  private aiMove(): void {
    if (this.isOver || this.state !== 'ai') return;
    const l = choose(this.lines, this.ai());
    if (l < 0) return;
    this.draw(l, 2);
  }

  private draw(l: number, who: number): void {
    const done = completes(this.lines, l);
    this.lines[l] = 1;
    this.moveNo++;
    this.state = 'busy';
    this.clock.hold();
    this.board.hover(-1);
    const bar = this.board.line(l, who);
    this.sfxAt('line', bar.x, { volume: 0.5 });
    this.time.delayedCall(170, () => {
      if (this.isOver) return;
      if (done.length) {
        this.chain++;
        done.forEach((b, k) => this.claim(b, who, k));
        this.updateHud();
        if (this.owner.every((o) => o)) { this.time.delayedCall(400, () => this.finishRound()); return; }
        this.setTurn(who === 1 ? 'player' : 'ai', true);
      } else {
        this.chain = 0;
        this.setTurn(who === 1 ? 'ai' : 'player', false);
      }
    });
  }

  private claim(b: number, who: number, k: number): void {
    this.owner[b] = who;
    const color = who === 1 ? ME : THEM;
    const [x, y] = this.board.claim(b, who, k);
    burst(this, x, y, [color, 0xffffff], 14, 220);
    // a chain of boxes climbs in pitch
    this.sfxAt('box', x, { volume: 0.55, rate: 1 + Math.min(this.chain + k, 10) * 0.06 });
    if (who === 1) {
      if (!this.online) this.addScore(10 + Math.max(0, this.chain - 1) * 5);
      popup(this, x, y - 30, this.chain > 1 ? `x${this.chain}` : '+1', ME_S, 26);
    } else popup(this, x, y - 30, '+1', THEM_S, 26);
    if (this.chain >= 4 && k === 0) shake(this, 0.004 * Math.min(this.chain, 8), 120);
  }

  private showBanner(s: string, color: string): void {
    this.banner.setText(s).setColor(color).setVisible(true).setAlpha(1).setScale(0.3);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 400, ease: 'Back.easeOut' });
  }

  private finishRound(): void {
    if (this.isOver) return;
    this.state = 'busy';
    this.clock.hold();
    this.status.setText('');
    this.board.hover(-1);
    const me = this.count(1), them = this.count(2);
    const { bx, by, size } = this.board.L, cx = bx + size / 2;
    // 25 boxes: one side always has more, so a round never ends level
    const win = me > them;
    if (win) {
      this.showBanner(t('roundWin'), '#5dff7a'); flash(this, 0x5dff7a, 150);
      this.time.delayedCall(300, () => this.sfx('win'));
      for (let k = 0; k < 6; k++) this.time.delayedCall(k * 120, () => burst(this, rng.int(bx, bx + size), rng.int(by, by + size), [ME, 0xffd23f, 0xffffff], 20, 300));
    } else {
      this.showBanner(t('roundLose'), '#ec3013'); flash(this, 0xec3013, 200); shake(this, 0.02, 350);
      this.time.delayedCall(300, () => this.sfx('lose'));
    }

    if (this.online) {
      this.setScore(me * 10);
      this.endGame({ win, title: win ? t('youWin') : t('youLose'), delay: 2000 });
      return;
    }
    if (win) {
      this.streak++;
      this.addScore(100 * (this.level + 1) + (me - them) * 10 + this.streak * 25, cx, by - 30);
      // beating the last rival of the ladder (Master, or Apprentice on Easy) wins the run
      if (this.level >= this.levels.length - 1) {
        this.updateHud();
        this.endGame({ win: true, title: t('champion'), delay: 2000 });
        return;
      }
      this.level++;
    } else { this.lives--; this.streak = 0; }
    this.updateHud();
    if (this.lives <= 0) { this.endGame({ delay: 2000 }); return; }
    this.time.delayedCall(2200, () => this.clearBoard());
  }

  private clearBoard(): void {
    if (this.isOver) return;
    this.tweens.add({ targets: this.banner, alpha: 0, duration: 250, onComplete: () => this.banner.setVisible(false) });
    this.sfx('clear', { volume: 0.5 });
    this.board.clear();
    this.lines.fill(0); this.owner.fill(0);
    this.chain = 0;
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
