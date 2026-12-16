// Apex Cup: the vehicles, from Kenney Car Kit 3.1 (public/assets/kenney/car-kit-3, CC0). The
// open-wheel race car is the player's from the start; the other four are bought with cash in the
// garage (panels.ts GaragePanel: its strip of vehicle tiles, on the menu's GARAGE and between
// races). What is owned (`apex-cup:owned`) and the choice (`apex-cup:vehicle`) are kept in the
// browser. A vehicle only changes the look: every one drives with the same physics and the same
// collision box (sim.ts CAR_HALF_W / CAR_HALF_L), because the leaderboard compares runs.
// Each model is scaled to the race car's footprint (kit.ts carParts with `FIT`), proportions kept.
import { storage } from '@core';

/** The Car Kit 3.1 models the game loads (file names in car-kit-3/models/gltf_format). */
export const CAR_MODELS = ['race', 'sedan-sports', 'race-future', 'tractor', 'firetruck', 'hatchback-sports', 'suv-luxury', 'police'] as const;
export type CarModel = (typeof CAR_MODELS)[number];

/**
 * The player's choices, in the garage's order: an id, its model, its name key (strings.ts) and its
 * price (0: owned from the start). Cheaper to dearer: the plain sports car, the futuristic racer,
 * then the two novelty rides, the tractor and the big fire truck. Looks only, so the prices are
 * a goal beside the upgrades rather than a shortcut: all four cost 22,500.
 */
export const VEHICLES = [
  { id: 'open', model: 'race', name: 'veh_open', price: 0 },
  { id: 'racer', model: 'sedan-sports', name: 'veh_racer', price: 2500 },
  { id: 'future', model: 'race-future', name: 'veh_future', price: 4500 },
  { id: 'tractor', model: 'tractor', name: 'veh_tractor', price: 6500 },
  { id: 'firetruck', model: 'firetruck', name: 'veh_firetruck', price: 9000 },
] as const satisfies ReadonlyArray<{ id: string; model: CarModel; name: string; price: number }>;
export type VehicleId = (typeof VEHICLES)[number]['id'];

/**
 * The footprint every model is fitted into (world units): the old Racing Kit car was 0.73 × 1.35,
 * the collision box is 0.74 × 1.32. A model is scaled uniformly by whichever of length and width
 * fills its box first, so a stubby tractor comes out shorter and a long fire truck narrower.
 */
export const FIT = { len: 1.4, wid: 0.78 };
/** A longer box for the long ones (visual only; the collision box is the same for all). */
export const FIT_LEN: Partial<Record<CarModel, number>> = { firetruck: 1.5, police: 1.44 };

const KEY = 'apex-cup:vehicle';
const OWNED_KEY = 'apex-cup:owned';
export const DEFAULT_VEHICLE: VehicleId = 'open';

export function vehicleOf(id: string): (typeof VEHICLES)[number] {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}

const isVehicle = (id: unknown): id is VehicleId => VEHICLES.some((v) => v.id === id);

/**
 * The vehicles the player owns (the free one always). The first time 1.3 runs, a vehicle picked
 * in 1.2 (when every one was free) is granted, so nobody loses their pick.
 */
export function ownedVehicles(): VehicleId[] {
  let list = storage.get<unknown>(OWNED_KEY, null);
  if (!Array.isArray(list)) {
    const picked = storage.get<unknown>(KEY, DEFAULT_VEHICLE);
    list = isVehicle(picked) && picked !== DEFAULT_VEHICLE ? [DEFAULT_VEHICLE, picked] : [DEFAULT_VEHICLE];
    storage.set(OWNED_KEY, list);
  }
  const ids = (list as unknown[]).filter(isVehicle);
  return VEHICLES.map((v) => v.id).filter((id) => id === DEFAULT_VEHICLE || ids.includes(id));
}

export const ownsVehicle = (id: VehicleId): boolean => ownedVehicles().includes(id);

/** Adds a bought vehicle to the garage for good. */
export function addOwned(id: VehicleId): void {
  const list = ownedVehicles();
  if (!list.includes(id)) storage.set(OWNED_KEY, [...list, id]);
}

/** The player's vehicle (stored in the browser; the open-wheel race car until another is bought and picked). */
export function chosenVehicle(): (typeof VEHICLES)[number] {
  const id = storage.get<string>(KEY, DEFAULT_VEHICLE);
  return isVehicle(id) && ownsVehicle(id) ? vehicleOf(id) : VEHICLES[0];
}

export function setChosenVehicle(id: VehicleId): void {
  if (ownsVehicle(id)) storage.set(KEY, id);
}

/** The garage picture of a vehicle (rendered offline by render-cars.mjs). */
export const iconKey = (model: CarModel): string => 'veh:' + model;
