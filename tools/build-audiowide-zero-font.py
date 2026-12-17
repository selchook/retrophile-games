"""Build Audiowide's zero without its slash, as a one-glyph companion face.

Audiowide draws the digit zero with a diagonal slash (a sci-fi convention), which players read as
"Ø" in a score of 0. In the font the slash is a separate contour inside the zero: the glyph is the
outer ring, its counter and the slash. This keeps the font's own zero (same outline, advance and
side bearings) and drops only the slash contour.

The result is a Modified Version under the SIL OFL. Audiowide has the Reserved Font Name
"Audiowide", so the face gets its own family name, "Ayvago Plain Zero", and holds only U+0030.
  - web: src/core/fonts/display/ayvago-plain-zero.woff2. src/core/fonts/display/audiowide-plain-zero.css
    declares it as an extra face of the "Audiowide" family limited to U+0030, so a game that imports
    src/core/fonts/audiowide-plain-zero.ts (after audiowide.ts) draws a plain zero with no change to
    its font stack; every other character still comes from @fontsource/audiowide.

Source: the studio's bundled src/core/fonts/display/audiowide-latin-400-normal.woff2
(@fontsource/audiowide, latin subset; U+0030 lives there).

Usage: python3 tools/build-audiowide-zero-font.py
"""
import os

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DISPLAY = os.path.join(ROOT, 'src', 'core', 'fonts', 'display')
SOURCE = os.path.join(DISPLAY, 'audiowide-latin-400-normal.woff2')
OUT = os.path.join(DISPLAY, 'ayvago-plain-zero.woff2')
FAMILY = 'Ayvago Plain Zero'


def main() -> None:
    font = TTFont(SOURCE)
    opts = Options()
    opts.layout_features = []
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    sub = Subsetter(opts)
    sub.populate(unicodes=[0x30])
    sub.subset(font)

    glyf = font['glyf']
    rec = RecordingPen()
    font.getGlyphSet()['zero'].draw(rec)
    closes = [i for i, (op, _) in enumerate(rec.value) if op == 'closePath']
    if len(closes) != 3:
        raise SystemExit(f'expected 3 contours in zero (ring, counter, slash), found {len(closes)}')
    # the slash is the last contour: redraw the ring and its counter only (no hints: theirs
    # address the slash's points, and the browser does not need them)
    kept = RecordingPen()
    kept.value = rec.value[: closes[1] + 1]
    pen = TTGlyphPen(None)
    kept.replay(pen)
    glyf['zero'] = pen.glyph()
    glyf['zero'].recalcBounds(glyf)

    names = font['name']
    for entry in names.names:
        if entry.nameID in (1, 4, 16, 18, 21):
            entry.string = FAMILY
        elif entry.nameID == 6:
            entry.string = FAMILY.replace(' ', '') + '-Regular'
        elif entry.nameID == 3:
            entry.string = FAMILY + ' Regular'
        elif entry.nameID == 5:
            entry.string = 'Version 1.0; Modified Version of Audiowide (SIL OFL 1.1)'
    font.flavor = 'woff2'
    font.save(OUT)
    print(f'wrote {os.path.relpath(OUT, ROOT)} ({os.path.getsize(OUT)} bytes)')


if __name__ == '__main__':
    main()
