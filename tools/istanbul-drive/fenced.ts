// For the checks: every wall, railing and hedge of the map at once (the game makes them street by street).
import { Fences } from '../../games/istanbul-drive/fences';
import type { CityMap } from '../../games/istanbul-drive/map';
import type { Solids, Surface } from '../../games/istanbul-drive/surface';

export function fenced(map: CityMap, surf: Surface, solids: Solids): number { const f = new Fences(map, surf, solids); let n = 0; for (let c = 0; c < map.nx * map.ny; c++) n += f.chunk(c).length; return n; }
