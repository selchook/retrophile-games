// Clover Farm 2.0: the farm kept in the browser (core storage, one key, versioned). A save that is
// missing, from another version or broken starts a new farm; a save from an older map or with
// missing fields is repaired field by field, so a bad value never stops the game.
import { storage } from '@core';
import { newFarm, type FarmState, type PlotS, type TreeS, type AnimalS, type BuildingS, type Order } from './sim';
import { CROP_IDS, TREE_IDS, ANIMAL_KINDS, BUILDING_KINDS, DECOR_KINDS, ITEM_IDS, BUILDINGS, DUCK, OFFLINE_CAP, type ItemId } from './defs';
import { decodePaths } from './paths';
import { GOALS, GOAL_SLOTS, type Goal } from './goals';
import { PLOTS, TREE_SLOTS, LOTS, DECOR_SLOTS, PENS, PARCELS } from './layout';

export const SAVE_KEY = 'clover-farm:farm';
const VERSION = 2;

interface Stored { v: number; savedAt: number; farm: FarmState }

const num = (v: unknown, d: number, lo = -Infinity, hi = Infinity): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | null => (typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/** A farm read back from storage, repaired; null when there is none worth keeping. */
export function repair(raw: unknown): FarmState | null {
  const r = obj(raw);
  if (r.v !== VERSION) return null;
  const f = newFarm();
  f.day = Math.floor(num(r.day, 1, 1));
  f.coins = Math.floor(num(r.coins, f.coins, 0));
  f.earned = Math.floor(num(r.earned, 0, 0));
  f.assets = Math.floor(num(r.assets, 0, 0));
  f.level = Math.floor(num(r.level, 1, 1, 9999));
  f.xp = Math.floor(num(r.xp, 0, 0));
  f.owned = PARCELS.map((_, i) => arr(r.owned)[i] === true);
  f.plotsOpen = Math.floor(num(r.plotsOpen, f.plotsOpen, f.plotsOpen, 12));
  f.plots = PLOTS.map((_, i): PlotS => {
    const p = obj(arr(r.plots)[i]);
    const crop = oneOf(p.crop, CROP_IDS);
    return { crop, grow: crop ? num(p.grow, 0, 0, 1) : 0, fert: !!crop && p.fert === true, nibble: 0 };
  });
  f.trees = TREE_SLOTS.map((_, i): TreeS => {
    const p = obj(arr(r.trees)[i]);
    const kind = oneOf(p.kind, TREE_IDS);
    return { kind, grow: kind ? num(p.grow, 0, 0, 1) : 0, fruit: kind ? num(p.fruit, 0, 0, 1) : 0 };
  });
  let maxId = 0;
  f.animals = arr(r.animals).flatMap((v): AnimalS[] => {
    const a = obj(v);
    const kind = oneOf(a.kind, ANIMAL_KINDS);
    if (!kind) return [];
    const pen = Math.floor(num(a.pen, kind === 'chicken' ? -1 : 0, -1, PENS.length - 1));
    if ((kind === 'chicken') !== (pen === -1)) return [];
    const id = Math.floor(num(a.id, 0, 0));
    maxId = Math.max(maxId, id);
    return [{ id, kind, pen, prod: num(a.prod, 0, 0, 1), ready: a.ready === true, coat: num(a.coat, 0, 0, 1) }];
  });
  // unique ids (a hand-edited save could repeat one)
  const seen = new Set<number>();
  for (const a of f.animals) { if (seen.has(a.id)) a.id = ++maxId; seen.add(a.id); }
  f.penFood = PENS.map((_, i) => num(arr(r.penFood)[i], 0, 0, 12));
  f.coopFood = num(r.coopFood, 0, 0, 12);
  f.buildings = LOTS.map((_, i): BuildingS | null => {
    const v = arr(r.buildings)[i];
    if (!v) return null;
    const b = obj(v);
    const kind = oneOf(b.kind, BUILDING_KINDS);
    if (!kind) return null;
    const ids = BUILDINGS[kind].recipes.map((q) => q.id);
    const outs = BUILDINGS[kind].recipes.map((q) => q.out);
    return {
      kind, lv: Math.floor(num(b.lv, 1, 1, 999)),
      queue: arr(b.queue).flatMap((q) => { const o = obj(q); const id = oneOf(o.r, ids); return id ? [{ r: id, t: num(o.t, 1, 0, 3600) }] : []; }).slice(0, 8),
      done: arr(b.done).flatMap((d) => { const g = oneOf(d, outs); return g ? [g] : []; }).slice(0, 99),
    };
  });
  f.decor = DECOR_SLOTS.map((_, i) => oneOf(arr(r.decor)[i], DECOR_KINDS));
  // saves from before the pond's ducks have none
  f.ducks = Math.floor(num(r.ducks, 0, 0, DUCK.max));
  // saves from before the paths could change keep the first ones (as does a broken bitset)
  f.paths = decodePaths(r.paths) ? (r.paths as string) : null;
  const st = obj(r.store);
  for (const it of ITEM_IDS) { const n = Math.floor(num(st[it], 0, 0, 99999)); if (n > 0) f.store[it as ItemId] = n; }
  f.orders = arr(r.orders).flatMap((v): Order[] => {
    const o = obj(v);
    const lines = arr(o.lines).flatMap((l) => { const q = obj(l); const item = oneOf(q.item, ITEM_IDS); return item ? [{ item, qty: Math.floor(num(q.qty, 1, 1, 99)) }] : []; });
    if (!lines.length) return [];
    const max = num(o.max, 300, 30, 3600);
    return [{ id: Math.floor(num(o.id, 0, 0)), lines, reward: Math.floor(num(o.reward, 10, 1)), xp: Math.floor(num(o.xp, 5, 0)), time: num(o.time, max, 1, max), max, cart: o.cart === true }];
  }).slice(0, 8);
  const up = obj(r.up);
  f.up = { plots: Math.floor(num(up.plots, 0, 0, 3)), barn: Math.floor(num(up.barn, 0, 0, 999)), coop: Math.floor(num(up.coop, 0, 0, 4)), boots: Math.floor(num(up.boots, 0, 0, 5)) };
  f.seed = oneOf(r.seed, CROP_IDS) ?? 'wheat';
  f.tree = oneOf(r.tree, TREE_IDS) ?? 'apple';
  f.nextId = Math.max(Math.floor(num(r.nextId, 1, 1)), maxId + 1, ...f.orders.map((o) => o.id + 1));
  f.orderGap = num(r.orderGap, 2, 0, 60);
  f.cartT = num(r.cartT, 240, 0, 9999);
  f.played = num(r.played, 0, 0);
  const tot = obj(r.totals);
  for (const k of Object.keys(f.totals) as (keyof FarmState['totals'])[]) f.totals[k] = Math.floor(num(tot[k], 0, 0));
  // the goals' tallies and board (saves from before the goals start with none)
  const cnt = obj(r.count);
  f.count = {};
  for (const k of Object.keys(cnt).slice(0, 200)) if (/^[a-z:]{1,40}$/.test(k)) f.count[k] = Math.floor(num(cnt[k], 0, 0));
  const g = obj(r.goals);
  f.goals = {
    next: Math.floor(num(g.next, 0, 0, GOALS.length)), made: Math.floor(num(g.made, 0, 0)), claimed: Math.floor(num(g.claimed, 0, 0)),
    active: (Array.isArray(g.active) ? g.active : []).flatMap((x): Goal[] => {
      const q = obj(x);
      if (typeof q.id !== 'string' || typeof q.key !== 'string' || !/^[a-z0-9:]{1,40}$/.test(q.key)) return [];
      return [{ id: q.id.slice(0, 20), key: q.key, n: Math.floor(num(q.n, 1, 1, 999)), base: Math.floor(num(q.base, 0, 0)), coins: Math.floor(num(q.coins, 0, 0, 9999)), xp: Math.floor(num(q.xp, 0, 0, 999)) }];
    }).slice(0, GOAL_SLOTS),
  };
  return f;
}

/** The saved farm and how many seconds it was closed (capped for the offline progress). */
export function loadFarm(): { farm: FarmState; away: number } | null {
  const raw = storage.get<Stored | null>(SAVE_KEY, null);
  if (!raw || typeof raw !== 'object' || raw.v !== VERSION) return null;
  const farm = repair(raw.farm);
  if (!farm) return null;
  const away = Math.max(0, Math.min(OFFLINE_CAP, (Date.now() - num(raw.savedAt, Date.now())) / 1000));
  return { farm, away };
}

export function saveFarm(farm: FarmState): void {
  storage.set(SAVE_KEY, { v: VERSION, savedAt: Date.now(), farm } satisfies Stored);
}

export function hasFarm(): boolean {
  const raw = storage.get<Stored | null>(SAVE_KEY, null);
  return !!raw && raw.v === VERSION;
}

export function clearFarm(): void {
  storage.set(SAVE_KEY, null);
}
