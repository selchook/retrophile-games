import { ArcadeScene, Controls, CarSteering, padAxes } from '@core';
import { REACH } from './city';
import type { CarId } from './cars';
import { Pilot } from './pilot';
import type { Ride } from './ride';
import { Town } from './town';

export class PlayScene extends ArcadeScene {
  protected useHud = false; town!: Town; ride!: Ride; pilot: Pilot | null = null; private controls!: Controls; private steering!: CarSteering;
  createGame(): void {
    this.town = new Town(this, REACH.mid, { cars: 40, folk: 40 }); this.controls = new Controls(this, {}); this.steering = new CarSteering(this, { touch: this.controls.touchUi, buttons: [], ramp: 0.25 }); this.steering.begin();
    (window as unknown as { __play: PlayScene }).__play = this; this.go('leylak', 0xcfc6ae, 0, 1286, 506, 9, 0);
  }
  go(id: CarId, color: number, flake: number, x: number, z: number, hour: number, rain: number, warm = 6): void {
    const t = this.town, m = t.city.map, hit = m.nearest(x, z, 60, (e) => e.net)!, d = hit.e.lf ? 1 : -1, a = m.along(hit.e, hit.s), o = (hit.e.w / 2 - 1.9) * d; t.hour = hour; t.rain = rain; this.ride = t.take(id, { color, flake }); t.enter(a.x - a.tz * o, a.z + a.tx * o, Math.atan2(a.tx * d, a.tz * d), warm);
  }
  /** The test driver takes over for a drive to a place. */
  auto(x: number, z: number): boolean { const t = this.town, m = t.city.map, c = this.ride.car, h = m.nearest(c.p[0], c.p[2], 60, (e) => e.net)!, g = m.nearest(x, z, 120, (e) => e.net)!, d = h.e.lf ? 1 : -1, w = t.net.way(h.e, h.s, d, g.e, g.s); this.pilot = w ? new Pilot(t.net, w, 0) : null; return !!w; }
  updateGame(_t: number, ms: number): void {
    const dt = Math.min(0.05, ms / 1000), k = this.controls, c = this.ride.car, pad = padAxes(); this.steering.update(dt); if (this.pilot && !this.pilot.done) this.pilot.drive(c, dt); else { c.pedals.steer = this.steering.steer(dt, k.axisX); c.pedals.gas = Math.max(k.up ? 1 : 0, pad.rt); c.pedals.brake = Math.max(k.down ? 1 : 0, pad.lt); c.pedals.hand = k.a ? 1 : 0; }
    this.town.step(dt); this.town.draw(dt);
  }
}
