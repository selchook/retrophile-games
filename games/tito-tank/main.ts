import { launch, kenney, loadAudio, loadCharacter, peerCharacter, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene, CREW_POSES } from './PlayScene';
import { duelDemo } from './demo';
import { DUEL_THEME } from './theme';
import { TANK_INTRO } from './intro';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#0d1b33',
  physics: 'none',
  difficulty: true,
  music: { play: 'stage2' },
  preload(scene) {
    const l = scene.load;
    l.image('tt-dirt', kenney('tanks/png/environment/dirt.png'));
    for (const k of ['smokewhite', 'smokegrey', 'smokeorange']) for (let i = 0; i < 6; i++) l.image(`${k}${i}`, kenney(`tanks/png/smoke/${k}${i}.png`));
    // the commanders standing in the hatches: you, and the computer or your online opponent
    loadCharacter(l, { prefix: 'pc', poses: CREW_POSES });
    loadCharacter(l, { id: peerCharacter(), prefix: 'op', poses: CREW_POSES });
    // the real cannon shot (the same one Sea Battle fires)
    loadAudio(l, 'cannon', J + 'weapons/cannon/sfx-wpn-cannon2');
    loadAudio(l, 'boom1', J + 'explosions/medium-length/sfx-exp-medium1');
    loadAudio(l, 'boom2', J + 'explosions/medium-length/sfx-exp-medium3');
    loadAudio(l, 'boom3', J + 'explosions/medium-length/sfx-exp-medium6');
    loadAudio(l, 'bigboom', J + 'explosions/double/sfx-exp-double2');
    loadAudio(l, 'whistle', J + 'weapons/grenade-whistles/sfx-wpn-grenadewhistle1');
    loadAudio(l, 'engine', J + 'movement/vehicles/sfx-vehicle-engineloop');
    loadAudio(l, 'charge', J + 'general-sounds/positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'tick', J + 'general-sounds/simple-bleeps/sfx-sounds-blip10');
    loadAudio(l, 'turn', J + 'general-sounds/neutral-sounds/sfx-sound-neutral1');
    loadAudio(l, 'round', J + 'general-sounds/high-pitched-sounds/sfx-sounds-high3');
    loadAudio(l, 'wide', J + 'movement/falling-sounds/sfx-sounds-falling3');
    loadAudio(l, 'crack', J + 'general-sounds/impacts/sfx-sounds-impact5');
    loadAudio(l, 'clank', J + 'general-sounds/impacts/sfx-sounds-impact12');
    loadAudio(l, 'roundwin', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'victory', J + 'general-sounds/fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'roundlose', J + 'general-sounds/negative-sounds/sfx-sounds-negative1');
  },
  // the attract mode: two computer gunners trade shots across a real round (demo.ts)
  menuDecor: duelDemo,
  // an artillery duel over sunny hills: hull buttons, a frame of hills, the sky how-to card (theme.ts)
  menuTheme: DUEL_THEME,
  // its own boot intro (intro.ts): the teal tank lobs a shell over the hill into a bullseye
  intro: TANK_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down', 'W S'], label: 'kh_aim' },
    { keys: ['Left Right', 'A D'], label: 'kh_drive' },
    { keys: ['Space', 'Enter'], label: 'kh_fire' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      round: 'TUR {n}', cpu: 'BOT', cpuTurn: 'BOT NİŞAN ALIYOR…', wind: 'RÜZGÂR',
      roundWon: 'TURU KAZANDIN!', roundLost: 'TURU KAYBETTİN', champion: 'ŞAMPİYON!', defeat: 'YENİLDİN!',
      direct: 'TAM İSABET!', oneShot: 'TEK ATIŞ!', close: 'KIL PAYI!', selfHit: 'KENDİNİ VURDUN!', destroyed: 'YOK EDİLDİ!',
      misses: 'ISKA!|VIIIN!|HAYIR!|PUF!|BOŞA GİTTİ!',
      hintTouch: 'Nişan için sürükle · tankını sürükleyerek kaydır · kırmızı ateş düğmesini basılı tut, bırak',
      hintKeys: '↑↓ nişan · ←→ hareket · Boşluk’a basılı tut, bırak',
      kh_aim: 'Namluyu kaldır / indir', kh_drive: 'Tankı sür', kh_fire: 'Basılı tut: güç topla, bırak: ateş',
    },
    en: {
      round: 'ROUND {n}', cpu: 'CPU', cpuTurn: 'CPU IS AIMING…', wind: 'WIND',
      roundWon: 'ROUND WON!', roundLost: 'ROUND LOST', champion: 'CHAMPION!', defeat: 'DEFEATED!',
      direct: 'DIRECT HIT!', oneShot: 'ONE SHOT!', close: 'SO CLOSE!', selfHit: 'SELF-DESTRUCT!', destroyed: 'DESTROYED!',
      misses: 'MISS!|WHOOSH!|NOPE!|POOF!|WIDE!',
      hintTouch: 'Drag to aim · drag your tank to drive · hold the red fire button, let go to shoot',
      hintKeys: '↑↓ aim · ←→ drive · hold Space, let go to shoot',
      kh_aim: 'Raise / lower the barrel', kh_drive: 'Drive', kh_fire: 'Hold to charge, let go to fire',
    },
  },
});
