// Skate Street: a course as the simulation sees it. The section rows (sections.ts) become features
// (rails, ledges, ramps, cars, slow riders ...), stickers and coach markers at metres along the
// street. A tour course is built once from its list of sections; the endless street grows section
// by section ahead of the rider (a seeded pick by tier, the tier rising with the distance).
import { SECTIONS } from './sections';
import { COURSES, ENDLESS_TIERS, ENDLESS_DISTRICT_M, DISTRICT_ORDER, GAP_ROWS, LEAD_ROWS, LANES, ROW, K, type DistrictId } from './defs';

export type FeatKind = 'rail' | 'high' | 'ledge' | 'bench' | 'pallet' | 'fence' | 'steps' | 'pad' | 'kicker' | 'quarter' | 'deck' | 'car' | 'skater' | 'scooter';

export interface Feature {
  id: number;
  kind: FeatKind;
  lane: number;
  x: number;
  /** Where it starts and ends along the street (m). */
  d0: number;
  d1: number;
  /** Its highest point (m). */
  top: number;
  /** Half its width across the street (m). */
  halfW: number;
  /** A grindable top: which grind it gives. */
  grind: 'rail' | 'high' | 'ledge' | 'bench' | null;
  /** A top the board can land on and roll along. */
  land: boolean;
  /** Ridden up from the ground (ramps, manual pads): its front is no wall. */
  ride: boolean;
  /** Any touch is a bail (cars, other riders). */
  wall: boolean;
  /** A slow rider: the metre it meets the player at, and its own speed (m/s). */
  npc: { at: number; v: number } | null;
  /** Taken off the street after a bail (the respawn clears the way). */
  cleared: boolean;
}

export interface Sticker { id: number; lane: number; x: number; d: number; y: number; taken: boolean }
export interface Hint { d: number; key: string; done: boolean }

const MERGE = new Set(['R', 'H', 'L', 'N', 'U']);
const LOWER: Record<string, string> = { r: 'R', l: 'L', h: 'H', n: 'N' };

/** Heights of the kit's pieces at K (m). */
export const TOPS: Record<FeatKind, number> = {
  rail: 0.25 * K, high: 0.45 * K, ledge: 0.21 * K, bench: 0.25 * K, pallet: 0.16 * K, fence: 0.35 * K, steps: 0.3 * K,
  pad: 0.21 * K, kicker: 0.31 * K, quarter: 0.4 * K, deck: 0.8 * K, car: 0.78 * K, skater: 1.55, scooter: 1.6,
};

/** The board's height on a feature's top at metre d (ramps and stairs rise; the rest is flat). */
export function profile(f: Feature, d: number): number {
  const L = f.d1 - f.d0, k = Math.max(0, Math.min(1, (d - f.d0) / L));
  switch (f.kind) {
    case 'kicker': return f.top * Math.min(1, k / 0.5);
    case 'quarter': { const u = Math.min(1, k / 0.67); return f.top * (1 - Math.sqrt(Math.max(0, 1 - u * u))); }
    case 'pad': {
      const e = 0.17;
      if (k < e) return f.top * (k / e);
      if (k > 1 - e) return f.top * ((1 - k) / e);
      return f.top;
    }
    case 'steps': return k < 0.17 ? f.top / 3 : k < 0.5 ? (f.top * 2) / 3 : f.top;
    default: return f.top;
  }
}

/** The vertical speed a ramp gives at its lip (m/s) at speed v. */
export function launchV(kind: FeatKind, v: number): number {
  return kind === 'quarter' ? 3 + 0.8 * v : 3.5 + 0.55 * v;
}

export class Course {
  features: Feature[] = [];
  stickers: Sticker[] = [];
  hints: Hint[] = [];
  /** The finish line (m); Infinity on the endless street. */
  length = Infinity;
  /** Where the street is built up to (m). */
  built = 0;
  /** The section ids in order (for tests). */
  laid: string[] = [];
  /** Where each laid section starts (m). */
  starts: number[] = [];
  private nextId = 1;
  private seed: number;
  private lastPick = '';

  constructor(readonly course: number, seed = 1) {
    this.seed = (seed >>> 0) || 1;
    this.built = LEAD_ROWS * ROW;
    if (course > 0) {
      const def = COURSES[course - 1];
      for (const id of def.sections) this.lay(id);
      this.length = this.built + ROW;
    } else this.extend(160);
  }

  /** The district at metre d. */
  districtAt(d: number): DistrictId {
    if (this.course > 0) return COURSES[this.course - 1].district;
    return DISTRICT_ORDER[Math.floor(Math.max(0, d) / ENDLESS_DISTRICT_M) % DISTRICT_ORDER.length];
  }

  /** Endless: builds sections until the street reaches metre `d`. */
  extend(d: number): void {
    if (this.course > 0) return;
    while (this.built < d) this.lay(this.pickEndless());
  }

  private rnd(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  private pickEndless(): string {
    const at = this.built;
    const tier = at < 700 ? 0 : at < 1800 ? 1 : 2;
    for (let k = 0; k < 8; k++) {
      // mostly the newest tier, sometimes an easier one for a breather
      const r = this.rnd();
      const t = tier === 0 ? 0 : r < 0.55 ? tier : r < 0.85 ? tier - 1 : 0;
      const pool = ENDLESS_TIERS[t];
      const id = pool[Math.floor(this.rnd() * pool.length)];
      if (id !== this.lastPick) { this.lastPick = id; return id; }
    }
    return 'warm';
  }

  /** Lays one section at the end of the street. */
  private lay(id: string): void {
    const rows = SECTIONS[id];
    if (!rows) throw new Error('unknown section ' + id);
    this.laid.push(id);
    this.starts.push(this.built);
    const street = rows.filter((r) => !r.startsWith('!'));
    let r = 0;
    for (const row of rows) {
      if (row.startsWith('!')) { this.hints.push({ d: this.built + r * ROW, key: row.slice(1), done: false }); continue; }
      r++;
    }
    for (let lane = 0; lane < 3; lane++) {
      let i = 0;
      while (i < street.length) {
        const raw = street[i][lane];
        const sticker = raw === 's' || raw === 'a' || raw === 'u' || raw in LOWER;
        const ch = LOWER[raw] ?? raw;
        const at = this.built + i * ROW;
        if (raw === 's' || raw === 'a' || raw === 'u') {
          this.addSticker(lane, at + ROW / 2, raw === 's' ? 0.75 : raw === 'a' ? 1.75 : 2.9);
          i++;
          continue;
        }
        if (ch === '.') { i++; continue; }
        if (MERGE.has(ch)) {
          let j = i;
          while (j + 1 < street.length && (LOWER[street[j + 1][lane]] ?? street[j + 1][lane]) === ch) j++;
          const f = this.add(ch, lane, at + 0.4, this.built + (j + 1) * ROW - 0.4);
          for (let k = i; k <= j; k++) if (street[k][lane] in LOWER) this.addSticker(lane, this.built + k * ROW + ROW / 2, f.top + 0.8);
          i = j + 1;
          continue;
        }
        this.single(ch, lane, at);
        if (sticker) this.addSticker(lane, at + ROW / 2, 1.75);
        i++;
      }
    }
    this.built += (street.length + GAP_ROWS) * ROW;
    this.features.sort((a, b) => a.d0 - b.d0);
    this.stickers.sort((a, b) => a.d - b.d);
  }

  private single(ch: string, lane: number, at: number): void {
    switch (ch) {
      case 'P': this.add(ch, lane, at + 1.45, at + 2.55); break;
      case 'F': this.add(ch, lane, at + 1.87, at + 2.13); break;
      case 'X': case 'K': case 'Q': this.add(ch, lane, at + 1, at + 1 + K); break;
      case 'B': this.add(ch, lane, at + 0.35, at + 3.65); break;
      case 'C': this.add(ch, lane, at + 0.45, at + 3.55); break;
      case 'T': case 'V': {
        const f = this.add(ch, lane, at + 1.25, at + 2.75);
        f.npc = { at: at + 1.25, v: ch === 'T' ? 6 : 4.5 };
        break;
      }
      default: break;
    }
  }

  private add(ch: string, lane: number, d0: number, d1: number): Feature {
    const kind: FeatKind = ({
      R: 'rail', H: 'high', L: 'ledge', N: 'bench', P: 'pallet', F: 'fence', X: 'steps', B: 'pad', K: 'kicker', Q: 'quarter', U: 'deck', C: 'car', T: 'skater', V: 'scooter',
    } as Record<string, FeatKind>)[ch];
    const halfW = kind === 'rail' || kind === 'high' ? 0.14 : kind === 'ledge' ? 0.56 : kind === 'bench' ? 0.48 : kind === 'pallet' ? 0.55 : kind === 'skater' ? 0.45 : kind === 'scooter' ? 0.4 : 1.08;
    const grind = kind === 'rail' ? 'rail' : kind === 'high' ? 'high' : kind === 'ledge' ? 'ledge' : kind === 'bench' ? 'bench' : null;
    const f: Feature = {
      id: this.nextId++, kind, lane, x: LANES[lane], d0, d1, top: TOPS[kind], halfW, grind,
      land: kind === 'pallet' || kind === 'steps' || kind === 'pad' || kind === 'deck' || kind === 'kicker' || kind === 'quarter',
      ride: kind === 'pad' || kind === 'kicker' || kind === 'quarter',
      wall: kind === 'car' || kind === 'skater' || kind === 'scooter',
      npc: null, cleared: false,
    };
    this.features.push(f);
    return f;
  }

  private addSticker(lane: number, d: number, y: number): void {
    this.stickers.push({ id: this.nextId++, lane, x: LANES[lane], d, y, taken: false });
  }

  /** The section laid at metre d (tests). */
  sectionAt(d: number): string {
    let k = 0;
    while (k + 1 < this.starts.length && this.starts[k + 1] <= d) k++;
    return this.laid[k] ?? '';
  }

  /** How many stickers the course has (tour). */
  get stickerCount(): number { return this.stickers.length; }

  /** Drops what lies well behind the rider (endless streets grow for ever). */
  trim(d: number): boolean {
    if (this.course > 0) return false;
    const cut = d - 60;
    let changed = false;
    if (this.features.length > 200) { this.features = this.features.filter((f) => f.d1 > cut); changed = true; }
    if (this.stickers.length > 200) this.stickers = this.stickers.filter((s) => s.d > cut);
    return changed;
  }
}

/** Where a slow rider is (its back end, m) when the player is at metre p: it rolls up from behind its row and meets the player there. */
export function npcD(f: Feature, p: number, vPlayer: number): number {
  const n = f.npc!;
  const k = n.v / Math.max(1, vPlayer);
  return n.at + (p - n.at) * k;
}
