import { asset, launch, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { BALL_KEY, BALL_GOLD_KEY, BALL_FRAME_PX } from './view';
import { attractShootaround } from './demo';
import { HOOP_THEME } from './theme';
import { HOOP_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#1b1420',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    // the ball's spin sheets, rendered from the owner's ball model (tools/build-ball-sprite.mjs)
    const sheet = { frameWidth: BALL_FRAME_PX, frameHeight: BALL_FRAME_PX };
    l.spritesheet(BALL_KEY, asset('owner/basketball/ball-spin.webp'), sheet);
    l.spritesheet(BALL_GOLD_KEY, asset('owner/basketball/ball-spin-gold.webp'), sheet);
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'throw', J + 'movement/jumping-and-landing/sfx-movement-jump16');
    loadSfx(l, 'rim', 'sfx-impact/audio/impactmetal_light_001');
    loadSfx(l, 'rim2', 'sfx-impact/audio/impactmetal_light_003');
    loadSfx(l, 'rim3', 'sfx-impact/audio/impactmetal_medium_002');
    loadSfx(l, 'board', 'sfx-impact/audio/impactplank_medium_001');
    loadSfx(l, 'board2', 'sfx-impact/audio/impactplank_medium_003');
    loadSfx(l, 'bounce', 'sfx-impact/audio/impactsoft_heavy_001');
    loadSfx(l, 'bounce2', 'sfx-impact/audio/impactsoft_heavy_003');
    loadAudio(l, 'net', J + 'weapons/melee/sfx-wpn-sword1');
    loadAudio(l, 'score', J + 'general-sounds/coins/sfx-coin-double2');
    loadAudio(l, 'swish', J + 'general-sounds/positive-sounds/sfx-sounds-powerup8');
    loadAudio(l, 'beater', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'tick', J + 'general-sounds/high-pitched-sounds/sfx-sounds-high1');
    loadAudio(l, 'buzzer', J + 'general-sounds/alarms/alarms/sfx-alarm-loop5');
    loadAudio(l, 'levelup', J + 'general-sounds/positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'miss', J + 'general-sounds/negative-sounds/sfx-sounds-error15');
  },
  // the live backdrop: a bot shoots the real racks round the arc behind the menu (demo.ts)
  menuDecor: attractShootaround,
  // a three-point night: leather buttons, a maple court border, the coach's whiteboard (theme.ts)
  menuTheme: HOOP_THEME,
  // its own boot intro (intro.ts): a fiery swish through the net
  intro: HOOP_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Space', 'Up', 'W', 'Z'], label: 'kh_shoot' },
    { keys: ['Left Right', 'A D'], label: 'kh_aim' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      spotLC: 'SOL KÖŞE', spotLW: 'SOL KANAT', spotTop: 'TEPE', spotRW: 'SAĞ KANAT', spotRC: 'SAĞ KÖŞE',
      round: 'TUR {n}', target: 'Hedef: {n} sayı', ptsLabel: 'SAYI', needLabel: 'HEDEF',
      moneyBall: 'PARA TOPU!', swish: 'TEMİZ!', bank: 'TAHTADAN!', streak: 'SERİ x{n}', airball: 'HAVA TOPU!',
      short: 'KISA!', long: 'UZUN!', rimOut: 'ÇEMBERDEN DÖNDÜ!', perfectRack: 'KUSURSUZ RAF!', onFire: 'ALEV ALDI!',
      qualified: 'TUR ATLADIN!', out: 'ELENDİN!', timeUp: 'SÜRE BİTTİ!', timeBonus: 'Süre bonusu +{n}',
      hintTouch: 'Basılı tut, yeşilde bırak · nişan için kaydır', hintKeys: 'Boşluk basılı tut, yeşilde bırak · ←→ nişan',
      kh_shoot: 'Basılı tut, yeşilde bırak', kh_aim: 'Nişan al',
    },
    en: {
      spotLC: 'LEFT CORNER', spotLW: 'LEFT WING', spotTop: 'TOP OF THE KEY', spotRW: 'RIGHT WING', spotRC: 'RIGHT CORNER',
      round: 'ROUND {n}', target: 'Target: {n} points', ptsLabel: 'PTS', needLabel: 'NEED',
      moneyBall: 'MONEY BALL!', swish: 'SWISH!', bank: 'BANK SHOT!', streak: 'STREAK x{n}', airball: 'AIR BALL!',
      short: 'SHORT!', long: 'LONG!', rimOut: 'RIM OUT!', perfectRack: 'PERFECT RACK!', onFire: 'ON FIRE!',
      qualified: 'YOU ADVANCE!', out: 'KNOCKED OUT!', timeUp: "TIME'S UP!", timeBonus: 'Time bonus +{n}',
      hintTouch: 'Hold, release on green · slide to aim', hintKeys: 'Hold Space, release on green · ←→ to aim',
      kh_shoot: 'Hold, release on green', kh_aim: 'Aim',
    },
  },
});

