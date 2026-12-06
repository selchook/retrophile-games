import Phaser from 'phaser';
import { PEER_GRACE, type ArcadeScene } from './ArcadeScene';
import { net } from './net';
import { hudChip, hudText, type HudChip } from './ui';

export interface TurnClockOptions {
  /** Seconds for each turn (default: the table's `turnSeconds` when there is one, else 30). */
  seconds?: number;
  /** Centre of the chip. */
  x: number;
  y: number;
  /** Width of the bar in px (default 200). */
  barWidth?: number;
  /** The game's own short tick sound for the last five seconds of the player's turn (none if unset). */
  tick?: string;
  /** Display depth of the chip (default the HUD's). */
  depth?: number;
  /**
   * The player's own clock ran out on their own screen: play an automatic move for them and send
   * it like any move (a random legal move, or the easiest AI's move). Called again a full turn
   * later if no move came of it.
   */
  onTimeout: () => void;
}

/**
 * The online turn clock of a two-player turn-based game: a bar and the seconds left in a HUD chip,
 * counted on both screens for the player on turn.
 *
 * - On the mover's screen, when it runs out the game plays an automatic move (`onTimeout`).
 * - On the waiting screen it runs on past zero; `PEER_GRACE` seconds later with no move it calls
 *   the scene's `claimTimeout()`. The opponent's game is then not running (a frozen background
 *   tab), and the match ends as this side's win.
 *
 * The game calls `start(mine)` when a turn begins (on both screens), `hold()` while a move
 * animates or the round is decided, and `update()` every frame. It counts real time (the scene's
 * `realDelta`), not the capped frame delta, so a slow device's clock keeps pace with the other's. Offline it does nothing and
 * stays hidden. References: `games/connect-four`.
 */
export class TurnClock {
  readonly chip: HudChip;
  readonly seconds: number;
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.Text;
  private readonly barW: number;
  private left = 0;
  private running = false;
  private mine = false;
  private lastTick = 0;

  constructor(private readonly scene: ArcadeScene, private readonly o: TurnClockOptions) {
    const table = net.table;
    this.seconds = o.seconds ?? (table ? Phaser.Math.Clamp(table.turnSeconds, 5, 300) : 30);
    this.barW = o.barWidth ?? 200;
    this.left = this.seconds;
    this.bar = scene.add.graphics().setData('chipWidth', this.barW);
    this.text = hudText(scene, '', 24, '#ffd23f');
    this.chip = hudChip(scene, o.x, o.y, { align: 'center', items: [this.bar, this.text], depth: o.depth });
    this.chip.setVisible(false);
    this.draw();
  }

  /** Seconds left of the current turn (below zero on the waiting screen once it ran out). */
  get secondsLeft(): number {
    return this.left;
  }

  /** A turn begins: full time for the player on turn (`mine`: this screen's player). */
  start(mine: boolean): void {
    if (!net.active || this.scene.isOver) return;
    this.mine = mine;
    this.left = this.seconds;
    this.lastTick = 0;
    this.running = true;
    this.chip.setVisible(true);
    this.draw();
  }

  /** Stops counting and keeps the clock on screen (a move animating, the round decided). */
  hold(): void {
    this.running = false;
  }

  /** Stops counting and hides the clock. */
  stop(): void {
    this.running = false;
    this.chip.setVisible(false);
  }

  /** Moves the chip (layouts that change with the orientation or the phase). */
  setPosition(x: number, y: number): this {
    this.chip.setAnchor(x, y);
    return this;
  }

  /** Call every frame from updateGame (the argument is ignored: the clock counts real time). */
  update(_delta?: number): void {
    if (!this.running) return;
    if (this.scene.isOver) { this.hold(); return; }
    this.left -= this.scene.realDelta / 1000;
    if (this.mine) {
      const secs = Math.ceil(this.left);
      if (this.left <= 5 && this.left > 0 && secs !== this.lastTick) {
        this.lastTick = secs;
        if (this.o.tick) this.scene.sfx(this.o.tick, { volume: 0.45 });
        this.scene.tweens.add({ targets: this.chip, scale: { from: 1.15, to: 1 }, duration: 250 });
      }
      if (this.left <= 0) {
        this.left = this.seconds;
        this.lastTick = 0;
        this.o.onTimeout();
      }
    } else if (this.left <= -PEER_GRACE) {
      this.running = false;
      this.scene.claimTimeout();
      return;
    }
    this.draw();
  }

  private draw(): void {
    const f = Phaser.Math.Clamp(this.left / this.seconds, 0, 1), h = 16, w = this.barW;
    this.bar.clear().fillStyle(0x000000, 0.3).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    if (f > 0) this.bar.fillStyle(f > 0.5 ? 0x5dff7a : f > 0.2 ? 0xffd23f : 0xec3013, 1).fillRoundedRect(-w / 2, -h / 2, Math.max(h, w * f), h, h / 2);
    const secs = `${Math.max(0, Math.ceil(this.left))}s`;
    if (secs !== this.text.text) { this.text.setText(secs); this.chip.layout(); }
    this.text.setColor(this.left <= 5 ? '#ec3013' : '#ffd23f');
  }
}
