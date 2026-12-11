// Clover Farm's own screens in the menu theme (theme.ts): the shop, the building, the market and
// the land panels on the plank board, the day's summary and the confirmations on the ledger card.
// The label styles they share live here, and `prebakeScreens` paints every board, plate, button and
// fixed line of them in Boot under the Ayvago intro (the theme's `prebake`), so opening a panel
// mostly only places images.
import Phaser from 'phaser';
import { t, skinTexture, labelTexture, glyphAtlas, bakeFmt, type LabelStyle, type SkinState } from '@core';
import { ITEM_IDS, ANIMAL_KINDS, BUILDING_KINDS, DECOR_KINDS, UPGRADE_IDS } from './defs';
import { PARCELS } from './layout';
import { BARN, MEADOW, WOOD, LABEL_STROKE, INK, PANEL, TILE } from './theme';

const S = LABEL_STROKE;
const GOLD = ['#fffbe6', '#fff07a', '#ffc531', '#f08a1c'];

export const ROW_COLOR = 0x5a7a3a;
export const TILE_COLOR = { can: 0x5a7a3a, off: 0x5e5446 };
export const PRICE = { w: 132, h: 42 };
export const PRICE_COLOR = { can: MEADOW, poor: 0x9a3a32, locked: 0x6a6a5a, done: 0x3a78c8 };
export const BTN = { w: 220, h: 64 };
export const BTN_WIDE = { w: 320, h: 76 };
export const TAB = { w: 176, h: 56 };
/** The seed window's crop cards, and the colour of the chosen one (and of a goal that is done). */
export const SEED_CARD = { w: 148, h: 262 };
export const SEED_ON = 0x3f8a2a;
/** A goal's row on the task board, and CLAIM once it is done (gold, to stand out from the green). */
export const GOAL_ROW = { w: 1040, h: 124 };
export const CLAIM_COLOR = 0xe0a21e;
export const CLOSE = 64;

/** Panel titles and tabs. */
export const PANEL_TITLE: LabelStyle = { size: 40, fill: GOLD, stroke: S, strokeWidth: 8 };
export const TAB_LABEL: LabelStyle = { size: 24 };
/** A tile's name, its note and its price. */
export const TILE_NAME: LabelStyle = { size: 21, color: '#ffffff', stroke: S, strokeWidth: 4, shadow: false };
export const TILE_NOTE: LabelStyle = { size: 17, color: '#fff4dc', stroke: S, strokeWidth: 3, shadow: false, body: true };
export const PRICE_STYLE: LabelStyle = { size: 22, color: '#ffffff', stroke: S, strokeWidth: 4, shadow: false };
export const WALLET: LabelStyle = { size: 26, color: '#fff4dc', stroke: S, strokeWidth: 5, shadow: false };
export const COUNT: LabelStyle = { size: 20, color: '#ffffff', stroke: S, strokeWidth: 4, shadow: false };
export const BIG_NUM: LabelStyle = { size: 30, color: '#ffe27a', stroke: S, strokeWidth: 5, shadow: false };
export const BODY: LabelStyle = { size: 22, color: '#fff4dc', stroke: S, strokeWidth: 4, shadow: false, body: true };
export const BTN_LABEL: LabelStyle = { size: 26 };
/** The ledger cards (the day's summary, confirmations). */
export const SUM_TITLE: LabelStyle = { size: 46, color: '#c8402e', stroke: null, shadow: false };
export const SUM_ROW: LabelStyle = { size: 26, color: INK, stroke: null, shadow: false, body: true };
export const sumValue = (color: string): LabelStyle => ({ size: 30, color, stroke: null, shadow: false });
export const VALUE_COLORS = { good: '#2f8a2a', plain: INK, gold: '#b07a00' };
/** In-play banners and callouts. */
export const bannerStyle = (fill: string[]): LabelStyle => ({ size: 44, fill, stroke: S, strokeWidth: 9 });
export const BANNER = { gold: GOLD, green: ['#f4fff0', '#c8f5b0', '#4fbf3a'], blue: ['#f0fbff', '#b8e6ff', '#3a9ae0'] };
export const popStyle = (color: string, size: number, body = false): LabelStyle =>
  ({ size, ...(color === 'gold' ? { fill: GOLD } : { color }), stroke: S, strokeWidth: Math.max(4, Math.round(size * (body ? 0.24 : 0.2))), ...(body ? { body: true } : {}) });

/** The fixed callouts: [key, colour, size, body]. */
export const POPS: [string, string, number, boolean][] = [
  ['dogGo', '#ffe27a', 28, false],
  ['dogNo', '#ffd0c0', 24, true],
  ['eatenPop', '#ff8a7a', 26, true],
  ['fertPop', '#c8ff9a', 26, true],
  ['barnFullPop', '#ffb070', 26, true],
  ['poor', '#ff8a7a', 26, false],
  ['bought', '#7dffa0', 30, false],
];

/** Every board, plate, button and fixed line of the farm's screens and callouts (current language). */
export function prebakeScreens(scene: Phaser.Scene): void {
  const btn = (w: number, h: number, color: number, extra: SkinState[] = []) => { for (const st of ['up', 'over', 'down', ...extra] as SkinState[]) skinTexture(scene, 'button', w, h, st, color); };
  skinTexture(scene, 'board', PANEL.w, PANEL.h, 'up', WOOD);
  for (const st of ['up', 'on'] as SkinState[]) for (const c of Object.values(TILE_COLOR)) skinTexture(scene, 'plate', TILE.w, TILE.h, st, c);
  for (const c of Object.values(PRICE_COLOR)) skinTexture(scene, 'plate', PRICE.w, PRICE.h, 'up', c);
  btn(TAB.w, TAB.h, WOOD, ['on']);
  btn(TAB.w, TAB.h, MEADOW, ['on']);
  // the seed window's cards and the task board's rows and CLAIM
  for (const st of ['up', 'on'] as SkinState[]) for (const c of [TILE_COLOR.can, TILE_COLOR.off, SEED_ON]) skinTexture(scene, 'plate', SEED_CARD.w, SEED_CARD.h, st, c);
  for (const c of [ROW_COLOR, SEED_ON]) skinTexture(scene, 'plate', GOAL_ROW.w, GOAL_ROW.h, 'up', c);
  btn(170, 64, CLAIM_COLOR);
  btn(170, 64, 0x6a6a5a);
  btn(BTN.w, BTN.h, MEADOW, ['off']);
  btn(BTN.w, BTN.h, BARN, ['off']);
  btn(BTN_WIDE.w, BTN_WIDE.h, MEADOW);
  btn(BTN_WIDE.w, BTN_WIDE.h, BARN);
  btn(CLOSE, CLOSE, BARN);
  for (const k of ['tabAnimals', 'tabBuildings', 'tabDecor', 'tabLand', 'tabFarm', 'shopTitle', 'marketTitle', 'tabOrders', 'tabSell', 'mapTitle', 'seedTitle', 'tasksTitle', 'tabGoals']) labelTexture(scene, t(k), k.startsWith('tab') ? TAB_LABEL : PANEL_TITLE);
  for (const it of ITEM_IDS) labelTexture(scene, t('i_' + it), TILE_NAME);
  for (const a of ANIMAL_KINDS) labelTexture(scene, t('a_' + a), TILE_NAME);
  for (const b of BUILDING_KINDS) { labelTexture(scene, t('b_' + b), TILE_NAME); labelTexture(scene, t('b_' + b), PANEL_TITLE); }
  for (const d of DECOR_KINDS) labelTexture(scene, t('d_' + d), TILE_NAME);
  for (const u of UPGRADE_IDS) labelTexture(scene, t('u_' + u), TILE_NAME);
  for (const p of PARCELS) labelTexture(scene, t('land_' + p.theme), TILE_NAME);
  for (const k of ['make', 'deliver', 'upgrade', 'buy', 'keepFarming', 'endDay', 'yes', 'no', 'openMap']) labelTexture(scene, t(k), BTN_LABEL);
  for (const k of ['full', 'noRoom', 'needLand', 'owned']) labelTexture(scene, t(k), TILE_NOTE);
  bakeFmt(scene, 'lvN', ['n'], TILE_NOTE);
  bakeFmt(scene, 'lvN', ['n'], PRICE_STYLE);
  for (const st of [PRICE_STYLE, WALLET, COUNT, BIG_NUM, TILE_NOTE]) glyphAtlas(scene, st);
  labelTexture(scene, t('daySummary'), SUM_TITLE);
  for (const k of ['s_earned', 's_orders', 's_level', 's_value']) labelTexture(scene, t(k), SUM_ROW);
  for (const c of Object.values(VALUE_COLORS)) glyphAtlas(scene, sumValue(c));
  for (const [k, c, s, body] of POPS) labelTexture(scene, t(k), popStyle(c, s, body));
}
