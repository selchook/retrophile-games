// Wall Race: the round. The rules are rules.ts; this scene runs the turns (the player, the computer
// players through the AI worker, or the online opponent), the input (taps and clicks on squares and
// grooves, the keyboard cursor, the touch buttons), the 3D board (board3d.ts), the HUD and the
// scoring.
import Phaser from 'phaser';
import {
  ArcadeScene, TurnClock, TouchFace, t, net, isEasy, hudChip, HudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_MARGIN, HUD_GAP,
  txt, burst, shake, flash, popup, showKeyHelp, quickChat, isModalOpen, upper, peerCharacter, type QuickChat,
} from '@core';
import { World3D, THREE, playerCharacter3d, miniKey, CHARACTER_MODELS } from '@core/three';
import {
  Game, PASS, G, SIDES, MAX_PLIES, isWallMove, wallMove, wallOf, sqX, sqY, sqOf,
  type Move, type Orient, type Snapshot, type WallVerdict,
} from './rules';
import { pathStep } from './ai';
import { think } from './ai-client';
import { BoardView, SEAT_COLORS, SEAT_CSS } from './board3d';
import { chosenPlayers } from './menu';
import { CPU_NAMES } from './strings';

/** Characters for the computer players (never one of the five player characters' models). */
export const CPU_MODELS = ['character-female-b', 'character-male-c', 'character-female-d'];
/** Nature Kit decor round the board. */
export const DECOR_MODELS = ['tree_default', 'tree_oak', 'tree_fat', 'plant_bushdetailed', 'flower_reda', 'flower_yellowa', 'flower_purplea', 'rock_smalla', 'mushroom_redgroup', 'stone_largea'];

/** Points: live (progress, good walls) and the win bonus. Normal and Easy score the same; Easy is practice. */
export const SCORE = {
  row: 20,              // each new row (or column) of progress towards the goal
  wallStep: 15,         // per step a wall adds to an opponent's shortest path ...
  wallCap: 60,          // ... at most this much per wall
  win: { duel: 500, four: 800 },
  wallLeft: { duel: 40, four: 60 },
  speedPar: 30,         // 10 points per own move under 30
  speedPer: 10,
  undo: 50,             // each undo takes this off the win bonus
};
const AI_MIN_MS = { duel: 650, four: 420 };
const AI_BUDGET = 900;
const TURN_SECONDS = 60;

type Phase = 'intro' | 'human' | 'cpu' | 'remote' | 'anim' | 'over';
type Ctl = 'me' | 'cpu' | 'remote';
type Mode = 'pawn' | 'wall';
interface MoveMsg { m: number; n: number }
interface SyncMsg { snap: Snapshot; by: number[] }
interface UndoRec { ply: number; score: number; bestRow: number; walls: number; moves: number }

/** Grows every frame: a computer player's answer from an older position or round is dropped. */
let thinkToken = 0;

export class PlayScene extends ArcadeScene {
  world!: World3D;
  view!: BoardView;
  /** The rules state of the round (rules.ts). */
  match!: Game;
  phase: Phase = 'intro';
  mode: Mode = 'pawn';
  /** Index of the player at this screen. */
  me = 0;
  ctl: Ctl[] = [];
  names: string[] = [];
  /** Who placed each wall in game.placed (for the planters' colours on a resync). */
  placedBy: number[] = [];
  online = false;
  players: 2 | 4 = 2;
  board: 'duel' | 'four' = 'duel';
  /** The keyboard cursor: a legal target square (pawn mode). */
  cursor: number | null = null;
  /** The wall being aimed (wall mode): anchor and orientation. */
  aim: { x: number; y: number; o: Orient } | null = null;
  targets: number[] = [];
  showPath = false;
  undos = 0;
  myMoves = 0;
  bestRow = 0;
  wallPts = 0;
  private undoStack: UndoRec[] = [];
  private inbox: MoveMsg[] = [];
  private syncAsked = 0;
  private touchUi = false;
  private land = true;
  private flipAim = false;
  // HUD
  private chips: HudChip[] = [];
  private turnChip!: HudChip;
  private glow!: Phaser.GameObjects.Graphics;
  private hintT!: HudChip;
  private hintS = '';
  private bubble!: Phaser.GameObjects.Container;
  private bubbleT!: Phaser.GameObjects.Text;
  private bubbleBg!: Phaser.GameObjects.Graphics;
  private bannerT!: Phaser.GameObjects.Text;
  private wallBtn!: TouchFace;
  private wallBadge!: Phaser.GameObjects.Text;
  private rotBtn!: TouchFace;
  private placeBtn!: TouchFace;
  private undoBtn: TouchFace | null = null;
  private pathBtn!: TouchFace;
  private buttons: Array<[TouchFace, () => void]> = [];
  private clock!: TurnClock;
  private chat: QuickChat | null = null;
  private glowT = 0;

  createGame(): void {
    const { width, height } = this.scale;
    this.land = width > height;
    this.online = net.active;
    this.players = this.online ? 2 : chosenPlayers();
    this.board = this.players === 4 ? 'four' : 'duel';
    this.me = this.online ? net.seat : 0;
    this.useHud = !this.online;
    this.phase = 'intro';
    this.mode = 'pawn';
    this.cursor = null; this.aim = null; this.targets = [];
    this.showPath = false;
    this.undos = 0; this.myMoves = 0; this.bestRow = 0; this.wallPts = 0;
    this.undoStack = []; this.inbox = []; this.syncAsked = 0;
    this.placedBy = [];
    this.chips = []; this.buttons = []; this.undoBtn = null; this.chat = null;
    this.flipAim = false;
    this.glowT = 0;
    thinkToken++;
    this.touchUi = !!this.sys.game.device.input.touch;
    this.makeIcons();

    // players: solo, the player is seat 0 (bottom) against one or three computers; online, the
    // host is the bottom seat and the guest the top one, and the round's starter moves first
    this.match = new Game(this.players, this.online ? net.starter : 0);
    if (this.online) {
      this.ctl = this.me === 0 ? ['me', 'remote'] : ['remote', 'me'];
      const peer = clip(net.peerName || t('opponent'), 10);
      this.names = this.me === 0 ? [t('you'), peer] : [peer, t('you')];
    } else {
      this.ctl = this.match.sides.map((_, i) => (i === 0 ? 'me' : 'cpu'));
      this.names = this.match.sides.map((_, i) => (i === 0 ? t('you') : this.players === 2 ? CPU_NAMES[0] : CPU_NAMES[i - 1]));
    }
    const chars = this.match.sides.map((_, i) => {
      if (this.ctl[i] === 'me') return playerCharacter3d();
      if (this.ctl[i] === 'remote') return miniKey(CHARACTER_MODELS[peerCharacter()]);
      return miniKey(CPU_MODELS[(this.players === 2 ? 0 : i - 1) % CPU_MODELS.length]);
    });

    // the garden
    this.world = new World3D(this, { fov: 34, near: 0.5, far: 120, background: 0xa9d8ea, fog: { color: 0xa9d8ea, near: 34, far: 80 } });
    this.world.addLights({ sky: 0xf6fbff, ground: 0x6f8f4a, ambient: 1.75, intensity: 1.9, sun: 0xfff1d6, dir: [-0.45, 1, 0.55], extent: 7.5 });
    this.view = new BoardView(this.world, {
      seats: this.match.sides, characters: chars, walls: this.match.walls[0], flip: this.online && this.me === 1, decor: DECOR,
    });
    this.fitCamera();

    this.buildHud();
    this.buildInput();
    if (this.online) this.setupOnline();

    // the pawns drop onto their squares, then the first turn
    this.view.pawns.forEach((pw, i) => {
      pw.lift = 2.2;
      this.tweens.add({ targets: pw, lift: 0, delay: 120 + i * 110, duration: 420, ease: 'Bounce.easeOut' });
    });
    this.sfx('whoosh', { volume: 0.5 });
    this.banner(this.players === 4 ? t('startHint4') : t('startHint'), '#fff6c8', 1500);
    this.time.delayedCall(900, () => { if (!this.isOver && this.phase === 'intro') this.beginTurn(); });
    // desktop: the keys stack in the free grass left of the board, clear of the pawns and buttons
    showKeyHelp(this, this.land ? { x: 132, maxW: 240, bottom: 24 } : {});
  }

  // ================================================================ layout

  /** Frames the board in the room the HUD leaves: the camera looks down at a fixed angle and backs off until it fits. */
  private fitCamera(): void {
    const { width, height } = this.scale;
    const rect = this.land
      ? { x0: 250, y0: 112, x1: width - 190, y1: height - 18 }
      : { x0: 8, y0: this.players === 4 ? 330 : 250, x1: width - 8, y1: height - 178 };
    const cam = this.world.camera;
    const pitch = THREE.MathUtils.degToRad(this.land ? 54 : 68);
    const dir = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
    const pts: THREE.Vector3[] = [];
    for (const x of [-5.4, 5.4]) for (const z of [-5.4, 5.4]) for (const y of [-0.46, 0.2]) pts.push(new THREE.Vector3(x, y, z));
    for (const x of [-4.2, 4.2]) for (const z of [-4.2, 4.2]) pts.push(new THREE.Vector3(x, 1.0, z));
    const ndc = (px: number, py: number) => ({ x: (px / width) * 2 - 1, y: 1 - (py / height) * 2 });
    const r0 = ndc(rect.x0, rect.y1), r1 = ndc(rect.x1, rect.y0);
    const look = new THREE.Vector3();
    let dist = 18;
    const v = new THREE.Vector3();
    const right = new THREE.Vector3(), up = new THREE.Vector3();
    for (let i = 0; i < 24; i++) {
      cam.position.copy(look).addScaledVector(dir, dist);
      cam.lookAt(look);
      cam.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of pts) {
        v.copy(p).project(cam);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      const k = Math.max((x1 - x0) / (r1.x - r0.x), (y1 - y0) / (r1.y - r0.y));
      dist *= 1 + (k - 1) * 0.8;
      // pan the look point so the board's middle meets the rect's middle
      const cx = (x0 + x1) / 2 - (r0.x + r1.x) / 2, cy = (y0 + y1) / 2 - (r0.y + r1.y) / 2;
      const half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * dist;
      cam.matrixWorld.extractBasis(right, up, v);
      look.addScaledVector(right, cx * half * cam.aspect * 0.8).addScaledVector(up, cy * half * 0.8);
    }
    cam.position.copy(look).addScaledVector(dir, dist);
    cam.lookAt(look);
    this.world.followSun(new THREE.Vector3(0, 0, 0));
  }

  // ================================================================ HUD

  private makeIcons(): void {
    const tex = this.textures;
    SEAT_COLORS.forEach((c, seat) => {
      if (!tex.exists(`wr-hedge-${seat}`)) {
        const g = this.make.graphics({ x: 0, y: 0 }, false);
        g.fillStyle(0x2f7a32, 1).fillRoundedRect(4, 4, 56, 26, 11);
        g.fillStyle(0x58b14c, 1);
        for (const [x, y, r] of [[14, 12, 6], [26, 9, 7], [39, 10, 6], [50, 13, 5], [20, 20, 5], [44, 21, 5]]) g.fillCircle(x, y, r);
        g.fillStyle(0x7a4c26, 1).fillRoundedRect(2, 28, 60, 12, 4);
        g.fillStyle(c, 1).fillRect(2, 31, 60, 5);
        g.generateTexture(`wr-hedge-${seat}`, 64, 42);
        g.destroy();
      }
      if (!tex.exists(`wr-pawn-${seat}`)) {
        const g = this.make.graphics({ x: 0, y: 0 }, false);
        g.fillStyle(c, 1).fillCircle(24, 24, 22);
        g.lineStyle(3, 0xffffff, 0.9).strokeCircle(24, 24, 21);
        g.fillStyle(0xffffff, 1).fillCircle(24, 15, 6.5);
        g.fillTriangle(24, 18, 14, 36, 34, 36);
        g.fillRoundedRect(12, 34, 24, 5, 2);
        g.generateTexture(`wr-pawn-${seat}`, 48, 48);
        g.destroy();
      }
    });
    if (!tex.exists('wr-btn-wall')) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0xffffff, 1);
      for (const [x, y, r] of [[18, 40, 12], [36, 34, 14], [56, 33, 14], [76, 34, 13], [90, 40, 10]]) g.fillCircle(x, y, r);
      g.fillRoundedRect(8, 38, 88, 26, 8);
      g.fillRoundedRect(4, 66, 96, 16, 5);
      g.generateTexture('wr-btn-wall', 104, 90);
      g.destroy();
    }
  }

  private buildHud(): void {
    const { width, height } = this.scale;
    const land = this.land;
    const n = this.players;
    // one chip per player: their colour's wall, name and walls left; the mover's chip glows
    this.glow = this.add.graphics().setDepth(8990).setScrollFactor(0);
    for (let i = 0; i < n; i++) {
      const seat = this.match.sides[i];
      const chip = hudChip(this, 0, 0, { icon: `wr-hedge-${seat}`, iconSize: 26, label: upper(this.names[i]), text: String(this.match.walls[i]), minWidth: n === 4 && !land ? 150 : 170 });
      chip.setTextColor(SEAT_CSS[seat]);
      this.chips.push(chip);
    }
    if (land) {
      // a column on the left
      this.chips.forEach((c, i) => c.setAnchor(HUD_MARGIN, HUD_ROW2_Y + 6 + i * (56 + 6), 'left'));
    } else {
      // the second row, side by side (four players: two by two)
      if (n === 2) {
        this.chips[0].setAnchor(HUD_MARGIN, HUD_ROW2_Y, 'left');
        this.chips[1].setAnchor(width - HUD_MARGIN, HUD_ROW2_Y, 'right');
      } else {
        this.chips.forEach((c, i) => c.setAnchor(i % 2 === 0 ? HUD_MARGIN : width - HUD_MARGIN, HUD_ROW2_Y + Math.floor(i / 2) * (HUD_GAP + 46), i % 2 === 0 ? 'left' : 'right'));
      }
    }
    // whose turn
    const turnY = land ? HUD_ROW_Y : n === 4 ? HUD_ROW2_Y + 2 : HUD_ROW2_Y;
    this.turnChip = hudChip(this, width / 2, this.online && !land ? HUD_ROW_Y : turnY, { align: 'center', icon: 'wr-pawn-0', iconSize: 30, text: '', minWidth: land ? 250 : 210 });
    if (!land && n === 4) this.turnChip.setAnchor(width / 2, HUD_ROW2_Y + 2 * (46 + HUD_GAP) + 10, 'center');
    // the hint line sits in its own small chip under the turn chip
    this.hintT = hudChip(this, width / 2, land ? 98 : this.online ? 216 : n === 4 ? HUD_ROW2_Y + 2 * (46 + HUD_GAP) + 62 : 182, { align: 'center', text: '', size: land ? 19 : 20, height: 38 })
      .setDepth(8000).setVisible(false);
    this.bannerT = txt(this, width / 2, land ? height * 0.42 : height * 0.4, '', { title: true, size: land ? 52 : 46, color: '#fff6c8', strokeThickness: 10, wrap: width - 60 })
      .setDepth(9400).setScrollFactor(0).setAlpha(0);
    // the reason a wall cannot go somewhere, in a bubble over the ghost
    this.bubbleBg = this.add.graphics();
    this.bubbleT = txt(this, 0, 0, '', { size: 21, color: '#ffffff', strokeThickness: 0, shadow: false });
    this.bubble = this.add.container(0, 0, [this.bubbleBg, this.bubbleT]).setDepth(9200).setScrollFactor(0).setVisible(false);

    // buttons: wall mode, turn, place, undo (solo), shortest path
    const r = this.touchUi ? 52 : 44;
    const spots: Array<[number, number]> = [];
    const count = this.online ? 4 : 5;
    if (land) {
      const x = width - 74;
      const ys = count === 5 ? [196, 300, 404, 532, 636] : [210, 330, 450, 600];
      for (const y of ys) spots.push([x, y]);
    } else {
      const y = height - 88;
      const gap = count === 5 ? 132 : 160;
      for (let i = 0; i < count; i++) spots.push([width / 2 + (i - (count - 1) / 2) * gap, y]);
    }
    let k = 0;
    this.wallBtn = new TouchFace(this, spots[k][0], spots[k][1], { texture: 'wr-btn-wall', color: 0x3f9a4a, radius: r, depth: 9300 });
    this.wallBadge = txt(this, spots[k][0] + r * 0.72, spots[k][1] - r * 0.72, '', { title: true, size: 22, color: '#ffffff', strokeThickness: 5 }).setDepth(9310).setScrollFactor(0);
    this.buttons.push([this.wallBtn, () => this.toggleMode()]);
    k++;
    this.rotBtn = new TouchFace(this, spots[k][0], spots[k][1], { icon: 'swap', radius: r, depth: 9300 });
    this.buttons.push([this.rotBtn, () => this.rotate()]);
    k++;
    this.placeBtn = new TouchFace(this, spots[k][0], spots[k][1], { icon: 'drop', radius: r, depth: 9300 });
    this.buttons.push([this.placeBtn, () => this.confirm()]);
    k++;
    if (!this.online) {
      this.undoBtn = new TouchFace(this, spots[k][0], spots[k][1], { icon: 'recover', radius: r, depth: 9300 });
      this.buttons.push([this.undoBtn, () => this.undo()]);
      k++;
    }
    this.pathBtn = new TouchFace(this, spots[k][0], spots[k][1], { icon: 'map', radius: r, depth: 9300 });
    this.buttons.push([this.pathBtn, () => this.togglePath()]);

    // online: the move clock (no pause button there, so the top right is free)
    this.clock = new TurnClock(this, { seconds: TURN_SECONDS, x: width - (land ? 150 : 140), y: HUD_ROW_Y, barWidth: land ? 150 : 120, tick: 'tick', onTimeout: () => this.autoMove() });
    if (this.online) {
      this.chat = quickChat(this, {
        button: { x: HUD_MARGIN + 38, y: HUD_ROW_Y },
        seatAnchor: (seat) => {
          const pw = this.view.pawns[seat];
          if (!pw) return null;
          const s = this.view.screenOf(pw.root.position.clone().setY(1.2));
          return { x: Phaser.Math.Clamp(s.x, 140, width - 140), y: s.y, dir: s.y > height / 2 ? 'up' : 'down' };
        },
      });
      // the chat button sits where the score would: the player chips move along
    }
    this.refreshHud();
  }

  private refreshHud(): void {
    const g = this.match;
    this.chips.forEach((c, i) => c.setText(String(g.walls[i])));
    const mine = this.me;
    this.wallBadge.setText(String(g.walls[mine]));
    const myTurn = this.phase === 'human';
    this.wallBtn.setAvailable(myTurn && g.walls[mine] > 0).setHeld(this.mode === 'wall');
    const aimOk = this.mode === 'wall' && this.aim !== null && this.verdict() === 'ok';
    this.rotBtn.setAvailable(myTurn && this.mode === 'wall');
    this.placeBtn.setAvailable(myTurn && aimOk);
    this.undoBtn?.setAvailable(myTurn && this.undoStack.length > 0);
    this.pathBtn.setHeld(this.showPath);
    // whose turn
    const p = g.turn, seat = g.sides[p];
    this.turnChip.setIcon(`wr-pawn-${seat}`, undefined, 30);
    let text = '';
    if (this.phase === 'over') text = '';
    else if (this.ctl[p] === 'me') text = t('yourTurn');
    else if (this.ctl[p] === 'cpu') text = t('cpuThinking', { name: this.names[p] });
    else text = t('theirTurn');
    this.turnChip.setText(text);
    this.turnChip.setVisible(text !== '');
    this.turnChip.setTextColor(SEAT_CSS[seat]);
    // the hint line
    let hint = '';
    if (myTurn) hint = this.mode === 'wall' ? t(this.touchUi ? 'hintWallTouch' : 'hintWall') : t(this.touchUi ? 'hintPawnTouch' : 'hintPawn');
    this.setHint(hint);
  }

  private setHint(s: string): void {
    this.hintS = s;
    this.hintT.setText(s).setVisible(s !== '');
  }

  private banner(text: string, color: string, hold = 1100): void {
    const b = this.bannerT;
    this.tweens.killTweensOf(b);
    b.setText(text).setColor(color).setScale(1);
    const fit = Math.min(1, (this.scale.width * 0.9) / Math.max(1, b.width));
    b.setScale(0.4 * fit).setAlpha(0);
    this.tweens.add({ targets: b, scale: fit, alpha: 1, duration: 320, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, alpha: 0, delay: hold, duration: 350 });
  }

  private showBubble(text: string | null): void {
    if (!text || !this.aim) { this.bubble.setVisible(false); return; }
    const m = wallMove(this.aim.x, this.aim.y, this.aim.o);
    const { pos } = this.view.wallPos(m);
    const s = this.view.screenOf(pos.setY(0.9));
    this.bubbleT.setText(text);
    const w = this.bubbleT.width + 28, h = 40;
    this.bubbleBg.clear().fillStyle(0x7a1a12, 0.92).fillRoundedRect(-w / 2, -h / 2, w, h, 16)
      .fillTriangle(-9, h / 2 - 1, 9, h / 2 - 1, 0, h / 2 + 10).lineStyle(2, 0xffffff, 0.6).strokeRoundedRect(-w / 2, -h / 2, w, h, 16);
    const { width } = this.scale;
    this.bubble.setPosition(Phaser.Math.Clamp(s.x, w / 2 + 8, width - w / 2 - 8), s.y - 44).setVisible(true);
  }

  // ================================================================ input

  private buildInput(): void {
    const kb = this.input.keyboard!;
    this.input.mouse?.disableContextMenu();
    const key = (names: string[], fn: () => void) => names.forEach((k) => kb.on(`keydown-${k}`, () => { if (!isModalOpen(this) && !this.isOver) fn(); }));
    key(['LEFT', 'A'], () => this.arrow(-1, 0));
    key(['RIGHT', 'D'], () => this.arrow(1, 0));
    key(['UP', 'W'], () => this.arrow(0, -1));
    key(['DOWN', 'S'], () => this.arrow(0, 1));
    key(['ENTER', 'SPACE'], () => this.confirm());
    key(['Q', 'TAB', 'X'], () => this.toggleMode());
    key(['R', 'K'], () => this.rotate());
    key(['Z'], () => this.undo());
    key(['H', 'J'], () => this.togglePath());
    kb.addCapture('TAB');
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.tap(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch || this.phase !== 'human' || isModalOpen(this)) return;
      this.hover(p.x, p.y);
    });
  }

  private myTurn(): boolean {
    return this.phase === 'human' && !this.isOver;
  }

  private tap(p: Phaser.Input.Pointer): void {
    if (isModalOpen(this) || this.isOver) return;
    const { width } = this.scale;
    for (const [b, fn] of this.buttons) if (b.contains(p.x, p.y)) { fn(); return; }
    if (!this.online && p.x > width - 120 && p.y < 120) return;      // the pause button
    if (this.chat && Math.hypot(p.x - this.chat.button.x, p.y - this.chat.button.y) < 50) return;
    if (!this.myTurn()) return;
    if (p.rightButtonDown()) { this.rotate(); return; }
    const at = this.view.pick(p.x, p.y, width, this.scale.height);
    if (!at) return;
    const sq = this.squareAt(at.bx, at.by);
    if (this.mode === 'pawn') {
      if (sq !== null && this.targets.includes(sq)) { this.cursor = sq; this.playPawn(sq); return; }
      // a tap on a groove (not on a square's middle) picks up a wall there
      if (this.match.walls[this.me] > 0 && this.nearGroove(at.bx, at.by)) {
        this.enterWall(this.anchorAt(at.bx, at.by));
        return;
      }
      if (sq !== null) this.sfx('tick', { volume: 0.3 });
      return;
    }
    const a = this.anchorAt(at.bx, at.by);
    if (p.wasTouch) {
      // touch: the first tap shows the wall, a tap on the same spot turns it; the place button sets it
      if (this.aim && this.aim.x === a.x && this.aim.y === a.y) this.rotate();
      else this.setAim(a);
      return;
    }
    // mouse: the wall follows the pointer; a click places it
    this.setAim(this.flipAim ? { ...a, o: (1 - a.o) as Orient } : a);
    this.confirm();
  }

  private hover(px: number, py: number): void {
    const at = this.view.pick(px, py, this.scale.width, this.scale.height);
    if (!at) return;
    if (this.mode === 'pawn') {
      const sq = this.squareAt(at.bx, at.by);
      if (sq !== null && this.targets.includes(sq) && sq !== this.cursor) { this.cursor = sq; this.view.setCursor(sq); }
      return;
    }
    const a = this.anchorAt(at.bx, at.by);
    if (this.aim && (a.x !== this.aim.x || a.y !== this.aim.y)) this.flipAim = false;
    const want = this.flipAim ? { ...a, o: (1 - a.o) as Orient } : a;
    if (!this.aim || want.x !== this.aim.x || want.y !== this.aim.y || want.o !== this.aim.o) this.setAim(want, true);
  }

  private squareAt(bx: number, by: number): number | null {
    const x = Math.round(bx), y = Math.round(by);
    if (x < 0 || y < 0 || x > G || y > G) return null;
    return sqOf(x, y);
  }

  /** True when a board point lies nearer a groove than a square's middle. */
  private nearGroove(bx: number, by: number): boolean {
    const fx = Math.abs(bx - Math.round(bx)), fy = Math.abs(by - Math.round(by));
    return Math.max(fx, fy) > 0.3;
  }

  /** The wall anchor nearest a board point, horizontal when the point is nearer a horizontal groove. */
  private anchorAt(bx: number, by: number): { x: number; y: number; o: Orient } {
    const x = Phaser.Math.Clamp(Math.floor(bx), 0, G - 1), y = Phaser.Math.Clamp(Math.floor(by), 0, G - 1);
    const dh = Math.abs(by - (y + 0.5)), dv = Math.abs(bx - (x + 0.5));
    return { x, y, o: dh <= dv ? 0 : 1 };
  }

  /** Arrow keys in screen terms (the guest's board is turned round). */
  private arrow(dx: number, dy: number): void {
    if (!this.myTurn()) return;
    if (this.view.flip) { dx = -dx; dy = -dy; }
    if (this.mode === 'pawn') {
      const next = this.stepCursor(this.cursor ?? this.match.pos[this.me], dx, dy) ?? this.stepCursor(this.match.pos[this.me], dx, dy);
      if (next !== null && next !== this.cursor) {
        this.cursor = next;
        this.view.setCursor(next);
        this.sfx('move', { volume: 0.35 });
      }
      return;
    }
    const a = this.aim ?? this.defaultAim();
    this.setAim({ x: Phaser.Math.Clamp(a.x + dx, 0, G - 1), y: Phaser.Math.Clamp(a.y + dy, 0, G - 1), o: a.o });
    this.sfx('move', { volume: 0.3 });
  }

  /** The legal target from `from` that lies best in direction (dx, dy), or null. */
  private stepCursor(from: number, dx: number, dy: number): number | null {
    let best: number | null = null, bs = Infinity;
    const fx = sqX(from), fy = sqY(from);
    for (const s of this.targets) {
      if (s === from) continue;
      const vx = sqX(s) - fx, vy = sqY(s) - fy;
      const along = vx * dx + vy * dy;
      if (along <= 0) continue;
      const score = along + Math.abs(vx * dy - vy * dx) * 1.5;
      if (score < bs) { bs = score; best = s; }
    }
    return best;
  }

  private toggleMode(): void {
    if (!this.myTurn()) return;
    if (this.mode === 'pawn') {
      if (this.match.walls[this.me] <= 0) { this.sfx('nope', { volume: 0.5 }); this.flashHint(t('whyNone')); return; }
      this.enterWall(this.aim ?? this.defaultAim());
    } else {
      this.mode = 'pawn';
      this.aim = null;
      this.view.setGhost(null);
      this.showBubble(null);
      this.showTargets();
      this.sfx('switch', { volume: 0.5 });
      this.refreshHud();
    }
  }

  private enterWall(a: { x: number; y: number; o: Orient }): void {
    this.mode = 'wall';
    this.view.setTargets([], 0);
    this.view.setCursor(null);
    this.sfx('switch', { volume: 0.5 });
    this.setAim(a);
  }

  /** A first aim for the keyboard: across the leading opponent's next step. */
  private defaultAim(): { x: number; y: number; o: Orient } {
    const g = this.match;
    let target = -1, best = Infinity;
    for (let i = 0; i < g.players; i++) if (i !== this.me && g.dist(i) < best) { best = g.dist(i); target = i; }
    const path = target >= 0 ? g.path(target) : [];
    if (path.length) {
      const a = g.pos[target], b = path[0];
      if (sqX(a) === sqX(b)) return { x: Phaser.Math.Clamp(sqX(a) - (sqX(a) > 3 ? 1 : 0), 0, G - 1), y: Math.min(sqY(a), sqY(b)), o: 0 };
      return { x: Math.min(sqX(a), sqX(b)), y: Phaser.Math.Clamp(sqY(a) - (sqY(a) > 3 ? 1 : 0), 0, G - 1), o: 1 };
    }
    return { x: 3, y: 3, o: 0 };
  }

  private setAim(a: { x: number; y: number; o: Orient }, quiet = false): void {
    this.aim = a;
    const v = this.verdict();
    this.view.setGhost(wallMove(a.x, a.y, a.o), v === 'ok');
    this.showBubble(v === 'ok' ? null : reason(v));
    if (!quiet) this.sfx('move', { volume: 0.25 });
    this.refreshHud();
  }

  private verdict(): WallVerdict {
    if (!this.aim) return 'bounds';
    return this.match.wallCheck(wallMove(this.aim.x, this.aim.y, this.aim.o), this.me);
  }

  private rotate(): void {
    if (!this.myTurn() || this.mode !== 'wall') return;
    const a = this.aim ?? this.defaultAim();
    this.flipAim = !this.flipAim;
    this.setAim({ ...a, o: (1 - a.o) as Orient }, true);
    this.sfx('rotate', { volume: 0.5 });
  }

  private confirm(): void {
    if (!this.myTurn()) return;
    if (this.mode === 'pawn') {
      if (this.cursor !== null && this.targets.includes(this.cursor)) this.playPawn(this.cursor);
      return;
    }
    if (!this.aim) return;
    const v = this.verdict();
    if (v !== 'ok') {
      this.sfx('nope', { volume: 0.55 });
      this.showBubble(reason(v));
      this.tweens.add({ targets: this.bubble, x: this.bubble.x + 8, duration: 50, yoyo: true, repeat: 2 });
      return;
    }
    this.local(wallMove(this.aim.x, this.aim.y, this.aim.o));
  }

  private playPawn(sq: number): void {
    if (!this.myTurn() || !this.targets.includes(sq)) return;
    this.local(sq);
  }

  private togglePath(): void {
    this.showPath = !this.showPath;
    this.sfx('chime', { volume: 0.45 });
    this.flashHint(t(this.showPath ? 'pathOn' : 'pathOff'));
    this.drawPath();
    this.refreshHud();
  }

  private drawPath(): void {
    if (!this.showPath || this.isOver) { this.view.setPath(null, 0); return; }
    this.view.setPath(this.match.path(this.me), this.match.sides[this.me]);
  }

  private flashHint(s: string): void {
    const h = this.hintT;
    this.tweens.killTweensOf(h);
    this.setHint(s);
    h.setAlpha(1).setScale(1.12);
    this.tweens.add({ targets: h, scale: 1, duration: 200, ease: 'Back.easeOut' });
    this.time.delayedCall(1400, () => { if (this.hintS === s) this.refreshHud(); });
  }

  // ================================================================ turns

  beginTurn(): void {
    if (this.isOver) return;
    const g = this.match;
    if (g.winner >= 0) { this.finish(); return; }
    if (g.drawn) { this.finishDraw(); return; }
    const p = g.turn;
    this.view.setTurn(p);
    this.mode = 'pawn';
    this.aim = null;
    this.flipAim = false;
    this.view.setGhost(null);
    this.showBubble(null);
    const who = this.ctl[p];
    const pass = g.mustPass();
    if (who === 'me') {
      this.phase = 'human';
      this.clock.start(true);
      this.showTargets();
      this.drawPath();
      this.refreshHud();
      if (g.ply > 0) this.sfx('turn', { volume: 0.45 });
      if (pass) {
        this.flashHint(t('noMoves'));
        this.time.delayedCall(900, () => { if (this.phase === 'human' && this.match.mustPass()) this.local(PASS); });
      }
      return;
    }
    this.view.setTargets([], 0);
    this.view.setCursor(null);
    this.drawPath();
    if (who === 'remote') {
      this.phase = 'remote';
      this.clock.start(false);
      this.refreshHud();
      this.drainInbox();
      return;
    }
    // a computer player: the search runs in a worker; a short pause makes it feel considered
    this.phase = 'cpu';
    this.refreshHud();
    const token = ++thinkToken;
    const t0 = this.time.now;
    const snap = g.snapshot();
    const level = isEasy() ? 'easy' : 'normal';
    const min = this.players === 4 ? AI_MIN_MS.four : AI_MIN_MS.duel;
    void think(snap, level, (g.ply + 1) * 7919, AI_BUDGET).then((m) => {
      if (token !== thinkToken) return;
      const wait = Math.max(0, min - (this.time.now - t0));
      this.time.delayedCall(wait, () => {
        if (token !== thinkToken || this.isOver || this.phase !== 'cpu') return;
        let move = m;
        if (!this.match.isLegal(move)) move = this.fallbackMove();
        this.apply(move);
      });
    });
  }

  /** Any legal move: the shortest-path step, else the first legal move, else a pass. */
  private fallbackMove(): Move {
    const g = this.match;
    const step = pathStep(g);
    if (g.isLegal(step)) return step;
    return g.legalMoves()[0] ?? PASS;
  }

  private showTargets(): void {
    const g = this.match;
    this.targets = g.pawnMoves(this.me);
    this.view.setTargets(this.targets, g.sides[this.me]);
    // the cursor starts on the shortest path's next square when it is a legal target
    const path = g.path(this.me);
    let best: number | null = this.targets[0] ?? null, bd = Infinity;
    for (const s of this.targets) { const d = g.dist(this.me, s); if (d < bd) { bd = d; best = s; } }
    if (path.length && this.targets.includes(path[0]) && g.dist(this.me, path[0]) <= bd) best = path[0];
    this.cursor = best;
    this.view.setCursor(this.touchUi ? null : best);
  }

  /** The local player's move: checked, sent to the opponent online, then played. */
  private local(m: Move): void {
    if (!this.myTurn() || !this.match.isLegal(m)) return;
    if (this.online) net.send('mv', { m, n: this.match.ply } satisfies MoveMsg);
    else this.undoStack.push({ ply: this.match.ply, score: this.score, bestRow: this.bestRow, walls: this.wallPts, moves: this.myMoves });
    if (m !== PASS) this.myMoves++;
    this.apply(m);
  }

  /** Online: my clock ran out, so my pawn takes a step along its shortest path. */
  private autoMove(): void {
    if (this.phase !== 'human') return;
    this.local(this.fallbackMove());
  }

  /** Plays a legal move for the player on turn and animates it. */
  apply(m: Move): void {
    const g = this.match;
    const p = g.turn;
    const from = g.pos[p];
    const before = g.pos.map((_, i) => g.dist(i));
    g.play(m);
    if (isWallMove(m)) this.placedBy.push(p);
    this.phase = 'anim';
    this.clock.hold();
    this.targets = [];
    this.view.setTargets([], 0);
    this.view.setCursor(null);
    this.view.setGhost(null);
    this.view.setPath(null, 0);
    this.showBubble(null);
    this.mode = 'pawn';
    this.aim = null;
    this.refreshHud();
    const next = () => this.time.delayedCall(140, () => { if (!this.isOver) this.beginTurn(); });
    if (m === PASS) {
      this.flashHint(t('passed', { name: this.names[p] }));
      this.time.delayedCall(700, next);
      return;
    }
    if (isWallMove(m)) {
      this.sfx('lift', { volume: 0.5 });
      this.view.placeWall(this, p, m, () => {
        const { pos } = this.view.wallPos(m);
        const s = this.view.screenOf(pos.setY(0.3));
        this.sfxAt('thud', s.x, { volume: 0.8 });
        this.sfxAt('rustle', s.x, { volume: 0.55 });
        burst(this, s.x, s.y, [0x58b14c, 0x8fdc6a, 0x2f7a32, 0xc9a26a], 14, 200);
        shake(this, 0.004, 120);
        if (p === this.me) this.scoreWall(p, before, s);
        this.refreshHud();
      }, next);
      return;
    }
    const kind = this.view.movePawn(this, p, from, m, () => {
      const s = this.view.screenOf(this.view.squarePos(m));
      this.sfxAt(kind === 'jump' ? 'land' : 'step', s.x, { volume: 0.55 });
      burst(this, s.x, s.y, [0xe9d6b0, 0xffffff], kind === 'jump' ? 10 : 5, kind === 'jump' ? 140 : 80);
      if (p === this.me) this.scoreProgress(m, s);
      if (this.match.winner < 0 && this.showPath) this.drawPath();
      next();
    });
    const s0 = this.view.screenOf(this.view.squarePos(from));
    if (kind === 'jump') {
      this.sfxAt('jump', s0.x, { volume: 0.55 });
      popup(this, s0.x, s0.y - 70, t('jump'), SEAT_CSS[g.sides[p]], 26);
    } else this.sfxAt('step', s0.x, { volume: 0.45 });
  }

  // ================================================================ scoring

  /** Rows (or columns) of progress from the start edge. */
  private rowOf(p: number, s: number): number {
    const seat = this.match.sides[p];
    return [G - sqY(s), sqX(s), sqY(s), G - sqX(s)][seat];
  }

  private scoreProgress(s: number, at: { x: number; y: number }): void {
    const r = this.rowOf(this.me, s);
    if (r <= this.bestRow) return;
    const pts = (r - this.bestRow) * SCORE.row;
    this.bestRow = r;
    if (this.online) { this.score += pts; return; }
    this.addScore(pts, at.x, at.y - 60);
  }

  private scoreWall(p: number, before: number[], at: { x: number; y: number }): void {
    const g = this.match;
    let gain = 0;
    for (let i = 0; i < g.players; i++) if (i !== p) gain = Math.max(gain, g.dist(i) - before[i]);
    if (gain < 1) return;
    const pts = Math.min(SCORE.wallCap, gain * SCORE.wallStep);
    this.wallPts += pts;
    this.sfx('coin', { volume: 0.5 });
    if (this.online) { this.score += pts; popup(this, at.x, at.y - 50, t('niceWall', { n: pts }), '#b8ff9a', 26); return; }
    this.addScore(pts);
    popup(this, at.x, at.y - 50, t('niceWall', { n: pts }), '#b8ff9a', 26);
  }

  // ================================================================ undo (solo)

  undo(): void {
    if (this.online || !this.myTurn() || !this.undoStack.length) {
      if (!this.online && this.myTurn()) this.sfx('nope', { volume: 0.4 });
      return;
    }
    const rec = this.undoStack.pop()!;
    const g = this.match;
    this.phase = 'anim';
    while (g.ply > rec.ply) {
      const st = g.last()!;
      g.undo();
      if (st.m === PASS) continue;
      if (isWallMove(st.m)) { this.placedBy.pop(); this.view.liftWall(this, st.p, st.m); }
      else this.view.slidePawn(this, st.p, st.from);
    }
    this.setScore(rec.score);
    this.bestRow = rec.bestRow;
    this.wallPts = rec.walls;
    this.myMoves = rec.moves;
    this.undos++;
    this.sfx('undo', { volume: 0.6 });
    this.flashHint(`${t('undone')} · ${t('undoPenalty', { n: SCORE.undo })}`);
    this.view.setTargets([], 0);
    this.view.setGhost(null);
    this.showBubble(null);
    this.refreshHud();
    this.time.delayedCall(440, () => { if (!this.isOver) this.beginTurn(); });
  }

  // ================================================================ the end

  private finish(): void {
    const g = this.match;
    const w = g.winner;
    this.phase = 'over';
    thinkToken++;
    this.clock.hold();
    this.view.setTurn(-1);
    this.view.setPath(null, 0);
    this.refreshHud();
    const mine = w === this.me;
    const winner = this.view.pawns[w];
    const ws = this.view.screenOf(winner.root.position.clone().setY(0.6));
    const seatCols = [SEAT_COLORS[g.sides[w]], 0xffffff, 0xffe27a, 0x8fdc6a];
    winner.play('emote-yes', 0.15, 1);
    this.tweens.add({ targets: winner, lift: 0.5, duration: 260, yoyo: true, repeat: 3, ease: 'Sine.easeOut', delay: 300 });
    this.view.pawns.forEach((pw, i) => { if (i !== w) this.time.delayedCall(400 + i * 120, () => pw.play('sit', 0.3)); });
    burst(this, ws.x, ws.y, seatCols, 40, 420);
    this.time.delayedCall(300, () => burst(this, ws.x, ws.y - 40, seatCols, 30, 320));
    let title: string | undefined;
    if (mine) {
      this.sfx('fanfare', { exact: true, volume: 0.8 });
      flash(this, 0xfff6c8, 160);
      this.banner(t('youWin'), '#fff6c8', 2000);
      this.winBonus(ws);
      title = this.online ? t('youWin') : undefined;
    } else {
      this.sfx('gentle', { exact: true, volume: 0.7 });
      this.banner(t('reached', { name: this.names[w] }), SEAT_CSS[g.sides[w]], 2000);
      title = this.online ? t('youLose') : t('loseTitle', { name: this.names[w] });
    }
    if (this.online) this.setScore(this.score);
    this.endGame({ win: mine, title, board: this.online ? undefined : this.board, delay: 2600 });
  }

  /** The win bonus: the win, the walls left, the speed, less any undos. */
  private winBonus(at: { x: number; y: number }): void {
    const kind = this.board;
    const base = SCORE.win[kind];
    const walls = this.match.walls[this.me] * SCORE.wallLeft[kind];
    const speed = Math.max(0, SCORE.speedPar - this.myMoves) * SCORE.speedPer;
    const penalty = Math.min(base + walls + speed, this.undos * SCORE.undo);
    const lines: Array<[string, number]> = [[t('bonusWin', { n: base }), base]];
    if (walls) lines.push([t('bonusWalls', { n: walls }), walls]);
    if (speed) lines.push([t('bonusSpeed', { n: speed }), speed]);
    if (penalty) lines.push([t('undoPenalty', { n: penalty }), -penalty]);
    const total = base + walls + speed - penalty;
    if (this.online) this.score += total;
    else this.addScore(total);
    const { width } = this.scale;
    lines.forEach(([s, v], i) => this.time.delayedCall(500 + i * 380, () => {
      popup(this, Phaser.Math.Clamp(at.x, 200, width - 200), at.y - 40 - i * 4, s, v < 0 ? '#ffb0a0' : '#fff6c8', 30);
      this.sfx('coin', { volume: 0.45 });
    }));
  }

  private finishDraw(): void {
    this.phase = 'over';
    thinkToken++;
    this.clock.hold();
    this.view.setTurn(-1);
    this.refreshHud();
    this.banner(t('moveLimit'), '#fff6c8', 2000);
    this.sfx('gentle', { exact: true, volume: 0.6 });
    this.endGame({ win: false, title: t('draw'), draw: true, board: this.online ? undefined : this.board, delay: 2200 });
  }

  // ================================================================ online

  private setupOnline(): void {
    net.onScene(this, 'mv', (d: MoveMsg) => {
      if (!d || typeof d.m !== 'number' || typeof d.n !== 'number') return;
      this.inbox.push(d);
      this.drainInbox();
    });
    // the host's game is the reference: a guest that falls out of step asks for the position
    net.onScene(this, 'sq', () => { if (net.isHost) this.sendSync(); });
    net.onScene(this, 'sy', (d: SyncMsg) => { if (!net.isHost && d?.snap) this.loadSync(d); });
  }

  private drainInbox(): void {
    while (this.phase === 'remote' && !this.isOver && this.inbox.length) {
      const d = this.inbox.shift()!;
      if (d.n < this.match.ply) continue;                 // already played
      if (d.n > this.match.ply || !this.match.isLegal(d.m)) {
        // out of step: the host sends its position; the guest asks for it
        if (net.isHost) this.sendSync(); else this.askSync();
        return;
      }
      this.apply(d.m);
    }
  }

  private askSync(): void {
    if (this.time.now - this.syncAsked < 1500) return;
    this.syncAsked = this.time.now;
    net.send('sq');
  }

  private sendSync(): void {
    net.send('sy', { snap: this.match.snapshot(), by: this.placedBy } satisfies SyncMsg);
  }

  private loadSync(d: SyncMsg): void {
    if (this.isOver) return;
    this.inbox = [];
    this.stage(d.snap, d.by);
  }

  // ================================================================ test hooks (finale recipe, store art)

  /** Puts the round in a given position at once and starts the turn of the player to move. */
  stage(snap: Snapshot, by?: number[]): void {
    thinkToken++;
    this.tweens.killAll();
    this.match = Game.from(snap);
    this.placedBy = by ?? this.match.placed.map((_, i) => i % this.match.players);
    this.undoStack = [];
    this.view.pawns.forEach((pw) => { pw.lift = 0; pw.play('idle', 0); });
    this.view.syncTo(this.match.pos, this.match.placed, this.placedBy, this.match.walls);
    this.bestRow = Math.max(this.bestRow, this.rowOf(this.me, this.match.pos[this.me]));
    this.phase = 'anim';
    this.refreshHud();
    this.beginTurn();
  }

  updateGame(_time: number, delta: number): void {
    this.clock.update(delta);
    const dt = delta / 1000;
    const g = this.match;
    this.view.update(dt, g.sides.map((_, i) => !this.isOver && g.dist(i) <= 2));
    // the mover's chip glows
    this.glowT += dt;
    this.glow.clear();
    const chip = this.chips[g.turn];
    if (chip && this.phase !== 'over' && this.phase !== 'intro') {
      const a = 0.55 + Math.sin(this.glowT * 5) * 0.3;
      const w = chip.chipWidth + 8, h = 52;
      const x = chip.left - 4;
      this.glow.lineStyle(4, SEAT_COLORS[g.sides[g.turn]], a).strokeRoundedRect(x, chip.y - h / 2, w, h, 24);
    }
    if (this.bubble.visible && this.aim) this.showBubble(this.bubbleT.text);
  }
}

/** Decor round the board (Nature Kit, scaled to the board's squares). */
const DECOR: Array<{ key: string; x: number; z: number; s: number; r: number }> = [
  { key: 'tree_default', x: -10.5, z: -9, s: 3.2, r: 0.4 },
  { key: 'tree_oak', x: 11, z: -8.5, s: 3.4, r: 1.2 },
  { key: 'tree_fat', x: -12.5, z: 1.5, s: 3.0, r: 2.1 },
  { key: 'tree_default', x: 12.8, z: 2.5, s: 3.0, r: 2.8 },
  { key: 'tree_oak', x: -3, z: -13, s: 3.6, r: 0.9 },
  { key: 'tree_fat', x: 5, z: -12.5, s: 3.0, r: 2.4 },
  { key: 'plant_bushdetailed', x: -7.2, z: 6.4, s: 2.2, r: 0.2 },
  { key: 'plant_bushdetailed', x: 7.4, z: 6.8, s: 2.0, r: 1.4 },
  { key: 'plant_bushdetailed', x: -7.6, z: -6.6, s: 1.8, r: 2.2 },
  { key: 'flower_reda', x: -6.6, z: 2.4, s: 2.6, r: 0.3 },
  { key: 'flower_yellowa', x: 6.8, z: -2.6, s: 2.6, r: 1.1 },
  { key: 'flower_purplea', x: 6.6, z: 3.8, s: 2.6, r: 2.0 },
  { key: 'flower_yellowa', x: -6.5, z: -3.2, s: 2.4, r: 0.6 },
  { key: 'mushroom_redgroup', x: 7.8, z: -6.4, s: 2.4, r: 0.3 },
  { key: 'rock_smalla', x: -6.9, z: 8.6, s: 2.4, r: 1.0 },
  { key: 'stone_largea', x: 9.2, z: 8.8, s: 1.8, r: 0.5 },
].map((d) => ({ ...d, key: 'nk:' + d.key }));

function reason(v: WallVerdict): string {
  switch (v) {
    case 'overlap': return t('whyOverlap');
    case 'cross': return t('whyCross');
    case 'block': return t('whyBlock');
    case 'none': return t('whyNone');
    default: return t('whyBounds');
  }
}

function clip(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

void SIDES; void MAX_PLIES; void wallOf;
