// Istanbul Drive: the rules of the road: red lights, one-way streets, speed cameras. It only watches and says what
// happened; what it costs is up to the day. Pure, no view.
import { lanesOf } from './lanes';
import type { Places } from './places';
import { legOf, type Net } from './route';
import type { Traffic } from './traffic';

export type Breach = { k: 'red' } | { k: 'wrong' } | { k: 'fast'; kmh: number; limit: number; cam: number };

export class Law {
  /** The leg the car is on, the limit there, the street's name; on it the wrong way? */ leg = -1; limit = 50; name = ''; wrong = false; private last = 0; private on = 0; private calm = 0; private seen = new Map<number, number>(); private t = 0;
  constructor(readonly net: Net, readonly traffic: Traffic, readonly places: Places) {}
  /** x, z: the front of the car. */
  run(dt: number, x: number, z: number, yaw: number, kmh: number, out: Breach[]): void {
    this.t += dt; this.calm -= dt; const map = this.net.map, h = map.nearest(x, z, 14, (e) => e.cls < 7 && Math.abs(yaw) >= 0); if (!h || Math.abs(h.off) > h.e.w / 2 + 1.5) { this.leg = -1; this.wrong = false; this.on = 0; return; }
    const e = h.e, p = map.along(e, h.s), dot = Math.sin(yaw) * p.tx + Math.cos(yaw) * p.tz, d = dot >= 0 ? 1 : -1, leg = legOf(e, d), s = d > 0 ? h.s : e.len - h.s; this.limit = e.speed; if (e.name) this.name = e.name;
    if (leg === this.leg && kmh > 6) {
      const stop = this.traffic.stopS(leg) + 0.7; if (this.last <= stop && s > stop && this.traffic.light(leg) === 0) out.push({ k: 'red' });
      this.places.cams.forEach((c, i) => { if (c.spot.e !== e || d !== 1 || !(this.last <= c.spot.s && s > c.spot.s) || kmh < c.limit + 9 || (this.seen.get(i) ?? -99) > this.t - 20) return; this.seen.set(i, this.t); out.push({ k: 'fast', kmh: Math.round(kmh), limit: c.limit, cam: i }); });
    }
    this.leg = leg; this.last = s; this.wrong = e.net && !lanesOf(e, d) && Math.abs(dot) > 0.6 && kmh > 12; this.on = this.wrong ? this.on + dt : Math.max(0, this.on - dt * 2); if (this.on > 3.5 && this.calm <= 0) { this.calm = 22; this.on = 0; out.push({ k: 'wrong' }); }
  }
}
