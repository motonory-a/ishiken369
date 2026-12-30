"""Offline UI regression for the normal digger's lamp star, including an unmodified run."""
from pathlib import Path
import shutil
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from rescue_test import play

ROOT = Path(__file__).resolve().parent
URL = 'https://local.test/game/?stage=1'


def route(request):
    u = urlparse(request.request.url)
    path = (ROOT / (u.path.removeprefix('/game/') or 'index.html')).resolve()
    if u.hostname != 'local.test' or ROOT not in path.parents or not path.is_file():
        return request.abort()
    if request.request.method == 'HEAD':
        return request.fulfill(status=200, headers={'Date': 'Fri, 01 Jan 2027 03:00:00 GMT', 'Age': '0'})
    request.fulfill(path=path)


def check(page, width, errors):
    page.goto(URL)
    for percent, shown, stars in [(60, 29, 2), (29, 29, 2), (29.27, 29, 2),
                                  (29.99, 29, 2), (30, 30, 3), (30.01, 30, 3)]:
        page.tap('[data-start="1"]')
        page.wait_for_selector('#cv')
        if percent == 60:
            won, seconds, depth, lamp = page.evaluate(play, True)
            maximum = page.evaluate('__t.g.lampMax')
            assert won and depth == 300 and maximum == 122 and abs(lamp-35.70975) < .00001
            best = 43
            case = f'seed60 {seconds:.2f}s {100*lamp/maximum:.5f}%'
        else:
            best = 4
            case = f'{percent}%'
            page.evaluate("""lamp=>{
              Object.assign(__t.g,{clear:true,over:true,best:4,lampMax:100,lamp,depth:300,got:[2]});
              __t.finish();
            }""", percent)
        panel = page.locator('#overlay')
        line = panel.locator('p').first.inner_text()
        glyphs = panel.locator('.stars').inner_text()
        rule = panel.locator('small').last.inner_text()
        print(width, case, line, glyphs, rule, flush=True)
        if (line != f'最長 {best}連鎖　ランプ {shown}%' or
                glyphs != '★'*stars+'☆'*(3-stars) or
                panel.locator('.stars').get_attribute('aria-label') != f'星{stars}つ' or
                rule != '救出 ・ 4連鎖 ・ 灯り30%以上'):
            errors.append((width, case, line, glyphs, rule))
        assert panel.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        page.tap('#backMenu')


if __name__ == '__main__':
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=shutil.which('chromium'))
        failures = []
        for w, h in [(390,760), (320,568)]:
            p = b.new_page(viewport=dict(width=w,height=h), is_mobile=True, has_touch=True, service_workers='block')
            p.route('**/*', route)
            p.set_default_timeout(15000)
            p.on('pageerror', lambda e: failures.append(str(e)))
            p.add_init_script('window.__hold=true;Date.now=()=>60;')
            check(p, w, failures)
            p.close()
        b.close()
        assert not failures, failures
        print('PASS normal stage, lamp and stars 12/12')
