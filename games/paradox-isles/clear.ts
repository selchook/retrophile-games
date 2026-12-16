// The island-clear card: the island's name, its stars popping in, the points line by line, what
// the campaign total gained, and MAP / REPLAY / NEXT. A chapter's last island says CHAPTER
// COMPLETE and has one button, CONTINUE (FINISH after the very last island), which ends the
// session on the result screen. It wears the menu theme
// (theme.ts): a cloud card, Cinzel headings, sky-stone buttons, values in painted glyphs. Every
// texture is painted under the Ayvago intro (`prebakeClear`), so showing it only places images.
import Phaser from 'phaser';
import {
  t, loc, upper, isLandscape, themeCard, labelTexture, bakeButton, bakeFmt, glyphAtlas, labelAt, labelWidth, fitWidth, GlyphText, FmtLine, KitButton,
  type LabelStyle,
} from '@core';
import { LEVELS } from './levels';
import type { Level } from './model';
import type { levelPoints } from './progress';

const INK = '#26365e';
const MAP_C = 0x6a5acd, REPLAY_C = 0x3d8bd4, NEXT_C = 0x2f9e5a;
const BTN_H = 82;
const BTN_W = (): number => (isLandscape() ? 170 : 180);
const FINISH_W = 320;

/** The card's size in this orientation (declared in the theme's `cards`). */
export const clearCard = (): { w: number; h: number } => (isLandscape() ? { w: 600, h: 520 } : { w: 640, h: 560 });

// the styles (shared with the prebake, so the painted keys match)
const TITLE: LabelStyle = { size: 50, fill: ['#fffbe6', '#ffd27a', '#f08a3e'], stroke: INK, strokeWidth: 8 };
const NAME: LabelStyle = { size: 28, color: INK, stroke: null, shadow: false };
const LINE: LabelStyle = { size: 24, color: INK, stroke: null, shadow: false, body: true };
const VAL: LabelStyle = { size: 28, color: INK, stroke: null, shadow: false };
const HINT: LabelStyle = { size: 18, color: '#8a5a20', stroke: null, shadow: false, body: true };
// body face: sentence case keeps the dot of i (the display face draws lowercase as small caps)
const RUN: LabelStyle = { size: 26, color: '#2f8a4a', stroke: null, shadow: false, body: true };
const BTN: LabelStyle = { size: 26 };

/** Paints the card's every texture in the current language (Boot, under the Ayvago intro). */
export function prebakeClear(scene: Phaser.Scene): void {
  for (const k of ['clearTitle', 'chapterTitle']) labelTexture(scene, t(k), TITLE);
  for (const l of LEVELS) labelTexture(scene, upper(loc(l.name)), NAME);
  for (const k of ['lineClear', 'lineGems']) labelTexture(scene, t(k), LINE);
  labelTexture(scene, t('lineHint'), HINT);
  bakeFmt(scene, 'lineMoves', ['m', 'p'], LINE);
  glyphAtlas(scene, LINE);
  glyphAtlas(scene, VAL);
  bakeFmt(scene, 'totalGain', ['n'], RUN);
  labelTexture(scene, t('bestStays'), RUN);
  for (const k of ['mapBtn', 'replay', 'next', 'finish', 'continue']) labelTexture(scene, t(k), BTN);
  for (const c of [MAP_C, REPLAY_C, NEXT_C]) bakeButton(scene, 'button', BTN_W(), BTN_H, c);
  bakeButton(scene, 'button', FINISH_W, BTN_H, NEXT_C);
}

export interface ClearView {
  level: Level;
  stars: number;
  pts: ReturnType<typeof levelPoints>;
  moves: number;
  hinted: boolean;
  gain: number;
  /** The game's last island. */
  last: boolean;
  /** The last island of its chapter (the last island included): one button into the result. */
  ends: boolean;
  sfx: (key: string, cfg?: object) => void;
  next: () => void;
  replay: () => void;
  map: () => void;
}

/** Builds the card centred on (0, 0) inside a new container at (x, y). */
export function clearPanel(scene: Phaser.Scene, x: number, y: number, v: ClearView): Phaser.GameObjects.Container {
  const { w: cw, h: ch } = clearCard();
  const c = scene.add.container(x, y);
  c.add(themeCard(scene, 0, 0, cw, ch));
  let yy = -ch / 2 + 60;
  c.add(fitWidth(labelAt(scene, 0, yy, t(v.ends ? 'chapterTitle' : 'clearTitle'), TITLE), cw - 60));
  yy += 50;
  c.add(fitWidth(labelAt(scene, 0, yy, upper(loc(v.level.name)), NAME), cw - 80));
  yy += 70;
  for (let k = 0; k < 3; k++) {
    const st = scene.add.image((k - 1) * 104, yy, 'pi-star').setScale(0).setTint(k < v.stars ? 0xffffff : 0x55607a).setAlpha(k < v.stars ? 1 : 0.45);
    c.add(st);
    scene.tweens.add({ targets: st, scale: k === 1 ? 0.85 : 0.7, duration: 360, delay: 200 + k * 260, ease: 'Back.easeOut', onStart: () => { if (k < v.stars) v.sfx('star', { rate: 1 + k * 0.12 }); } });
  }
  yy += 76;
  const left = -cw / 2 + 60, right = cw / 2 - 60;
  const line = (label: Phaser.GameObjects.GameObject, value: number) => {
    c.add(label);
    c.add(new GlyphText(scene, right, yy, `+${value}`, VAL, 1));
    yy += 38;
  };
  const lv = v.level;
  line(labelAt(scene, left, yy, t('lineClear'), LINE, 0), v.pts.clear);
  if (lv.gems.length) {
    const lbl = labelAt(scene, left, yy, t('lineGems'), LINE, 0);
    c.add(new GlyphText(scene, left + labelWidth(t('lineGems'), LINE) + 10, yy, `${v.pts.gems / 150}/${lv.gems.length}`, LINE, 0));
    line(lbl, v.pts.gems);
  }
  line(new FmtLine(scene, left, yy, LINE, 0).set('lineMoves', { m: v.moves, p: lv.par }), v.pts.moves);
  if (v.hinted) { c.add(fitWidth(labelAt(scene, 0, yy - 6, t('lineHint'), HINT), cw - 80)); yy += 24; }
  yy += 8;
  if (v.gain > 0) c.add(new FmtLine(scene, 0, yy, RUN, 0.5).set('totalGain', { n: v.gain }));
  else c.add(fitWidth(labelAt(scene, 0, yy, t('bestStays'), RUN), cw - 60));
  const by = ch / 2 - 64;
  if (v.ends) {
    c.add(new KitButton(scene, 0, by, { w: FINISH_W, h: BTN_H, color: NEXT_C, label: t(v.last ? 'finish' : 'continue'), style: BTN }, v.next));
  } else {
    const bw = BTN_W();
    c.add(new KitButton(scene, -bw - 20, by, { w: bw, h: BTN_H, color: MAP_C, label: t('mapBtn'), style: BTN }, v.map));
    c.add(new KitButton(scene, 0, by, { w: bw, h: BTN_H, color: REPLAY_C, label: t('replay'), style: BTN }, v.replay));
    c.add(new KitButton(scene, bw + 20, by, { w: bw, h: BTN_H, color: NEXT_C, label: t('next'), style: BTN }, v.next));
  }
  return c;
}
