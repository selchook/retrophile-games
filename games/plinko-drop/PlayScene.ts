import Phaser from 'phaser';
import { ArcadeScene, Controls, burst, shake, t, hudChip, hudText, HudChip, HUD_ROW2_Y, HUD_MARGIN, HUD_CHIP_H, HUD_GAP, showKeyHelp } from '@core';
import { FieldFrame } from './frame';
import { ftxt, fpopup, freshTextCanvases, softFlash } from './fasttext';
import { BALL_LOOK } from './textures';
import { BoardView, ACCENT, SLOT_COLORS } from './board';
import {
  Round, boardConfig, L, R, SLOT_W, FLOOR, STAR_AT, COMBO,
  type Ball, type Peg, type SimEvent, type Slot,
} from './sim';

/** HUD row 2: the next balls, the combo and the goal with its bar (BAR_W wide, three stars on it). */
const BAR_W = 136, STAR_S = 24;
const HINT_Y = 1230;
/** Landscape: banners and the board-clear card drawn on the screen camera at this scale (the board is at 0.68). */
const OVERLAY_SCALE = 0.85;
const BAR_FULL = STAR_AT[2];
/** Pentatonic steps for the peg pings: deeper rows ring higher. */
const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export class PlayScene extends ArcadeScene {
  private controls!: Controls;
  private round: Round | null = null;
  private boardN = 1;
  private carry = 0;
  private between = true;
  private dropX = 360;
  private aiming = false;
  private dropCd = 0;
  private lastPing = 0;
  private shownScore = 0;
  private starsLit = 0;

  /** The board on screen (board.ts, shared with the menu's attract mode). */
  private view!: BoardView;
  /** Portrait 1:1, or landscape's framing of the board (frame.ts). */
  private frame!: FieldFrame;
  private barG!: Phaser.GameObjects.Graphics;
  private nextIcons: Phaser.GameObjects.Image[] = [];
  private nextChip!: HudChip;
  private goalText!: HudChip;
  private comboText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private starIcons: Phaser.GameObjects.Image[] = [];

  createGame(): void {
    freshTextCanvases(this);
    this.round = null;
    this.boardN = 1; this.carry = 0; this.between = true;
    this.dropX = 360; this.aiming = false; this.dropCd = 0; this.lastPing = 0;
    this.shownScore = 0; this.starsLit = 0;
    this.nextIcons = []; this.starIcons = [];

    // portrait shows the board 1:1; landscape frames it at the screen's height with the HUD on a
    // second, unzoomed camera beside it (frame.ts)
    this.frame = new FieldFrame(this);
    const land = this.frame.land;
    const { width } = this.scale;
    // the backdrop, the glass panel, the pockets, the gate and the dropper
    this.view = new BoardView(this, 0);
    this.barG = this.add.graphics();

    // HUD row 2: the next balls left (and, while a streak runs, the combo the next ball earns),
    // the goal with its bar and three stars right
    for (let k = 0; k < 3; k++) {
      const sz = 30 - k * 4;
      this.nextIcons.push(this.add.image(0, 0, 'pk-ball-normal').setDisplaySize(sz, sz).setData('size', sz).setData('chipWidth', sz));
    }
    this.comboText = hudText(this, '', 19, '#ff9f1c').setVisible(false);
    // landscape: a column of chips left of the board (score, board, next) and right of it (balls, goal)
    const ROW3_Y = HUD_ROW2_Y + HUD_CHIP_H + HUD_GAP + 10;
    this.nextChip = hudChip(this, HUD_MARGIN, land ? ROW3_Y : HUD_ROW2_Y, { label: t('nextBalls'), items: [...this.nextIcons, this.comboText] });
    for (let s = 0; s < 3; s++) {
      const x = -BAR_W / 2 + (BAR_W * STAR_AT[s]) / BAR_FULL;
      this.starIcons.push(this.add.image(x, 0, 'pk-star-off').setDisplaySize(STAR_S, STAR_S));
    }
    const bar = this.add.container(0, 0, [this.barG, ...this.starIcons]).setData('chipWidth', BAR_W + STAR_S / 2);
    this.goalText = hudChip(this, (land ? width : 720) - HUD_MARGIN, HUD_ROW2_Y, { align: 'right', label: t('goal'), text: '0/0', size: 20, color: '#ffd23f', items: [bar] });
    // the hint line: under the board in portrait, under the chips on the left in landscape
    this.hintText = land
      ? ftxt(this, 200, ROW3_Y + 70, t('hint'), { size: 24, color: '#b9b4d6', wrap: 340 }).setDepth(10).setScrollFactor(0).setOrigin(0.5, 0)
      : ftxt(this, 360, HINT_Y, t('hint'), { size: 24, color: '#b9b4d6', wrap: 680 }).setDepth(10);
    if (land) {
      // the board number (the HUD's flag chip) leaves the top centre, which would sit over the
      // dropper, for the second row on the left
      const hud = this.hud, layout = hud.layout.bind(hud);
      hud.layout = () => { layout(); hud.levelChip.setAnchor(HUD_MARGIN, HUD_ROW2_Y, 'left'); };
    }

    this.controls = new Controls(this);
    for (const k of ['SPACE', 'Z', 'ENTER', 'DOWN', 'S']) this.input.keyboard?.on(`keydown-${k}`, () => this.drop());
    // the drag aims in the board's world x (landscape: through the field camera's zoom)
    const worldX = (p: Phaser.Input.Pointer): number => this.cameras.main.getWorldPoint(p.x, p.y).x;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x > width - 130 && p.y < 140) return;         // pause button
      this.aiming = true;
      this.dropX = this.clampDrop(worldX(p));
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.aiming && p.isDown) this.dropX = this.clampDrop(worldX(p));
    });
    this.input.on('pointerup', () => {
      if (!this.aiming) return;
      this.aiming = false;
      this.drop();
    });

    // desktop: the keys once (main.ts keyHelp), over the hint line; in landscape right of the board
    showKeyHelp(this, land ? { x: width - 200, maxW: 360, bottom: 40 } : { bottom: 24 });
    this.startBoard();
  }

  private clampDrop(x: number): number {
    return Phaser.Math.Clamp(x, L + 22, R - 22);
  }

  private accent(): number {
    return this.view.accent;
  }

  // ---------------------------------------------------------------- boards
  private startBoard(): void {
    const n = this.boardN;
    const cfg = boardConfig(n, this.carry, Math.random);
    this.carry = 0;
    this.round = new Round(cfg);
    const r = this.round;
    this.between = true;
    this.shownScore = 0;
    this.starsLit = 0;
    for (const st of this.starIcons) st.setTexture('pk-star-off').setDisplaySize(STAR_S, STAR_S);
    // pegs, bars and spinners fall into place row by row, the pockets rise
    this.view.build(r);

    this.hud.setLevel(n);
    this.updateHud();
    const lines = [`${t('goalLine', { g: cfg.goal, b: cfg.balls })}`];
    if (cfg.newBall) lines.push(t('newBall', { n: t(`bname_${cfg.newBall}`) }));
    this.banner(`${t('board')} ${n}`, '#ffd23f', [t(`bn_${cfg.kind}`), ...lines], 1500);
    this.sfx('round', { volume: 0.5 });
    this.time.delayedCall(1000, () => { if (!this.isOver && this.round === r) this.between = false; });
  }

  /** Board exit: everything on the field drops away, then the next board starts. */
  private clearBoard(then: () => void): void {
    this.view.clear(() => { if (!this.isOver) then(); });
  }

  private finishBoard(): void {
    const r = this.round;
    if (!r) return;
    this.between = true;
    if (r.score >= r.cfg.goal) {
      const bonus = r.bonus();
      this.addScore(bonus);
      if (r.stars === 3) this.carry = 1;
      this.sfx('clear', { volume: 0.8, exact: true });
      softFlash(this, 0x5dff7a, 180, 0.22);
      burst(this, 360, 560, [0xffd23f, 0x5dff7a, 0x3ee6ff], 50, 520);
      this.clearCard(r.stars, bonus);
      this.time.delayedCall(2500, () => {
        if (this.isOver) return;
        this.clearBoard(() => { this.boardN++; this.startBoard(); });
      });
    } else {
      this.sfx('fail', { volume: 0.7 });
      shake(this, 0.012, 300);
      softFlash(this, 0xec3013, 200, 0.25);
      this.banner(t('goalMissed'), '#ec3013', [`${r.score} / ${r.cfg.goal}`], 1400);
      this.endGame({ delay: 1700, title: t('goalMissed') });
    }
  }

  /**
   * Landscape: a group on the screen camera over world point (wx, wy), so a card or banner made in
   * world coordinates shows at OVERLAY_SCALE (bigger than the zoomed board) over the same spot.
   * Portrait: null, and the pieces stay in the world 1:1 as always.
   */
  private overlay(wx: number, wy: number, depth: number): Phaser.GameObjects.Container | null {
    if (!this.frame.land) return null;
    const at = this.frame.toScreen(wx, wy);
    return this.add.container(at.x, at.y).setScrollFactor(0).setDepth(depth).setScale(OVERLAY_SCALE);
  }

  /** Puts a world-placed piece into the overlay group (relative to its anchor), if there is one. */
  private inGroup<T extends Phaser.GameObjects.GameObject & { x: number; y: number }>(grp: Phaser.GameObjects.Container | null, o: T, wx: number, wy: number): T {
    if (grp) { o.x -= wx; o.y -= wy; grp.add(o); }
    return o;
  }

  private clearCard(stars: number, bonus: number): void {
    const objs: Phaser.GameObjects.GameObject[] = [];
    const grp = this.overlay(360, 605, 50);
    const put = <T extends Phaser.GameObjects.GameObject & { x: number; y: number }>(o: T): T => this.inGroup(grp, o, 360, 605);
    const g = put(this.add.graphics().setDepth(50));
    g.fillStyle(0x0b0820, 0.9).fillRoundedRect(110, 440, 500, 330, 30);
    g.lineStyle(5, this.accent(), 1).strokeRoundedRect(110, 440, 500, 330, 30);
    objs.push(g);
    objs.push(put(ftxt(this, 360, 495, t('boardClear'), { title: true, size: 38, color: '#5dff7a', strokeThickness: 8 }).setDepth(51)));
    for (let s = 0; s < 3; s++) {
      const on = s < stars;
      const img = put(this.add.image(250 + s * 110, 595, on ? 'pk-star' : 'pk-star-off').setDisplaySize(84, 84).setDepth(51));
      const base = img.scale;
      img.setScale(0);
      objs.push(img);
      this.tweens.add({
        targets: img, scale: base, duration: 380, delay: 250 + s * 280, ease: 'Back.easeOut',
        onStart: () => {
          if (!on) return;
          this.sfx('star', { volume: 0.7, rate: 1 + s * 0.2 });
          // the burst is in the world: in landscape, the world point under the star on the screen camera
          const m = img.getWorldTransformMatrix(), at = grp ? this.cameras.main.getWorldPoint(m.tx, m.ty) : img;
          burst(this, at.x, at.y, [0xffd23f, 0xffffff], 16, 260);
        },
      });
    }
    const b = put(ftxt(this, 360, 680, t('bonus', { n: bonus }), { title: true, size: 28, color: '#ffd23f' }).setDepth(51).setAlpha(0));
    objs.push(b);
    this.tweens.add({ targets: b, alpha: 1, duration: 300, delay: 1100 });
    if (stars === 3) {
      const c = put(ftxt(this, 360, 728, t('carry'), { title: true, size: 20, color: '#3ee6ff' }).setDepth(51).setAlpha(0));
      objs.push(c);
      this.tweens.add({ targets: c, alpha: 1, duration: 300, delay: 1300 });
    }
    const all = objs as unknown as Phaser.GameObjects.Components.Alpha[];
    this.tweens.add({
      targets: all, alpha: 0, delay: 2250, duration: 300,
      onComplete: () => { objs.forEach((o) => o.destroy()); grp?.destroy(); },
    });
  }

  private banner(main: string, color: string, subs: string[] = [], hold = 1250): void {
    // a dark glass strip behind the text keeps it readable over the pegs
    const h = 110 + subs.length * 44;
    const grp = this.overlay(360, 538, 40);
    const put = <T extends Phaser.GameObjects.GameObject & { x: number; y: number }>(o: T): T => this.inGroup(grp, o, 360, 538);
    const back = put(this.add.graphics().setDepth(39).setAlpha(0));
    back.fillStyle(0x0b0820, 0.82).fillRoundedRect(70, 480, 580, h, 26);
    back.lineStyle(4, this.accent(), 0.9).strokeRoundedRect(70, 480, 580, h, 26);
    this.tweens.add({ targets: back, alpha: 1, duration: 200 });
    const a = put(ftxt(this, 360, 538, main, { title: true, size: 46, color, strokeThickness: 9, wrap: 560 }).setDepth(40).setScale(0.2));
    const parts: Array<Phaser.GameObjects.Text | Phaser.GameObjects.Graphics> = [back, a];
    subs.forEach((s, k) => {
      const b = put(ftxt(this, 360, 604 + k * 44, s, { title: true, size: k === 0 ? 28 : 22, color: k === 0 ? '#ffffff' : '#3ee6ff', strokeThickness: 6, wrap: 560 })
        .setDepth(40).setAlpha(0));
      this.tweens.add({ targets: b, alpha: 1, duration: 220, delay: 120 + k * 100 });
      parts.push(b);
    });
    this.tweens.add({ targets: a, scale: 1, duration: 340, ease: 'Back.easeOut' });
    this.tweens.add({ targets: parts, alpha: 0, delay: hold, duration: 300, onComplete: () => { parts.forEach((p) => p.destroy()); grp?.destroy(); } });
  }

  private updateHud(): void {
    const r = this.round;
    if (!r) return;
    this.hud.setRight(`${t('balls')} ${r.ballsLeft}`);
    this.goalText.setText(`${r.score}/${r.cfg.goal}`);
    this.goalText.setTextColor(r.score >= r.cfg.goal ? '#5dff7a' : '#ffd23f');
    // the ball in the dropper and the next three
    const cur = r.queue[0];
    this.view.showHolder(cur);
    this.nextIcons.forEach((ic, k) => {
      const kind = r.queue[k + 1];
      ic.setAlpha(kind ? 1 : 0);   // an empty slot keeps its place, so the chip does not jump
      if (kind) ic.setTexture(`pk-ball-${kind}`).setDisplaySize(ic.getData('size'), ic.getData('size'));
    });
    this.nextChip.caption?.setAlpha(r.queue.length > 1 ? 0.78 : 0.35);
    const special = cur && cur !== 'normal';
    this.hintText.setText(special ? t(`desc_${cur}`) : t('hint'));
    this.hintText.setColor(special ? Phaser.Display.Color.IntegerToColor(BALL_LOOK[cur].trail).rgba : '#b9b4d6');
    const nextCombo = COMBO[Math.min(r.streak + 1, COMBO.length - 1)];
    this.comboText.setVisible(r.streak >= 1 && nextCombo > 1).setText(t('comboX', { n: nextCombo }));
    this.nextChip.layout();
  }

  // ---------------------------------------------------------------- dropping
  private drop(): void {
    const r = this.round;
    if (!r || this.between || this.isOver || this.dropCd > 0 || !r.queue.length) return;
    const b = r.drop(this.dropX);
    if (!b) return;
    this.dropCd = 0.35;
    this.view.dropped(b);
    this.sfxAt('drop', this.dropX, { volume: 0.45 });
    this.updateHud();
    this.view.regrowHolder();
  }

  // ---------------------------------------------------------------- events from the board
  private ping(rate: number, x: number, volume = 0.3): void {
    const now = this.time.now;
    if (now - this.lastPing < 40) return;
    this.lastPing = now;
    this.sfxAt('ping', x, { volume, rate });
  }

  private pegHit(p: Peg, tint?: number): void {
    this.view.pegHit(p, tint);
  }

  private handle(e: SimEvent): void {
    switch (e.t) {
      case 'peg': {
        this.pegHit(e.p);
        this.ping(0.7 * Math.pow(2, NOTES[Math.min(e.p.row, NOTES.length - 1)] / 12), e.p.x);
        break;
      }
      case 'gold': {
        this.view.goldSpent(e.p);
        this.addScore(e.pts);
        this.sfxAt('gold', e.p.x, { volume: 0.55 });
        burst(this, e.p.x, e.p.y, [0xffd23f, 0xffffff], 14, 240);
        fpopup(this, e.p.x, e.p.y - 22, `+${e.pts}`, '#ffd23f', 22);
        break;
      }
      case 'allGold':
        this.addScore(e.pts);
        this.sfx('allgold', { volume: 0.75 });
        softFlash(this, 0xffd23f, 160, 0.2);
        this.banner(t('allGold', { n: e.pts }), '#ffd23f', [], 900);
        break;
      case 'bump': {
        this.pegHit(e.p);
        this.addScore(e.pts);
        this.sfxAt('bump', e.p.x, { volume: 0.45 });
        burst(this, e.p.x, e.p.y, [ACCENT.bumpers, 0xffffff], 10, 240);
        break;
      }
      case 'smash': {
        this.addScore(e.pts);
        this.sfxAt('smash', e.p.x, { volume: 0.6 });
        shake(this, 0.004, 90);
        burst(this, e.p.x, e.p.y, [0xb8c2d8, 0xffffff, this.accent()], 14, 300);
        this.view.smash(e.p);
        fpopup(this, e.p.x, e.p.y - 20, `+${e.pts}`, '#d8deff', 20);
        break;
      }
      case 'bar': {
        this.ping(1.5, e.b.x, 0.25);
        this.view.barHit(e.bar);
        break;
      }
      case 'spin':
        if (e.pts) {
          this.addScore(e.pts);
          this.ping(1.2, e.b.x, 0.3);
          this.view.spinHit(e.s);
        }
        break;
      case 'split': {
        this.sfxAt('split', e.b.x, { volume: 0.6 });
        burst(this, e.b.x, e.b.y, [0xff4fa3, 0xffffff], 22, 320);
        fpopup(this, e.b.x, e.b.y - 30, t('split'), '#ff4fa3', 22);
        this.view.split(e.b, e.kids);
        break;
      }
      case 'solid': {
        this.sfxAt('solid', e.b.x, { volume: 0.5 });
        burst(this, e.b.x, e.b.y, [0xcfc9ff, 0xffffff], 12, 200);
        break;
      }
      case 'gate':
        break;
      case 'extra': {
        const cx = L + SLOT_W * (e.i + 0.5);
        this.landFx(e.b, e.i);
        this.sfxAt('extra', cx, { volume: 0.7, exact: true });
        burst(this, cx, FLOOR - 40, [0x5dff7a, 0xffffff], 24, 320);
        fpopup(this, cx, FLOOR - 140, t('extraBall'), '#5dff7a', 24);
        this.view.drawSlot(this.round!, e.i);
        this.tweens.add({ targets: this.view.holder, scale: this.view.holder.scale * 1.3, duration: 120, yoyo: true });
        break;
      }
      case 'land':
        this.onLand(e.b, e.i, e.slot, e.pts, e.gate, e.combo, e.jackpot);
        break;
      case 'goal':
        this.sfx('goal', { volume: 0.7 });
        softFlash(this, 0x5dff7a, 160, 0.16);
        this.lightStar(0);
        fpopup(this, 360, 330, t('goalReached'), '#5dff7a', 34);
        break;
      case 'star':
        this.lightStar(e.n - 1);
        break;
    }
  }

  private lightStar(s: number): void {
    const img = this.starIcons[s];
    if (!img) return;
    this.starsLit = Math.max(this.starsLit, s + 1);
    img.setTexture('pk-star').setDisplaySize(STAR_S, STAR_S);
    const base = img.scale;
    img.setScale(base * 2.2);
    this.tweens.add({ targets: img, scale: base, duration: 380, ease: 'Back.easeOut' });
    this.sfx('star', { volume: 0.7, rate: 1 + s * 0.2 });
    const m = img.getWorldTransformMatrix();   // the star sits in the goal chip
    // the burst is in the world: in landscape, the world point under the chip on the screen camera
    const at = this.frame.land ? this.cameras.main.getWorldPoint(m.tx, m.ty) : { x: m.tx, y: m.ty };
    burst(this, at.x, at.y, [0xffd23f, 0xffffff], 18, 220);
  }

  private landFx(b: Ball, i: number): void {
    this.view.land(b, i);
  }

  private onLand(b: Ball, i: number, s: Slot, pts: number, gate: number, combo: number, jackpot: boolean): void {
    const cx = L + SLOT_W * (i + 0.5);
    this.landFx(b, i);
    if (s.kind === 'zero') {
      this.sfxAt('zero', cx, { volume: 0.5 });
      burst(this, cx, FLOOR - 40, [0x555566, 0x8a84a8], 12, 160);
      fpopup(this, cx, FLOOR - 140, '0', '#8a84a8', 28);
      this.updateHud();
      return;
    }
    this.addScore(pts);
    const big = pts >= 100;
    const boosted = gate > 1 || combo > 1 || b.kind === 'gold';
    if (big) this.sfxAt('big', cx, { volume: 0.75 });
    else this.sfxAt('land', cx, { volume: 0.55, rate: 0.9 + Math.min(0.4, pts / 150) });
    burst(this, cx, FLOOR - 40, [SLOT_COLORS[s.value] ?? 0xffffff, 0xffd23f, 0xffffff], big ? 40 : 18, big ? 440 : 260);
    if (big) shake(this, Math.min(0.016, 0.005 + pts / 40000), 200);
    if (boosted) softFlash(this, gate > 1 ? 0xff4fa3 : 0xffd23f, 110, 0.14);
    const tag = [gate > 1 ? `x${gate}` : '', b.kind === 'gold' ? 'x2' : '', combo > 1 ? `x${combo}` : ''].filter(Boolean).join(' ');
    fpopup(this, cx, FLOOR - 140, `+${pts}`, boosted ? '#ff9fd0' : '#ffd23f', big ? 34 : 26);
    if (tag) fpopup(this, cx, FLOOR - 186, tag, '#ff4fa3', 20);
    if (combo > 1) {
      this.tweens.killTweensOf(this.comboText);
      this.comboText.setScale(1.3);
      this.tweens.add({ targets: this.comboText, scale: 1, duration: 260, ease: 'Back.easeOut' });
    }
    if (jackpot) this.jackpot(cx);
    this.updateHud();
  }

  private jackpot(cx: number): void {
    this.sfx('jackpot', { volume: 0.85, exact: true });
    this.sfx('allgold', { volume: 0.6 });
    shake(this, 0.016, 380);
    softFlash(this, 0xffd23f, 260, 0.3);
    const grp = this.overlay(360, 470, 45);
    const txt = this.inGroup(grp, ftxt(this, 360, 470, t('jackpot'), { title: true, size: 56, color: '#ffd23f', strokeThickness: 10, wrap: 680 }).setDepth(45).setScale(0.2), 360, 470);
    this.tweens.add({ targets: txt, scale: 1, angle: { from: -8, to: 0 }, duration: 420, ease: 'Back.easeOut' });
    this.tweens.add({ targets: txt, alpha: 0, y: txt.y - 40, delay: 1200, duration: 350, onComplete: () => { txt.destroy(); grp?.destroy(); } });
    const em = this.add.particles(0, 0, 'spark', {
      x: { min: 60, max: 660 }, y: -20, speedY: { min: 300, max: 620 }, speedX: { min: -80, max: 80 },
      scale: { start: 0.14, end: 0.04 }, rotate: { min: 0, max: 360 }, lifespan: 1700, quantity: 3, frequency: 30,
      tint: [0xffd23f, 0xff4fa3, 0x3ee6ff, 0x5dff7a, 0xffffff], blendMode: Phaser.BlendModes.ADD,
    }).setDepth(44);
    this.time.delayedCall(900, () => em.stop());
    this.time.delayedCall(2800, () => em.destroy());
    for (let k = 0; k < 4; k++) {
      this.time.delayedCall(k * 160, () => burst(this, cx + (Math.random() - 0.5) * 160, FLOOR - 80 - Math.random() * 200, [0xffd23f, 0xff4fa3, 0xffffff], 26, 420));
    }
  }

  // ---------------------------------------------------------------- loop
  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.dropCd = Math.max(0, this.dropCd - dt);
    const c = this.controls;
    if (c.axisX) this.dropX = this.clampDrop(this.dropX + c.axisX * 520 * dt);
    const r = this.round;
    if (!r) return;

    r.update(dt);
    if (r.events.length) {
      const evs = r.events.splice(0);
      for (const e of evs) this.handle(e);
      this.updateHud();
    }

    // the dropper, the moving parts, the balls and trails, the guide, the pockets and the gate
    this.view.sync(r, dt, this.dropX, this.aiming || !!c.axisX, !this.between);
    this.drawBar(r, dt);
    if (!this.between && r.done) this.finishBoard();
  }

  /** The goal bar in the HUD: fills to the three-star mark. */
  private drawBar(r: Round, dt: number): void {
    this.shownScore += (r.score - this.shownScore) * Math.min(1, dt * 8);
    const bg = this.barG;
    bg.clear();
    const BAR_X = -BAR_W / 2, BAR_Y = 0;
    bg.fillStyle(0x000000, 0.35).fillRoundedRect(BAR_X, BAR_Y - 7, BAR_W, 14, 7);
    const pr = Math.min(1, this.shownScore / (r.cfg.goal * BAR_FULL));
    const reached = r.score >= r.cfg.goal;
    if (pr > 0.005) {
      bg.fillStyle(reached ? 0x5dff7a : 0xffd23f, 1).fillRoundedRect(BAR_X, BAR_Y - 7, Math.max(14, BAR_W * pr), 14, 7);
      bg.fillStyle(0xffffff, 0.35).fillRoundedRect(BAR_X + 4, BAR_Y - 5, Math.max(6, BAR_W * pr - 8), 4, 2);
    }
  }
}
