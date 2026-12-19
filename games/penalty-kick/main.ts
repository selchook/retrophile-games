import { launch, loadAudio, loadSfx, loadCharacter, playerCharacter, peerCharacter, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene, POSES } from './PlayScene';
import { attractShootout } from './demo';
import { PENALTY_THEME } from './theme';
import { PENALTY_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#0f1a2e',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    // the kicker and the keeper are the players' own characters: yours, and the online
    // opponent's (or the first rival in solo; later rivals load on demand)
    loadCharacter(l, { id: playerCharacter(), prefix: 'me', poses: POSES });
    loadCharacter(l, { id: peerCharacter(), prefix: 'op', poses: POSES });
    loadSfx(l, 'kick', 'sfx-impact/audio/impactpunch_medium_000');
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'goal', J + 'positive-sounds/sfx-sounds-powerup4');
    loadSfx(l, 'net', 'sfx-impact/audio/impactsoft_medium_002');
    loadSfx(l, 'save', 'sfx-impact/audio/impactsoft_heavy_002');
    loadSfx(l, 'post', 'sfx-impact/audio/impactmetal_heavy_001');
    loadAudio(l, 'whistle', J + 'high-pitched-sounds/sfx-sounds-high3');
    loadAudio(l, 'boo', J + 'negative-sounds/sfx-sounds-error11');
    loadAudio(l, 'curl', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'clock', J + 'simple-bleeps/sfx-sounds-blip10');
    loadAudio(l, 'wide', 'oga/junkala-sfx/movement/falling-sounds/sfx-sounds-falling3');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'dive', 'oga/junkala-sfx/movement/jumping-and-landing/sfx-movement-jump9');
    loadSfx(l, 'step', 'sfx-impact/audio/footstep_grass_001');
  },
  // the live backdrop: an endless shoot-out on the real pitch behind the menu (demo.ts)
  menuDecor: attractShootout,
  // a cup night under the floodlights: ad-board buttons, a net border, the big screen (theme.ts)
  menuTheme: PENALTY_THEME,
  // its own boot intro (intro.ts): a curled shot into the top corner, the keeper beaten
  intro: PENALTY_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_aim' },
    { keys: ['X'], label: 'kh_curl' },
    { keys: ['Space', 'Z'], label: 'kh_shoot' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      you: 'SEN', them: 'RAKİP', shoot: 'ŞUTUNU ÇEK!', keep: 'KALEYİ KORU!', goal: 'GOL!', saved: 'KURTARDI!', bigSave: 'KURTARIŞ!',
      wide: 'AUT!', post: 'DİREK!', over: 'ÜSTTEN AUT!', matchWin: 'MAÇI KAZANDIN!', sudden: 'ANİ ÖLÜM', champion: 'ŞAMPİYON!',
      out: 'ELENDİN!', m1: 'ÇEYREK FİNAL', m2: 'YARI FİNAL', m3: 'FİNAL', curl: 'FALSO', corner: 'DOKSAN!',
      kickN: 'PENALTI', pickDive: 'ATLAYACAĞIN YERİ SEÇ!', waitPeer: 'RAKİP BEKLENİYOR…',
      hintShoot: 'Ekranın her yerinden kaleye doğru kaydır · kaleye dokun', hintKeep: 'Atlamak için dokun ya da kaydır',
      hintShootKeys: 'Kaleye doğru sürükle · oklar nişan, X falso, Boşluk şut', hintKeepKeys: 'Atlamak için tıkla ya da okları kullan',
      kh_aim: 'Nişan al · kaleyi koru', kh_curl: 'Falso: yok, sağ, sol', kh_shoot: 'Şut çek · atlayışı onayla',
    },
    en: {
      you: 'YOU', them: 'THEM', shoot: 'TAKE YOUR SHOT!', keep: 'SAVE IT!', goal: 'GOAL!', saved: 'SAVED!', bigSave: 'GREAT SAVE!',
      wide: 'WIDE!', post: 'POST!', over: 'OVER THE BAR!', matchWin: 'MATCH WON!', sudden: 'SUDDEN DEATH', champion: 'CHAMPIONS!',
      out: 'KNOCKED OUT!', m1: 'QUARTER-FINAL', m2: 'SEMI-FINAL', m3: 'FINAL', curl: 'CURL', corner: 'TOP CORNER!',
      kickN: 'KICK', pickDive: 'PICK YOUR DIVE!', waitPeer: 'WAITING FOR OPPONENT…',
      hintShoot: 'Swipe toward the goal from anywhere · or tap the goal', hintKeep: 'Tap or swipe to dive',
      hintShootKeys: 'Drag toward the goal · arrows aim, X curl, Space shoots', hintKeepKeys: 'Click or use the arrows to dive',
      kh_aim: 'Aim · move the keeper', kh_curl: 'Curl: off, right, left', kh_shoot: 'Shoot · confirm a dive',
    },
  },
});
