import { launch, loadSfx, loadAudio, loadCharacter, loadQuickChat, net, CHARACTER_IDS, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene, setPendingSync, type SyncData } from './PlayScene';
import { DemoTable, drawStillTable } from './table';
import { OKEY_THEME } from './theme';
import { OKEY_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#0a4227',
  physics: 'none',
  difficulty: true,
  // no background music (owner request): a quiet coffee-house table, only the tiles' and the UI's sounds
  music: { menu: false, play: false },
  preload(scene) {
    const l = scene.load;
    loadSfx(l, 'shuffle', 'sfx-casino/audio/cardshuffle');
    loadSfx(l, 'draw', 'sfx-casino/audio/cardslide3');
    loadSfx(l, 'slide', 'sfx-casino/audio/cardslide1');
    loadSfx(l, 'place', 'sfx-casino/audio/cardplace2');
    loadSfx(l, 'chips', 'sfx-casino/audio/chipscollide2');
    loadSfx(l, 'win', 'sfx-casino/audio/chipshandle1');
    loadSfx(l, 'bad', 'sfx-interface/audio/error_004');
    loadSfx(l, 'tick', 'sfx-interface/audio/tick_002');
    const J = 'oga/junkala-sfx/general-sounds/';
    // a soft two-note chime (Kenney Interface Sounds, CC0) when it becomes my turn
    loadSfx(l, 'turn', 'sfx-interface/audio/confirmation_004');
    loadAudio(l, 'okeyfin', J + 'fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'coins', J + 'coins/sfx-coin-cluster3');
    // seat portraits: every character's front pose
    for (const id of CHARACTER_IDS) loadCharacter(l, { id, prefix: `ch-${id}`, poses: ['front'] });
    loadQuickChat(l);
  },
  // the live backdrop: four Normal bots play real hands on the Play scene's table (table.ts
  // DemoTable), opening on a hand under way, in a layer under the theme's vignette (depth -100).
  // At an online table the platform's referee or the host owns the game: only the still table.
  menuDecor(scene) {
    const layer = scene.add.layer().setDepth(-100);
    if (net.isTable) drawStillTable(scene, layer);
    else new DemoTable(scene, layer);
    // protocol 2.10: at a table the platform referees, a match in play is on the server; anyone
    // whose menu opens meanwhile (a reload, coming back) sits straight down at it
    if (net.isTable && net.referee === 'okey') {
      let went = false;
      const join = () => {
        const v = net.refereeState?.view as { phase?: unknown } | null | undefined;
        const live = v?.phase === 'draw' || v?.phase === 'discard' || v?.phase === 'over';
        if (went || !live || !scene.scene.isActive()) return;
        went = true;
        scene.scene.start('Play');
      };
      net.onRefereeState(scene, join);
      scene.time.delayedCall(0, join);
    } else if (net.isTable && !net.isHost) {
      // at a table, a player who comes back asks the host for the game so far
      net.onScene(scene, 'sync', (d: SyncData) => {
        if (!d || d.seat !== net.playerIndex) return;
        setPendingSync(d);
        scene.scene.start('Play');
      });
      net.send('hello', { seat: net.playerIndex });
    }
  },
  menuTheme: OKEY_THEME,
  // its own boot intro (intro.ts): a tile drawn into the red run, the spare laid down for okey
  intro: OKEY_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left Right'], label: 'kh_pick' },
    { keys: ['Shift Left Right'], label: 'kh_move' },
    { keys: ['1', '2'], label: 'kh_draw' },
    { keys: ['Space'], label: 'kh_throw' },
    { keys: ['F'], label: 'kh_finish' },
    { keys: ['S', 'D'], label: 'kh_sort' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      bot0: 'Ayşe', bot1: 'Mehmet', bot2: 'Zeynep', botTag: 'BOT',
      indicator: 'Gösterge',
      handOf: 'EL {n}/{m}', left: '{n} taş', pts: '{n} puan',
      yourDraw: 'Sıra sende! Ortadan ya da soldan taş çek', yourDiscard: 'Bir taş seç ve at',
      canFinish: 'Elin hazır! Taca bas, el aç', canFinishOkey: 'Okey boşta! Taçla bitir, ×2 puan', waitingFor: '{name} oynuyor…',
      pickTile: 'Önce atacağın taşı seç', cantFinish: 'Elin henüz bitmedi',
      pileOut: 'Ortada taş kalmadı: el berabere', handWon: '{name} eli kazandı!', handWonYou: 'Eli sen kazandın!',
      normalWin: 'Seri ve perlerle', withPairs: 'Çiftle', withOkey: 'Okey atarak',
      lastTile: 'son taş', results: 'SONUÇLAR', nextHand: 'SONRAKİ EL', waitHostHand: 'Masa sahibi sonraki eli başlatacak…',
      matchWon: 'MAÇI KAZANDIN!', matchWonBy: 'Kazanan: {name}', matchShared: 'Ortak birinci: {name}', noWinner: 'Kimse el açamadı',
      okeyFinish: 'OKEY ATARAK BİTİRDİ! ×2', okeyFinishYou: 'Okeyi atarak bitirdin, puanın iki katı!', okeyFinishBy: '{name} okeyi atarak bitirdi',
      player: 'OYUNCU', thisHand: 'BU EL', total: 'TOPLAM', timeUp: 'Süre doldu: hamle senin yerine yapıldı',
      standIn: 'bağlantı koptu', backNextTurn: 'Bu tur bitince yerine dönüyorsun…',
      refDealing: 'Taşlar dağıtılıyor…', refNotTurn: 'Sıra sende değil', refNetwork: 'Bağlantı sorunu: tekrar dene',
      kh_pick: 'Taş seç', kh_move: 'Kaydır', kh_draw: 'Ortadan / soldan çek', kh_throw: 'Çek, sonra at',
      kh_finish: 'Bitir', kh_sort: 'Seri / çift diz',
      botLevel: 'Orta', stPoints: 'Puan', stHands: 'Kazanılan el', stOkey: 'Okeyle bitiş', stPairs: 'Çiftle bitiş', stStreak: 'Seri', stTiles: 'Elindeki taş',
    },
    en: {
      bot0: 'Ayşe', bot1: 'Mehmet', bot2: 'Zeynep', botTag: 'BOT',
      indicator: 'Indicator',
      handOf: 'HAND {n}/{m}', left: '{n} tiles', pts: '{n} pts',
      yourDraw: 'Your turn! Draw from the middle or the left', yourDiscard: 'Pick a tile and throw it',
      canFinish: 'Your hand is ready! Press the crown', canFinishOkey: 'Spare okey! Press the crown for ×2', waitingFor: '{name} is playing…',
      pickTile: 'Pick the tile to throw first', cantFinish: 'Your hand is not finished yet',
      pileOut: 'The middle ran out: no winner', handWon: '{name} won the hand!', handWonYou: 'You won the hand!',
      normalWin: 'Sets and runs', withPairs: 'Seven pairs', withOkey: 'Finished with the okey',
      lastTile: 'last tile', results: 'RESULTS', nextHand: 'NEXT HAND', waitHostHand: 'The host starts the next hand…',
      matchWon: 'YOU WON THE MATCH!', matchWonBy: 'Winner: {name}', matchShared: 'Shared first place: {name}', noWinner: 'Nobody finished a hand',
      okeyFinish: 'FINISHED WITH THE OKEY! ×2', okeyFinishYou: 'You threw the okey to finish: double points!', okeyFinishBy: '{name} threw the okey to finish',
      player: 'PLAYER', thisHand: 'THIS HAND', total: 'TOTAL', timeUp: 'Time is up: your move was played for you',
      standIn: 'disconnected', backNextTurn: 'You take your seat back after this turn…',
      refDealing: 'Dealing the tiles…', refNotTurn: 'It is not your turn', refNetwork: 'Connection problem: try again',
      kh_pick: 'Pick a tile', kh_move: 'Move it', kh_draw: 'Draw: middle / left', kh_throw: 'Draw, then throw',
      kh_finish: 'Finish', kh_sort: 'Sort runs / pairs',
      botLevel: 'Medium', stPoints: 'Points', stHands: 'Hands won', stOkey: 'Okey finishes', stPairs: 'Pairs finishes', stStreak: 'Streak', stTiles: 'Tiles in hand',
    },
  },
});
