// Apex Cup: the vehicles, from Kenney Car Kit 3.1 (public/assets/kenney/car-kit-3, CC0). The player
// picks one in the garage's VEHICLE screen (panels.ts VehiclePanel); the choice is kept in the
// browser (`apex-cup:vehicle`) and only changes the look: every vehicle drives with the same physics
// and the same collision box (sim.ts CAR_HALF_W / CAR_HALF_L), because the leaderboard compares runs.
// Each model is scaled to the race car's footprint (kit.ts carParts with `FIT`), proportions kept.
import { storage } from '@core';

/** The Car Kit 3.1 models the game loads (file names in car-kit-3/models/gltf_format). */
export const CAR_MODELS = ['race', 'sedan-sports', 'race-future', 'tractor', 'firetruck', 'hatchback-sports', 'suv-luxury', 'police'] as const;
export type CarModel = (typeof CAR_MODELS)[number];

/** The player's choices, in the garage's order: an id, its model and its name key (strings.ts). */
export const VEHICLES = [
  { id: 'open', model: 'race', name: 'veh_open' },
  { id: 'racer', model: 'sedan-sports', name: 'veh_racer' },
  { id: 'future', model: 'race-future', name: 'veh_future' },
  { id: 'tractor', model: 'tractor', name: 'veh_tractor' },
  { id: 'firetruck', model: 'firetruck', name: 'veh_firetruck' },
] as const satisfies ReadonlyArray<{ id: string; model: CarModel; name: string }>;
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
export const DEFAULT_VEHICLE: VehicleId = 'open';

export function vehicleOf(id: string): (typeof VEHICLES)[number] {
  return VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];
}

/** The player's vehicle (stored in the browser; the open-wheel race car until one is picked). */
export function chosenVehicle(): (typeof VEHICLES)[number] {
  return vehicleOf(storage.get<string>(KEY, DEFAULT_VEHICLE));
}

export function setChosenVehicle(id: VehicleId): void {
  storage.set(KEY, id);
}

/** The garage picture of a vehicle (rendered offline by render-cars.mjs). */
export const iconKey = (model: CarModel): string => 'veh:' + model;
