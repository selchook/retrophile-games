import Phaser from 'phaser';
import {
  analyse, botDiscard, botTakesDiscard, deal, faceOf, findFinish, makeTiles, rng, BOT_NORMAL,
  type BotSkill, type Tile,
} from './logic';
import { RIVAL_RACK, TILE_H, TILE_W, makeRack, makeRivalRack, makeTable, makeTiles as makeTileArt, tileKey } from './art';

// The table's view, shared by the Play scene and the menu's live backdrop (DemoTable below): the
// layout, the felt and the rack, the middle pile and the indicator, the discard corners, the
// others' racks, the arc a tile flies along, the rack's sort and the bots' choice of move.
// The rules stay in logic.ts (never edited here); the bots' choice is the Play scene's own.

// ---------- layout (landscape 1280 × 720) ----------
export const W = 1280;
export const H = 720;
export const SLOT = 76;
/** Slots per rack row. */
export const SLOTS = 14;
export const ROW_Y = [566, 660];
export const RACK_X0 = W / 2 - (SLOTS * SLOT) / 2 + SLOT / 2;
export const PILE = { x: 586, y: 296 };
export const IND = { x: 694, y: 296 };
export const MID = { x: 640, y: 296 };
/** Where each relative seat sits: 0 me (bottom), 1 right, 2 top, 3 left. */
export const SEAT_POS = [{ x: 640, y: 520 }, { x: 1180, y: 282 }, { x: 420, y: 128 }, { x: 100, y: 282 }];
/** The middle of each relative seat's rack: mine at the bottom, the others' in front of them. */
export const RACK_POS = [{ x: 640, y: 613 }, { x: 1006, y: 304 }, { x: 676, y: 128 }, { x: 274, y: 304 }];
/** A hand holds one tile more than its fourteen while it is about to throw. */
const MAX_TILES = 15;
/** Discard corner between relative seat r and the next one. */
export const CORNER = [{ x: 1086, y: 440 }, { x: 1086, y: 176 }, { x: 194, y: 176 }, { x: 194, y: 440 }];
/** Seat colours by relative seat (me, right, top, left): avatar rings, HUD chips, cards. */
export const SEAT_COL = [0x3ec7e6, 0xff7a6b, 0xffc83d, 0xb18cff];
export const SEAT_HEX = ['#3ec7e6', '#ff7a6b', '#ffc83d', '#b18cff'];
/** How long a bot thinks before its move (ms). */
export const BOT_DELAY = [650, 1150];
export const TILE_FONT = '"Fredoka", "Nunito", sans-serif';

type Pt = { x: number; y: number };
/** Puts a new object where it belongs: the scene itself, or the menu backdrop's layer. */
export type Add = <T extends Phaser.GameObjects.GameObject>(o: T) => T;
const direct: Add = (o) => o;

/** Where rack slot i is (two rows of SLOTS). */
export function slotPos(i: number): Pt {
  return { x: RACK_X0 + (i % SLOTS) * SLOT, y: ROW_Y[Math.floor(i / SLOTS)] };
}

/** The felt table and my wooden rack (and every tile texture). */
export function drawFelt(scene: Phaser.Scene, add: Add = direct): void {
  makeTileArt(scene, TILE_FONT);
  makeRivalRack(scene);
  add(scene.add.image(0, 0, makeTable(scene, W, H)).setOrigin(0).setDepth(-10));
  add(scene.add.image(W / 2, (ROW_Y[0] + ROW_Y[1]) / 2 + 2, makeRack(scene, SLOTS * SLOT + 36, 196)).setDepth(-5));
}

/** The middle pile (a stack of backs, its top tile returned) and the indicator, face down until dealt. */
export function drawCentre(scene: Phaser.Scene, add: Add = direct): { pileImg: Phaser.GameObjects.Image; indImg: Phaser.GameObjects.Image } {
  for (let i = 0; i < 4; i++) add(scene.add.image(PILE.x - i * 1.5, PILE.y - i * 2.5, 'ok-t-back').setDepth(1));
  const pileImg = add(scene.add.image(PILE.x - 6, PILE.y - 10, 'ok-t-back').setDepth(2));
  const indImg = add(scene.add.image(IND.x, IND.y, 'ok-t-back').setDepth(2).setAngle(8));
  return { pileImg, indImg };
}

/** The four discard corners' faint frames, each in its seat's colour. */
export function drawCornerFrames(scene: Phaser.Scene, add: Add = direct): void {
  for (let r = 0; r < 4; r++) {
    const c = CORNER[r];
    const g = add(scene.add.graphics().setDepth(0));
    g.lineStyle(2, SEAT_COL[r], 0.28).strokeRoundedRect(c.x - TILE_W / 2 - 6, c.y - TILE_H / 2 - 6, TILE_W + 12, TILE_H + 12, 10);
  }
}

/**
 * Relative seat r's istaka (empty for my own seat, whose rack is the big one): its wooden back
 * towards me and the backs of its tiles standing over it, turned to face its player. Its centre is
 * where that seat's tiles fly to and from.
 */
export function seatRack(scene: Phaser.Scene, r: number, add: Add = direct): Phaser.GameObjects.Container {
  const p = RACK_POS[r];
  const rack = add(scene.add.container(p.x, p.y).setDepth(3));
  if (r === 0) return rack;
  const tiles: Phaser.GameObjects.Image[] = [];
  rack.add(scene.add.image(0, 0, 'ok-rr-bed').setScale(0.5));
  // up to fifteen tiles in three groups, as a player sorts them; each stands a hair out of line
  const step = RIVAL_RACK.tileW + 0.6, gap = 7, groups = [[4, 9], [5, 11], [3, 8]][r - 1];
  for (let k = 0; k < MAX_TILES; k++) {
    const x = -RIVAL_RACK.w / 2 + 18 + k * step + groups.filter((g) => k >= g).length * gap;
    tiles.push(scene.add.image(x, -7 + ((k * 7 + r * 3) % 3) * 0.6, 'ok-rr-tile').setScale(0.5));
  }
  rack.add(tiles);
  rack.add(scene.add.image(0, 18, 'ok-rr-back').setScale(0.5));
  rack.setData('tiles', tiles).setAngle(r === 1 ? 90 : r === 3 ? -90 : 0);
  setRackCount(rack, SLOTS);
  return rack;
}

/** How many tiles stand on a rival's rack. */
export function setRackCount(rack: Phaser.GameObjects.Container, n: number): void {
  (rack.getData('tiles') as Phaser.GameObjects.Image[] | undefined)?.forEach((img, k) => img.setVisible(k < n));
}

/** The top of a discard pile in corner r, and a hint of the tile under it. */
export function cornerTiles(
  scene: Phaser.Scene, r: number, pile: number[], tiles: Tile[], okey: { color: number; num: number }, add: Add = direct,
): { under: Phaser.GameObjects.Image | null; top: Phaser.GameObjects.Image | null } {
  const top = pile.at(-1);
  if (top === undefined) return { under: null, top: null };
  const c = CORNER[r];
  let under: Phaser.GameObjects.Image | null = null;
  if (pile.length > 1) {
    const id = pile[pile.length - 2];
    under = add(scene.add.image(c.x + 4, c.y + 5, tileKey(tiles[id])).setDepth(5).setScale(0.88).setAngle((id % 7) - 3).setTint(0xb8b0a0));
  }
  const img = add(scene.add.image(c.x, c.y, tileKey(tiles[top])).setDepth(6).setScale(0.9).setAngle((top % 7) - 3));
  if (faceOf(tiles[top], okey).wild) img.setTint(0xfff1c4);
  return { under, top: img };
}

/**
 * Moves an object along a soft arc (and calls done at the end). The flight stops quietly when
 * the object goes away on the way (a tile just drawn can be thrown before it lands).
 */
export function arc(scene: Phaser.Scene, obj: Phaser.GameObjects.Image, to: Pt, ms: number, lift: number, extra: (f: number) => void, done: () => void): void {
  const sx = obj.x, sy = obj.y;
  const tween = scene.tweens.addCounter({
    from: 0, to: 1, duration: ms, ease: 'Cubic.easeInOut',
    onUpdate: (tw) => {
      if (!obj.scene) { tween.stop(); return; }
      const f = tw.getValue() ?? 0;
      obj.setPosition(sx + (to.x - sx) * f, sy + (to.y - sy) * f - Math.sin(f * Math.PI) * lift);
      extra(f);
    },
    onComplete: () => { if (obj.scene) done(); },
  });
}

/** A rack's tiles in order: runs and sets first (as the analyser finds them), or by number for pairs. */
export function sortedIds(ids: number[], tiles: Tile[], okey: { color: number; num: number }, how: 'runs' | 'pairs'): number[] {
  const face = (id: number) => faceOf(tiles[id], okey);
  if (how === 'pairs') {
    return [...ids].sort((a, b) => {
      const fa = face(a), fb = face(b);
      return Number(fa.wild) - Number(fb.wild) || fa.num - fb.num || fa.color - fb.color;
    });
  }
  // groups first (as the analyser finds them), then loose tiles by colour and number
  const a = analyse(ids, tiles, okey);
  const loose = [...a.loose].sort((x, y) => face(x).color - face(y).color || face(x).num - face(y).num);
  const out: number[] = [];
  for (const g of a.groups) out.push(...g);
  return [...out, ...loose];
}

/** A bot's draw: the previous player's last throw when it wants it, else the middle pile. */
export function botDraw(
  hand: number[], top: number | undefined, tiles: Tile[], okey: { color: number; num: number }, skill: BotSkill, rand: () => number,
): 'take' | 'draw' {
  return top !== undefined && botTakesDiscard(hand, top, tiles, okey, skill, rand) ? 'take' : 'draw';
}

/**
 * A bot's throw. findFinish scores every finish, so a spare okey is always the tile thrown; an Easy
 * bot mostly passes up that finish and plays on (the okey then usually ends in a plain finish).
 */
export function botThrow(
  hand: number[], tiles: Tile[], okey: { color: number; num: number }, skill: BotSkill, rand: () => number,
): { a: 'finish' | 'discard'; id: number } {
  const fin = findFinish(hand, tiles, okey);
  const passUp = fin?.withOkey && skill.okeyFinish < 1 && rand() >= skill.okeyFinish;
  if (fin && !passUp) return { a: 'finish', id: fin.discard };
  return { a: 'discard', id: botDiscard(hand, tiles, okey, rand, skill) };
}

// ---------- the menu's live backdrop ----------

/**
 * Four Normal bots play real hands on the Play scene's table behind the menu: the middle pile, the
 * indicator, the discard corners, the racks of the three seats round the table and the bottom seat's
 * tiles face up on the rack, with the Play scene's flights. No avatars, names, chips or buttons (the
 * menu's own buttons stand over it), no sounds, no score, no platform calls. It opens on a hand
 * under way, a finished or drawn-out hand fades and a new one is dealt, and it stops with the menu.
 */
export class DemoTable {
  private tiles = makeTiles();
  private hands: number[][] = [];
  private pile: number[] = [];
  private discards: number[][] = [[], [], [], []];
  private okey = { color: 0, num: 1 };
  private indicator = 0;
  private turn = 0;
  private phase: 'draw' | 'discard' | 'over' = 'draw';
  private rand: () => number = Math.random;
  /** The bottom seat's tiles in rack order, all on the top shelf (behind the menu's how-to card). */
  private rack: number[] = [];
  private sprites = new Map<number, Phaser.GameObjects.Image>();
  private corners: Array<Array<Phaser.GameObjects.Image | null>> = [[null, null], [null, null], [null, null], [null, null]];
  private racks: Phaser.GameObjects.Container[] = [];
  private pileImg: Phaser.GameObjects.Image;
  private indImg: Phaser.GameObjects.Image;
  private hand = 0;
  private readonly add: Add;
  private readonly skill: BotSkill = BOT_NORMAL;

  constructor(private scene: Phaser.Scene, private layer: Phaser.GameObjects.Layer) {
    this.add = (o) => { this.layer.add(o); return o; };
    drawFelt(scene, this.add);
    const c = drawCentre(scene, this.add);
    this.pileImg = c.pileImg;
    this.indImg = c.indImg;
    drawCornerFrames(scene, this.add);
    for (let r = 0; r < 4; r++) this.racks.push(seatRack(scene, r, this.add));
    this.deal(14 + Math.floor(Math.random() * 18));
    scene.time.delayedCall(600, () => this.next());
  }

  private ended(): boolean {
    return this.phase === 'over';
  }

  private alive(): boolean {
    return this.scene.sys.isActive() && !!this.layer.scene;
  }

  /** Deals a fresh hand and plays `ahead` moves of it at once, so it opens under way. */
  private deal(ahead: number): void {
    const seed = Math.floor(Math.random() * 2 ** 31);
    this.rand = rng(seed ^ 0x5eed);
    const dealer = this.hand++ % 4;
    const d = deal(seed, dealer);
    this.hands = d.hands.map((h) => [...h]);
    this.pile = [...d.pile];
    this.discards = [[], [], [], []];
    this.indicator = d.indicator;
    this.okey = d.okey;
    this.turn = dealer;
    this.phase = 'discard';
    for (let i = 0; i < ahead; i++) {
      // stop short of a finish: the live play makes it
      if (this.phase === 'discard' && findFinish(this.hands[this.turn], this.tiles, this.okey)) break;
      if (!this.step(false)) break;
    }
    if (this.ended()) { this.deal(4); return; }
    this.show();
  }

  /** One move by the seat on turn; false when it ends the hand. */
  private step(animate: boolean): boolean {
    const seat = this.turn;
    const hand = this.hands[seat];
    const prev = (seat + 3) % 4;
    if (this.phase === 'draw') {
      const how = botDraw(hand, this.discards[prev].at(-1), this.tiles, this.okey, this.skill, this.rand);
      const id = how === 'take' ? this.discards[prev].pop() : this.pile.pop();
      if (id === undefined) { this.over(null, animate); return false; }
      hand.push(id);
      this.phase = 'discard';
      if (animate) this.flyDraw(seat, id, how === 'take' ? prev : null);
      return true;
    }
    const move = botThrow(hand, this.tiles, this.okey, this.skill, this.rand);
    hand.splice(hand.indexOf(move.id), 1);
    if (move.a === 'finish') { this.over({ seat, id: move.id }, animate); return false; }
    this.discards[seat].push(move.id);
    this.turn = (seat + 1) % 4;
    this.phase = 'draw';
    if (animate) this.flyDiscard(seat, move.id);
    return true;
  }

  private next(): void {
    if (!this.alive() || this.phase === 'over') return;
    this.step(true);
    if (this.ended()) return;
    this.scene.time.delayedCall(Phaser.Math.Between(BOT_DELAY[0], BOT_DELAY[1]), () => this.next());
  }

  /** Brings every sprite in line with the hand (no animation). */
  private show(): void {
    for (const s of this.sprites.values()) s.destroy();
    this.sprites.clear();
    this.indImg.setTexture(tileKey(this.tiles[this.indicator])).setScale(1).setAlpha(1);
    this.rack = sortedIds(this.hands[0], this.tiles, this.okey, 'runs');
    this.rack.forEach((id, i) => {
      const p = this.shelfPos(i);
      this.rackSprite(id, p.x, p.y);
    });
    for (let s = 0; s < 4; s++) { this.refreshCorner(s); setRackCount(this.racks[s], this.hands[s].length); }
    this.pileImg.setVisible(this.pile.length > 0);
  }

  /** Place i of the bottom seat's tiles: the rack's slots on the top shelf, closer together for a 15th tile. */
  private shelfPos(i: number): Pt {
    const n = this.rack.length, step = n > SLOTS ? (SLOT * (SLOTS - 1)) / (n - 1) : SLOT;
    return { x: W / 2 + (i - (Math.max(n, SLOTS) - 1) / 2) * step, y: ROW_Y[0] };
  }

  private rackSprite(id: number, x: number, y: number): Phaser.GameObjects.Image {
    const img = this.add(this.scene.add.image(x, y, tileKey(this.tiles[id])).setDepth(10));
    if (faceOf(this.tiles[id], this.okey).wild) {
      img.setTint(0xffe7a0);
      const halo = this.add(this.scene.add.image(x, y, 'ok-glow').setTint(0xffc83d).setScale(0.9).setAlpha(0.45).setDepth(9).setBlendMode(Phaser.BlendModes.ADD));
      img.setData('halo', halo);
      img.on('destroy', () => halo.destroy());
    }
    this.sprites.set(id, img);
    return img;
  }

  private moveSprite(img: Phaser.GameObjects.Image, p: Pt, ms: number): void {
    const halo = img.getData('halo') as Phaser.GameObjects.Image | undefined;
    this.scene.tweens.add({ targets: halo ? [img, halo] : img, x: p.x, y: p.y, duration: ms, ease: 'Quad.easeOut' });
  }

  private refreshCorner(seat: number): void {
    for (const o of this.corners[seat]) o?.destroy();
    const c = cornerTiles(this.scene, seat, this.discards[seat], this.tiles, this.okey, this.add);
    this.corners[seat] = [c.under, c.top];
  }

  /** The bottom seat lines its rack up again after its turn, as a player sorts. */
  private tidyRack(): void {
    this.rack = sortedIds(this.rack, this.tiles, this.okey, 'runs');
    this.rack.forEach((id, i) => {
      const img = this.sprites.get(id);
      if (img && !img.getData('flying')) this.moveSprite(img, this.shelfPos(i), 260);
    });
  }

  private flyDraw(seat: number, id: number, fromCorner: number | null): void {
    const from = fromCorner === null ? { x: PILE.x - 6, y: PILE.y - 10 } : CORNER[fromCorner];
    if (fromCorner !== null) this.refreshCorner(fromCorner);
    this.pileImg.setVisible(this.pile.length > 0);
    if (seat === 0) {
      this.rack.push(id);
      const p = this.shelfPos(this.rack.length - 1);
      const img = this.rackSprite(id, from.x, from.y);
      img.setDepth(40).setData('flying', true);
      const face = img.texture.key;
      if (fromCorner === null) img.setTexture('ok-t-back');
      let flipped = fromCorner !== null;
      arc(this.scene, img, p, 420, 70, (f) => {
        (img.getData('halo') as Phaser.GameObjects.Image | undefined)?.setPosition(img.x, img.y);
        if (fromCorner !== null) return;
        img.scaleX = Math.abs(Math.cos(f * Math.PI));
        if (!flipped && f >= 0.5) { flipped = true; img.setTexture(face); }
      }, () => {
        img.setScale(1).setDepth(10).setData('flying', false);
        if (this.rack.includes(id)) this.tidyRack();
      });
      return;
    }
    const to = this.spot(seat);
    const ghost = this.add(this.scene.add.image(from.x, from.y, fromCorner === null ? 'ok-t-back' : tileKey(this.tiles[id])).setDepth(40).setScale(0.85));
    arc(this.scene, ghost, to, 460, 40, (f) => ghost.setScale(0.85 - 0.45 * f).setAlpha(1 - 0.6 * f), () => {
      ghost.destroy();
      setRackCount(this.racks[seat], this.hands[seat].length);
      this.scene.tweens.add({ targets: this.racks[seat], scale: { from: 1.06, to: 1 }, duration: 200, ease: 'Back.easeOut' });
    });
  }

  /** Where a seat's tiles go and come from: its rack (no avatars here). */
  private spot(seat: number): Pt {
    return { x: this.racks[seat].x, y: this.racks[seat].y };
  }

  /** Takes a tile off the bottom rack (its sprite) or starts it at a seat's place. */
  private takeOff(seat: number, id: number): { from: Pt; mine: boolean } {
    if (seat !== 0) { setRackCount(this.racks[seat], this.hands[seat].length); return { from: this.spot(seat), mine: false }; }
    this.rack = this.rack.filter((x) => x !== id);
    const img = this.sprites.get(id);
    const from = img ? { x: img.x, y: img.y } : SEAT_POS[0];
    img?.destroy();
    this.sprites.delete(id);
    return { from, mine: true };
  }

  private flyDiscard(seat: number, id: number): void {
    const to = CORNER[seat];
    const { from, mine } = this.takeOff(seat, id);
    const fly = this.add(this.scene.add.image(from.x, from.y, mine ? tileKey(this.tiles[id]) : 'ok-t-back').setDepth(40).setScale(mine ? 1 : 0.5));
    const spin = Phaser.Math.Between(-8, 8);
    let flipped = mine;
    arc(this.scene, fly, to, 380, mine ? 60 : 30, (f) => {
      fly.setAngle(spin * f);
      if (mine) fly.setScale(1 - 0.1 * f);
      else {
        fly.setScale(Math.abs(Math.cos(f * Math.PI)) * (0.5 + 0.4 * f), 0.5 + 0.4 * f);
        if (!flipped && f >= 0.5) { flipped = true; fly.setTexture(tileKey(this.tiles[id])); }
      }
    }, () => {
      fly.destroy();
      this.refreshCorner(seat);
    });
    if (mine) this.scene.time.delayedCall(420, () => { if (this.alive() && this.phase !== 'over') this.tidyRack(); });
  }

  /** A hand ends: the finishing tile flies to the middle in a glow (gold for the okey), then a new hand. */
  private over(win: { seat: number; id: number } | null, animate: boolean): void {
    this.phase = 'over';
    if (!animate) return;
    const restart = (ms: number) => this.scene.time.delayedCall(ms, () => {
      if (!this.alive()) return;
      const all = [...this.sprites.values(), ...this.corners.flat()].filter((o): o is Phaser.GameObjects.Image => !!o);
      this.scene.tweens.add({
        targets: [...all, this.indImg], alpha: 0, duration: 380,
        onComplete: () => {
          if (!this.alive()) return;
          for (const o of this.corners.flat()) o?.destroy();
          this.corners = [[null, null], [null, null], [null, null], [null, null]];
          this.deal(4 + Math.floor(Math.random() * 6));
          this.scene.time.delayedCall(500, () => this.next());
        },
      });
    });
    if (!win) { restart(1200); return; }
    const okey = faceOf(this.tiles[win.id], this.okey).wild;
    const { from, mine } = this.takeOff(win.seat, win.id);
    const glow = this.add(this.scene.add.image(from.x, from.y, 'ok-glow').setTint(okey ? 0xffc83d : 0xfff3c4).setBlendMode(Phaser.BlendModes.ADD).setDepth(49).setAlpha(0.8));
    const fly = this.add(this.scene.add.image(from.x, from.y, tileKey(this.tiles[win.id])).setDepth(50).setScale(mine ? 1 : 0.5));
    if (okey) fly.setTint(0xfff1c4);
    arc(this.scene, fly, MID, 600, 90, (f) => {
      fly.setScale(0.6 + 0.6 * f).setAngle(360 * f);
      glow.setPosition(fly.x, fly.y).setScale(1 + 1.6 * f);
    }, () => {
      fly.setAngle(0);
      const ring = this.add(this.scene.add.image(MID.x, MID.y, 'ok-ring').setTint(okey ? 0xffc83d : 0xffffff).setDepth(48).setScale(0.5).setAlpha(0.9));
      this.scene.tweens.add({ targets: ring, scale: 3.4, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
      this.scene.tweens.add({ targets: glow, alpha: 0.35, duration: 500, yoyo: true, repeat: 1 });
      this.scene.time.delayedCall(1900, () => {
        if (!this.alive()) return;
        this.scene.tweens.add({ targets: [fly, glow], alpha: 0, duration: 380, onComplete: () => { fly.destroy(); glow.destroy(); } });
      });
      restart(1900);
    });
  }
}

/** The menu's still table (online tables, where the platform or the host owns the game): the felt, the rack, the pile and the corners. */
export function drawStillTable(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer): void {
  const add: Add = (o) => { layer.add(o); return o; };
  drawFelt(scene, add);
  drawCentre(scene, add);
  drawCornerFrames(scene, add);
  for (let r = 1; r < 4; r++) seatRack(scene, r, add);
}
