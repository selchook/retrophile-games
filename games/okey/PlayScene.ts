import Phaser from 'phaser';
import {
  ArcadeScene, burst, flash, shake, net, t, currentGame, themeCard, GlyphText, fitWidth, labelWidth,
  quickChat, isModalOpen, openPlayerCard, isPlayerCardOpen, portraitKey, avatar, lifetimeRows, recordMatch,
  playerCharacter, peerCharacter, otherCharacters, isCharacterId, isEasy, hudChip, HudChip, showKeyHelp,
  TouchFace, playSfx, type QuickChat, type CharacterId, type TouchIcon,
} from '@core';
import {
  analyse, botDiscard, deal, faceOf, findFinish, makeTiles, rng, winKind, BOT_EASY, BOT_NORMAL,
  type BotSkill, type Finish, type Tile, type WinKind,
} from './logic';
import { TILE_H, TILE_W, tileKey } from './art';
import {
  W, SLOT, SLOTS, ROW_Y, RACK_X0, PILE, IND, MID, SEAT_POS, CORNER, SEAT_COL, SEAT_HEX, BOT_DELAY,
  arc, botDraw, botThrow, cornerTiles, drawCentre, drawCornerFrames, drawFelt, seatFan, slotPos, sortedIds,
} from './table';
import { NETWORK_REASONS, readRack, readView, sameEntry, type RefEntry, type RefRack, type RefView, type RefWin } from './referee-view';
import {
  ST, PANEL_KEY, PANEL, BANNER, ROW, KEY_RED, RACK_KEY_R, GAIN_GLYPHS,
  FmtText, Line, TileKey, label, pill, sizePill, rowKey, crownKey, botTagKey, discKey, hudName, rowName, hudShort, plateShort,
  matchTitle, prebakeOkey, type LabelObj,
} from './screens';

// ---------- layout (landscape 1280 × 720): the table's own in table.ts ----------
const AVATAR = 78;
/**
 * The rack's icon keys (round touch faces, screens.ts) between the turn hint and the rack: their row
 * and places. THROW and FINISH never show together, so they share the place right of the sort keys.
 */
const KEY_Y = 472;
const KEY_X = { runs: 480, pairs: 580, play: 760 };
const HUD_Y = 36;
/**
 * A tile dropped this far past the middle of a row's first or last slot (in slots) goes to that end
 * of the row: the row's tiles make room for it.
 */
const EDGE = 0.2;
/** Widest the turn hint may be: the discard piles on the left and right sit at its height. */
const HINT_MAX = 640;
/** HUD chips in turn order from me: me, right, top, left (play passes to the right). */
const CHIP_W = 162;
const CHIP_X = [640 - 78 - 8 - CHIP_W * 1.5, 640 - 78 - CHIP_W / 2, 640 + 78 + CHIP_W / 2, 640 + 78 + 8 + CHIP_W * 1.5];
const PILL = { x: CHIP_X[0] - CHIP_W / 2 - 12, w: (CHIP_X[3] - CHIP_X[0]) + CHIP_W + 24 };
/** Hands per match: solo and rooms; an online table plays its settings' number (5 or 11). */
const HANDS_PER_MATCH = 5;
/**
 * Online: a human's turn (a table's settings say 15, 30 or 60 s); when it runs out their own game
 * plays the turn for them.
 */
const TURN_MS = 30000;
/** The host plays the automatic move this long after the turn ran out, if the player's game did not (a throttled tab). */
const GRACE_MS = 5000;
/** Solo: after this share of the turn (22 s of 30) a bot may ask the player to hurry. */
const SLOW_FRAC = 0.73;
/**
 * Server referee (protocol 2.10): the pause between two moves of other seats as the log plays out
 * (the server plays the bots at once), between my own, and while catching up with a long backlog.
 */
const REF_STEP_MS = 480;
const REF_STEP_MINE_MS = 160;
const REF_STEP_FAST_MS = 90;
/** Server referee: how long a hand's result stays up at least before the next hand replaces it. */
const REF_HOLD_MS = 2800;
/** Server referee: the platform's grace past a turn's clock before an overdue turn may be claimed. */
const REF_GRACE_MS = 5000;
/** Server referee: past the grace, the next player's game claims a turn the platform page did not. */
const REF_CLAIM_EXTRA_MS = 4000;
/**
 * Server referee: this device's clock minus the server's, estimated as the smallest gap seen
 * between a turn's start on the server and its arrival here (kept across rounds).
 */
let refClockOffset: number | null = null;

/**
 * One move. `n` is its place in the hand's log, `h` the hand. `x` marks a move the host played on
 * someone else's behalf: 1 = the automatic move of a player whose game missed the clock, 2 = a bot
 * standing in for a player who left. The current host's `x` moves win over a late move of the
 * player for the same place in the log, so every screen keeps the same game.
 */
type Act = { s: number; a: 'draw' | 'take' | 'discard' | 'finish'; id?: number; n: number; h?: number; x?: 1 | 2 };
type Phase = 'draw' | 'discard' | 'over';

/** A table that a re-joining player receives from the host (set by the menu, read by Play). */
export let pendingSync: SyncData | null = null;
export function setPendingSync(s: SyncData | null): void { pendingSync = s; }
export interface SyncData {
  seat: number; base: number; hand: number; startDealer: number; scores: number[]; log: Act[]; stats?: SeatStats[];
  /** Seats the host plays for absent players, and those handed back when the current turn ends. */
  away?: number[]; back?: number[];
}

interface Seat { name: string; bot: boolean; character: CharacterId | null; portrait: string }
interface SeatStats { won: number; okey: number; pairs: number; streak: number }
interface SeatUi {
  avatar: Phaser.GameObjects.Container;
  /** "BOT · disconnected" under a player whose seat a bot plays meanwhile. */
  note: Phaser.GameObjects.Container;
  name: LabelObj | null;
  /** The number of tiles in the seat's hand, on an ivory disc. */
  count: GlyphText;
  countBg: Phaser.GameObjects.Image;
  backs: Phaser.GameObjects.Container;
}
interface Chip { name: LabelObj; pts: GlyphText; badge: Phaser.GameObjects.Image }

const newStats = (): SeatStats[] => [0, 1, 2, 3].map(() => ({ won: 0, okey: 0, pairs: 0, streak: 0 }));

export class PlayScene extends ArcadeScene {
  protected useHud = false;
  private tiles: Tile[] = [];
  private seats: Seat[] = [];
  private me = 0;
  private base = 0;
  private hand = 0;
  private startDealer = 0;
  private scores = [0, 0, 0, 0];
  private stats: SeatStats[] = newStats();
  private handStart: { scores: number[]; stats: SeatStats[] } = { scores: [0, 0, 0, 0], stats: newStats() };
  private lastGain = [0, 0, 0, 0];
  // the current hand
  private hands: number[][] = [];
  private pile: number[] = [];
  private discards: number[][] = [[], [], [], []];
  private indicator = 0;
  private okey = { color: 0, num: 1 };
  private dealer = 0;
  private turn = 0;
  private phase: Phase = 'draw';
  private log: Act[] = [];
  /** Players who left: the host's game plays their seats with the bot AI meanwhile. */
  private away = new Set<number>();
  /** Players who came back while their seat was on turn: they take it again when that turn ends. */
  private back = new Set<number>();
  private handsPerMatch = HANDS_PER_MATCH;
  private turnMs = TURN_MS;
  /** Whether this game acted as the host the last time it looked (to notice a hand-over). */
  private wasHost = false;
  private syncAsked = 0;
  private replaying = false;
  /** The host started the automatic move of my turn (my game missed the clock): the rest of the turn is theirs. */
  private yielded = false;
  /** The NEXT HAND button or the "the host starts…" line on the hand panel. */
  private panelCtl: Phaser.GameObjects.GameObject[] = [];
  private panelOpen = false;
  private botTimer: Phaser.Time.TimerEvent | null = null;
  private rand: () => number = Math.random;
  private easy = false;
  private turnSeat = -1;
  private turnStarted = 0;
  private autoAt = 0;
  private lastTick = 0;
  private slowSaid = false;
  private endToken = 0;
  private finCache: { key: string; fin: Finish | null } = { key: '', fin: null };
  // my rack: slot index → tile id
  private rack: (number | null)[] = [];
  private sprites = new Map<number, Phaser.GameObjects.Image>();
  private selected: number | null = null;
  private drag: { id: number; dx: number; dy: number; moved: boolean } | null = null;
  /** A tile being pulled from the middle ('draw') or the left pile ('take') towards my rack. */
  private pull: { kind: 'draw' | 'take'; ghost: Phaser.GameObjects.Image; home: { x: number; y: number }; dx: number; dy: number; moved: boolean } | null = null;
  /** Where a pulled tile was dropped: the draw that follows lands it in that slot. */
  private dropAt: { slot: number; x: number; y: number } | null = null;
  private dropMark!: Phaser.GameObjects.Graphics;
  // table furniture
  private pileImg!: Phaser.GameObjects.Image;
  private pileText!: HudChip;
  private pileLine!: FmtText;
  private indImg!: Phaser.GameObjects.Image;
  private cornerImgs: (Phaser.GameObjects.Image | null)[] = [null, null, null, null];
  private cornerUnder: (Phaser.GameObjects.Image | null)[] = [null, null, null, null];
  private seatUi: SeatUi[] = [];
  private chips: Chip[] = [];
  private hudG!: Phaser.GameObjects.Graphics;
  private fxG!: Phaser.GameObjects.Graphics;
  private handText!: FmtText;
  /** The turn hint (its `text` is read by the test benches) on a maple-rimmed groove. */
  private hint!: Line;
  private hintBg!: Phaser.GameObjects.NineSlice | Phaser.GameObjects.Image;
  private rackGlow!: Phaser.GameObjects.Graphics;
  private sortRunsBtn!: TouchFace;
  private sortPairsBtn!: TouchFace;
  private discardBtn!: TouchFace;
  private finishBtn!: TouchFace;
  private overlay: Phaser.GameObjects.GameObject[] = [];
  private chat!: QuickChat;
  // ---- server referee (protocol 2.10): the platform deals, keeps the racks and plays the bots ----
  /** This round is an online table refereed by the platform's server: the game only draws its state. */
  private ref = false;
  /** Changes with every round, so answers and timers of an earlier round are dropped. */
  private refRound = 0;
  /** A hand from the referee is on the table (false while waiting for the deal). */
  private refDealt = false;
  /** A finished match was the latest state when the round began: wait for the next one. */
  private refAwaitNew = false;
  /** The screen shows the referee's latest log (no moves left to play out). */
  private refLive = false;
  /** The latest view the screen was brought in line with. */
  private refView: RefView | null = null;
  private refTimer: Phaser.Time.TimerEvent | null = null;
  /** An act of mine is on its way to the referee. */
  private refBusy = false;
  /** The referee's revision after my last accepted move: no new move until the screen shows it. */
  private refAwaitRev = 0;
  /** The revision of the referee's view the screen last settled on. */
  private refShownRev = 0;
  /** My throw shown before the referee confirmed it: its place in the log and its rack slot. */
  private refOpt: { n: number; id: number; slot: number } | null = null;
  /** Where I dropped a tile I drew; the draw lands it there once the referee answers. */
  private refDrop: { slot: number; x: number; y: number } | null = null;
  /** Since when the view and my rack have had different revisions (they arrive separately). */
  private refApartSince = 0;
  private refHoldUntil = 0;
  private refStartTries = 0;
  private refTurnKey = -1;
  private refClaimed = -1;
  /** The last word shown about a refused act (read by the referee bench). */
  private refToast = '';
  /** The tile of a refused throw goes back to this slot. */
  private refBack: { id: number; slot: number } | null = null;

  createGame(): void {
    this.tiles = makeTiles();
    this.easy = isEasy();
    drawFelt(this);

    // seats: the platform's table (protocol 2.3), a two-player room, or me and three bots
    const mine = playerCharacter();
    if (net.isTable) {
      this.me = net.playerIndex;
      this.seats = net.seats.map((s, i) => ({
        name: s.name, bot: s.bot,
        character: i === this.me ? (isCharacterId(s.character) ? s.character : mine) : isCharacterId(s.character) ? s.character : null,
        portrait: '',
      }));
      this.base = net.seed || 1;
    } else if (net.active) {
      this.me = net.seat;
      const peer = { name: net.peerName || t('opponent'), bot: false, character: peerCharacter(), portrait: '' };
      const self = { name: t('you'), bot: false, character: mine, portrait: '' };
      this.seats = net.seat === 0 ? [self, peer] : [peer, self];
      this.base = net.seed || 1;
    } else {
      this.seats = [{ name: t('you'), bot: false, character: mine, portrait: '' }];
      this.me = 0;
      this.base = Math.floor(Math.random() * 2 ** 31);
    }
    while (this.seats.length < 4) this.seats.push({ name: t(`bot${this.seats.length - 1}`), bot: true, character: null, portrait: '' });
    // portraits: a chosen character; bots get the characters nobody chose, in seat order (the same
    // on every screen); a player without a character gets an initial
    const spare = otherCharacters(...this.seats.map((s) => s.character).filter((c): c is CharacterId => !!c));
    if (!spare.length) spare.push(...otherCharacters());
    let k = 0;
    this.seats.forEach((s, seat) => {
      const look = s.character ?? (s.bot ? spare[k++ % spare.length] : null);
      s.portrait = look ? portraitKey(this, `ch-${look}-front`, SEAT_COL[this.rel(seat)]) : '';
    });
    // protocol 2.7: a table's settings (hands per match, seconds per turn); solo and rooms keep the defaults
    const table = net.isTable ? net.table : null;
    this.handsPerMatch = table ? Phaser.Math.Clamp(Math.round(table.hands), 1, 21) : HANDS_PER_MATCH;
    this.turnMs = table ? Phaser.Math.Clamp(table.turnSeconds, 5, 300) * 1000 : TURN_MS;
    this.wasHost = net.isHost;
    this.syncAsked = 0;
    this.back = new Set();
    this.panelCtl = [];
    this.panelOpen = false;
    this.startDealer = this.base % 4;
    this.scores = [0, 0, 0, 0];
    this.stats = newStats();
    this.lastGain = [0, 0, 0, 0];
    this.hand = 0;
    this.away = new Set();
    this.overlay = [];
    this.endToken = 0;
    this.turnSeat = -1;
    this.finCache = { key: '', fin: null };
    this.sprites = new Map();
    this.cornerImgs = [null, null, null, null];
    this.cornerUnder = [null, null, null, null];
    this.selected = null;
    this.drag = null;
    this.pull = null;
    this.dropAt = null;

    // protocol 2.10: the platform's server referees this table (deals, keeps the racks, plays the bots)
    this.ref = net.isTable && net.referee === 'okey';
    this.refRound++;
    this.refDealt = false;
    this.refLive = false;
    this.refView = null;
    this.refTimer = null;
    this.refBusy = false;
    this.refAwaitRev = 0;
    this.refShownRev = 0;
    this.refOpt = null;
    this.refDrop = null;
    this.refApartSince = 0;
    this.refHoldUntil = 0;
    this.refStartTries = 0;
    this.refTurnKey = -1;
    this.refClaimed = -1;
    this.refBack = null;

    // the in-game screens' pieces (screens.ts): painted in Boot under the intro; an online game's
    // Boot paints no theme, so whatever is missing is painted now, before play, not when a screen opens
    prebakeOkey(this);
    this.buildTable();
    this.buildHud();
    this.bindInput();
    this.bindNet();
    this.chat = quickChat(this, {
      button: { x: 62, y: 58, size: 80 },
      mySeat: () => this.me,
      bots: () => [0, 1, 2, 3].filter((s) => s !== this.me && this.seats[s].bot),
      seatAnchor: (seat) => this.seatAnchor(seat),
      theme: true,
    });

    const sync = pendingSync && pendingSync.seat === this.me ? pendingSync : null;
    setPendingSync(null);
    if (this.ref) this.refBegin();
    else if (sync) this.applySync(sync);
    else this.startHand();
    // the keyboard controls, the first time on a desktop: over the rack's lower shelf, for a few seconds
    showKeyHelp(this, { maxW: 1040, bottom: 16 });
    // a friendly hello from one of the bots, now and then
    if (!net.active) this.time.delayedCall(1600, () => this.chat.botSay(1 + Math.floor(Math.random() * 3), 'hello', 0.4));
  }

  // ---------- helpers ----------
  private rel(seat: number): number { return (seat - this.me + 4) % 4; }
  private next(seat: number): number { return (seat + 1) % 4; }
  private prev(seat: number): number { return (seat + 3) % 4; }
  private isMine(seat: number): boolean { return seat === this.me; }
  private nameOf(seat: number): string { return seat === this.me ? t('you') : this.seats[seat].name; }
  /**
   * Seats this game plays: bots and away players on the host (or solo) side. Asked at every move,
   * so a host hand-over moves them to the new host's game at once.
   */
  private controls(seat: number): boolean {
    if (seat === this.me || this.ref) return false;
    if (!net.active) return true;
    return net.isHost && (this.seats[seat].bot || this.away.has(seat));
  }
  private isHuman(seat: number): boolean { return !this.seats[seat].bot && !this.away.has(seat); }
  /** My turn, and mine to play (not while a bot still finishes it after I came back). */
  private myTurn(): boolean {
    // refereed: mine once the screen shows the referee's latest state (my own act brings me back if the table took me for away)
    if (this.ref) return this.turn === this.me && this.refLive && this.phase !== 'over';
    return this.turn === this.me && !this.away.has(this.me) && !this.yielded;
  }
  private slotPos(i: number): { x: number; y: number } {
    return slotPos(i);
  }
  private seatAnchor(seat: number): { x: number; y: number; dir: 'up' | 'down' | 'left' | 'right' } {
    const r = this.rel(seat);
    if (r === 0) return { x: 640, y: 506, dir: 'up' };
    if (r === 2) return { x: SEAT_POS[2].x + 44, y: SEAT_POS[2].y, dir: 'right' };
    return { x: SEAT_POS[r].x, y: SEAT_POS[r].y - 44, dir: 'up' };
  }
  /** My best finish right now (cached per hand). */
  private myFinish(): Finish | null {
    const hand = this.hands[this.me] ?? [];
    const key = `${this.okey.color}:${this.okey.num}|${[...hand].sort((a, b) => a - b).join(',')}`;
    if (this.finCache.key !== key) this.finCache = { key, fin: hand.length === 15 ? findFinish(hand, this.tiles, this.okey) : null };
    return this.finCache.fin;
  }

  // ---------- table ----------
  private buildTable(): void {
    // centre pile and indicator (table.ts)
    const centre = drawCentre(this);
    this.pileImg = centre.pileImg.setInteractive({ useHandCursor: true });
    // the tiles left in the pile, and the indicator's caption beside it, in small chips (painted words, glyph digits)
    this.pileLine = new FmtText(this, 0, 0, ST.chip);
    this.pileText = hudChip(this, PILE.x - 4, PILE.y + 60, { align: 'center', height: 34, depth: 3, items: [this.pileLine] });
    this.indImg = centre.indImg;
    const ind = new Line(this, 0, 0).set('indicator', {}, ST.chipInd);
    hudChip(this, IND.x + 4, IND.y + 60, { align: 'center', height: 34, depth: 3, items: [ind] });
    // tap to draw, or drag the tile onto the rack (see startPull)
    this.pileImg.on('pointerdown', (p: Phaser.Input.Pointer) => this.startPull('draw', p));

    // seats around the table (I sit at the rack)
    this.seatUi = [];
    for (let r = 0; r < 4; r++) {
      const seat = (this.me + r) % 4;
      const p = SEAT_POS[r];
      const s = this.seats[seat];
      // a little fan of face-down tiles beside the avatar (table.ts)
      const backs = seatFan(this, r);
      const av = avatar(this, p.x, p.y, AVATAR, { portrait: s.portrait, color: SEAT_COL[r], name: s.name, ring: SEAT_COL[r] }).setDepth(5);
      // the tiles in hand: a number on an ivory disc at the portrait's shoulder
      const countBg = this.add.image(p.x + 34, p.y - 31, discKey(this, 30)).setDepth(6);
      const count = new GlyphText(this, p.x + 34, p.y - 32, '', ST.count).setDepth(7);
      // a player who left: a bot plays the seat until they come back
      // (across the table it sits beside the avatar, clear of the middle pile)
      const ax = r === 2 ? 0 : 0.5;
      const note = this.add.container(r === 2 ? p.x + 54 : p.x, r === 2 ? p.y + 8 : p.y + 104).setDepth(6).setVisible(false);
      note.add([label(this, 0, -9, t('botTag'), ST.note, ax), label(this, 0, 9, t('standIn'), ST.note, ax)]);
      let name: LabelObj | null = null;
      if (r === 0) { av.setVisible(false); count.setVisible(false); countBg.setVisible(false); }
      else {
        // the name on a maple-rimmed plate, a BOT tile beside a bot's
        const shown = plateShort(s.name);
        const nw = Math.min(150, labelWidth(shown, ST.plateName));
        const w = nw + (s.bot ? 70 : 30);
        pill(this, p.x, p.y + 65, 'plate', w, 34).setDepth(5);
        const nx = s.bot ? p.x - w / 2 + 15 : p.x - nw / 2;
        name = fitWidth(label(this, nx, p.y + 65, shown, ST.plateName, 0), 150).setDepth(6);
        if (s.bot) {
          const tx = p.x + w / 2 - 30;
          this.add.image(tx, p.y + 66, botTagKey(this)).setDepth(6);
          label(this, tx, p.y + 65, t('botTag'), ST.tag).setDepth(6);
        }
        // tap the seat for the player's card
        const zone = this.add.zone(p.x, p.y + 18, 150, 140).setInteractive({ useHandCursor: true }).setDepth(8);
        zone.on('pointerup', () => this.openCard(seat));
      }
      this.seatUi.push({ avatar: av, note, name, count, countBg, backs });
    }
    // the discard corners
    drawCornerFrames(this);
    const take = this.add.zone(CORNER[3].x, CORNER[3].y, TILE_W + 30, TILE_H + 30).setInteractive({ useHandCursor: true });
    take.on('pointerdown', (p: Phaser.Input.Pointer) => this.startPull('take', p));

    this.fxG = this.add.graphics().setDepth(4);
    this.rackGlow = this.add.graphics().setDepth(-4);
    this.dropMark = this.add.graphics().setDepth(45);
    this.hintBg = pill(this, W / 2, 398, 'wait', 200).setDepth(19).setVisible(false);
    this.hint = new Line(this, W / 2, 398).setDepth(20);
    // the rack's keys: house icons on round touch faces (icons, not words): sort into runs, sort into
    // pairs, then THROW (a tile flying off) and FINISH (a crown), which never show together
    this.sortRunsBtn = this.rackKey(KEY_X.runs, 'runs', () => this.sortRack('runs'));
    this.sortPairsBtn = this.rackKey(KEY_X.pairs, 'pairs', () => this.sortRack('pairs'));
    // THROW is dimmed until a tile is picked; a tap then says to pick one
    this.discardBtn = this.rackKey(KEY_X.play, 'discard', () => this.humanDiscard());
    this.finishBtn = this.rackKey(KEY_X.play, 'finish', () => this.humanFinish());
    // FINISH pulses: a gold glow breathes out round it whenever it shows
    const glow = this.add.circle(0, 0, RACK_KEY_R + 3, 0xffd23f, 0.6);
    this.finishBtn.root.addAt(glow, 0);
    this.tweens.add({ targets: glow, scale: 1.15, alpha: 0.15, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /**
   * A rack key: a round touch face with a house icon (src/core/touch-button.ts), held while
   * pressed and acting on release, only when the press began on it (a tile dragged over it does
   * nothing). A dimmed key still answers (THROW says to pick a tile first) but without the click.
   */
  private rackKey(x: number, icon: TouchIcon, act: () => void): TouchFace {
    const b = new TouchFace(this, x, KEY_Y, { icon, radius: RACK_KEY_R, depth: 30 });
    let down = false;
    b.disc.setInteractive({ useHandCursor: true });
    b.disc.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev?.stopPropagation?.();
      if (!b.root.visible || isModalOpen(this)) return;
      down = true;
      b.setHeld(true);
    });
    b.disc.on('pointerout', () => { down = false; b.setHeld(false); });
    b.disc.on('pointerup', () => {
      const was = down;
      down = false;
      b.setHeld(false);
      if (!was || !b.root.visible || isModalOpen(this)) return;
      if (b.root.getData('off') !== true) playSfx(this, 'ui-click');
      act();
    });
    return b;
  }

  /** The scoreboard pill at the top (a HUD chip): a chip per player in turn order, the hand in the middle. */
  private buildHud(): void {
    hudChip(this, PILL.x + PILL.w / 2, HUD_Y, { align: 'center', height: 56, minWidth: PILL.w, depth: 8999 });
    this.hudG = this.add.graphics().setDepth(9000);
    this.handText = new FmtText(this, W / 2, HUD_Y, ST.hudHand).setDepth(9002);
    this.chips = [];
    for (let r = 0; r < 4; r++) {
      const seat = (this.me + r) % 4;
      const x = CHIP_X[r];
      const shown = hudShort(r === 0 ? t('you') : this.seats[seat].name);
      // long names shrink to fit between the dot and the points badge
      const name = fitWidth(label(this, x - CHIP_W / 2 + 30, HUD_Y, shown, hudName(r), 0), CHIP_W - 30 - 48).setDepth(9002);
      const badge = this.add.image(x + CHIP_W / 2 - 24, HUD_Y + 1, discKey(this, 34)).setDepth(9002);
      const pts = new GlyphText(this, x + CHIP_W / 2 - 24, HUD_Y, '0', ST.hudPts).setDepth(9003);
      const zone = this.add.zone(x, HUD_Y, CHIP_W, 52).setInteractive({ useHandCursor: true }).setDepth(9004);
      zone.on('pointerup', () => this.openCard(seat));
      this.chips.push({ name, pts, badge });
    }
  }

  private drawHud(): void {
    const g = this.hudG;
    g.clear();
    const leader = Math.max(...this.scores);
    for (let r = 0; r < 4; r++) {
      const seat = (this.me + r) % 4;
      const x = CHIP_X[r];
      const active = seat === this.turn && this.phase !== 'over';
      if (active) {
        g.fillStyle(SEAT_COL[r], 0.24).fillRoundedRect(x - CHIP_W / 2, HUD_Y - 20, CHIP_W, 40, 20);
        g.lineStyle(2, SEAT_COL[r], 0.95).strokeRoundedRect(x - CHIP_W / 2, HUD_Y - 20, CHIP_W, 40, 20);
      }
      g.fillStyle(this.away.has(seat) ? 0x6b7280 : SEAT_COL[r], 1).fillCircle(x - CHIP_W / 2 + 16, HUD_Y, 7);
      // points on an ivory disc; the leader's is gold
      const lead = leader > 0 && this.scores[seat] === leader;
      const c = this.chips[r];
      c.badge.setTexture(discKey(this, 34, lead));
      c.pts.setText(String(this.scores[seat]));
      c.name.setAlpha(this.away.has(seat) ? 0.5 : 1);
    }
    this.handText.set('handOf', { n: this.hand + 1, m: this.handsPerMatch });
  }

  // ---------- hand flow ----------
  private startHand(): void {
    this.clearOverlay();
    this.endToken++;
    this.botTimer?.remove(); this.botTimer = null;
    const seed = (this.base + this.hand * 7919) >>> 0;
    this.rand = rng(seed ^ 0x5eed);
    this.dealer = (this.startDealer + this.hand) % 4;
    const d = deal(seed, this.dealer);
    this.hands = d.hands.map((h) => [...h]);
    this.pile = [...d.pile];
    this.discards = [[], [], [], []];
    this.indicator = d.indicator;
    this.okey = d.okey;
    this.turn = this.dealer;
    this.phase = 'discard';
    this.log = [];
    this.selected = null;
    this.turnSeat = -1;
    this.panelCtl = [];
    this.yielded = false;
    this.flushBack();
    this.slowSaid = false;
    this.handStart = { scores: [...this.scores], stats: this.stats.map((s) => ({ ...s })) };
    for (const s of this.sprites.values()) s.destroy();
    this.sprites.clear();
    for (const c of [...this.cornerImgs, ...this.cornerUnder]) c?.destroy();
    this.cornerImgs = [null, null, null, null];
    this.cornerUnder = [null, null, null, null];
    this.indImg.setTexture(tileKey(this.tiles[this.indicator]));
    this.tweens.add({ targets: this.indImg, scale: { from: 0.4, to: 1 }, duration: 420, ease: 'Back.easeOut' });

    // my rack: deal the tiles in a sorted order, then let the player rearrange
    this.rack = new Array(SLOTS * 2).fill(null);
    const mine = this.sortedIds(this.hands[this.me], 'runs');
    mine.forEach((id, i) => {
      this.rack[i] = id;
      const p = this.slotPos(i);
      const img = this.tileSprite(id, PILE.x, PILE.y);
      img.setScale(0.6).setAlpha(0);
      this.tweens.add({ targets: img, x: p.x, y: p.y, scale: 1, alpha: 1, duration: 380, delay: 30 * i, ease: 'Cubic.easeOut' });
    });
    // the others' fans slide in
    for (let r = 1; r < 4; r++) this.tweens.add({ targets: this.seatUi[r].backs, alpha: { from: 0, to: 1 }, duration: 500, delay: 120 * r });
    this.sfx('shuffle', { volume: 0.5 });
    this.refresh();
    this.time.delayedCall(700, () => this.nextAction());
  }

  private tileSprite(id: number, x: number, y: number): Phaser.GameObjects.Image {
    const img = this.add.image(x, y, tileKey(this.tiles[id])).setDepth(10).setInteractive({ useHandCursor: true, draggable: false });
    img.setData('id', id);
    this.sprites.set(id, img);
    // the okey glows gold so the player can find it
    if (faceOf(this.tiles[id], this.okey).wild) {
      img.setTint(0xffe7a0);
      const halo = this.add.image(x, y, 'ok-glow').setTint(0xffc83d).setScale(0.9).setAlpha(0.55).setDepth(9).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: halo, alpha: 0.25, duration: 700, yoyo: true, repeat: -1 });
      img.setData('halo', halo);
      img.on('destroy', () => halo.destroy());
    }
    return img;
  }

  /** Whose move it is and what they do next: bots act after a short pause, humans wait. */
  private nextAction(): void {
    if (this.phase === 'over' || this.isOver) return;
    if (this.turn !== this.turnSeat) {
      // a new turn: players who came back take their seats again, the clock restarts, and I hear
      // when it is mine
      // (a replay keeps the table's view of who is back until the turn really changes)
      if (!this.replaying) this.flushBack();
      this.yielded = false;
      this.turnSeat = this.turn;
      this.turnStarted = this.time.now;
      this.autoAt = 0;
      this.lastTick = 0;
      if (this.myTurn() && !this.replaying) this.myTurnCue();
    }
    this.refresh();
    if (this.controls(this.turn)) {
      this.botTimer?.remove();
      this.botTimer = this.time.delayedCall(Phaser.Math.Between(BOT_DELAY[0], BOT_DELAY[1]), () => this.botMove());
    }
  }

  private myTurnCue(): void {
    this.sfx('turn', { volume: 0.6, exact: true });
    const cue = label(this, W / 2, 506, t('yourTurn'), ST.cue).setDepth(60).setScale(0.3).setAlpha(0);
    this.tweens.add({ targets: cue, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: cue, alpha: 0, y: 470, delay: 750, duration: 380, onComplete: () => cue.destroy() });
  }

  /** How the bots play: Easy bots (solo practice) are weaker; online is always Normal. */
  ai(): BotSkill {
    return this.easy ? BOT_EASY : BOT_NORMAL;
  }

  private botMove(): void {
    if (this.phase === 'over' || !this.controls(this.turn)) return;
    const seat = this.turn;
    const hand = this.hands[seat];
    const skill = this.ai();
    // online, a bot standing in for a player who left is marked as the host's move
    const x = net.active && !this.seats[seat].bot ? 2 as const : undefined;
    // the bots' choice (table.ts, shared with the menu's live table)
    if (this.phase === 'draw') {
      const top = this.discards[this.prev(seat)].at(-1);
      this.doAct({ s: seat, a: botDraw(hand, top, this.tiles, this.okey, skill, this.rand), n: this.log.length, x });
      return;
    }
    const move = botThrow(hand, this.tiles, this.okey, skill, this.rand);
    this.doAct({ s: seat, a: move.a, id: move.id, n: this.log.length, x });
  }

  /** Applies an action here and tells the other players. */
  private doAct(a: Act): void {
    if (this.ref) { this.refMove(a); return; }
    if (net.active) a.h = this.hand;
    if (a.x === undefined) delete a.x;
    if (!this.apply(a)) return;
    if (net.active) net.send('act', a);
  }

  /** Applies an action (local or received); false when it does not fit the table state. */
  private apply(a: Act): boolean {
    if (this.phase === 'over' || a.n !== this.log.length || a.s !== this.turn) return false;
    const seat = a.s;
    const hand = this.hands[seat];
    if (a.a === 'draw' || a.a === 'take') {
      if (this.phase !== 'draw') return false;
      let id: number | undefined;
      if (a.a === 'take') id = this.discards[this.prev(seat)].pop();
      else id = this.pile.pop();
      if (id === undefined) {
        // the centre pile ran out: the hand ends with no winner
        if (a.a === 'draw') { this.log.push(a); this.endHand(null); return true; }
        return false;
      }
      hand.push(id);
      this.log.push(a);
      this.phase = 'discard';
      this.animateDraw(seat, id, a.a === 'take' ? this.prev(seat) : null);
      this.nextAction();
      return true;
    }
    if (this.phase !== 'discard' || a.id === undefined || !hand.includes(a.id)) return false;
    if (a.a === 'finish') {
      // The rule on every screen alike: when an okey is spare, the finish throws the okey (×2),
      // whichever tile the finishing player picked.
      const best = findFinish(hand, this.tiles, this.okey, a.id);
      if (!best) return false;
      let id = a.id;
      if (best.withOkey && !faceOf(this.tiles[id], this.okey).wild) id = best.discard;
      const kind = winKind(hand.filter((x) => x !== id), this.tiles, this.okey);
      if (!kind) return false;
      hand.splice(hand.indexOf(id), 1);
      this.log.push(a);
      this.endHand({ seat, kind, withOkey: faceOf(this.tiles[id], this.okey).wild, last: id });
      return true;
    }
    hand.splice(hand.indexOf(a.id), 1);
    this.discards[seat].push(a.id);
    this.log.push(a);
    this.animateDiscard(seat, a.id);
    this.turn = this.next(seat);
    this.phase = 'draw';
    this.nextAction();
    return true;
  }

  // ---------- animation ----------
  /**
   * Moves an object along a soft arc (and calls done at the end). The flight stops quietly when
   * the object goes away on the way (a tile just drawn can be thrown before it lands).
   */
  private arc(obj: Phaser.GameObjects.Image, to: { x: number; y: number }, ms: number, lift: number, extra: (f: number) => void, done: () => void): void {
    arc(this, obj, to, ms, lift, extra, done);
  }

  private animateDraw(seat: number, id: number, fromCorner: number | null): void {
    const drop = this.isMine(seat) ? this.dropAt : null;
    this.dropAt = null;
    const from = drop ?? (fromCorner === null ? { x: PILE.x - 6, y: PILE.y - 10 } : CORNER[this.rel(fromCorner)]);
    if (fromCorner !== null) this.refreshCorner(fromCorner);
    this.sfx('draw', { volume: 0.5 });
    if (this.isMine(seat)) {
      const slot = drop && this.rack[drop.slot] === null ? drop.slot : this.rack.findIndex((x) => x === null);
      this.rack[slot] = id;
      const p = this.slotPos(slot);
      const img = this.tileSprite(id, from.x, from.y);
      img.setDepth(40).setData('flying', true);
      // a tile from the middle comes face down and turns over on the way
      const face = img.texture.key;
      if (fromCorner === null) img.setTexture('ok-t-back');
      let flipped = fromCorner !== null;
      // a dropped tile is already over the rack: it just flips and settles
      this.arc(img, { x: p.x, y: p.y - 18 }, drop ? 220 : 420, drop ? 12 : 70, (f) => {
        if (!flipped) {
          img.scaleX = Math.abs(Math.cos(f * Math.PI));
          if (f >= 0.5) { flipped = true; img.setTexture(face); }
        } else if (fromCorner === null) img.scaleX = Math.abs(Math.cos(f * Math.PI));
      }, () => {
        img.setScale(1).setDepth(10).setData('flying', false);
        this.sfx('place', { volume: 0.35 });
        // the slot may have changed meanwhile (sorting): land where the tile now belongs
        const at = this.rack.indexOf(id);
        const q = at >= 0 ? this.slotPos(at) : p;
        this.tweens.add({ targets: img, x: q.x, y: q.y - (this.selected === id ? 18 : 0), duration: 160, ease: 'Bounce.easeOut' });
      });
      this.select(id);
    } else {
      const to = SEAT_POS[this.rel(seat)];
      const ghost = this.add.image(from.x, from.y, fromCorner === null ? 'ok-t-back' : tileKey(this.tiles[id])).setDepth(40).setScale(0.85);
      this.arc(ghost, to, 460, 40, (f) => ghost.setScale(0.85 - 0.45 * f).setAlpha(1 - 0.6 * f), () => {
        ghost.destroy();
        const ui = this.seatUi[this.rel(seat)];
        this.tweens.add({ targets: ui.backs, scale: { from: 1.15, to: 1 }, duration: 200, ease: 'Back.easeOut' });
      });
    }
    this.refresh();
  }

  private animateDiscard(seat: number, id: number): void {
    const r = this.rel(seat);
    const to = CORNER[r];
    let from = SEAT_POS[r];
    if (this.isMine(seat)) {
      const slot = this.rack.indexOf(id);
      if (slot >= 0) this.rack[slot] = null;
      const img = this.sprites.get(id);
      if (img) { from = { x: img.x, y: img.y }; img.destroy(); this.sprites.delete(id); }
      if (this.selected === id) this.selected = null;
    }
    const mine = this.isMine(seat);
    const fly = this.add.image(from.x, from.y, mine ? tileKey(this.tiles[id]) : 'ok-t-back').setDepth(40).setScale(mine ? 1 : 0.5);
    const spin = Phaser.Math.Between(-8, 8);
    let flipped = mine;
    this.arc(fly, to, 380, mine ? 60 : 30, (f) => {
      fly.setAngle(spin * f);
      if (mine) fly.setScale(1 - 0.1 * f);
      else {
        fly.setScale(Math.abs(Math.cos(f * Math.PI)) * (0.5 + 0.4 * f), 0.5 + 0.4 * f);
        if (!flipped && f >= 0.5) { flipped = true; fly.setTexture(tileKey(this.tiles[id])); }
      }
    }, () => {
      fly.destroy();
      this.refreshCorner(seat);
      this.sfx('place', { volume: 0.55 });
      burst(this, to.x, to.y + 30, [0xffffff, 0xe9dcc0], 6, 90);
    });
    this.refresh();
  }

  private refreshCorner(seat: number): void {
    const r = this.rel(seat);
    const pile = this.discards[seat];
    const top = pile.at(-1);
    this.cornerImgs[r]?.destroy();
    this.cornerUnder[r]?.destroy();
    this.cornerImgs[r] = null;
    this.cornerUnder[r] = null;
    if (top === undefined) return;
    // the top tile and a hint of the tiles underneath (table.ts)
    const c = cornerTiles(this, r, pile, this.tiles, this.okey);
    this.cornerUnder[r] = c.under;
    this.cornerImgs[r] = c.top;
  }

  // ---------- my rack ----------
  private bindInput(): void {
    this.input.on('gameobjectdown', (p: Phaser.Input.Pointer, obj: Phaser.GameObjects.GameObject) => {
      if (isModalOpen(this)) return;
      const id = obj.getData?.('id') as number | undefined;
      if (id === undefined || !this.rack.includes(id)) return;
      const img = obj as Phaser.GameObjects.Image;
      this.drag = { id, dx: img.x - p.x, dy: img.y - p.y, moved: false };
      img.setDepth(50);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.pull) { this.movePull(p); return; }
      const d = this.drag;
      if (!d || !p.isDown) return;
      const img = this.sprites.get(d.id);
      if (!img) return;
      if (!d.moved && Phaser.Math.Distance.Between(p.downX, p.downY, p.x, p.y) < 8) return;
      d.moved = true;
      img.setPosition(p.x + d.dx, p.y + d.dy);
      this.markRackTarget(d.id, img.x, img.y);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.pull) { this.endPull(p); return; }
      const d = this.drag;
      this.drag = null;
      if (!d) return;
      const img = this.sprites.get(d.id);
      if (!img) return;
      img.setDepth(10);
      this.dropMark.clear();
      if (!d.moved) { this.select(this.selected === d.id ? null : d.id); this.sfx('slide', { volume: 0.2 }); return; }
      // dropped on my discard corner: throw it; on the centre: finish with it
      const myCorner = CORNER[0];
      if (Phaser.Math.Distance.Between(p.x, p.y, myCorner.x, myCorner.y) < 80 && this.canDiscard()) { this.select(d.id); this.humanDiscard(); return; }
      if (Phaser.Math.Distance.Between(p.x, p.y, MID.x, MID.y) < 90 && this.canDiscard()) { this.select(d.id); this.humanFinish(); return; }
      // otherwise: into the gap between two tiles (the others make room), or onto a tile (swap)
      if (this.placeOnRack(d.id, img.x, img.y)) this.sfx('slide', { volume: 0.3 });
      this.layoutRack();
      this.refresh();
    });
    const kb = this.input.keyboard;
    kb?.on('keydown', (e: KeyboardEvent) => this.onKey(e));
    kb?.addCapture('TAB');
  }

  // ---------- drawing by drag ----------
  private canDraw(kind: 'draw' | 'take'): boolean {
    if (this.isOver || this.phase !== 'draw' || !this.myTurn() || isModalOpen(this)) return false;
    return kind === 'draw' ? this.pile.length > 0 : this.discards[this.prev(this.me)].length > 0;
  }

  /** Picks up the middle tile (face down) or the top of the left pile; a tap still just draws. */
  private startPull(kind: 'draw' | 'take', p: Phaser.Input.Pointer): void {
    if (this.pull || this.drag || !this.canDraw(kind)) return;
    const top = this.discards[this.prev(this.me)].at(-1);
    const home = kind === 'draw' ? { x: PILE.x - 6, y: PILE.y - 10 } : CORNER[3];
    const key = kind === 'draw' || top === undefined ? 'ok-t-back' : tileKey(this.tiles[top]);
    const ghost = this.add.image(home.x, home.y, key).setDepth(55).setAlpha(0);
    if (kind === 'take') this.cornerImgs[3]?.setAlpha(0.35);
    this.pull = { kind, ghost, home, dx: home.x - p.x, dy: home.y - p.y, moved: false };
  }

  private movePull(p: Phaser.Input.Pointer): void {
    const u = this.pull!;
    if (!p.isDown) return;
    if (!u.moved && Phaser.Math.Distance.Between(p.downX, p.downY, p.x, p.y) < 8) return;
    if (!u.moved) {
      u.moved = true;
      u.ghost.setAlpha(1).setScale(1.08);
      this.sfx('slide', { volume: 0.25 });
    }
    u.ghost.setPosition(p.x + u.dx, p.y + u.dy).setAngle(Phaser.Math.Clamp((p.velocity?.x ?? 0) * 0.08, -8, 8));
    // show where it would land: a bar at the rack's ends or between two tiles, else the free slot
    this.dropMark.clear();
    const gt = this.rackTarget(u.ghost.x, u.ghost.y);
    const gap = gt ? this.insertGap(-1, gt) : null;
    if (gt && gap !== null && this.roomAt([...this.rack], gt.row, gap) >= 0) { this.gapBar(gt.row, gap); return; }
    const slot = this.dropSlot(u.ghost.x, u.ghost.y);
    if (slot >= 0) {
      const q = this.slotPos(slot);
      this.dropMark.lineStyle(4, 0xffd23f, 0.95).strokeRoundedRect(q.x - SLOT / 2 + 4, q.y - 40, SLOT - 8, 80, 10);
      this.dropMark.fillStyle(0xffd23f, 0.16).fillRoundedRect(q.x - SLOT / 2 + 4, q.y - 40, SLOT - 8, 80, 10);
    }
  }

  private endPull(_p: Phaser.Input.Pointer): void {
    const u = this.pull!;
    this.pull = null;
    this.dropMark.clear();
    if (!u.moved) {
      u.ghost.destroy();
      if (u.kind === 'take') this.cornerImgs[3]?.setAlpha(1);
      this.humanDraw(u.kind);
      return;
    }
    let slot = -1;
    if (this.canDraw(u.kind)) {
      // at the rack's ends or between two tiles: the others make room and the tile slides in there
      const gt = this.rackTarget(u.ghost.x, u.ghost.y);
      const gap = gt ? this.insertGap(-1, gt) : null;
      if (gt && gap !== null) {
        const rack = [...this.rack];
        slot = this.roomAt(rack, gt.row, gap);
        if (slot >= 0) { this.rack = rack; this.layoutRack(); }
      }
      if (slot < 0) slot = this.dropSlot(u.ghost.x, u.ghost.y);
    }
    if (slot >= 0) {
      this.dropAt = { slot, x: u.ghost.x, y: u.ghost.y };
      u.ghost.destroy();
      this.humanDraw(u.kind);
      this.dropAt = null;
      return;
    }
    // not on the rack: the tile slides back where it came from
    this.tweens.add({
      targets: u.ghost, x: u.home.x, y: u.home.y, angle: 0, scale: 1, duration: 200, ease: 'Quad.easeOut',
      onComplete: () => {
        u.ghost.destroy();
        if (u.kind === 'take') this.cornerImgs[3]?.setAlpha(1);
      },
    });
  }

  /** The free rack slot nearest to a dropped tile, or -1 when it is not over the rack. */
  private dropSlot(x: number, y: number): number {
    if (y < ROW_Y[0] - 110 || y > ROW_Y[1] + 70) return -1;
    if (x < RACK_X0 - SLOT || x > RACK_X0 + SLOTS * SLOT) return -1;
    let best = -1, bd = Infinity;
    this.rack.forEach((id, i) => {
      if (id !== null) return;
      const q = this.slotPos(i);
      const d = Math.hypot(q.x - x, (q.y - y) * 1.6);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  /**
   * Where a rack tile dropped at (x, y) goes. Over the middle of the gap between two slots it goes
   * between them; past the first or the last slot's middle, to that end of the row (`edge`: the
   * row's tiles make room); elsewhere onto the nearest slot.
   */
  private rackTarget(x: number, y: number): { row: number; between: boolean; col: number; edge?: 'start' | 'end' } | null {
    if (y < ROW_Y[0] - 90 || y > ROW_Y[1] + 70) return null;
    const row = Math.abs(y - ROW_Y[0]) < Math.abs(y - ROW_Y[1]) ? 0 : 1;
    const fx = (x - RACK_X0) / SLOT; // slot centres at whole numbers
    if (fx < -EDGE) return { row, between: false, col: 0, edge: 'start' };
    if (fx > SLOTS - 1 + EDGE) return { row, between: false, col: SLOTS - 1, edge: 'end' };
    const c = Math.floor(fx), f = fx - c;
    if (f > 0.3 && f < 0.7 && c >= 0 && c < SLOTS - 1) return { row, between: true, col: c };
    return { row, between: false, col: Phaser.Math.Clamp(Math.round(fx), 0, SLOTS - 1) };
  }

  /**
   * The gap a tile slides into (0..SLOTS: before that column of the row), or null for a plain
   * move or swap: the row's two ends, and the gap between two other tiles.
   */
  private insertGap(id: number, t: { row: number; between: boolean; col: number; edge?: 'start' | 'end' }): number | null {
    if (t.edge) return t.edge === 'start' ? 0 : SLOTS;
    if (t.between && this.gapBetweenTiles(id, t.row, t.col)) return t.col + 1;
    return null;
  }

  /**
   * Makes room in `rack` at a row's gap: the tiles from the gap on move one slot right towards the
   * nearest free slot, or, when there is none, the tiles before it move one slot left. Returns the
   * freed slot, or -1 when the row is full.
   */
  private roomAt(rack: Array<number | null>, row: number, gap: number): number {
    const start = row * SLOTS, end = start + SLOTS - 1, P = start + gap;
    for (let j = P; j <= end; j++) {
      if (rack[j] !== null) continue;
      for (let k = j; k > P; k--) rack[k] = rack[k - 1];
      rack[P] = null;
      return P;
    }
    for (let j = P - 1; j >= start; j--) {
      if (rack[j] !== null) continue;
      for (let k = j; k < P - 1; k++) rack[k] = rack[k + 1];
      rack[P - 1] = null;
      return P - 1;
    }
    return -1;
  }

  /** The yellow bar (with arrow tips above and below) at a row's gap. */
  private gapBar(row: number, gap: number): void {
    const bx = Phaser.Math.Clamp(RACK_X0 + (gap - 0.5) * SLOT, RACK_X0 - SLOT / 2 + 6, RACK_X0 + (SLOTS - 0.5) * SLOT - 6), by = ROW_Y[row];
    const g = this.dropMark;
    g.fillStyle(0xffd23f, 1).fillRoundedRect(bx - 4, by - 44, 8, 88, 4);
    // the dragged tile hides the bar itself, so arrow tips above and below point at the gap
    g.fillTriangle(bx - 16, by - 62, bx + 16, by - 62, bx, by - 44).fillTriangle(bx - 16, by + 62, bx + 16, by + 62, bx, by + 44);
  }

  /** True when the gap between `left` and the slot after it lies between two other tiles. */
  private gapBetweenTiles(id: number, row: number, left: number): boolean {
    const a = this.rack[row * SLOTS + left], b = this.rack[row * SLOTS + left + 1];
    return a !== null && b !== null && a !== id && b !== id;
  }

  /**
   * Moves a rack tile to where it was dropped: between two tiles it slides in and its neighbours
   * shift towards the nearest free slot in that row; on a tile the two swap; on a free slot it
   * just moves. False when nothing changed.
   */
  private placeOnRack(id: number, x: number, y: number): boolean {
    const target = this.rackTarget(x, y);
    const from = this.rack.indexOf(id);
    if (!target || from < 0) return false;
    const start = target.row * SLOTS;
    const gap = this.insertGap(id, target);
    if (gap !== null) {
      // at an end of the row or between two tiles: the others make room and the tile slides in
      const rack = [...this.rack];
      rack[from] = null;
      const slot = this.roomAt(rack, target.row, gap);
      if (slot >= 0) {
        rack[slot] = id;
        const changed = rack.some((v, i) => v !== this.rack[i]);
        this.rack = rack;
        return changed;
      }
      // the row is full: fall back to a swap with the nearer tile
    }
    const slot = target.between ? start + target.col + (x - (RACK_X0 + (target.col + 0.5) * SLOT) < 0 ? 0 : 1) : start + target.col;
    if (slot === from) return false;
    const other = this.rack[slot];
    this.rack[slot] = id;
    this.rack[from] = other;
    return true;
  }

  /** While a rack tile is dragged: a bar where it would slide in, or a frame on the tile it would swap with. */
  private markRackTarget(id: number, x: number, y: number): void {
    const g = this.dropMark.clear();
    const t = this.rackTarget(x, y);
    if (!t) return;
    const gap = this.insertGap(id, t);
    if (gap !== null) {
      const rack = [...this.rack];
      const from = rack.indexOf(id);
      if (from >= 0) rack[from] = null;
      if (this.roomAt(rack, t.row, gap) >= 0) { this.gapBar(t.row, gap); return; }
    }
    const col = t.between ? t.col + (x - (RACK_X0 + (t.col + 0.5) * SLOT) < 0 ? 0 : 1) : t.col;
    const slot = t.row * SLOTS + col;
    if (this.rack[slot] === id) return;
    const q = this.slotPos(slot);
    g.lineStyle(4, 0xffd23f, 0.95).strokeRoundedRect(q.x - SLOT / 2 + 4, q.y - 40, SLOT - 8, 80, 10);
  }

  private layoutRack(): void {
    this.rack.forEach((id, i) => {
      if (id === null) return;
      const img = this.sprites.get(id);
      if (!img || img.getData('flying')) return;
      const p = this.slotPos(i);
      const lift = this.selected === id ? -18 : 0;
      this.tweens.add({ targets: img, x: p.x, y: p.y + lift, duration: 140, ease: 'Quad.easeOut' });
    });
  }

  private select(id: number | null): void {
    this.selected = id;
    this.layoutRack();
    this.refresh();
  }

  private sortedIds(ids: number[], how: 'runs' | 'pairs'): number[] {
    return sortedIds(ids, this.tiles, this.okey, how);
  }

  private sortRack(how: 'runs' | 'pairs'): void {
    if (this.phase === 'over') return;
    const ids = this.rack.filter((x): x is number => x !== null);
    const sorted = this.sortedIds(ids, how);
    this.rack = new Array(SLOTS * 2).fill(null);
    // groups go on the top shelf with a gap between them; the rest below
    if (how === 'runs') {
      const a = analyse(ids, this.tiles, this.okey);
      let i = 0;
      for (const g of a.groups) {
        if (i + g.length > SLOTS) i = SLOTS;
        for (const id of g) this.rack[i++] = id;
        if (i < SLOTS) i++;
      }
      let j = Math.max(i, SLOTS);
      const loose = sorted.filter((id) => !a.groups.some((g) => g.includes(id)));
      for (const id of loose) { while (this.rack[j] !== null && j < SLOTS * 2) j++; this.rack[j++] = id; }
    } else {
      sorted.forEach((id, i) => { this.rack[i + Math.floor(i / 2)] = id; });
      // keep inside the rack
      const flat = this.rack.filter((x) => x !== null) as number[];
      if (this.rack.lastIndexOf(flat[flat.length - 1]) >= SLOTS * 2) { this.rack = new Array(SLOTS * 2).fill(null); sorted.forEach((id, i) => { this.rack[i] = id; }); }
    }
    this.sfx('slide', { volume: 0.35 });
    this.layoutRack();
  }

  private canDiscard(): boolean {
    return !this.isOver && this.phase === 'discard' && this.myTurn() && this.hands[this.me].length === 15;
  }

  private humanDraw(kind: 'draw' | 'take'): void {
    if (this.isOver || this.phase !== 'draw' || !this.myTurn() || isModalOpen(this)) return;
    if (kind === 'take' && this.discards[this.prev(this.me)].length === 0) return;
    this.doAct({ s: this.me, a: kind, n: this.log.length });
  }

  private humanDiscard(): void {
    if (!this.canDiscard()) return;
    // a hand that can finish never throws a tile away: the throw finishes it (with the okey if spare)
    if (this.myFinish()) { this.humanFinish(); return; }
    if (this.selected === null) { this.flashHint('pickTile'); return; }
    this.doAct({ s: this.me, a: 'discard', id: this.selected, n: this.log.length });
  }

  private humanFinish(): void {
    if (!this.canDiscard()) return;
    // the best finish: a spare okey is always the tile thrown (×2); otherwise the picked tile
    const fin = findFinish(this.hands[this.me], this.tiles, this.okey, this.selected);
    if (!fin) { this.flashHint('cantFinish'); this.sfx('bad', { volume: 0.4 }); return; }
    this.doAct({ s: this.me, a: 'finish', id: fin.discard, n: this.log.length });
  }

  /**
   * Online: a turn's time ran out. My own game plays my turn (draw from the middle, then the best
   * throw); the host's game plays the same automatic move for a player whose game missed it by
   * GRACE_MS (a throttled background tab), so the table never stalls.
   */
  private autoPlay(seat = this.me): void {
    if (this.ref) return;   // the referee plays overdue turns
    if (this.turn !== seat || this.phase === 'over' || this.isOver) return;
    const mine = seat === this.me;
    if (mine && (this.away.has(seat) || this.yielded)) return;
    if (mine && this.autoAt === 0) this.notice(t('timeUp'));
    this.autoAt = this.time.now;
    const x = mine ? undefined : 1 as const;
    if (this.phase === 'draw') { this.doAct({ s: seat, a: 'draw', n: this.log.length, x }); return; }
    const hand = this.hands[seat];
    const fin = findFinish(hand, this.tiles, this.okey);
    if (fin) this.doAct({ s: seat, a: 'finish', id: fin.discard, n: this.log.length, x });
    else this.doAct({ s: seat, a: 'discard', id: (mine ? this.selected : null) ?? botDiscard(hand, this.tiles, this.okey, this.rand), n: this.log.length, x });
  }

  private onKey(e: KeyboardEvent): void {
    if (this.isOver || isModalOpen(this)) return;
    if (e.code === 'Tab' || e.code === 'KeyI') { e.preventDefault?.(); this.openCard(this.me); return; }
    if (this.phase === 'over') return;
    const ids = this.rack.map((x, i) => [x, i] as const).filter(([x]) => x !== null);
    const cur = this.selected === null ? -1 : ids.findIndex(([x]) => x === this.selected);
    if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      const dir = e.code === 'ArrowRight' ? 1 : -1;
      if (e.shiftKey && this.selected !== null) {
        const from = this.rack.indexOf(this.selected);
        const to = Phaser.Math.Clamp(from + dir, 0, SLOTS * 2 - 1);
        [this.rack[from], this.rack[to]] = [this.rack[to], this.rack[from]];
        this.layoutRack();
        return;
      }
      const n = ids.length;
      if (!n) return;
      const k = cur < 0 ? 0 : (cur + dir + n) % n;
      this.select(ids[k][0]);
      this.sfx('slide', { volume: 0.15 });
    } else if (e.code === 'Digit1' || e.code === 'KeyQ') this.humanDraw('draw');
    else if (e.code === 'Digit2' || e.code === 'KeyW') this.humanDraw('take');
    else if (e.code === 'Space' || e.code === 'Enter') {
      if (this.phase === 'draw') this.humanDraw('draw');
      else this.humanDiscard();
    } else if (e.code === 'KeyF') this.humanFinish();
    else if (e.code === 'KeyS') this.sortRack('runs');
    else if (e.code === 'KeyD') this.sortRack('pairs');
  }

  // ---------- state display ----------
  private refresh(): void {
    // refereed, before the first deal: no counts yet
    const dealing = this.ref && !this.refDealt;
    this.pileLine.set('left', { n: this.pile.length });
    this.pileText.layout().setVisible(!dealing);
    this.pileImg.setVisible(this.pile.length > 0);
    for (let seat = 0; seat < 4; seat++) {
      const r = this.rel(seat);
      const ui = this.seatUi[r];
      if (r === 0) continue;
      const n = this.hands[seat]?.length ?? 0;
      ui.count.setText(String(n)).setVisible(!dealing);
      ui.countBg.setVisible(!dealing);
      if (this.away.has(seat)) ui.name?.setTint(0x9aa4b2); else ui.name?.clearTint();
      ui.avatar.setAlpha(this.away.has(seat) ? 0.55 : 1);
      ui.note.setVisible(this.away.has(seat) && !this.seats[seat].bot);
    }
    const myTurn = this.myTurn() && this.phase !== 'over';
    const fin = myTurn && this.phase === 'discard' ? this.myFinish() : null;
    this.finishBtn.setVisible(!!fin);
    // THROW is dimmed until a tile is picked (a tap then says to pick one)
    this.discardBtn.setVisible(myTurn && this.phase === 'discard' && !fin).setAvailable(this.selected !== null);
    this.discardBtn.root.setData('off', this.selected === null);
    let hint: { kind: 'mine' | 'wait'; key: string; vars?: Record<string, string> } | null = null;
    if (this.phase !== 'over') {
      if (myTurn) hint = { kind: 'mine', key: this.phase === 'draw' ? 'yourDraw' : fin ? (fin.withOkey ? 'canFinishOkey' : 'canFinish') : 'yourDiscard' };
      else if (this.turn === this.me) hint = this.ref ? null : { kind: 'wait', key: this.yielded ? 'timeUp' : 'backNextTurn' };
      else hint = { kind: 'wait', key: 'waitingFor', vars: { name: this.seats[this.turn].name } };
    }
    if (this.ref && !this.refDealt) hint = { kind: 'wait', key: 'refDealing' };
    const style = hint?.kind === 'mine' ? ST.hintMine : ST.hintWait;
    if (hint) this.hint.set(hint.key, hint.vars ?? {}, style); else this.hint.plain('', style);
    this.fitHint();
    this.hintBg.setVisible(!!hint);
    if (hint) sizePill(this, this.hintBg, hint.kind, this.hint.textWidth * this.hint.scale + 44);
    // the rack lights up on my turn
    this.rackGlow.clear();
    if (myTurn) this.rackGlow.lineStyle(4, 0xffd23f, 0.85).strokeRoundedRect(W / 2 - (SLOTS * SLOT + 36) / 2 + 2, ROW_Y[0] - 56, SLOTS * SLOT + 32, 192, 18);
    // the pile I may take from grows on my draw
    const takeTop = this.cornerImgs[3];
    if (takeTop) takeTop.setScale(myTurn && this.phase === 'draw' ? 1 : 0.9);
    this.drawHud();
    this.setScore(this.scores[this.me] * 100);
  }

  /** The hint stays between the discard piles on either side (a long translation shrinks). */
  private fitHint(): void {
    this.hint.setScale(1);
    if (this.hint.textWidth > HINT_MAX) this.hint.setScale(HINT_MAX / this.hint.textWidth);
  }

  /** A word of warning in the hint's place (red), with a little jolt. */
  private flashHint(key: string): void {
    this.hint.set(key, {}, ST.hintBad);
    this.fitHint();
    const k = this.hint.scale;
    this.hintBg.setVisible(true);
    sizePill(this, this.hintBg, 'wait', this.hint.textWidth * k + 44);
    this.tweens.add({ targets: this.hint, scale: { from: k * 1.15, to: k }, duration: 220 });
  }

  /** The core's notices (a player left, came back, a new host) and the game's own, on a maple-rimmed groove at the top. */
  notice(message: string): void {
    const box = this.add.container(W / 2, 140).setDepth(9700).setScrollFactor(0);
    const lbl = label(this, 0, 0, message, ST.notice);
    const k = Math.min(1, (W - 160) / Math.max(1, labelWidth(message, ST.notice)));
    lbl.setScale(k);
    box.add([pill(this, 0, 2, 'wait', labelWidth(message, ST.notice) * k + 56, 56), lbl]);
    box.setAlpha(0).setScale(0.85);
    this.tweens.add({ targets: box, alpha: 1, scale: 1, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({ targets: box, alpha: 0, delay: 2200, duration: 500, onComplete: () => box.destroy() });
  }

  // ---------- player cards ----------
  private openCard(seat: number): void {
    if (this.isOver || isModalOpen(this) && !isPlayerCardOpen(this)) return;
    const s = this.seats[seat];
    const st = this.stats[seat];
    const you = seat === this.me;
    openPlayerCard(this, {
      name: you && !net.active ? t('you') : s.name,
      color: SEAT_COL[this.rel(seat)],
      portrait: s.portrait,
      character: s.bot ? null : s.character,
      bot: s.bot ? t('botLevel') : false,
      you,
      match: [
        { label: t('stPoints'), value: this.scores[seat] },
        { label: t('stHands'), value: st.won },
        { label: t('stOkey'), value: st.okey },
        { label: t('stPairs'), value: st.pairs },
        { label: t('stStreak'), value: st.streak },
        { label: t('stTiles'), value: this.hands[seat]?.length ?? 0 },
      ],
      lifetime: you ? lifetimeRows(currentGame().meta.id) : undefined,
    }, { onNext: () => this.openCard(this.next(seat)), theme: true });
  }

  // ---------- hand end ----------
  private endHand(win: { seat: number; kind: WinKind; withOkey: boolean; last: number; points?: number } | null): void {
    this.phase = 'over';
    this.botTimer?.remove();
    this.lastGain = [0, 0, 0, 0];
    let pts = 0;
    if (win) {
      pts = win.points ?? 2 * (win.kind === 'pairs' ? 2 : 1) * (win.withOkey ? 2 : 1);
      // refereed: the totals come from the referee's view
      if (!this.ref) this.scores[win.seat] += pts;
      this.lastGain[win.seat] = pts;
      for (let s = 0; s < 4; s++) {
        const st = this.stats[s];
        if (s === win.seat) {
          st.won++; st.streak++;
          if (win.withOkey) st.okey++;
          if (win.kind === 'pairs') st.pairs++;
        } else st.streak = 0;
      }
    }
    this.refresh();
    const token = ++this.endToken;
    const show = () => { if (token === this.endToken && this.phase === 'over' && !this.isOver) this.showHandPanel(win, pts); };
    if (!win) { this.sfx('bad', { volume: 0.4 }); this.time.delayedCall(500, show); return; }
    // the thrown tile flies to the middle; with the okey it is a celebration
    const from = this.isMine(win.seat) ? (() => {
      const img = this.sprites.get(win.last);
      const p = img ? { x: img.x, y: img.y } : SEAT_POS[0];
      const slot = this.rack.indexOf(win.last);
      if (slot >= 0) this.rack[slot] = null;
      img?.destroy();
      this.sprites.delete(win.last);
      return p;
    })() : SEAT_POS[this.rel(win.seat)];
    if (win.withOkey) this.celebrateOkey(win.seat, win.last, from, show);
    else {
      const fly = this.add.image(from.x, from.y, tileKey(this.tiles[win.last])).setDepth(110).setScale(this.isMine(win.seat) ? 1 : 0.5);
      this.overlay.push(fly);
      this.arc(fly, MID, 520, 80, (f) => fly.setScale(0.6 + 0.7 * f).setAngle(360 * f), () => {
        burst(this, MID.x, MID.y, [0xffd23f, 0xffffff], 24, 260);
        this.sfx(win.seat === this.me ? 'win' : 'chips', { volume: 0.6 });
        this.time.delayedCall(700, show);
      });
    }
    // solo: a bot congratulates me, or is pleased with itself
    if (!net.active) {
      const bots = [1, 2, 3];
      if (win.seat === this.me) this.chat.botSay(bots[Math.floor(Math.random() * 3)], win.withOkey ? 'lucky' : 'welldone', win.withOkey ? 0.7 : 0.45);
      else if (Math.random() < 0.5) this.chat.botSay(win.seat, 'haha', 0.3);
    }
  }

  /** "Finished with the okey! ×2": the okey flies to the middle in a golden glow. */
  private celebrateOkey(seat: number, id: number, from: { x: number; y: number }, then: () => void): void {
    const ov = this.overlay;
    const dim = this.add.rectangle(0, 0, W, 720, 0x000000, 0).setOrigin(0).setDepth(105);
    this.tweens.add({ targets: dim, fillAlpha: 0.45, duration: 400 });
    const glow = this.add.image(from.x, from.y, 'ok-glow').setTint(0xffc83d).setBlendMode(Phaser.BlendModes.ADD).setDepth(109).setScale(1).setAlpha(0.9);
    const fly = this.add.image(from.x, from.y, tileKey(this.tiles[id])).setDepth(110).setTint(0xfff1c4).setScale(this.isMine(seat) ? 1 : 0.5);
    ov.push(dim, glow, fly);
    this.sfx('draw', { volume: 0.6 });
    this.arc(fly, MID, 700, 120, (f) => {
      fly.setScale(0.7 + 1.0 * f).setAngle(720 * f);
      glow.setPosition(fly.x, fly.y).setScale(1 + 2.4 * f);
    }, () => {
      fly.setAngle(0);
      this.sfx('okeyfin', { volume: 0.8, exact: true });
      this.sfx('coins', { volume: 0.6 });
      flash(this, 0xffd23f, 180);
      shake(this, 0.01, 260);
      burst(this, MID.x, MID.y, [0xffd23f, 0xffc83d, 0xffffff], 70, 520);
      this.tweens.add({ targets: glow, scale: { from: 3.4, to: 3 }, alpha: { from: 1, to: 0.7 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: fly, scale: 1.85, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      for (let k = 0; k < 3; k++) {
        const ring = this.add.image(MID.x, MID.y, 'ok-ring').setTint(0xffd23f).setDepth(108).setScale(0.5).setAlpha(0.9);
        ov.push(ring);
        this.tweens.add({ targets: ring, scale: 4, alpha: 0, delay: k * 220, duration: 900, ease: 'Cubic.easeOut' });
      }
      // the banner: the theme's rack card, the title in gold, who threw it in ivory
      const band = themeCard(this, BANNER.x, BANNER.y, BANNER.w, BANNER.h).setDepth(111);
      const title = fitWidth(label(this, W / 2, BANNER.y - 24, t('okeyFinish'), ST.bannerTitle), BANNER.w - 90).setDepth(112);
      const who = new Line(this, W / 2, BANNER.y + 26).setDepth(112);
      if (seat === this.me) who.set('okeyFinishYou', {}, ST.bannerWho);
      else who.set('okeyFinishBy', { name: this.seats[seat].name }, ST.bannerWho);
      if (who.textWidth > BANNER.w - 90) who.setScale((BANNER.w - 90) / who.textWidth);
      ov.push(band, title, who);
      for (const o of [band, title, who]) {
        o.setAlpha(0);
        this.tweens.add({ targets: o, alpha: 1, duration: 220 });
      }
      this.tweens.add({ targets: title, scale: { from: title.scale * 0.4, to: title.scale }, duration: 420, ease: 'Back.easeOut' });
      if (seat === this.me) {
        // ×2 in painted gold, rising over the okey
        const x2 = new GlyphText(this, W / 2, 380, '×2', ST.x2).setDepth(113).setScale(0.3);
        ov.push(x2);
        this.tweens.add({ targets: x2, scale: 1, duration: 300, ease: 'Back.easeOut' });
        this.tweens.add({ targets: x2, y: 330, alpha: 0, delay: 900, duration: 700, ease: 'Quad.easeIn' });
      }
      this.time.delayedCall(2100, then);
    });
  }

  /**
   * The hand's result on the theme's rack card (screens.ts): the title, how the hand was won with
   * the points, the winning hand grouped with the last tile, and the four players' rows in the
   * rack's groove (this hand, the total and a bar), best first. Every line and digit is painted
   * ahead; only the names of players at an online table are live Text.
   */
  private showHandPanel(win: { seat: number; kind: WinKind; withOkey: boolean; last: number } | null, pts: number): void {
    this.clearOverlay();
    const ov: Phaser.GameObjects.GameObject[] = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => { ov.push(o); return o; };
    const D = 101;
    add(this.add.rectangle(0, 0, W, 720, 0x000000, 0.55).setOrigin(0).setDepth(100).setInteractive());
    add(themeCard(this, PANEL.x, PANEL.y, PANEL.w, PANEL.h).setDepth(D));
    const head = add(new Line(this, W / 2, 120).setDepth(D + 1));
    if (!win) head.set('pileOut', {}, ST.titleDraw);
    else if (win.seat === this.me) head.set('handWonYou', {}, ST.titleMe);
    else head.set('handWon', { name: this.seats[win.seat].name }, ST.titleOther);
    if (head.textWidth > PANEL.w - 100) head.setScale((PANEL.w - 100) / head.textWidth);
    if (win) {
      // how it was won, and the points: "Sets and runs · Finished with the okey   +4"
      const how = [win.kind === 'pairs' ? t('withPairs') : t('normalWin'), win.withOkey ? t('withOkey') : ''].filter(Boolean).join(' · ');
      const hw = labelWidth(how, ST.how), gap = 22;
      const gain = add(new GlyphText(this, 0, 168, `+${pts}`, ST.pts, 0).setDepth(D + 1));
      const x0 = W / 2 - (hw + gap + gain.textWidth) / 2;
      add(label(this, x0, 168, how, ST.how, 0).setDepth(D + 1));
      gain.setX(x0 + hw + gap);
      // the winning hand, grouped, and the thrown tile at the end
      const hand = this.hands[win.seat];
      const a = analyse(hand, this.tiles, this.okey);
      const order = win.kind === 'pairs' ? this.sortedIds(hand, 'pairs') : [...a.groups.flat(), ...a.loose];
      const ends = new Set<number>();
      if (win.kind === 'pairs') order.forEach((_, i) => { if (i % 2 === 1) ends.add(i); });
      else { let acc = 0; for (const g of a.groups) { acc += g.length; ends.add(acc - 1); } }
      const step = 52, sep = 14;
      const total = (order.length + 1) * step + (ends.size) * sep;
      let x = W / 2 - total / 2 + step / 2;
      let k = 0;
      order.forEach((id, i) => {
        const img = add(this.add.image(x, 234, tileKey(this.tiles[id])).setScale(0.72).setDepth(D + 1).setAlpha(0));
        if (faceOf(this.tiles[id], this.okey).wild) img.setTint(0xfff1c4);
        this.tweens.add({ targets: img, alpha: 1, y: { from: 208, to: 234 }, delay: 35 * k++, duration: 240, ease: 'Back.easeOut' });
        x += step;
        if (ends.has(i)) x += sep;
      });
      const last = add(this.add.image(x, 234, tileKey(this.tiles[win.last])).setScale(0.72).setDepth(D + 1).setAngle(8));
      if (win.withOkey) {
        last.setTint(0xfff1c4);
        const halo = add(this.add.image(x, 234, 'ok-glow').setTint(0xffc83d).setBlendMode(Phaser.BlendModes.ADD).setDepth(D).setScale(1.1));
        this.tweens.add({ targets: halo, alpha: 0.4, duration: 600, yoyo: true, repeat: -1 });
      }
      add(label(this, x, 285, t('lastTile'), ST.caption).setDepth(D + 1));
      if (win.seat === this.me) {
        burst(this, W / 2, 120, [0xffd23f, 0x5dff7a, 0xffffff], 50, 420);
        this.sfx('win', { volume: 0.6 });
      }
    }
    // the four players' points, best first
    const top = win ? 326 : 262;
    add(label(this, 300, top, t('player'), ST.col, 0).setDepth(D + 1));
    add(label(this, 760, top, t('thisHand'), ST.col).setDepth(D + 1));
    add(label(this, 900, top, t('total'), ST.col).setDepth(D + 1));
    const order = [0, 1, 2, 3].sort((a, b) => this.scores[b] - this.scores[a] || this.rel(a) - this.rel(b));
    const best = Math.max(...this.scores);
    order.forEach((seat, i) => {
      const y = top + 46 + i * 54;
      const r = this.rel(seat);
      add(this.add.image(ROW.w / 2 + 250, y, rowKey(this, seat === win?.seat ? 'win' : seat === this.me ? 'me' : 'base')).setDepth(D));
      add(avatar(this, 278, y, 34, { portrait: this.seats[seat].portrait, color: SEAT_COL[r], name: this.seats[seat].name, ring: SEAT_COL[r] }).setDepth(D + 1));
      // the leader wears a little crown on the portrait
      if (best > 0 && this.scores[seat] === best) add(this.add.image(266, y - 20, crownKey(this)).setAngle(-18).setDepth(D + 2));
      const name = add(fitWidth(label(this, 312, y, this.nameOf(seat), rowName(r), 0), 330).setDepth(D + 1));
      if (this.seats[seat].bot) {
        const tx = 312 + Math.min(330, labelWidth(this.nameOf(seat), rowName(r)) * name.scaleX) + 34;
        add(this.add.image(tx, y + 1, botTagKey(this)).setDepth(D + 1));
        add(label(this, tx, y, t('botTag'), ST.tag).setDepth(D + 2));
      }
      const g = this.lastGain[seat];
      add(new GlyphText(this, 760, y, g ? `+${g}` : '–', g ? ST.gain : ST.gainNone, 0.5, GAIN_GLYPHS).setDepth(D + 1));
      const tot = add(new GlyphText(this, 900, y, String(this.scores[seat]), ST.total).setDepth(D + 1));
      // a bar of the total
      const bar = add(this.add.graphics().setDepth(D + 1));
      const f = best > 0 ? this.scores[seat] / best : 0;
      bar.fillStyle(0x000000, 0.35).fillRoundedRect(940, y - 6, 74, 12, 6);
      if (f > 0) bar.fillStyle(SEAT_COL[r], 1).fillRoundedRect(940, y - 6, Math.max(12, 74 * f), 12, 6);
      if (g) this.tweens.add({ targets: tot, scale: { from: 1.6, to: 1 }, duration: 420, delay: 300, ease: 'Back.easeOut' });
    });

    for (const o of ov) if ('setAlpha' in o) {
      const v = o as unknown as Phaser.GameObjects.Components.Alpha;
      if (v.alpha === 1) { v.setAlpha(0); this.tweens.add({ targets: v, alpha: 1, duration: 200 }); }
    }
    this.overlay = ov;
    this.panelOpen = true;
    this.drawPanelControls();
  }

  /**
   * The bottom of the hand panel: the host (or solo player) gets NEXT HAND / RESULTS, everyone
   * else waits for the host. Drawn again when a table's host changes.
   */
  private drawPanelControls(): void {
    for (const o of this.panelCtl) o.destroy();
    this.overlay = this.overlay.filter((o) => !this.panelCtl.includes(o));
    this.panelCtl = [];
    if (this.phase !== 'over' || this.isOver || !this.panelOpen) return;
    const D = 101, by = 616;
    const last = this.hand + 1 >= this.handsPerMatch;
    const key = (act: () => void): TileKey => new TileKey(this, W / 2, by, {
      w: PANEL_KEY.w, h: PANEL_KEY.h, color: KEY_RED, label: last ? t('results') : t('nextHand'), style: ST.panelKey,
    }, act).setDepth(D + 2);
    if (this.ref) {
      // refereed: any player at the table deals the next hand (or ends the match)
      const btn = key(() => this.refNext(btn));
      this.panelCtl.push(btn);
      this.input.keyboard?.once('keydown-ENTER', () => { if (btn.active && !isModalOpen(this)) btn.press(); });
    } else if (!net.active || net.isHost) {
      const btn = key(() => {
        if (this.phase !== 'over' || this.isOver || (net.active && !net.isHost)) return;
        if (net.active) net.send('next', { hand: this.hand + 1, last });
        if (last) this.finishMatch();
        else { this.hand++; this.startHand(); }
      });
      this.panelCtl.push(btn);
      this.input.keyboard?.once('keydown-ENTER', () => { if (btn.active && !isModalOpen(this)) btn.press(); });
    } else {
      this.panelCtl.push(label(this, W / 2, by, t('waitHostHand'), ST.wait).setDepth(D + 1));
    }
    this.overlay.push(...this.panelCtl);
  }

  private clearOverlay(): void {
    for (const o of this.overlay) { this.tweens.killTweensOf(o); o.destroy(); }
    this.overlay = [];
    this.panelCtl = [];
    this.panelOpen = false;
  }

  private finishMatch(): void {
    this.clearOverlay();
    // a first place shared with others is still a win (the title names everyone on it; screens.ts,
    // which also paints every solo title ahead)
    const { win, title } = matchTitle(this.scores, this.me, (s) => this.nameOf(s));
    this.setScore(this.scores[this.me] * 100);
    recordMatch(currentGame().meta.id, { won: win, score: this.score });
    this.endGame({ win, title, delay: 300 });
  }

  // ---------- online ----------
  private bindNet(): void {
    if (!net.active) return;
    if (this.ref) { this.bindReferee(); return; }
    net.onScene(this, 'act', (a: Act, from: number) => {
      if (!a || typeof a.s !== 'number' || typeof a.n !== 'number') return;
      if (typeof a.h === 'number' && a.h !== this.hand) {
        // a move of a later hand: this game missed the start of it
        if (a.h > this.hand) this.askSync();
        return;
      }
      if (this.apply(a)) {
        // the host's bot played my seat: the table took me for gone, so take it back and resync
        if (a.s === this.me && a.x === 2 && from !== this.me && !this.away.has(this.me)) this.askSync();
        // the host plays my late turn to its end: my game must not throw a tile of its own now
        if (a.s === this.me && a.x === 1 && this.turn === this.me && this.phase !== 'over') {
          this.yielded = true;
          this.notice(t('timeUp'));
          this.refresh();
        }
        return;
      }
      if (this.phase === 'over') return;
      if (a.n > this.log.length) { this.askSync(); return; }
      // The same place in the log holds another move: the current host's move for a late player
      // wins (their own game may have played it too, a moment too late). Replay the hand with it.
      const mine = this.log[a.n];
      if (a.x && from === net.hostSeat && mine && mine.s === a.s && (mine.a !== a.a || mine.id !== a.id)) {
        this.replay([...this.log.slice(0, a.n), a]);
      }
    });
    net.onScene(this, 'next', (d: { hand: number; last: boolean }) => {
      if (net.isHost || !d || this.isOver || typeof d.hand !== 'number' || d.hand <= this.hand) return;
      if (d.last) this.finishMatch();
      else { this.hand = d.hand; this.startHand(); }
    });
    // a player who came back (their menu) or who lost track asks for the table; every game takes
    // them back, the host answers with the whole table so far
    net.onScene(this, 'hello', (_d: unknown, from: number) => {
      if (typeof from !== 'number' || from === this.me) return;
      this.seatBack(from);
      if (!net.isHost) return;
      const over = this.phase === 'over';
      net.send('sync', {
        seat: from, base: this.base, hand: this.hand, startDealer: this.startDealer,
        // the replayed log scores a finished hand again, so send the totals from before it
        scores: over ? this.handStart.scores : this.scores, stats: over ? this.handStart.stats : this.stats, log: this.log,
        away: [...this.away], back: [...this.back],
      } satisfies SyncData);
    });
    net.onScene(this, 'sync', (d: SyncData) => {
      if (!d || d.seat !== this.me || !Array.isArray(d.log)) return;
      this.applySync(d);
    });
    // protocol 2.7: the host left and another player took over
    net.onHostChange(this, () => {
      const was = this.wasHost;
      this.wasHost = net.isHost;
      if (net.isHost && !was) {
        // I host now: from my own copy of the table (every game applied the same moves) I play
        // the bots and the absent seats, run their clocks and start the next hand
        if (this.phase === 'over') this.drawPanelControls();
        else this.nextAction();
      } else if (!net.isHost && was) {
        // another player hosts now (I was cut off for a while): stop playing anyone else's seat
        // and take the table from the new host, in case moves crossed meanwhile
        this.botTimer?.remove(); this.botTimer = null;
        this.drawPanelControls();
        this.askSync(true);
      }
    });
  }

  /** Asks the host for the whole table (at most every 3 s). */
  private askSync(now = false): void {
    if (net.isHost || this.isOver) return;
    const at = this.time.now;
    if (!now && at - this.syncAsked < 3000) return;
    this.syncAsked = at;
    net.send('hello', { seat: this.me });
  }

  /** A player is back: their seat is theirs again now, or when their current turn ends. */
  private seatBack(seat: number): void {
    if (!this.away.has(seat)) return;
    if (this.turn === seat && this.phase !== 'over') this.back.add(seat);
    else this.away.delete(seat);
    this.refresh();
  }

  private flushBack(): void {
    if (!this.back.size) return;
    for (const seat of this.back) this.away.delete(seat);
    this.back.clear();
  }

  protected onSeatLeave(seat: number): void {
    // refereed: the server plays a seat whose player left; the view marks it away
    if (seat === this.me || this.ref) return;
    this.away.add(seat);
    this.back.delete(seat);
    this.refresh();
    // the host plays the empty seat until its player comes back
    if (net.isHost && this.turn === seat && this.phase !== 'over') this.nextAction();
  }

  protected onSeatJoin(seat: number): void {
    if (this.ref) return;
    // their page is back: from the next turn on the seat is theirs again; their game restarts
    // and says "hello" for the table (seatBack runs again then, harmlessly)
    this.seatBack(seat);
  }

  /** Replays the host's table: the same seed and the same actions. */
  private applySync(d: SyncData): void {
    this.base = d.base;
    this.startDealer = d.startDealer;
    this.hand = d.hand;
    this.scores = [...d.scores];
    if (Array.isArray(d.stats) && d.stats.length === 4) this.stats = d.stats.map((s) => ({ ...s }));
    // the totals from before the hand (scores only change when a hand ends)
    this.handStart = { scores: [...this.scores], stats: this.stats.map((s) => ({ ...s })) };
    this.away = new Set(Array.isArray(d.away) ? d.away.filter((x) => typeof x === 'number') : []);
    this.back = new Set(Array.isArray(d.back) ? d.back.filter((x) => typeof x === 'number') : []);
    this.replay(d.log);
  }

  /** Deals the hand again from its seed and applies the moves; the totals are those from before the hand. */
  private replay(log: Act[]): void {
    this.scores = [...this.handStart.scores];
    this.stats = this.handStart.stats.map((s) => ({ ...s }));
    const away = new Set(this.away), back = new Set(this.back);
    this.startHand();
    // startHand hands back the returning seats; the replay keeps the table's view of them
    this.away = away; this.back = back;
    this.botTimer?.remove();
    this.turnSeat = -1;
    this.yielded = false;
    this.replaying = true;
    try {
      for (const a of log) this.apply(a);
    } finally {
      this.replaying = false;
    }
    if (this.turnSeat !== this.turn) {
      // no move yet (or the turn did not change): the current turn starts now, without handing
      // back a seat whose turn a bot is still finishing
      this.turnSeat = this.turn;
      this.turnStarted = this.time.now;
      this.autoAt = 0;
      this.lastTick = 0;
    }
    if (this.myTurn() && this.phase !== 'over') this.myTurnCue();
    this.layoutRack();
    this.refresh();
  }

  // ---------- server referee (protocol 2.10) ----------
  // At a refereed table the platform's server deals, keeps every rack and the pile, checks each
  // move and plays the bots and the seats of players who are away. This game is a thin client: it
  // sends the player's moves (`move`), the host's `start` and anyone's `next`, and draws the
  // referee's state (GHA_REFEREE_STATE): the public view and this player's own rack. The moves in
  // the view's log play out one by one (another seat's draw as a face-down tile), then the screen
  // settles on the view. The player's own arrangement of the rack is kept: only tiles that came
  // or went move.

  private bindReferee(): void {
    net.onRefereeState(this, (st) => {
      // a turn that just started here tells how far this clock is from the server's
      const v = readView(st.view);
      if (v && v.turnStartedAt !== this.refTurnKey) {
        this.refTurnKey = v.turnStartedAt;
        const seen = Date.now() - v.turnStartedAt;
        refClockOffset = refClockOffset === null ? seen : Math.min(refClockOffset, seen);
      }
      this.refSync();
    });
    // protocol 2.7: a new host deals when nobody has yet
    net.onHostChange(this, () => { if (net.isHost && this.refAwaitNew) this.refStart(); });
  }

  /** The round starts: the host deals (or, after a finished match, the next one); everyone waits for the state. */
  private refBegin(): void {
    this.hands = [[], [], [], []];
    this.pile = [];
    this.discards = [[], [], [], []];
    this.rack = new Array(SLOTS * 2).fill(null);
    this.log = [];
    // nothing to play until the referee's deal arrives ("Dealing the tiles…")
    this.phase = 'over';
    this.turn = 0;
    const v = readView(net.refereeState?.view);
    this.refAwaitNew = !v || v.phase === 'done';
    if (this.refAwaitNew) this.refStart();
    this.refresh();
    this.refSync();
  }

  private refStart(): void {
    if (!net.isHost || this.isOver) return;
    const round = this.refRound;
    void net.refereeAct('start').then((r) => {
      if (round !== this.refRound || r.ok || this.isOver || !this.refAwaitNew) return;
      if (r.reason === 'not-host') return;
      // a network failure: ask again a few times
      if (++this.refStartTries < 5) this.time.delayedCall(2000, () => { if (round === this.refRound && this.refAwaitNew) this.refStart(); });
      else this.refSay(t('refNetwork'));
    });
  }

  /** A short word about a refused act, across the top (the turn hint is redrawn with every state). */
  private refSay(text: string): void {
    this.refToast = text;
    this.notice(text);
    this.sfx('bad', { volume: 0.4 });
  }

  /** The server's clock now, as far as this device can tell. */
  private refServerNow(): number {
    return Date.now() - (refClockOffset ?? 0);
  }

  /** Runs refSync after `ms` (one pending step at a time). */
  private refLater(ms: number): void {
    if (this.refTimer) return;
    const round = this.refRound;
    this.refTimer = this.time.delayedCall(Math.max(0, ms), () => {
      this.refTimer = null;
      if (round === this.refRound) this.refSync();
    });
  }

  /**
   * Brings the screen one step closer to the referee's latest state: deals a new hand, plays the
   * next move of the log, or settles on the view (and ends the hand or the match).
   */
  private refSync(): void {
    if (!this.ref || this.isOver || this.refTimer) return;
    const st = net.refereeState;
    const v = readView(st?.view);
    if (!st || !v) return;
    if (this.refAwaitNew) {
      if (v.phase === 'done') return;
      this.refAwaitNew = false;
    }
    let rack = readRack(st.rack);
    // the view and my rack belong together when their revisions match; the lagging part comes next
    if (st.viewRev !== st.rackRev) {
      const now = this.time.now;
      if (!this.refApartSince) this.refApartSince = now;
      if (now - this.refApartSince < 1500) { this.refLater(200); return; }
    } else this.refApartSince = 0;
    if (rack && rack.hand !== v.hand) rack = null;
    // my throw is on its way: wait until the referee has it (or refused it)
    if (this.refOpt && v.hand === this.hand && v.log.length <= this.refOpt.n && (v.phase === 'draw' || v.phase === 'discard')) return;

    const now = this.time.now;
    if (!this.refDealt || v.hand !== this.hand) {
      // a new hand: the last one's result stays up a moment first
      if (this.refDealt && this.phase === 'over' && now < this.refHoldUntil) { this.refLater(this.refHoldUntil - now); return; }
      this.refDeal(v, rack);
      return;
    }
    if (this.phase === 'over') {
      // the hand's result is up: the match ends once someone pressed RESULTS
      this.refView = v;
      this.scores = [...v.scores];
      if (v.phase === 'done') {
        if (now < this.refHoldUntil) { this.refLater(this.refHoldUntil - now); return; }
        this.finishMatch();
      }
      return;
    }
    // my screen must show a beginning of the referee's log; anything else (a refused move, a
    // turn the referee played for me meanwhile) is drawn again from the view
    const n = this.log.length;
    if (n > v.log.length || this.log.some((e, i) => !sameEntry(e, v.log[i]))) {
      this.refSnap(v, rack);
    } else if (n < v.log.length) {
      const e = v.log[n];
      this.refLive = false;
      if (this.refOpt && n >= this.refOpt.n) this.refOpt = null;
      this.refPlay(e, v, rack);
      const left = v.log.length - this.log.length;
      this.refLater(left > 8 ? REF_STEP_FAST_MS : e.s === this.me ? REF_STEP_MINE_MS : REF_STEP_MS);
      return;
    }
    this.refOpt = null;
    this.refShownRev = st.viewRev;
    this.refSettle(v, rack);
  }

  /** Deals the referee's hand: the deal animation, then the moves already made play out. */
  private refDeal(v: RefView, rack: RefRack | null): void {
    this.clearOverlay();
    this.endToken++;
    this.refDealt = true;
    this.refLive = false;
    this.refOpt = null;
    this.refDrop = null;
    this.refView = v;
    this.hand = v.hand;
    this.handsPerMatch = v.handsPerMatch;
    this.turnMs = v.turnMs;
    this.dealer = v.dealer;
    this.indicator = v.indicator;
    this.okey = { ...v.okey };
    this.selected = null;
    this.turnSeat = -1;
    this.panelCtl = [];
    this.finCache = { key: '', fin: null };
    this.lastGain = [0, 0, 0, 0];
    this.scores = [...v.scores];
    this.handStart = { scores: [...this.scores], stats: this.stats.map((s) => ({ ...s })) };
    this.away = new Set([0, 1, 2, 3].filter((s) => v.away[s] && !this.seats[s].bot));
    for (const s of this.sprites.values()) s.destroy();
    this.sprites.clear();
    for (const c of [...this.cornerImgs, ...this.cornerUnder]) c?.destroy();
    this.cornerImgs = [null, null, null, null];
    this.cornerUnder = [null, null, null, null];
    this.indImg.setTexture(tileKey(this.tiles[this.indicator]));
    this.tweens.add({ targets: this.indImg, scale: { from: 0.4, to: 1 }, duration: 420, ease: 'Back.easeOut' });
    // a fresh hand in which I have not moved yet starts from the deal, and the moves since (the
    // bots', the other players') play out after it; otherwise (a reload, a hand the referee
    // played for me) the table is drawn as it is now
    const live = v.phase === 'draw' || v.phase === 'discard';
    const fromDeal = live && !!rack && !v.log.some((e) => e.s === this.me);
    let mine: number[];
    if (fromDeal) {
      this.log = [];
      this.discards = [[], [], [], []];
      this.turn = this.dealer;
      this.phase = 'discard';
      this.pile = new Array(v.pile + v.log.filter((e) => e.a === 'draw').length).fill(-1);
      this.hands = [0, 1, 2, 3].map((s) => new Array(s === this.dealer ? 15 : 14).fill(-1));
      mine = rack!.rack;
    } else {
      this.log = v.log.map((e, n) => ({ ...e, n }));
      this.discards = v.discards.map((d) => [...d]);
      this.turn = v.turn;
      this.phase = v.phase === 'draw' ? 'draw' : 'discard';
      this.pile = new Array(v.pile).fill(-1);
      this.hands = v.racks.map((k) => new Array(k).fill(-1));
      mine = rack?.rack ?? [];
      for (let s = 0; s < 4; s++) this.refreshCorner(s);
    }
    this.hands[this.me] = [...mine];
    this.rack = new Array(SLOTS * 2).fill(null);
    this.sortedIds(mine, 'runs').forEach((id, i) => {
      this.rack[i] = id;
      const p = this.slotPos(i);
      const img = this.tileSprite(id, PILE.x, PILE.y);
      img.setScale(0.6).setAlpha(0);
      this.tweens.add({ targets: img, x: p.x, y: p.y, scale: 1, alpha: 1, duration: 380, delay: 30 * i, ease: 'Cubic.easeOut' });
    });
    for (let r = 1; r < 4; r++) this.tweens.add({ targets: this.seatUi[r].backs, alpha: { from: 0, to: 1 }, duration: 500, delay: 120 * r });
    this.sfx('shuffle', { volume: 0.5 });
    this.refresh();
    this.refLater(fromDeal ? 750 : 0);
  }

  /** Plays one move of the referee's log on the screen. */
  private refPlay(e: RefEntry, v: RefView, rack: RefRack | null): void {
    const s = e.s;
    const mine = s === this.me;
    const n = this.log.length;
    this.log.push({ ...e, n });
    if (mine && e.auto && e.a !== 'draw') this.notice(t('timeUp'));
    if (e.a === 'finish') return;   // the hand ends when the screen settles on the view
    if (e.a === 'draw') {
      this.phase = 'discard';
      if (!this.pile.length) return;   // the centre ran out: the hand ends with no winner
      this.pile.pop();
      let id = -1;
      if (mine) {
        // the drawn tile: in my rack now (or thrown later in the log) and not on my screen yet
        const later = v.log.slice(n + 1).filter((x) => x.s === this.me);
        const taken = new Set(later.filter((x) => x.a === 'take').map((x) => x.id));
        const pool = [...(rack?.rack ?? []), ...later.filter((x) => x.a !== 'take').map((x) => x.id ?? -1)];
        id = pool.find((x) => x >= 0 && !taken.has(x) && !this.hands[this.me].includes(x)) ?? -1;
        if (id < 0) { this.refDrop = null; this.refTurn(); return; }   // settled from the rack later
        this.dropAt = this.refDrop;
        this.refDrop = null;
      }
      this.hands[s].push(mine ? id : -1);
      this.animateDraw(s, id, null);
    } else if (e.a === 'take') {
      const from = this.prev(s);
      this.discards[from].pop();
      this.phase = 'discard';
      this.hands[s].push(mine ? e.id! : -1);
      if (mine) { this.dropAt = this.refDrop; this.refDrop = null; }
      this.animateDraw(s, e.id!, from);
    } else {
      const hand = this.hands[s];
      if (mine) { const k = hand.indexOf(e.id!); if (k >= 0) hand.splice(k, 1); } else hand.pop();
      this.discards[s].push(e.id!);
      this.animateDiscard(s, e.id!);
      this.turn = this.next(s);
      this.phase = 'draw';
    }
    this.refTurn();
  }

  /** A new turn on the screen: the clock restarts and I hear when it is mine. */
  private refTurn(): void {
    if (this.turn !== this.turnSeat) {
      this.turnSeat = this.turn;
      this.turnStarted = this.time.now;
      this.lastTick = 0;
      if (this.turn === this.me && this.phase !== 'over') this.myTurnCue();
    }
    this.refresh();
  }

  /** The screen drifted from the referee (a refused move, a turn played for me): draw the table again from the view. */
  private refSnap(v: RefView, rack: RefRack | null): void {
    this.log = v.log.map((e, n) => ({ ...e, n }));
    this.refOpt = null;
    this.refDrop = null;
    this.dropAt = null;
    this.phase = v.phase === 'draw' ? 'draw' : 'discard';
    this.turn = v.turn;
    for (let s = 0; s < 4; s++) this.discards[s] = [...v.discards[s]];
    for (let s = 0; s < 4; s++) this.refreshCorner(s);
    this.pile = new Array(v.pile).fill(-1);
  }

  /** The log has played out: the screen takes everything else from the view (and the hand may end). */
  private refSettle(v: RefView, rack: RefRack | null): void {
    this.refView = v;
    this.handsPerMatch = v.handsPerMatch;
    this.turnMs = v.turnMs;
    this.scores = [...v.scores];
    this.away = new Set([0, 1, 2, 3].filter((s) => v.away[s] && !this.seats[s].bot));
    this.pile = new Array(v.pile).fill(-1);
    for (let s = 0; s < 4; s++) {
      const same = this.discards[s].length === v.discards[s].length && this.discards[s].every((id, i) => id === v.discards[s][i]);
      if (!same) { this.discards[s] = [...v.discards[s]]; this.refreshCorner(s); }
      if (s !== this.me) this.hands[s] = new Array(v.racks[s]).fill(-1);
    }
    if (v.phase === 'over' || v.phase === 'done') {
      // the hand is over: its result (the winner's rack is public now), then the next hand or the match's end
      this.refLive = false;
      if (v.win) this.hands[v.win.seat] = [...v.win.rack];
      const win: RefWin | null = v.win;
      this.refHoldUntil = this.time.now + REF_HOLD_MS + (win?.withOkey ? 2100 : win ? 1200 : 500);
      this.endHand(win ? { seat: win.seat, kind: win.kind, withOkey: win.withOkey, last: win.last, points: win.points } : null);
      if (v.phase === 'done') this.refLater(this.refHoldUntil - this.time.now + 50);
      return;
    }
    this.turn = v.turn;
    this.phase = v.phase;
    if (rack) this.refFitRack(rack.rack);
    this.refLive = true;
    this.refTurn();
  }

  /**
   * Makes my rack hold exactly these tiles, keeping where the player put each one: tiles that went
   * are taken off, new ones go to a free slot (a tile coming back from a refused throw to its old one).
   */
  private refFitRack(ids: number[]): void {
    const want = new Set(ids);
    this.rack.forEach((id, i) => {
      if (id === null || want.has(id)) return;
      this.rack[i] = null;
      this.sprites.get(id)?.destroy();
      this.sprites.delete(id);
      if (this.selected === id) this.selected = null;
    });
    for (const id of ids) {
      if (this.rack.includes(id)) continue;
      let slot = this.refBack?.id === id ? this.refBack.slot : -1;
      if (slot < 0 || this.rack[slot] !== null) slot = this.rack.indexOf(null);
      if (slot < 0) continue;
      this.rack[slot] = id;
      this.sprites.get(id)?.destroy();
      const p = this.slotPos(slot);
      this.tileSprite(id, p.x, p.y);
    }
    this.refBack = null;
    this.hands[this.me] = this.rack.filter((x): x is number => x !== null);
    this.layoutRack();
  }

  /** My move: a throw shows at once, a draw or a finish when the referee's state comes. */
  private refMove(a: Act): void {
    if (this.refBusy || a.s !== this.me || !this.refLive) return;
    // an accepted move the screen does not show yet (its state has not arrived, or the view came
    // and my rack is still on its way): a second tap would only be refused
    if (this.refShownRev < this.refAwaitRev) return;
    const move: Record<string, unknown> = a.a === 'draw' || a.a === 'take' ? { a: a.a } : { a: a.a, id: a.id };
    if (a.a === 'discard' && a.id !== undefined) {
      const n = this.log.length;
      this.refOpt = { n, id: a.id, slot: this.rack.indexOf(a.id) };
      this.refBack = { id: a.id, slot: this.refOpt.slot };
      this.refLive = false;
      this.refPlay({ s: this.me, a: 'discard', id: a.id }, this.refView!, null);
    } else if (a.a === 'draw' || a.a === 'take') this.refDrop = this.dropAt;
    this.refBusy = true;
    const round = this.refRound;
    void net.refereeAct('move', { move }).then((r) => {
      if (round !== this.refRound) return;
      this.refBusy = false;
      if (r.ok) { this.refAwaitRev = r.rev ?? 0; this.refSync(); return; }
      // refused: back to the referee's table, with a word when it helps the player
      this.refOpt = null;
      this.refDrop = null;
      const reason = r.reason ?? '';
      const say = reason === 'not-your-turn' ? t('refNotTurn') : reason === 'not-finished' ? t('cantFinish') : NETWORK_REASONS.has(reason) ? t('refNetwork') : '';
      if (say && !this.isOver) this.refSay(say);
      if (this.refTimer) { this.refTimer.remove(); this.refTimer = null; }
      this.refSync();
    });
  }

  /** NEXT HAND / RESULTS on the hand's panel: any player at the table may press it. */
  private refNext(btn: TileKey): void {
    if (this.refBusy || this.phase !== 'over' || this.isOver) return;
    this.refBusy = true;
    btn.setAlpha(0.5);
    const round = this.refRound;
    void net.refereeAct('next', { hand: this.hand }).then((r) => {
      if (round !== this.refRound) return;
      this.refBusy = false;
      if (btn.active) btn.setAlpha(1);
      if (!r.ok && NETWORK_REASONS.has(r.reason ?? '')) this.refSay(t('refNetwork'));
      this.refSync();
    });
  }

  /**
   * A safety net for the platform page, which claims overdue turns itself: when a turn is still
   * not played well past its clock and the grace, the next present player's game asks the referee
   * to play it (once per turn; an early or doubled claim is only refused).
   */
  private refClaimOverdue(): void {
    const v = this.refView;
    if (!v || !this.refLive || this.isOver || (v.phase !== 'draw' && v.phase !== 'discard')) return;
    if (this.refClaimed === v.turnStartedAt) return;
    if (this.refServerNow() - v.turnStartedAt < v.turnMs + REF_GRACE_MS + REF_CLAIM_EXTRA_MS) return;
    let claimer = this.next(v.turn);
    while (claimer !== v.turn && (this.seats[claimer].bot || v.away[claimer])) claimer = this.next(claimer);
    if (claimer !== this.me) return;
    this.refClaimed = v.turnStartedAt;
    void net.refereeAct('timeout');
  }

  updateGame(): void {
    // turn-based: everything runs on events; the okey's glow follows its tile, and the turn clock
    for (const img of this.sprites.values()) {
      const halo = img.getData('halo') as Phaser.GameObjects.Image | undefined;
      if (halo) halo.setPosition(img.x, img.y).setVisible(img.visible);
    }
    this.drawTurnClock();
    if (this.ref) this.refClaimOverdue();
  }

  /** A ring around the player to act: a countdown for people online, a spinner for bots. */
  private drawTurnClock(): void {
    const g = this.fxG;
    g.clear();
    if (this.phase === 'over' || this.turnSeat < 0) return;
    const seat = this.turn;
    const r = this.rel(seat);
    const now = this.time.now;
    let spent = now - this.turnStarted;
    let timed = net.active && this.isHuman(seat);
    // refereed: the clock of the referee's turn (display only: the server plays an overdue turn)
    const v = this.refView;
    if (this.ref) {
      timed = timed && this.refLive && !!v && v.turn === seat;
      if (timed && v) spent = Math.max(0, this.refServerNow() - v.turnStartedAt);
    }
    const left = timed ? Math.max(0, 1 - spent / this.turnMs) : 1;
    // the host plays the automatic move for a player whose own game missed the clock (a throttled tab)
    if (timed && seat !== this.me && net.isHost && spent > this.turnMs + GRACE_MS && now - this.autoAt > 450) this.autoPlay(seat);
    const col = left < 0.2 ? 0xff5a5a : left < 0.45 ? 0xffd23f : 0x5dff7a;
    if (r !== 0) {
      const p = SEAT_POS[r], rad = AVATAR / 2 + 10;
      const pulse = 1 + Math.sin(now / 160) * 0.04;
      g.lineStyle(6, 0x000000, 0.35).strokeCircle(p.x, p.y, rad * pulse);
      if (timed) {
        g.lineStyle(6, col, 1).beginPath().arc(p.x, p.y, rad, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2).strokePath();
      } else {
        // a bot thinking: a spinning arc
        const a = (now / 260) % (Math.PI * 2);
        g.lineStyle(6, 0xffd23f, 1).beginPath().arc(p.x, p.y, rad * pulse, a, a + Math.PI * 1.2).strokePath();
      }
    }
    // the active chip in the HUD carries a thin timer line
    const cx = CHIP_X[r];
    if (timed) g.fillStyle(col, 0.95).fillRoundedRect(cx - CHIP_W / 2 + 16, HUD_Y + 18, (CHIP_W - 32) * left, 4, 2);
    if (seat !== this.me) return;
    if (timed) {
      // my clock under the hint, ticking in the last five seconds
      g.fillStyle(0x000000, 0.35).fillRoundedRect(W / 2 - 120, 422, 240, 8, 4);
      g.fillStyle(col, 1).fillRoundedRect(W / 2 - 120, 422, 240 * left, 8, 4);
      const secs = Math.ceil((this.turnMs - spent) / 1000);
      if (secs <= 5 && secs > 0 && secs !== this.lastTick) { this.lastTick = secs; this.sfx('tick', { volume: 0.45, exact: true }); }
      if (left <= 0 && now - this.autoAt > 450) this.autoPlay();
    } else if (!net.active && !this.slowSaid && spent > this.turnMs * SLOW_FRAC) {
      // solo: a bot gently asks me to hurry (once a hand, and not always)
      this.slowSaid = true;
      this.chat.botSay(this.next(this.me), 'hurry', 0.6);
    }
  }
}
