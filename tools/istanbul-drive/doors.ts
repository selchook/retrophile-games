// For the checks: the houses of taste and the front doors of the map, as the game has them, so that the walking jobs can be played.
import { readFileSync } from 'node:fs';
import { style, wayIn } from '../../games/istanbul-drive/build';
import type { CityMap } from '../../games/istanbul-drive/map';
import type { Doors } from '../../games/istanbul-drive/places';
import { Solids, type Surface } from '../../games/istanbul-drive/surface';
import { openKit, venueSolids, venuesOf } from '../../games/istanbul-drive/venues';

export function doorsOf(map: CityMap, surf: Surface): Doors & { solids: Solids } { const b = readFileSync(new URL('../../public/assets/ayvago/istanbul-drive/venues.bin', import.meta.url)), kit = openKit(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer), V = venuesOf(map, kit, (h) => style(h).shops), solids = new Solids(map); venueSolids(V.venues, solids); return { venues: V.venues, solids, door: (h) => wayIn(map, surf, h) }; }
