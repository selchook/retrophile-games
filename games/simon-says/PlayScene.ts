import Phaser from 'phaser';
import { ArcadeScene, burst, shake, flash, popup, txt, t, isMuted, hudChip, HudChip, showKeyHelp } from '@core';
import { LIT, SimonBoard, type Layout } from './board';

const FREQ = [659.25, 440, 329.63, 554.37];
const KEYS: string[][] = [['UP', 'W', 'ONE'], ['RIGHT', 'D', 'TWO'], ['DOWN', 'S', 'THREE'], ['LEFT', 'A', 'FOUR']];

type State = 'show' | 'input' | 'busy';

export class PlayScene extends ArcadeScene {
  /** The board (board.ts, shared with the menu's live backdrop) and its layout for this orientation. */
  private board!: SimonBoard;
  private L!: Layout;
  private seq: number[] = [];
  private pos = 0;
  private round = 0;
  private lives = 3;
  private state: State = 'busy';
  private timeLeft = 0;
  private hurried = false;
  private timeMax = 3;
  private mistakesThisRound = 0;
  /** Notes of this round's sequence already scored: the replay after a mistake does not pay them again. */
  private paid = 0;
  private status!: Phaser.GameObjects.Text;
  private progress!: HudChip;

  createGame(): void {
    this.seq = []; this.pos = 0; this.round = 0; this.lives = 3; this.state = 'busy';
    this.timeLeft = 0; this.timeMax = 3; this.mistakesThisRound = 0; this.paid = 0;
    this.cameras.main.setBackgroundColor('#141018');

    this.board = new SimonBoard(this);
    const L = this.L = this.board.L;
    if (L.land) {
      // landscape: the status line and the progress chip on a panel of the toy's dark case
      this.add.rectangle(L.col, (L.statusY + L.progressY) / 2, 440, 260, 0x222026).setStrokeStyle(6, 0x3a3640);
      this.add.rectangle(L.col, (L.statusY + L.progressY) / 2 - 130 + 8, 428, 6, 0x000000, 0.35);
    }
    this.status = txt(this, L.col, L.statusY, '', { title: true, size: 34, color: '#f3f2f2' });
    // the steps entered so far: a chip under the pads (beside them in landscape) while it is the player's turn
    this.progress = hudChip(this, L.col, L.progressY, { align: 'center', size: 26, height: 56, minWidth: 160 }).setVisible(false);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const pad = this.board.padAt(p.x, p.y);
      if (pad >= 0) this.press(pad);
    });
    KEYS.forEach((ks, pad) => ks.forEach((k) => this.input.keyboard?.on(`keydown-${k}`, () => this.press(pad))));

    this.updateHud();
    this.time.delayedCall(700, () => this.nextRound());
    // the keyboard controls, once per desktop browser (landscape: under the side column)
    showKeyHelp(this, L.land ? { x: L.col, maxW: 460, bottom: 60 } : { bottom: 40 });
  }

  private updateHud(): void {
    this.hud.setLives(this.lives);
    this.board.setRound(this.round);
  }

  private stepMs(): number {
    return Math.max(170, 520 - this.round * 24);
  }

  /** Synth tone through Phaser's Web Audio graph (so host mute applies); falls back to a sample. */
  private tone(freq: number, ms: number, type: OscillatorType = 'square', vol = 0.12): void {
    if (isMuted()) return;
    const sm = this.sound as Phaser.Sound.WebAudioSoundManager;
    const ctx = sm.context;
    if (!ctx || !sm.destination) { this.sfx('pad', { rate: freq / 440, volume: 0.5 }); return; }
    try {
      const now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.01);
      gain.gain.setValueAtTime(vol, now + ms / 1000 * 0.8);
      gain.gain.linearRampToValueAtTime(0, now + ms / 1000);
      osc.connect(gain).connect(sm.destination);
      osc.start(now);
      osc.stop(now + ms / 1000 + 0.02);
    } catch { /* audio unavailable */ }
  }

  private flashPad(pad: number, ms: number): void {
    this.board.flash(pad, ms);
    this.tone(FREQ[pad], ms * 1.1);
  }

  private nextRound(): void {
    if (this.isOver) return;
    this.round++;
    this.seq.push(Phaser.Math.Between(0, 3));
    this.mistakesThisRound = 0;
    this.paid = 0;
    if (this.round > 1 && this.round % 5 === 1) {
      popup(this, this.L.col, this.L.bannerY, t('speedUp'), '#ff4fa3', 30);
      this.sfx('levelup', { volume: 0.55, exact: true });
    }
    this.updateHud();
    this.playSequence();
  }

  private playSequence(): void {
    this.state = 'show';
    this.board.ring.clear();
    this.status.setText(t('watch')).setColor('#ffd23f');
    this.progress.setText('').setVisible(false);
    const step = this.stepMs();
    this.seq.forEach((pad, i) => this.time.delayedCall(500 + i * step * 1.5, () => {
      if (!this.isOver) this.flashPad(pad, step);
    }));
    this.time.delayedCall(500 + this.seq.length * step * 1.5 + 100, () => {
      if (this.isOver) return;
      this.state = 'input';
      this.pos = 0;
      this.timeMax = Math.max(1.8, 3.2 - this.round * 0.05);
      this.timeLeft = this.timeMax;
      this.hurried = false;
      this.sfx('go', { volume: 0.3, exact: true });
      this.status.setText(t('yourTurn')).setColor('#5dff7a');
      this.progress.setText(`0 / ${this.seq.length}`).setVisible(true);
    });
  }

  private press(pad: number): void {
    if (this.state !== 'input' || this.isOver) return;
    this.flashPad(pad, 220);
    const [px, py] = this.board.padCentre(pad);
    if (pad !== this.seq[this.pos]) return this.mistake(t('wrong'));
    burst(this, px, py, [LIT[pad], 0xffffff], 12, 220);
    if (this.pos >= this.paid) { this.addScore(5 * this.round, px, py); this.paid = this.pos + 1; }
    this.pos++;
    this.timeLeft = this.timeMax;
    this.hurried = false;
    this.progress.setText(`${this.pos} / ${this.seq.length}`);
    if (this.pos >= this.seq.length) {
      this.state = 'busy';
      this.board.ring.clear();
      const bonus = 20 * this.round + (this.mistakesThisRound ? 0 : 10 * this.round);
      this.time.delayedCall(300, () => {
        if (this.isOver) return;
        this.addScore(bonus, this.L.land ? this.L.col : this.L.cx, this.L.bonusY);
        if (!this.mistakesThisRound && this.round >= 3) popup(this, this.L.col, this.L.bannerY, t('perfect'), '#5dff7a', 30);
        this.sfx('round', { volume: 0.55, exact: true });
        if (!this.mistakesThisRound && this.round >= 3) this.time.delayedCall(380, () => this.sfx('perfect', { volume: 0.45, exact: true }));
        burst(this, this.L.cx, this.L.cy, [0xffd23f, 0x5dff7a, 0x3ee6ff, 0xff4fa3], 30, 360);
        this.tweens.add({ targets: this.board.centerTxt, scale: 1.4, duration: 150, yoyo: true });
      });
      this.time.delayedCall(1200, () => this.nextRound());
    }
  }

  private mistake(msg: string): void {
    this.state = 'busy';
    this.board.ring.clear();
    this.lives--;
    this.mistakesThisRound++;
    this.updateHud();
    this.tone(90, 600, 'sawtooth', 0.15);
    this.sfx('buzz', { volume: 0.5 });
    shake(this, 0.02, 350);
    flash(this, 0xec3013, 200);
    this.status.setText(msg).setColor('#ec3013');
    this.board.mistake();
    if (this.lives <= 0) { this.endGame({ delay: 1200 }); return; }
    // replay the same sequence
    this.time.delayedCall(1300, () => { if (!this.isOver) this.playSequence(); });
  }

  updateGame(_time: number, delta: number): void {
    if (this.state !== 'input') return;
    this.timeLeft -= delta / 1000;
    const f = Math.max(0, this.timeLeft / this.timeMax);
    this.board.drawRing(f);
    if (f <= 0.35 && !this.hurried && this.timeLeft > 0) { this.hurried = true; this.sfx('hurry', { volume: 0.3 }); }
    if (this.timeLeft <= 0) this.mistake(t('tooSlow'));
  }
}
