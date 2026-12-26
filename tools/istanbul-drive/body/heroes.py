"""Who the player is: two figures finer than the passers-by, whose hands can close round a wheel, a handle or a bag."""
import numpy as np
from .crowd import collar, face, hair, hands, jacket, neckline, placket, seams, shoes, strap, throat
from .human import B, body
from .wear import ASIS, BAG, Dress, Field, LEGS, TOP, bump, noise, normals, smooth

def zipped(d, ease=.015, seed=31):
    """A blouson: knitted collar, cuffs and hem, a zip that stands open over the T-shirt."""
    uc = d.y(d.crotch); ut = d.y(d.j[B['neck']][1]); open_ = lambda u: np.interp(u, [ut - .05, ut + .06, ut + .30, uc - .10, uc], [.052, .050, .058, .064, .066])
    p = d.top('jacket', -.055, .985, neckline(.030, side=.074, back=.066, rise=.050), ease, .007, .07, .93, TOP, 1.15, open=open_, seed=seed); u, th, _ = d.spine.coords(p.v); hem = smooth(uc - .118, uc - .110, u) * (p.w[:, [B['uarL'], B['uarR'], B['farL'], B['farR'], B['hanL'], B['hanR']]].sum(1) < .3); arm = {e: d.arms[e].coords(p.v)[0] / d.arms[e].len for e in 'LR'}; cuff = np.maximum(*[smooth(.915, .925, arm[e]) * (p.w[:, [B['far' + e], B['han' + e]]].sum(1) > .5) for e in 'LR']); rib = np.maximum(hem, cuff)
    stripe = np.where(cuff > hem, np.cos(np.arctan2(p.v[:, 2] - .03, np.abs(p.v[:, 0]) - .26) * 30), np.cos(th * 150)); p.shade((1 - .42 * rib) * (1 - rib * .22 * np.clip(stripe * 2, 0, 1)) * (1 - .35 * bump(u, uc - .114, .003) * hem)); fr = np.abs(th) < 1.25; q = np.abs(p.v[:, 0]) - .115 - (u - (uc - .17)) * .30; p.shade(1 - .45 * fr * bump(q, 0, .0032) * smooth(uc - .245, uc - .24, u) * smooth(uc - .125, uc - .13, u)) # pockets on the slant
    d.hemmed(p, .02, .006); F = Field(d.spine, d.torso, 0, uc, .95, .07)
    for k in (1, -1):
        P = []
        for y in np.linspace(d.j[B['neck']][1] + .004, d.crotch + .060, 26): u = np.array([d.y(y)]); x = open_(u)[0] + .001; a = np.linspace(0, 1.2, 80); rr = F(np.full(80, u[0]), a) + ease; t = np.interp(x, rr * np.sin(a), a); P.append((d.spine.put(u, np.array([t * k]), np.array([np.interp(t, a, rr)]) + .002)[0], (k * .25, 0, 1)))
        z = strap(d, P, .013, ASIS, (.20, .20, .21), .32, .004, name='zip' + 'LR'[k < 0]); z.shade(.7 + .6 * (np.sin(z.v[:, 1] * 1500) > 0)); d.add(z)
    y = d.j[B['neck']][1]; N = 44; T = np.linspace(.62, 2 * np.pi - .62, N); f = np.abs(np.angle(np.exp(1j * T))); ring, cz = throat(d, T, y + .012); sl = smooth(1.9, .8, f); rows = []
    for dy, dr in ((-.034, .024), (-.012, .018), (.012, .016), (.028, .018), (.031, .023), (.022, .027), (-.006, .027), (-.036, .032)): yy = y + dy + .012 * smooth(1.5, 3, f) - .046 * sl; r = ring + dr + .010 * sl; rows.append(np.stack([np.sin(T) * r, yy, cz + np.cos(T) * r + .012 * sl], 1))
    c = d.solid('jcollar', rows, lambda v: d.nearest(v), TOP, (.58, .58, .58), .9, loop=False, caps=(False, False)); c.shade(1 - .2 * np.clip(np.cos(np.arctan2(c.v[:, 0], c.v[:, 2] - cz) * 70) * 2, 0, 1)); d.add(c); return p

def deniz(base):
    d = Dress(body(base, 'male', .12, -.38, .22, 1.80, fingers=True)); face(d, stub=.62, brow=1.); hands(d); hair(d, 'short', 3); t, worn = seams(d, d.trousers(ease=.006, width=lambda k: .071 - .012 * k, seed=21, taper=.22, hull=.72, stack=.9)); t.paint(worn * .35, (1.45, 1.38, 1.30)); d.hemmed(t)
    w = d.top('shirt', -.080, .02, neckline(.030, .010, .5, side=.074, back=.058), .005, .003, .10, kind=ASIS, seed=22, share=.7); w.under = True; w.c[:] = (.80, .79, .76); w.shade(1 - .10 * bump(np.hypot(w.v[:, 0] / .074, (w.v[:, 1] - d.j[B['neck']][1] + .03) / .05), 1.15, .1)); zipped(d); shoes(d, 'sneaker', sole=(.86, .85, .82)); return d

def ada(base):
    d = Dress(body(base, 'female', .10, -.38, .10, 1.71, fingers=True)); face(d, brow=.85, lips=(.90, .42, .42)); hands(d); hair(d, 'tail', 12); t, worn = seams(d, d.trousers(ease=.003, width=lambda k: .059 - .010 * k, seed=23, taper=.35, hull=.62, stack=.55, end=.97)); t.paint(worn * .35, (1.45, 1.38, 1.30)); d.hemmed(t)
    y = d.j[B['neck']][1]; w = d.top('knit', -.05, .02, neckline(.045, .02, .7, side=.080), .002, .002, .10, kind=ASIS, seed=24, share=.7, fold=.35); w.under = True; w.c[:] = (.84, .82, .78); yb = d.j[B['waist']][1] - .01; ub, ut = d.y(yb), d.y(y)
    jacket(d, 'jacket', .0, .985, lambda u: np.interp(u, [ut - .1, ut + .05, ub - .02, ub + .05, ub + .4], [.082, .080, .020, .022, .070]), TOP, ub, ut, .014, .006, .062, .03, 25, True, 1); shoes(d, 'boot', sole=(.05, .04, .04)); return d

HEROES = dict(deniz=deniz, ada=ada)
