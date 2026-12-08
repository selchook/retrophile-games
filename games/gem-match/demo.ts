// The menu's live backdrop: the real board playing itself, as a round looks in play (the board
// where the Play scene puts it, no side panel, so nothing reads as menu content). A simple bot
// picks the swap that clears the most gems (a special first), a gold ring marks the gem it takes,
// the gems swap, burst, fall and cascade with the game's own light, specials form and fire. After
// a few dozen moves the board falls away and a new one drops in under the next colour theme. It
// opens mid-game (a full board with specials on it), plays no sound, uses no core particles,
// touches no score and sits under the theme's vignette (depth -140 and up).
import Phaser from 'phaser';
import { COLS, ROWS, findGroups, findMoves, type Cell, type Special } from './logic';
import { GemView, GEM_TINTS, type Gem } from './board';
import { THEMES } from './art';

const D = -140;

export function gemDemo(scene: Phaser.Scene): void {
  const view = new GemView(scene, D, 5);
  const colors = 6;
  let g: (Gem | null)[][] = [];
  let busy = true, moves = 0, theme = Math.floor(Math.random() * THEMES.length);
  const ring = scene.add.image(0, 0, 'gm-ring').setDisplaySize((view.L.S * 112) / 84, (view.L.S * 112) / 84).setDepth(D + 20).setVisible(false);
  const rnd = (n: number): number => Math.floor(Math.random() * n);
  const colorAt = (r: number, c: number): number => g[r]?.[c]?.color ?? -9;
  const grid = (): number[][] => g.map((row, r) => row.map((_, c) => colorAt(r, c)));
  const wait = (ms: number): Promise<void> => new Promise((res) => scene.time.delayedCall(ms, () => res()));

  const deal = (first: boolean): void => {
    for (const row of g) for (const gem of row) if (gem) view.killGem(gem);
    theme = (theme + 1) % THEMES.length;
    view.applyTheme(theme, !first);
    g = [];
    for (let r = 0; r < ROWS; r++) {
      g.push([]);
      for (let c = 0; c < COLS; c++) {
        let color: number;
        do color = rnd(colors);
        while ((c >= 2 && colorAt(r, c - 1) === color && colorAt(r, c - 2) === color)
          || (r >= 2 && colorAt(r - 1, c) === color && colorAt(r - 2, c) === color));
        g[r].push(view.makeGem(r, c, color, first ? r : -ROWS + r - 1));
      }
    }
    // a board in play already carries a few specials
    const sp: Special[] = ['h', 'bomb', 'v'];
    for (const s of sp) { const gem = g[1 + rnd(ROWS - 2)][1 + rnd(COLS - 2)]; if (gem && !gem.special) view.setSpecial(gem, s); }
    moves = 0;
    if (first) { busy = false; return; }
    busy = true;
    view.dropAll(g).then(() => { busy = false; });
  };

  /** The bot's swap: the one clearing the most gems, a special-maker first, ties at random. */
  const choose = (): [Cell, Cell] | null => {
    const v = grid();
    const all = findMoves(v);
    let best: [Cell, Cell] | null = null, bestScore = -1;
    for (const [a, b] of all) {
      const ca = v[a.r][a.c], cb = v[b.r][b.c];
      v[a.r][a.c] = cb; v[b.r][b.c] = ca;
      const groups = findGroups((r, c) => v[r]?.[c] ?? -9);
      v[a.r][a.c] = ca; v[b.r][b.c] = cb;
      let score = groups.reduce((n, gr) => n + gr.cells.length + (gr.special ? 6 : 0), 0) + Math.random() * 2;
      if (ca === -1 || cb === -1) score = 9;
      if (score > bestScore) { bestScore = score; best = [a, b]; }
    }
    return best;
  };

  const collapse = (): void => {
    for (let c = 0; c < COLS; c++) {
      let write = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r--) {
        const gem = g[r][c];
        if (gem) { g[r][c] = null; g[write][c] = gem; write--; }
      }
      const missing = write + 1;
      for (let r = write; r >= 0; r--) g[r][c] = view.makeGem(r, c, rnd(colors), r - missing - 1);
    }
  };

  /** Specials caught in the clear fire (as in play): a line wipes its row or column, a bomb its 3 x 3, a rainbow a colour. */
  const expand = (clear: Set<string>, aim: Map<string, number> | null): void => {
    const fired = new Set<string>();
    let changed = true;
    while (changed) {
      changed = false;
      for (const k of [...clear]) {
        if (fired.has(k)) continue;
        const [r, c] = k.split(',').map(Number);
        const gem = g[r][c];
        if (!gem || !gem.special) continue;
        fired.add(k);
        changed = true;
        if (gem.special === 'h' || gem.special === 'v') {
          const horiz = gem.special === 'h';
          for (let i = 0; i < (horiz ? COLS : ROWS); i++) clear.add(horiz ? `${r},${i}` : `${i},${c}`);
          view.beam(r, c, horiz, gem.color >= 0 ? GEM_TINTS[gem.color] : 0x7fe9ff);
        } else if (gem.special === 'bomb') {
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const rr = r + dr, cc = c + dc;
            if (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS) clear.add(`${rr},${cc}`);
          }
          view.bomb(gem.img.x, gem.img.y);
        } else {
          const counts = new Array(colors).fill(0);
          for (const row of g) for (const x of row) if (x && x.color >= 0) counts[x.color]++;
          const target = aim?.get(k) ?? counts.indexOf(Math.max(...counts));
          const hit: Array<[number, number]> = [];
          for (let rr = 0; rr < ROWS; rr++) for (let cc = 0; cc < COLS; cc++) if (g[rr][cc]?.color === target) { clear.add(`${rr},${cc}`); hit.push([rr, cc]); }
          view.rainbow(gem.img.x, gem.img.y, hit, GEM_TINTS[target] ?? 0xffffff);
        }
      }
    }
  };

  const resolve = async (focus: Cell, forced: Set<string> | null, aim: Map<string, number> | null): Promise<void> => {
    let chain = 0;
    for (;;) {
      const groups = forced ? [] : findGroups(colorAt);
      if (!forced && !groups.length) break;
      chain++;
      const clear = new Set<string>(forced ?? []);
      const creates: Array<{ r: number; c: number; sp: Special }> = [];
      for (const grp of groups) {
        grp.cells.forEach((k) => clear.add(k));
        if (grp.special) {
          const [r, c] = grp.cells.includes(`${focus.r},${focus.c}`) ? [focus.r, focus.c] : grp.anchor;
          creates.push({ r, c, sp: grp.special });
        }
      }
      forced = null;
      expand(clear, aim);
      aim = null;
      let n = 0, sx = 0, sy = 0;
      for (const k of clear) {
        const [r, c] = k.split(',').map(Number);
        const gem = g[r][c];
        if (!gem) continue;
        n++; sx += gem.img.x; sy += gem.img.y;
        if (creates.some((cr) => cr.r === r && cr.c === c)) continue;
        g[r][c] = null;
        view.pop(gem, chain, clear.size > 12);
      }
      for (const cr of creates) {
        const gem = g[cr.r][cr.c];
        if (!gem) continue;
        view.setSpecial(gem, cr.sp);
        scene.tweens.add({ targets: gem.img, scale: gem.img.scale * 1.3, duration: 150, yoyo: true });
      }
      if (n) view.shockAt(sx / n, sy / n, 0xffffff, 1.2 + Math.min(2, n * 0.12 + chain * 0.25), 420);
      await wait(200);
      focus = { r: -1, c: -1 };
      collapse();
      await view.dropAll(g);
    }
  };

  const step = async (): Promise<void> => {
    const mv = choose();
    if (!mv || moves >= 26) {
      // the board falls away and a new one drops in under the next theme
      busy = true;
      ring.setVisible(false);
      for (const row of g) for (const gem of row) if (gem) scene.tweens.add({ targets: gem.ov ? [gem.img, gem.ov] : gem.img, y: `+=${view.L.S * 9}`, duration: 520, delay: Math.random() * 200, ease: 'Cubic.easeIn' });
      await wait(800);
      deal(false);
      return;
    }
    busy = true;
    const [a, b] = Math.random() < 0.5 ? mv : [mv[1], mv[0]];
    ring.setPosition(view.px(a.c), view.py(a.r)).setVisible(true).setAlpha(1);
    await wait(260);
    ring.setVisible(false);
    const ga = g[a.r][a.c]!, gb = g[b.r][b.c]!;
    g[a.r][a.c] = gb; g[b.r][b.c] = ga;
    await Promise.all([view.moveGem(ga, b.r, b.c, 130), view.moveGem(gb, a.r, a.c, 130)]);
    let forced: Set<string> | null = null, aim: Map<string, number> | null = null;
    if (ga.special === 'rainbow' || gb.special === 'rainbow') {
      forced = new Set<string>();
      const other = ga.special === 'rainbow' ? gb : ga;
      if (other.special === 'rainbow') for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) forced.add(`${r},${c}`);
      else {
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (g[r][c]?.color === other.color) forced.add(`${r},${c}`);
        const rk = ga.special === 'rainbow' ? `${b.r},${b.c}` : `${a.r},${a.c}`;
        forced.add(rk);
        aim = new Map([[rk, other.color]]);
      }
    }
    await resolve(b, forced, aim);
    moves++;
    busy = false;
  };

  deal(true);
  // now and then a gem catches the light
  scene.time.addEvent({ delay: 700, loop: true, callback: () => { const gem = g[rnd(ROWS)]?.[rnd(COLS)]; if (gem?.img.active) view.glint(gem); } });
  scene.time.addEvent({ delay: 650, loop: true, callback: () => { if (!busy) void step(); } });
}
