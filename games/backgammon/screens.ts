// The in-game panels in the tavla box's look (theme.ts): the score panel beside the board and the
// banner over it sit on the theme's card (the board's green felt in a walnut frame with pearl
// stars), every fixed word is a label painted once in Berkshire Swash (`labelTexture`), every
// number is set from a glyph atlas, and the short calls over the board (doubles, hit, no moves,
// who starts, your turn) are painted labels that rise and fade. Everything is painted under the
// boot screen (`prebakeScreens`, the theme's prebake), so play paints nothing new.
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, glyphAtlas, bakePara, themeLabel, prebakePlayerCard, prebakeQuickChat, type LabelStyle,
} from '@core';

const INK = '#1e0d03';

/** Points that win the match. */
export const MATCH = 5;

/** The score panel: right of the board (landscape) or under it (portrait). */
export const SIDE = { x: 1210, y: 270, w: 132, h: 316, head: 108 };
export const BOTTOM = { w: 660, h: 140, head: 210 };
/** The banner over the board when a game or the match ends. */
export const BANNER = { w: 580, h: 128 };

const gold = (size: number): LabelStyle => ({ size, fill: ['#fff7c8', '#ffd23f', '#c08a18'], stroke: INK, strokeWidth: Math.round(size * 0.16) });
const green = (size: number): LabelStyle => ({ size, fill: ['#efffe6', '#7dff96', '#2f9a48'], stroke: INK, strokeWidth: Math.round(size * 0.16) });
const blue = (size: number): LabelStyle => ({ size, fill: ['#effcff', '#8fdcff', '#3a8ab0'], stroke: INK, strokeWidth: Math.round(size * 0.16) });
const red = (size: number): LabelStyle => ({ size, fill: ['#fff0e6', '#ff9f80', '#d0482c'], stroke: INK, strokeWidth: Math.round(size * 0.16) });

export const ST = {
  /** The panel's heading ("MATCH TO 5"), its captions (PIPS, SCORE) and its numbers. */
  head: { size: 16, color: '#f1d48a', stroke: INK, strokeWidth: 4 } as LabelStyle,
  cap: { size: 19, color: '#f4e2bb', stroke: INK, strokeWidth: 4 } as LabelStyle,
  pipsMe: gold(36),
  pipsThem: blue(36),
  score: { size: 30, color: '#fff6e6', stroke: INK, strokeWidth: 5 } as LabelStyle,
  /** The banner: a game won or lost (+points), the match won or lost. */
  gameWin: green(50),
  gameLose: red(50),
  matchWin: gold(56),
  matchLose: red(56),
  /** Calls over the board. */
  call: { gold: gold(32), green: green(32), blue: blue(32), red: red(30), redSmall: red(24), turn: gold(46) },
  /** The checker counts on tall stacks (ivory and ebony checkers) and the dice sum on a target. */
  countW: { size: 19, color: '#201e1d', stroke: '#fff6e6', strokeWidth: 4, shadow: false } as LabelStyle,
  countB: { size: 19, color: '#fff6e6', stroke: '#000000', strokeWidth: 4, shadow: false } as LabelStyle,
  sum: { size: 20, color: '#0b2a33', stroke: '#e8fbff', strokeWidth: 3, shadow: false } as LabelStyle,
};

export type CallKind = keyof typeof ST.call;

/** Every call the board shows, by its string key and look (painted ahead). */
const CALLS: Array<[string, CallKind]> = [
  ['doubles', 'gold'], ['openTie', 'gold'], ['youStart', 'green'], ['theyStart', 'blue'],
  ['noMoves', 'red'], ['hit', 'green'], ['hit', 'red'], ['barFirst', 'redSmall'], ['cantMove', 'redSmall'],
  ['yourTurn', 'turn'],
];

/** A banner's text and look: "GAME WON! +1", "GAMMON! +2", "MATCH LOST" ... */
export function bannerLines(): Array<[string, LabelStyle]> {
  const out: Array<[string, LabelStyle]> = [];
  for (const pts of [1, 2]) {
    const win = pts === 2 ? t('mars') : t('gameWin');
    const lose = pts === 2 ? t('mars') : t('gameLose');
    out.push([`${win} +${pts}`, ST.gameWin], [`${lose} +${pts}`, ST.gameLose]);
  }
  out.push([t('matchWin'), ST.matchWin], [t('matchLose'), ST.matchLose]);
  return out;
}

/** The theme's cards these panels use, for this run's orientation. */
export function screenCards(): Array<{ w: number; h: number }> {
  return [isLandscape() ? { w: SIDE.w, h: SIDE.h } : { w: BOTTOM.w, h: BOTTOM.h }, BANNER];
}

/** Paints every label, number atlas and card of the in-game screens (the theme's prebake). */
export function prebakeScreens(scene: Phaser.Scene): void {
  bakePara(scene, t('matchTo', { n: MATCH }), ST.head, isLandscape() ? SIDE.head : BOTTOM.head);
  for (const k of ['pipsLabel', 'score']) labelTexture(scene, t(k), ST.cap);
  for (const st of [ST.pipsMe, ST.pipsThem, ST.score]) glyphAtlas(scene, st, '0123456789');
  for (const st of [ST.countW, ST.countB, ST.sum]) glyphAtlas(scene, st, '0123456789');
  for (const [s, st] of bannerLines()) labelTexture(scene, s, st);
  for (const [k, kind] of CALLS) labelTexture(scene, t(k), ST.call[kind]);
  // the core's player card (6 match rows, 3 lifetime) and quick chat, in the theme
  prebakePlayerCard(scene, 6, 3);
  prebakeQuickChat(scene, 76);
}

/** A call over the board: a painted label that pops up, rises and fades (as the core's popup). */
export function callout(scene: Phaser.Scene, x: number, y: number, s: string, kind: CallKind): Phaser.GameObjects.Image {
  const img = themeLabel(scene, x, y, s, ST.call[kind]).setDepth(6000).setScale(0.4);
  scene.tweens.add({ targets: img, scale: 1, duration: 180, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: img, y: y - 70, alpha: 0, delay: 380, duration: 640, ease: 'Cubic.easeOut', onComplete: () => img.destroy() });
  return img;
}
