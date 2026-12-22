// Belt Works: the play HUD and every label the play scene shows, painted ahead in Boot under the
// boot screen (prebakePlay).
//   Chips: the score (core, top left), the level (core flag badge), the hearts (core right slot) and
//   the belts laid against the level's par (a belt icon, "7/9", orange when over par + 3). Landscape:
//   one row; portrait: the belts chip on row two.
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, glyphAtlas, wrapLines, hudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_MARGIN, HUD_GAP,
  type Hud, type HudChip, type LabelStyle,
} from '@core';
import { LEVELS, LEVEL_COUNT } from './levels';
import { STAR2_OVER } from './defs';
import { makeArt } from './art';
import { INK } from './paint';

export const S_BANNER: LabelStyle = { size: 56, fill: ['#ffffff', '#fff2c8', '#ffc24a'], stroke: INK, strokeWidth: 10 };
export const S_BIG: LabelStyle = { size: 60, fill: ['#ffffff', '#c8ffd0', '#4ad070'], stroke: INK, strokeWidth: 10 };
export const S_LOSE: LabelStyle = { size: 54, fill: ['#ffffff', '#ffd0c8', '#ff6a5a'], stroke: INK, strokeWidth: 9 };
export const S_SUB: LabelStyle = { size: 30, color: '#f4f4ff', stroke: INK, strokeWidth: 6 };
export const S_TOAST: LabelStyle = { size: 23, color: '#f4f4ff', stroke: INK, strokeWidth: 6, body: true };
export const S_WARN: LabelStyle = { size: 25, color: '#ffd0a8', stroke: INK, strokeWidth: 6, body: true };
export const S_POP: LabelStyle = { size: 32, fill: ['#ffffff', '#fff0b0', '#ffc845'], stroke: INK, strokeWidth: 7 };
export const S_BADGE: LabelStyle = { size: 24, color: '#ffffff', stroke: INK, strokeWidth: 5 };
export const POP_GLYPHS = '0123456789+-−×/';

const TOASTS = ['heartLost', 'heartBack', 't_noHint', 't_hint', 't_hintOk', 't_cleared', 't_noUndo', 't_noBelts', 't_fixed', 't_ready', 'tutDone'];
const FAILS = ['spill', 'jam', 'loop', 'wrong', 'over', 'short'];

/** The widest a toast line may be: left of the buttons in landscape, the screen less its margins in portrait. */
export const toastRoom = (): number => (isLandscape() ? 900 : 640);

/** A toast's lines: one when it fits, else wrapped (a level's new idea on a phone). */
export function toastLines(text: string, style: LabelStyle): string[] {
  return wrapLines(text, style, toastRoom());
}

/** Paints the play scene's words ahead (Boot, under the boot screen). */
export function prebakePlay(scene: Phaser.Scene): void {
  makeArt(scene);
  for (let n = 1; n <= LEVEL_COUNT; n++) { labelTexture(scene, t('l' + n), S_BANNER); labelTexture(scene, t('levelN', { n }), S_SUB); }
  labelTexture(scene, t('goalLine'), S_SUB);
  for (const k of ['shipped', 'perfect', 'runBanner']) labelTexture(scene, t(k), S_BIG);
  for (const k of ['loseHearts']) labelTexture(scene, t(k), S_LOSE);
  const toast = (text: string, o: LabelStyle): void => { for (const line of toastLines(text, o)) labelTexture(scene, line, o); };
  for (const k of TOASTS) toast(t(k), S_TOAST);
  for (const f of FAILS) toast(t('fail_' + f), S_WARN);
  for (const f of new Set(LEVELS.map((l) => l.fresh).filter(Boolean))) toast(t('f_' + f), S_TOAST);
  for (const o of [S_POP, S_BADGE]) glyphAtlas(scene, o, POP_GLYPHS);
}

export class PlayHud {
  readonly belts: HudChip;
  private land = isLandscape();
  private shown = { n: -1, par: -1 };
  private visible = true;

  constructor(private scene: Phaser.Scene, private hud: Hud) {
    this.belts = hudChip(scene, 0, HUD_ROW_Y, { icon: 'bw-belt', iconSize: 36, text: '0/0', minWidth: 112 });
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.belts.setVisible(v);
    this.hud.setVisible(v);
    this.shown = { n: -1, par: -1 };
  }

  update(n: number, par: number): void {
    if (!this.visible) return;
    const sh = this.shown;
    if (n !== sh.n || par !== sh.par) {
      const more = n > sh.n && sh.n >= 0;
      sh.n = n; sh.par = par;
      this.belts.setText(`${n}/${par}`);
      this.belts.setTextColor(n <= par ? '#ffffff' : n <= par + STAR2_OVER ? '#ffd27a' : '#ff9a7a');
      if (more) this.scene.tweens.add({ targets: this.belts, scale: 1.08, duration: 80, yoyo: true });
    }
    if (this.land) this.belts.setAnchor(this.hud.scoreChip.right + HUD_GAP, HUD_ROW_Y, 'left');
    else this.belts.setAnchor(HUD_MARGIN, HUD_ROW2_Y, 'left');
  }
}
