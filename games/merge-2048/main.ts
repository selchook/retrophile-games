import { launch, loadAudio, hudChip, t, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { MergeView, type TileObj } from './board';
import { N, botMove, canMove, slide, slideValues } from './logic';
import { MERGE_THEME } from './theme';

launch({
  meta: meta as GameMeta,
  background: '#17132a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'slide', 'oga/junkala-sfx/weapons/melee/sfx-wpn-sword3');
    loadAudio(l, 'slide2', 'oga/junkala-sfx/weapons/melee/sfx-wpn-sword2');
    loadAudio(l, 'merge', J + 'coins/sfx-coin-single2');
    loadAudio(l, 'combo', J + 'coins/sfx-coin-double3');
    loadAudio(l, 'bump', J + 'menu-sounds/sfx-menu-move4');
    loadAudio(l, 'nope', J + 'negative-sounds/sfx-sounds-error6');
    loadAudio(l, 'stuck', J + 'negative-sounds/sfx-sounds-error10');
    loadAudio(l, 'undo', J + 'pause-sounds/sfx-sounds-pause6-out');
    loadAudio(l, 'level', J + 'positive-sounds/sfx-sounds-powerup12');
    loadAudio(l, 'win', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'win2', J + 'coins/sfx-coin-cluster8');
    loadAudio(l, 'over', J + 'negative-sounds/sfx-sounds-negative2');
  },
  // the live backdrop: the real board playing itself, as a round looks in play (the board where
  // the Play scene puts it): a greedy corner bot slides every 0.6 s, tiles merge and new ones pop
  // in; a locked board waits a moment and a new one starts. It opens mid-game (the bot plays its
  // first moves on plain numbers before anything is drawn) and sits under the theme's vignette.
  menuDecor(scene) {
    const view = new MergeView(scene, -100);
    const L = view.L;
    const maxChip = L.land ? hudChip(scene, L.col, L.maxY, { align: 'center', label: t('maxTile'), text: '2', color: '#ffd23f', minWidth: 150 }).setDepth(-100) : null;
    if (L.land) hudChip(scene, L.col, L.goalY, { align: 'center', label: t('goal'), text: '2048', color: '#c9a8ff', minWidth: 150 }).setDepth(-100);
    view.ladder(-100);
    let grid: (TileObj | null)[][] = [];
    let wait = 0;
    const values = (): number[][] => grid.map((row) => row.map((x) => x?.v ?? 0));
    const showMax = (): void => {
      const max = Math.max(2, ...values().flat());
      maxChip?.setText(String(max));
      view.setLadder(max);
    };
    const spawnIn = (v: number[][]): [number, number] | null => {
      const empty: Array<[number, number]> = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!v[r][c]) empty.push([r, c]);
      return empty.length ? empty[Math.floor(Math.random() * empty.length)] : null;
    };
    const reset = (): void => {
      for (const row of grid) for (const x of row) x?.obj.destroy();
      // play the opening on plain numbers: a board with 64s and 128s on it
      let v: number[][] = [];
      for (let tries = 0; tries < 20; tries++) {
        v = Array.from({ length: N }, () => new Array<number>(N).fill(0));
        for (let k = 0; k < 2; k++) { const at = spawnIn(v)!; v[at[0]][at[1]] = 2; }
        for (let i = 0; i < 110; i++) {
          const d = botMove(v);
          if (!d) break;
          v = slideValues(v, d)!.vals;
          const at = spawnIn(v);
          if (at) v[at[0]][at[1]] = Math.random() < 0.9 ? 2 : 4;
        }
        if (canMove(v)) break;
      }
      grid = v.map((row, r) => row.map((x, c) => (x ? view.makeTile(r, c, x) : null)));
      showMax();
    };
    reset();
    scene.time.addEvent({
      delay: 600, loop: true, callback: () => {
        if (wait > 0) { if (--wait === 0) reset(); return; }
        const d = botMove(values());
        if (!d) { wait = 4; return; }
        const s = slide(grid, d);
        grid = s.next;
        for (const m of s.moving) view.slideTo(m);
        scene.time.delayedCall(110, () => {
          for (const m of s.moving) {
            if (m.dead) { m.obj.destroy(); continue; }
            if (m.merged) { m.merged = false; view.mergePop(m, false); }
          }
          const at = spawnIn(values());
          if (at) { const nt = view.makeTile(at[0], at[1], Math.random() < 0.9 ? 2 : 4); grid[at[0]][at[1]] = nt; view.spawnPop(nt); }
          showMax();
        });
      },
    });
  },
  menuTheme: MERGE_THEME,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_slide' },
    { keys: ['Z', 'Backspace'], label: 'kh_undo' },
    { keys: ['Enter'], label: 'kh_continue' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      maxTile: 'EN BÜYÜK', undo: 'GERİ', goal: 'HEDEF', hint: 'Kaydır ya da ok tuşlarını kullan. Aynı sayılar birleşir!',
      noMoves: 'HAMLE YOK!', stuckUndo: 'Hamle kalmadı! Geri al?', made2048: '2048 YAPTIN!', keepGoing: 'Devam edip rekoru zorla ya da bitir.',
      continue: 'DEVAM', finish: 'BİTİR',
      kh_slide: 'Kaydır', kh_undo: 'Geri al (3 hak)', kh_continue: '2048 ekranında devam',
    },
    en: {
      maxTile: 'MAX TILE', undo: 'UNDO', goal: 'GOAL', hint: 'Swipe or use the arrow keys. Equal numbers merge!',
      noMoves: 'NO MOVES!', stuckUndo: 'No moves left! Undo?', made2048: 'YOU MADE 2048!', keepGoing: 'Keep going for a higher score, or finish now.',
      continue: 'CONTINUE', finish: 'FINISH',
      kh_slide: 'Slide', kh_undo: 'Undo (3 per round)', kh_continue: 'Keep going at 2048',
    },
  },
});
