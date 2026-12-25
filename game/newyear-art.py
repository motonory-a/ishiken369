"""Release check, run before publishing either seasonal art set. Pillow required."""
from pathlib import Path
import json, re
from PIL import Image

root = Path(__file__).resolve().parent

def check(row):
    def read(path):
        assert re.fullmatch(r'img/[a-zA-Z0-9_-]+\.webp',path)
        with Image.open(root/path) as im:
            assert im.format == 'WEBP'
            im.load()
            return im.size, im.convert('RGBA').getchannel('A').getextrema()
    item = row['item']
    assert item['id']=='newyear-2027-gem' and item['free'] and item['sprite']==10
    assert row['games']['hakkutsu']==dict(start='2026-12-31',base=1,metric='saved',min=1)
    assert row['end']=='2027-01-07'
    read('img/parts.webp')
    if row.get('temporaryArt') is True:
        assert row['background']=='img/lay3.webp' and 'gemArt' not in row
        assert read(row['background'])[0]==(720,1280)
        return 'temporary'
    assert row.get('temporaryArt') is False and row.get('gemArt')
    assert row['background']!='img/lay3.webp'
    assert read(row['background'])==((720,1280),(255,255))
    assert read(row['gemArt'])==((256,256),(0,255))
    return 'final'

if __name__=='__main__':
    rows=json.loads((root/'seasons.json').read_text())
    row,=[r for r in rows if r['id']=='newyear-2027']
    print('art:',check(row))
    for patch in [dict(temporaryArt=True,gemArt='img/sun-gem-v1.webp'),
                  dict(temporaryArt=False,gemArt=None),
                  dict(temporaryArt=False,background='img/missing.webp',gemArt='img/missing2.webp')]:
        try:
            check({**row,**patch})
        except (FileNotFoundError,AssertionError):
            continue
        raise AssertionError('partial or missing delivery accepted')
    print('invalid sets rejected: 3/3')
