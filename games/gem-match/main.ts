import { launch, loadAudio, kenney, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { GEM_FILES } from './board';
import { gemDemo } from './demo';
import { GEM_THEME } from './theme';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#1a1030',
  physics: 'none',
  difficulty: 'adaptive',   // EASY | ADAPTIVE: the levels fit the player (adapt.ts)
  ads: { continue: (play) => (play as PlayScene).revive() },   // out of moves: watch an ad, +5 moves, once per run
  preload(scene) {
    const l = scene.load;
    GEM_FILES.forEach((f, i) => l.image(`gem${i}`, kenney(`puzzle/png/element_${f}_glossy.png`)));
    l.image('gm-star', kenney('puzzle/png/particlestar.png'));
    loadAudio(l, 'swap', J + 'general-sounds/interactions/sfx-sounds-interaction18');
    loadAudio(l, 'cursor', J + 'general-sounds/menu-sounds/sfx-menu-move2');
    loadAudio(l, 'select', J + 'general-sounds/buttons/sfx-sounds-button11');
    loadAudio(l, 'bad', J + 'general-sounds/negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'match', J + 'general-sounds/high-pitched-sounds/sfx-sounds-high3');
    loadAudio(l, 'combo', J + 'general-sounds/positive-sounds/sfx-sounds-powerup11');
    loadAudio(l, 'special', J + 'general-sounds/positive-sounds/sfx-sounds-powerup4');
    loadAudio(l, 'line', J + 'weapons/lasers/sfx-wpn-laser6');
    loadAudio(l, 'bomb', J + 'explosions/short/sfx-exp-short-soft3');
    loadAudio(l, 'rainbow', J + 'general-sounds/weird-sounds/sfx-sound-bling');
    loadAudio(l, 'land', J + 'movement/jumping-and-landing/sfx-movement-jump16-landing');
    loadAudio(l, 'shuffle', J + 'general-sounds/interactions/sfx-sounds-interaction13');
    loadAudio(l, 'low', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop6');
    loadAudio(l, 'fail', J + 'general-sounds/negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'clear', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
  },
  // the live backdrop: the real board playing itself (demo.ts), as a round looks in play
  menuDecor: gemDemo,
  menuTheme: GEM_THEME,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_move' },
    { keys: ['Space', 'Enter'], label: 'kh_pick' },
    { keys: ['X'], label: 'kh_back' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      target: 'HEDEF', shuffle: 'KARIŞTIRILIYOR', outOfMoves: 'HAMLE BİTTİ', nice: 'GÜZEL!', great: 'SÜPER!',
      awesome: 'MÜTHİŞ!', bonus: 'BONUS', hint: 'Taşları kaydır, 3 tane eşle!',
      double: 'ÇİFT HAMLE!', giftGem: 'HEDİYE TAŞ!', extraMoves: '+{n} HAMLE!', adContinueNote: 'Reklam izle, +5 hamle kazan',
      comboNow: 'Kombo hamlesi: bir taş daha kaydır!', comboMove: 'KOMBO HAMLESİ',
      kh_move: 'İmleç / seçili taşı kaydır', kh_pick: 'Taş seç', kh_back: 'Bekleyen kaydırmayı geri al',
      lg_line: "4'lü: çizgi taşı", lg_bomb: 'L ya da T: bomba', lg_rainbow: "5'li: gökkuşağı",
    },
    en: {
      target: 'TARGET', shuffle: 'SHUFFLE', outOfMoves: 'OUT OF MOVES', nice: 'NICE!', great: 'GREAT!',
      awesome: 'AWESOME!', bonus: 'BONUS', hint: 'Swap gems to match 3!',
      double: 'DOUBLE MOVE!', giftGem: 'GIFT GEM!', extraMoves: '+{n} MOVES!', adContinueNote: 'Watch an ad for +5 moves',
      comboNow: 'Combo move: swap one more!', comboMove: 'COMBO MOVE',
      kh_move: 'Move cursor / swap picked gem', kh_pick: 'Pick a gem', kh_back: 'Take back a waiting swap',
      lg_line: '4 in a row: line gem', lg_bomb: 'L or T shape: bomb', lg_rainbow: '5 in a row: rainbow',
    },
  },
});
