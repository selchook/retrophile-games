import { launch, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { generate, solve, pour, pourCount, isDone, top, type Tubes, type Move } from './logic';
import { LIFT, layout, tubeSpots, makeTube, drawTube, drawRoom, Racks, pourTween, splash, type TubeView } from './board';
import { surfaceY } from './art';
import { WATER_THEME } from './theme';
import { WATERSORT_INTRO } from './intro';

const J = 'oga/junkala-sfx/general-sounds/';

launch({
  meta: meta as GameMeta,
  background: '#14102a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    loadAudio(l, 'pick', J + 'menu-sounds/sfx-menu-move3');
    loadAudio(l, 'putback', J + 'menu-sounds/sfx-menu-move1');
    loadSfx(l, 'pour1', 'sfx-interface/audio/drop_001');
    loadSfx(l, 'pour2', 'sfx-interface/audio/drop_002');
    loadSfx(l, 'pour3', 'sfx-interface/audio/drop_003');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'full', J + 'coins/sfx-coin-double3');
    loadAudio(l, 'clear', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'undo', J + 'interactions/sfx-sounds-interaction5');
    loadAudio(l, 'addtube', J + 'positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'tick', J + 'simple-bleeps/sfx-sounds-blip2');
    loadAudio(l, 'fail', J + 'negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'bonus', J + 'positive-sounds/sfx-sounds-powerup4');
  },
  // the live backdrop: the real bench sorting itself, as a round looks in play (the tubes and racks
  // where the Play scene puts them): a five- or six-colour level opens a third solved, then the
  // solver's next pour plays every second (the glass lifts, tips over the target and the stream
  // runs), a filled tube gets its cork, and a sorted bench fades and deals a new level. It sits
  // under the theme's vignette (depth -100); no sound, no core particles.
  menuDecor(scene) {
    const L = layout();
    drawRoom(scene, L, -100, false);
    const racks = new Racks(scene, -104);
    const stream = scene.add.graphics().setDepth(-88);
    let tubes: Tubes = [];
    let views: TubeView[] = [];
    let plan: Move[] = [];
    let busy = false;
    const deal = (intro: boolean): void => {
      for (const v of views) v.c.destroy();
      tubes = generate({ colours: 5 + Math.floor(Math.random() * 2), empty: 2 });
      const sol = solve(tubes) ?? [];
      const skip = intro ? 0 : Math.floor(sol.length * 0.35);
      for (const m of sol.slice(0, skip)) pour(tubes, m.from, m.to);
      plan = sol.slice(skip);
      const { spots } = tubeSpots(tubes.length, L);
      views = tubes.map((layers, i) => {
        const v = makeTube(scene, -100);
        v.hx = spots[i].x; v.hy = spots[i].y;
        v.c.setPosition(v.hx, v.hy);
        v.done = isDone(layers);
        drawTube(v, layers);
        if (intro) {
          v.c.setScale(0.2).setAlpha(0);
          scene.tweens.add({ targets: v.c, scale: 1, alpha: 1, duration: 320, delay: i * 45, ease: 'Back.easeOut' });
        }
        return v;
      });
      racks.draw(views);
    };
    deal(false);
    scene.time.addEvent({
      delay: 1000, loop: true, callback: () => {
        if (busy) return;
        const m = plan.shift();
        const n = m ? pourCount(tubes, m.from, m.to) : 0;
        if (!m || !n) {
          // sorted: the bench lifts away and a new level is dealt
          busy = true;
          views.forEach((v, i) => scene.tweens.add({ targets: v.c, y: v.hy - 60, alpha: 0, delay: i * 40, duration: 380, ease: 'Cubic.easeIn' }));
          scene.time.delayedCall(900, () => { deal(true); busy = false; });
          return;
        }
        busy = true;
        const before = tubes[m.from].slice(), tgt = tubes[m.to].slice(), colour = top(before);
        pour(tubes, m.from, m.to);
        const src = views[m.from], dst = views[m.to];
        scene.tweens.add({
          targets: src.c, y: src.hy - LIFT, duration: 160, ease: 'Back.easeOut',
          onComplete: () => pourTween(scene, L, src, dst, stream, before, tgt, colour, n, {
            onFilled: () => {
              drawTube(src, tubes[m.from]);
              drawTube(dst, tubes[m.to]);
              splash(scene, dst.hx, dst.hy + surfaceY(tubes[m.to].length), colour, -87);
              if (isDone(tubes[m.to]) && !dst.done) {
                dst.done = true;
                dst.cork.setScale(1.8).setAlpha(0);
                scene.tweens.add({ targets: dst.cork, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
                scene.tweens.add({ targets: dst.c, scaleX: 1.08, scaleY: 0.94, duration: 90, yoyo: true });
              }
            },
            onHome: () => { busy = false; },
          }),
        });
      },
    });
  },
  menuTheme: WATER_THEME,
  // its own boot intro (intro.ts): a pink layer poured to finish a tube, a cork popping on
  intro: WATERSORT_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_pick' },
    { keys: ['Up Down', 'W S'], label: 'kh_row' },
    { keys: ['Space', 'Enter'], label: 'kh_pour' },
    { keys: ['Z', 'U'], label: 'kh_undo' },
    { keys: ['X', 'T'], label: 'kh_tube' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      undo: 'GERİ AL', extraTube: 'EK TÜP', par: 'HEDEF', mult: 'ÇARPAN',
      noMoves: 'Hamle kalmadı!\nGeri al ya da tüp ekle.', stuck: 'SIKIŞTIN!', timeUp: 'SÜRE BİTTİ!',
      clean: 'TEMİZ! ÇARPAN x{n}', fewMoves: 'AZ HAMLE +{n}', timeBonus: 'SÜRE +{n}', hurry: 'ACELE ET!',
      kh_pick: 'Tüp seç', kh_row: 'Sıra değiştir', kh_pour: 'Al / dök', kh_undo: 'Geri al', kh_tube: 'Ek tüp',
    },
    en: {
      undo: 'UNDO', extraTube: 'EXTRA TUBE', par: 'PAR', mult: 'MULTIPLIER',
      noMoves: 'No moves left!\nUndo or add a tube.', stuck: 'STUCK!', timeUp: "TIME'S UP!",
      clean: 'CLEAN! MULTIPLIER x{n}', fewMoves: 'FEW MOVES +{n}', timeBonus: 'TIME +{n}', hurry: 'HURRY UP!',
      kh_pick: 'Choose a tube', kh_row: 'Change row', kh_pour: 'Lift / pour', kh_undo: 'Undo', kh_tube: 'Extra tube',
    },
  },
});
