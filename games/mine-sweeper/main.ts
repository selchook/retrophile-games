import Phaser from 'phaser';
import { launch, kenney, loadAudio, rng, TouchFace, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { MineView, layout } from './board';
import { SWEEPER_THEME } from './theme';

/**
 * The menu's live backdrop: a real MEDIUM field (8 x 12, 16 mines) sweeping itself where the Play
 * scene draws it. It opens mid-game, reads the numbers (flags a square that must be a mine, opens
 * the squares a full number clears), and when the numbers say nothing it opens a safe square next
 * to the open ground. A cleared field gets its last flags and a fresh one is dealt.
 */
function sweeperDecor(scene: Phaser.Scene): void {
  const COLS = 8, ROWS = 12, MINES = 16, N = COLS * ROWS;
  const L = layout();
  const view = new MineView(scene, L, -100);
  // landscape: the side column's DIG / FLAG button, showing what the sweeper does next
  const face = L.land ? new TouchFace(scene, L.modeX, L.modeY, { texture: 'ms-dig', color: 0x4c54a6, radius: L.modeR, depth: -95 }) : null;
  let mines: boolean[] = [], adj: number[] = [], open: boolean[] = [], flags: boolean[] = [];

  const nb = (i: number): number[] => {
    const r = Math.floor(i / COLS), c = i % COLS, out: number[] = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if ((dr || dc) && rr >= 0 && cc >= 0 && rr < ROWS && cc < COLS) out.push(rr * COLS + cc);
    }
    return out;
  };

  const flood = (s: number, animate: boolean): void => {
    const dist = new Map<number, number>([[s, 0]]);
    const q = [s];
    while (q.length) {
      const c = q.shift()!;
      if (adj[c]) continue;
      for (const j of nb(c)) if (!dist.has(j) && !open[j] && !flags[j] && !mines[j]) { dist.set(j, dist.get(c)! + 1); q.push(j); }
    }
    for (const [j, k] of dist) { open[j] = true; view.openSquare(j, adj[j], animate ? k * 35 : 0, animate && dist.size > 6 && k % 3 === 0); }
  };

  /** One move as a player would make it: a sure flag, a sure opening, else a safe square at the edge. */
  const step = (animate: boolean): boolean => {
    for (let i = 0; i < N; i++) {
      if (!open[i] || !adj[i]) continue;
      const hidden = nb(i).filter((j) => !open[j] && !flags[j]);
      const flagged = nb(i).filter((j) => flags[j]).length;
      if (hidden.length && hidden.length === adj[i] - flagged) {
        const j = hidden[0];
        flags[j] = true; view.flag(j, true); act(j, true, animate);
        return true;
      }
      if (hidden.length && flagged === adj[i]) { act(hidden[0], false, animate); flood(hidden[0], animate); return true; }
    }
    const edge = [...Array(N).keys()].filter((i) => !open[i] && !mines[i] && nb(i).some((j) => open[j]));
    if (!edge.length) return false;
    const j = rng.pick(edge);
    act(j, false, animate); flood(j, animate);
    return true;
  };

  const act = (i: number, flag: boolean, animate: boolean): void => {
    if (!animate) return;
    view.cursor(i, true);
    face?.setTexture(flag ? 'ms-flag' : 'ms-dig').setColor(flag ? 0xb3261e : 0x4c54a6);
  };

  const deal = (): void => {
    view.build(COLS, ROWS);
    mines = new Array(N).fill(false); open = new Array(N).fill(false); flags = new Array(N).fill(false);
    const first = Math.floor(ROWS / 2) * COLS + COLS / 2;
    const banned = new Set([first, ...nb(first)]);
    rng.shuffle([...Array(N).keys()].filter((i) => !banned.has(i))).slice(0, MINES).forEach((i) => (mines[i] = true));
    adj = [...Array(N).keys()].map((i) => nb(i).filter((j) => mines[j]).length);
    // mid-game from the start: the first opening and some reading already done
    flood(first, false);
    for (let k = 0; k < 40 && open.filter(Boolean).length < N * 0.4; k++) step(false);
  };

  deal();
  let rest = 0;
  scene.time.addEvent({
    delay: 520, loop: true, callback: () => {
      if (rest > 0) { rest--; if (!rest) deal(); return; }
      if (step(true) && open.some((o, i) => !o && !mines[i])) return;
      // cleared: the last mines get their flags, then a new field
      view.cursor(0, false);
      mines.forEach((m, i) => { if (m && !flags[i]) { flags[i] = true; view.flagRest(i, rng.int(0, 300)); } });
      rest = 5;
    },
  });
}

launch({
  meta: meta as GameMeta,
  background: '#0d0f1f',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.spritesheet('ob', kenney('onebit/tilesheet/colored_transparent_packed.png'), { frameWidth: 16, frameHeight: 16 });
    const J = 'oga/junkala-sfx/general-sounds/';
    const X = 'oga/junkala-sfx/explosions/';
    loadAudio(l, 'dig', J + 'impacts/sfx-sounds-impact1');
    loadAudio(l, 'dig2', J + 'impacts/sfx-sounds-impact6');
    loadAudio(l, 'dig3', J + 'impacts/sfx-sounds-impact7');
    loadAudio(l, 'flood', J + 'interactions/sfx-sounds-interaction12');
    loadAudio(l, 'flag', J + 'buttons/sfx-sounds-button9');
    loadAudio(l, 'unflag', J + 'pause-sounds/sfx-sounds-pause3-out');
    loadAudio(l, 'boom', X + 'short/sfx-exp-short-hard5');
    loadAudio(l, 'penalty', J + 'negative-sounds/sfx-sounds-damage2');
    loadAudio(l, 'bigboom', X + 'long/sfx-exp-long2');
    loadAudio(l, 'pop', X + 'shortest/sfx-exp-shortest-soft7');
    loadAudio(l, 'clear', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'best', J + 'coins/sfx-coin-cluster8');
    loadAudio(l, 'tick', J + 'high-pitched-sounds/sfx-sounds-high1');
    loadAudio(l, 'pick', J + 'menu-sounds/sfx-menu-select2');
    loadAudio(l, 'mode', J + 'buttons/sfx-sounds-button11');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move3');
    loadAudio(l, 'nope', J + 'negative-sounds/sfx-sounds-error6');
  },
  menuDecor: sweeperDecor,
  menuTheme: SWEEPER_THEME,
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_move' },
    { keys: ['Space', 'Enter'], label: 'kh_dig' },
    { keys: ['X', 'F'], label: 'kh_flag' },
    { keys: ['M', 'Tab'], label: 'kh_mode' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      chooseDiff: 'ZORLUK SEÇ', easy: 'KOLAY', medium: 'ORTA', hard: 'ZOR', mines: 'mayın',
      bestTime: 'En iyi süre', none: '—',
      penalty: '-15 SN', cleared: 'TARLA TEMİZ!', newBestTime: 'YENİ SÜRE REKORU!', timeUp: 'SÜRE BİTTİ!',
      firstSafe: 'İlk dokunuş her zaman güvenli', field: 'TARLA', keysHint: '1-2-3 ya da oklar + Boşluk',
      kh_move: 'Kareyi seç', kh_dig: 'Aç', kh_flag: 'Bayrak koy / kaldır', kh_mode: 'AÇ / BAYRAK modu',
    },
    en: {
      chooseDiff: 'CHOOSE DIFFICULTY', easy: 'EASY', medium: 'MEDIUM', hard: 'HARD', mines: 'mines',
      bestTime: 'Best time', none: '—',
      penalty: '-15 S', cleared: 'FIELD CLEAR!', newBestTime: 'NEW BEST TIME!', timeUp: "TIME'S UP!",
      firstSafe: 'The first tap is always safe', field: 'FIELD', keysHint: '1-2-3 or arrows + Space',
      kh_move: 'Pick a square', kh_dig: 'Dig', kh_flag: 'Flag / unflag', kh_mode: 'DIG / FLAG mode',
    },
  },
});
