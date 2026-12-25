# Istanbul Drive: downloads the raw map of the game's part of Istanbul: OpenStreetMap data (ODbL 1.0) as packed by
# the Overture Maps Foundation, by HTTP range requests, and the SRTM heights (public domain):
#   python3 tools/istanbul-drive/fetch-map.py <raw dir>      (then build-map.py <raw dir> <out dir>)
# Needs pyarrow and requests. The raw files are not committed.
import io, os, re, sys, time
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote
import pyarrow as pa, pyarrow.compute as pc, pyarrow.parquet as pq, requests
RAW = sys.argv[1]; B = 'https://overturemaps-us-west-2.s3.amazonaws.com/'; REL = 'release/2026-12-16.0/'; BOX = (29.020, 40.940, 29.115, 40.990)
TYPES = [('buildings', 'building'), ('transportation', 'segment'), ('transportation', 'connector'), ('base', 'infrastructure'), ('base', 'land'), ('base', 'land_use'), ('base', 'water'), ('places', 'place')]
ses = requests.Session(); ses.mount('https://', requests.adapters.HTTPAdapter(pool_maxsize=32, max_retries=4))

def keys(p):
    tok, r = '', []
    while True:
        t = ses.get(B + '?list-type=2&prefix=' + quote(p, safe='') + ('&continuation-token=' + quote(tok, safe='') if tok else ''), timeout=60).text
        r += [(k, int(z)) for k, z in re.findall(r'<Key>([^<]*)</Key>.*?<Size>(\d+)</Size>', t)]; m = re.search(r'<NextContinuationToken>([^<]*)', t)
        if not m: return r
        tok = m.group(1)

class Remote(io.RawIOBase):
    """A file on the server, read in pieces."""
    def __init__(s, k, n): s.k, s.n, s.p = B + quote(k), n, 0
    def readable(s): return True
    def seekable(s): return True
    def tell(s): return s.p
    def seek(s, o, w=0): s.p = o if w == 0 else s.p + o if w == 1 else s.n + o; return s.p
    def read(s, n=-1):
        if n is None or n < 0: n = s.n - s.p
        if n == 0: return b''
        for a in range(5):
            try:
                r = ses.get(s.k, headers={'Range': f'bytes={s.p}-{min(s.n, s.p + n) - 1}'}, timeout=90); r.raise_for_status(); s.p += len(r.content); return r.content
            except requests.RequestException:
                if a == 4: raise
                time.sleep(1 + a)

def scan(kz):
    md = pq.ParquetFile(Remote(*kz)).metadata; at = {md.schema.column(i).path: i for i in range(md.num_columns)}; ix = [at['bbox.' + q] for q in ('xmin', 'xmax', 'ymin', 'ymax')]; t = []
    for g in range(md.num_row_groups):
        st = [md.row_group(g).column(i).statistics for i in ix]
        if not any(x is None for x in st) and not (st[0].min <= BOX[2] and st[1].max >= BOX[0] and st[2].min <= BOX[3] and st[3].max >= BOX[1]): continue
        q = pq.ParquetFile(Remote(*kz), pre_buffer=True).read_row_group(g); f = lambda n: pc.struct_field(q['bbox'], n)
        q = q.filter(pc.and_(pc.and_(pc.less_equal(f('xmin'), BOX[2]), pc.greater_equal(f('xmax'), BOX[0])), pc.and_(pc.less_equal(f('ymin'), BOX[3]), pc.greater_equal(f('ymax'), BOX[1]))))
        if len(q): t.append(q)
    return pa.concat_tables(t) if t else None

os.makedirs(RAW, exist_ok=True)
for theme, kind in TYPES:
    with ThreadPoolExecutor(16) as ex: r = [x for x in ex.map(scan, keys(f'{REL}theme={theme}/type={kind}/')) if x is not None]
    t = pa.concat_tables(r, promote_options='default'); pq.write_table(t, f'{RAW}/{kind}.parquet'); print(kind, len(t), 'rows', flush=True)
open(f'{RAW}/N40E029.hgt.gz', 'wb').write(ses.get('https://s3.amazonaws.com/elevation-tiles-prod/skadi/N40/N40E029.hgt.gz', timeout=120).content)
