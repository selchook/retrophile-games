import Phaser from 'phaser';
import { launch, kenney, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { ANIMALS, TRAY_SLOTS, generateLevel, overlaps, type Pos } from './logic';
import { layout, drawRoom, drawTray, slotX, boardOrigin, boardPos, depthOf, makeTile, coverTint } from './board';
import { TILE_THEME } from './theme';
import { TILE_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#1d3b2a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    for (const a of ANIMALS) l.image('an-' + a, kenney(`animals/png/round/${a}.png`));
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'pick', J + 'interactions/sfx-sounds-interaction7');
    loadAudio(l, 'match', J + 'coins/sfx-coin-cluster2');
    loadAudio(l, 'combo', J + 'coins/sfx-coin-cluster5');
    loadAudio(l, 'blocked', J + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'warn', J + 'alarms/low-health-alarms/sfx-lowhealth-alarmloop6');
    loadAudio(l, 'undo', J + 'pause-sounds/sfx-sounds-pause1-out');
    loadAudio(l, 'shuffle', J + 'interactions/sfx-sounds-interaction16');
    loadAudio(l, 'deal', J + 'interactions/sfx-sounds-interaction15');
    loadAudio(l, 'clear', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-error12');
    loadAudio(l, 'tick', J + 'menu-sounds/sfx-menu-move1');
  },
  // the live backdrop: the real board playing itself, as a round looks in play (the board and the
  // tray where the Play scene puts them, no buttons or readouts, so nothing reads as menu content):
  // a bot picks a free tile every 0.7 s (one that completes a pair or triple in the tray first,
  // else the animal with the most free copies), triples clear in the tray, and an emptied board (or
  // a full tray) deals the next one. It opens with a third of the board already taken, plays no
  // sound, touches no score and sits under the theme's vignette (depth -130 to -70).
  menuDecor(scene) {
    const L = layout();
    drawRoom(scene, L, -130);
    drawTray(scene, L, -75);
    type DTile = Pos & { type: number; onBoard: boolean; free: boolean; view: Phaser.GameObjects.Container; face: Phaser.GameObjects.Image; pic: Phaser.GameObjects.Image };
    let tiles: DTile[] = [];
    let tray: DTile[] = [];
    let level = 3 + Math.floor(Math.random() * 4);
    let busy = false;
    const bdepth = (p: Pos): number => -126 + depthOf(p) * 0.1;
    const refreshFree = (): void => {
      for (const tl of tiles) {
        if (!tl.onBoard) continue;
        tl.free = !tiles.some((o) => o.onBoard && o.layer > tl.layer && overlaps(o, tl));
        const tint = coverTint(tl.layer, tl.free);
        tl.face.setTint(tint); tl.pic.setTint(tint);
      }
    };
    const layoutTray = (animate: boolean, cleared: DTile[] = [], at = 0): void => {
      tray.forEach((x, i) => {
        x.view.setDepth(-74 + i * 0.1);
        const to = { x: slotX(L, i), y: L.trayY, scale: 0.92 * L.k };
        if (animate) scene.tweens.add({ targets: x.view, ...to, duration: 220, ease: 'Quad.easeOut' });
        else x.view.setPosition(to.x, to.y).setScale(to.scale);
      });
      const mid = slotX(L, Math.min(at, TRAY_SLOTS - 1));
      cleared.forEach((x, i) => {
        x.view.setDepth(-72 + i * 0.1);
        if (!animate) { x.view.destroy(); return; }
        scene.tweens.add({
          targets: x.view, x: mid + (i - 1) * 60 * L.k, y: L.trayY, scale: 0.92 * L.k, duration: 220, ease: 'Quad.easeOut',
          onComplete: () => scene.tweens.add({ targets: x.view, x: mid, scale: 1.2 * L.k, duration: 140, ease: 'Quad.easeIn', delay: 40,
            onComplete: () => scene.tweens.add({ targets: x.view, scale: 0, alpha: 0, duration: 160, onComplete: () => x.view.destroy() }) }),
        });
      });
    };
    const pick = (tl: DTile, animate: boolean): void => {
      tl.onBoard = false;
      let at = tray.length;
      for (let i = tray.length - 1; i >= 0; i--) if (tray[i].type === tl.type) { at = i + 1; break; }
      tray.splice(at, 0, tl);
      const same = tray.filter((x) => x.type === tl.type);
      let cleared: DTile[] = [];
      if (same.length >= 3) { cleared = same.slice(0, 3); tray = tray.filter((x) => !cleared.includes(x)); }
      layoutTray(animate, cleared, at);
      refreshFree();
    };
    /** The bot's pick: a tile that completes a triple, then a pair with a free twin, then the most common free animal. */
    const choose = (): DTile | null => {
      const free = tiles.filter((x) => x.onBoard && x.free);
      if (!free.length) return null;
      const inTray = (ty: number): number => tray.filter((x) => x.type === ty).length;
      const freeOf = (ty: number): number => free.filter((x) => x.type === ty).length;
      let best = free[0], bs = -Infinity;
      for (const tl of free) {
        const n = inTray(tl.type), f = freeOf(tl.type);
        const s = (n === 2 ? 100 : 0) + (n + f >= 3 ? 30 + n * 10 : 0) + f * 2 + Math.random();
        if (s > bs) { bs = s; best = tl; }
      }
      return best;
    };
    const deal = (opening: boolean): void => {
      for (const tl of [...tiles, ...tray]) tl.view.destroy();
      tray = [];
      level = level >= 8 ? 3 : level + 1;
      const { pos, types } = generateLevel(level);
      const o = boardOrigin(L, pos);
      tiles = pos.map((p, i) => {
        const { view, face, pic } = makeTile(scene, L, types[i]);
        const [x, y] = boardPos(L, o, p);
        view.setPosition(x, y).setDepth(bdepth(p));
        if (!opening) {
          view.setY(y - 400 * L.k).setAlpha(0);
          scene.tweens.add({ targets: view, y, alpha: 1, duration: 420, delay: p.layer * 160 + (p.gy * 7 + p.gx) * 6, ease: 'Bounce.easeOut' });
        }
        return { ...p, type: types[i], onBoard: true, free: false, view, face, pic };
      });
      refreshFree();
      // open mid-game: a third of the board already taken, a few tiles waiting in the tray
      if (opening) for (let n = Math.floor(tiles.length / 3); n > 0 && tray.length < 4; n--) { const tl = choose(); if (tl) pick(tl, false); }
      busy = !opening;
      if (!opening) scene.time.delayedCall(900 + level * 60, () => { busy = false; });
    };
    deal(true);
    scene.time.addEvent({
      delay: 700, loop: true, callback: () => {
        if (busy) return;
        const tl = choose();
        if (!tl || tray.length >= TRAY_SLOTS) {
          // the board is empty (or the tray full): the tiles fall away and a new board is dealt
          busy = true;
          for (const x of [...tiles.filter((x) => x.onBoard), ...tray]) scene.tweens.add({ targets: x.view, y: `+=${60}`, alpha: 0, duration: 380, ease: 'Cubic.easeIn' });
          scene.time.delayedCall(600, () => deal(false));
          return;
        }
        // the picked tile lifts a moment before it flies to the tray
        busy = true;
        scene.tweens.add({ targets: tl.view, scale: L.k * 1.1, duration: 110, yoyo: true, onComplete: () => { pick(tl, true); busy = false; } });
      },
    });
  },
  menuTheme: TILE_THEME,
  // its own boot intro (intro.ts): three chicks make a triple
  intro: TILE_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right'], label: 'kh_aim' },
    { keys: ['Space', 'Enter'], label: 'kh_pick' },
    { keys: ['U', 'X'], label: 'kh_undo' },
    { keys: ['S', 'C'], label: 'kh_shuffle' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      undo: 'GERİ AL', shuffle: 'KARIŞTIR', trayFull: 'TEPSİ DOLDU!', tilesLeft: 'KALAN TAŞ',
      kh_aim: 'Açık taşlar arasında gez', kh_pick: 'Taşı tepsiye al', kh_undo: 'Geri al', kh_shuffle: 'Karıştır',
    },
    en: {
      undo: 'UNDO', shuffle: 'SHUFFLE', trayFull: 'TRAY FULL!', tilesLeft: 'TILES LEFT',
      kh_aim: 'Move between free tiles', kh_pick: 'Take a tile', kh_undo: 'Undo', kh_shuffle: 'Shuffle',
    },
  },
});
