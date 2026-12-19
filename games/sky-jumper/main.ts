import { launch, kenney, loadAudio, loadCharacter, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { BIOMES } from './course';
import { attractClimb } from './demo';
import { SKY_THEME } from './theme';
import { SKY_JUMPER_INTRO } from './intro';

const J = 'jumper/png/';

launch({
  meta: meta as GameMeta,
  background: '#7cc8ef',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    for (const n of [2, 3, 4]) l.image('bg' + n, kenney(`${J}background/bg_layer${n}.png`));
    // the player's chosen character: pc-jump (rising), pc-fall (falling), pc-hit (lost)
    loadCharacter(l, { poses: ['jump', 'fall', 'hit'] });
    for (const b of BIOMES) {
      l.image(`plat-${b}`, kenney(`${J}environment/ground_${b}_small.png`));
      l.image(`plat-${b}-broken`, kenney(`${J}environment/ground_${b}_small_broken.png`));
    }
    l.image('plat-wood', kenney(J + 'environment/ground_wood_small.png'));
    l.image('ground', kenney(J + 'environment/ground_grass.png'));
    l.image('spring', kenney(J + 'items/spring.png'));
    l.image('spring-out', kenney(J + 'items/spring_out.png'));
    l.image('carrot', kenney(J + 'items/carrot.png'));
    l.image('carrot-gold', kenney(J + 'items/carrot_gold.png'));
    l.image('pu-jet', kenney(J + 'items/powerup_jetpack.png'));
    l.image('jetpack', kenney(J + 'items/jetpack.png'));
    l.image('flame', kenney(J + 'particles/flame.png'));
    l.image('flyman', kenney(J + 'enemies/flyman_fly.png'));
    l.image('flyman2', kenney(J + 'enemies/flyman_still_fly.png'));
    l.image('spikeball', kenney(J + 'enemies/spikeball1.png'));
    l.image('wingman', kenney(J + 'enemies/wingman1.png'));
    l.image('wingman2', kenney(J + 'enemies/wingman3.png'));
    l.image('piece', kenney(J + 'particles/particle_brown.png'));
    const S = 'oga/junkala-sfx/';
    loadAudio(l, 'jump1', S + 'movement/jumping-and-landing/sfx-movement-jump2');
    loadAudio(l, 'jump2', S + 'movement/jumping-and-landing/sfx-movement-jump3');
    loadAudio(l, 'spring', S + 'movement/jumping-and-landing/sfx-movement-jump6');
    loadAudio(l, 'break', S + 'general-sounds/impacts/sfx-sounds-impact11');
    loadAudio(l, 'carrot', S + 'general-sounds/coins/sfx-coin-single2');
    loadAudio(l, 'gold', S + 'general-sounds/coins/sfx-coin-double2');
    loadAudio(l, 'stomp', S + 'weapons/melee/sfx-wpn-punch4');
    loadAudio(l, 'ouch', S + 'general-sounds/negative-sounds/sfx-sounds-damage2');
    loadAudio(l, 'fall', S + 'movement/falling-sounds/sfx-sounds-falling2');
    loadAudio(l, 'jet', S + 'weapons/grenade-whistles/sfx-wpn-missilelaunch');
    loadAudio(l, 'milestone', S + 'general-sounds/fanfares/sfx-sounds-fanfare1');
  },
  // the live backdrop: a bot climbs the real course with the player's character (demo.ts)
  menuDecor: attractClimb,
  // a breezy sky: floating-platform buttons, a cloud frame with springs, the cloud how-to card (theme.ts)
  menuTheme: SKY_THEME,
  // its own boot intro (intro.ts): bounces up the platforms, a spring launch and a golden carrot
  intro: SKY_JUMPER_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_steer' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { meters: 'm', steer: 'Joystick ile yönlen', steerKeys: '<  Ok tuşları  >', fell: 'DÜŞTÜN!', ouch: 'YAKALANDIN!', kh_steer: 'Sağa sola yönlen',
      alt: 'İRTİFA', nextMark: 'SIRADAKİ HEDEF', markBonus: '+50 puan', everyMark: 'Her 500 metrede bir bonus', bonusTitle: 'BONUSLAR' },
    en: { meters: 'm', steer: 'Steer with the joystick', steerKeys: '<  Arrow keys  >', fell: 'YOU FELL!', ouch: 'CAUGHT!', kh_steer: 'Steer left and right',
      alt: 'ALT', nextMark: 'NEXT MARK', markBonus: '+50 points', everyMark: 'A bonus every 500 metres', bonusTitle: 'BONUSES' },
  },
});
