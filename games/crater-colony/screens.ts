// Crater Colony: the inner screens, in the menu theme (menu.ts): navy hull boards with a lit strip,
// brushed hull buttons, pale steel cards.
//   - The sector map (after PLAY): the eight sectors as pins along the route over the three crater
//     regions, with the stars won; the chosen sector's name, region, target, supplies, floor, the
//     module it introduces and its meteor showers, its best; GUIDE, BUILD and END RUN. The chosen
//     sector turns live beside the board (landscape: the board on the left, the crater on the
//     right) or above it (portrait).
//   - The module guide: every module and the rover with its rule, locked ones with the sector that
//     brings them; opened from the map and in play.
//   - The sector-clear card: the three stars popping in (target reached, cards left), the rating, the
//     cards left, the sector score counting up; REPLAY and CONTINUE (FINISH after the last sector).
//     In landscape a wide card, the stars and the score on the left, the lines on the right.
// The game is adaptive: every screen reads its geometry from LAYOUT, chosen once at boot.
// Touch: tap. Keyboard and pad: arrows move, Enter presses, Esc goes back. Everything is painted under
// the Ayvago intro (prebakeScreens): opening a screen only places images and glyph numbers.
import Phaser from 'phaser';
import {
  t, isLandscape, bake, labelTexture, skinTexture, SKIN_PAD, bakeButton, bakeFmt, bakePara, glyphAtlas, themeCard,
  labelAt, fitWidth, GlyphText, FmtLine, Para, KitButton, pushModal, type LabelStyle,
} from '@core';
import { SECTORS, SECTOR_COUNT, REGIONS, CARD_IDS, deckSize, firstSectorOf, targetOf, type CardId, type Tune } from './defs';
import { totalStars, type Meta } from './meta';
import { iconKey, makeArt } from './art';
import { INK, ORANGE, TEAL, GREY, GREEN } from './paint';

export const OVERLAY_DEPTH = 9400;

/** Each screen's board and card, per orientation (game units: 720 × 1280 or 1280 × 720). */
interface Layout {
  map: { w: number; h: number; x: number; y: number };
  codex: { w: number; h: number; x: number; y: number; cols: number; tileW: number; tileH: number; descW: number; top: number };
  sum: { w: number; h: number };
}
const PORTRAIT: Layout = {
  map: { w: 690, h: 720, x: 360, y: 900 },
  codex: { w: 690, h: 1130, x: 360, y: 700, cols: 1, tileW: 640, tileH: 88, descW: 480, top: 236 },
  sum: { w: 640, h: 740 },
};
// landscape: the map's board on the left (the crater turns on the right, under the pause button),
// the guide's board left of the pause button, the clear card wide and low
const LANDSCAPE: Layout = {
  map: { w: 640, h: 690, x: 340, y: 362 },
  codex: { w: 1100, h: 690, x: 580, y: 362, cols: 3, tileW: 336, tileH: 128, descW: 236, top: 252 },
  sum: { w: 920, h: 520 },
};
let layoutNow: Layout | null = null;
/** The screens' geometry for the orientation this run was given. */
export const LAYOUT = (): Layout => (layoutNow ??= isLandscape() ? LANDSCAPE : PORTRAIT);
/** The themed cards the core paints ahead (the sector-clear card in this orientation). */
export const screenCards = (): { w: number; h: number }[] => [LAYOUT().sum];

const CREAM = '#eaf8ff';
export const S_TITLE: LabelStyle = { size: 40, fill: ['#ffffff', '#c8f6ff', '#5fd8f0'], stroke: INK, strokeWidth: 8 };
const S_SUB: LabelStyle = { size: 17, color: '#cfe6f4', stroke: null, shadow: false, body: true };
const S_BTN: LabelStyle = { size: 24 };
const S_BTN_S: LabelStyle = { size: 19 };
const S_REGION: LabelStyle = { size: 19, color: '#7fe8ff', stroke: null, shadow: false };
const S_INK: LabelStyle = { size: 20, color: CREAM, stroke: null, shadow: false, body: true };
const S_NAME: LabelStyle = { size: 26, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_TILE: LabelStyle = { size: 20, color: '#ffffff', stroke: INK, strokeWidth: 4 };
const S_DESC: LabelStyle = { size: 15, color: '#d6e8f4', stroke: null, shadow: false, body: true };
const S_PIN: LabelStyle = { size: 28, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_NUM: LabelStyle = { size: 22, color: CREAM, stroke: null, shadow: false };
const S_PURSE: LabelStyle = { size: 28, color: '#ffd25a', stroke: INK, strokeWidth: 6 };
const S_SCORE: LabelStyle = { size: 52, fill: ['#ffffff', '#c8f6ff', '#5fd8f0'], stroke: INK, strokeWidth: 8 };
const S_TOAST: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 6 };
const S_RIB: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_NEW: LabelStyle = { size: 18, color: '#0a1322', stroke: null, shadow: false };
// the clear card sits on the pale steel card: dark ink
const S_LINE: LabelStyle = { size: 22, color: '#14202f', stroke: null, shadow: false };
const S_CAP: LabelStyle = { size: 15, color: '#23405a', stroke: null, shadow: false, body: true };
const S_CNAME: LabelStyle = { size: 24, color: '#0d4f6e', stroke: null, shadow: false };
const S_CINK: LabelStyle = { size: 19, color: '#14202f', stroke: null, shadow: false, body: true };
const GLYPHS = '0123456789:/.,+-−×★ ';
const BTN_SIZES: [number, number, number][] = [[200, 66, ORANGE], [160, 56, TEAL], [160, 56, GREY], [220, 62, ORANGE], [200, 60, TEAL], [170, 56, TEAL]];

export const sectorLabel = (n: number): string => t('sectorN', { n });
const regionName = (n: number): string => t('g_' + REGIONS[SECTORS[n - 1].region]);

export function prebakeScreens(scene: Phaser.Scene): void {
  makeArt(scene);
  const L = LAYOUT();
  for (const b of [L.map, L.codex]) skinTexture(scene, 'board', b.w, b.h);
  for (const c of screenCards()) themeCard(scene, 0, 0, c.w, c.h).destroy();
  for (const k of ['mapTitle', 'codexTitle', 'clearTitle']) labelTexture(scene, t(k), S_TITLE);
  bakePara(scene, t('codexSub'), S_SUB, L.codex.w - 80);
  for (const [w, h, c] of BTN_SIZES) bakeButton(scene, 'button', w, h, c, true, true);
  bakeButton(scene, 'round', 76, 76, TEAL, true, true);
  bakeButton(scene, 'round', 76, 76, ORANGE, true, true);
  for (const k of ['build', 'guide', 'endRun', 'back', 'replay', 'cont', 'finish']) { labelTexture(scene, t(k), S_BTN); labelTexture(scene, t(k), S_BTN_S); }
  labelTexture(scene, t('locked'), S_TOAST);
  for (const r of REGIONS) labelTexture(scene, t('g_' + r), S_REGION);
  for (let n = 1; n <= SECTOR_COUNT; n++) { labelTexture(scene, t('s' + n), S_NAME); labelTexture(scene, sectorLabel(n), S_REGION); labelTexture(scene, String(n), S_PIN); labelTexture(scene, t('s' + n), S_CNAME); labelTexture(scene, sectorLabel(n) + '  ·  ' + regionName(n), S_REGION); }
  for (const k of ['mTarget', 'mDeck', 'mGrid', 'mBest']) bakeFmt(scene, k, ['n'], S_INK, GLYPHS);
  for (const k of ['mNew', 'mMeteor', 'runScore']) labelTexture(scene, t(k), k === 'mNew' ? S_NEW : S_INK);
  for (const c of CARD_IDS) {
    labelTexture(scene, t('m_' + c), S_TILE);
    labelTexture(scene, t('m_' + c), S_INK);
    bakePara(scene, t('r_' + c), S_DESC, L.codex.descW);
  }
  bakeFmt(scene, 'lockedFrom', ['n'], S_DESC, GLYPHS);
  labelTexture(scene, t('star1'), S_CAP);
  bakeFmt(scene, 'starLeft', ['n'], S_CAP, GLYPHS);
  for (const k of ['cRating', 'cLeft', 'cStars']) bakeFmt(scene, k, ['n'], S_LINE, GLYPHS);
  bakeFmt(scene, 'cCounted', ['n'], S_CINK, GLYPHS);
  labelTexture(scene, t('cScore'), S_CINK);
  labelTexture(scene, t('cNew'), S_RIB);
  labelTexture(scene, t('sumFullRun'), S_CINK);
  for (const o of [S_PURSE, S_SCORE, S_NUM, S_INK, S_LINE]) glyphAtlas(scene, o, GLYPHS);
  makeBadge(scene);
  bakeTile(scene, L.codex.tileW, L.codex.tileH);
}

/** A guide tile's panel at its own size (no stretched corners). */
const tileKey = (w: number, h: number): string => `cc-tile-${w}x${h}`;
function bakeTile(scene: Phaser.Scene, w: number, h: number): void {
  bake(scene, tileKey(w, h), w, h, (c) => {
    c.fillStyle = 'rgba(10,19,34,0.58)'; c.beginPath(); c.roundRect(1, 1, w - 2, h - 2, 14); c.fill();
    c.lineWidth = 2; c.strokeStyle = 'rgba(127,232,255,0.5)'; c.stroke();
    c.fillStyle = 'rgba(160,220,255,0.06)'; c.beginPath(); c.roundRect(4, 4, w - 8, h * 0.38, 10); c.fill();
  });
}

/** The NEW tag's pill (map). */
function makeBadge(scene: Phaser.Scene): void {
  if (scene.textures.exists('cc-pill')) return;
  const g = scene.make.graphics({}, false);
  g.fillStyle(0x0a1322, 1).fillRoundedRect(0, 0, 72, 30, 14);
  g.fillStyle(0xffd25a, 1).fillRoundedRect(2, 2, 68, 26, 12);
  g.generateTexture('cc-pill', 72, 30);
  g.fillStyle(0xffffff, 0.12).fillRoundedRect(0, 0, 10, 10, 3);
  g.clear();
  g.fillStyle(0x7fe8ff, 0.9).fillCircle(5, 5, 5);
  g.generateTexture('cc-dot', 10, 10);
  g.destroy();
}

// ------------------------------------------------------------------ the panel frame

export interface ScreenHost {
  sfx(key: string, volume?: number): void;
  touch: boolean;
}

interface Focusable { btn: KitButton; x: number; y: number }

/** An overlay screen: an optional dim layer, an optional board, keyboard focus over its buttons, toasts. */
export class Panel {
  readonly root: Phaser.GameObjects.Container;
  protected content: Phaser.GameObjects.Container;
  focus: Focusable[] = [];
  protected fi = -1;
  private toastImg: Phaser.GameObjects.Image | null = null;
  closed = false;
  protected counters: object[] = [];
  private release: () => void;

  constructor(protected scene: Phaser.Scene, protected host: ScreenHost, o: { board?: [number, number, number, number]; title?: string; titleY?: number; titleX?: number; dim?: number } = {}) {
    const { width, height } = scene.scale;
    this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(OVERLAY_DEPTH);
    const dim = scene.add.rectangle(0, 0, width, height, 0x03060c, o.dim ?? 0.45).setOrigin(0).setInteractive();
    dim.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev?.stopPropagation?.());
    this.root.add(dim);
    if (o.board) this.root.add(scene.add.image(o.board[2], o.board[3] + SKIN_PAD / 2, skinTexture(scene, 'board', o.board[0], o.board[1])));
    if (o.title) this.root.add(fitWidth(labelAt(scene, o.titleX ?? width / 2, o.titleY ?? 64, o.title, S_TITLE), 560));
    this.content = scene.add.container(0, 0);
    this.root.add(this.content);
    this.root.setAlpha(0);
    scene.tweens.add({ targets: this.root, alpha: 1, duration: 140 });
    this.release = pushModal(scene);
  }

  protected addFocus(btn: KitButton, x: number, y: number): KitButton { this.focus.push({ btn, x, y }); return btn; }

  protected showFocus(): void {
    if (this.host.touch) return;
    this.focus.forEach((f, i) => f.btn.emit(i === this.fi ? 'pointerover' : 'pointerout'));
  }

  protected moveFocus(dx: number, dy: number): void {
    if (!this.focus.length) return;
    if (this.fi < 0 || this.fi >= this.focus.length) { this.fi = 0; this.showFocus(); return; }
    const cur = this.focus[this.fi];
    let best = -1, bd = Infinity;
    this.focus.forEach((f, i) => {
      if (i === this.fi) return;
      const vx = f.x - cur.x, vy = f.y - cur.y, d = Math.hypot(vx, vy);
      if (d < 1) return;
      const along = (vx * dx + vy * dy) / d;
      if (along < 0.45) return;
      const score = d * (2 - along);
      if (score < bd) { bd = score; best = i; }
    });
    if (best >= 0) { this.fi = best; this.showFocus(); this.host.sfx('move', 0.3); }
  }

  /** Keyboard: true when the key was used. */
  key(code: string): boolean {
    if (this.closed) return false;
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.moveFocus(-1, 0); return true;
      case 'ArrowRight': case 'KeyD': this.moveFocus(1, 0); return true;
      case 'ArrowUp': case 'KeyW': this.moveFocus(0, -1); return true;
      case 'ArrowDown': case 'KeyS': this.moveFocus(0, 1); return true;
      case 'Enter': case 'Space': case 'NumpadEnter': {
        const f = this.focus[this.fi];
        if (f) f.btn.emit('pointerup', { wasTouch: false });
        return true;
      }
      case 'Escape': case 'KeyX': this.escape(); return true;
    }
    return false;
  }

  protected escape(): void { /* screens with a way back override this */ }

  say(text: string, y = this.scene.scale.height - 40, x = this.scene.scale.width / 2): void {
    this.toastImg?.destroy();
    this.toastImg = labelAt(this.scene, x, y, text, S_TOAST);
    this.root.add(this.toastImg);
    const img = this.toastImg;
    img.setScale(0.6);
    this.scene.tweens.add({ targets: img, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: img, alpha: 0, delay: 1300, duration: 300, onComplete: () => { if (this.toastImg === img) this.toastImg = null; img.destroy(); } });
  }

  protected deny(b: Phaser.GameObjects.Container, text: string, x?: number, y?: number): void {
    const x0 = (b.getData('x0') as number | undefined) ?? b.x;
    b.setData('x0', x0);
    this.scene.tweens.killTweensOf(b);
    b.x = x0;
    this.scene.tweens.add({ targets: b, x: x0 + 6, duration: 40, yoyo: true, repeat: 2, onComplete: () => { b.x = x0; } });
    this.host.sfx('deny', 0.45);
    this.say(text, y, x);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.release();
    const off = (o: Phaser.GameObjects.GameObject): void => {
      if (o.input) o.disableInteractive();
      if (o instanceof Phaser.GameObjects.Container) o.list.forEach(off);
    };
    off(this.root);
    this.scene.tweens.getTweens().forEach((tw) => { if (this.ownTween(tw)) tw.stop(); });
    this.scene.tweens.add({ targets: this.root, alpha: 0, duration: 120, onComplete: () => this.root.destroy() });
  }

  private ownTween(tw: Phaser.Tweens.Tween): boolean {
    const inside = (o: unknown): boolean => {
      for (let p = o as Phaser.GameObjects.GameObject | null; p; p = (p as Phaser.GameObjects.GameObject).parentContainer) if (p === this.root) return true;
      return false;
    };
    return tw.targets.some((o) => inside(o) || this.counters.includes(o));
  }

  protected sparkle(x: number, y: number, tint: number[], n = 30): void {
    if (this.closed) return;
    const em = this.scene.add.particles(x, y, 'cc-spark', {
      speed: { min: 120, max: 380 }, angle: { min: 0, max: 360 }, scale: { start: 0.9, end: 0 }, alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD, lifespan: { min: 300, max: 800 }, tint, emitting: false,
    });
    this.root.add(em);
    em.explode(n);
    this.scene.time.delayedCall(900, () => em.destroy());
  }

  protected button(x: number, y: number, w: number, h: number, color: number, label: string, onTap: () => void, o: { size?: 'L' | 'S'; sfx?: string | null; tapWhenOff?: boolean; kind?: 'button' | 'round' } = {}): KitButton {
    const b = new KitButton(this.scene, x, y, { w, h, kind: o.kind, color, label, style: o.size === 'S' ? S_BTN_S : S_BTN, sfx: o.sfx === undefined ? 'ui-click' : o.sfx, tapWhenOff: o.tapWhenOff }, onTap);
    this.content.add(b);
    this.addFocus(b, x, y);
    return b;
  }
}

const icon = (s: Phaser.Scene, x: number, y: number, key: string, size: number) => s.add.image(x, y, key).setDisplaySize(size, size);

// ------------------------------------------------------------------ the sector map

export interface MapActions {
  select(n: number): void;
  play(n: number): void;
  guide(): void;
  endRun(): void;
}

export class MapScreen extends Panel {
  private sel: number;
  private pins: KitButton[] = [];
  private info: Phaser.GameObjects.Container;
  private playBtn: KitButton;

  constructor(scene: Phaser.Scene, host: ScreenHost, private meta: Meta, sel: number, runScore: number, private tune: Tune, private act: MapActions) {
    const { w: MAP_W, h: MAP_H, x: MAP_X, y: MAP_Y } = LAYOUT().map;
    super(scene, host, { board: [MAP_W, MAP_H, MAP_X, MAP_Y], title: t('mapTitle'), titleX: MAP_X, titleY: MAP_Y - MAP_H / 2 + 74, dim: 0 });
    const s = scene;
    this.sel = sel;
    const top = MAP_Y - MAP_H / 2;
    // the run's score and the stars won
    this.content.add(labelAt(s, MAP_X - 270, top + 128, t('runScore'), S_INK, 0));
    this.content.add(new GlyphText(s, MAP_X - 270 + 70, top + 128, String(runScore), S_PURSE, 0, GLYPHS));
    this.content.add(new GlyphText(s, MAP_X + 280, top + 128, '★ ' + totalStars(meta) + '/' + SECTOR_COUNT * 3, S_NUM, 1, GLYPHS));
    // the route: a serpentine of two rows of four pins (1-4 left to right, 5-8 back)
    const pos = (n: number) => ({ x: MAP_X + ((n <= 4 ? n - 1 : 8 - n) - 1.5) * 150, y: top + (n <= 4 ? 200 : 318) });
    for (let n = 1; n < SECTOR_COUNT; n++) {
      const a = pos(n), b = pos(n + 1), steps = n === 4 ? 4 : 6;
      for (let k = 1; k < steps; k++) {
        const f = k / steps;
        const bend = n === 4 ? 46 * Math.sin(f * Math.PI) : 0;
        this.content.add(s.add.image(a.x + (b.x - a.x) * f + bend, a.y + (b.y - a.y) * f, 'cc-dot').setAlpha(0.7));
      }
    }
    for (let n = 1; n <= SECTOR_COUNT; n++) {
      const p = pos(n), open = n <= meta.unlocked;
      const b = new KitButton(s, p.x, p.y, { w: 76, h: 76, kind: 'round', color: TEAL, label: open ? String(n) : '', style: S_PIN, sfx: null, tapWhenOff: true }, () => {
        if (!open) { this.deny(b, t('locked'), MAP_X, MAP_Y + MAP_H / 2 - 22); return; }
        if (n === this.sel) this.act.play(n); else this.pick(n);
      });
      b.setEnabled(open);
      if (!open) b.addContent(s.add.image(0, -2, 'cc-lock').setDisplaySize(34, 34));
      this.content.add(b);
      this.pins.push(b);
      const got = meta.best[n - 1].stars;
      for (let k = 0; k < 3; k++) this.content.add(icon(s, p.x + (k - 1) * 22, p.y + 48, k < got ? 'cc-star' : 'cc-star-dim', 22));
    }
    this.info = s.add.container(0, 0);
    this.content.add(this.info);
    const by = MAP_Y + MAP_H / 2 - 64;
    this.button(MAP_X - 206, by, 160, 56, TEAL, t('guide'), () => this.act.guide(), { size: 'S' });
    this.playBtn = this.button(MAP_X, by - 4, 200, 66, ORANGE, t('build'), () => this.act.play(this.sel), { sfx: 'start' });
    this.button(MAP_X + 206, by, 160, 56, GREY, t('endRun'), () => this.act.endRun(), { size: 'S' });
    this.fi = 1;
    this.showFocus();
    this.pick(sel, true);
  }

  private pick(n: number, first = false): void {
    n = Math.max(1, Math.min(SECTOR_COUNT, Math.min(this.meta.unlocked, n)));
    this.sel = n;
    this.pins.forEach((p, i) => p.setLook(i + 1 === n ? ORANGE : TEAL, i + 1 === n));
    this.drawInfo();
    if (!first) this.host.sfx('move', 0.3);
    this.act.select(n);
  }

  private drawInfo(): void {
    const { w: MAP_W, h: MAP_H, x: MAP_X, y: MAP_Y } = LAYOUT().map;
    const s = this.scene, I = this.info, n = this.sel, def = SECTORS[n - 1];
    I.removeAll(true);
    const top = MAP_Y - MAP_H / 2, lx = MAP_X - MAP_W / 2 + 44;
    const y = top + 424;
    I.add(labelAt(s, lx, y - 26, sectorLabel(n) + '  ·  ' + regionName(n), S_REGION, 0));
    I.add(fitWidth(labelAt(s, lx, y + 8, t('s' + n), S_NAME, 0), MAP_W - 300));
    const size = def.map.length;
    I.add(new FmtLine(s, lx, y + 52, S_INK, 0, GLYPHS).set('mTarget', { n: targetOf(n, this.tune) }));
    I.add(new FmtLine(s, lx + 190, y + 52, S_INK, 0, GLYPHS).set('mDeck', { n: deckSize(n) + this.tune.extraCards }));
    I.add(new FmtLine(s, lx + 420, y + 52, S_INK, 0, GLYPHS).set('mGrid', { n: `${size}×${size}` }));
    let x = lx;
    if (def.fresh) {
      I.add(s.add.image(x + 36, y + 94, 'cc-pill'));
      I.add(labelAt(s, x + 36, y + 94, t('mNew'), S_NEW));
      I.add(icon(s, x + 98, y + 90, iconKey(def.fresh), 46));
      I.add(labelAt(s, x + 126, y + 94, t('m_' + def.fresh), S_INK, 0));
      x += 340;
    }
    if (def.meteors?.length) {
      I.add(icon(s, x + 20, y + 94, 'cc-meteor', 34));
      I.add(labelAt(s, x + 44, y + 94, t('mMeteor'), S_INK, 0));
    }
    const b = this.meta.best[n - 1];
    for (let k = 0; k < 3; k++) I.add(icon(s, MAP_X + MAP_W / 2 - 146 + k * 36, y - 14, k < b.stars ? 'cc-star' : 'cc-star-dim', 34));
    if (b.score > 0) I.add(new FmtLine(s, MAP_X + MAP_W / 2 - 40, y + 22, S_INK, 1, GLYPHS).set('mBest', { n: b.score }));
  }

  key(code: string): boolean {
    if (this.closed) return false;
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.pick(this.sel - 1); return true;
      case 'ArrowRight': case 'KeyD': this.pick(this.sel + 1); return true;
      case 'ArrowUp': case 'KeyW': this.pick(this.sel - 4); return true;
      case 'ArrowDown': case 'KeyS': this.pick(this.sel + 4); return true;
      case 'KeyC': case 'KeyK': this.act.guide(); return true;
      case 'Enter': case 'Space': case 'NumpadEnter': this.playBtn.emit('pointerup', { wasTouch: false }); return true;
    }
    return false;
  }
}

// ------------------------------------------------------------------ the module guide

export class CodexScreen extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, reached: number, private onBack: () => void) {
    const C = LAYOUT().codex;
    super(scene, host, { board: [C.w, C.h, C.x, C.y], title: t('codexTitle'), titleX: C.x, titleY: C.y - C.h / 2 + 72, dim: 0.6 });
    const s = scene;
    const top = C.y - C.h / 2;
    this.content.add(new Para(s, C.x, top + 118, t('codexSub'), S_SUB, C.w - 80, 0.5, 20));
    const rows = Math.ceil(CARD_IDS.length / C.cols);
    CARD_IDS.forEach((id, i) => {
      const col = Math.floor(i / rows), row = i % rows;
      const x = C.x + (col - (C.cols - 1) / 2) * (C.tileW + 18), y = top + C.top + row * (C.tileH + 6);
      this.tile(id, x, y, firstSectorOf(id) <= reached);
    });
    this.button(C.x, C.y + C.h / 2 - 50, 200, 60, TEAL, t('back'), () => this.escape(), { size: 'S' });
    this.fi = 0;
    this.showFocus();
  }

  private tile(id: CardId, x: number, y: number, open: boolean): void {
    const s = this.scene, C = LAYOUT().codex, W = C.tileW, H = C.tileH;
    const land = C.cols > 1, isz = land ? 64 : 76, tx = -W / 2 + (land ? 84 : 98);
    const c = s.add.container(x, y);
    c.add(s.add.image(0, 0, tileKey(W, H)));
    c.add(icon(s, -W / 2 + (land ? 42 : 48), land ? -H / 2 + 44 : 0, iconKey(id), isz).setAlpha(open ? 1 : 0.35));
    c.add(fitWidth(labelAt(s, tx, -H / 2 + 22, t('m_' + id), S_TILE, 0), W - (tx + W / 2) - 12));
    if (open) c.add(new Para(s, tx, -H / 2 + 46, t('r_' + id), S_DESC, C.descW, 0, 18));
    else {
      c.add(s.add.image(-W / 2 + (land ? 42 : 48), land ? -H / 2 + 44 : 0, 'cc-lock').setDisplaySize(36, 36));
      c.add(new FmtLine(s, tx, land ? 0 : 10, S_DESC, 0, GLYPHS).set('lockedFrom', { n: firstSectorOf(id) }));
    }
    this.content.add(c);
  }

  protected escape(): void { this.close(); this.onBack(); }
}

// ------------------------------------------------------------------ the sector-clear card

export interface ClearData {
  n: number;
  stars: number;
  newStars: boolean[];
  rating: number;
  left: number;
  score: number;
  newBest: boolean;
  /** A replay of a sector already counted in this run: what it added to the run (its best counts once). */
  counted?: number;
  /** The last sector built without the rest in this run: why it is not a win. */
  note?: string;
}

export class ClearScreen extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, d: ClearData, onReplay: () => void, onNext: () => void) {
    super(scene, host, { dim: 0.35 });
    const s = scene, W = s.scale.width, H = s.scale.height;
    const { w: SUM_W, h: SUM_H } = LAYOUT().sum;
    const land = SUM_W > SUM_H;
    const cy = land ? H / 2 - 10 : H / 2 + 10;
    this.content.add(themeCard(s, W / 2, cy, SUM_W, SUM_H));
    const top = cy - SUM_H / 2;
    const lx = land ? W / 2 - 215 : W / 2, rx = land ? W / 2 + 215 : W / 2;
    this.content.add(fitWidth(labelAt(s, W / 2, top + (land ? 66 : 74), t('clearTitle'), S_TITLE), 560));
    this.content.add(fitWidth(labelAt(s, W / 2, top + (land ? 114 : 124), t('s' + d.n), S_CNAME), 480));
    const [s2, s3] = SECTORS[d.n - 1].stars;
    for (let i = 0; i < 3; i++) {
      const on = i < d.stars;
      const x = lx + (i - 1) * (land ? 130 : 150), y = top + (land ? 206 : 214);
      const img = icon(s, x, y, on ? 'cc-star' : 'cc-star-dim', 88);
      this.content.add(img);
      this.content.add(fitWidth(i === 0 ? labelAt(s, x, y + 60, t('star1'), S_CAP) : new FmtLine(s, x, y + 60, S_CAP, 0.5, GLYPHS).set('starLeft', { n: i === 1 ? s2 : s3 }), 140));
      if (on) {
        img.setScale(0);
        const sc = 88 / 96;
        s.tweens.add({ targets: img, scale: sc, delay: 250 + i * 260, duration: 260, ease: 'Back.easeOut', onStart: () => { if (this.closed) return; host.sfx('star', 0.55); if (d.newStars[i]) this.sparkle(x, y, [0xffd25a, 0xffffff], 18); } });
      }
    }
    const lines: [string, string][] = [['cRating', String(d.rating)], ['cLeft', String(d.left)], ['cStars', '★'.repeat(d.stars)]];
    lines.forEach(([k, v], i) => this.content.add(new FmtLine(s, rx, top + (land ? 192 : 330) + i * (land ? 48 : 42), S_LINE, 0.5, GLYPHS).set(k, { n: v })));
    if (d.newBest) {
      const rib = labelAt(s, land ? rx + 150 : W / 2 + 210, land ? top + 370 : top + 420, t('cNew'), S_RIB).setAngle(-8);
      this.content.add(rib);
      s.tweens.add({ targets: rib, scale: 1.1, duration: 380, yoyo: true, repeat: -1 });
    }
    this.content.add(labelAt(s, lx, top + (land ? 336 : 492), t('cScore'), S_CINK));
    const sc = new GlyphText(s, lx, top + (land ? 390 : 548), '0', S_SCORE, 0.5, GLYPHS);
    this.content.add(sc);
    const tw = { v: 0 };
    this.counters.push(tw);
    s.tweens.add({ targets: tw, v: d.score, duration: 900, delay: 900, ease: 'Cubic.easeOut', onUpdate: () => { if (!this.closed) sc.setText(String(Math.round(tw.v))); } });
    if (d.counted !== undefined) this.content.add(fitWidth(new FmtLine(s, lx, top + (land ? 436 : 600), S_CINK, 0.5, GLYPHS).set('cCounted', { n: d.counted }), land ? 400 : 560));
    if (d.note) this.content.add(fitWidth(labelAt(s, land ? rx : lx, top + (land ? 360 : 636), d.note, S_CINK), land ? 400 : 560));
    const by = cy + SUM_H / 2 + 6;
    this.button(W / 2 - 124, by, 200, 60, TEAL, t('replay'), () => { this.close(); onReplay(); }, { size: 'S' });
    this.button(W / 2 + 124, by, 220, 62, ORANGE, t(d.n === SECTOR_COUNT ? 'finish' : 'cont'), () => { this.close(); onNext(); });
    this.fi = 1;
    this.showFocus();
    void GREEN;
  }
}
