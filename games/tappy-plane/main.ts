import { launch, kenney, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractFlight } from './demo';
import { PLANE_THEME } from './theme';
import { PLANE_INTRO } from './intro';

const TP = 'tappy-plane/png/';

launch({
  meta: meta as GameMeta,
  // the genre default (boss fight) is too grim for a breezy flapper
  music: { play: 'level1' },
  background: '#1d3b4f',
  physics: 'none',
  // rewarded continue: back in the air after a crash (core ads, only while the platform has ads on)
  ads: { continue: (play) => (play as PlayScene).revive() },
  preload(scene) {
    const l = scene.load;
    l.image('bg', kenney(TP + 'background.png'));
    for (const g of ['grass', 'dirt', 'snow', 'ice', 'rock']) l.image('ground-' + g, kenney(`${TP}ground${g}.png`));
    for (const r of ['rock', 'rockgrass', 'rocksnow', 'rockice']) {
      l.image(r, kenney(`${TP}${r}.png`));
      l.image(r + 'down', kenney(`${TP}${r}down.png`));
    }
    for (const n of [1, 2, 3]) l.image('plane' + n, kenney(`${TP}planes/planered${n}.png`));
    l.image('puff-l', kenney(TP + 'pufflarge.png'));
    l.image('puff-s', kenney(TP + 'puffsmall.png'));
    l.image('star', kenney(TP + 'stargold.png'));
    l.image('tap', kenney(TP + 'ui/tap.png'));
    for (const m of ['bronze', 'silver', 'gold']) l.image('medal-' + m, kenney(`${TP}ui/medal${m}.png`));
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'flap1', J + 'movement/jumping-and-landing/sfx-movement-jump14');
    loadAudio(l, 'flap2', J + 'movement/jumping-and-landing/sfx-movement-jump12');
    loadAudio(l, 'pass', J + 'general-sounds/coins/sfx-coin-single3');
    loadAudio(l, 'star', J + 'general-sounds/coins/sfx-coin-double6');
    loadAudio(l, 'crash', J + 'explosions/short/sfx-exp-short-hard13');
    loadAudio(l, 'fall', J + 'movement/falling-sounds/sfx-sounds-falling3');
    loadAudio(l, 'biome', J + 'movement/portals-and-transitions/sfx-movement-portal5');
    loadSfx(l, 'medal', 'jingles/audio/8-bit_jingles/jingles_nes04');
  },
  // the live backdrop: a bot flies the real plane through the real rock pairs (demo.ts)
  menuDecor: attractFlight,
  // a sunny airshow: fuselage-panel buttons, a pennant frame, the parchment how-to card (theme.ts)
  menuTheme: PLANE_THEME,
  // its own boot intro (intro.ts): the plane flaps through two spire gaps, snatching the stars, then the logo
  intro: PLANE_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Space', 'Up', 'W'], label: 'kh_flap' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { getReady: 'HAZIR OL', tapFly: 'Uçmak için dokun', bronze: 'BRONZ MADALYA!', silver: 'GÜMÜŞ MADALYA!', gold: 'ALTIN MADALYA!', gaps: 'GEÇİT', crashed: 'ÇAKILDIN!', kh_flap: 'Kanat çırp, yüksel',
      medals: 'MADALYALAR', route: 'ROTA', biome0: 'ÇAYIR', biome1: 'KANYON', biome2: 'KAR', biome3: 'BUZUL', every12: 'Her 12 geçitte yeni bölge' },
    en: { getReady: 'GET READY', tapFly: 'Tap to fly', bronze: 'BRONZE MEDAL!', silver: 'SILVER MEDAL!', gold: 'GOLD MEDAL!', gaps: 'GAPS', crashed: 'CRASHED!', kh_flap: 'Flap up',
      medals: 'MEDALS', route: 'ROUTE', biome0: 'MEADOW', biome1: 'CANYON', biome2: 'SNOW', biome3: 'GLACIER', every12: 'New zone every 12 gaps' },
  },
});
