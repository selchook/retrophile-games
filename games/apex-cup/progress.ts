// Apex Cup's lasting progress (since 1.3): the wallet and the four upgrade levels, kept in the
// browser under `apex-cup:` keys so they survive new championships and reloads (the vehicles
// owned are in vehicles.ts). Prize money and coin cash from solo races go into the wallet; the
// garage (on the menu and between races) spends it on upgrades, vehicles and, during a run, on
// supplies. Online races use the stock car and earn nothing.
import { storage } from '@core';
import { UPGRADES, MAX_LEVEL, upgradePrice, type Upgrade } from './campaign';
import { VEHICLES, ownsVehicle, addOwned, setChosenVehicle, type VehicleId } from './vehicles';

const CASH_KEY = 'apex-cup:cash';
const LEVELS_KEY = 'apex-cup:levels';

const whole = (n: unknown, lo: number, hi: number): number => {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;
};

/** The wallet. */
export function cash(): number {
  return whole(storage.get<unknown>(CASH_KEY, 0), 0, 1e9);
}

/** Adds race earnings to the wallet. */
export function addCash(n: number): void {
  if (n > 0) storage.set(CASH_KEY, cash() + Math.round(n));
}

/** Pays from the wallet; false (and nothing paid) when it is short. */
export function spend(n: number): boolean {
  const c = cash();
  if (n > c) return false;
  storage.set(CASH_KEY, c - n);
  return true;
}

/** The upgrade levels (a fresh copy). */
export function levels(): Record<Upgrade, number> {
  const raw = storage.get<Record<string, unknown> | null>(LEVELS_KEY, null) ?? {};
  const out = {} as Record<Upgrade, number>;
  for (const u of UPGRADES) out[u] = whole(raw[u], 0, MAX_LEVEL);
  return out;
}

export type Purchase = 'ok' | 'max' | 'owned' | 'cash';

/** Buys the next level of an upgrade. */
export function buyUpgrade(u: Upgrade): Purchase {
  const lv = levels();
  if (lv[u] >= MAX_LEVEL) return 'max';
  if (!spend(upgradePrice(u, lv[u]))) return 'cash';
  lv[u]++;
  storage.set(LEVELS_KEY, lv);
  return 'ok';
}

/** Buys a vehicle and makes it the player's choice. */
export function buyVehicle(id: VehicleId): Purchase {
  if (ownsVehicle(id)) return 'owned';
  const v = VEHICLES.find((x) => x.id === id);
  if (!v || !spend(v.price)) return 'cash';
  addOwned(id);
  setChosenVehicle(id);
  return 'ok';
}
