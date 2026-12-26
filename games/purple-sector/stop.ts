// Purple Sector: the timeline of a pit stop, in seconds from the moment the car stands in its box. The
// simulation (race.ts) reads when the new tyres are on and when the car may go, crew.ts moves the people
// by it and the scene plays the sounds. A repair (a new nose, a straightened suspension) keeps the car on
// its jacks between WORK and DOWN.
export const JACKED = 0.42;
/** The guns are on the nuts, the old wheels come off, the new ones sit. */
export const LOOSE = 0.95, OFF = 1.35, FITTED = 2.35, TIGHT = 3.05;
/** The jacks go down (a repair comes in before), the fuel hose lets go, the sign turns. */
export const DOWN = 3.35, FUEL_ON = 0.35, FUEL_OFF = 3.95, GO = 4.4;
/** The new nose sits this long before the end of a repair. */
export const NOSE_ON = DOWN - 0.25;
export const stopTime = (fix: number): number => GO + fix;
/** The time on the timeline of a stop without repairs: it stands still while a repair is done. */
export const beat = (t: number, fix: number): number => (t < NOSE_ON ? t : t < NOSE_ON + fix ? NOSE_ON : t - fix);
/** How far a repair is, 0..1 (0 without one). */
export const mending = (t: number, fix: number): number => (fix > 0 ? Math.min(1, Math.max(0, t / (NOSE_ON + fix))) : 0);
