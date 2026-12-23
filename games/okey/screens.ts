// Okey's in-game screens in the menu theme's look (theme.ts): the istaka's maple and dark shelf, the
// tiles' ivory and enamel, Baloo 2 labels. The hand panel's NEXT HAND is an okey tile lying on its
// side (the theme's skin, `KitButton`; the rack's SORT / THROW / FINISH keys are house touch icons on
// round faces, `TouchFace`, in the Play scene); the hand panel and the
// okey banner sit on the theme's rack card (`themeCard`); the turn hint and the seats' name plates on
// a maple-rimmed groove (a 3-slice); the hand panel's rows in the rack's groove; every fixed line is
// a label painted once (`labelTexture`) and every number is set from a glyph atlas.
// Cost: `prebakeOkey` paints all of it in Boot under the Ayvago intro (menuTheme.prebake), in the
// current language, and again (cached, so only what is missing) when a round starts, since an online
// game's Boot paints no theme. Opening the hand panel or the banner then only places images. The
// one exception is a player's name at an online table (the platform's, any text): it is a live Text
// in the same face (`label` below: everything not painted ahead is live, nothing is painted on use).
import Phaser from 'phaser';
import {
  t, labelAt, labelWidth, labelTexture, glyphAtlas, FmtLine, fmtParts, bakeFmt, bakeButton, KitButton,
  themeText, bake, menuTheme, prebakePlayerCard, prebakeQuickChat, playSfx, overlayTheme, overlayHeadingStyle, NUMERIC_GLYPHS, touchIconTexture,
  type LabelStyle, type KitButtonOptions, type TouchIcon, net,
} from '@core';
import { SEAT_HEX } from './table';

// ------------------------------------------------------------------ colours and styles

const INK = '#1d1d24';
const MAPLE_HI = '#d39558', MAPLE = '#a8683a', MAPLE_LO = '#6e3f1c';
const GOLD_FILL = ['#fff7c8', '#ffd23f', '#c07a10'];
/** The hand panel's key: the tiles' red enamel, and its face size. */
export const KEY_RED = 0xd7263d;
/** The rack's keys: house touch icons on round faces (`TouchFace`) of this radius (80 px across). */
export const RACK_KEY_R = 40;
export const RACK_ICONS: readonly TouchIcon[] = ['runs', 'pairs', 'discard', 'finish'];
export const PANEL_KEY = { w: 330, h: 72 };
/** The hand panel and the okey banner: the theme's rack card (declared in OKEY_THEME.cards). */
export const PANEL = { x: 640, y: 379, w: 920, h: 610 };
export const BANNER = { x: 640, y: 488, w: 900, h: 150 };
export const ROW = { w: 780, h: 46 };

/** Label styles (shared by the screens and the prebake, so the painted keys match). */
export const ST = {
  panelKey: { size: 30 } as LabelStyle,
  hintMine: { size: 25, color: '#fff3c4' } as LabelStyle,
  hintWait: { size: 25, color: '#d6ecdd' } as LabelStyle,
  hintBad: { size: 25, color: '#ff8a7a' } as LabelStyle,
  cue: { size: 50, fill: GOLD_FILL } as LabelStyle,
  titleMe: { size: 42, fill: GOLD_FILL } as LabelStyle,
  titleOther: { size: 42, color: '#ffc83d' } as LabelStyle,
  titleDraw: { size: 40, color: '#d6ecdd' } as LabelStyle,
  how: { size: 26, color: '#f6ead2' } as LabelStyle,
  pts: { size: 28, color: '#7dff96' } as LabelStyle,
  col: { size: 18, color: '#d8b98a', stroke: null, shadow: false } as LabelStyle,
  caption: { size: 17, color: '#e3d3b2', stroke: null, shadow: false } as LabelStyle,
  gain: { size: 25, color: '#7dff96' } as LabelStyle,
  gainNone: { size: 25, color: '#9c8a6c' } as LabelStyle,
  total: { size: 27, color: '#ffffff' } as LabelStyle,
  wait: { size: 24, color: '#efe2c6' } as LabelStyle,
  bannerTitle: { size: 46, fill: GOLD_FILL } as LabelStyle,
  bannerWho: { size: 26, color: '#fff3c4' } as LabelStyle,
  x2: { size: 66, fill: GOLD_FILL } as LabelStyle,
  hudHand: { size: 24, color: '#ffffff' } as LabelStyle,
  hudPts: { size: 21, color: INK, stroke: null, shadow: false } as LabelStyle,
  plateName: { size: 22, color: '#ffffff' } as LabelStyle,
  tag: { size: 14, color: '#ffffff', stroke: null, shadow: false } as LabelStyle,
  count: { size: 18, color: INK, stroke: null, shadow: false } as LabelStyle,
  note: { size: 16, color: '#ffd27a' } as LabelStyle,
  chip: { size: 20, color: '#fff6e2', stroke: INK, strokeWidth: 3 } as LabelStyle,
  chipInd: { size: 20, color: '#ffe8a3', stroke: INK, strokeWidth: 3 } as LabelStyle,
  notice: { size: 32, color: '#ffd23f' } as LabelStyle,
};
/** A seat's name in its colour: the HUD chips and the hand panel's rows. */
export const hudName = (r: number): LabelStyle => ({ size: 22, color: SEAT_HEX[r] });
export const rowName = (r: number): LabelStyle => ({ size: 24, color: SEAT_HEX[r] });
/** The glyphs of the hand panel's "+N" and "–" columns. */
export const GAIN_GLYPHS = NUMERIC_GLYPHS + '–';

/** Names as the HUD chips and the seat plates show them (long ones cut). */
export const hudShort = (s: string): string => (s.length > 9 ? s.slice(0, 8) + '…' : s);
export const plateShort = (s: string): string => (s.length > 12 ? s.slice(0, 11) + '…' : s);

// ------------------------------------------------------------------ painted or live labels

/** Lines painted ahead (text and style): `label` places those as images and anything else as a live Text. */
const painted = new Set<string>();
const sig = (s: string, o: LabelStyle): string => JSON.stringify(o) + '|' + s;

/** Paints a label ahead (the prebake) and records it as painted. */
export function bakeLabel(scene: Phaser.Scene, s: string, o: LabelStyle): void {
  if (!s.trim()) return;
  labelTexture(scene, s, o);
  painted.add(sig(s, o));
}

export type LabelObj = Phaser.GameObjects.Image | Phaser.GameObjects.Text;

/**
 * A label at (x, y) (its letters' left edge, centre or right edge at x, by `ax`): the painted
 * texture when it was painted ahead, otherwise a live Text in the same face, size and colours (a
 * player's name at an online table, a line after a language switch). Nothing is painted here.
 */
export function label(scene: Phaser.Scene, x: number, y: number, s: string, o: LabelStyle, ax: 0 | 0.5 | 1 = 0.5): LabelObj {
  if (painted.has(sig(s, o))) return labelAt(scene, x, y, s, o, ax);
  const P = menuTheme()!.palette;
  const size = o.size ?? 32;
  const txt = themeText(scene, x, y, s, {
    size, color: o.color ?? o.fill?.[1] ?? P.label,
    stroke: o.stroke ?? undefined, strokeWidth: o.stroke === null ? 0 : o.strokeWidth, shadow: o.shadow,
  });
  // themeText pads its box by 0.12 of the size on either side
  const pad = Math.ceil(size * 0.12);
  if (ax === 0) txt.setOrigin(0, 0.5).setX(x - pad);
  else if (ax === 1) txt.setOrigin(1, 0.5).setX(x + pad);
  return txt;
}

/**
 * A translated line, its words painted ahead and the names in it (`vars`) painted too when they
 * were (solo: the bots and "You"), live otherwise. `text` is the whole line (read by the tests).
 * `align` 0 / 0.5 / 1 anchors it at x.
 */
export class Line extends Phaser.GameObjects.Container {
  text = '';
  textWidth = 0;
  private key = '';

  constructor(scene: Phaser.Scene, x: number, y: number, private align: 0 | 0.5 | 1 = 0.5) {
    super(scene, x, y);
    scene.add.existing(this);
  }

  /** The translation `key` with its values, in style `o`. */
  set(key: string, vars: Record<string, string>, o: LabelStyle): this {
    const names = Object.keys(vars);
    const parts = names.length ? fmtParts(key, names).map((p) => ('s' in p ? p.s : vars[p.v])) : [t(key)];
    return this.lay(t(key, vars), parts, o);
  }

  /** A plain line. */
  plain(s: string, o: LabelStyle): this {
    return this.lay(s, [s], o);
  }

  private lay(text: string, parts: string[], o: LabelStyle): this {
    const k = sig(text, o);
    if (k === this.key || !this.scene) return this;
    this.key = k;
    this.text = text;
    this.removeAll(true);
    const ws = parts.map((p) => labelWidth(p, o));
    this.textWidth = ws.reduce((a, b) => a + b, 0);
    this.setSize(this.textWidth, 1);
    let x = -this.textWidth * this.align;
    parts.forEach((p, i) => {
      if (p.trim()) this.add(label(this.scene, x + ws[i] / 2, 0, p, o));
      x += ws[i];
    });
    return this;
  }
}

/** Paints a Line's words ahead (and the names that may fill it). */
export function bakeLine(scene: Phaser.Scene, key: string, varNames: string[], o: LabelStyle, names: string[] = []): void {
  if (!varNames.length) { bakeLabel(scene, t(key), o); return; }
  for (const p of fmtParts(key, varNames)) if ('s' in p) bakeLabel(scene, p.s, o);
  for (const n of names) bakeLabel(scene, n, o);
}

/** A FmtLine (painted words, glyph values) that keeps its whole text (the HUD's "HAND 2/5", read by the tests). */
export class FmtText extends FmtLine {
  text = '';
  set(key: string, vars: Record<string, string | number>): this {
    this.text = t(key, vars);
    return super.set(key, vars);
  }
}

/** A tile key (the theme's KitButton) that can also be pressed from the keyboard (Enter) and by the test benches. */
export class TileKey extends KitButton {
  constructor(scene: Phaser.Scene, x: number, y: number, o: KitButtonOptions, private act: () => void) {
    super(scene, x, y, o, act);
  }

  press(): void {
    if (!this.active || !this.enabled) return;
    if (this.o.sfx !== null) playSfx(this.scene, this.o.sfx ?? 'ui-click');
    this.act();
  }
}

// ------------------------------------------------------------------ painted pieces

const rounded = (x: number, y: number, w: number, h: number, r: number): Path2D => {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  return p;
};

function mapleGrad(c: CanvasRenderingContext2D, y: number, h: number): CanvasGradient {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, MAPLE_HI); g.addColorStop(0.5, MAPLE); g.addColorStop(1, MAPLE_LO);
  return g;
}

/**
 * A maple-rimmed groove w x h at (x, y): a thin rail of maple round the rack's dark shelf, its
 * shadow at the top and a lit lip below, an ivory hairline outside. The HUD chips (OKEY_THEME.hud),
 * the seats' name plates and the turn hint. Only vertical gradients, so it 3-slices cleanly.
 */
export function railChip(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, o: { alpha?: number; rim?: string; glow?: string } = {}): void {
  const r = h / 2, a = o.alpha ?? 0.94;
  c.save();
  c.shadowColor = o.glow ?? 'rgba(0,0,0,0.5)'; c.shadowBlur = o.glow ? 10 : 6; c.shadowOffsetY = o.glow ? 0 : 3;
  c.fillStyle = mapleGrad(c, y, h); c.fill(rounded(x, y, w, h, r));
  c.restore();
  const inner = rounded(x + 3, y + 3, w - 6, h - 6, r - 3);
  const g = c.createLinearGradient(0, y + 3, 0, y + h - 3);
  g.addColorStop(0, `rgba(52,30,15,${a})`); g.addColorStop(1, `rgba(24,13,6,${a})`);
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fill(inner);
  c.restore();
  c.fillStyle = g; c.fill(inner);
  c.save(); c.clip(inner);
  const top = c.createLinearGradient(0, y + 3, 0, y + 3 + h * 0.3);
  top.addColorStop(0, 'rgba(0,0,0,0.5)'); top.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = top; c.fillRect(x, y + 3, w, h * 0.3);
  const lip = c.createLinearGradient(0, y + h - 9, 0, y + h - 3);
  lip.addColorStop(0, 'rgba(255,220,170,0)'); lip.addColorStop(1, 'rgba(255,220,170,0.22)');
  c.fillStyle = lip; c.fillRect(x, y + h - 9, w, 6);
  c.restore();
  c.lineWidth = o.rim ? 2.5 : 1.2; c.strokeStyle = o.rim ?? 'rgba(255,236,200,0.6)';
  c.stroke(rounded(x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75));
}

const PILL_PAD = 10;
type PillKind = 'mine' | 'wait' | 'plate';

function pillKey(scene: Phaser.Scene, kind: PillKind, h: number): string {
  const w = h + 4;
  return bake(scene, `ok-pill-${kind}-${h}`, w + PILL_PAD * 2, h + PILL_PAD * 2, (c) => {
    if (kind === 'mine') railChip(c, PILL_PAD, PILL_PAD, w, h, { rim: '#ffd23f', glow: 'rgba(255,200,61,0.75)' });
    else if (kind === 'wait') railChip(c, PILL_PAD, PILL_PAD, w, h, { alpha: 0.72 });
    else railChip(c, PILL_PAD, PILL_PAD, w, h);
  });
}

/** A maple-rimmed groove `w` x `h` centred on (x, y), stretched sideways from its middle. */
export function pill(scene: Phaser.Scene, x: number, y: number, kind: PillKind, w: number, h = 44): Phaser.GameObjects.NineSlice | Phaser.GameObjects.Image {
  const key = pillKey(scene, kind, h);
  const cap = h / 2 + PILL_PAD;
  if (scene.sys.renderer.type === Phaser.WEBGL) return scene.add.nineslice(x, y, key, undefined, w + PILL_PAD * 2, h + PILL_PAD * 2, cap, cap, 0, 0);
  return scene.add.image(x, y, key).setDisplaySize(w + PILL_PAD * 2, h + PILL_PAD * 2);
}

/** Resizes a pill (`pill`) to w x h, and points it at another kind. */
export function sizePill(scene: Phaser.Scene, obj: Phaser.GameObjects.NineSlice | Phaser.GameObjects.Image, kind: PillKind, w: number, h = 44): void {
  const key = pillKey(scene, kind, h);
  if (obj.texture.key !== key) obj.setTexture(key);
  if (obj instanceof Phaser.GameObjects.NineSlice) obj.setSize(w + PILL_PAD * 2, h + PILL_PAD * 2);
  else obj.setDisplaySize(w + PILL_PAD * 2, h + PILL_PAD * 2);
}

const ROW_PAD = 8;
/** A row of the hand panel's table: the rack's groove; mine with a rim in my seat's colour, the winner's lit in gold. */
export function rowKey(scene: Phaser.Scene, kind: 'base' | 'me' | 'win'): string {
  const { w, h } = ROW;
  return bake(scene, `ok-row-${kind}`, w + ROW_PAD * 2, h + ROW_PAD * 2, (c) => {
    c.translate(ROW_PAD, ROW_PAD);
    const r = h / 2, shape = rounded(0, 0, w, h, r);
    if (kind === 'win') {
      c.save(); c.shadowColor = 'rgba(255,200,61,0.8)'; c.shadowBlur = 9; c.fillStyle = '#000'; c.fill(shape); c.restore();
    }
    const g = c.createLinearGradient(0, 0, 0, h);
    if (kind === 'win') { g.addColorStop(0, '#5a3d0c'); g.addColorStop(1, '#2e1d05'); }
    else { g.addColorStop(0, 'rgba(20,10,4,0.62)'); g.addColorStop(1, 'rgba(48,26,12,0.62)'); }
    c.save(); c.globalCompositeOperation = 'destination-out'; c.fill(shape); c.restore();
    c.fillStyle = g; c.fill(shape);
    c.save(); c.clip(shape);
    const top = c.createLinearGradient(0, 0, 0, 12);
    top.addColorStop(0, 'rgba(0,0,0,0.55)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = top; c.fillRect(0, 0, w, 12);
    const lip = c.createLinearGradient(0, h - 7, 0, h);
    lip.addColorStop(0, 'rgba(255,220,170,0)'); lip.addColorStop(1, 'rgba(255,220,170,0.2)');
    c.fillStyle = lip; c.fillRect(0, h - 7, w, 7);
    c.restore();
    c.lineWidth = kind === 'base' ? 1.2 : 2.5;
    c.strokeStyle = kind === 'win' ? '#ffd23f' : kind === 'me' ? SEAT_HEX[0] : 'rgba(255,230,190,0.28)';
    c.stroke(rounded(0.75, 0.75, w - 1.5, h - 1.5, r - 0.75));
  });
}

/** A little gold crown before the leader's name. */
export function crownKey(scene: Phaser.Scene): string {
  return bake(scene, 'ok-crown', 34, 28, (c) => {
    c.translate(3, 3);
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 3; c.shadowOffsetY = 1.5;
    const g = c.createLinearGradient(0, 0, 0, 20);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ffc83d'); g.addColorStop(1, '#b8780c');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(1, 19); c.lineTo(0, 5); c.lineTo(8, 11); c.lineTo(14, 1); c.lineTo(20, 11); c.lineTo(28, 5); c.lineTo(27, 19);
    c.closePath(); c.fill();
    c.shadowColor = 'transparent';
    c.lineWidth = 1.4; c.strokeStyle = '#5a3606'; c.stroke();
    c.fillStyle = '#d7263d'; c.beginPath(); c.arc(14, 14, 2.6, 0, Math.PI * 2); c.fill();
    for (const [x, y] of [[0, 5], [14, 1], [28, 5]]) { c.fillStyle = '#fff6d0'; c.beginPath(); c.arc(x, y, 2, 0, Math.PI * 2); c.fill(); }
  });
}

/** The BOT tag: a small blue enamel tile on its side. */
export function botTagKey(scene: Phaser.Scene): string {
  return bake(scene, 'ok-bottag', 50, 30, (c) => {
    c.translate(4, 3);
    c.save(); c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 3; c.shadowOffsetY = 2;
    c.fillStyle = '#efe4cc'; c.fill(rounded(0, 0, 42, 22, 8)); c.restore();
    const g = c.createLinearGradient(0, 2, 0, 20);
    g.addColorStop(0, '#5b8cf0'); g.addColorStop(1, '#2a4fae');
    c.fillStyle = g; c.fill(rounded(2.5, 2.5, 37, 17, 6));
  });
}

/** An ivory tile disc (`lead`: gold) for a count or a score. */
export function discKey(scene: Phaser.Scene, size: number, lead = false): string {
  return bake(scene, `ok-disc-${size}${lead ? '-lead' : ''}`, size + 8, size + 8, (c) => {
    const r = size / 2, cx = r + 4, cy = r + 3;
    c.save(); c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = 3; c.shadowOffsetY = 2;
    c.fillStyle = lead ? '#c08a14' : '#cbbd9d'; c.beginPath(); c.arc(cx, cy + 1, r, 0, Math.PI * 2); c.fill(); c.restore();
    const g = c.createLinearGradient(0, cy - r, 0, cy + r);
    if (lead) { g.addColorStop(0, '#fff1a8'); g.addColorStop(1, '#ffc83d'); } else { g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#e4d8bd'); }
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy - 0.5, r - 1, 0, Math.PI * 2); c.fill();
    c.lineWidth = 1.4; c.strokeStyle = lead ? 'rgba(120,70,0,0.7)' : 'rgba(80,60,30,0.5)'; c.beginPath(); c.arc(cx, cy - 0.5, r - 1, 0, Math.PI * 2); c.stroke();
  });
}

// ------------------------------------------------------------------ the match's result titles

/**
 * The result screen's heading and win flag from the totals: a first place shared with others is
 * still a win (the title names everyone on it). The Play scene ends the match with it, and the
 * prebake paints every solo title ahead with it.
 */
export function matchTitle(scores: number[], me: number, nameOf: (seat: number) => string): { win: boolean; title: string } {
  const best = Math.max(...scores);
  const top = [0, 1, 2, 3].filter((s) => scores[s] === best);
  const win = best > 0 && top.includes(me);
  const name = top.map(nameOf).join(', ');
  const title = best === 0 ? t('noWinner') : top.length > 1 ? t(win ? 'matchShared' : 'matchWonBy', { name })
    : win ? t('matchWon') : t('matchWonBy', { name });
  return { win, title };
}

// ------------------------------------------------------------------ the prebake

/** The solo table's names: me and the three bots, by seat (the bots get these names in solo play). */
export const soloNames = (): string[] => [t('you'), t('bot0'), t('bot1'), t('bot2')];

/**
 * Paints every piece of the in-game screens in the current language: the keys' faces and labels,
 * the panel's and the banner's lines, the rows, the HUD's and the plates' names (solo), the digits,
 * the solo result titles. Cached, so a second call only checks the keys.
 */
export function prebakeOkey(scene: Phaser.Scene): void {
  if (!menuTheme()) return;
  // the hand panel's tile key, and the rack keys' icons (drawn at the size TouchFace shows them)
  bakeButton(scene, 'button', PANEL_KEY.w, PANEL_KEY.h, KEY_RED);
  for (const icon of RACK_ICONS) touchIconTexture(scene, icon, RACK_KEY_R * 1.24);
  for (const k of ['nextHand', 'results']) labelTexture(scene, t(k), ST.panelKey);
  // the shapes
  for (const k of ['mine', 'wait', 'plate'] as PillKind[]) pillKey(scene, k, 44);
  pillKey(scene, 'plate', 34);
  pillKey(scene, 'wait', 56);
  for (const k of ['base', 'me', 'win'] as const) rowKey(scene, k);
  crownKey(scene);
  botTagKey(scene);
  discKey(scene, 30);
  discKey(scene, 34);
  discKey(scene, 34, true);
  const names = soloNames();
  const bots = names.slice(1);
  // the turn hint and the cue
  for (const k of ['yourDraw', 'yourDiscard', 'canFinish', 'canFinishOkey']) bakeLabel(scene, t(k), ST.hintMine);
  for (const k of ['timeUp', 'backNextTurn', 'refDealing']) bakeLabel(scene, t(k), ST.hintWait);
  bakeLine(scene, 'waitingFor', ['name'], ST.hintWait, bots);
  for (const k of ['pickTile', 'cantFinish']) bakeLabel(scene, t(k), ST.hintBad);
  bakeLabel(scene, t('yourTurn'), ST.cue);
  // the okey banner
  bakeLabel(scene, t('okeyFinish'), ST.bannerTitle);
  bakeLabel(scene, t('okeyFinishYou'), ST.bannerWho);
  bakeLine(scene, 'okeyFinishBy', ['name'], ST.bannerWho, bots);
  glyphAtlas(scene, ST.x2);
  // the hand panel
  bakeLabel(scene, t('handWonYou'), ST.titleMe);
  bakeLine(scene, 'handWon', ['name'], ST.titleOther, bots);
  bakeLabel(scene, t('pileOut'), ST.titleDraw);
  for (const kind of ['normalWin', 'withPairs']) {
    bakeLabel(scene, t(kind), ST.how);
    bakeLabel(scene, `${t(kind)} · ${t('withOkey')}`, ST.how);
  }
  glyphAtlas(scene, ST.pts);
  for (const k of ['player', 'thisHand', 'total']) bakeLabel(scene, t(k), ST.col);
  bakeLabel(scene, t('lastTile'), ST.caption);
  names.forEach((n, i) => bakeLabel(scene, n, rowName(i)));
  bakeLabel(scene, t('botTag'), ST.tag);
  glyphAtlas(scene, ST.gain, GAIN_GLYPHS);
  glyphAtlas(scene, ST.gainNone, GAIN_GLYPHS);
  glyphAtlas(scene, ST.total);
  bakeLabel(scene, t('waitHostHand'), ST.wait);
  // the HUD, the seats and the middle
  bakeFmt(scene, 'handOf', ['n', 'm'], ST.hudHand);
  glyphAtlas(scene, ST.hudPts);
  names.forEach((n, i) => bakeLabel(scene, hudShort(n), hudName(i)));
  for (const n of bots) bakeLabel(scene, plateShort(n), ST.plateName);
  glyphAtlas(scene, ST.count);
  for (const k of ['botTag', 'standIn']) bakeLabel(scene, t(k), ST.note);
  bakeFmt(scene, 'left', ['n'], ST.chip);
  bakeLabel(scene, t('indicator'), ST.chipInd);
  // the player cards (mine with the lifetime rows, the others without) and the quick chat, in the theme
  prebakePlayerCard(scene, 6, 3);
  prebakePlayerCard(scene, 6, 0);
  prebakeQuickChat(scene, 80);
  // the game's own notices (the core's carry names: live)
  for (const k of ['timeUp', 'refNetwork', 'refNotTurn', 'cantFinish']) bakeLabel(scene, t(k), ST.notice);
  // the solo result titles: one top seat or several, the player among them or not, or nobody
  if (overlayTheme() && !net.active) {
    const nameOf = (s: number): string => names[s];
    const done = new Set<string>();
    for (let mask = 0; mask < 16; mask++) {
      const { win, title } = matchTitle([0, 1, 2, 3].map((s) => (mask >> s) & 1), 0, nameOf);
      if (done.has(title)) continue;
      done.add(title);
      labelTexture(scene, title, overlayHeadingStyle(win));
    }
  }
}
