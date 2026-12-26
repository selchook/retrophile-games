"""Leather driving gloves for Istanbul Drive's two drivers, cut to their own hands (body/gloves.py).

    blender -b -noaudio --python-exit-code 1 --python tools/istanbul-drive/build-gloves.py -- <clone of makehumancommunity/mpfb2> <unpacked asset packs> <out: public/assets/ayvago/istanbul-drive>

Writes gloves.glb (deniz, ada: the left glove; the game mirrors it), gloves.webp and gloves-n.webp."""
import importlib.util, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]; sys.dont_write_bytecode = True
import bpy
from body import gloves
from body.human import Base
from body.people import HEROES, Closet
spec = importlib.util.spec_from_file_location('people', os.path.join(HERE, 'build-people.py')); P = importlib.util.module_from_spec(spec); spec.loader.exec_module(P)
ARGS = sys.argv[sys.argv.index('--') + 1:]; bpy.ops.wm.read_factory_settings(use_empty=True); b = Base(ARGS[0]); b.closet = Closet(ARGS[1]); gloves.build({n: make(b) for n, make in HEROES.items()}, ARGS[2], vars(P))
