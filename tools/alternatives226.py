"""Prepare alternatives for overlapping intent. Never publish a second URL."""
import json
from pathlib import Path
rows=json.loads(Path('data/search226.json').read_text())
assert len(rows)==len({r['id'] for r in rows})==len({r['term'] for r in rows})==100
out=['# 203 検索入口の比較案','同じURLの案は一度に一つだけ。検索実績を確認して入れ替える。','','|番号|語|URL|採用|題名|説明文|見出し|','|---|---|---|---|---|---|---|']
import re
for r in rows:
    page='zukan/'+r['page']
    html=Path(page+'index.html').read_text()
    title=re.search('<title>(.*?)</title>',html)[1]
    desc=re.search('<meta name="description" content="(.*?)"',html)[1]
    subject=re.search(r'<small style="display:block;font-size:.72em">(.*?)</small>',html)[1]
    assert subject in title and subject in desc
    if not r['primary']:
        alias=r['alternative']
        title=title.replace(subject,alias,1)
        desc=desc.replace(subject,alias,1)
        subject=alias
    out.append('|'+ '|'.join([str(r['id']),r['term'],page,'本案' if r['primary'] else '比較案',title,desc,subject])+'|')
    if r['id']%25==0:Path('ai-reports/codex/2026-12-27_SEARCH-TITLE-226_100.md').write_text('\n'.join(out)+'\n')
