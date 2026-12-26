"""Purple Sector's people at the pit wall: a mechanic and the driver, our own clothes over the CC0 body of MakeHuman. The body, the
cloth and the baking are Istanbul Drive's (tools/istanbul-drive/build-people.py, body/); the helmet is the one of the car's driver.

    blender -b -noaudio --python tools/purple-sector/build-crew.py -- <clone of makehumancommunity/mpfb2> <out: public/assets/ayvago/purple-sector>

Writes crew.glb (mech, mech-mid, mech-far, pilot, pilot-mid, pilot-far: positions, bones, COLOR_0.r = what tints a part * 32, _FIST =
how far a corner of a glove moves when the hand closes), crew.webp (colour as a multiplier of the tint, times the shade in the
folds), crew-n.webp (normal x and y, how rough) and games/purple-sector/figures.ts (where the joints are, for rig.ts)."""
import importlib.util, json, math, os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); ID = os.path.join(HERE, '..', 'istanbul-drive'); sys.path[:0] = [HERE, ID]; sys.dont_write_bytecode = True
import bpy
import numpy as np
from body.crowd import belt, box, hands, neckline, throat
from body.human import B, BONES, Base, body
from body.wear import ASIS, BAG, HAIR, LEGS, SHOE, SKIN, TOP, Dress, Field, Line, Part, bump, catmull, clip, compact, noise, normals, rims, smooth
from car.crew import HEAD, helmet, visor
from car.sdf import grad, skin
spec = importlib.util.spec_from_file_location('people', os.path.join(ID, 'build-people.py')); P = importlib.util.module_from_spec(spec); spec.loader.exec_module(P)
ARGS = sys.argv[sys.argv.index('--') + 1:]; P.TILE = 1024; P.STEPS = (('', 8200), ('-mid', 2000), ('-far', 900))
P.FINE.update(hands=(4.5, 1500), helmet=(1.6, 900), visor=(1.6, 130), boots=(3.2, 900), sole=(1.2, 170), strap=(1, 24), belt=(1.2, 90), collar=(2, 130), neck=(1.4, 110), radio=(1, 40), cable=(1, 24))
# what the seven tints are here: main colour, second colour (yoke, stripes), helmet, gloves, boots; ASIS keeps its own colours
MAIN, SECOND, LID, GLOVE, BOOT = TOP, SKIN, HAIR, BAG, SHOE
one = lambda b: np.eye(len(BONES))[B[b]]

def split(d, p, g, name, kind, share=None):
    """Cuts a part along g = 0: what is above becomes a part with a tint of its own, on a clean line."""
    X = np.concatenate([p.v, p.w, p.c, p.r[:, None]], 1); n = len(BONES); A, fa = clip(X, p.f, g); C, fc = clip(X, p.f, -g); q = Part(name, A[:, :3], fa, A[:, 3:3 + n], kind, share=share or p.share); q.c, q.r = A[:, 3 + n:6 + n].copy(), A[:, 6 + n].copy(); p.v, p.f, p.w, p.c, p.r = C[:, :3], fc, C[:, 3:3 + n], C[:, 3 + n:6 + n].copy(), C[:, 6 + n].copy(); return d.add(q)
def push(p, k): p.v = p.v + normals(p.v, p.f) * np.asarray(k)[:, None]; return p

def suit(d, ease, seed, pads, cuff=.985, end=.97):
    """The fireproof overall: blouse and trousers under one belt, stand-up collar, a yoke in the second colour, stripes down the arms and legs."""
    J = lambda n: d.j[B[n]]; yb = J('waist')[1] - .085; t = d.trousers(ease=ease * .8, width=lambda k: .080 - .022 * k, seed=seed, taper=.12, hull=.75, stack=1.15 if pads else .7, end=end, kind=MAIN, waist=.070)
    p = d.top('top', d.crotch - yb + .014, cuff, neckline(.022, side=.074, back=.064, rise=.052), ease, ease * .75, .06, .92, MAIN, 1.25, seed=seed + 1); F = Field(d.spine, d.torso, 0, d.y(d.crotch), .85, .2)
    for q in (t, p): u, th, rr = d.spine.coords(q.v); k = bump(q.v[:, 1], yb + .004, .034) * (q.w[:, [B[b + e] for b in ('uar', 'far', 'han') for e in 'LR']].sum(1) < .3); q.v = d.spine.put(u, th, rr + (np.minimum(rr, F(u, th) + ease * .4) - rr) * k) # drawn in by the belt
    d.hemmed(t, .02, .004); d.hemmed(p, .02, .004)
    for e, k in (('L', 1), ('R', -1)): # seams, and knees that are worn or padded
        L = d.legs[e]; u, th, r = L.coords(t.v); m = t.v[:, 0] * k > 0; a = np.abs(np.angle(np.exp(1j * th))); kn = L.at0[1]; t.shade(1 - m * .22 * bump(np.abs(np.angle(np.exp(1j * (th - k * np.pi / 2)))), 0, .03)); q = m * smooth(.95, .72, a) * smooth(.105, .088, np.abs(u - kn - .012)); q = np.where(np.isfinite(q), q, 0)
        if pads: push(t, q * .009); t.paint(q, (.035, .035, .037), .62); t.shade(1 - .35 * m * bump(np.maximum(np.abs(u - kn - .012) / .092, a / .76), 1, .035) - .16 * q * (np.abs(((u - kn) * 45) % 1 - .5) < .10))
        else: t.shade(1 - .15 * q)
    u, th, _ = d.spine.coords(p.v); body_ = p.w[:, [B[b + e] for b in ('uar', 'far', 'han') for e in 'LR']].sum(1) < .5; zip_ = body_ * (np.abs(th) < 1) * (u > d.y(J('neck')[1] - .02)); p.shade(1 - .45 * zip_ * bump(p.v[:, 0], .010, .0022)); p.shade(1 - .22 * body_ * bump(u, d.y(J('chest')[1] + .02), .003) * (np.abs(th) < 1.3))
    # the yoke over the shoulders and a stripe that runs on down the outside of the sleeve
    arm = {e: d.arms[e].coords(p.v) for e in 'LR'}; k = smooth(.25, .75, p.w[:, [B[b + 'L'] for b in ('uar', 'far', 'han')]].sum(1) + p.w[:, [B[b + 'R'] for b in ('uar', 'far', 'han')]].sum(1)); y0 = J('uarL')[1] - .035; g = p.v[:, 1] - (y0 + .030 * smooth(.05, .16, np.abs(p.v[:, 0])) * (p.v[:, 2] > d.spine.frame(u)[0][:, 2]))
    for e, s in (('L', 1), ('R', -1)): ua, ta, ra = arm[e]; side = .024 + .020 * smooth(.10, .0, ua) - np.abs(np.angle(np.exp(1j * (ta - s * np.pi / 2)))) * ra; m = p.w[:, [B[b + e] for b in ('uar', 'far', 'han')]].sum(1); q = smooth(.35, .65, m); g = g * (1 - q) + np.maximum(side, (.02 - ua) * .5) * q
    split(d, p, g, 'yoke', SECOND, .9); u, th, r = d.spine.coords(t.v); g = np.full(len(t.v), -1.)
    for e, s in (('L', 1), ('R', -1)): ul, tl, rl = d.legs[e].coords(t.v); q = .021 - np.abs(np.angle(np.exp(1j * (tl - s * np.pi / 2)))) * rl; m = t.v[:, 0] * s > .0; g = np.where(m, np.minimum(q, (.95 - ul / d.legs[e].len) * .4 + .2), g)
    split(d, t, g, 'stripe', SECOND, .8); b = belt(d, yb + .004, .050, SECOND, ease * .4 + .0115); b.c[:] = np.where(np.abs(b.v[:, :1]) < .024, .10, 1.) * (b.v[:, 2:] > 0) + 1. * (b.v[:, 2:] <= 0); b.r[:] = .6
    # the collar stands round the neck, open a little at the throat
    y = J('neck')[1]; T = np.linspace(0, 2 * np.pi, 52, False); f = np.abs(np.angle(np.exp(1j * T))); ring, cz = throat(d, T, y + .012); sl = smooth(1.6, .5, f); rows = []
    for dy, dr in ((-.040, .021), (-.012, .013), (.014, .010), (.036, .011), (.040, .014), (.036, .018), (.010, .019), (-.020, .021), (-.050, .034), (-.072, .056)): dr -= .55 * max(0, dr - .024) * sl; rows.append(np.stack([np.sin(T) * (ring + dr + .006 * sl), y + dy + .010 * smooth(1.5, 3, f) - .020 * sl, cz + np.cos(T) * (ring + dr + .006 * sl) + .006 * sl], 1))
    c = d.solid('collar', rows, lambda v: d.nearest(v), SECOND, rough=.8, caps=(False, False)); c.shade(1 - .35 * bump(c.v[:, 0], 0, .002) * (c.v[:, 2] > cz)); c.shade(1 - .25 * bump(c.v[:, 1] - y - .010 * smooth(1.5, 3, np.abs(np.arctan2(c.v[:, 0], c.v[:, 2] - cz))) + .020 * smooth(1.6, .5, np.abs(np.arctan2(c.v[:, 0], c.v[:, 2] - cz))), .028, .002)); d.add(c); return yb

def lid(d, black=False):
    """The full-face helmet of the car's driver, its visor shut, over a fireproof hood."""
    w = d.w[:13380, B['head']]; H = d.v[:13380][w > .9]; mid = np.array([0, (H[:, 1].max() + H[:, 1].min()) / 2 + .012, (H[:, 2].max() + H[:, 2].min()) / 2 - .002]); f = lambda p: helmet((p - mid) / 1.02 + HEAD) * 1.02; V, F = skin(f, mid - (.150, .150, .185), mid + (.150, .165, .185), .0044); W = np.tile(one('head'), (len(V), 1)); n = grad(f, V); q = (V - mid) / 1.02; q[:, 0] = np.abs(q[:, 0]); k = visor(q)
    p = Part('helmet', V, F, W, LID, rough=.24, share=1.5); down = q[:, 1] < -.095; p.paint(down * (n[:, 1] < -.5), (.05, .05, .05), .9); a = np.abs(V[:, 0]) / 1.02; band = smooth(.030, .027, np.abs(a - .040)) * (q[:, 1] > .02); p.shade(1 - .30 * bump(k, .0015, .0016)); p.paint(band * (n[:, 1] > -.2) * (k > .004), (.12, .12, .13)); g = -k; v = split(d, p, g, 'visor', ASIS, 1.); d.add(p); v.c[:] = (.020, .022, .030); v.r[:] = .10
    y = d.j[B['neck']][1]; T = np.linspace(0, 2 * np.pi, 36, False); rows = []
    for dy in (-.050, -.030, -.012, .006, .024, .042, .060, .080): ring, cz = throat(d, T, y + max(dy, -.012)); ring = np.minimum(ring, .072) + .005 + .10 * max(0, -.012 - dy); rows.append(np.stack([np.sin(T) * ring, 0 * T + y + dy, cz + np.cos(T) * ring], 1))
    s = d.solid('neck', rows, lambda v: d.nearest(v), ASIS, (.050, .050, .055), .95, share=.8, caps=(False, False)); s.shade(1 + .2 * np.sin(s.v[:, 1] * 700)); d.add(s); return mid

def gloves(d, pads):
    """The hands in thin fireproof gloves: seams along the fingers, a pad over the knuckles, a tight cuff."""
    p = hands(d); p.kind = GLOVE; p.r[:] = .72; push(p, np.full(len(p.v), .0021 if pads else .0014)); n = normals(p.v, p.f)
    for e, s in (('L', 1), ('R', -1)):
        h = d.j[B['han' + e]]; m = p.v[:, 0] * s > 0; dn = h[1] - p.v[:, 1]; out = n[:, 0] * s; kn = d.h['knuckles']; q = np.min([np.linalg.norm(p.v - (kn[f'{f}_01_{e.lower()}'] + (s * .012, 0, 0)), axis=1) for f in ('index', 'middl' + 'e' if f"middle_01_{e.lower()}" in kn else 'index', 'ring', 'pinky') if f'{f}_01_{e.lower()}' in kn], 0)
        k = m * smooth(.021, .014, q) * smooth(.1, .5, out); push(p, k * .0035) if pads else None; p.paint(k, (.32, .32, .33), .5); p.paint(m * smooth(-.004, -.010, dn), (.45, .45, .46)); p.shade(1 - .30 * m * bump(dn, -.004, .003) - .16 * m * (out < -.3) * (np.sin(p.v[:, 1] * 1300) > .2))
    return p

def boots(d, high, sole, thick, pads):
    """Boots that follow the foot: the close layer over it, eased and rounded; a racing boot has a thin sole that climbs the heel, laces under a tongue and a strap round the ankle."""
    ups, sols = [], []; w = d.tw[:, [B[a + e] for a in ('foo', 'bal', 'cal') for e in 'LR']].sum(1)
    for e, k in (('L', 1), ('R', -1)):
        a, bl = d.j[B['foo' + e]], d.j[B['bal' + e]]; dr = (bl - a) * (1, 0, 1); dr /= np.linalg.norm(dr); sd = np.array([dr[2], 0, -dr[0]]) * k  # outwards
        ok = (w > .5) & (d.tv[:, 0] * k > 0) & (d.tv[:, 1] < high + .06); X, W = compact(np.concatenate([d.tv, d.tw], 1), [q for q in d.tf if ok[q].all()])[:2]; X, F = catmull(X, W); X, F = clip(X, F, high - X[:, 1]); v, W = X[:, :3].copy(), X[:, 3:]; n = normals(v, F); v += n * (thick * (1 + .5 * smooth(.10, .02, v[:, 1])))[:, None]; E = {}
        for q in F:
            for i in range(len(q)): E.setdefault(q[i], set()).add(q[(i + 1) % len(q)]); E.setdefault(q[(i + 1) % len(q)], set()).add(q[i])
        rim = set(i for l in rims(F) for i in l); I = [np.array(list(E[i])) for i in range(len(v))]; toe = smooth(.02, .06, (v - bl) @ dr)
        for _ in range(70): m = np.array([v[j].mean(0) for j in I]); s = np.clip(.20 + .5 * toe, 0, .6); s[list(rim)] = 0; v = v + (m - v) * s[:, None] # toes under leather are one round front
        v[:, 1] = np.maximum(v[:, 1], .001); q, o, y = (v - a) @ dr, (v - a) @ sd, v[:, 1]; p = Part('boots', v, F, W, BOOT, rough=.42 if pads else .5, share=2.6 if pads else 6.); n = normals(v, F); L0, L1 = q.min(), q.max(); t = (q - L0) / (L1 - L0)
        if pads: # a work boot: dark, a toe cap, stitched
            p.shade(1 - .4 * bump(t, .74, .012) * (y < .08) - .25 * bump(y, .10, .003)); p.paint(smooth(.76, .79, t), (.72, .72, .72), .35)
        else:
            ank = d.legs[e].at0[-1]; front = np.clip(n @ dr, 0, 1) + np.clip(n[:, 1], 0, 1) * (t > .3); mid = np.abs(o - .010 * t)
            p.paint(smooth(.80, .815, t), (.045, .045, .05), .8); p.paint(smooth(.20, .185, t) * smooth(.075, .068, y), (.045, .045, .05), .8) # suede at the toe and round the heel
            flank = smooth(.35, .5, np.abs(n @ sd)); p.paint(flank * smooth(.012, .009, np.abs((y - .030) - (t - .50) * .10)) * smooth(.18, .2, t) * smooth(.80, .78, t), (.045, .045, .05), .5); p.paint(flank * smooth(.0045, .003, np.abs((y - .049) - (t - .50) * .10)) * smooth(.18, .2, t) * smooth(.74, .72, t), (.045, .045, .05), .5) # two stripes along the side
            tongue = smooth(.017, .0155, mid) * smooth(.045, .055, y) * smooth(.74, .72, t) * smooth(.25, .5, front); p.paint(tongue, (.045, .045, .05), .85); s = y * .55 - q * .84; lace = tongue * smooth(.0019, .0011, np.abs(((s / .0125) % 1) - .5) * .0125) * (y < high - .030); p.paint(lace, (1.15, 1.15, 1.15), .9)
            p.shade(1 - .4 * bump(mid, .0175, .0012) * smooth(.045, .055, y) * smooth(.74, .72, t) - .3 * bump(t, .808, .004) - .3 * bump(y, high - .012, .0022)); p.paint(smooth(high - .012, high - .010, y), (.045, .045, .05), .9)
            for h, wd in ((high - .040, .0135),): # the strap
                b = smooth(wd, wd - .001, np.abs(y - h - .10 * np.clip(t - .3, 0, .3) * 0)) * (t < .62); push(p, b * .0022); p.paint(b, (.045, .045, .05), .6); p.paint(b * smooth(.020, .018, np.abs(q - .012)) * (n @ sd > .2) * smooth(wd - .003, wd - .005, np.abs(y - h)), (1.1, 1.1, 1.1), .45)
        low = v[(v[:, 1] < .030)]; T = np.linspace(0, 2 * np.pi, 56, False); c = np.array([(L0 + L1) / 2, 0]); Q = np.stack([(low - a) @ dr - c[0], (low - a) @ sd], 1); Q[:, 1] -= .0; D = np.stack([np.cos(T), np.sin(T)], 1); C = np.array([c[0] * 0 + 0, np.median(Q[:, 1])]); far = np.array([((Q - C) @ u * (np.abs((Q - C) @ np.array([-u[1], u[0]])) < .010)).max() for u in D]); far = far * .5 + (np.roll(far, 1) + np.roll(far, -1)) * .25; rows = []; at = lambda r, y: a * (1, 0, 1) + dr * (c[0] + (C[0] + D[:, :1] * r[:, None])) + sd * (C[1] + D[:, 1:] * r[:, None]) + np.stack([0 * T, y, 0 * T], 1)
        tx = D[:, 0] * far; lift = (.016 if not pads else .004) * smooth(.75, 1., -tx / (L1 - L0) * 2) + .009 * smooth(.6, 1., tx / (L1 - L0) * 2); rows = [at(far * .90, -sole + lift * .4), at(far + .0015, -sole + .002 + lift * .5), at(far + .003, -sole * .3 + lift * .8), at(far + .0032, .008 + lift), at(far + .0008, .0095 + lift), at(far * .80, .012 + lift), at(far * .30, .012 + lift)]
        ax = lambda x, a=a, bl=bl, dr=dr, e=e: one('foo' + e)[None] * (1 - smooth(-.02, .03, (x - bl) @ dr))[:, None] + one('bal' + e)[None] * smooth(-.02, .03, (x - bl) @ dr)[:, None]
        z = d.solid('sole', rows, ax, ASIS, (.055, .055, .060) if pads else (.62, .61, .60), .85); ups.append(p); sols.append(z)
    for l in (ups, sols): l[0].join(l[1]); d.add(l[0])
    d.lift = sole

def mech(base):
    d = Dress(body(base, 'male', .18, .02, .34, 1.80, fist=True)); yb = suit(d, .017, 41, True, end=1.0); lid(d); gloves(d, True); boots(d, .155, .024, .0060, True)
    c = d.j[B['waist']]; bz = d.torso[(np.abs(d.torso[:, 1] - yb) < .04)][:, 2].min() - .030; r = d.solid('radio', box((.085, yb + .02, bz - .012), (.062, .115, .034), .35, 14), 'pelvis', ASIS, (.045, .045, .05), .5); d.add(r); return d
def pilot(base):
    d = Dress(body(base, 'male', .06, -.22, .24, 1.77, fist=True)); suit(d, .010, 61, False, end=.93); lid(d); gloves(d, False); boots(d, .172, .010, .0042, False); return d
CREW = dict(mech=mech, pilot=pilot)

if ARGS[0] == '--part':
    bpy.ops.wm.read_factory_settings(use_empty=True); P.HEROES.clear(); P.HEROES.update(CREW); base = Base(ARGS[1])
    for n in ARGS[3:]: P.figure(n, base, ARGS[2])
elif ARGS[0] == '--join':
    from body.shell import glb
    tmp, out = ARGS[1:3]; S = np.zeros((P.TILE, 2 * P.TILE, 6)); nodes, lines = {}, []
    for i, n in enumerate(CREW):
        z = np.load(os.path.join(tmp, n + '.npz')); S[:, i * P.TILE:(i + 1) * P.TILE] = z['pic']; lines.append(f"  {n}: {{ tall: {float(z['tall']):.3f}, joints: {json.dumps([round(float(a), 4) for a in z['J'].reshape(-1)])} }},\n")
        for k, (sfx, _) in enumerate(P.STEPS): nodes[n + sfx] = P.corners(z, k, (i, 0, 2, 1))
    print('crew.glb', glb(os.path.join(out, 'crew.glb'), nodes) // 1024, 'KB', P.pictures(S, out, 'crew'), 'KB', flush=True)
    open(os.path.join(HERE, '..', '..', 'games', 'purple-sector', 'figures.ts'), 'w').write('// Written by tools/purple-sector/build-crew.py: the bones and where the two figures of crew.glb have their joints (metres, facing +z, feet on y = 0).\nexport const BONES = ' + json.dumps(list(BONES)).replace('"', "'") + ' as const;\nexport const FIGURES = {\n' + ''.join(lines) + '} as const;\n')
else:
    with tempfile.TemporaryDirectory() as tmp:
        run = lambda *a: subprocess.Popen([bpy.app.binary_path, '-b', '-noaudio', '--python-exit-code', '1', '--python', os.path.abspath(__file__), '--', *a]); jobs = [run('--part', os.path.abspath(ARGS[0]), tmp, n) for n in CREW]
        if any([j.wait() for j in jobs]) or run('--join', tmp, os.path.abspath(ARGS[1])).wait(): sys.exit(1)
