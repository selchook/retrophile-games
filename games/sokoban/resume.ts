// Box Pusher's saved run: a run is all twenty levels, so after every level cleared the run (the next
// level and the score so far) is saved in the browser. The next PLAY shows a card in the warehouse
// theme: CONTINUE picks the run up at that level with its score, NEW RUN starts again from level 1.
// The save is cleared when level 20 is cleared. Everything on the card is painted under the Ayvago
// intro (prebakeResume, from SOKOBAN_THEME.prebake): opening it adds no texture.
import Phaser from 'phaser';
import {
  storage, t, themeCard, labelAt, labelTexture, fitWidth, FmtLine, bakeFmt, KitButton, bakeButton,
  type LabelStyle,
} from '@core';

const KEY = 'sokoban:run';
export interface RunSave { level: number; score: number }

/** The saved run, or null when there is none (or it is not a run in progress). */
export function loadRun(levels: number): RunSave | null {
  const s = storage.get<RunSave | null>(KEY, null);
  return s && Number.isInteger(s.level) && s.level > 0 && s.level < levels && s.score >= 0 ? s : null;
}
export function saveRun(s: RunSave): void { storage.set(KEY, s); }
export function clearRun(): void { storage.set(KEY, null); }

export const CARD = { w: 560, h: 330 };
const BTN = { w: 400, h: 66 };
const GREEN = 0x2f9e4f, WOOD = 0xb8692e;
const TITLE: LabelStyle = { size: 30, color: '#ffb35a' };
const NOTE: LabelStyle = { size: 24, color: '#f3ecff', body: true };
const LABEL: LabelStyle = { size: 22 };

export function prebakeResume(scene: Phaser.Scene): void {
  labelTexture(scene, t('runSaved'), TITLE);
  bakeFmt(scene, 'runSavedNote', ['n', 'score'], NOTE);
  bakeButton(scene, 'button', BTN.w, BTN.h, GREEN);
  bakeButton(scene, 'button', BTN.w, BTN.h, WOOD);
  labelTexture(scene, t('continueRun'), LABEL);
  labelTexture(scene, t('newRun'), LABEL);
}

/** The CONTINUE / NEW RUN card over the level; `pick(true)` continues. Enter / Space continue, N starts anew. */
export class ResumeCard extends Phaser.GameObjects.Container {
  private done = false;

  constructor(scene: Phaser.Scene, save: RunSave, private pick: (keep: boolean) => void) {
    super(scene, scene.scale.width / 2, scene.scale.height / 2);
    const top = -CARD.h / 2;
    const shade = scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x08050c, 0.55).setInteractive();
    this.add([shade, themeCard(scene, 0, 0, CARD.w, CARD.h)]);
    this.add(fitWidth(labelAt(scene, 0, top + 52, t('runSaved'), TITLE), CARD.w - 60));
    this.add(new FmtLine(scene, 0, top + 104, NOTE).set('runSavedNote', { n: save.level + 1, score: save.score }));
    this.add(new KitButton(scene, 0, top + 178, { ...BTN, color: GREEN, label: t('continueRun'), style: LABEL }, () => this.choose(true)));
    this.add(new KitButton(scene, 0, top + 262, { ...BTN, color: WOOD, label: t('newRun'), style: LABEL }, () => this.choose(false)));
    this.setDepth(8000).setScrollFactor(0).setScale(0.85).setAlpha(0);
    scene.add.existing(this);
    scene.tweens.add({ targets: this, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') this.choose(true);
      else if (e.code === 'KeyN') this.choose(false);
    };
    scene.input.keyboard?.on('keydown', onKey);
    this.once(Phaser.GameObjects.Events.DESTROY, () => scene.input.keyboard?.off('keydown', onKey));
  }

  choose(keep: boolean): void {
    if (this.done) return;
    this.done = true;
    this.destroy();
    this.pick(keep);
  }
}
