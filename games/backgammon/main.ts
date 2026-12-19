import { launch, kenney, loadAudio, loadSfx, loadCharacter, loadQuickChat, CHARACTER_IDS, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { DemoTable } from './board';
import { TAVLA_THEME } from './theme';
import { BACKGAMMON_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#160d07',
  physics: 'none',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    // board, checkers and dice are painted in art.ts
    l.image('bg-undo', kenney('game-icons/png/white/2x/return.png'));
    l.image('bg-ok', kenney('game-icons/png/white/2x/checkmark.png'));
    const J = 'oga/junkala-sfx/general-sounds/';
    loadSfx(l, 'roll', 'sfx-casino/audio/dieshuffle1');
    loadSfx(l, 'land', 'sfx-casino/audio/diethrow1');
    loadSfx(l, 'place', 'sfx-impact/audio/impactwood_light_000');
    loadSfx(l, 'place2', 'sfx-impact/audio/impactwood_light_003');
    loadSfx(l, 'pick', 'sfx-impact/audio/impactwood_light_002');
    loadSfx(l, 'off', 'sfx-casino/audio/chipsstack3');
    loadSfx(l, 'clear', 'sfx-casino/audio/chipscollide3');
    loadAudio(l, 'hit', J + 'impacts/sfx-sounds-impact8');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'undo', J + 'menu-sounds/sfx-menu-move4');
    loadAudio(l, 'confirm', J + 'menu-sounds/sfx-menu-select2');
    loadAudio(l, 'turn', J + 'simple-bleeps/sfx-sounds-blip7');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'win', J + 'positive-sounds/sfx-sounds-powerup12');
    loadAudio(l, 'fanfare', J + 'fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative1');
    // player-card portraits: every character's front pose
    for (const id of CHARACTER_IDS) loadCharacter(l, { id, prefix: `ch-${id}`, poses: ['front'] });
    loadQuickChat(l);
  },
  // the live backdrop: two computer players on the real board (board.ts DemoTable), opening on a
  // game under way; the dice roll and every turn plays checker by checker with the game's own AI,
  // and a finished game starts over. It sits in a layer under the theme's vignette (depth -100).
  menuDecor(scene) {
    new DemoTable(scene, scene.add.layer().setDepth(-100));
  },
  menuTheme: TAVLA_THEME,
  // its own boot intro (intro.ts): şeşbeş on the dice and the lover's leap over the bar
  intro: BACKGAMMON_INTRO,
  // no background music on the menu or at the board: only the dice, checkers and stings (owner request)
  music: { menu: false, play: false },
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_pick' },
    { keys: ['Space', 'Enter'], label: 'kh_play' },
    { keys: ['Down'], label: 'kh_back' },
    { keys: ['X', 'U'], label: 'kh_undo' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      matchTo: '{n} PUANLIK MAÇ', waitPeer: 'RAKİP BEKLENİYOR…', undo: 'GERİ AL', done: 'TAMAM', pips: 'Pip: {n}', doubles: 'ÇİFT ZAR!', noMoves: 'HAMLE YOK',
      hit: 'KIRILDI!', barFirst: 'Önce kırık taşını gir', cantMove: 'Bu taş oynayamaz', confirm: 'HAMLEYİ ONAYLA', aiTurn: 'RAKİP OYNUYOR',
      mars: 'MARS!', gameWin: 'EL SENİN!', gameLose: 'ELİ VERDİN', matchWin: 'MAÇI KAZANDIN!', matchLose: 'MAÇI KAYBETTİN',
      d0: 'Acemi', d1: 'Heveskâr', d2: 'Kahveci', d3: 'Usta', d4: 'Tavla Üstadı',
      openRoll: 'İLK ZAR', openTie: 'BERABERE, TEKRAR!', youStart: 'SEN BAŞLIYORSUN!', theyStart: 'RAKİP BAŞLIYOR',
      gameNo: '{n}. OYUN', pipsLabel: 'PİP', cpuName: 'Bilgisayar',
      kh_pick: 'Taş veya hedef seç', kh_play: 'Al · koy · onayla', kh_back: 'Taşı bırak', kh_undo: 'Geri al',
      stPoints: 'Maç puanı', stGames: 'Kazanılan oyun', stGammons: 'Mars', stHits: 'Kırma', stPips: 'Pip', stOff: 'Toplanan taş',
    },
    en: {
      matchTo: 'MATCH TO {n}', waitPeer: 'WAITING FOR OPPONENT…', undo: 'UNDO', done: 'DONE', pips: 'Pips: {n}', doubles: 'DOUBLES!', noMoves: 'NO MOVES',
      hit: 'HIT!', barFirst: 'Enter from the bar first', cantMove: "That checker can't move", confirm: 'CONFIRM YOUR MOVE', aiTurn: 'CPU IS PLAYING',
      mars: 'GAMMON!', gameWin: 'GAME WON!', gameLose: 'GAME LOST', matchWin: 'MATCH WON!', matchLose: 'MATCH LOST',
      d0: 'Rookie', d1: 'Amateur', d2: 'Café Regular', d3: 'Pro', d4: 'Grandmaster',
      openRoll: 'OPENING ROLL', openTie: 'A TIE, ROLL AGAIN!', youStart: 'YOU GO FIRST!', theyStart: 'CPU GOES FIRST',
      gameNo: 'GAME {n}', pipsLabel: 'PIPS', cpuName: 'Computer',
      kh_pick: 'Pick a checker or target', kh_play: 'Pick up · place · confirm', kh_back: 'Put it back', kh_undo: 'Undo',
      stPoints: 'Match points', stGames: 'Games won', stGammons: 'Gammons', stHits: 'Hits', stPips: 'Pips', stOff: 'Borne off',
    },
  },
});
