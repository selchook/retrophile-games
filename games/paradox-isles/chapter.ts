// The chapter-complete panel: shown after the clear card of a chapter's last island (chapters 1-7;
// the last island of all ends the campaign on the core win screen instead). The chapter's heading,
// its stars out of 15, the five islands with their stars, the campaign total, what comes next, and
// two buttons: REPLAY (the chapter from its first island) and CONTINUE (the next chapter's first
// island). Confetti in the chapter's colours and a bright fanfare built from a CC0 sting.
// It wears the menu theme like the clear card (clear.ts): a cloud card, Cinzel headings, sky-stone
// buttons, values in painted glyphs; every texture is painted under the Ayvago intro
// (`prebakeChapter`), so opening it only places images.
import Phaser from 'phaser';
import {
  t, upper, isLandscape, themeCard, labelTexture, bakeButton, bakeFmt, glyphAtlas, labelAt, fitWidth, skinTexture, GlyphText, FmtLine, KitButton,
  type LabelStyle,
} from '@core';
import { CHAPTERS } from './levels';
import { CHAPTER_COLORS, NUM } from './mapui';
import type { Progress } from './progress';

const INK = '#26365e';
const REPLAY_C = 0x3d8bd4, NEXT_C = 0x2f9e5a;
const BTN_W = 230, BTN_H = 88;
const PEBBLE = 64;
const PER = 5;

/** The panel's size in this orientation (declared in the theme's `cards`). */
export const chapterCard = (): { w: number; h: number } => (isLandscape() ? { w: 660, h: 560 } : { w: 640, h: 700 });

// the styles (shared with the prebake, so the painted keys match)
const TITLE: LabelStyle = { size: 50, fill: ['#fffbe6', '#ffd27a', '#f08a3e'], stroke: INK, strokeWidth: 8 };
const COUNT: LabelStyle = { size: 40, color: INK, stroke: null, shadow: false };
const NEXT: LabelStyle = { size: 26, color: '#5b6a8a', stroke: null, shadow: false };
// body face: sentence case keeps the dot of i (the display face draws lowercase as small caps)
const RUN: LabelStyle = { size: 28, color: '#2f8a4a', stroke: null, shadow: false, body: true };
const BTN: LabelStyle = { size: 28 };

/** The heading of chapter ch's panel (0-based). */
const heading = (ch: number): string => t(`chDone${ch + 1}`);
/** "Next: <chapter>" for chapter ch's panel. */
const nextLine = (ch: number): string => upper(t('nextChapter').replace('{c}', t(`chapter${ch + 2}`)));

/** Paints the panel's every texture in the current language (Boot, under the Ayvago intro). */
export function prebakeChapter(scene: Phaser.Scene): void {
  for (let ch = 0; ch < CHAPTERS.length - 1; ch++) {
    labelTexture(scene, heading(ch), TITLE);
    labelTexture(scene, nextLine(ch), NEXT);
    skinTexture(scene, 'round', PEBBLE, PEBBLE, 'up', CHAPTER_COLORS[ch]);
  }
  glyphAtlas(scene, COUNT);
  glyphAtlas(scene, NUM);
  bakeFmt(scene, 'campaignTotal', ['n'], RUN);
  for (const k of ['replay', 'continue']) labelTexture(scene, t(k), BTN);
  bakeButton(scene, 'button', BTN_W, BTN_H, REPLAY_C, false, true);
  bakeButton(scene, 'button', BTN_W, BTN_H, NEXT_C, false, true);
}

export interface ChapterView {
  chapter: number;
  progress: Progress;
  total: number;
  sfx: (key: string, cfg?: object) => void;
  replay: () => void;
  next: () => void;
}

export interface ChapterPanel {
  root: Phaser.GameObjects.Container;
  /** Keyboard / pad focus: -1 left (REPLAY), +1 right (CONTINUE). */
  focus: (d: number) => void;
  /** The focused button's action. */
  press: () => void;
}

/** Builds the panel centred on (0, 0) inside a new container at (x, y). */
export function chapterPanel(scene: Phaser.Scene, x: number, y: number, v: ChapterView): ChapterPanel {
  const { w: cw, h: chh } = chapterCard();
  const land = isLandscape();
  const c = scene.add.container(x, y);
  c.add(themeCard(scene, 0, 0, cw, chh));
  const ch = v.chapter;
  let yy = -chh / 2 + 66;
  c.add(fitWidth(labelAt(scene, 0, yy, heading(ch), TITLE), cw - 60));
  // the chapter's stars: a big star and the count
  yy += land ? 86 : 100;
  const stars = v.progress.stars.slice(ch * PER, ch * PER + PER);
  const got = stars.reduce((a, b) => a + b, 0);
  const count = new GlyphText(scene, 0, 0, `${got}/${PER * 3}`, COUNT, 0);
  const rowW = 64 + 14 + count.textWidth;
  const big = scene.add.image(-rowW / 2 + 32, yy, 'pi-star').setScale(0);
  count.setPosition(-rowW / 2 + 78, yy);
  c.add([big, count]);
  scene.tweens.add({ targets: big, scale: 0.56, angle: 360, duration: 620, delay: 250, ease: 'Back.easeOut' });
  // the five islands with their stars
  yy += land ? 92 : 108;
  const gap = land ? 108 : 112;
  stars.forEach((st, k) => {
    const px = (k - 2) * gap;
    const peb = scene.add.container(px, yy);
    peb.add(scene.add.image(0, 0, skinTexture(scene, 'round', PEBBLE, PEBBLE, 'up', CHAPTER_COLORS[ch])));
    peb.add(new GlyphText(scene, 0, -4, String(ch * PER + k + 1), NUM, 0.5).setScale(0.72));
    for (let j = 0; j < 3; j++) {
      peb.add(scene.add.image((j - 1) * 20, 44, 'pi-star').setScale(0.16).setTint(j < st ? 0xffffff : 0x8892a8).setAlpha(j < st ? 1 : 0.45));
    }
    peb.setScale(0);
    c.add(peb);
    scene.tweens.add({ targets: peb, scale: 1, duration: 320, delay: 450 + k * 110, ease: 'Back.easeOut', onStart: () => v.sfx('star', { rate: 1 + k * 0.1, volume: 0.5 }) });
  });
  // the campaign total and what comes next
  yy += land ? 92 : 112;
  c.add(new FmtLine(scene, 0, yy, RUN, 0.5).set('campaignTotal', { n: v.total }));
  yy += land ? 46 : 56;
  c.add(fitWidth(labelAt(scene, 0, yy, nextLine(ch), NEXT), cw - 80));
  // REPLAY and CONTINUE
  const by = chh / 2 - 74;
  const replay = new KitButton(scene, -BTN_W / 2 - 14, by, { w: BTN_W, h: BTN_H, color: REPLAY_C, label: t('replay'), style: BTN }, v.replay);
  const next = new KitButton(scene, BTN_W / 2 + 14, by, { w: BTN_W, h: BTN_H, color: NEXT_C, label: t('continue'), style: BTN }, v.next);
  c.add([replay, next]);
  let focus = 1;
  const show = () => { replay.setSelected(focus < 0); next.setSelected(focus > 0); };
  show();
  return {
    root: c,
    focus: (d) => { if (d !== focus) { focus = d; show(); v.sfx('ui-select', { volume: 0.5 }); } },
    press: () => { v.sfx('ui-click'); (focus < 0 ? v.replay : v.next)(); },
  };
}

/** Confetti in the chapter's colours over the whole screen (a particle emitter: no new textures). */
export function confetti(scene: Phaser.Scene, ch: number, depth: number): Phaser.GameObjects.Particles.ParticleEmitter {
  const { width: W } = scene.scale;
  const col = CHAPTER_COLORS[ch];
  const em = scene.add.particles(0, -20, 'pi-confetti', {
    x: { min: 0, max: W },
    lifespan: 3600,
    speedY: { min: 140, max: 300 },
    speedX: { min: -80, max: 80 },
    rotate: { start: 0, end: 540 },
    scaleX: { min: 0.7, max: 1.3 },
    scaleY: { min: 0.6, max: 1.1 },
    gravityY: 60,
    tint: [col, 0xffffff, 0xffd25a, 0xff8fb8, 0x7fd8ff],
    alpha: { start: 1, end: 0.2 },
    quantity: 3,
    frequency: 40,
  });
  em.setDepth(depth);
  scene.time.delayedCall(1300, () => em.stop());
  scene.time.delayedCall(5200, () => em.destroy());
  return em;
}

/**
 * The chapter fanfare: Juhani Junkala's bright major sting (fanfare3, an A-major arpeggio) played
 * four times as a I - IV - V - I cadence (rates 1, 4/3, 3/2, 2), the last an octave up.
 */
export function chapterJingle(scene: Phaser.Scene, sfx: (key: string, cfg?: object) => void): void {
  const notes: [number, number, number][] = [[0, 1, 0.8], [210, 4 / 3, 0.8], [400, 3 / 2, 0.85], [640, 2, 0.95]];
  for (const [ms, rate, volume] of notes) scene.time.delayedCall(ms, () => sfx('fanfare', { rate, volume, exact: true }));
  scene.time.delayedCall(640, () => sfx('star', { rate: 1.5, volume: 0.6, exact: true }));
}
