"""Istanbul Drive's people on the pavements: four plain figures of our own, made to be drawn many times over.

    blender -b -noaudio --python tools/istanbul-drive/build-people.py -- public/assets/ayvago/istanbul-drive

Writes people.glb: nodes man, woman, coat, elder. One material: corner colours (shade) as gamma 2.2; uv.x = the part of the
body (0 trunk, 1 head, 2 3 upper arms left right, 4 5 forearms, 6 7 thighs, 8 9 shins, 10 skirt) times 10 plus what it wears
(0 skin, 1 hair, 2 top, 3 legs, 4 shoes, 5 bag); uv.y how rough, 0 ... 250. The game bends them at the joints (folk.ts).
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'purple-sector')]
import bpy
import numpy as np
from body.shell import Mesh, shade, write, part_mesh
from body.bits import Bit

OUT = sys.argv[sys.argv.index('--') + 1:][0]; bpy.ops.wm.read_factory_settings(use_empty=True)
SKIN, HAIR, TOP, LEGS, SHOE, BAG = range(6); W = (1, 1, 1)
def ring(l, w, h, a, b, n, sq=0.0):         # an oval at a height: half depth, half width; sq: how square
    t = 2 * np.pi * (np.arange(n) + .5) / n; c, s = np.cos(t), np.sin(t); k = 1 + sq * (np.abs(c * s) * 2) ** 2; return np.stack([l + a * c * k, w + b * s * k, np.full(n, h)], 1)
def tube(b, rows, part, wear, n=8, rough=.85, sq=0.0, caps=(True, True), tone=1.0): b.sheet(np.array([ring(*r, n, sq) for r in rows]), (tone,) * 3, part * 10 + wear, rough, loop=True, caps=caps); return b

def figure(kind):
    b = Bit(); fem, coat, old = kind == 'woman', kind == 'coat', kind == 'elder'; sh, hip, bel = (.165, .150, .105) if fem else (.195, .135, .15 if old else .125)
    # the trunk, from the hips to the neck
    rows = [(0, 0, .86, .085, hip * .94), (.0, 0, .93, .105, hip * 1.02), (.005, 0, 1.03, bel * .95, hip * .92), (.012, 0, 1.14, .10 if not old else .135, hip * .92 if fem else .15), (.012, 0, 1.27, .118 if fem else .115, sh * .93), (0, 0, 1.38, .098, sh * 1.03), (-.008, 0, 1.445, .07, sh * .72), (-.008, 0, 1.475, .048, .062)]
    tube(b, rows, 0, TOP, 12, .88, .10); tube(b, [(-.004, 0, 1.45, .05, .05), (.008, 0, 1.55, .047, .047)], 0, SKIN, 8, .6, caps=(False, False))
    if not fem: tube(b, [(0, 0, .80, .088, hip * .92), (0, 0, .90, .104, hip * 1.0), (0, 0, .955, .106, hip * 1.0)], 0, LEGS, 12, .9, .1, (True, False), .92)
    # the head: skull, face, nose, ears, hair
    tube(b, [(.016, 0, 1.515, .035, .035), (.030, 0, 1.54, .062, .052), (.020, 0, 1.58, .083, .066), (.012, 0, 1.63, .092, .074), (.006, 0, 1.68, .094, .077), (0, 0, 1.725, .080, .066), (-.002, 0, 1.752, .045, .038)], 1, SKIN, 12, .55); b.orb((.108, 0, 1.612), .014, W, (1, .8, 1.5), 6, 4, 10 + SKIN, .55)
    for e in (1, -1): b.orb((.005, e * .077, 1.625), .018, W, (.8, .5, 1.4), 6, 4, 10 + SKIN, .6); b.box((.092, e * .030, 1.648), (.012, .024, .009), (.05, .04, .04), 10 + HAIR, .2)
    back = 1.50 if fem else 1.60; hair = [(-.052, 0, back, .035 if fem else .03, .062 if fem else .05), (-.040, 0, (back + 1.66) / 2, .062, .078), (-.018, 0, 1.665, .084, .084), (-.006, 0, 1.715, .092, .080), (-.004, 0, 1.76, .070, .060), (-.004, 0, 1.778, .025, .022)]; tube(b, hair, 1, HAIR, 12, .7)
    if old: tube(b, [(.004, 0, 1.70, .104, .088), (.004, 0, 1.73, .104, .088), (-.002, 0, 1.775, .080, .068), (-.002, 0, 1.785, .02, .02)], 1, LEGS, 12, .9); b.box((.105, 0, 1.706), (.09, .13, .012), W, 10 + LEGS, .9)
    # the arms hang from the shoulders, the hands slightly ahead
    for e, up, lo in ((1, 2, 4), (-1, 3, 5)):
        x = e * (sh + .022); k = .86 if fem else 1; tube(b, [(-.004, x - e * .02, 1.425, .040 * k, .036 * k), (-.004, x, 1.39, .055 * k, .050 * k), (-.004, x + e * .010, 1.27, .047 * k, .044 * k), (0, x + e * .014, 1.13, .041 * k, .039 * k)], up, TOP, 8, .88)
        sleeve = TOP if kind != 'man' else SKIN; tube(b, [(0, x + e * .014, 1.15, .040 * k, .038 * k), (.012, x + e * .014, 1.03, .037 * k, .034 * k), (.026, x + e * .010, .905, .027 * k, .025 * k)], lo, sleeve, 8, .85 if sleeve == TOP else .6); tube(b, [(.027, x + e * .010, .915, .024, .018), (.034, x + e * .006, .87, .038, .017), (.044, x, .81, .034, .015), (.046, x, .785, .014, .010)], lo, SKIN, 7, .6)
    # legs, shoes; a skirt or the skirts of a coat
    for e, up, lo in ((1, 6, 8), (-1, 7, 9)):
        x = e * hip * .56; bare = fem; tube(b, [(0, x, .93, .072, .066), (.004, x, .84, .080, .072), (.006, x, .68, .064, .058), (.008, x, .50, .050, .047)], up, LEGS, 8, .9, .1); tube(b, [(.008, x, .52, .050, .047), (-.004, x, .38, .052, .047), (-.006, x, .22, .040, .038), (-.004, x, .085, .040 if not bare else .030, .038 if not bare else .028)], lo, SKIN if bare else LEGS, 8, .6 if bare else .9, .1)
        b.sheet(np.array([ring(l, x, h, a, w, 8, .2) for l, h, a, w in ((.045, .0, .135, .044), (.045, .035, .138, .046), (.028, .070, .110, .043), (-.012, .105, .052, .042))]), W, lo * 10 + SHOE, .5, loop=True, caps=(True, True))
    if fem: tube(b, [(0, 0, 1.0, .100, hip * .93), (0, 0, .90, .118, hip * 1.06), (0, 0, .72, .140, hip * 1.12), (0, 0, .56, .155, hip * 1.16)], 10, LEGS, 14, .9, 0, (False, False))
    if coat: tube(b, [(0, 0, 1.0, .120, .150), (0, 0, .88, .135, .165), (0, 0, .70, .150, .175), (0, 0, .60, .155, .180)], 10, TOP, 14, .9, .05, (False, False), .96)
    if fem: b.box((-.01, -(sh + .075), .98), (.24, .07, .19), W, 50 + BAG, .5, 0, .02)   # a bag in the right hand's reach
    if kind == 'man': b.box((-.165, 0, 1.26), (.13, .26, .36), W, BAG, .8, 0, .04)
    return b
nodes = {}
for k in ('man', 'woman', 'coat', 'elder'):
    m = {'trim': Mesh()}; part_mesh(figure(k), m['trim'], sharp=50); shade(m, ['trim'], .45, .30, 26); nodes[k] = (m, (0, 0, 0), None)
print(write(os.path.join(OUT, 'people.glb'), nodes), os.path.getsize(os.path.join(OUT, 'people.glb')) // 1024, 'KB')
