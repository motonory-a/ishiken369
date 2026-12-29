"""Check the release catalogue in a real Web page with old cache and mixed versions."""
import json, shutil
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
rows = json.loads((root/'seasons.json').read_text())
extra = json.loads((root.parent/'_checks/next-season.json').read_text())
old_row=dict(rows[0],temporaryArt=True,background='img/lay3.webp')
old_row.pop('gemArt',None)
stale = [old_row,extra]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which('chromium'))
    for mode in ['release','old-response','old-storage','replace-art']:
        for when,expected in [('Thu, 31 Dec 2026 02:00:00 GMT',1),('Mon, 25 Jan 2027 02:00:00 GMT',0),('Wed, 03 Feb 2027 02:00:00 GMT',0)]:
            p=b.new_page(viewport={'width':360,'height':740},service_workers='block')
            p.set_default_timeout(6000)
            def route(r):
                u=urlparse(r.request.url)
                path=(root/(u.path.removeprefix('/game/') or 'index.html')).resolve()
                if u.hostname!='local.test' or root not in path.parents or not path.is_file():return r.abort()
                if r.request.method=='HEAD':return r.fulfill(status=200,headers={'Date':when,'Age':'0'})
                if path.name=='seasons.json':
                    # Existing local files simulate the two new URLs. This does not
                    # certify delivered artwork or alter any shipped asset.
                    if mode=='replace-art':
                        return r.fulfill(json=[dict(rows[0],temporaryArt=False,background='img/lay2.webp',gemArt='img/b0.webp')])
                    if mode=='old-response':return r.fulfill(json=stale)
                    if mode=='old-storage':return r.abort()
                return r.fulfill(path=path)
            p.route('**/*',route)
            p.add_init_script("localStorage.setItem('season.v1.data.seasons.json',"+json.dumps(json.dumps(stale))+")")
            if mode=='replace-art':
                old=dict(rows[0]['item'],temporaryArt=True,earned='2026-12-31')
                p.add_init_script("localStorage.setItem('season.v1.hakkutsu.item.newyear-2027-gem',"+json.dumps(json.dumps(old))+")")
            p.goto('https://local.test/game/?stage=1')
            p.wait_for_selector('[data-start="1"]')
            assert p.locator('[data-start="season-newyear-2027"]').count()==expected
            bean = int(mode=='release' and '03 Feb' in when)
            assert p.locator('[data-start^="season-"]').count()==expected+bean,(mode,when)
            assert ('節分の福集め' in p.locator('body').inner_text()) == bool(bean)
            assert '季節の表を読み込めません' not in p.locator('body').inner_text()
            if expected:
                assert '仮の絵' not in p.locator('#mine').text_content()
                assert p.locator('.season-note img').count()==1
            if mode=='replace-art':
                p.locator('.season-book summary').click()
                assert '仮の絵' not in p.locator('#mine').text_content()
                assert '2026-12-31' in p.locator('.season-book').text_content()
                assert p.locator('img.gem-art').count()==1+expected
                p.wait_for_function("Array.from(document.querySelectorAll('.gem-art')).every(i=>i.complete && i.naturalWidth>0 && !i.hidden)")
                assert p.evaluate("JSON.parse(localStorage.getItem('season.v1.hakkutsu.item.newyear-2027-gem'))")==old
            print('PASS',mode,when,flush=True)
            p.close()
    b.close()
assert [r['id'] for r in rows]==['newyear-2027','setsubun-2027']
