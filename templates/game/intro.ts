// TODO: the game's own boot intro (src/core/intro-kit.ts `sceneIntro`, CLAUDE.md "Ayvago intro on
// every game"). Paint the game's world in its theme with a short story beat between about 1.0 and
// 3.2 s (the first jump, the first match, the race start); the core adds the Ayvago Games lockup,
// the loading bar and the game's themed logo at 3.3 s. Canvas 2D only (no Phaser, no loaded
// images), deterministic (introRng), readable in landscape and on an upright phone (`u`).
// References: games/space-blaster/intro.ts (retro pixel), games/apex-cup/intro.ts.
import { sceneIntro, introEase as E, introSeg as seg } from '@core';

export const GAME_INTRO = sceneIntro({
  background: '#0e0d12',
  scene(c, t, w, h, u) {
    c.fillStyle = '#0e0d12';
    c.fillRect(0, 0, w, h);
    // the story beat: a ball drops in and bounces once
    const p = E.out(seg(t, 1.0, 2.2));
    const y = h * 0.2 + (h * 0.35) * p;
    c.fillStyle = '#ffd23f';
    c.beginPath();
    c.arc(w / 2, y, 40 * u, 0, Math.PI * 2);
    c.fill();
  },
});
