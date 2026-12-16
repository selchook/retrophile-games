// Apex Cup's words in play: the race card, the shouts (countdown, laps, the finish, wrong way,
// splashes) and the small pops (cash, nitro, the drift's call), painted as labels in the theme's Racing
// Sans One with gradient fills and dark ink, the same look as the results and the garage. The
// fixed ones are painted ahead under the intro (the theme's prebake); a label is cached by its
// string, so a pop of a new amount paints once.
import { Phaser, t, loc, labelAt, labelTexture, fitWidth, shadeColor, bakePara, type LabelStyle } from '@core';
import { ordinal, money } from './strings';
import { TRACKS, CUPS, RACES_PER_CUP } from './tracks';
import { TUNING, coinCash } from './campaign';
import { LAPS } from './sim';

const INK = '#16181d';
const hex6 = (n: number): string => '#' + n.toString(16).padStart(6, '0');

/** A gradient from pale to the colour to its shade, inked. */
export function calloutStyle(color: string, size: number): LabelStyle {
  const c = parseInt(color.slice(1), 16);
  return { size, fill: [hex6(shadeColor(c, 0.75)), color, hex6(shadeColor(c, -0.35))], stroke: INK, strokeWidth: Math.max(5, Math.round(size * 0.14)) };
}

export const S_BANNER: LabelStyle = { size: 60, fill: ['#fff6d0', '#ffd23f', '#ff7a1a'], stroke: INK, strokeWidth: 10 };
export const S_BANNER_SUB: LabelStyle = { size: 36, color: '#ffffff', stroke: INK, strokeWidth: 7 };
export const S_HINT_HEAD: LabelStyle = { size: 24, color: '#ffd23f', stroke: INK, strokeWidth: 5 };
export const S_HINT_BODY: LabelStyle = { size: 21, color: '#ffffff', stroke: INK, strokeWidth: 4, body: true };
/** A name over a car (online: both players; solo: the rivals). */
export const S_NAME: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 5 };
export const S_NAME_ME: LabelStyle = { size: 22, color: '#ffd23f', stroke: INK, strokeWidth: 5 };

export const SHOUT = {
  count: ['#ffd23f', 130], go: ['#7dff9a', 120], wrongWay: ['#ff6b6b', 60], lap: ['#ffffff', 60], finalLap: ['#ff9f43', 64],
  first: ['#ffd23f', 80], podium: ['#ffffff', 76], back: ['#ff7a7a', 76], splash: ['#6cc8ff', 56], landing: ['#ffb02e', 48],
} as const satisfies Record<string, readonly [string, number]>;
export const POP = { cash: ['#ffd23f', 28], nitro: ['#ff9f43', 28], noMoney: ['#ff7a7a', 28], info: ['#ffffff', 26] } as const satisfies Record<string, readonly [string, number]>;
/** The drift's call on release, in the colour of the boost's tier (the sparks' colours). */
const DRIFT_POP = ['#ffffff', '#5fd4ff', '#ff9a2e'];

export const shoutStyle = (k: keyof typeof SHOUT): LabelStyle => calloutStyle(SHOUT[k][0], SHOUT[k][1]);
export const popStyle = (k: keyof typeof POP): LabelStyle => calloutStyle(POP[k][0], POP[k][1]);
export const driftStyle = (tier: number): LabelStyle => calloutStyle(DRIFT_POP[tier] ?? DRIFT_POP[1], tier >= 2 ? 34 : 28);

/** The race card's first line. */
export const raceTitle = (cup: number, race: number): string => t('raceOf', { cup: loc(CUPS[cup].name).toUpperCase(), n: race + 1, m: RACES_PER_CUP });

/** Paints the race's fixed words ahead (under the intro). */
export function prebakeCallouts(scene: Phaser.Scene): void {
  for (let c = 0; c < CUPS.length; c++) for (let r = 0; r < RACES_PER_CUP; r++) labelTexture(scene, raceTitle(c, r), S_BANNER);
  labelTexture(scene, t('onlineRace'), S_BANNER);
  labelTexture(scene, t('onlineSub', { laps: LAPS }), S_BANNER_SUB);
  for (const tr of TRACKS) labelTexture(scene, loc(tr.name), S_BANNER_SUB);
  for (const n of ['3', '2', '1']) labelTexture(scene, n, shoutStyle('count'));
  labelTexture(scene, t('go'), shoutStyle('go'));
  labelTexture(scene, t('wrongWay'), shoutStyle('wrongWay'));
  labelTexture(scene, t('finalLap'), shoutStyle('finalLap'));
  for (let n = 2; n < LAPS; n++) labelTexture(scene, t('lapOf', { n, m: LAPS }), shoutStyle('lap'));
  for (let p = 1; p <= 4; p++) labelTexture(scene, placeShout(p), shoutStyle(p === 1 ? 'first' : p < 4 ? 'podium' : 'back'));
  labelTexture(scene, t('splash'), shoutStyle('splash'));
  labelTexture(scene, t('bigLanding'), shoutStyle('landing'));
  for (const tu of [TUNING.normal, TUNING.easy]) labelTexture(scene, '+' + money(coinCash(1, tu)), popStyle('cash'));
  labelTexture(scene, t('nitroPick'), popStyle('nitro'));
  for (const tier of [1, 2]) labelTexture(scene, t('driftCall'), driftStyle(tier));
  labelTexture(scene, t('back'), popStyle('info'));
  labelTexture(scene, t('noMoney'), popStyle('noMoney'));
  labelTexture(scene, t('hintSteer'), S_HINT_HEAD);
  bakePara(scene, t('hintPedals'), S_HINT_BODY, 360);
  labelTexture(scene, t('you'), S_NAME_ME);
  for (const n of ['Kaan', 'Mila', 'Viktor']) labelTexture(scene, n, S_NAME);
}

/** "1st!" … the place shout at the finish. */
export const placeShout = (p: number): string => `${ordinal(p)}!`;

/** A word that rises and fades from (x, y), in the theme's face. */
export function pop(scene: Phaser.Scene, x: number, y: number, s: string, o: LabelStyle): void {
  const img = fitWidth(labelAt(scene, x, y, s, o), scene.scale.width - 120).setDepth(6000).setScrollFactor(0);
  scene.tweens.add({ targets: img, y: y - 70, alpha: 0, duration: 750, ease: 'Cubic.easeOut', onComplete: () => img.destroy() });
}
