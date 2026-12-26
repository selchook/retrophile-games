# Istanbul Drive: the real map. Turns the OpenStreetMap extract (fetch-map.py) and SRTM heights into
# public/assets/ayvago/istanbul-drive/map.bin, the file the game streams its city from:
#   python3 tools/istanbul-drive/build-map.py <raw dir> <out dir> [--draw picture.png]
# Metres, x east and y north of 29.065 E 40.965 N (the game's z is -y). The file is a derived database of
# OpenStreetMap data and stays under the ODbL (docs/assets/LICENSES.md).
import collections as C, gzip, json, math, struct, sys, warnings
from concurrent.futures import ProcessPoolExecutor
import numpy as np, shapely
from scipy import ndimage
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import substring, unary_union
from common import *
from furnish import draw, furniture, write
warnings.filterwarnings('ignore')
OUT = sys.argv[2]

# ------------------------------------------------------------------ roads

def oneway(q):
    d = {a['when']['heading'] for a in q['access_restrictions'] or [] if a['access_type'] == 'denied' and a['when'] and a['when'].get('heading') and not a['when'].get('mode') and not a['when'].get('vehicle')}
    return -1 if 'forward' in d else 1 if 'backward' in d else 0
def flags(q): return {v for f in q['road_flags'] or [] for v in f['values']}

def shape(q, one):
    """Kerb to kerb width, lanes ahead, lanes back, parking (1 right, 2 left), pavement width."""
    n, c = name(q), q['class']
    if q['subclass'] == 'link' or 'is_link' in flags(q): return 5.2, 1, 0 if one else 1, 0, 2.0
    if n == AVENUE: return (10.8, 3, 0, 0, 5.6) if one else (13.0, 2, 2, 0, 4.0)
    if n in COAST: return 10.4, 3, 0, 0, 3.6
    if c in ('primary', 'trunk'): return (8.6, 2, 0, 0, 3.4) if one else (13.0, 2, 2, 0, 3.4)
    if c == 'secondary': return (8.6, 2, 0, 1, 2.6) if one else (9.2, 1, 1, 1, 2.6)
    if c == 'tertiary': return (7.2, 1, 0, 1, 2.2) if one else (8.6, 1, 1, 1, 2.2)
    if c == 'living_street': return (5.2, 1, 0, 0, 1.4) if one else (5.8, 1, 1, 0, 1.4)
    if c == 'service': return (3.8, 1, 0, 0, 0) if one else (4.8, 1, 1, 0, 0)
    return (6.4, 1, 0, 1, 1.8) if one else (7.6, 1, 1, 1, 1.8)

def load_roads(play, houses):
    seg = [q for q in rows('segment') if q['subtype'] == 'road']; con = {q['id']: geo(q) for q in rows('connector')}
    zone = play.buffer(420); tree = STRtree(houses); use = C.Counter(); keep = []
    for q in seg:
        if q['class'] not in DRIVE: continue
        g = geo(q)
        if not zone.intersects(g): continue
        f = flags(q)
        if q['class'] == 'trunk' or ('is_tunnel' in f and 'is_link' in f): continue
        if q['class'] == 'service' and (g.length < 28 or 'is_covered' in f or 'is_indoor' in f or 'is_tunnel' in f): continue
        keep.append((q, g)); use.update({c['connector_id'] for c in q['connectors']})
    edges = []
    for q, g in keep:
        one = oneway(q); at = sorted({0.0, 1.0} | {round(c['at'], 9) for c in q['connectors'] if use[c['connector_id']] > 1})
        at = [a for i, a in enumerate(at) if i == 0 or a - at[i - 1] > 1e-7]
        for a, b in zip(at, at[1:]):
            p = substring(g, a, b, normalized=True)
            if p.length < 0.5: continue
            if one < 0: p = p.reverse()
            sp = [s['max_speed']['value'] for s in q['speed_limits'] or [] if s['max_speed']]
            edges.append(dict(g=p, one=one != 0, name=name(q) or '', cls=q['class'], shape=shape(q, one != 0), speed=sp[0] if sp else 0, link=q['subclass'] == 'link'))
    # as wide as the houses beside it allow
    for e in edges:
        w, lf, lb, park, walk = e['shape']; g = e['g']; room = []
        for d in np.arange(min(3, g.length / 2), g.length, 6):
            p = g.interpolate(d); near = tree.query(p.buffer(11)); room.append(min((houses[i].distance(p) for i in near), default=11))
        r = np.percentile(room, 12) if room else 11
        lim = max(3.4, 2 * (r - min(walk, 1.3)))
        if w > lim:
            w = lim
            if w < 6.0: park = 0
            if w < 4.4 and lb: pass
        e.update(w=round(w, 2), lf=lf, lb=lb, park=park, walk=min(walk, max(0.0, max(r - w / 2 - 0.05, 0.9))) if walk else 0)
        if not e['speed']: e['speed'] = {'primary': 50, 'secondary': 50, 'tertiary': 40, 'residential': 30, 'living_street': 20, 'service': 20}.get(e['cls'], 30)
    return edges

def graph(edges, play):
    """Nodes and edges for the traffic and the navigation; pass-through nodes are joined up."""
    key = lambda c: (round(c[0], 1), round(c[1], 1)); node = {}; at = C.defaultdict(list)
    def nid(c):
        k = key(c)
        for dx in (0, .1, -.1):
            for dy in (0, .1, -.1):
                kk = (round(k[0] + dx, 1), round(k[1] + dy, 1))
                if kk in node: return node[kk]
        node[k] = len(node); return node[k]
    E = []
    for e in edges:
        c = list(e['g'].coords); a, b = nid(c[0]), nid(c[-1])
        if a == b and e['g'].length < 12: continue
        E.append(dict(e, a=a, b=b, pts=c)); at[a].append(len(E) - 1); at[b].append(len(E) - 1)
    same = lambda p, q: all(p[k] == q[k] for k in ('one', 'name', 'cls', 'lf', 'lb', 'park', 'speed')) and abs(p['w'] - q['w']) < 1.0
    dead = set()
    for n, l in list(at.items()):
        l = [i for i in l if i not in dead]
        if len(l) != 2 or l[0] == l[1]: continue
        p, q = E[l[0]], E[l[1]]
        if not same(p, q): continue
        if p['one']:
            if p['b'] == n and q['a'] == n: pass
            elif q['b'] == n and p['a'] == n: p, q = q, p; l = l[::-1]
            else: continue
        else:
            if p['a'] == n and p['b'] != n: p.update(a=p['b'], b=p['a'], pts=p['pts'][::-1])
            if q['b'] == n and q['a'] != n: q.update(a=q['b'], b=q['a'], pts=q['pts'][::-1])
        if p['b'] != n or q['a'] != n or p['a'] == q['b']: continue
        lp, lq = LineString(p['pts']).length, LineString(q['pts']).length
        p.update(b=q['b'], pts=p['pts'] + q['pts'][1:], w=round((p['w'] * lp + q['w'] * lq) / (lp + lq), 2), walk=(p['walk'] * lp + q['walk'] * lq) / (lp + lq)); dead.add(l[1]); at[q['b']] = [l[0] if i == l[1] else i for i in at[q['b']]]; at[n] = []
    E = [e for i, e in enumerate(E) if i not in dead]
    for e in E: e['g'] = LineString(e['pts'])
    xy = {i: k for k, i in node.items()}
    # what can be reached and left again inside the play area (service lanes do not carry traffic)
    inside = [i for i, e in enumerate(E) if play.contains(e['g'])]
    adj, rev = C.defaultdict(set), C.defaultdict(set)
    for i in inside:
        e = E[i]; adj[e['a']].add(e['b']); rev[e['b']].add(e['a'])
        if not e['one']: adj[e['b']].add(e['a']); rev[e['a']].add(e['b'])
    start = min(xy, key=lambda i: math.dist(xy[i], (620, -14)) + (0 if adj[i] and rev[i] else 1e6))
    def flood(g):
        seen = {start}; st = [start]
        while st:
            for v in g[st.pop()]:
                if v not in seen: seen.add(v); st.append(v)
        return seen
    core = flood(adj) & flood(rev)
    for i, e in enumerate(E): e['net'] = e['a'] in core and e['b'] in core and play.contains(e['g'])
    used = sorted({n for e in E for n in (e['a'], e['b'])}); m = {o: i for i, o in enumerate(used)}
    for e in E: e['a'], e['b'] = m[e['a']], m[e['b']]
    return [xy[o] for o in used], E

# ------------------------------------------------------------------ heights

def heights(sea):
    h = np.frombuffer(gzip.open(f'{RAW}/N40E029.hgt.gz').read(), '>i2').reshape(3601, 3601).astype(float)
    # the radar saw the roofs: the lowest reading round about is nearer to the street
    r0, r1, c0, c1 = int((41 - 41.0) * 3600), int((41 - 40.93) * 3600), 0, int(.13 * 3600); w = np.clip(h[r0:r1, c0:c1], 0, 200)
    w = ndimage.gaussian_filter(ndimage.maximum_filter(ndimage.percentile_filter(w, 12, size=(5, 5)), size=(3, 3)), 3.0)
    H = np.zeros((TY, TX)); shapely.prepare(sea)
    X, Y = np.meshgrid(X0 + np.arange(TX) * TS, Y0 + np.arange(TY) * TS); lon, lat = X / KX + LON, Y / KY + LAT
    H = ndimage.map_coordinates(w, [(41 - lat) * 3600 - r0, (lon - 29) * 3600 - c0], order=1, mode='nearest')
    d = shapely.distance(shapely.points(X, Y), sea.boundary); inn = shapely.contains_xy(sea, X, Y)
    shore = 1.9 + np.minimum(d, 60) * 0.012 + np.maximum(0, d - 60) * 0.075
    H = np.where(inn, 1.9, np.minimum(np.maximum(H, 2.2), shore)); H = ndimage.gaussian_filter(H, 1.0)
    return np.where(inn, np.minimum(H, 2.2), H)

def isles():
    """The Princes' Islands on the horizon, as a coarse height field."""
    h = np.frombuffer(gzip.open(f'{RAW}/N40E029.hgt.gz').read(), '>i2').reshape(3601, 3601).astype(float)
    la, lo = np.arange(40.918, 40.838, -0.0010), np.arange(29.030, 29.150, 0.0014); g = ndimage.gaussian_filter(np.clip(h, 0, 260), 1.0)
    G = ndimage.map_coordinates(g, np.meshgrid((41 - la) * 3600, (lo - 29) * 3600, indexing='ij'), order=1); G[G < 2.5] = 0
    return dict(x0=(lo[0] - LON) * KX, y0=(la[0] - LAT) * KY, dx=0.0014 * KX, dy=-0.0010 * KY, nx=len(lo), ny=len(la), h=G)

# ------------------------------------------------------------------ houses

USE = dict(apartments=1, residential=1, house=2, detached=2, school=3, kindergarten=3, university=3, college=3, hospital=4, commercial=5, office=5, retail=6, supermarket=6, industrial=7, mosque=8, train_station=9, transportation=9, hotel=5, roof=10, kiosk=11, garage=7, garages=7, parking=7, church=12, religious=12)
# how often each kind of shop comes, in the order the game knows them (cafe, restaurant, bakery, clothes, shoes, jeweller, bank,
# pharmacy, grocer, hairdresser, electronics, books, optician, estate agent, furniture, flowers, gym, dentist): made up, like the signs
SHOPS = np.array([14, 11, 5, 15, 7, 4, 5, 5, 8, 9, 3, 4, 4, 4, 4, 2, 1, 2], float).cumsum()
def shops_of(g, use, seed, avenue, busy, town):
    """The shops at the foot of a house: all along the avenue, often on a busy street, now and then elsewhere."""
    if use not in (0, 1, 2, 5, 6): return []
    p = 1 if use == 6 or g.distance(avenue) < 26 else .85 if use == 5 else 0
    if not p: p = .85 if busy.distance(g) < 16 else .65 if town.distance(g) < 13 else .13
    if use == 2 and p < 1: p *= .25
    if rnd(seed, 71) >= p: return []
    return list(dict.fromkeys(int(np.searchsorted(SHOPS, rnd(seed, 80 + k) * SHOPS[-1], 'right')) for k in range(max(1, min(5, round(math.sqrt(g.area) / 7))))))

def houses_raw(play):
    out, zone = [], play.buffer(560)
    for q in rows('building'):
        if q['is_underground']: continue
        for g in polys(geo(q)):
            if g.area < 14 or not zone.intersects(g): continue
            g = shapely.set_precision(Polygon(g.exterior).simplify(0.4), 0.05)
            for p in polys(g):
                if p.area >= 14: out.append((q, shapely.geometry.polygon.orient(p)))
    return out

def houses(raw, play, asphalt, avenue, E):
    G = [g for _, g in raw]; known = [(g.centroid.x, g.centroid.y, math.log(g.area), q['num_floors']) for q, g in raw if q['num_floors'] and q['num_floors'] < 30 and g.area > 50]
    K = np.array(known); near = lambda *c: unary_union([e['g'] for e in E if e['cls'] in c and play.intersects(e['g'])]); busy, town = near('primary', 'secondary'), near('tertiary'); shapely.prepare(busy); shapely.prepare(town)
    out = []
    for i, (q, g) in enumerate(raw):
        c = g.centroid; use = USE.get(q['class'] or '', 1 if q['class'] is None else 5); r = rnd(c.x * 10, c.y * 10, 7)
        inner = play.intersects(g); over = g.intersection(asphalt).area / g.area if inner else 0
        if over > 0.35 and use != 10: continue
        if q['num_floors']: fl = q['num_floors']
        elif q['height']: fl = max(1, round(q['height'] / 3.1))
        elif use == 8: fl = 2
        elif use in (10, 11) or g.area < 42: fl = 1
        else:
            d2 = (K[:, 0] - c.x) ** 2 + (K[:, 1] - c.y) ** 2 + (900 * (K[:, 2] - math.log(g.area))) ** 2 * 0.06; j = np.argsort(d2)[:9]; v = np.sort(K[j, 3]); fl = v[min(8, int(2 + r * 5))]
            slim = math.sqrt(g.area); fl = min(fl, 2 if g.area < 70 else 4 if g.area < 110 else 30, round(slim * 0.95)); fl = {3: min(fl, 4), 7: min(fl, 3), 6: min(fl, 3), 9: 2, 2: min(fl, 3)}.get(use, fl)
        fl = int(max(1, min(fl, 32))); rect = g.minimum_rotated_rectangle; full = g.area / max(rect.area, 1)
        roof = 0
        if use == 8: roof = 2
        elif use == 10: roof = 3
        elif use in (1, 2, 5) and full > 0.86 and len(g.exterior.coords) < 11 and fl <= 7 and g.area < 520 and r < 0.42: roof = 1
        shops = shops_of(g, use, int(r * 65535) + i * 7, avenue, busy, town) if inner else []
        out.append(dict(g=g if inner else rect if full > 0.72 else g.simplify(1.5), fl=fl, use=use, roof=roof, shops=shops, name=name(q) or '', inner=inner, seed=int(r * 65535), ave=inner and g.distance(avenue) < 26))
    return out

def off_the_road(B, E):
    """No house stands in a road: the widths of the roads are estimates, so what reaches over a kerb, or leaves less than a narrow
    pavement beside it, is cut off in line with the street. A house that would lose most of itself goes."""
    main = unary_union([e['g'].buffer(e['w'] / 2) for e in E if e['cls'] != 'service']); r = 4.2; closed = main.buffer(r, quad_segs=6).buffer(-r, quad_segs=6)
    bend = [p.buffer(0.5) for p in polys(closed.difference(main)) if p.area < 46 and p.area / max(p.length, 1) ** 2 > 0.006]   # the rounded corners of ground()
    band = [e['g'].buffer(e['w'] / 2 + (0.35 if e['cls'] == 'service' else 0.45 if e['walk'] < 0.4 else min(e['walk'], 1.3)), quad_segs=5) for e in E] + bend; tree = STRtree(band); out = []; cut = gone = 0
    for b in B:
        g = b['g']; near = [band[i] for i in tree.query(g, 'intersects')] if b['roof'] != 3 else []
        if near:
            c = max(polys(g.difference(unary_union(near))), key=lambda p: p.area, default=None)
            c = c and max(polys(c.buffer(-1.1, join_style=2).buffer(1.1, join_style=2).intersection(c)), key=lambda p: p.area, default=None)   # no thin wedges
            c = c and max(polys(shapely.set_precision(Polygon(c.exterior).simplify(0.3), 0.05)), key=lambda p: p.area, default=None)
            if c is None or c.area < 14 or c.area < g.area * 0.35: gone += 1; continue
            if c.area < g.area - 0.1: cut += 1; b = dict(b, g=shapely.geometry.polygon.orient(c), roof=0 if b['roof'] == 1 and c.area < c.minimum_rotated_rectangle.area * 0.93 else b['roof'])
        out.append(b)
    print('houses cut back from the road', cut, 'gone', gone); return out

# ------------------------------------------------------------------ the ground, chunk by chunk

def ground(a):
    """The classes of the ground in one chunk: rings clipped to it, in metres from its corner."""
    cx, cy, d = a; b = box(X0 + cx * CH, Y0 + cy * CH, X0 + (cx + 1) * CH, Y0 + (cy + 1) * CH); m = b.buffer(24, join_style=2); snap = lambda g: unary_union(polys(shapely.set_precision(unary_union(polys(g)), 0.01))); U = lambda l: snap(unary_union([snap(g.intersection(m)) for g in l])) if l else Polygon()
    main = U([LineString(p).buffer(w / 2, cap_style=2 if e else 1, join_style=1, quad_segs=5) for p, w, e in d['road']])
    # corners where kerbs meet are rounded, narrow strips between two carriageways stay
    r = 4.2; closed = main.buffer(r, quad_segs=6).buffer(-r, quad_segs=6); add = [p for p in polys(closed.difference(main)) if p.area < 46 and p.area / max(p.length, 1) ** 2 > 0.006]; house = U(d['house']); main = snap(unary_union([main, *(p.difference(house.buffer(0.4)) for p in add)]).buffer(0.02))
    small = U([LineString(p).buffer(w / 2, cap_style=2 if e else 1, join_style=1, quad_segs=3) for p, w, e in d['lane']]); small = snap(small.difference(main))
    land = snap(m.difference(U(d['sea']))) if d['sea'] else m; land = snap(unary_union([land, U(d['pier'])])) if d['pier'] else land
    road = snap(snap(unary_union([main, small])).intersection(land))
    walk = U([LineString(p).buffer(w / 2, join_style=1, quad_segs=4) for p, w in d['walk']])
    left = snap(land.difference(road)); out = []
    def take(cls, g, simp=0.06):
        nonlocal left
        g = snap(snap(g).intersection(left))
        if g.is_empty: return
        left = snap(left.difference(g))
        for p in polys(g.simplify(simp).intersection(b)):
            if p.area > 0.4: out.append((CLS[cls], p))
    shut = [p for p in polys(b.intersection(road.simplify(0.05))) if p.area > 0.3]
    for p in shut: out.append((CLS['road'] if p.intersection(main).area > p.area * 0.5 else CLS['yard'], p))
    gap = [p for p in polys(main.buffer(6.5).buffer(-6.5).difference(main)) if p.area >= 20 and p.distance(house) > 0.5]; take('median', unary_union(gap).difference(house) if gap else Polygon())
    take('cycle', U([LineString(p).buffer(1.3, cap_style=2) for p in d['cycle']]).difference(house)); take('walk', walk.difference(house))
    take('path', U([LineString(p).buffer(w / 2, join_style=1, quad_segs=3) for p, w in d['path']]).difference(house))
    take('pitch', U(d['pitch'])); take('sand', U(d['sand'])); take('pier', U(d['pier'])); take('grass', U(d['green']))
    take('plaza', U(d['plaza']))
    if d['sea']: take('rock', U(d['sea']).buffer(7.5))
    take('plot', left, 0.12)
    return cx, cy, [(c, [np.array(p.exterior.coords)[:-1] - b.bounds[:2], *[np.array(i.coords)[:-1] - b.bounds[:2] for i in p.interiors if Polygon(i).area > 0.3]]) for c, p in out]

# ------------------------------------------------------------------ everything

def main():
    seg = [(q, geo(q)) for q in rows('segment') if q['subtype'] == 'road']
    ave = unary_union([g for q, g in seg if name(q) == AVENUE and q['class'] == 'primary' and -2420 < g.centroid.x < 2700]); coast = unary_union([g for q, g in seg if name(q) in COAST])
    play = unary_union([ave, coast]).convex_hull.buffer(330); zone = play.buffer(420)
    sea = unary_union([geo(q).intersection(zone.buffer(900)) for q in rows('water') if q['subtype'] in ('ocean',) or q['class'] in ('ocean', 'sea')]); sea = unary_union([p for p in polys(sea.buffer(0)) if p.area > 60])
    print('sea', round(sea.area / 1e6, 2), 'play', round(play.area / 1e6, 2))
    raw = houses_raw(play); H0 = [g for q, g in raw if play.buffer(40).intersects(g)]
    edges = load_roads(play, H0); nodes, E = graph(edges, play); print('edges', len(edges), '->', len(E), 'nodes', len(nodes), 'in the net', sum(e['net'] for e in E), 'km', round(sum(e['g'].length for e in E if e['net']) / 1000, 1))
    asphalt = unary_union([e['g'].buffer(e['w'] / 2, cap_style=2) for e in E if e['cls'] != 'service' and play.intersects(e['g'])])
    B = houses(raw, play, asphalt, ave, E)
    for i, b in enumerate(sorted(B, key=lambda b: chunk_at(b['g']))): b['id'] = i   # numbered before anything is cut: a house keeps its looks
    B = off_the_road(B, E); print('houses', len(B), 'inner', sum(b['inner'] for b in B), 'with shops', sum(bool(b['shops']) for b in B), 'floors', C.Counter(b['fl'] for b in B if b['inner']).most_common(12))
    lu, la, inf = rows('land_use'), rows('land'), rows('infrastructure')
    P = lambda l, ok: [p for q in l if ok(q) for p in polys(geo(q)) if zone.intersects(p)]
    green = P(lu, lambda q: q['subtype'] in ('park', 'managed', 'horticulture', 'recreation', 'cemetery') and q['class'] not in ('pitch', 'track', 'marina', 'recreation_ground', 'playground')) + P(la, lambda q: q['subtype'] in ('forest', 'grass', 'shrub'))
    pitch = P(lu, lambda q: q['class'] in ('pitch', 'track', 'playground')); sand = P(la, lambda q: q['subtype'] == 'sand')
    pier = [g.buffer(1.6, cap_style=2) if g.geom_type == 'LineString' else g for q in inf if q['class'] in ('pier', 'breakwater', 'groyne', 'quay') for g in [geo(q)] if zone.intersects(g) and g.geom_type != 'Point']
    foot = [(q, g) for q, g in seg if q['class'] in ('footway', 'path', 'pedestrian', 'steps') and zone.intersects(g) and not ({'is_tunnel', 'is_bridge', 'is_indoor', 'is_covered'} & flags(q))]; cyc = [g for q, g in seg if q['class'] == 'cycleway' and zone.intersects(g)]
    big = [e for e in E if e['cls'] != 'service']; lane = [e for e in E if e['cls'] == 'service']; deg = C.Counter(n for e in E for n in (e['a'], e['b'])); plaza = [ave.buffer(17, quad_segs=2)]
    jobs, layer = [], {}
    src = dict(road=[(e['g'].buffer(e['w'] / 2 + 6), (list(e['g'].coords), e['w'], 0)) for e in big], lane=[(e['g'].buffer(4), (list(e['g'].coords), e['w'], 0)) for e in lane], walk=[(e['g'].buffer(e['w'] / 2 + e['walk']), (list(e['g'].coords), e['w'] + 2 * e['walk'])) for e in big if e['walk'] > 0.4],
               cycle=[(g.buffer(2), list(g.coords)) for g in cyc], path=[(g.buffer(2), (list(g.coords), 4.5 if q['class'] == 'pedestrian' else 2.4)) for q, g in foot if q['subclass'] not in ('sidewalk', 'crosswalk')], pitch=[(g, g) for g in pitch], sand=[(g, g) for g in sand], pier=[(g, g) for g in pier], green=[(g, g) for g in green], plaza=[(g, g) for g in plaza], house=[(b['g'], b['g']) for b in B if b['inner']])
    trees_ = {k: STRtree([g for g, _ in v]) for k, v in src.items()}; full = zone.buffer(-10)
    for cy in range(NY):
        for cx in range(NX):
            b = box(X0 + cx * CH, Y0 + cy * CH, X0 + (cx + 1) * CH, Y0 + (cy + 1) * CH)
            if not full.intersects(b): continue
            m = b.buffer(26, join_style=2); s = sea.intersection(m)
            if s.area >= m.area - 1: continue
            d = {k: [src[k][i][1] for i in t.query(m) if src[k][i][0].intersects(m)] for k, t in trees_.items()}; d['sea'] = [s] if not s.is_empty else []; jobs.append((cx, cy, d))
    with ProcessPoolExecutor(4) as ex: G = list(ex.map(ground, jobs, chunksize=6))
    print('chunks', len(G), 'pieces', sum(len(g[2]) for g in G), 'corners', sum(len(r) for g in G for _, rr in g[2] for r in rr))
    hts = heights(sea); isl = isles(); full_asphalt = unary_union([asphalt, *[e['g'].buffer(e['w'] / 2) for e in lane if play.intersects(e['g'])]]); shapely.prepare(full_asphalt)
    extra = furniture(E, nodes, B, play, sea, ave, coast, full_asphalt, inf, la, green, sand, pitch, deg); write(play, sea, nodes, E, B, G, hts, isl, extra, OUT)
    if '--draw' in sys.argv: draw(sys.argv[sys.argv.index('--draw') + 1], G, B, E, nodes, extra, play)

if __name__ == '__main__': main()
