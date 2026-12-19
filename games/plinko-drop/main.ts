import { launch, kenney, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { plinkoDemo } from './demo';
import { PLINKO_THEME } from './theme';
import { PLINKO_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#140f2a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.image('spark', kenney('particles/png_transparent/star_06.png'));
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'ping', J + 'simple-bleeps/sfx-sounds-blip10');
    loadAudio(l, 'drop', 'oga/junkala-sfx/movement/jumping-and-landing/sfx-movement-jump5');
    loadAudio(l, 'land', J + 'coins/sfx-coin-double1');
    loadAudio(l, 'big', J + 'coins/sfx-coin-cluster4');
    loadAudio(l, 'gold', J + 'coins/sfx-coin-single5');
    loadAudio(l, 'allgold', J + 'coins/sfx-coin-cluster6');
    loadAudio(l, 'star', J + 'coins/sfx-coin-single2');
    loadAudio(l, 'goal', J + 'positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'split', J + 'high-pitched-sounds/sfx-sounds-high3');
    loadAudio(l, 'smash', J + 'impacts/sfx-sounds-impact7');
    loadAudio(l, 'solid', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'bump', 'oga/junkala-sfx/movement/jumping-and-landing/sfx-movement-jump18');
    loadAudio(l, 'extra', J + 'fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'jackpot', J + 'fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'round', J + 'pause-sounds/sfx-sounds-pause4-in');
    loadAudio(l, 'clear', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'fail', J + 'negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'zero', J + 'negative-sounds/sfx-sounds-error3');
  },
  // the attract mode: a bot drops balls on the real board behind the menu (demo.ts, board.ts)
  menuDecor: plinkoDemo,
  // a prize-show peg board: marquee buttons and bulbs, the board's night glass (theme.ts)
  menuTheme: PLINKO_THEME,
  // its own boot intro (intro.ts): a gold ball zigzags down the pegs into the jackpot
  intro: PLINKO_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first board's keys
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_aim' },
    { keys: ['Space', 'Down', 'Enter'], label: 'kh_drop' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      board: 'TAHTA', goal: 'HEDEF', balls: 'TOP', nextBalls: 'SIRADAKİ',
      goalLine: '{g} puan · {b} top', goalReached: 'HEDEF TAMAM!', boardClear: 'TAHTA TAMAM!', goalMissed: 'HEDEF KAÇTI!',
      bonus: 'BONUS +{n}', extraBall: '+1 TOP', extraShort: '+1', carry: 'SONRAKİ TAHTAYA +1 TOP',
      jackpot: 'BÜYÜK İKRAMİYE!', allGold: 'TÜM ALTINLAR! +{n}', comboX: 'KOMBO x{n}', split: 'BÖLÜNDÜ!',
      newBall: 'YENİ: {n}', hint: 'Sürükle ve bırak · Oklar ve BOŞLUK',
      bn_classic: 'KLASİK', bn_diamonds: 'ELMASLAR', bn_bumpers: 'TAMPONLAR', bn_sliders: 'KAYAN ÇUBUKLAR',
      bn_spinner: 'PERVANELER', bn_waves: 'DALGALAR', bn_funnel: 'HUNİLER',
      bname_gold: 'ALTIN TOP', bname_ghost: 'HAYALET TOP', bname_split: 'BÖLÜNEN TOP', bname_heavy: 'AĞIR TOP',
      desc_gold: 'ALTIN TOP: düştüğü cebin puanı x2',
      desc_ghost: 'HAYALET TOP: üst sıraların içinden geçer',
      desc_split: 'BÖLÜNEN TOP: ilk çarpışmada üçe ayrılır',
      desc_heavy: 'AĞIR TOP: ilk 3 çiviyi kırıp geçer',
      kh_aim: 'Bırakıcıyı kaydır', kh_drop: 'Topu bırak',
    },
    en: {
      board: 'BOARD', goal: 'GOAL', balls: 'BALLS', nextBalls: 'NEXT',
      goalLine: '{g} points · {b} balls', goalReached: 'GOAL REACHED!', boardClear: 'BOARD CLEAR!', goalMissed: 'GOAL MISSED!',
      bonus: 'BONUS +{n}', extraBall: '+1 BALL', extraShort: '+1', carry: '+1 BALL ON THE NEXT BOARD',
      jackpot: 'JACKPOT!', allGold: 'ALL GOLD! +{n}', comboX: 'COMBO x{n}', split: 'SPLIT!',
      newBall: 'NEW: {n}', hint: 'Drag and release · Arrows and SPACE',
      bn_classic: 'CLASSIC', bn_diamonds: 'DIAMONDS', bn_bumpers: 'BUMPERS', bn_sliders: 'SLIDERS',
      bn_spinner: 'SPINNERS', bn_waves: 'WAVES', bn_funnel: 'FUNNELS',
      bname_gold: 'GOLDEN BALL', bname_ghost: 'GHOST BALL', bname_split: 'SPLIT BALL', bname_heavy: 'HEAVY BALL',
      desc_gold: 'GOLDEN BALL: pocket points x2',
      desc_ghost: 'GHOST BALL: passes through the top rows',
      desc_split: 'SPLIT BALL: splits into three on its first hit',
      desc_heavy: 'HEAVY BALL: smashes through its first 3 pegs',
      kh_aim: 'Move the dropper', kh_drop: 'Drop the ball',
    },
  },
});
