import Phaser from 'phaser';
import { launch, loadAudio, loadSfx, kenney, hudChip, txt, t, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { layout, makeCells, makeHexTextures, drawPiece, groupOf, room, HEX_COLORS, MAXV } from './board';
import { HEX_THEME } from './theme';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#160f26',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.spritesheet('ob', kenney('onebit/tilesheet/colored_transparent_packed.png'), { frameWidth: 16, frameHeight: 16 });
    loadSfx(l, 'drop1', 'sfx-casino/audio/chiplay1');
    loadSfx(l, 'drop2', 'sfx-casino/audio/chiplay2');
    loadSfx(l, 'drop3', 'sfx-casino/audio/chiplay3');
    loadAudio(l, 'merge', J + 'general-sounds/positive-sounds/sfx-sounds-powerup5');
    loadAudio(l, 'chain', J + 'general-sounds/positive-sounds/sfx-sounds-powerup6');
    loadAudio(l, 'nova', J + 'explosions/odd/sfx-exp-odd6');
    loadAudio(l, 'novaJingle', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'boom', J + 'explosions/short/sfx-exp-short-hard14');
    loadAudio(l, 'full', J + 'general-sounds/negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'low', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop6');
    loadAudio(l, 'swap', J + 'general-sounds/interactions/sfx-sounds-interaction24');
    loadAudio(l, 'nope', J + 'general-sounds/negative-sounds/sfx-sounds-error8');
    loadSfx(l, 'stone', 'sfx-impact/audio/impactmining_001');
    loadSfx(l, 'crack', 'sfx-impact/audio/impactmining_003');
    loadAudio(l, 'levelup', J + 'general-sounds/positive-sounds/sfx-sounds-powerup8');
    loadAudio(l, 'move', J + 'general-sounds/menu-sounds/sfx-menu-move4');
  },
  // the live backdrop: the real honeycomb playing itself, as a round looks in play (the board and
  // the tray where the Play scene puts them): a bot drops the piece in hand every 0.9 s where it
  // merges or builds towards a merge, groups of three merge up the chain, a 7 group goes supernova.
  // It opens mid-game (22 drops played on plain numbers first), clears the board and starts
  // over when only a few hexes are left, and sits under the theme's vignette (depth -100).
  menuDecor(scene) {
    const L = layout();
    makeHexTextures(scene, L);
    scene.textures.get('ob').setFilter(Phaser.Textures.FilterMode.NEAREST);
    scene.add.image(0, 0, room(scene, L, L.land)).setOrigin(0).setDepth(-101);
    const cells = makeCells(L);
    for (const c of cells) scene.add.image(c.x, c.y, 'hx-slot').setDepth(-100);
    const maxChip = L.land ? hudChip(scene, L.col, L.maxY, { align: 'center', label: t('maxTile'), text: '1', color: '#ffd23f', minWidth: 140 }).setDepth(-100) : null;
    if (L.land) txt(scene, L.nextX, L.nextLabelY, t('nextPiece'), { title: true, size: 14, color: '#aab0d0' }).setDepth(-100);
    // the tray: landscape in the side panel; the portrait menu leaves it out (its bottom row sits there)
    const curC = scene.add.container(L.curX, L.curY).setDepth(-99).setVisible(L.land);
    const nextC = scene.add.container(L.nextX, L.nextY).setDepth(-99).setScale(0.62).setVisible(L.land);
    const deal = (): number => { const r = Math.random() * 96; return r < 40 ? 1 : r < 70 ? 2 : r < 88 ? 3 : 4; };
    let cur = deal(), next = deal(), busy = false;
    const showTray = (): void => {
      drawPiece(scene, curC, cur, L); drawPiece(scene, nextC, next, L);
      const best = Math.max(1, ...cells.map((c) => (c.v > 0 && c.v <= MAXV ? c.v : 0)));
      maxChip?.setText(String(best)).setTextColor('#' + (HEX_COLORS[best] ?? 0xffd23f).toString(16).padStart(6, '0'));
    };
    const pieceAt = (i: number, v: number): void => {
      const cell = cells[i];
      cell.v = v;
      cell.piece = scene.add.container(cell.x, cell.y).setDepth(-99);
      drawPiece(scene, cell.piece, v, L);
    };
    const clear = (i: number, animate: boolean): void => {
      const p = cells[i].piece;
      cells[i].piece = null; cells[i].v = 0;
      if (!p) return;
      if (animate) scene.tweens.add({ targets: p, scale: 0, angle: 90, duration: 200, onComplete: () => p.destroy() });
      else p.destroy();
    };
    // the bot: the hex where the piece makes the biggest group, else one beside its own number
    const choose = (v: number): number => {
      let best = -1, bs = -Infinity;
      cells.forEach((c, i) => {
        if (c.v !== 0) return;
        c.v = v;
        const g = groupOf(cells, i).length;
        c.v = 0;
        const s = (g >= 3 ? 100 + g * 10 : g * 8) + Math.random() * 6 - Math.hypot(c.q, c.r) * 0.5;
        if (s > bs) { bs = s; best = i; }
      });
      return best;
    };
    // a merge step on plain numbers (the opening) or animated (the live board)
    const resolve = (i: number, animate: boolean, done: () => void): void => {
      const cell = cells[i], v = cell.v;
      const grp = v > 0 && v <= MAXV ? groupOf(cells, i) : [i];
      if (grp.length < 3) { done(); return; }
      if (v === MAXV) {
        const area = new Set(grp);
        for (const g of grp) for (const n of cells[g].nb) area.add(n);
        area.forEach((a) => clear(a, animate));
        if (animate) scene.time.delayedCall(300, done); else done();
        return;
      }
      for (const g of grp) {
        if (g === i) continue;
        const p = cells[g].piece;
        cells[g].piece = null; cells[g].v = 0;
        if (!p) continue;
        if (animate) scene.tweens.add({ targets: p, x: cell.x, y: cell.y, scale: 0.6, duration: 180, ease: 'Cubic.easeIn', onComplete: () => p.destroy() });
        else p.destroy();
      }
      const step = (): void => {
        cell.v = v + 1;
        if (cell.piece) drawPiece(scene, cell.piece, v + 1, L);
        if (animate && cell.piece) scene.tweens.add({ targets: cell.piece, scale: { from: 1.45, to: 1 }, duration: 260, ease: 'Back.easeOut' });
        if (animate) scene.time.delayedCall(240, () => resolve(i, true, done)); else resolve(i, false, done);
      };
      if (animate) scene.time.delayedCall(190, step); else step();
    };
    const reset = (): void => {
      cells.forEach((_, i) => clear(i, false));
      // open mid-game: a dozen drops on the board already
      for (let k = 0; k < 22; k++) {
        const i = choose(cur);
        pieceAt(i, cur);
        resolve(i, false, () => undefined);
        cur = next; next = deal();
      }
      showTray();
    };
    reset();
    scene.time.addEvent({
      delay: 900, loop: true, callback: () => {
        if (busy) return;
        if (cells.filter((c) => c.v === 0).length <= 8) {
          cells.forEach((_, i) => clear(i, true));
          busy = true;
          scene.time.delayedCall(700, () => { reset(); busy = false; });
          return;
        }
        const i = choose(cur);
        const cell = cells[i];
        pieceAt(i, cur);
        const p = cell.piece!;
        p.setPosition(cell.x, cell.y - 70).setScale(1.3).setAlpha(0);
        scene.tweens.add({ targets: p, y: cell.y, scale: 1, alpha: 1, duration: 170, ease: 'Quad.easeIn' });
        cur = next; next = deal();
        showTray();
        busy = true;
        scene.time.delayedCall(190, () => resolve(i, true, () => { busy = false; showTray(); }));
      },
    });
  },
  menuTheme: HEX_THEME,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_aim' },
    { keys: ['Space', 'Enter'], label: 'kh_drop' },
    { keys: ['X', 'Shift'], label: 'kh_swap' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      nextPiece: 'SIRADAKİ', swap: 'DEĞİŞTİR', boardFull: 'TAHTA DOLU!', chain: 'ZİNCİR', maxTile: 'EN BÜYÜK',
      stoneWarn: 'TAŞ DÜŞTÜ!', nova: 'SÜPERNOVA!', bomb: 'BOMBA', bombHint: 'Bombayı her yere bırakabilirsin',
      kh_aim: 'Altıgen seç', kh_drop: 'Bırak', kh_swap: 'Sıradakiyle değiştir',
    },
    en: {
      nextPiece: 'NEXT', swap: 'SWAP', boardFull: 'BOARD FULL!', chain: 'CHAIN', maxTile: 'MAX',
      stoneWarn: 'A STONE FELL!', nova: 'SUPERNOVA!', bomb: 'BOMB', bombHint: 'A bomb can go on any hex',
      kh_aim: 'Pick a hex', kh_drop: 'Drop', kh_swap: 'Swap with next',
    },
  },
});
