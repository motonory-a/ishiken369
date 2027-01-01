"""Boundary tests. Only seasonal gifts may be granted when the lamp runs out."""
import shutil, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from pack import rows
from test_next import WAIT

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
    page=browser.new_page(viewport=dict(width=320,height=568),has_touch=True,is_mobile=True)
    page.add_init_script('window.__hold=true;Date.now=()=>2;')
    page.route('**/*',lambda r:r.fulfill(path=Path(sys.argv[1]).resolve(),content_type='text/html; charset=utf-8') if r.request.url=='https://local.test/check' else r.abort())
    for r in rows:
        for offset in [-1,0]:
            page.goto('https://local.test/check')
            assert '獲得済み' not in page.inner_text('#overlay')
            page.tap('[data-start="'+r['id']+'"]')
            page.tap('#start')
            page.evaluate(WAIT)
            page.evaluate('n=>{__t.g.tally=n;__t.g.lamp=0;__t.step(1/60)}',r['goal']['count']+offset)
            assert page.evaluate('!__t.g.clear && __t.state==="done"')
            assert ('見つけた' in page.inner_text('#overlay'))==(offset==0)
            page.tap('#backMenu')
            assert page.inner_text('#overlay').count('獲得済み')==int(offset==0)
            assert page.evaluate("!localStorage.length && !sessionStorage.length")
    print('Gifts at target and target−1, no clear, no persistent data: 8/8')
    browser.close()
