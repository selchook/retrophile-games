// Istanbul Drive: the driver's door: where it hangs, where one takes hold of it, how far it opens. The door itself is a part of
// the car's model (tools/istanbul-drive/body/door.py).
import type { CarId } from './cars';

export interface Door { /** The hinge: metres to the left of the middle and ahead of the middle of the axles. */ hinge: [number, number]; /** The hole it leaves: ahead, behind, sill, top. */ hole: [number, number, number, number]; /** Handle outside: ahead, up, left. */ handle: [number, number, number]; /** The top of the frame, two thirds of the way from the hinge: left, up. */ rail: [number, number]; /** The rear edge 1.10 m up: left. */ edge: number; /** Wide open, radians. */ open: number }
export const DOORS: Record<CarId, Door> = {
  leylak: { hinge: [0.763, 0.781], hole: [0.8, -0.19, 0.262, 1.34], handle: [-0.05, 0.838, 0.785], rail: [0.585, 1.345], edge: 0.7, open: 1.08 },
  poyraz: { hinge: [0.866, 0.91], hole: [0.91, -0.13, 0.234, 1.33], handle: [0.035, 0.796, 0.885], rail: [0.575, 1.302], edge: 0.725, open: 1.05 },
  mehtap: { hinge: [0.921, 1.06], hole: [1.07, -0.243, 0.274, 1.51], handle: [-0.1, 0.93, 0.955], rail: [0.645, 1.494], edge: 0.88, open: 1.05 },
  lodos: { hinge: [0.921, 1.01], hole: [1.01, -0.155, 0.445, 1.64], handle: [-0.02, 0.99, 0.945], rail: [0.605, 1.63], edge: 0.892, open: 1.05 },
  kackar: { hinge: [0.802, 0.78], hole: [0.8, -0.195, 0.522, 1.76], handle: [-0.1, 1.08, 0.86], rail: [0.7, 1.783], edge: 0.828, open: 1.12 },
};
/** Where a point of the shut door has gone to when it stands open by k (0 ... 1); in the car's frame. */
export function ajar(d: Door, k: number, p: readonly number[]): [number, number, number] { const a = -k * d.open, c = Math.cos(a), s = Math.sin(a), [x, z] = d.hinge, u = p[0] - x, w = p[2] - z; return [x + c * u + s * w, p[1], z - s * u + c * w]; }
