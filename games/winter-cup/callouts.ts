// The Winter Cup's words in play: the start calls, the big callouts (FINISH!, TELEMARK!, HIT, CHAMPION!),
// the words and marks popping over the athletes, the stroke judgements and the one-line hint,
// all painted in the theme's display face with an icy gradient and the navy ink. The fixed ones
// are painted ahead under the intro (the theme's prebake); marks and times are painted once per
// value (labels cache by string).
import { Phaser, t, labelTexture, shadeColor, type LabelStyle } from '@core';
import { EVENTS } from './scoring';
import { ordinal } from './strings';

/** The theme's ink (theme.ts / panels.ts). */
export const INK = '#0f2347';
const hex6 = (n: number): string => '#' + n.toString(16).padStart(6, '0');

/**
 * A callout in the theme's face: the colour as a gradient from pale to its shade, navy ink.
 * Gold is the cup's own gradient; white turns icy blue at the bottom.
 */
export function calloutStyle(color: string, size: number): LabelStyle {
  const sw = Math.max(5, Math.round(size * 0.15));
  if (color === '#ffd23f') return { size, fill: ['#fffbe0', '#ffd23f', '#c27a10'], stroke: INK, strokeWidth: sw };
  if (color === '#ffffff') return { size, fill: ['#ffffff', '#eef7ff', '#a9cdee'], stroke: INK, strokeWidth: sw };
  const c = parseInt(color.slice(1), 16);
  return { size, fill: [hex6(shadeColor(c, 0.75)), color, hex6(shadeColor(c, -0.35))], stroke: INK, strokeWidth: sw };
}

/** The one-line hint at the bottom: a sentence, in the body font, white on navy ink. */
export const S_HINT: LabelStyle = { size: 20, color: '#ffffff', stroke: INK, strokeWidth: 5, body: true };
/** The stroke and timing judgements and their colours. */
export const JUDGE_COLOR = { perfect: '#7dff9a', good: '#3ee6ff', ok: '#ffd23f', miss: '#ff9a7a', early: '#ff9a7a' } as const;
export const judgeStyle = (j: keyof typeof JUDGE_COLOR): LabelStyle => calloutStyle(JUDGE_COLOR[j], 28);

/** Every fixed callout with its colour and size, as the events call them. */
const CALLS: [string, string, number][] = [
  ['marks', '#ffffff', 50], ['set', '#ffffff', 50], ['go', '#7dff9a', 70], ['dq', '#ff6b4a', 60],
  ['falseStart', '#ff6b4a', 56], ['falseWarn', '#ffffff', 28], ['finish', '#ffd23f', 64], ['record', '#ffd23f', 34],
  ['stumble', '#ff9a7a', 24], ['wide', '#ff9a7a', 30], ['telemark', '#7dff9a', 52], ['flat', '#ffd23f', 40],
  ['fell', '#ff6b4a', 56], ['push', '#ffffff', 44], ['board', '#7dff9a', 50], ['late', '#ff9a7a', 30],
  ['wall', '#ff9a7a', 28], ['net', '#ff9a7a', 30], ['champion', '#ffd23f', 66],
  ['dnf', '#ff6b4a', 50], ['prone', '#ffffff', 44], ['standing', '#ffffff', 44], ['hit', '#7dff9a', 40], ['missShot', '#ff6b4a', 40],
  ['cleanShoot', '#ffd23f', 50], ['hrHigh', '#ff6b4a', 30], ['alternate', '#ff9a7a', 24], ['penalties1', '#ff9a7a', 34],
];

/** Paints the events' fixed words ahead (under the intro). */
export function prebakeCallouts(scene: Phaser.Scene): void {
  for (const [k, c, size] of CALLS) labelTexture(scene, t(k), calloutStyle(c, size));
  for (let n = 1; n <= 2; n++) labelTexture(scene, t('jumpN', { n }), calloutStyle('#ffffff', 48));
  for (const k of ['judges', 'wind']) labelTexture(scene, t(k), calloutStyle('#ffffff', 22));
  for (let n = 0; n <= 5; n++) labelTexture(scene, `${n}/5`, calloutStyle(n >= 3 ? '#ffffff' : '#ff9a7a', 54));
  for (let n = 2; n <= 5; n++) labelTexture(scene, t('penaltiesN', { n }), calloutStyle('#ff9a7a', 34));
  for (const k of ['h_aim_t', 'h_aim_k']) labelTexture(scene, t(k), S_HINT);
  for (let n = 2; n <= 4; n++) labelTexture(scene, t('placeTitle', { n: ordinal(n) }), calloutStyle('#ffffff', 66));
  for (const s of ['3', '2', '1']) labelTexture(scene, s, calloutStyle('#ffffff', 80));
  for (const j of Object.keys(JUDGE_COLOR) as (keyof typeof JUDGE_COLOR)[]) labelTexture(scene, t(j), judgeStyle(j));
  for (const id of EVENTS) for (const k of ['t', 'k']) labelTexture(scene, t(`h_${id}_${k}`), S_HINT);
}
