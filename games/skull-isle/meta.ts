// Skull Isle: what lasts between runs, in the core storage. Doubloons (earned by every run) buy the
// nodes of the treasure map (upgrades.ts NODES) and Captain Barbarossa; Doubloons and Black Pearls
// buy the armoury's ranks (1.4); the chosen hero, the tutorial and the first-run hints are
// remembered too.
import { storage } from '@core';
import { HERO_IDS, type HeroId } from './defs';
import { NODE, ALL_NODES, BARBAROSSA_COST, TRACK_IDS, MAX_RANK, RANK_COST, type NodeId, type TrackId, type Ranks } from './upgrades';

const KEY = 'skull-isle:meta';

export interface Meta {
  doubloons: number;
  nodes: NodeId[];
  heroes: HeroId[];
  hero: HeroId;
  runs: number;
  /** Most islands cleared in one run. */
  bestIslands: number;
  krakenDown: boolean;
  tutorial: boolean;
  hints: string[];
  /** Voyages sailed and hidden islets plundered, over all runs (1.1; missing in older saves). */
  voyages: number;
  islets: number;
  /** Black Pearls (the armoury's rare currency) and the ranks bought (1.4; missing in older saves). */
  pearls: number;
  ranks: Ranks;
}

/** The four heroes everyone starts with; Barbarossa is unlocked later. */
export const STARTERS: HeroId[] = ['anne', 'henry', 'mako', 'sharky'];

export function cleanMeta(m: Partial<Meta>): Meta {
  const heroes = [...new Set([...STARTERS, ...(m.heroes ?? []).filter((h) => HERO_IDS.includes(h))])];
  const hero = m.hero && heroes.includes(m.hero) ? m.hero : 'anne';
  return {
    doubloons: Math.max(0, Math.floor(Number(m.doubloons) || 0)),
    nodes: [...new Set((m.nodes ?? []).filter((n) => ALL_NODES.includes(n)))],
    heroes,
    hero,
    runs: Math.max(0, Number(m.runs) || 0),
    bestIslands: Math.max(0, Number(m.bestIslands) || 0),
    krakenDown: !!m.krakenDown,
    tutorial: !!m.tutorial,
    hints: Array.isArray(m.hints) ? m.hints.filter((h) => typeof h === 'string') : [],
    voyages: Math.max(0, Math.floor(Number(m.voyages) || 0)),
    islets: Math.max(0, Math.floor(Number(m.islets) || 0)),
    pearls: Math.max(0, Math.floor(Number(m.pearls) || 0)),
    ranks: Object.fromEntries(TRACK_IDS.map((id) => [id, Math.max(0, Math.min(MAX_RANK, Math.floor(Number(m.ranks?.[id]) || 0)))]).filter(([, n]) => (n as number) > 0)) as Ranks,
  };
}

export function loadMeta(): Meta { return cleanMeta(storage.get<Partial<Meta>>(KEY, {})); }
export function saveMeta(m: Meta): void { storage.set(KEY, m); }

/** 'owned', 'open' (affordable), 'poor' (not enough doubloons) or 'locked' (needs the node above). */
export function nodeState(m: Meta, id: NodeId): 'owned' | 'open' | 'poor' | 'locked' {
  if (m.nodes.includes(id)) return 'owned';
  const req = NODE[id].req;
  if (req && !m.nodes.includes(req)) return 'locked';
  return m.doubloons >= NODE[id].cost ? 'open' : 'poor';
}

export function buyNode(m: Meta, id: NodeId): boolean {
  if (nodeState(m, id) !== 'open') return false;
  m.doubloons -= NODE[id].cost;
  m.nodes.push(id);
  return true;
}

/** A move's next rank: 'max', 'open' (affordable) or 'poor'. */
export function rankState(m: Meta, id: TrackId): 'max' | 'open' | 'poor' {
  const r = m.ranks[id] ?? 0;
  if (r >= MAX_RANK) return 'max';
  const c = RANK_COST[r];
  return m.doubloons >= c.doubloons && m.pearls >= c.pearls ? 'open' : 'poor';
}

export function buyRank(m: Meta, id: TrackId): boolean {
  if (rankState(m, id) !== 'open') return false;
  const r = m.ranks[id] ?? 0, c = RANK_COST[r];
  m.doubloons -= c.doubloons;
  m.pearls -= c.pearls;
  m.ranks[id] = r + 1;
  return true;
}

export function buyBarbarossa(m: Meta): boolean {
  if (m.heroes.includes('barbarossa') || m.doubloons < BARBAROSSA_COST) return false;
  m.doubloons -= BARBAROSSA_COST;
  m.heroes.push('barbarossa');
  return true;
}

/** Banks a finished run: Doubloons, the record, the Kraken (which frees Barbarossa). */
export function bankRun(m: Meta, o: { doubloons: number; islands: number; kraken: boolean; voyages?: number; islets?: number; pearls?: number }): { freedBarbarossa: boolean } {
  m.doubloons += o.doubloons;
  m.pearls += o.pearls ?? 0;
  m.runs++;
  m.voyages += o.voyages ?? 0;
  m.islets += o.islets ?? 0;
  m.bestIslands = Math.max(m.bestIslands, o.islands);
  let freed = false;
  if (o.kraken) {
    m.krakenDown = true;
    if (!m.heroes.includes('barbarossa')) { m.heroes.push('barbarossa'); freed = true; }
  }
  return { freedBarbarossa: freed };
}
