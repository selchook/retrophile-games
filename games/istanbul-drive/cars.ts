// Istanbul Drive: the five cars. Own designs under names of flowers, winds, moonlight and mountains; the numbers are
// what cars of their kind weigh, make and hold on the road with. Pure data.
export type CarId = 'leylak' | 'poyraz' | 'mehtap' | 'lodos' | 'kackar';
export const CAR_IDS: CarId[] = ['leylak', 'poyraz', 'mehtap', 'lodos', 'kackar'];

export interface CarSpec {
  id: CarId; name: string; year: string; /** kg; metres: wheelbase, track, height of the centre of mass; share of the weight on the front axle. */ mass: number; base: number; track: number; cg: number; front: number;
  /** Outside measures and the overhang ahead of the front axle. */ len: number; wide: number; high: number; nose: number; /** Tyre radius, grip on dry asphalt, slip at the peak (across, along), how sharply grip falls beyond it. */ r: number; mu: number; peakA: number; peakK: number; slide: number;
  /** Springs in Hz, damping ratio, anti-roll bars front and rear (N/m), wheel travel up and down. */ hz: [number, number]; zeta: number; bar: [number, number]; up: number; down: number;
  /** rpm and Nm of the full-throttle curve; idle and red line; flywheel inertia. */ torque: [number, number][]; idle: number; red: number; fly: number; gears: number[]; back: number; final: number; shift: number;
  /** Share of the drive to the front axle, how much the differentials lock. */ drive: number; lock: number; /** Brake torque per axle at full pedal (Nm), share at the front. */ brake: number; bias: number; abs: boolean; esc: number; tc: boolean;
  /** Drag area, steering lock (rad), how fast the wheel is turned, grip off the road (grass, sand), limiter in km/h. */ cda: number; steer: number; quick: number; off: number; top: number; /** Engine: cylinders and what it sounds like. */ cyl: number; tone: 'old' | 'turbo' | 'smooth' | 'diesel' | 'truck'; /** Price in the garage, in lira of the game's day. */ price: number; seats: number; soft: number;
}

export const CARS: Record<CarId, CarSpec> = {
  // a small three-box saloon of the early seventies: light, drums at the back; good modern tyres on it, and it holds the road like a car one drives every day
  leylak: { id: 'leylak', name: 'Leylak 1300', year: '1973', mass: 1010, base: 2.42, track: 1.32, cg: 0.53, front: 0.54, len: 4.08, wide: 1.61, high: 1.41, nose: 0.68, r: 0.292, mu: 0.98, peakA: 0.135, peakK: 0.115, slide: 0.93, hz: [1.42, 1.5], zeta: 0.38, bar: [15000, 2500], up: 0.09, down: 0.09,
    torque: [[600, 58], [1500, 84], [2600, 97], [3400, 100], [4400, 96], [5400, 85], [6000, 70], [6400, 0]], idle: 850, red: 6100, fly: 0.12, gears: [3.4, 2.1, 1.42, 1.0], back: 3.87, final: 4.1, shift: 0.42, drive: 0, lock: 0.14, brake: 4100, bias: 0.68, abs: true, esc: 0.8, tc: true, cda: 0.74, steer: 0.6, quick: 0.85, off: 1, top: 200, cyl: 4, tone: 'old', price: 0, seats: 4, soft: 0.9 },
  // today's fast saloon: two-litre turbo, rear drive, everything helped
  poyraz: { id: 'poyraz', name: 'Poyraz GT', year: '2025', mass: 1540, base: 2.8, track: 1.58, cg: 0.49, front: 0.5, len: 4.68, wide: 1.86, high: 1.42, nose: 0.84, r: 0.338, mu: 1.03, peakA: 0.115, peakK: 0.1, slide: 0.84, hz: [1.72, 1.9], zeta: 0.42, bar: [26000, 15000], up: 0.075, down: 0.075,
    torque: [[700, 160], [1500, 360], [1900, 410], [4600, 410], [5600, 372], [6400, 318], [6900, 250], [7200, 0]], idle: 780, red: 6900, fly: 0.17, gears: [4.71, 3.14, 2.11, 1.67, 1.29, 1.0, 0.84, 0.67], back: 3.3, final: 3.15, shift: 0.14, drive: 0, lock: 0.12, brake: 8800, bias: 0.64, abs: true, esc: 0.75, tc: true, cda: 0.6, steer: 0.62, quick: 1.0, off: 0.92, top: 250, cyl: 4, tone: 'turbo', price: 2800, seats: 4, soft: 0.6 },
  // a long limousine with twelve cylinders that nobody hears
  mehtap: { id: 'mehtap', name: 'Mehtap V12', year: '2025', mass: 2480, base: 3.32, track: 1.66, cg: 0.56, front: 0.51, len: 5.52, wide: 1.97, high: 1.6, nose: 0.92, r: 0.385, mu: 0.97, peakA: 0.13, peakK: 0.11, slide: 0.86, hz: [1.08, 1.14], zeta: 0.4, bar: [30000, 19000], up: 0.11, down: 0.1,
    torque: [[600, 380], [1200, 720], [1700, 850], [4300, 850], [5200, 770], [5800, 650], [6200, 0]], idle: 620, red: 5900, fly: 0.34, gears: [4.71, 3.14, 2.11, 1.67, 1.29, 1.0, 0.84, 0.67], back: 3.3, final: 2.81, shift: 0.18, drive: 0.36, lock: 0.1, brake: 13500, bias: 0.62, abs: true, esc: 1, tc: true, cda: 0.78, steer: 0.66, quick: 0.85, off: 0.92, top: 250, cyl: 12, tone: 'smooth', price: 9000, seats: 4, soft: 1 },
  // a big family SUV: six-cylinder diesel, all four driven
  lodos: { id: 'lodos', name: 'Lodos X', year: '2024', mass: 2120, base: 2.96, track: 1.67, cg: 0.69, front: 0.5, len: 4.89, wide: 1.98, high: 1.74, nose: 0.87, r: 0.378, mu: 0.95, peakA: 0.125, peakK: 0.105, slide: 0.86, hz: [1.4, 1.5], zeta: 0.42, bar: [34000, 25000], up: 0.11, down: 0.1,
    torque: [[600, 230], [1200, 480], [1600, 640], [2900, 640], [3800, 560], [4500, 440], [4900, 0]], idle: 680, red: 4700, fly: 0.3, gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, 0.82, 0.64], back: 3.46, final: 2.93, shift: 0.2, drive: 0.42, lock: 0.12, brake: 12000, bias: 0.62, abs: true, esc: 1, tc: true, cda: 0.92, steer: 0.62, quick: 0.85, off: 1.12, top: 230, cyl: 6, tone: 'diesel', price: 4500, seats: 4, soft: 0.8 },
  // a square off-roader on a ladder frame: high, slow to turn, at home on sand and grass
  kackar: { id: 'kackar', name: 'Kaçkar 4x4', year: '1998', mass: 1880, base: 2.6, track: 1.56, cg: 0.74, front: 0.52, len: 4.22, wide: 1.84, high: 1.92, nose: 0.7, r: 0.402, mu: 0.9, peakA: 0.145, peakK: 0.12, slide: 0.92, hz: [1.42, 1.5], zeta: 0.34, bar: [21000, 9000], up: 0.14, down: 0.15,
    torque: [[600, 170], [1400, 262], [2200, 300], [3400, 305], [4400, 285], [5200, 240], [5600, 0]], idle: 720, red: 5300, fly: 0.3, gears: [4.17, 2.34, 1.52, 1.14, 0.87, 0.69], back: 3.4, final: 4.1, shift: 0.32, drive: 0.42, lock: 0.3, brake: 9200, bias: 0.64, abs: true, esc: 0.7, tc: true, cda: 1.42, steer: 0.62, quick: 0.75, off: 1.3, top: 180, cyl: 6, tone: 'truck', price: 1200, seats: 4, soft: 1 },
};
