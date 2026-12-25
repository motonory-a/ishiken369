"""From repo root: python3 tests/face-all.py (Pillow, numpy)."""
import csv
import hashlib
from pathlib import Path

import numpy as np
from PIL import Image

metrics = Path("ai-reports/codex/2026-12-25_KEN-FACE-ALL.csv")
rows = list(csv.DictReader(metrics.open()))
groups = sorted({int(row['n']) for row in rows})
assert groups == list(range(7, max(groups)+1)) and groups[-1] >= 52
assert len(rows) == 5 * len(groups)
for n in groups:
    records = [row for row in rows if int(row['n']) == n]
    assert [r['kind'] for r in records] == ['base','blink','talk1','talk2','worry']
    assert sum(int(r['bytes']) for r in records) <= 900000
    bands = {}
    for row in records:
        kind = row['kind']
        path = Path(f'img/vcall/{n}_{kind}.webp')
        assert hashlib.sha256(path.read_bytes()).hexdigest() == row['sha'], path
        assert path.stat().st_size == int(row['bytes'])
        with Image.open(path) as im:
            assert im.size == (1290,1290) and im.format == 'WEBP'
            x = np.asarray(im.convert('RGB'), dtype=np.int16)
        if kind == 'base':
            base = x
            continue
        y = np.where(np.max(abs(x-base), axis=2)>32)[0]
        assert len(y)>150, path
        bands[kind] = (*map(int,np.percentile(y,[5,95])),len(y))
    top = min(bands[k][0] for k in ['talk1','talk2'])
    bottom = bands['blink'][1]
    print(n, bottom, top, bands['talk1'][2],bands['talk2'][2])
    assert bottom < top and bands['talk1'][2]<bands['talk2'][2], (n,bands)
