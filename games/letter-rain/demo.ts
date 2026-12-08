import Phaser from 'phaser';
import { getLang, txt } from '@core';
import { makeArt, tileKey, INK, type Kind } from './art';
import { COLS, ROWS, geo, cellX, cellY, drawBackdrop, drawBoard, tileView, paintTile, nextView, drawNextRing, type TileView } from './board';
import { dictFor, findWords, lengthMultiplier, LetterBag, valueOf, RARE, type Found, type Lang } from './letters';
import { dropInterval, wordsToNext, crackLife, specialOdds, SPARSE } from './PlayScene';

// The menu's live backdrop, an arcade cabinet's attract mode: the real board (board.ts: the Play
// scene's night sky, glass board, tiles, column glows and the next tile over its column, where the
// Play scene puts them) and a bot playing it. The rain falls with the Play scene's timing, letter
// bag and special-tile odds; the bot looks for words with the game's own word finder in the
// current language's word list, spells one letter by letter (the tiles light up and a line joins
// them), and the word pops, rises over the board and the tiles above fall into place. Bombs, gold,
// cracked tiles and stones follow the game's rules. Every few words the rain speeds up a level; when
// a column overflows the board greys out and a fresh one rains in. It opens mid-game with a board
// already half full, never touches the score, the best, the platform or the sound, sits at depth
// -300 and up (under the menu theme's vignette at -50) and stops with the menu.

const D = -300;

interface DTile extends TileView {
  ch: string;
  kind: Kind;
  c: number;
  r: number;
  dead: boolean;
  life: number;
  lifeMax: number;
}

export function attractRain(scene: Phaser.Scene): void {
  makeArt(scene);
  const lang = getLang() as Lang;
  const dict = dictFor(lang);
  const g = geo(scene);
  drawBackdrop(scene, lang, D);
  const glows = drawBoard(scene, g, D);
  const nv = nextView(scene, g, D);
  const lineG = scene.add.graphics().setDepth(D + 7);

  let bag = new LetterBag(lang);
  let cols: DTile[][] = [];
  let level = 2, levelWords = 0;
  let next = { ch: 'A', kind: 'normal' as Kind, col: 3 };
  let dropT = 0, thinkT = 1.2, busy = false, over = false, gen = 0;
  let chain: DTile[] = [];
  let alive = true;

  const sparks = (x: number, y: number, tint: number[], n: number, speed: number): void => {
    const em = scene.add.particles(x, y, 'lr-dot', {
      speed: { min: speed * 0.3, max: speed }, angle: { min: 0, max: 360 }, scale: { start: 0.22, end: 0 },
      alpha: { start: 1, end: 0 }, blendMode: Phaser.BlendModes.ADD, lifespan: { min: 250, max: 600 }, tint, emitting: false,
    }).setDepth(D + 30);
    em.explode(n);
    scene.time.delayedCall(800, () => { if (em.active) em.destroy(); });
  };

  const all = (): DTile[] => cols.flat();
  const tileAt = (c: number, r: number): DTile | null =>
    c < 0 || c >= COLS || r < 0 || r >= ROWS ? null : cols[c][ROWS - 1 - r] ?? null;
  const letters = (): string[] => all().filter((x) => x.kind !== 'stone').map((x) => x.ch);
  const grid = (): (string | null)[][] => {
    const out: (string | null)[][] = [];
    for (let c = 0; c < COLS; c++) {
      out.push([]);
      for (let r = 0; r < ROWS; r++) { const tl = tileAt(c, r); out[c].push(tl && tl.kind !== 'stone' ? tl.ch : null); }
    }
    return out;
  };
  const neighbours = (tl: DTile): DTile[] => {
    const out: DTile[] = [];
    for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
      if (!dc && !dr) continue;
      const n = tileAt(tl.c + dc, tl.r + dr);
      if (n && !n.dead) out.push(n);
    }
    return out;
  };

  const make = (ch: string, kind: Kind, c: number, r: number): DTile => {
    const v = tileView(scene, g, ch, kind, cellX(g, c), cellY(g, r), D);
    const life = kind === 'cracked' ? crackLife(level) : 0;
    const tl: DTile = { ...v, ch, kind, c, r, dead: false, life, lifeMax: life };
    paintTile(tl, lang, ch, kind, false, false);
    return tl;
  };
  const paint = (tl: DTile, sel = false): void => paintTile(tl, lang, tl.ch, tl.kind, sel, false);
  const kill = (box: Phaser.GameObjects.Container): void => { scene.tweens.killTweensOf(box); box.destroy(); };

  /** The tile that falls next: the Play scene's odds and its emptier-column weighting. */
  const pickNext = (): void => {
    let kind: Kind = 'normal';
    const o = specialOdds(level), x = Math.random();
    if (x < o.gold) kind = 'gold';
    else if (x < o.gold + o.bomb) kind = 'bomb';
    else if (x < o.gold + o.bomb + o.cracked) kind = 'cracked';
    const tiles = all();
    if (kind === 'bomb' && tiles.filter((t) => t.kind === 'bomb').length >= 2) kind = 'normal';
    if (kind === 'cracked' && tiles.filter((t) => t.kind === 'cracked').length >= 3) kind = 'normal';
    let ch = bag.draw(letters());
    for (let i = 0; i < 4 && kind !== 'normal' && valueOf(lang, ch) >= RARE; i++) ch = bag.draw(letters());
    const weights = cols.map((col) => Math.pow(1 + ROWS - col.length, 1.3));
    let w = Math.random() * weights.reduce((a, b) => a + b, 0);
    let col = 0;
    for (; col < COLS - 1; col++) if ((w -= weights[col]) <= 0) break;
    next = { ch, kind, col };
    nv.bg.setTexture(tileKey(kind));
    nv.label.setText(ch).setColor(INK[kind]);
    scene.tweens.killTweensOf(nv.box);
    nv.box.setScale(0.3).setAlpha(0).setVisible(true);
    scene.tweens.add({ targets: nv.box, x: cellX(g, col), duration: 1, delay: 220 });
    scene.tweens.add({ targets: nv.box, scale: 1, alpha: 1, duration: 260, delay: 240, ease: 'Back.easeOut' });
    const side = col <= COLS / 2 ? 1 : -1;
    nv.alert.setVisible(cols[col].length >= ROWS).setOrigin(side > 0 ? 0 : 1, 0.5).setX(side * 50);
  };

  const land = (tl: DTile): void => {
    if (tl.dead || !tl.box.active) return;
    scene.tweens.add({
      targets: tl.box, scaleY: 0.84, scaleX: 1.12, y: tl.box.y + 4, duration: 70, yoyo: true, ease: 'Quad.easeOut',
      onComplete: () => { if (tl.box.active) tl.box.setScale(1); },
    });
  };

  /** A board part way through a round: columns three to six tiles high, a gold tile, a bomb. */
  const fill = (): void => {
    const myGen = ++gen;
    for (const t of all()) kill(t.box);
    cols = Array.from({ length: COLS }, () => []);
    bag = new LetterBag(lang);
    level = Phaser.Math.Between(2, 4);
    levelWords = Phaser.Math.Between(0, 2);
    let best: string[][] = [], bestN = -1;
    for (let i = 0; i < 12; i++) {
      const b = new LetterBag(lang), flat: string[] = [], lt: string[][] = [], gr: (string | null)[][] = [];
      for (let c = 0; c < COLS; c++) {
        const h = Phaser.Math.Between(3, 6);
        lt.push([]); gr.push(Array(ROWS).fill(null));
        for (let k = 0; k < h; k++) { const ch = b.draw(flat); flat.push(ch); lt[c].push(ch); gr[c][ROWS - 1 - k] = ch; }
      }
      const n = findWords(gr, dict, 40).length;
      if (n > bestN) { best = lt; bestN = n; }
      if (n >= 14) break;
    }
    const gold = [Phaser.Math.Between(0, COLS - 1), 0];
    const bomb = [Phaser.Math.Between(0, COLS - 1), 1];
    best.forEach((col, c) => col.forEach((ch, k) => {
      const r = ROWS - 1 - k;
      const kind: Kind = c === gold[0] && k === gold[1] ? 'gold' : c === bomb[0] && k === bomb[1] ? 'bomb' : 'normal';
      const tl = make(ch, kind, c, r);
      cols[c].push(tl);
      tl.box.setY(cellY(g, r) - 150 - k * 40).setScale(0.9);
      scene.tweens.add({
        targets: tl.box, y: cellY(g, r), scale: 1, duration: 300, delay: 40 + k * 70 + c * 22, ease: 'Quad.easeIn',
        onComplete: () => land(tl),
      });
    }));
    over = false; busy = false; chain = []; lineG.clear();
    dropT = 0; thinkT = 1.4;
    for (const gl of glows) { scene.tweens.killTweensOf(gl); gl.setAlpha(0); }
    nv.box.setVisible(true);
    pickNext();
    // the first frame already looks like a round: skip the rain-in when the menu opens
    if (myGen === 1) for (const t of all()) { scene.tweens.killTweensOf(t.box); t.box.setY(cellY(g, t.r)).setScale(1); }
  };

  const drop = (): void => {
    const { ch, kind, col } = next;
    if (cols[col].length >= ROWS) { boardFull(col); return; }
    const r = ROWS - 1 - cols[col].length;
    const tl = make(ch, kind, col, r);
    cols[col].push(tl);
    tl.box.setPosition(cellX(g, col), g.LANE_Y).setScale(0.65);
    scene.tweens.add({ targets: tl.box, y: cellY(g, r), scale: 1, duration: 160 + (r + 1) * 40, ease: 'Quad.easeIn', onComplete: () => land(tl) });
    pickNext();
  };

  /** A column overflowed: the board greys out, then a fresh one rains in. */
  const boardFull = (col: number): void => {
    over = true;
    chain = []; lineG.clear();
    nv.box.setVisible(false);
    glows[col].setAlpha(1);
    scene.tweens.add({ targets: glows[col], alpha: 0.4, duration: 220, yoyo: true, repeat: 5 });
    const myGen = gen;
    for (const x of all()) {
      scene.time.delayedCall(250 + Math.abs(x.c - col) * 70 + x.r * 20, () => {
        if (gen !== myGen || !x.box.active) return;
        x.bg.setTint(0x8a8fa3);
      });
    }
    scene.time.delayedCall(2200, () => {
      if (gen !== myGen || !alive) return;
      for (const x of all()) scene.tweens.add({ targets: x.box, alpha: 0, y: x.box.y + 40, duration: 380, ease: 'Quad.easeIn' });
    });
    scene.time.delayedCall(2700, () => { if (gen === myGen && alive) fill(); });
  };

  /** The bot's pick: a real word from the list, worth the most where the columns stand tallest. */
  const choose = (): Found | null => {
    const found = findWords(grid(), dict, 160);
    if (!found.length) return null;
    const worth = (f: Found): number => {
      let v = 0, height = 0, extra = 0;
      for (const [c, r] of f.path) {
        const tl = tileAt(c, r)!;
        v += valueOf(lang, tl.ch);
        height += cols[c].length;
        if (tl.kind !== 'normal') extra += 4;
        for (const n of neighbours(tl)) if (n.kind === 'stone') extra += 3;
      }
      return v * lengthMultiplier(f.word.length) + height * 0.6 + extra + Math.random() * 4;
    };
    found.sort((a, b) => worth(b) - worth(a));
    return found[Math.floor(Math.random() * Math.min(3, found.length))];
  };

  /** Spells the word tile by tile, then pops it. */
  const spell = (f: Found): void => {
    busy = true;
    const myGen = gen;
    const tiles = f.path.map(([c, r]) => tileAt(c, r)!);
    chain = [];
    tiles.forEach((tl, i) => {
      scene.time.delayedCall(160 + i * 210, () => {
        if (gen !== myGen || over || tl.dead || !tl.box.active) return;
        chain.push(tl);
        paint(tl, true);
        scene.tweens.add({ targets: tl.box, scale: 1.07, duration: 110, ease: 'Back.easeOut' });
      });
    });
    scene.time.delayedCall(160 + tiles.length * 210 + 380, () => {
      if (gen !== myGen || over) return;
      // the board may have changed under the word (a cracked tile hardened): then just let go
      if (tiles.some((t) => t.dead || t.kind === 'stone' || !t.box.active)) {
        for (const t of chain) if (t.box.active && !t.dead) { paint(t); t.box.setScale(1); }
        chain = []; lineG.clear(); busy = false;
        return;
      }
      pop(f.word, tiles);
    });
  };

  /** The game's clearing: the word, stones next to it and what its bombs blow up. */
  const pop = (word: string, tiles: DTile[]): void => {
    const gone = new Set<DTile>(tiles);
    const stones = new Set<DTile>();
    for (const tl of tiles) neighbours(tl).forEach((n) => { if (n.kind === 'stone') stones.add(n); });
    stones.forEach((s) => gone.add(s));
    const blasts: { bomb: DTile; hit: DTile[] }[] = [];
    const queue = tiles.filter((x) => x.kind === 'bomb');
    const blown = new Set<DTile>(queue);
    while (queue.length) {
      const b = queue.shift()!;
      const hit = neighbours(b).filter((n) => !gone.has(n));
      hit.forEach((n) => { gone.add(n); if (n.kind === 'bomb' && !blown.has(n)) { blown.add(n); queue.push(n); } });
      blasts.push({ bomb: b, hit });
    }
    chain = []; lineG.clear();
    for (const tl of gone) tl.dead = true;
    for (let c = 0; c < COLS; c++) {
      cols[c] = cols[c].filter((x) => !x.dead);
      cols[c].forEach((x, k) => { x.r = ROWS - 1 - k; });
    }
    const gold = tiles.some((x) => x.kind === 'gold');
    const tint = gold ? [0xffd23f, 0xffffff, 0xffb000] : [0xff8a3d, 0xffffff, 0xffd6a5];
    tiles.forEach((tl, i) => {
      scene.tweens.killTweensOf(tl.box);
      tl.bg.setTexture(gold && tl.kind === 'gold' ? 'lr-t-gold' : 'lr-t-sel');
      scene.tweens.add({
        targets: tl.box, scale: 1.3, duration: 90, delay: i * 45, ease: 'Quad.easeOut',
        onComplete: () => {
          if (!tl.box.active) return;
          sparks(tl.box.x, tl.box.y, tint, 8, 220);
          scene.tweens.add({ targets: tl.box, scale: 0, alpha: 0, angle: Phaser.Math.Between(-30, 30), duration: 160, ease: 'Back.easeIn', onComplete: () => tl.box.destroy() });
        },
      });
    });
    const popEnd = tiles.length * 45 + 120;
    const myGen = gen;
    stones.forEach((s) => scene.time.delayedCall(popEnd - 60, () => {
      if (gen !== myGen || !s.box.active) return;
      sparks(s.box.x, s.box.y, [0x9aa1b0, 0xd0d4dc], 10, 200);
      scene.tweens.killTweensOf(s.box);
      scene.tweens.add({ targets: s.box, scale: 0.2, alpha: 0, y: s.box.y + 30, angle: 40, duration: 260, onComplete: () => s.box.destroy() });
    }));
    blasts.forEach(({ bomb, hit }, i) => scene.time.delayedCall(popEnd + i * 160, () => {
      if (gen !== myGen) return;
      const bx = bomb.box.active ? bomb.box.x : cellX(g, bomb.c), by = bomb.box.active ? bomb.box.y : cellY(g, bomb.r);
      sparks(bx, by, [0xffd23f, 0xff7a2f, 0xff4d6d, 0xffffff], 22, 360);
      const ring = scene.add.circle(bx, by, 20 * g.K).setStrokeStyle(10 * g.K, 0xffc061, 1).setDepth(D + 30);
      scene.tweens.add({ targets: ring, scale: 7, alpha: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
      for (const n of hit) {
        if (!n.box.active) continue;
        scene.tweens.killTweensOf(n.box);
        const dx = n.box.x - bx, dy = n.box.y - by;
        scene.tweens.add({
          targets: n.box, x: n.box.x + dx * 0.6, y: n.box.y + dy * 0.6, angle: Phaser.Math.Between(-90, 90), scale: 0.2, alpha: 0,
          duration: 320, ease: 'Quad.easeOut', onComplete: () => n.box.destroy(),
        });
      }
    }));
    // the word itself rises over the board and fades
    const mid = tiles[Math.floor(tiles.length / 2)];
    const label = txt(scene, Phaser.Math.Clamp(mid.box.x, g.BX + 90, g.BX + COLS * g.CELL - 90), mid.box.y - 30 * g.K, word, {
      title: true, size: Math.round(52 * Math.max(0.8, g.K)), color: gold ? '#ffd23f' : '#ffffff',
    }).setDepth(D + 40).setScale(0.5);
    scene.tweens.add({ targets: label, scale: 1, duration: 220, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: label, y: label.y - 90, alpha: 0, delay: 650, duration: 600, onComplete: () => label.destroy() });

    const settle = popEnd + (blasts.length ? 160 * blasts.length + 120 : 0);
    scene.time.delayedCall(settle, () => {
      if (gen !== myGen || over) return;
      for (let c = 0; c < COLS; c++) {
        cols[c].forEach((tl, k) => {
          const y = cellY(g, tl.r);
          if (!tl.box.active || Math.abs(tl.box.y - y) < 1) return;
          const rows = Math.max(0, (y - tl.box.y) / g.CELL);
          scene.tweens.killTweensOf(tl.box);
          scene.tweens.add({ targets: tl.box, y, scale: 1, alpha: 1, angle: 0, duration: 260 + rows * 50, delay: k * 18, ease: 'Bounce.easeOut' });
        });
      }
      busy = false;
      thinkT = 0.5 + Math.random() * 1.2;
      // a few words a level, then the rain speeds up (up to the game's level 9, where boards fill)
      if (++levelWords >= wordsToNext(level)) { levelWords = 0; level = Math.min(9, level + 1); }
    });
  };

  const update = (time: number, delta: number): void => {
    if (!alive) return;
    const dt = Math.min(0.05, delta / 1000);
    // the line through the word being spelled
    lineG.clear();
    if (chain.length > 1) {
      lineG.lineStyle(12 * g.K, 0xffffff, 0.5).beginPath();
      lineG.moveTo(chain[0].box.x, chain[0].box.y);
      for (const tl of chain.slice(1)) lineG.lineTo(tl.box.x, tl.box.y);
      lineG.strokePath();
    }
    if (over) return;
    // cracked tiles count down and harden into stone
    for (const tl of all()) {
      if (tl.kind !== 'cracked' || tl.dead) continue;
      tl.life -= dt;
      if (tl.life <= 0) {
        tl.kind = 'stone';
        if (!chain.includes(tl)) paint(tl);
        tl.box.setAngle(0);
      } else {
        const f = Phaser.Math.Clamp(tl.life / tl.lifeMax, 0, 1);
        const x = -86 / 2 + 17, y = -86 / 2 + 17, R = 10;
        tl.timer.clear().fillStyle(0x3b2412, 0.55).fillCircle(x, y, R + 3)
          .fillStyle(f > 0.5 ? 0xffd23f : f > 0.25 ? 0xff9a3d : 0xff4d6d, 1).slice(x, y, R, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2, false).fillPath();
        tl.box.setAngle(tl.life < 4 ? Math.sin(time * 0.03) * 5 : 0);
      }
    }
    // column danger glow
    for (let c = 0; c < COLS; c++) {
      const h = cols[c].length;
      let a = 0;
      if (h >= ROWS) a = 0.55 + 0.3 * Math.sin(time * 0.012);
      else if (h === ROWS - 1) a = 0.32 + 0.14 * Math.sin(time * 0.008);
      else if (h === ROWS - 2) a = 0.14 + 0.06 * Math.sin(time * 0.005);
      if (c === next.col && h >= ROWS - 1) a = Math.min(1, a + 0.2);
      glows[c].setAlpha(a);
    }
    // the rain, on the Play scene's clock
    const interval = dropInterval(level) * (all().length < SPARSE ? 0.45 : 1);
    dropT += dt;
    const full = cols[next.col].length >= ROWS;
    drawNextRing(nv.ring, Phaser.Math.Clamp(dropT / interval, 0, 1), full);
    if (full) nv.bg.setTint(Math.sin(time * 0.02) > 0 ? 0xff8095 : 0xffffff); else nv.bg.clearTint();
    if (dropT >= interval) { dropT = 0; drop(); if (over) return; }
    // the bot
    if (!busy) {
      thinkT -= dt;
      if (thinkT <= 0) {
        const f = choose();
        if (f) spell(f); else thinkT = 0.8;
      }
    }
  };

  fill();
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    alive = false;
    gen++;
    scene.events.off(Phaser.Scenes.Events.UPDATE, update);
  });
}
