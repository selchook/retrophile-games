// Clover Farm's own screens in the menu theme (theme.ts): the day's intro card, the day's summary,
// the farm shop and the season's end, all on the ledger card or the plank board. The label styles
// they share live here, and `prebakeScreens` paints every piece and fixed line of them in Boot
// under the Ayvago intro (the theme's `prebake`), so opening a screen only places images.
import Phaser from 'phaser';
import { t, skinTexture, labelTexture, bakeFmt, glyphAtlas, type LabelStyle, type SkinState } from '@core';
import { UPGRADES, CROP_IDS } from './defs';
import { BARN, MEADOW, WOOD, LABEL_STROKE, INK, SHOP, SHOP_W, shopH } from './theme';

const S = LABEL_STROKE;
const GOLD = ['#fffbe6', '#fff07a', '#ffc531', '#f08a1c'];

export const RESULT_BTN = { w: 400, h: 86 };
export const OPEN_BTN = { w: 420, h: 84 };
export const ROW_COLOR = 0x5a7a3a;
export const PRICE = { w: 112, h: 40 };
export const PRICE_COLOR = { can: MEADOW, poor: 0x9a3a32, max: 0x6a6a5a };

/** The day's number and the summary's heading on the ledger. */
export const DAY_TITLE: LabelStyle = { size: 60, fill: GOLD, stroke: S, strokeWidth: 10 };
export const CARD_LINE: LabelStyle = { size: 28, color: INK, stroke: null, shadow: false, body: true };
export const CARD_NEWS: LabelStyle = { size: 26, color: '#2f7a2a', stroke: null, shadow: false, body: true };
export const SUM_TITLE: LabelStyle = { size: 46, color: '#c8402e', stroke: null, shadow: false };
export const SUM_ROW: LabelStyle = { size: 28, color: INK, stroke: null, shadow: false, body: true };
export const sumValue = (color: string): LabelStyle => ({ size: 32, color, stroke: null, shadow: false });
export const VALUE_COLORS = { good: '#2f8a2a', bad: '#c42a1e', plain: INK, gold: '#b07a00' };
export const PERFECT: LabelStyle = { size: 26, color: '#c8402e', stroke: null, shadow: false, body: true };
/** The shop. */
export const SHOP_TITLE: LabelStyle = { size: 42, fill: GOLD, stroke: S, strokeWidth: 8 };
export const ROW_NAME: LabelStyle = { size: 24, color: '#ffffff', stroke: S, strokeWidth: 4, shadow: false };
export const ROW_DESC: LabelStyle = { size: 18, color: '#fff4dc', stroke: S, strokeWidth: 3, shadow: false, body: true };
export const PRICE_STYLE: LabelStyle = { size: 22, color: '#ffffff', stroke: S, strokeWidth: 4, shadow: false };
export const WALLET: LabelStyle = { size: 28, color: '#fff4dc', stroke: S, strokeWidth: 5, shadow: false };
export const KEY_TAG: LabelStyle = { size: 16, color: '#ffe27a', stroke: S, strokeWidth: 4, shadow: false, body: true };
export const OPEN_LABEL: LabelStyle = { size: 32 };
export const BTN_SIZE = 30;
/** In-play banners and callouts. */
export const bannerStyle = (fill: string[]): LabelStyle => ({ size: 44, fill, stroke: S, strokeWidth: 9 });
export const BANNER = { gold: GOLD, red: ['#fff0ea', '#ffb0a0', '#e04a3a'], green: ['#f4fff0', '#c8f5b0', '#4fbf3a'] };
export const popStyle = (color: string, size: number, body = false): LabelStyle =>
  ({ size, ...(color === 'gold' ? { fill: GOLD } : { color }), stroke: S, strokeWidth: Math.max(4, Math.round(size * (body ? 0.24 : 0.2))), ...(body ? { body: true } : {}) });

/** Every face, card and fixed line of the farm's screens and callouts (current language). */
export function prebakeScreens(scene: Phaser.Scene): void {
  const btn = (w: number, h: number, color: number) => { for (const st of ['up', 'over', 'down'] as SkinState[]) skinTexture(scene, 'button', w, h, st, color); };
  // the intro
  bakeFmt(scene, 'dayN', ['n'], DAY_TITLE);
  for (const k of ['lastDay', 'day1goal', 'foxNews', 'deerNews', 'busyNews']) labelTexture(scene, t(k), k === 'day1goal' || k === 'lastDay' ? CARD_LINE : CARD_NEWS);
  for (const c of CROP_IDS) labelTexture(scene, t('newSeed', { name: t('i_' + c) }), CARD_NEWS);
  for (const a of ['sheep', 'pig']) labelTexture(scene, t('newAnimal', { name: t('a_' + a) }), CARD_NEWS);
  // the summary
  bakeFmt(scene, 'dayDone', ['n'], SUM_TITLE);
  for (const k of ['r_filled', 'r_missed', 'r_shooed', 'r_earned', 'seasonSoFar']) labelTexture(scene, t(k), SUM_ROW);
  for (const c of Object.values(VALUE_COLORS)) glyphAtlas(scene, sumValue(c));
  btn(RESULT_BTN.w, RESULT_BTN.h, MEADOW);
  labelTexture(scene, t('toShop'), { size: BTN_SIZE });
  // the shop
  for (const n of [UPGRADES.filter((u) => u.day <= 1).length, UPGRADES.filter((u) => u.day <= 2).length, UPGRADES.length]) skinTexture(scene, 'board', SHOP_W, shopH(n), 'up', WOOD);
  labelTexture(scene, t('shopTitle'), SHOP_TITLE);
  labelTexture(scene, t('wallet') + ':', WALLET);
  glyphAtlas(scene, WALLET);
  for (const st of ['up', 'on'] as SkinState[]) skinTexture(scene, 'plate', SHOP.row.w, SHOP.row.h, st, ROW_COLOR);
  for (const c of Object.values(PRICE_COLOR)) skinTexture(scene, 'plate', PRICE.w, PRICE.h, 'up', c);
  for (const u of UPGRADES) { labelTexture(scene, t('u_' + u.id), ROW_NAME); labelTexture(scene, t('d_' + u.id), ROW_DESC); }
  labelTexture(scene, t('maxed'), PRICE_STYLE);
  glyphAtlas(scene, PRICE_STYLE);
  glyphAtlas(scene, KEY_TAG);
  btn(OPEN_BTN.w, OPEN_BTN.h, BARN);
  bakeFmt(scene, 'openDay', ['n'], OPEN_LABEL);
  // the season's end
  for (let k = 0; k <= 3; k++) labelTexture(scene, t('rank' + k), SUM_TITLE);
  labelTexture(scene, t('seasonTotal'), SUM_ROW);
  // in-play callouts with a fixed text
  for (const [k, c, s, body] of POPS) labelTexture(scene, t(k), popStyle(c, s, body));
  labelTexture(scene, t('closing'), bannerStyle(BANNER.gold));
  labelTexture(scene, t('revived'), bannerStyle(BANNER.green));
}

/** The fixed callouts: [key, colour, size, body]. */
export const POPS: [string, string, number, boolean][] = [
  ['quick', '#9fe3ff', 28, false],
  ['missedPop', '#ff8a7a', 32, false],
  ['dogGo', '#ffe27a', 28, false],
  ['dogNo', '#ffd0c0', 24, true],
  ['eatenPop', '#ff8a7a', 26, true],
  ['wiltPop', '#e0c090', 26, false],
  ['doublePop', '#7dffa0', 28, false],
  ['poor', '#ff8a7a', 26, false],
  ['bought', '#7dffa0', 30, false],
];
