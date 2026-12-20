// The result screen's three jingles (owner request 2026-12): a victory fanfare when a round is won,
// a shorter "new best" sting when a lost run still set a record, and "The Lick" when the game is
// over. They used to be three Kenney 8-bit blips under a second long that sounded alike, and the
// record sting played on won runs too, so a win and a loss sounded the same.
//
// Every game picks a family that suits its theme (`jingles` in its definition); without one the
// family follows the genres. All of them are CC0 from OpenGameArt (`public/assets/oga/victory-jingles`,
// recorded in docs/assets/LICENSES.md), loudness-matched and trimmed to at most 5.6 s. Boot loads
// only the game's own three under the keys `jingle-win`, `jingle-best` and `jingle-over`.
import type Phaser from 'phaser';
import { loadAudio } from './assets';

const DIR = 'oga/victory-jingles/';

/** Each family's victory (`win`) and record (`best`) jingle; every family ends with The Lick. */
export const JINGLE_FAMILIES = {
  /** RPGs, dungeons, castles, fantasy: a heavy brass fanfare, the record on strings. */
  epic: { win: 'heavy-fanfare', best: 'win-strings' },
  /** Adventure, pirates, exploration, building: an orchestral victory, the record on brass. */
  adventure: { win: 'victory-orchestra', best: 'win-brass' },
  /** Ball sports and contests: a trumpet fanfare, the record on brass. */
  sports: { win: 'trumpet-fanfare', best: 'win-brass' },
  /** Racing, action, arcade energy: the big fanfare burst, the record shimmering. */
  action: { win: 'hyper-fanfare', best: 'win-fantasia' },
  /** Space, neon and sci-fi: the shimmering win jingle, the record on brass. */
  neon: { win: 'win-fantasia', best: 'win-brass' },
  /** Board and card classics: strings for the match, piano for a record. */
  board: { win: 'win-strings', best: 'win-piano' },
  /** Puzzles and word games: piano for the solve, the record shimmering. */
  puzzle: { win: 'win-piano', best: 'win-fantasia' },
  /** Cartoon and casual: a cheerful brass jingle, the record shimmering. */
  casual: { win: 'win-brass', best: 'win-fantasia' },
  /** The retro genre: an NES-style glorious fanfare, the record a short NES victory. */
  retro: { win: 'glorious-nes', best: 'victory-nes' },
} as const;

export type JingleFamily = keyof typeof JINGLE_FAMILIES;

/** The game-over jingle: "The Lick", short and wry, for every family. */
export const OVER_JINGLE = 'the-lick';

/** The family a game uses: its own choice, else one picked from its genres. */
export function jingleFamily(chosen: JingleFamily | undefined, genres: readonly string[], style: 'retro' | 'modern'): JingleFamily {
  if (chosen) return chosen;
  if (style === 'retro' || genres.includes('retro')) return 'retro';
  if (genres.includes('sports')) return 'sports';
  // board and card classics (strategy first: backgammon, reversi, mangala; or cards: okey, solitaire)
  if (genres[0] === 'strategy' || genres.includes('card')) return 'board';
  if (genres.includes('word') || genres.includes('puzzle')) return 'puzzle';
  if (genres.includes('action')) return 'action';
  return 'casual';
}

/** Loads the family's three jingles under `jingle-win`, `jingle-best` and `jingle-over` (Boot). */
export function loadJingles(load: Phaser.Loader.LoaderPlugin, family: JingleFamily): void {
  const f = JINGLE_FAMILIES[family];
  loadAudio(load, 'jingle-win', DIR + f.win);
  loadAudio(load, 'jingle-best', DIR + f.best);
  loadAudio(load, 'jingle-over', DIR + OVER_JINGLE);
}

export const JINGLE_KEYS = ['jingle-win', 'jingle-best', 'jingle-over'] as const;

/** Which jingle a result plays: a win always the victory, a lost run with a new best the record sting, else The Lick. */
export function resultJingle(win: boolean, newBest: boolean): (typeof JINGLE_KEYS)[number] {
  return win ? 'jingle-win' : newBest ? 'jingle-best' : 'jingle-over';
}
