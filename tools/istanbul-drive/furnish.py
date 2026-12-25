# Istanbul Drive: what stands on the ground (crossings, signals, trees, lamps, stops, walls, places) and the
# file the game reads. Used by build-map.py.
import collections as C, gzip, json, math, struct
import numpy as np, shapely
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from common import *

PLANE, PINE, CYPRESS, PALM, LIME, SHRUB = range(6)

def furniture(E, nodes, B, play, sea, ave, coast, asphalt, inf, land, green, sand, pitch, deg):
    big = [(i, e) for i, e in enumerate(E) if e['cls'] != 'service']; et = STRtree([e['g'] for _, e in big]); near = play.buffer(120)
    pts = lambda *k: [g for q in inf if q['class'] in k for g in [geo(q)] if g.geom_type == 'Point' and near.contains(g)]
    # crossings: where on which street
    cross = []
    for p in pts('crossing'):
        k = et.nearest(p); i, e = big[k]
        if e['g'].distance(p) > 5 or e['w'] < 4.5: continue
        s = e['g'].project(p)
        if any(j == i and abs(t - s) < 6 for j, t in cross): continue
        cross.append((i, s))
    # junctions with lights
    lights = pts('traffic_signals'); lt = STRtree(lights); J = C.defaultdict(list)
    for i, e in big: J[e['a']].append(i); J[e['b']].append(i)
    sig = np.zeros(len(nodes), int)
    for n, l in J.items():
        if len(l) >= 3 and max(E[i]['w'] for i in l) > 8 and len(lt.query(Point(nodes[n]).buffer(19), predicate='intersects')): sig[n] = 1
    junction = unary_union([Point(nodes[n]).buffer(max(E[i]['w'] for i in l) / 2 + 7) for n, l in J.items() if len(l) >= 3]); shapely.prepare(junction)
    zebra = unary_union([E[i]['g'].interpolate(s).buffer(E[i]['w'] / 2 + 5) for i, s in cross]); shapely.prepare(zebra)
    ht = STRtree([b['g'] for b in B]); HG = [b['g'] for b in B]; free = lambda p, r: not len(ht.query(p.buffer(r), predicate='intersects'))
    trees, lamps = [], []; seen = set()
    def plant(p, kind, size, apart=4.0):
        k = (round(p.x / apart), round(p.y / apart))
        if any((k[0] + a, k[1] + b) in seen for a in (-1, 0, 1) for b in (-1, 0, 1)) and apart > 3: return
        seen.add(k); trees.append((p.x, p.y, kind, size))
    side = lambda e, s, off: (lambda a, b: Point(a.x + (b.y - a.y) / max(a.distance(b), 1e-6) * off, a.y - (b.x - a.x) / max(a.distance(b), 1e-6) * off))(e['g'].interpolate(s), e['g'].interpolate(min(s + 0.5, e['g'].length)) if s + 0.5 <= e['g'].length else e['g'].interpolate(s))
    for i, e in big:
        L = e['g'].length; one = e['one']; main = e['name'] == AVENUE and one and ave.distance(e['g']) < 2; shore = e['name'] in COAST
        if not play.intersects(e['g']): continue
        if main:                          # the old plane trees on both kerbs
            for s in np.arange(4, L - 2, 9.5):
                for o in (1, -1):
                    p = side(e, s + (o > 0) * 3.2, o * (e['w'] / 2 + 1.25)); r = rnd(p.x * 7, p.y * 7)
                    if r < 0.88 and not junction.contains(p) and not zebra.contains(p) and free(p, 2.2) and not asphalt.contains(p.buffer(0.5)): plant(p, PLANE, 0.8 + r * 0.45, 3.4)
        elif shore:
            for s in np.arange(6, L - 2, 12):
                p = side(e, s, -(e['w'] / 2 + 1.5)); r = rnd(p.x * 7, p.y * 7)
                if r < 0.8 and not junction.contains(p) and not zebra.contains(p) and free(p, 2) and not asphalt.contains(p): plant(p, PALM if 0.3 < rnd(e['a'], 3) < 0.65 else PINE if rnd(e['a'], 3) > 0.65 else PLANE, 0.75 + r * 0.4)
        elif e['walk'] > 1.5 and e['w'] > 6:
            for s in np.arange(7, L - 5, 13):
                for o in (1, -1):
                    p = side(e, s + o * 2.5, o * (e['w'] / 2 + 0.8)); r = rnd(p.x * 7, p.y * 7)
                    if r < 0.42 and not junction.contains(p) and not zebra.contains(p) and free(p, 1.6) and not asphalt.contains(p.buffer(0.3)): plant(p, LIME if r < 0.3 else PLANE, 0.55 + rnd(p.x, p.y) * 0.4)
        step = 27 if main else 30 if shore else 34
        for n, s in enumerate(np.arange(step / 2, L, step)):
            for o in ((1, -1) if main else (1,) if shore else ((1, -1)[n % 2],)):
                p = side(e, s, o * (e['w'] / 2 + 0.55)); q = e['g'].interpolate(s)
                if near.contains(p) and free(p, 0.5) and not asphalt.contains(p): lamps.append((p.x, p.y, math.atan2(q.y - p.y, q.x - p.x), 1 if main else 2 if shore else 0))
    for q in land:
        if q['subtype'] != 'tree': continue
        g = geo(q)
        if not near.intersects(g): continue
        l = [g] if g.geom_type == 'Point' else [g.interpolate(s) for s in np.arange(0, g.length, 7)] if g.geom_type == 'LineString' else []
        for p in l:
            r = rnd(p.x * 7, p.y * 7)
            if free(p, 1.2) and not asphalt.contains(p): plant(p, PINE if r < 0.35 else PLANE if r < 0.7 else LIME, 0.65 + r * 0.4, 3.5)
    park = unary_union([g for g in green if near.intersects(g)]).difference(unary_union([*[g.buffer(2) for g in pitch], *[g.buffer(3) for g in sand]])); shapely.prepare(park); wet = sea.buffer(9); shapely.prepare(wet); shapely.prepare(near)
    x0, y0, x1, y1 = near.bounds; n = 0
    for gx in np.arange(x0, x1, 13.0):
        for gy in np.arange(y0, y1, 13.0):
            a, b, r = rnd(gx, gy, 1), rnd(gx, gy, 2), rnd(gx, gy, 3); p = Point(gx + a * 12, gy + b * 12)
            if not near.contains(p) or wet.contains(p) or asphalt.distance(p) < 1.6: continue
            inp = park.contains(p)
            if r > (0.62 if inp else 0.66) or not free(p, 1.9): continue
            shore = coast.distance(p) < 160; q = rnd(gx, gy, 4)
            plant(p, (PINE if q < (0.55 if shore else 0.35) else PALM if shore and q < 0.68 else PLANE if q < 0.8 else CYPRESS if q < 0.9 else LIME) if inp else (LIME if q < 0.45 else PINE if q < 0.6 else CYPRESS if q < 0.72 else PALM if q < 0.76 else SHRUB), (0.7 if inp else 0.5) + rnd(gx, gy, 5) * 0.5)
    stops = []
    for p in pts('bus_stop'):
        k = et.nearest(p); i, e = big[k]
        if e['g'].distance(p) > 16 or e['w'] < 6: continue
        s = e['g'].project(p); q = e['g'].interpolate(s); t = e['g'].interpolate(min(s + 1, e['g'].length)); right = (t.x - q.x) * (p.y - q.y) - (t.y - q.y) * (p.x - q.x) < 0
        if not any(j == i and abs(u - s) < 25 for j, u, _ in stops): stops.append((i, s, 1 if right else -1))
    walls = []
    for q in inf:
        if q['class'] not in ('wall', 'fence', 'retaining_wall', 'hedge', 'city_wall', 'handrail', 'guard_rail'): continue
        g = geo(q)
        for l in ([g] if g.geom_type == 'LineString' else [g.exterior] if g.geom_type == 'Polygon' else []):
            if play.intersects(l) and l.length > 3:
                for m in lines(l.simplify(0.2).difference(asphalt.buffer(0.3))):
                    if m.length > 2: walls.append((1 if q['class'] in ('fence', 'handrail', 'guard_rail') else 2 if q['class'] == 'hedge' else 0, list(m.coords)))
    benches = [(p.x, p.y) for p in pts('bench') if not asphalt.contains(p)]
    print('crossings', len(cross), 'signals', int(sig.sum()), 'trees', len(trees), C.Counter(t[2] for t in trees), 'lamps', len(lamps), 'stops', len(stops), 'walls', len(walls), 'benches', len(benches))
    return dict(cross=cross, sig=sig, trees=trees, lamps=lamps, stops=stops, walls=walls, benches=benches)

def rails():
    out = []
    for q in rows('segment'):
        if q['subtype'] == 'rail' and q['class'] == 'standard_gauge' and name(q) == 'Marmaray': out.append(geo(q))
    return out

class Pack:
    """Header (JSON: name, type, offset, length) and the arrays behind it, gzipped."""
    def __init__(s): s.h, s.d, s.n = {}, [], 0
    def add(s, k, a, t):
        a = np.asarray(a).astype(t); b = a.tobytes(); pad = -len(b) % 4; s.h[k] = [np.dtype(t).str[1:], s.n, len(a)]; s.d.append(b + b'\0' * pad); s.n += len(b) + pad
    def write(s, path, meta):
        head = json.dumps(dict(meta, arrays=s.h), ensure_ascii=False, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
        raw = struct.pack('<4sI', b'IDM1', len(head)) + head + b''.join(s.d); z = gzip.compress(raw, 9, mtime=0); open(path, 'wb').write(z); return len(raw), len(z)

def write(play, sea, nodes, E, B, G, hts, isl, X, out):
    p = Pack(); names = sorted({e['name'] for e in E}); ni = {n: i for i, n in enumerate(names)}
    cm = lambda v: np.round(np.asarray(v, float) * 100).astype(int)
    def run(k, rings, scale=100, t='i4'):         # many lines of points: lengths, then differences from point to point
        p.add(k + 'N', [len(r) for r in rings], 'u2'); a = np.concatenate([np.diff(np.round(np.asarray(r, float) * scale).astype(int), axis=0, prepend=[[0, 0]]) for r in rings]); p.add(k + 'X', a[:, 0], t); p.add(k + 'Y', a[:, 1], t)
    p.add('height', np.round(hts.ravel() * 50), 'i2'); p.add('isleH', np.round(isl['h'].ravel() * 10), 'u2')
    p.add('nodeX', cm([n[0] for n in nodes]), 'i4'); p.add('nodeY', cm([n[1] for n in nodes]), 'i4'); p.add('nodeS', X['sig'], 'u1')
    p.add('edgeA', [e['a'] for e in E], 'u2'); p.add('edgeB', [e['b'] for e in E], 'u2'); p.add('edgeW', [round(e['w'] * 20) for e in E], 'u2'); p.add('edgeS', [e['speed'] for e in E], 'u1'); p.add('edgeName', [ni[e['name']] for e in E], 'u2')
    p.add('edgeC', [DRIVE.index(e['cls']) for e in E], 'u1'); p.add('edgeL', [e['lf'] | e['lb'] << 3 | e['park'] << 6 for e in E], 'u1'); p.add('edgeF', [int(e['one']) | int(e['net']) << 1 | int(e['link']) << 2 for e in E], 'u1'); p.add('edgeK', [round(e['walk'] * 20) for e in E], 'u1'); run('edge', [e['pts'] for e in E])
    p.add('crossE', [c[0] for c in X['cross']], 'u2'); p.add('crossS', [round(c[1] * 10) for c in X['cross']], 'u2')
    p.add('stopE', [c[0] for c in X['stops']], 'u2'); p.add('stopS', [round(c[1] * 10) for c in X['stops']], 'u2'); p.add('stopD', [c[2] for c in X['stops']], 'i1')
    at = lambda x, y: int((y - Y0) // CH) * NX + int((x - X0) // CH)
    # houses, sorted by chunk
    H = []
    for b in B:
        c = b['g'].centroid; H.append((max(0, min(NX * NY - 1, at(min(max(c.x, X0), X0 + NX * CH - 1), min(max(c.y, Y0), Y0 + NY * CH - 1)))), b))
    H.sort(key=lambda h: h[0]); p.add('houseC', np.bincount([h[0] for h in H], minlength=NX * NY), 'u2'); hn = sorted({h[1]['name'] for h in H}); hi = {n: i for i, n in enumerate(hn)}
    p.add('houseF', [h[1]['fl'] for h in H], 'u1'); p.add('houseU', [h[1]['use'] | h[1]['roof'] << 4 | int(h[1]['inner']) << 6 | int(h[1]['ave']) << 7 for h in H], 'u1'); p.add('houseR', [h[1]['seed'] for h in H], 'u2'); p.add('houseS', [len(h[1]['shops']) for h in H], 'u1'); p.add('shop', [s for h in H for s in h[1]['shops']], 'u1')
    run('house', [np.array(h[1]['g'].exterior.coords)[:-1] for h in H])
    # the ground
    p.add('groundC', [g[1] * NX + g[0] for g in G], 'u2'); p.add('groundN', [len(g[2]) for g in G], 'u2'); p.add('pieceK', [c for g in G for c, _ in g[2]], 'u1'); p.add('pieceR', [len(r) for g in G for _, r in g[2]], 'u1'); run('ring', [r for g in G for _, rr in g[2] for r in rr], 64, 'i2')
    o = lambda k, l, cols: [p.add(k + c, [f(v) for v in l], t) for c, f, t in cols]
    q = sorted(X['trees'], key=lambda t: (at(t[0], t[1]), t[2])); p.add('treeC', np.bincount([at(t[0], t[1]) for t in q], minlength=NX * NY), 'u2')
    o('tree', q, [('X', lambda t: round((t[0] - X0) % CH * 100), 'u2'), ('Y', lambda t: round((t[1] - Y0) % CH * 100), 'u2'), ('K', lambda t: t[2], 'u1'), ('S', lambda t: min(255, round(t[3] * 160)), 'u1')])
    q = sorted(X['lamps'], key=lambda t: at(t[0], t[1])); p.add('lampC', np.bincount([at(t[0], t[1]) for t in q], minlength=NX * NY), 'u2')
    o('lamp', q, [('X', lambda t: round((t[0] - X0) % CH * 100), 'u2'), ('Y', lambda t: round((t[1] - Y0) % CH * 100), 'u2'), ('A', lambda t: round((t[2] % (2 * math.pi)) / (2 * math.pi) * 255), 'u1'), ('K', lambda t: t[3], 'u1')])
    p.add('wallK', [w[0] for w in X['walls']], 'u1'); run('wall', [w[1] for w in X['walls']]); o('bench', X['benches'], [('X', lambda t: round(t[0] * 100), 'i4'), ('Y', lambda t: round(t[1] * 100), 'i4')])
    run('play', [np.array(play.simplify(1).exterior.coords)[:-1]]); r = [np.array(g.intersection(play.buffer(500)).coords) for g in rails() if g.intersection(play.buffer(500)).geom_type == 'LineString']; run('rail', [a for a in r if len(a) > 1])
    coast = [np.array(l.coords) for l in lines(sea.intersection(play.buffer(420)).boundary.difference(play.buffer(418).boundary.buffer(1)).simplify(0.3))]; run('coast', [a for a in coast if len(a) > 1])
    named = [(i, h[1]) for i, h in enumerate(H) if h[1]['inner'] and (h[1]['use'] in (8, 9) or 'Köşk' in h[1]['name']) and h[1]['name']]   # sights only: no shop's or firm's name
    meta = dict(source='© OpenStreetMap contributors, ODbL 1.0 (openstreetmap.org/copyright), via Overture Maps 2026-12-16; heights: SRTM (public domain)', chunk=CH, x0=X0, y0=Y0, nx=NX, ny=NY, ts=TS, tx=TX, ty=TY, isle={k: round(v, 3) for k, v in isl.items() if k != 'h'}, streets=names, places=[(i, h['name']) for i, h in named])
    a, b = p.write(out + '/map.bin', meta); print('map.bin', a, '->', b); 
    size = {k: v[2] * int(v[0][-1]) for k, v in p.h.items()}; print({k: v for k, v in sorted(size.items(), key=lambda x: -x[1])[:14]})

def draw(path, G, B, E, nodes, X, play):
    """A picture of the result, to look over."""
    from PIL import Image, ImageDraw
    k = 2.0; x0, y0, x1, y1 = [float(v) for v in (globals().get('VIEW') or (-300, -300, 500, 500))]; im = Image.new('RGB', (int((x1 - x0) * k), int((y1 - y0) * k)), (120, 170, 210)); d = ImageDraw.Draw(im); P = lambda c: [((x - x0) * k, (y1 - y) * k) for x, y in c]
    col = {0: (214, 206, 190), 1: (74, 76, 80), 2: (190, 186, 180), 3: (134, 178, 104), 4: (236, 220, 170), 5: (70, 130, 190), 6: (205, 196, 176), 7: (180, 110, 80), 8: (160, 160, 160), 9: (206, 200, 192), 10: (150, 170, 120), 11: (120, 116, 110), 12: (100, 102, 106)}
    for cx, cy, l in G:
        o = np.array([X0 + cx * CH, Y0 + cy * CH])
        for c, r in l:
            d.polygon(P(r[0] + o), fill=col[c])
    for cx, cy, l in G:                   # holes belong to other pieces: paint small pieces again on top
        o = np.array([X0 + cx * CH, Y0 + cy * CH])
        for c, r in sorted(l, key=lambda q: -Polygon(q[1][0]).area): d.polygon(P(r[0] + o), fill=col[c])
    for b in B: d.polygon(P(b['g'].exterior.coords), fill=(200, 130, 100) if b['roof'] == 1 else (240, 200, 90) if b['shops'] else (228, 228, 232), outline=(90, 90, 90))
    for t in X['trees']: x, y = P([t[:2]])[0]; r = 2 + t[3] * 3; d.ellipse((x - r, y - r, x + r, y + r), fill=[(60, 130, 50), (30, 100, 60), (20, 80, 40), (120, 160, 40), (100, 160, 70), (130, 170, 90)][t[2]])
    for t in X['lamps']: x, y = P([t[:2]])[0]; d.ellipse((x - 1.5, y - 1.5, x + 1.5, y + 1.5), fill=(255, 240, 120))
    for i, s in X['cross']: q = E[i]['g'].interpolate(s); x, y = P([(q.x, q.y)])[0]; d.rectangle((x - 4, y - 4, x + 4, y + 4), outline=(255, 255, 255))
    for n, s in enumerate(X['sig']):
        if s: x, y = P([nodes[n]])[0]; d.ellipse((x - 5, y - 5, x + 5, y + 5), fill=(255, 40, 40))
    im.save(path)
