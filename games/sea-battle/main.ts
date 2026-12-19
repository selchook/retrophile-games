import Phaser from 'phaser';
import { launch, kenney, loadAudio, rng, t, isLandscape, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { N, randomFleet, occupancy, resolve, newGunner, aim, learn, type Ship, type ShotResult } from './fleet';
import { SeaView } from './sea';
import { SEA_THEME } from './theme';
import { SEA_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#06172e',
  physics: 'none',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    const P = 'particles/png_transparent/';
    l.image('fire', kenney(P + 'fire_01.png'));
    l.image('smoke', kenney(P + 'smoke_04.png'));
    l.image('glow', kenney(P + 'circle_05.png'));
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'fire', J + 'weapons/cannon/sfx-wpn-cannon2');
    loadAudio(l, 'incoming', J + 'weapons/grenade-whistles/sfx-wpn-missilelaunch');
    loadAudio(l, 'hit', J + 'explosions/short/sfx-exp-short-hard4');
    loadAudio(l, 'sink', J + 'explosions/long/sfx-exp-long2');
    loadAudio(l, 'miss', J + 'movement/falling-sounds/sfx-sounds-falling11');
    loadAudio(l, 'move', J + 'general-sounds/menu-sounds/sfx-menu-move2');
    loadAudio(l, 'pick', J + 'general-sounds/menu-sounds/sfx-menu-select1');
    loadAudio(l, 'drop', J + 'general-sounds/interactions/sfx-sounds-interaction5');
    loadAudio(l, 'rotate', J + 'general-sounds/menu-sounds/sfx-menu-move4');
    loadAudio(l, 'auto', J + 'movement/portals-and-transitions/sfx-movement-portal2');
    loadAudio(l, 'ready', J + 'general-sounds/positive-sounds/sfx-sounds-powerup5');
    loadAudio(l, 'horn', J + 'general-sounds/alarms/alarms/sfx-alarm-loop6');
    loadAudio(l, 'tick', J + 'general-sounds/simple-bleeps/sfx-sounds-blip10');
    loadAudio(l, 'turn', J + 'general-sounds/simple-bleeps/sfx-sounds-blip7');
    loadAudio(l, 'error', J + 'general-sounds/negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'win', J + 'general-sounds/fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'lose', J + 'general-sounds/negative-sounds/sfx-sounds-negative2');
  },
  // the live backdrop: two gunners fight a real battle on the real seas, as a battle looks in play
  // (the target sea, your fleet's small sea, the enemy fleet list), opening mid-battle and starting
  // over when a fleet is sunk. A quiet view: no particle fires, no sounds; it sits under the theme's
  // vignette (depth -100).
  menuDecor(scene) {
    const view = new SeaView(scene, undefined, -100, false);
    const L = view.L;
    const cross = scene.add.image(0, 0, 'cross').setDisplaySize(L.big.cell, L.big.cell).setDepth(-80).setVisible(false);
    scene.tweens.add({ targets: cross, angle: 90, duration: 2400, repeat: -1 });
    let mine: Ship[] = [], theirs: Ship[] = [], mineOcc = occupancy([]), theirOcc = occupancy([]);
    let atMine = new Int8Array(N * N), atTheirs = new Int8Array(N * N);
    let gunA = newGunner(2, 0.1), gunB = newGunner(2, 0.1);
    let ships: Phaser.GameObjects.Image[] = [];
    let side = 0;
    // one shot by `side` (0: at the enemy fleet on the big sea, 1: at your fleet on the small sea)
    const shoot = (anim: boolean): ShotResult | null => {
      const g = side ? gunB : gunA, i = aim(g);
      if (i < 0) return null;
      const res = side ? resolve(mine, mineOcc, atMine, i) : resolve(theirs, theirOcc, atTheirs, i);
      learn(g, i, res);
      const sea = side ? L.small : L.big;
      const land = (): void => {
        if (res.r === 0) view.splash(sea, i, anim);
        else view.explode(sea, i, false, anim);
        if (res.r === 2 && res.cells) {
          if (side) ships[mineOcc[i] - 1]?.setTint(0x8a4a40);
          else { view.sinkShip(res.cells, anim); view.markFleetList(res.len ?? res.cells.length); }
        }
      };
      if (!anim) { land(); return res; }
      const x = view.cx(sea, i), y = view.cy(sea, i);
      if (side) view.shell(L.inX, L.inY, x, y, 420);
      else {
        cross.setVisible(true);
        scene.tweens.add({ targets: cross, x, y, duration: 260, ease: 'Sine.easeOut' });
        scene.time.delayedCall(280, () => view.shell(L.small.x + L.small.cell * 5, L.small.y, x, y, 420));
      }
      scene.time.delayedCall(side ? 420 : 700, land);
      return res;
    };
    const deal = (): void => {
      view.clear(ships);
      mine = randomFleet(); theirs = randomFleet();
      mineOcc = occupancy(mine); theirOcc = occupancy(theirs);
      atMine = new Int8Array(N * N); atTheirs = new Int8Array(N * N);
      gunA = newGunner(2, 0.1); gunB = newGunner(2, 0.1);
      view.battleBoards();
      // portrait: the enemy fleet list would sit beside the menu's bottom row (the logo), so it stays hidden
      if (!isLandscape()) {
        view.fleetList.forEach((c) => c.setVisible(false));
        view.objs.forEach((o) => { if (o instanceof Phaser.GameObjects.Text && o.text === t('enemyFleet')) o.setVisible(false); });
      }
      ships = mine.map((s) => view.shipImage(L.small, s, 3));
      side = rng.int(0, 1);
      cross.setPosition(view.midX, view.midY);
      // open mid-battle: a few dozen shots already fired
      for (let n = rng.int(26, 40); n > 0; n--) {
        const res = shoot(false);
        if (!res || res.all) return deal();
        if (res.r === 0) side = 1 - side;
      }
    };
    const step = (): void => {
      const res = shoot(true);
      if (!res || res.all) { scene.time.delayedCall(2600, () => { deal(); scene.time.delayedCall(700, step); }); return; }
      if (res.r === 0) side = 1 - side;
      scene.time.delayedCall(res.r === 2 ? 1300 : side ? 950 : 1100, step);
    };
    deal();
    scene.time.delayedCall(900, step);
  },
  menuTheme: SEA_THEME,
  // its own boot intro (intro.ts): a splash, three hits and a ship sunk on the enemy sea, then the logo
  intro: SEA_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first battle's keys
  keyHelp: [
    { keys: ['Left Right Up Down', 'W A S D'], label: 'kh_move' },
    { keys: ['R', 'Shift'], label: 'kh_ship' },
    { keys: ['X'], label: 'kh_auto' },
    { keys: ['Space', 'Enter'], label: 'kh_fire' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      placeTitle: 'FİLONU YERLEŞTİR', rotate: 'ÇEVİR', auto: 'OTOMATİK', ready: 'HAZIR',
      placeTouch: 'Gemiyi sürükle · Döndürmek için gemiye dokun', placeKeys: 'Oklar: taşı · R: çevir · Shift: sıradaki gemi · X: otomatik · Boşluk: hazır',
      waitingFleet: 'RAKİP FİLOSUNU DİZİYOR…', rivalReady: 'Rakip hazır!', timeLeft: 'Süre: {n}', battle: 'SAVAŞ!',
      yourTurn: 'ATEŞ ET!', again: 'İSABET! BİR DAHA', aiTurn: 'RAKİP NİŞAN ALIYOR', cpu: 'RAKİP',
      yourFleet: 'FİLON', enemyFleet: 'DÜŞMAN FİLOSU', sunk: 'BATIRDIN!', lostShip: 'Gemin battı!',
      ship0: 'Uçak Gemisi', ship1: 'Zırhlı', ship2: 'Kruvazör', ship3: 'Denizaltı', ship4: 'Muhrip',
      victory: 'ZAFER!', defeat: 'FİLON BATTI', accuracy: 'İsabet: %{n}',
      rival: 'Rakip: {name}', lv: 'Seviye {n}', streak: 'Seri: {n}',
      d0: 'Acemi Er', d1: 'Tayfa', d2: 'Kaptan', d3: 'Komodor', d4: 'Amiral',
      kh_move: 'Gemiyi taşı · nişan al', kh_ship: 'Çevir · sıradaki gemi', kh_auto: 'Otomatik diz', kh_fire: 'Hazır · ateş',
    },
    en: {
      placeTitle: 'DEPLOY YOUR FLEET', rotate: 'ROTATE', auto: 'AUTO', ready: 'READY',
      placeTouch: 'Drag a ship · Tap a ship to rotate it', placeKeys: 'Arrows: move · R: rotate · Shift: next ship · X: auto · Space: ready',
      waitingFleet: 'RIVAL IS DEPLOYING…', rivalReady: 'Rival is ready!', timeLeft: 'Time: {n}', battle: 'BATTLE!',
      yourTurn: 'FIRE!', again: 'HIT! FIRE AGAIN', aiTurn: 'RIVAL TAKING AIM', cpu: 'CPU',
      yourFleet: 'YOUR FLEET', enemyFleet: 'ENEMY FLEET', sunk: 'SUNK!', lostShip: 'Ship lost!',
      ship0: 'Carrier', ship1: 'Battleship', ship2: 'Cruiser', ship3: 'Submarine', ship4: 'Destroyer',
      victory: 'VICTORY!', defeat: 'FLEET SUNK', accuracy: 'Accuracy: {n}%',
      rival: 'Rival: {name}', lv: 'Level {n}', streak: 'Streak: {n}',
      d0: 'Cadet', d1: 'Sailor', d2: 'Captain', d3: 'Commodore', d4: 'Admiral',
      kh_move: 'Move a ship · aim', kh_ship: 'Rotate · next ship', kh_auto: 'Auto deploy', kh_fire: 'Ready · fire',
    },
  },
});
