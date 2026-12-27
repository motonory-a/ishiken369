"""Check the supplied TSV against the source and generated articles."""
import csv,html,json,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
source=root/'data/readings.json'
with open(sys.argv[1],encoding='utf-8-sig') as f:
    changes=list(csv.reader(f,delimiter='\t'))[1:]
assert len(changes)==71 and len({r[0] for r in changes})==70
apply='--apply' in sys.argv
text=source.read_text()
for num,before,after,reason in changes:
    assert num.isdigit() and before and after and reason
    page=html.unescape((root/'zukan'/num/'index.html').read_text())
    wanted,unwanted=(before,after) if apply else (after,before)
    assert text.count(wanted)==1 and unwanted not in text,num
    assert page.count(wanted)==1 and unwanted not in page,num
if apply:
    for _,before,after,_ in changes:
        assert text.count(before)==1
        text=text.replace(before,after,1)
    json.loads(text)
    source.write_text(text)
else:
    pages='\n'.join(html.unescape(p.read_text()) for p in (root/'zukan').glob('[0-9][0-9][0-9]/index.html'))
    assert not any(b in pages for _,b,_,_ in changes)
print('70 articles / 71 replacements', 'applied' if apply else 'verified, old text 0')
