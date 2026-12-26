# Istanbul Drive: what build-map.py and furnish.py share: the grid, the projection, small geometry helpers.
import sys
import pyarrow.parquet as pq, shapely
RAW = sys.argv[1]
LON, LAT, KX, KY = 29.065, 40.965, 84050.0, 111050.0
CH = 160                                  # a chunk's side
X0, Y0, NX, NY = -3040, -2080, 41, 34     # the grid of chunks
TS, TX, TY = 32, 41 * 5 + 1, 34 * 5 + 1   # the height grid
CLS = dict(plot=0, road=1, walk=2, grass=3, sand=4, cycle=5, path=6, pitch=7, pier=8, plaza=9, median=10, rock=11, yard=12)
DRIVE = ('trunk', 'primary', 'secondary', 'tertiary', 'residential', 'living_street', 'unclassified', 'service')
AVENUE, COAST = 'Bağdat Caddesi', ('Çetin Emeç Bulvarı', 'Operatör Cemil Topuzlu Caddesi')

T = lambda g: shapely.transform(g, lambda a: (a - [LON, LAT]) * [KX, KY])
# only what OpenStreetMap itself holds: Overture fills gaps from other sources, and the game's licence exception does not cover those
rows = lambda n: [q for q in pq.read_table(f'{RAW}/{n}.parquet').to_pylist() if all(s['dataset'] == 'OpenStreetMap' for s in q['sources'] or [])]
geo = lambda q: T(shapely.from_wkb(q['geometry']))
name = lambda q: (q.get('names') or {}).get('primary')
def chunk_at(g):                          # the chunk a shape's middle lies in
    c = g.centroid; return int((min(max(c.y, Y0), Y0 + NY * CH - 1) - Y0) // CH) * NX + int((min(max(c.x, X0), X0 + NX * CH - 1) - X0) // CH)
def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in polys(q)]
def lines(g):
    if g is None or g.is_empty: return []
    if g.geom_type in ('LineString', 'LinearRing'): return [g]
    return [p for q in getattr(g, 'geoms', []) for p in lines(q)]
def rnd(*k):                               # a steady random number from numbers
    h = 2166136261
    for v in k: h = ((h ^ (int(v) & 0xffffffff)) * 16777619) & 0xffffffff
    h ^= h >> 13; h = (h * 0x5bd1e995) & 0xffffffff; return ((h ^ (h >> 15)) & 0xffffff) / 0x1000000
