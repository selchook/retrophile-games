import Phaser from 'phaser';
import { ArcadeScene, PEER_GRACE, burst, shake, popup, txt, t, rng, net, hudChip, hudText, HudChip, HUD_ROW_Y, showKeyHelp, themeCard } from '@core';
import { ANIMALS, CardTable, gridFor, type Card, type Layout } from './board';
import { FACE } from './theme';

export { ANIMALS };

/** Online: seconds the player on turn has for each card flip before their game flips a random card. */
const TURN_TIME = 15;

/** Online flip message: card index + flip number (guards against stale messages after a rematch). */
interface FlipMsg { i: number; n: number }

function seededShuffle<T>(arr: T[], rand: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

type Phase = 'preview' | 'play' | 'between' | 'over';

export class PlayScene extends ArcadeScene {
  private phase: Phase = 'preview';
  private level = 1;
  private cards: Card[] = [];
  private cols = 3;
  private rows = 4;
  private cw = 100;
  private ch = 130;
  /** The cards on the table (board.ts), shared with the menu's backdrop. */
  private table!: CardTable;
  private L!: Layout;
  private open: Card[] = [];
  private pendingBack: Card[] = [];
  private backTimer?: Phaser.Time.TimerEvent;
  private moves = 0;
  private matched = 0;
  private combo = 0;
  private timeLeft = 0;
  private timeMax = 1;
  private lastTick = 0;
  private cursor = 0;
  private showCursor = false;
  private cursorBox!: Phaser.GameObjects.Rectangle;
  private bar!: Phaser.GameObjects.Graphics;
  private timeChip!: HudChip;
  private timeText!: Phaser.GameObjects.Text;
  private infoChip!: HudChip;
  private banner: Phaser.GameObjects.GameObject[] = [];
  // online two-player state (net.active)
  private online = false;
  private turn: 0 | 1 = 0;            // seat whose turn it is (net.starter starts)
  private pairsBy: [number, number] = [0, 0];
  private flipNo = 0;
  private turnChip!: HudChip;
  private turnLeft = TURN_TIME;       // online: seconds left for the next flip
  /** Counts boards dealt: the deal and peek timers of an older board do nothing. */
  private gen = 0;

  createGame(): void {
    this.table = new CardTable(this);
    const L = this.L = this.table.L;
    this.level = 1; this.cards = []; this.open = []; this.pendingBack = []; this.backTimer = undefined;
    this.moves = 0; this.matched = 0; this.combo = 0; this.cursor = 0; this.showCursor = false; this.banner = [];
    this.lastTick = 0;
    this.online = net.active;
    this.turn = this.online ? net.starter : 0; this.pairsBy = [0, 0]; this.flipNo = 0; this.turnLeft = TURN_TIME;
    this.useHud = !this.online;

    // the clock: a bar and the seconds left in a chip (portrait: on the second HUD row; landscape:
    // in the left column under the score)
    this.bar = this.add.graphics().setData('chipWidth', L.barW);
    this.timeText = hudText(this, '', 24, '#ffd23f');
    this.timeChip = hudChip(this, L.clock.x, L.clock.y, { align: L.clock.align, items: [this.bar, this.timeText] });
    // pairs and moves in a chip (portrait: under the cards; landscape: in the right column under
    // the pause button; online portrait: the pair count on the second HUD row)
    this.infoChip = hudChip(this, L.info.x, L.info.y, { align: L.info.align, text: '', size: 22, color: '#3ee6ff' }).setVisible(false);
    this.cursorBox = this.add.rectangle(0, 0, 10, 10).setStrokeStyle(6, 0xffd23f).setDepth(20).setVisible(false);
    this.tweens.add({ targets: this.cursorBox, alpha: 0.4, duration: 400, yoyo: true, repeat: -1 });

    this.turnChip = hudChip(this, L.cx, HUD_ROW_Y, { align: 'center', text: '', color: '#ffd23f' }).setVisible(false);
    if (this.online) {
      // online: the top row shows whose turn it is and the clock chip is the turn clock (TURN_TIME
      // per flip); in portrait the pair count moves to the second row and the clock under the
      // board, in landscape both keep their side columns
      this.timeChip.setVisible(false);
      if (!L.land) {
        this.timeChip.setAnchor(L.info.x, L.info.y);
        this.infoChip.setAnchor(L.clock.x, L.clock.y);
      }
      net.onScene(this, 'flip', (d: FlipMsg) => this.remoteFlip(d));
    }

    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    this.buildLevel();
    // desktop: the keys, once per browser (landscape: at the foot of the left column)
    showKeyHelp(this, L.land ? { x: 170, maxW: 290, bottom: 24 } : { bottom: 110 });
  }

  private buildLevel(): void {
    this.banner.forEach((o) => o.destroy());
    this.banner = [];
    this.cards = []; this.open = []; this.pendingBack = []; this.backTimer?.remove(); this.backTimer = undefined;
    this.moves = 0; this.matched = 0; this.combo = 0;
    const gen = ++this.gen;
    // the level's board (landscape: on its side, the same pairs)
    const [cols, rows] = gridFor(this.level, this.online, this.L.land);
    this.cols = cols; this.rows = rows;
    const pairs = (cols * rows) / 2;
    const perPair = Math.max(2.6, 5.5 - 0.35 * (this.level - 1));
    this.timeMax = Math.round(15 + pairs * perPair);
    this.timeLeft = this.timeMax;
    this.lastTick = 0;

    let deck: string[];
    if (this.online) {
      const rand = rng.seeded(net.seed);
      const animals = seededShuffle([...ANIMALS], rand).slice(0, pairs);
      deck = seededShuffle([...animals, ...animals], rand);
    } else {
      const animals = rng.shuffle([...ANIMALS]).slice(0, pairs);
      deck = rng.shuffle([...animals, ...animals]);
    }
    this.cards = this.table.deal(deck, cols, rows, true, (card, i) => {
      this.showCursor = false; this.cursorBox.setVisible(false); this.cursor = i; this.tap(card);
    });
    this.cw = this.table.cw; this.ch = this.table.ch;
    this.sfx('shuffle', { volume: 0.6 });
    this.cursor = 0;
    this.updateHud();

    if (this.online) {
      // online: no memorize peek; play starts once the cards are dealt
      this.phase = 'preview';
      this.setInfo('');
      this.time.delayedCall(deck.length * 25 + 400, () => {
        if (gen !== this.gen || this.phase !== 'preview') return;
        this.phase = 'play';
        this.updateHud();
        this.announceTurn();
      });
      return;
    }

    // memorize preview: every face shows briefly, then the clock starts
    this.phase = 'preview';
    const dealT = deck.length * 25 + 400;
    const peek = 1300 + pairs * 70 - Math.min(600, (this.level - 1) * 80);
    const msg = txt(this, this.L.msg.x, this.L.msg.y, t('memorize'), { title: true, size: 28, color: '#ffd23f' }).setDepth(30);
    this.setInfo('');
    this.tweens.add({ targets: msg, scale: { from: 1.15, to: 0.95 }, duration: 300, yoyo: true, repeat: -1 });
    this.time.delayedCall(dealT, () => {
      if (gen !== this.gen) return;
      this.cards.forEach((c, k) => this.time.delayedCall(k * 12, () => this.flip(c, true, false)));
      this.sfx('deal', { volume: 0.6 });
    });
    this.time.delayedCall(dealT + peek, () => {
      msg.destroy();
      if (gen !== this.gen) return;
      this.cards.forEach((c) => this.flip(c, false, false));
      this.sfx('flipback', { volume: 0.5 });
      this.time.delayedCall(250, () => {
        if (gen !== this.gen || this.phase !== 'preview') return;
        this.phase = 'play';
        this.updateHud();
      });
    });
  }

  private flip(card: Card, up: boolean, sound = true): void {
    if (!card.c.scene) return;   // a card of a board that was dealt away
    if (card.up === up && !card.busy) return;
    this.table.flip(card, up);
    if (sound) this.sfx(up ? 'flip' : 'flipback', { volume: 0.5, detune: rng.int(-120, 120) });
  }

  private tap(card: Card): void {
    if (this.phase !== 'play' || card.done || card.up) return;
    if (this.online && this.turn !== net.seat) {
      this.sfx('miss', { volume: 0.2 });
      this.tweens.add({ targets: this.turnChip, scale: { from: 1.2, to: 1 }, duration: 200 });
      return;
    }
    if (this.pendingBack.length) this.flipBackNow();
    if (this.open.length >= 2) return;
    if (this.online) net.send('flip', { i: this.cards.indexOf(card), n: this.flipNo } satisfies FlipMsg);
    this.reveal(card);
  }

  /** Online: the opponent flipped a card on their screen. */
  private remoteFlip(d: FlipMsg): void {
    if (!d || typeof d.i !== 'number' || this.isOver || this.phase === 'between' || this.phase === 'over') return;
    const card = this.cards[d.i];
    if (d.n !== this.flipNo || !card || card.done || this.turn === net.seat) return;
    if (this.pendingBack.length) this.flipBackNow();
    if (card.up) return;
    if (this.phase === 'preview') { this.phase = 'play'; this.updateHud(); }
    this.reveal(card);
  }

  private reveal(card: Card): void {
    this.flipNo++;
    if (this.online) { this.turnLeft = TURN_TIME; this.lastTick = 0; }
    this.flip(card, true);
    this.open.push(card);
    if (this.open.length === 2) {
      this.moves++;
      const [a, b] = this.open;
      this.open = [];
      if (a.animal === b.animal) this.match(a, b);
      else this.miss(a, b);
      if (this.online) {
        // a pair keeps the turn; a miss passes it
        if (a.animal === b.animal) this.pairsBy[this.turn]++;
        else { this.turn = this.turn === 0 ? 1 : 0; this.announceTurn(); }
      }
      this.updateHud();
    }
  }

  private match(a: Card, b: Card): void {
    a.done = b.done = true;
    this.combo++;
    this.matched++;
    const pts = 50 * this.combo;
    const finished = this.matched * 2 === this.cards.length;
    if (finished) this.phase = 'between';
    const mine = !this.online || this.turn === net.seat;
    this.time.delayedCall(220, () => {
      // a streak of pairs climbs in pitch; the opponent's pairs get a quieter, neutral tone
      if (mine) this.sfx('match', { volume: 0.55, detune: Math.min(600, (this.combo - 1) * 100) });
      else this.sfx('theirMatch', { volume: 0.45 });
      this.table.pair(a, b);
      for (const c of [a, b]) burst(this, c.c.x, c.c.y, [0x5dff7a, 0xffd23f, 0xffffff], 18, 260);
      if (mine) this.addScore(pts, (a.c.x + b.c.x) / 2, (a.c.y + b.c.y) / 2);
      if (this.combo >= 3) popup(this, this.L.combo.x, this.L.combo.y, `${t('combo')} x${this.combo}`, '#ff4fa3', 26);
      if (finished) this.time.delayedCall(250, () => (this.online ? this.onlineEnd() : this.levelClear()));
    });
  }

  private miss(a: Card, b: Card): void {
    this.combo = 0;
    this.pendingBack = [a, b];
    this.time.delayedCall(220, () => {
      if (!this.pendingBack.includes(a)) return;
      this.sfx('miss', { volume: 0.3 });
      this.table.miss(a, b);
    });
    this.backTimer = this.time.delayedCall(900, () => this.flipBackNow());
  }

  private flipBackNow(): void {
    this.backTimer?.remove();
    this.backTimer = undefined;
    for (const c of this.pendingBack) {
      c.face.clearTint();
      if (!c.done) this.flip(c, false);
    }
    this.pendingBack = [];
  }

  private announceTurn(): void {
    if (!this.online || this.phase !== 'play') return;
    const mine = this.turn === net.seat;
    this.turnLeft = TURN_TIME; this.lastTick = 0;
    this.timeChip.setVisible(true);
    if (!mine) { this.showCursor = false; this.cursorBox.setVisible(false); }
    this.turnChip.setText(mine ? t('yourTurn') : t('theirTurn')).setTextColor(mine ? '#5dff7a' : '#ff8a7a').setVisible(true);
    this.tweens.add({ targets: this.turnChip, scale: { from: 1.3, to: 1 }, duration: 260, ease: 'Back.easeOut' });
    if (mine && this.flipNo > 0) this.sfx('turn', { volume: 0.45 });
  }

  /** Online: every pair is found; both screens counted the same pairs. */
  private onlineEnd(): void {
    this.phase = 'between';
    this.cursorBox.setVisible(false);
    const me = this.pairsBy[net.seat], them = this.pairsBy[net.seat === 0 ? 1 : 0];
    const win = me > them, title = win ? t('youWin') : me < them ? t('youLose') : t('draw');
    this.turnChip.setText('').setVisible(false);
    this.timeChip.setVisible(false);
    this.sfx(win ? 'clear' : me < them ? 'lose' : 'draw', { volume: 0.6 });
    softFlash(this, win ? 0x5dff7a : me < them ? 0xec3013 : 0xffd23f);
    if (!win) shake(this, 0.01, 250);
    this.table.spin();
    // the tally on the theme's picture card, over the board
    const { x: px } = this.L.panel, py = this.L.panel.y - 10;
    const panel = themeCard(this, px, py, 600, 300).setDepth(40).setScale(0);
    this.tweens.add({ targets: panel, scale: 1, duration: 300, ease: 'Back.easeOut' });
    const head = cardText(this, px, py - 80, title, 40, win ? WIN_INK : me < them ? LOSE_INK : DRAW_INK, true).setDepth(41);
    const lines = cardText(this, px, py + 40, `${t('you')}: ${me} ${t('pairs')}
${clip(net.peerName || t('opponent'), 12)}: ${them} ${t('pairs')}`, 34).setDepth(41);
    this.banner.push(panel, head, lines);
    if (win) burst(this, px, py - 80, [0xffd23f, 0x5dff7a, 0xffffff], 40, 380);
    this.endGame({ win, title, draw: me === them, delay: 2200 });
  }

  private levelClear(): void {
    this.phase = 'between';
    this.cursorBox.setVisible(false);
    const pairs = this.cards.length / 2;
    const stars = this.moves <= Math.ceil(pairs * 1.5) ? 3 : this.moves <= Math.ceil(pairs * 2.2) ? 2 : 1;
    const timeBonus = Math.floor(this.timeLeft) * 10;
    const starBonus = stars * 100 * this.level;
    this.sfx('clear', { volume: 0.6 });
    softFlash(this, 0x5dff7a);
    this.table.spin();

    // the clear card: the theme's picture card over the board, its lines offset from the centre
    const { x: px, y: py } = this.L.panel;
    const panel = themeCard(this, px, py, 600, 480).setDepth(40).setScale(0);
    this.tweens.add({ targets: panel, scale: 1, duration: 300, ease: 'Back.easeOut' });
    const title = cardText(this, px, py - 150, t('levelClear'), 40, WIN_INK, true).setDepth(41);
    const lines = cardText(this, px, py + 90, `${t('moves')}: ${this.moves}\n${t('timeBonus')}: +${timeBonus}\n${t('starBonus')}: +${starBonus}`, 30).setDepth(41);
    // the next board deals 3 s after the clear: say so at the foot of the card
    const next = cardText(this, px, py + 200, t('nextLevel'), 24, '#5a6b88').setDepth(41).setAlpha(0);
    this.tweens.add({ targets: next, alpha: 1, delay: 900, duration: 300 });
    this.tweens.add({ targets: next, alpha: 0.5, delay: 1200, duration: 500, yoyo: true, repeat: -1 });
    this.banner.push(panel, title, lines, next);
    for (let s = 0; s < 3; s++) {
      const on = s < stars;
      const st = this.add.image(px + (s - 1) * 120, py - 40, 'icon-star').setDisplaySize(96, 96).setDepth(41)
        .setTint(on ? 0xffc21a : 0xc3cad8).setScale(0);
      this.banner.push(st);
      this.time.delayedCall(350 + s * 260, () => {
        this.tweens.add({ targets: st, scale: 96 / st.width, duration: 280, ease: 'Back.easeOut' });
        if (on) {
          this.sfx('star', { volume: 0.5, detune: s * 200, exact: true });
          burst(this, st.x, st.y, [0xffd23f, 0xffffff], 16, 260);
          // a three-star board earns a GREAT! cheer over the stars
          if (s === 2) popup(this, px, py - 50, t('great'), '#ffd23f', 30);
        }
      });
    }
    this.time.delayedCall(1200, () => this.addScore(timeBonus + starBonus, px, py + 170));
    this.time.delayedCall(3000, () => {
      if (this.isOver) return;
      this.level++;
      this.buildLevel();
    });
  }

  private timeUp(): void {
    this.phase = 'over';
    this.cursorBox.setVisible(false);
    this.sfx('timeup', { volume: 0.6 });
    shake(this, 0.02, 400);
    softFlash(this, 0xec3013);
    this.cards.forEach((c, k) => {
      if (!c.done) this.time.delayedCall(k * 20, () => { this.flip(c, true, false); c.face.setTint(0xffc8c8); });
    });
    const { width } = this.scale, by = this.L.panel.y - 10;
    const band = this.add.rectangle(width / 2, by, width, 140, 0x000000, 0.8).setDepth(40);
    const msg = txt(this, width / 2, by, t('timeUp'), { title: true, size: 40, color: '#ec3013' }).setDepth(41).setScale(0);
    this.tweens.add({ targets: msg, scale: 1, duration: 400, ease: 'Back.easeOut' });
    this.banner.push(band, msg);
    this.endGame({ delay: 2000, title: t('timeUp') });
  }

  private onKey(e: KeyboardEvent): void {
    if (this.phase !== 'play') return;
    if (this.online && this.turn !== net.seat) return;
    let r = Math.floor(this.cursor / this.cols), c = this.cursor % this.cols;
    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': c = (c + this.cols - 1) % this.cols; break;
      case 'ArrowRight': case 'KeyD': c = (c + 1) % this.cols; break;
      case 'ArrowUp': case 'KeyW': r = (r + this.rows - 1) % this.rows; break;
      case 'ArrowDown': case 'KeyS': r = (r + 1) % this.rows; break;
      case 'Space': case 'Enter': case 'KeyZ':
        this.showCursor = true; this.moveCursor(); this.tap(this.cards[this.cursor]); return;
      default: return;
    }
    this.cursor = r * this.cols + c;
    this.showCursor = true;
    this.moveCursor();
    this.sfx('move', { volume: 0.25 });
  }

  private moveCursor(): void {
    const card = this.cards[this.cursor];
    if (!card) return;
    const home = this.table.home(card);
    this.cursorBox.setSize(this.cw + 10, this.ch + 10).setOrigin(0.5).setPosition(home.x, home.y).setVisible(this.showCursor);
  }

  updateGame(_time: number, delta: number): void {
    if (this.online) { this.updateTurnClock(this.realDelta); return; }   // real time: both screens agree
    if (this.phase !== 'play') return;
    this.timeLeft -= delta / 1000;
    if (this.timeLeft <= 10 && Math.ceil(this.timeLeft) !== this.lastTick && this.timeLeft > 0) {
      this.lastTick = Math.ceil(this.timeLeft);
      this.sfx('tick', { volume: 0.5 });
      this.tweens.add({ targets: this.timeChip, scale: { from: 1.15, to: 1 }, duration: 250 });
    }
    if (this.timeLeft <= 0) { this.timeLeft = 0; this.updateHud(); this.timeUp(); return; }
    this.updateHud();
  }

  /**
   * Online turn clock (the Tito Tank pattern): both screens count the TURN_TIME the player on turn
   * has for each flip; when it runs out on that player's own screen, their game flips a random
   * face-down card for them and sends it like a tap, so a player who stops flipping cannot stall.
   * If no flip comes PEER_GRACE seconds after the clock ran out on the waiting screen (the other
   * game is frozen in a background tab), the waiting player claims the match (claimTimeout).
   */
  private updateTurnClock(delta: number): void {
    if (this.phase !== 'play' || this.isOver) return;
    this.turnLeft -= delta / 1000;
    const mine = this.turn === net.seat;
    if (!mine && this.turnLeft <= -PEER_GRACE) { this.claimTimeout(); return; }
    if (mine && this.turnLeft <= 5 && this.turnLeft > 0 && Math.ceil(this.turnLeft) !== this.lastTick) {
      this.lastTick = Math.ceil(this.turnLeft);
      this.sfx('tick', { volume: 0.45 });
      this.tweens.add({ targets: this.timeChip, scale: { from: 1.15, to: 1 }, duration: 250 });
    }
    this.drawClock(Math.max(0, this.turnLeft) / TURN_TIME, Math.max(0, this.turnLeft), 5);
    if (mine && this.turnLeft <= 0) {
      const free = this.cards.filter((c) => !c.done && !c.up && !this.open.includes(c));
      this.turnLeft = TURN_TIME;
      if (free.length) this.tap(rng.pick(free));
    }
  }

  /** The clock chip: a bar that turns yellow then red, and the whole seconds left. */
  private drawClock(f: number, secsLeft: number, redAt: number): void {
    f = Phaser.Math.Clamp(f, 0, 1);
    const h = 16;
    const w = this.L.barW;
    this.bar.clear().fillStyle(0x000000, 0.3).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    if (f > 0) this.bar.fillStyle(f > 0.5 ? 0x5dff7a : f > 0.2 ? 0xffd23f : 0xec3013, 1).fillRoundedRect(-w / 2, -h / 2, Math.max(h, w * f), h, h / 2);
    const secs = `${Math.ceil(secsLeft)}s`;
    if (secs !== this.timeText.text) { this.timeText.setText(secs); this.timeChip.layout(); }
    this.timeText.setColor(secsLeft <= redAt ? '#ec3013' : '#ffd23f');
  }

  private updateHud(): void {
    if (this.online) {
      const peer = clip(net.peerName || t('opponent'), 10);
      this.setInfo(`${t('pairs')}   ${t('you')} ${this.pairsBy[net.seat]}  ·  ${peer} ${this.pairsBy[net.seat === 0 ? 1 : 0]}`);
      return;
    }
    this.hud.setLevel(this.level);
    this.drawClock(this.timeLeft / this.timeMax, this.timeLeft, 10);
    // the last pair's move counts too (the board is clearing: 'between')
    if (this.phase === 'play' || this.phase === 'between') this.setInfo(`${t('pairs')} ${this.matched}/${this.cards.length / 2}   ${t('moves')} ${this.moves}`);
  }

  /** Pairs and moves (online: the pair count of both players) in their chip; hidden when empty. */
  private setInfo(s: string): void {
    this.infoChip.setText(s).setVisible(!!s);
  }
}

/** Semi-transparent screen flash (the camera flash starts fully opaque). */
function softFlash(scene: Phaser.Scene, color: number, alpha = 0.35, ms = 220): void {
  const { width, height } = scene.scale;
  const r = scene.add.rectangle(0, 0, width, height, color, alpha).setOrigin(0).setDepth(7000);
  scene.tweens.add({ targets: r, alpha: 0, duration: ms, onComplete: () => r.destroy() });
}

/** Ink on the paper picture card: a win's green, a loss's red, a draw's amber. */
const WIN_INK = '#1e8a4a', LOSE_INK = '#d0281a', DRAW_INK = '#b06f00';

/** Text on the paper card: dark ink, no outline; headings in the theme's face. */
function cardText(scene: Phaser.Scene, x: number, y: number, s: string, size: number, color = '#24304a', head = false): Phaser.GameObjects.Text {
  const o = txt(scene, x, y, s, { size, color, strokeThickness: 0, shadow: false, title: head });
  if (head) o.setFontFamily(FACE);
  return o;
}

function clip(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}
