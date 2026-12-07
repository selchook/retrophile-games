// Wall Race (solo vs the computer): a round ends in games/wall-race/PlayScene.ts finish() ->
// endGame (win when the player's pawn reached its goal edge, a gentle loss when a computer's did)
// or finishDraw() -> endGame (the 400-move limit, a loss with draw: true). Each case stages a
// position one move before the end (the game's own stage() test hook) and lets the game play it:
// the player's move is a real key press (Enter confirms the square the cursor starts on, the
// shortest path's next step), a computer's move comes from its own search.
// Squares are numbered y * 9 + x; seat 0 starts bottom (goal y = 0), seat 1 left (goal x = 8),
// seat 2 top (goal y = 8), seat 3 right (goal x = 0).
const stage = (snap) => async (t) => {
  await t.until((p) => p.phase === 'human' || p.phase === 'cpu', null, 60000);
  await t.play((p, s) => p.stage(s), snap);
};
const humanEnter = async (t) => {
  await t.until((p) => p.phase === 'human' && p.cursor !== null, null, 30000);
  await t.wait(300);
  await t.key('Enter');
};

const duel = (pos, turn, ply, placed = []) => ({ sides: [0, 2], pos, walls: [6, 5], turn, ply, winner: -1, placed, trail: [[], []] });
const four = (pos, turn) => ({ sides: [0, 1, 2, 3], pos, walls: [3, 2, 4, 3], turn, ply: 30, winner: -1, placed: [116, 102, 187, 199], trail: [[], [], [], []] });

/** Four players: back to the menu, the PLAYERS switch's 4 key, then PLAY (a fresh browser starts on 2). */
const toFour = async (t) => {
  await t.play((p) => p.scene.start('Menu'));
  await t.page.waitForFunction(() => window.__ayvago.game.scene.isActive('Menu'), null, { timeout: 30000 });
  await t.wait(800);
  await t.key('Digit4');
  await t.wait(400);
  await t.key('Enter');
  await t.page.waitForFunction(() => window.__ayvago.game.scene.isActive('Play'), null, { timeout: 30000 });
  await t.until((p) => p.players === 4 && p.view?.pawns?.length === 4, null, 30000);
};

export default {
  cases: [
    {
      id: 'win',
      expect: 'win',
      note: 'Two players: the player\'s pawn steps onto its goal edge (finish -> endGame win).',
      run: async (t) => {
        await stage(duel([13, 40], 0, 22, [116, 102, 187, 199]))(t);
        await humanEnter(t);
      },
    },
    {
      id: 'lose',
      expect: 'lose',
      note: 'Two players: the computer\'s pawn reaches its goal edge first (finish -> endGame, a gentle loss).',
      run: async (t) => {
        await stage(duel([58, 67], 1, 23, [116, 102, 187, 199]))(t);
      },
    },
    {
      id: 'draw',
      expect: 'lose',
      note: 'The 400-move limit: nobody reached a goal (finishDraw -> endGame draw, not a win).',
      run: async (t) => {
        await stage(duel([40, 31], 0, 399))(t);
        await humanEnter(t);
      },
    },
    {
      id: 'win4',
      expect: 'win',
      note: 'Four players: the player reaches the far edge before the three computers (finish -> endGame win).',
      run: async (t) => {
        await toFour(t);
        await stage(four([11, 37, 24, 43], 0))(t);
        await humanEnter(t);
      },
    },
    {
      id: 'lose4',
      expect: 'lose',
      note: 'Four players: a computer (the right seat) reaches the left edge (finish -> endGame, a gentle loss).',
      run: async (t) => {
        await toFour(t);
        await stage(four([58, 37, 24, 55], 3))(t);
      },
    },
  ],
};
