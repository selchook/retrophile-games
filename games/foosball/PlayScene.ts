import Phaser from 'phaser';
import {
  ArcadeScene, t, net, isEasy, upper, hudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_MARGIN, hudRightEdge, TouchFace, txt,
  showKeyHelp, refreshKeyHelp, quickChat, isModalOpen, type HudChip, type QuickChat,
} from '@core';
import { World3D, THREE } from '@core/three';
import { Sim, type Pad, type Team, type SimEvent, HW, HL, KICK_MAX } from './sim';
import { FoosAI, type AiSkill } from './ai';
import { TableView, TEAM_COLORS, TEAM_CSS, lightRoom, roomEnvironment } from './view3d';
import { makeSounds } from './sounds';
import { camView, setCamView, type CamView } from './camera';
import { GRANDSTANDER } from '@core/fonts/grandstander';

// ---------------------------------------------------------------- rules and tuning
export const WIN_GOALS = 5;
const MAX_LEVEL = 5;
const SERVE_T = 1.15;            // the ball drops in, then rolls toward the team that conceded
const FIRST_SERVE_T = 1.9;
const GOAL_T = 2.3;              // the goal celebration before the next serve
const FINISH_T = 2.1;            // the last goal plays out before the result screen
const KEY_SPEED = 8.5;           // keyboard slide speed (table units/s)
const KEY_ACCEL = 40;
const TAP_HOLD = 0.07;           // a tap holds the kick this long (a flick)
const CAM_GLIDE = 0.7;           // seconds a camera switch takes to glide to the other view
/**
 * Normal and Easy (practice). The CPU's skill runs 0 (level 1) to `ramp` (level 5): Easy tops
 * out at 0.45, reads the ball 35% later, lines up with 50% more error and slides at 85% speed.
 */
const TUNING = {
  normal: { ramp: 1, react: 1, noise: 1, speed: 1 },
  easy: { ramp: 0.45, react: 1.35, noise: 1.5, speed: 0.85 },
};
// Points (solo)
const GOAL_PTS = 100, LEVEL_PTS = 25, LONG_PTS = 50, SAVE_PTS = 15, MAX_SAVES = 10;
const WIN_PTS = 500, MARGIN_PTS = 100;
// Online
const SEND_MS = 50;              // ~20 messages a second each way

type Phase = 'serve' | 'live' | 'goal' | 'over';
const PHASES: Phase[] = ['serve', 'live', 'goal', 'over'];

/** Host → guest state (host table coordinates, ×100 integers). */
interface Snap { b: number[]; o: number[]; p: number; h: number; g: number[]; ph: number; c: number; s: number }
/** Guest → host input. */
interface Input { o: number[]; p: number; h: number }

export class PlayScene extends ArcadeScene {
  world!: World3D;
  view!: TableView;
  sim!: Sim;
  ai!: FoosAI;
  tune = TUNING.normal;
  /** My team (0 solo and host, 1 the online guest) and the other one. */
  me: Team = 0;
  op: Team = 1;
  goals = [0, 0];
  level = 1;
  phase: Phase = 'serve';
  phaseT = 0;
  private serveTeam: Team = 0;
  private first = true;
  private saves = 0;
  private saveCool = 0;
  private finished = false;
  // input (my own screen's frame: + is right on my screen behind the goal, up on my screen in the TV view)
  private localTx = 0;
  private keyV = 0;
  private holdKey = false;
  private holdTouch = false;
  private tapT = 0;
  private shiftQ = 0;
  private dragId = -1;
  private dragX0 = 0;
  private dragY0 = 0;
  private dragTx0 = 0;
  private dragAt = 0;
  private dragMoved = false;
  private kickId = -1;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private touchUi = false;
  private kickBtn: TouchFace | null = null;
  private swapBtn: TouchFace | null = null;
  private camBtn: TouchFace | null = null;
  private chargeG!: Phaser.GameObjects.Graphics;
  /** The touch slide track from a (the rods at one end, localTx -HW) to b (the other end). */
  private track: { g: Phaser.GameObjects.Graphics; ax: number; ay: number; bx: number; by: number } | null = null;
  // HUD
  private board!: HudChip;
  private nameMe!: Phaser.GameObjects.Text;
  private nameOp!: Phaser.GameObjects.Text;
  private numMe!: Phaser.GameObjects.Text;
  private numOp!: Phaser.GameObjects.Text;
  private pips!: Phaser.GameObjects.Graphics;
  private levelChip: HudChip | null = null;
  private bannerT!: Phaser.GameObjects.Text;
  private subT!: Phaser.GameObjects.Text;
  private rodT!: Phaser.GameObjects.Text;
  // camera
  private camShake = 0;
  private camPush = 0;
  private camPushDir = 0;
  private camLook = new THREE.Vector3();
  /** The camera view (camera.ts): behind my goal or the TV camera on the long side. */
  cam: CamView = 'goal';
  /** The TV camera's slow pan along the table (z), following the ball. */
  private camPan = 0;
  /** The TV camera's rise (0 to 1) while the ball is on the near side, under the front wall and rods. */
  private camNear = 0;
  /** A switch of view glides from the old pose: 1 → 0 over CAM_GLIDE. */
  private camGlide = 0;
  private camFromPos = new THREE.Vector3();
  private camFromLook = new THREE.Vector3();
  private camLookAt = new THREE.Vector3();
  private camPos = new THREE.Vector3();
  private camAim = new THREE.Vector3();
  /**
   * Test hook: the framing instead of the orientation's. Behind the goal [height, distance, look
   * height, look z]; TV [height, distance from the middle (x), look height, look x].
   */
  camTune: number[] | null = null;
  private rollSnd: Phaser.Sound.BaseSound | null = null;
  private sndT: Record<string, number> = {};
  // online
  online = false;
  host = true;
  private sendT = 0;
  private remote: Pad = { tx: 0, hold: false };
  private remoteRelease: number | undefined;
  private lat = 0.05;
  private pingT = 0;
  private corr = { x: 0, z: 0 };
  private localKickAt = -1e9;
  private chat: QuickChat | null = null;

  createGame(): void {
    makeSounds(this.game);
    this.online = net.active;
    this.host = !this.online || net.isHost;
    this.me = this.online && !this.host ? 1 : 0;
    this.op = this.me === 0 ? 1 : 0;
    this.useHud = !this.online;
    this.tune = isEasy() ? TUNING.easy : TUNING.normal;
    this.goals = [0, 0];
    this.level = 1;
    this.phase = 'serve';
    this.phaseT = 0;
    this.first = true;
    this.saves = 0; this.saveCool = 0;
    this.finished = false;
    this.localTx = 0; this.keyV = 0; this.holdKey = false; this.holdTouch = false; this.tapT = 0; this.shiftQ = 0;
    this.dragId = -1; this.kickId = -1; this.dragMoved = false;
    this.camShake = 0; this.camPush = 0; this.camPushDir = 0; this.camPan = 0; this.camNear = 0; this.camGlide = 0;
    this.cam = camView();
    this.sndT = {};
    this.sendT = 0; this.remote = { tx: 0, hold: false }; this.remoteRelease = undefined; this.lat = 0.05; this.pingT = 0;
    this.corr = { x: 0, z: 0 }; this.localKickAt = -1e9; this.chat = null;
    this.kickBtn = null; this.swapBtn = null; this.camBtn = null; this.track = null; this.levelChip = null;

    // the world
    this.world = new World3D(this, { fov: 40, near: 0.5, far: 140, background: 0xf6dfbb, fog: { color: 0xf6dfbb, near: 40, far: 95 } });
    lightRoom(this.world);
    roomEnvironment(this.world);
    this.sim = new Sim();
    this.sim.authority = this.host;
    this.view = new TableView(this.world, this.sim);
    this.ai = new FoosAI(1);
    if (this.online) {
      // the other player's rods go where their own game says
      this.sim.teams[this.op].remote = true;
    }
    this.camLook.set(0, 0, 0);

    this.buildHud();
    this.buildInput();
    if (this.online) this.setupOnline();
    this.rollSnd = this.cache.audio.exists('roll') ? this.sound.add('roll', { loop: true, volume: 0 }) : null;
    this.rollSnd?.play();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.rollSnd?.stop(); this.rollSnd?.destroy(); this.rollSnd = null; });

    // the first serve: online it goes to the round's starter's team, solo to the player
    if (this.host) this.serve(this.online && net.starter === 1 ? 1 : 0);
    else { this.phase = 'serve'; this.phaseT = FIRST_SERVE_T; this.sim.serveAt(0, 0); this.view.drop = 3; }
    this.placeCamera(0, true);
    showKeyHelp(this);
  }

  // ================================================================ HUD
  private buildHud(): void {
    const { width, height } = this.scale;
    const land = width > height;
    const peer = this.online ? upper((net.peerName || t('opponent')).slice(0, 10)) : t('cpu');
    // the scoreboard: my team on the left in its colour, first-to-5 pips under the numbers
    const W2 = land ? 400 : 380;
    this.pips = this.add.graphics();
    const style = (size: number, color: string) => ({ fontFamily: `"${GRANDSTANDER}", "Fredoka", sans-serif`, fontSize: `${size}px`, color, fontStyle: 'normal', stroke: '#1a1208', strokeThickness: 4 });
    this.nameMe = this.add.text(-W2 / 2 + 8, -14, t('you'), style(20, TEAM_CSS[this.me])).setOrigin(0, 0.5);
    this.nameOp = this.add.text(W2 / 2 - 8, -14, peer, style(20, TEAM_CSS[this.op])).setOrigin(1, 0.5);
    this.numMe = this.add.text(-34, 2, '0', style(40, '#ffffff')).setOrigin(0.5);
    this.numOp = this.add.text(34, 2, '0', style(40, '#ffffff')).setOrigin(0.5);
    const dash = this.add.text(0, 0, ':', style(32, '#ffffff')).setOrigin(0.5);
    const box = this.add.container(0, 0, [this.pips, this.nameMe, this.nameOp, this.numMe, this.numOp, dash]).setData('chipWidth', W2);
    this.board = hudChip(this, width / 2, HUD_ROW_Y + 8, { align: 'center', height: 78, minWidth: W2 + 24, items: [box] });
    this.drawPips();
    if (!this.online) {
      // the CPU's level: beside the scoreboard in landscape, under the score in portrait
      if (land) this.levelChip = hudChip(this, hudRightEdge(this), HUD_ROW_Y, { align: 'right', label: t('cpu'), text: '1' });
      else this.levelChip = hudChip(this, HUD_MARGIN, HUD_ROW2_Y + 18, { label: t('cpu'), text: t('lvl', { n: 1 }) });
      this.levelChip.setText(land ? t('lvl', { n: this.level }) : t('lvl', { n: this.level }));
    }
    const by = land ? height * 0.3 : height * 0.3;
    this.bannerT = txt(this, width / 2, by, '', { title: true, size: 84, color: '#ffd23f' }).setDepth(9400).setAlpha(0).setScrollFactor(0);
    (this.bannerT as Phaser.GameObjects.Text).setStroke('#2a1606', 12);
    this.subT = txt(this, width / 2, by + 70, '', { title: true, size: 30, color: '#ffffff' }).setDepth(9400).setAlpha(0).setScrollFactor(0);
    (this.subT as Phaser.GameObjects.Text).setStroke('#2a1606', 7);
    this.rodT = txt(this, width / 2, height - (land ? 120 : 330), '', { title: true, size: 28, color: '#fff2a8' }).setDepth(9400).setAlpha(0).setScrollFactor(0);
    (this.rodT as Phaser.GameObjects.Text).setStroke('#2a1606', 6);
    this.chargeG = this.add.graphics().setDepth(9450).setScrollFactor(0);
    if (this.online) {
      this.chat = quickChat(this, {
        button: { x: HUD_MARGIN + 38, y: HUD_ROW_Y + 8 },
        seatAnchor: (seat) => {
          const mine = seat === net.playerIndex;
          return mine ? { x: land ? 220 : 200, y: height - (land ? 170 : 380), dir: 'up' } : { x: width / 2, y: HUD_ROW_Y + 70, dir: 'down' };
        },
      });
    }
  }

  private drawPips(): void {
    const g = this.pips;
    g.clear();
    for (let i = 0; i < WIN_GOALS; i++) {
      const dot = (x: number, on: boolean, col: number) => {
        g.fillStyle(on ? col : 0xffffff, on ? 1 : 0.22).fillCircle(x, 22, 6);
        if (on) g.fillStyle(0xffffff, 0.6).fillCircle(x - 2, 20, 2);
      };
      dot(-150 + i * 17, i < this.goals[this.me], TEAM_COLORS[this.me]);
      dot(150 - i * 17, i < this.goals[this.op], TEAM_COLORS[this.op]);
    }
  }

  private refreshBoard(flip: Team | -1 = -1): void {
    this.numMe.setText(String(this.goals[this.me]));
    this.numOp.setText(String(this.goals[this.op]));
    this.drawPips();
    if (flip >= 0) {
      const n = flip === this.me ? this.numMe : this.numOp;
      this.tweens.killTweensOf(n);
      n.setScale(1.9);
      this.tweens.add({ targets: n, scale: 1, duration: 520, ease: 'Bounce.easeOut' });
    }
    if (this.levelChip) this.levelChip.setText(t('lvl', { n: this.level }));
  }

  private banner(text: string, color: string, sub = '', hold = 900): void {
    const b = this.bannerT, s = this.subT;
    this.tweens.killTweensOf([b, s]);
    b.setText(text).setColor(color).setScale(1);
    // long lines shrink to fit the screen (portrait is only 720 wide)
    const fit = Math.min(1, (this.scale.width * 0.9) / Math.max(1, b.width));
    b.setScale(0.3 * fit).setAlpha(0).setAngle(-5);
    this.tweens.add({ targets: b, scale: fit, alpha: 1, angle: 0, duration: 340, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, alpha: 0, scale: 1.15 * fit, delay: hold, duration: 260 });
    s.setText(sub).setAlpha(0).setScale(0.6);
    if (sub) {
      this.tweens.add({ targets: s, alpha: 1, scale: 1, delay: 120, duration: 260, ease: 'Back.easeOut' });
      this.tweens.add({ targets: s, alpha: 0, delay: hold + 120, duration: 260 });
    }
  }

  /** A short call-out over a point on the table. */
  private callout(p: THREE.Vector3, text: string, color: string): void {
    const s = this.world.toScreen(p);
    const { width } = this.scale;
    const x = Phaser.Math.Clamp(s.x, 180, width - 180);
    const c = txt(this, x, s.y - 40, text, { title: true, size: 30, color }).setDepth(9420).setScrollFactor(0).setScale(0.3);
    (c as Phaser.GameObjects.Text).setStroke('#2a1606', 6);
    this.tweens.add({ targets: c, scale: 1, duration: 240, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, y: c.y - 60, alpha: 0, delay: 800, duration: 380, ease: 'Quad.easeIn', onComplete: () => c.destroy() });
  }

  // ================================================================ input
  private buildInput(): void {
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,SPACE,Z,ENTER') as Record<string, Phaser.Input.Keyboard.Key>;
    const shift = (d: number) => { if (!isModalOpen(this)) this.shiftQ += d; };
    // switching rods: ↑/↓ behind the goal (the table runs up the screen), ←/→ in the TV view
    // (the table runs across it); + is the rod in front, toward the other goal
    const rodKey = (tv: boolean, d: number) => () => { if ((this.cam === 'tv') === tv) shift(d); };
    for (const k of ['UP', 'W']) kb.on(`keydown-${k}`, rodKey(false, 1));
    for (const k of ['DOWN', 'S']) kb.on(`keydown-${k}`, rodKey(false, -1));
    for (const k of ['RIGHT', 'D']) kb.on(`keydown-${k}`, rodKey(true, 1));
    for (const k of ['LEFT', 'A']) kb.on(`keydown-${k}`, rodKey(true, -1));
    kb.on('keydown-C', () => { if (!isModalOpen(this) && !this.isOver) this.switchCam(); });

    const { width, height } = this.scale;
    const land = width > height;
    this.touchUi = !!this.sys.game.device.input.touch;
    // the camera view, on every device (a click on desktops, as C): under the pause button
    this.camBtn = new TouchFace(this, width - 58, land ? 168 : 178, { icon: 'camera', radius: 40, depth: 9300 });
    if (this.touchUi) {
      const kx = land ? width - 110 : width - 108, ky = land ? height - 112 : height - 130;
      this.kickBtn = new TouchFace(this, kx, ky, { icon: 'kick', radius: land ? 74 : 80, depth: 9300 });
      this.swapBtn = new TouchFace(this, land ? kx - 150 : kx - 6, land ? ky + 34 : ky - 158, { icon: 'swap', radius: 50, depth: 9300 });
      // the slide track: where the thumb drags, with a knob where the men stand (laid out per view)
      this.track = { g: this.add.graphics().setDepth(9200).setScrollFactor(0), ax: 0, ay: 0, bx: 0, by: 0 };
      this.layoutTrack();
    }
    this.input.addPointer(2);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.pointerDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id === this.dragId && p.isDown) {
        const { width: w, height: h } = this.scale;
        const lnd = w > h;
        // behind the goal the rods run across the screen: a sideways drag; in the TV view up and down
        const tv = this.cam === 'tv';
        const d = tv ? this.dragY0 - p.y : p.x - this.dragX0;
        const k = tv ? (HW * 2) / (h * (lnd ? 0.6 : 0.42)) : (HW * 2) / (w * (lnd ? 0.42 : 0.62));
        this.localTx = Phaser.Math.Clamp(this.dragTx0 + d * k, -HW, HW);
        if (Math.abs(d) > 16) this.dragMoved = true;
      }
    });
    const up = (p: Phaser.Input.Pointer) => {
      if (p.id === this.kickId) { this.kickId = -1; this.holdTouch = false; this.kickBtn?.setHeld(false); }
      if (p.id === this.dragId) {
        // a quick tap on the table kicks
        if (!this.dragMoved && this.time.now - this.dragAt < 280) this.tapT = TAP_HOLD;
        this.dragId = -1;
      }
    };
    this.input.on('pointerup', up);
    this.input.on('pointerupoutside', up);
  }

  /**
   * The slide track: along the bottom behind the goal (a sideways slide, left to right); in the
   * TV view upright at the bottom left (an up-and-down slide, bottom to top).
   */
  private layoutTrack(): void {
    if (!this.track) return;
    const { width, height } = this.scale;
    const land = width > height;
    const at = (ax: number, ay: number, bx: number, by: number) => Object.assign(this.track!, { ax, ay, bx, by });
    if (this.cam === 'tv') {
      if (land) at(62, height - 90, 62, height - 380);
      else at(66, height - 100, 66, height - 430);
    } else if (land) at(70, height - 70, 560, height - 70);
    else at(60, height - 92, 470, height - 92);
  }

  /** C or the camera button: the other view, gliding there; the rods stay where they are. */
  switchCam(): void {
    const next: CamView = this.cam === 'tv' ? 'goal' : 'tv';
    this.cam = next;
    setCamView(next);
    // localTx is in screen terms, and the TV view turns the table a quarter: the same rod
    // position reads the other way round (see readPad)
    this.localTx = -this.localTx;
    this.keyV = 0;
    this.dragId = -1;
    this.camFromPos.copy(this.world.camera.position);
    this.camFromLook.copy(this.camLookAt);
    this.camGlide = 1;
    this.layoutTrack();
    this.sfx('switch', { volume: 0.4 });
    this.flashLabel(t('camName_' + next));
    // the first-play key hint, if still up: its slide and rod keys follow the view
    refreshKeyHelp(this);
    if (this.camBtn) {
      this.camBtn.setHeld(true);
      this.time.delayedCall(140, () => this.camBtn?.setHeld(false));
    }
  }

  private pointerDown(p: Phaser.Input.Pointer): void {
    if (isModalOpen(this) || this.isOver) return;
    const { width } = this.scale;
    if (!this.online && p.x > width - 120 && p.y < 120) return;   // the pause button
    if (this.chat && Math.hypot(p.x - this.chat.button.x, p.y - this.chat.button.y) < 50) return;
    if (this.kickBtn?.contains(p.x, p.y)) {
      this.kickId = p.id; this.holdTouch = true; this.kickBtn.setHeld(true);
      return;
    }
    if (this.camBtn?.contains(p.x, p.y)) {
      this.switchCam();
      return;
    }
    if (this.swapBtn?.contains(p.x, p.y)) {
      this.shiftQ += 1;
      this.swapBtn.setHeld(true);
      this.time.delayedCall(120, () => this.swapBtn?.setHeld(false));
      return;
    }
    if (p.y < HUD_ROW_Y + 60) return;
    if (this.dragId < 0) {
      this.dragId = p.id; this.dragX0 = p.x; this.dragY0 = p.y; this.dragTx0 = this.localTx; this.dragAt = this.time.now; this.dragMoved = false;
    }
  }

  /** This frame's input for my team, in table coordinates. */
  private readPad(dt: number): Pad {
    const k = this.keys;
    const modal = isModalOpen(this);
    // behind the goal ←/→ slide (+ right); in the TV view ↑/↓ (+ up)
    const pos = this.cam === 'tv' ? k.UP.isDown || k.W.isDown : k.RIGHT.isDown || k.D.isDown;
    const neg = this.cam === 'tv' ? k.DOWN.isDown || k.S.isDown : k.LEFT.isDown || k.A.isDown;
    const dir = modal ? 0 : (pos ? 1 : 0) - (neg ? 1 : 0);
    if (dir) {
      this.keyV = Phaser.Math.Clamp(this.keyV + dir * KEY_ACCEL * dt, -KEY_SPEED, KEY_SPEED);
      if (Math.sign(this.keyV) !== dir) this.keyV = dir * 2;
    } else this.keyV = 0;
    this.localTx = Phaser.Math.Clamp(this.localTx + this.keyV * dt, -HW, HW);
    this.holdKey = !modal && (k.SPACE.isDown || k.Z.isDown || k.ENTER.isDown);
    if (this.tapT > 0) this.tapT -= dt;
    const hold = this.holdKey || this.holdTouch || this.tapT > 0;
    const shift = this.shiftQ;
    this.shiftQ = 0;
    // to table x: behind goal 0 screen right is +x (the guest looks the other way); the TV camera
    // stands on the +x side for team 0, so up on the screen is -x (the guest's on the -x side)
    const sign = (this.me === 0 ? 1 : -1) * (this.cam === 'tv' ? -1 : 1);
    return { tx: this.localTx * sign, hold, shift: shift ? Math.sign(shift) : 0 };
  }

  private drawTouch(): void {
    const g = this.chargeG;
    g.clear();
    const c = this.sim.active(this.me).map((r) => this.sim.rod(this.me, r)).find((r) => r.state === 'charge');
    if (this.kickBtn) {
      if (c) {
        const r = this.kickBtn.radius + 9;
        g.lineStyle(9, 0xffd23f, 1).beginPath().arc(this.kickBtn.x, this.kickBtn.y, r, -Math.PI / 2, -Math.PI / 2 + c.charge * Math.PI * 2).strokePath();
      }
    } else if (c) {
      // keyboard: a small power bar under the table
      const { width, height } = this.scale;
      const w = 220, x = width / 2 - w / 2, y = height - 46;
      g.fillStyle(0x1a1208, 0.55).fillRoundedRect(x - 4, y - 4, w + 8, 20, 10);
      g.fillStyle(0xffd23f, 1).fillRoundedRect(x, y, Math.max(12, w * c.charge), 12, 6);
    }
    if (this.track) {
      const { g: tg, ax, ay, bx, by } = this.track;
      tg.clear();
      const l = Math.min(ax, bx) - 24, tp = Math.min(ay, by) - 22;
      const w = Math.abs(bx - ax) + 48, h = Math.abs(by - ay) + 44;
      tg.fillStyle(0x1a1208, 0.35).fillRoundedRect(l, tp, w, h, 22);
      tg.lineStyle(2, 0xffffff, 0.45).strokeRoundedRect(l, tp, w, h, 22);
      for (let i = 0; i <= 6; i++) tg.fillStyle(0xffffff, 0.35).fillCircle(ax + ((bx - ax) * i) / 6, ay + ((by - ay) * i) / 6, 3);
      const f = (this.localTx + HW) / (HW * 2);
      const kx = ax + (bx - ax) * f, ky = ay + (by - ay) * f;
      tg.fillStyle(TEAM_COLORS[this.me], 1).fillCircle(kx, ky, 17);
      tg.lineStyle(3, 0xffffff, 0.95).strokeCircle(kx, ky, 17);
      // the two ways the knob goes
      const ux = (bx - ax) / Math.hypot(bx - ax, by - ay), uy = (by - ay) / Math.hypot(bx - ax, by - ay);
      tg.fillStyle(0xffffff, 0.9);
      for (const s of [-1, 1]) {
        const tx = kx + ux * 30 * s, ty = ky + uy * 30 * s, bxx = kx + ux * 22 * s, byy = ky + uy * 22 * s;
        tg.fillTriangle(tx, ty, bxx - uy * 7, byy + ux * 7, bxx + uy * 7, byy - ux * 7);
      }
    }
  }

  // ================================================================ flow
  /** Puts the ball on the centre spot; it drops in and rolls toward `to` (solo and host). */
  private serve(to: Team): void {
    this.phase = 'serve';
    this.phaseT = this.first ? FIRST_SERVE_T : SERVE_T;
    this.serveTeam = to;
    this.sim.serveAt(0, 0);
    this.view.drop = 3;
    this.sfx('whistle', { volume: 0.45 });
    if (this.first) this.banner(t('firstToWin'), '#ffd23f', '', 1100);
    else if (this.goals[0] === WIN_GOALS - 1 || this.goals[1] === WIN_GOALS - 1) this.banner(t('matchPoint'), '#ffd23f', '', 700);
    this.first = false;
    if (this.online) this.sendSnap();
  }

  private goLive(): void {
    this.phase = 'live';
    const s = this.serveTeam === 0 ? 1 : -1;
    // toward the serving team's midfield rod, a little to one side
    this.sim.release((Math.random() - 0.5) * 1.1, s * (1.3 + Math.random() * 0.4));
    if (this.online) this.sendSnap();
  }

  /** A goal on the host (solo too). `team` scored. */
  private scored(team: Team, speed: number): void {
    this.goals[team]++;
    this.phase = 'goal';
    this.phaseT = GOAL_T;
    if (!this.online && team === this.me) {
      let pts = GOAL_PTS + LEVEL_PTS * (this.level - 1);
      const bonus = Math.min(50, Math.max(0, Math.round((speed - 9) * 6)));
      const long = this.sim.lastTeam === this.me && this.sim.lastRole <= 1;
      const at = new THREE.Vector3(this.sim.ball.x, 0.5, -HL + 1.2);
      if (long) { pts += LONG_PTS; this.time.delayedCall(450, () => this.callout(at, t('long', { n: LONG_PTS }), '#ffd23f')); }
      else if (bonus >= 15) { pts += bonus; this.time.delayedCall(450, () => this.callout(at, t('power', { n: bonus }), '#ff9a3c')); }
      else pts += bonus;
      this.addScore(pts);
    }
    if (!this.online) {
      const prev = this.level;
      this.level = Phaser.Math.Clamp(1 + this.goals[this.me] + Math.floor(this.goals[this.op] / 2), 1, MAX_LEVEL);
      if (this.level > prev) this.time.delayedCall(GOAL_T * 1000 - 300, () => { if (!this.isOver && !this.finished) this.callout(new THREE.Vector3(0, 1, -2), t('aiUp', { n: this.level }), '#9fd0ff'); });
    } else this.setScore(this.goals[this.me]);
    this.goalFx(team);
    if (this.online) this.sendSnap();
    if (this.goals[team] >= WIN_GOALS) this.finish();
  }

  /** The celebration, on every screen. */
  private goalFx(team: Team): void {
    const mine = team === this.me;
    const defending: Team = team === 0 ? 1 : 0;
    this.view.goal(defending, team);
    this.refreshBoard(team);
    this.camShake = 0.35;
    this.camPush = 1;
    this.camPushDir = defending === 0 ? 1 : -1;
    if (mine) {
      this.banner(t('goal'), '#ffd23f', '', 1100);
      this.sfx('goal', { volume: 0.7, exact: true });
      this.sfx('cheer', { volume: 0.75 });
      this.sfx('applause', { volume: 0.55 });
    } else {
      const name = this.online ? upper((net.peerName || t('opponent')).slice(0, 10)) : '';
      this.banner(this.online ? t('theyScoreName', { name }) : t('theyScore'), TEAM_CSS[team], '', 1000);
      this.sfx('concede', { volume: 0.5, exact: true });
      this.sfx('applause', { volume: 0.35 });
    }
    this.sfx('net', { volume: 0.6 });
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    const win = this.goals[this.me] >= WIN_GOALS;
    if (!this.online && win) this.addScore(WIN_PTS + MARGIN_PTS * (WIN_GOALS - this.goals[this.op]));
    this.time.delayedCall(700, () => {
      if (win) { this.view.celebrate(this.me); this.sfx('fanfare', { volume: 0.6, exact: true }); this.sfx('cheer', { volume: 0.8 }); }
      else this.sfx('lose', { volume: 0.5, exact: true });
      this.banner(win ? t('winMatch') : t('loseMatch'), win ? '#7dff9a' : '#ffffff', '', 1300);
    });
    this.time.delayedCall(FINISH_T * 1000, () => {
      if (this.isOver) return;
      this.phase = 'over';
      const title = this.online ? (win ? t('youWin') : t('youLose')) : win ? undefined : t('loseMatch');
      this.endGame({ win, title, delay: 500 });
    });
  }

  // ================================================================ the CPU
  /** The CPU's skill now (0 at level 1 … `ramp` at level 5) and what it does with it. */
  aiSkill(): AiSkill {
    const s = ((this.level - 1) / (MAX_LEVEL - 1)) * this.tune.ramp;
    return {
      skill: s,
      react: (0.24 - 0.13 * s) * this.tune.react,
      noise: (0.5 - 0.4 * s) * this.tune.noise,
      speed: (0.55 + 0.42 * s) * this.tune.speed,
      power: 0.1 + 0.6 * s,
      aim: 0.15 + 0.65 * s,
    };
  }

  // ================================================================ the frame
  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    const pad = this.readPad(dt);
    const pads: [Pad, Pad] = [{ tx: 0, hold: false }, { tx: 0, hold: false }];
    pads[this.me] = pad;
    if (!this.online) {
      const sk = this.aiSkill();
      this.sim.teams[this.op].speed = sk.speed;
      pads[this.op] = this.ai.update(this.sim, dt, sk);
    } else {
      pads[this.op] = { ...this.remote, release: this.remoteRelease };
      this.remoteRelease = undefined;
    }
    const prevPrimary = this.sim.teams[this.me].primary;
    const wasHold = this.sim.teams[this.me].prevHold;
    this.sim.step(dt, pads);
    if (pad.shift) this.showRod(true);
    else if (this.sim.teams[this.me].primary !== prevPrimary && this.sim.teams[this.me].manual) this.showRod(false);
    // a kick released here: tell the other screen at once
    if (this.online && wasHold && !pad.hold) {
      const c = Math.max(0, ...this.sim.active(this.me).map((r) => this.sim.rod(this.me, r).charge));
      net.send('k', { c: Math.round(c * 100) });
      this.localKickAt = this.time.now;
    }
    for (const e of this.sim.events) this.onEvent(e);
    if (this.host) this.hostPhase(dt);
    else this.guestPhase(dt);
    if (this.online) this.netTick();
    this.saveCool -= dt;
    this.view.update(this.sim, dt, { steer: this.me === 0 ? [true, false] : [false, true] });
    this.placeCamera(dt);
    this.drawTouch();
    // the ball's rumble follows its speed
    if (this.rollSnd) {
      const sp = Math.hypot(this.sim.ball.vx, this.sim.ball.vz);
      const v = this.sim.held || this.phase === 'over' ? 0 : Math.min(0.55, sp / 14);
      (this.rollSnd as Phaser.Sound.WebAudioSound).setVolume?.(v);
    }
  }

  private hostPhase(dt: number): void {
    this.phaseT -= dt;
    if (this.phase === 'serve') {
      this.dropBall();
      if (this.phaseT <= 0) this.goLive();
    } else if (this.phase === 'goal' && this.phaseT <= 0 && !this.finished) {
      this.serve(this.serveTeamAfterGoal);
    }
  }

  /** The team that conceded the last goal serves. */
  private get serveTeamAfterGoal(): Team {
    return this.sim.ball.z > 0 ? 0 : 1;
  }

  /** The serve: the ball falls onto the centre spot and bounces. */
  private dropBall(): void {
    const total = this.phaseT;
    const k = Math.max(0, total);
    // fall for the first part, then two little bounces
    const fall = Math.max(0, k - 0.45) / 0.45;
    if (k > 0.45) this.view.drop = 3 * Math.min(1, fall) ** 2;
    else {
      const b = (0.45 - k) / 0.45;
      this.view.drop = Math.abs(Math.sin(b * Math.PI * 2)) * 0.35 * (1 - b);
    }
    if (k <= 0.45 && !this.sndT.drop) { this.sndT.drop = 1; this.sfx('drop', { volume: 0.5 }); }
    if (k > 0.45) this.sndT.drop = 0;
  }

  private showRod(manual: boolean): void {
    const p = this.sim.teams[this.me].primary;
    if (manual) this.sfx('switch', { volume: 0.4 });
    this.flashLabel(t('rod_' + p));
  }

  /** A short label over the bottom of the table (the rod switched to, the camera view). */
  private flashLabel(text: string): void {
    const r = this.rodT;
    this.tweens.killTweensOf(r);
    r.setText(text).setAlpha(1).setScale(0.7);
    this.tweens.add({ targets: r, scale: 1, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({ targets: r, alpha: 0, delay: 650, duration: 300 });
  }

  // ================================================================ events → sound and juice
  private onEvent(e: SimEvent): void {
    const now = this.time.now;
    const ready = (key: string, ms: number) => { if ((this.sndT[key] ?? 0) > now) return false; this.sndT[key] = now + ms; return true; };
    const sx = (x: number, z: number) => this.world.toScreen(new THREE.Vector3(x, 0, z)).x;
    switch (e.type) {
      case 'kick': {
        if (e.team === this.me) this.localKickAt = now;
        const hard = e.speed > 13;
        this.sfxAt(hard ? 'kickHard' : 'kick', sx(e.x, e.z), { volume: 0.45 + 0.45 * (e.speed / KICK_MAX) });
        this.view.ring(e.x, e.z, hard ? 0xffd23f : 0xffffff, 0.7 + e.pow);
        if (hard) { this.view.bounce(e.pow); this.camShake = Math.max(this.camShake, 0.08 + e.pow * 0.08); }
        break;
      }
      case 'block':
        if (ready('block', 60)) this.sfxAt('block', sx(e.x, e.z), { volume: Math.min(0.7, 0.2 + e.speed / 20) });
        if (!this.online && e.team === this.me && e.toward && e.role <= 1 && e.speed > 7 && this.saveCool <= 0 && this.sim.live && this.saves < MAX_SAVES) {
          this.saves++;
          this.saveCool = 1;
          this.addScore(SAVE_PTS);
          this.callout(new THREE.Vector3(e.x, 0.5, e.z), t('save', { n: SAVE_PTS }), '#7dff9a');
          this.view.ring(e.x, e.z, 0x7dff9a, 1.2);
        }
        break;
      case 'wall':
        if (ready('wall', 70)) this.sfxAt('wall', sx(e.x, e.z), { volume: Math.min(0.6, 0.15 + e.speed / 25) });
        break;
      case 'post':
        if (ready('post', 120)) this.sfxAt('post', sx(e.x, e.z), { volume: 0.6 });
        this.camShake = Math.max(this.camShake, 0.1);
        break;
      case 'stop':
        if (e.team === this.me && ready('stop', 140)) this.sfx('stop', { volume: 0.25 });
        break;
      case 'nudge':
        this.sfx('nudge', { volume: 0.5 });
        this.camShake = Math.max(this.camShake, 0.18);
        this.banner(t('nudge'), '#ffffff', '', 600);
        break;
      case 'stall':
        if (this.host && this.phase === 'live') {
          this.banner(t('reserve'), '#ffffff', '', 600);
          this.serve(this.sim.ball.z > 0 ? 0 : 1);
        }
        break;
      case 'goal':
        if (this.host && this.phase === 'live') this.scored(e.team, e.speed);
        break;
    }
  }

  // ================================================================ camera
  /**
   * Behind the goal: behind my own goal, tilted down the table, steeper in portrait so the table
   * runs up the screen. TV: on the long side of the table (my handles' side, so my goal is on the
   * left), raised and angled down like a broadcast camera, panning calmly along the table with the
   * ball (landscape shows the whole table and pans a little; portrait frames the half around the
   * ball). A switch glides from one pose to the other.
   */
  private placeCamera(dt: number, snap = false): void {
    const { width, height } = this.scale;
    const land = width > height;
    const tv = this.cam === 'tv';
    const side = this.me === 0 ? 1 : -1;
    const cam = this.world.camera;
    const b = this.sim.ball;
    const fx = Phaser.Math.Clamp(b.x, -HW, HW) * 0.06, fz = Phaser.Math.Clamp(b.z, -HL, HL) * 0.03;
    const k = snap ? 1 : Math.min(1, dt * 3);
    this.camLook.x += (fx - this.camLook.x) * k;
    this.camLook.z += (fz - this.camLook.z) * k;
    this.camShake = Math.max(0, this.camShake - dt * 0.9);
    this.camPush = Math.max(0, this.camPush - dt * 1.6);
    const sh = this.camShake * this.camShake * 2.2;
    const push = Math.sin(this.camPush * Math.PI) * 0.7 * this.camPushDir;
    const jx = (Math.random() - 0.5) * sh, jy = (Math.random() - 0.5) * sh;
    const pos = this.camPos, look = this.camAim;
    let lift: number;
    if (!tv) {
      const [py, pz, ly, lz] = this.camTune ?? (land ? [13, 14.5, -1.6, -0.6] : [21, 11.5, -0.5, -0.9]);
      pos.set(this.camLook.x * 3 + jx, py + jy, side * pz + this.camLook.z + push * 0.6);
      look.set(this.camLook.x, ly, side * lz + this.camLook.z + push);
      // portrait: the table a little high, leaving room for the thumbs at the bottom
      lift = 0.045;
    } else {
      // the pan: slow and eased (no sudden swings); a little in landscape, where the whole table shows,
      // more in portrait, where the goal at the far end of the ball's half comes into view
      const [panK, panMax] = land ? [0.1, 0.7] : [0.3, 1.6];
      const want = Phaser.Math.Clamp(Phaser.Math.Clamp(b.z, -HL, HL) * panK, -panMax, panMax);
      this.camPan += (want - this.camPan) * (snap ? 1 : Math.min(1, dt * 1.1));
      const [py, px, ly, lx] = this.camTune ?? (land ? [12.5, 11, -1.2, -0.8] : [24, 17, -0.6, -0.5]);
      // the near side: a ball rolling toward the camera's own touchline would hide under the front
      // wall and the handles, so the camera rises and looks a little further down, eased in over
      // the near half (none while the ball is in the far half)
      const nearWant = Phaser.Math.Clamp((side * Phaser.Math.Clamp(b.x, -HW, HW)) / HW, 0, 1);
      const nk = nearWant > this.camNear ? 1.6 : 0.9;
      this.camNear += (nearWant - this.camNear) * (snap ? 1 : Math.min(1, dt * nk));
      const ne = Phaser.Math.Easing.Sine.InOut(this.camNear);
      const [riseY, backX, lookX] = land ? [5, 1.2, 1.6] : [6, 1.5, 1.8];
      // across the table the camera only leans a touch toward the ball (the rods' slide shows plainly)
      pos.set(side * (px + ne * backX) + jx, py + ne * riseY + jy, this.camPan + push * 0.35);
      look.set(side * (lx + ne * lookX) + this.camLook.x * 0.5, ly, this.camPan + push * 0.6);
      lift = 0.06;
    }
    if (this.camGlide > 0) {
      this.camGlide = snap ? 0 : Math.max(0, this.camGlide - dt / CAM_GLIDE);
      const e = Phaser.Math.Easing.Sine.InOut(1 - this.camGlide);
      pos.lerpVectors(this.camFromPos, pos, e);
      look.lerpVectors(this.camFromLook, look, e);
    }
    cam.position.copy(pos);
    cam.lookAt(look);
    this.camLookAt.copy(look);
    if (!land) cam.setViewOffset(1000, 1000 / cam.aspect, 0, 1000 / cam.aspect * lift, 1000, 1000 / cam.aspect);
  }

  // ================================================================ online two-player
  // The host runs the ball, the goals and the serves; the guest steers its own rods locally,
  // sends where they are ~20 times a second and every kick at once, and predicts the ball between
  // the host's snapshots, easing toward the host's truth. Both play on the same table in the host's
  // coordinates; the guest's camera stands behind the other goal, so each sees their own at the bottom.
  private setupOnline(): void {
    if (this.host) {
      net.onScene(this, 'in', (d: Input) => {
        if (!d?.o) return;
        const c = this.sim.teams[this.op];
        for (let i = 0; i < 4; i++) c.remoteOff[i] = d.o[i] / 100;
        c.remotePrimary = Phaser.Math.Clamp(d.p | 0, 0, 3);
        this.remote.hold = !!d.h;
      });
      net.onScene(this, 'pi', (d: unknown) => net.send('po', d));
    } else {
      net.onScene(this, 'st', (d: Snap) => this.applySnap(d));
      net.onScene(this, 'po', (d: { t: number }) => {
        const rtt = (this.time.now - d.t) / 1000;
        if (rtt >= 0 && rtt < 1) this.lat = Phaser.Math.Linear(this.lat, rtt / 2, 0.5);
      });
    }
    // the other player let go of a kick: their rods swing on this screen too
    net.onScene(this, 'k', (d: { c: number }) => {
      this.remoteRelease = Phaser.Math.Clamp((d?.c ?? 0) / 100, 0, 1);
      this.remote.hold = false;
    });
  }

  private netTick(): void {
    const now = this.time.now;
    if (now - this.sendT >= SEND_MS) {
      this.sendT = now - Math.min(SEND_MS, now - this.sendT - SEND_MS);
      if (this.host) this.sendSnap();
      else {
        const c = this.sim.teams[this.me];
        const o = [0, 1, 2, 3].map((r) => Math.round(this.sim.rod(this.me, r).off * 100));
        net.send('in', { o, p: c.primary, h: c.prevHold ? 1 : 0 } satisfies Input);
      }
    }
    if (!this.host && now >= this.pingT) { this.pingT = now + 1000; net.send('pi', { t: Math.round(now) }); }
  }

  private sendSnap(): void {
    const r = (v: number) => Math.round(v * 100), b = this.sim.ball;
    const c = this.sim.teams[this.me];
    net.send('st', {
      b: [r(b.x), r(b.z), r(b.vx), r(b.vz)],
      o: [0, 1, 2, 3].map((i) => r(this.sim.rod(this.me, i).off)),
      p: c.primary, h: c.prevHold ? 1 : 0,
      g: [this.goals[0], this.goals[1]],
      ph: PHASES.indexOf(this.phase), c: Math.max(0, Math.round(this.phaseT * 1000)), s: this.serveTeam,
    } satisfies Snap);
  }

  /** Guest: local timers between snapshots (the serve drop, the ball easing to the host's). */
  private guestPhase(dt: number): void {
    this.phaseT -= dt;
    if (this.phase === 'serve') this.dropBall();
    if (this.phase === 'live') {
      const k = Math.min(1, dt * 10);
      this.sim.ball.x += this.corr.x * k; this.sim.ball.z += this.corr.z * k;
      this.corr.x -= this.corr.x * k; this.corr.z -= this.corr.z * k;
    }
  }

  /** Guest: a snapshot from the host. */
  private applySnap(d: Snap): void {
    if (this.isOver || !d?.b || !d.o || !d.g) return;
    const host = this.sim.teams[this.op];
    for (let i = 0; i < 4; i++) host.remoteOff[i] = d.o[i] / 100;
    host.remotePrimary = Phaser.Math.Clamp(d.p | 0, 0, 3);
    this.remote.hold = !!d.h;
    // goals
    if (d.g[0] !== this.goals[0] || d.g[1] !== this.goals[1]) {
      const team: Team = d.g[0] > this.goals[0] ? 0 : 1;
      this.goals = [d.g[0], d.g[1]];
      this.setScore(this.goals[this.me]);
      this.goalFx(team);
      if (this.goals[0] >= WIN_GOALS || this.goals[1] >= WIN_GOALS) this.finish();
    }
    const ph = PHASES[d.ph] ?? 'live';
    const b = this.sim.ball;
    const bx = d.b[0] / 100, bz = d.b[1] / 100, vx = d.b[2] / 100, vz = d.b[3] / 100;
    if (ph === 'serve') {
      if (this.phase !== 'serve') {
        this.phase = 'serve';
        this.sim.serveAt(0, 0);
        this.view.drop = 3;
        this.sfx('whistle', { volume: 0.45 });
        if (this.goals[0] === WIN_GOALS - 1 || this.goals[1] === WIN_GOALS - 1) this.banner(t('matchPoint'), '#ffd23f', '', 700);
        else if (this.goals[0] + this.goals[1] === 0) this.banner(t('firstToWin'), '#ffd23f', '', 1100);
      }
      this.phaseT = Math.max(0, d.c / 1000 - this.lat);
      this.serveTeam = d.s === 1 ? 1 : 0;
      return;
    }
    if (ph === 'live' && this.phase !== 'live') {
      this.phase = 'live';
      this.view.drop = 0;
      this.sim.release(vx, vz);
      b.x = bx; b.z = bz;
      this.corr.x = this.corr.z = 0;
      return;
    }
    if (ph === 'goal' || ph === 'over') {
      this.phase = ph;
      this.sim.live = false;
      this.view.drop = 0;
      // the ball rolls on into the net: follow the host closely
      b.x = bx; b.z = bz; b.vx = vx; b.vz = vz; this.corr.x = this.corr.z = 0;
      return;
    }
    // live: where the ball is on the host now (the snapshot moved on by the latency)
    let tx = bx + vx * this.lat, tz = bz + vz * this.lat;
    tx = Phaser.Math.Clamp(tx, -HW, HW);
    // a kick of ours the host has not seen yet: keep our prediction a moment
    const keep = 140 + this.lat * 2000;
    if (this.time.now - this.localKickAt < keep && (b.vx * vx + b.vz * vz) < 0) return;
    b.vx = vx; b.vz = vz;
    const ex = tx - b.x, ez = tz - b.z;
    if (Math.hypot(ex, ez) > 1.1 || Math.abs(b.z) > HL) { b.x = tx; b.z = tz; this.corr.x = this.corr.z = 0; }
    else { this.corr.x = ex; this.corr.z = ez; }
  }
}
