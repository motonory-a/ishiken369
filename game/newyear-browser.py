"""Playwright + Chromium. Local copies only, no analytics or store access."""
import shutil
from rescue_test import play
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
url = 'https://game.invalid/game/?sample=1'
season = '[data-start="season-newyear-2027"]'
def route(r):
    u = urlparse(r.request.url)
    f = (root/(u.path.removeprefix('/game/') or 'index.html')).resolve()
    if u.hostname != 'game.invalid' or root not in f.parents or not f.is_file():
        return r.abort()
    if r.request.method == 'HEAD':
        return r.fulfill(status=200, headers={'Date':'Wed, 30 Dec 2026 14:59:00 GMT','Age':'0'})
    return r.fulfill(path=f)

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which('chromium'))
    for w,h in [(320,568),(360,740),(393,852)]:
        p = b.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,
                       timezone_id='America/New_York',service_workers='block')
        p.route('**/*',route)
        p.set_default_timeout(6000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.add_init_script("""const time=performance.now.bind(performance);window.shift=0;
        performance.now=()=>time()+shift;
        const raf=window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame=f=>f.name==='frame'?(window.step=f,1):raf(f);""")
        p.goto(url)
        p.locator('#bStages').wait_for()
        assert p.locator('#bStages').evaluate("b=>b.clientWidth>=b.scrollWidth && b.getBoundingClientRect().top>=document.querySelector('#bgo').getBoundingClientRect().bottom")
        p.tap('#bStages')
        p.wait_for_selector('[data-start="1"]')
        assert p.locator(season).count()==0
        old=p.evaluate("localStorage.getItem('ishiken-chika-1')")
        p.evaluate('shift+=61000')
        p.wait_for_selector(season)
        def verify_art(container):
            gem=p.locator(container+' img.gem-art')
            assert gem.count()==1 and gem.get_attribute('src')=='img/sun-gem-v1.webp'
            assert gem.evaluate("async i=>{await i.decode();return i.naturalWidth===256 && i.naturalHeight===256 && !i.hidden}")
            assert '仮の絵' not in p.locator('#mine').text_content()
        verify_art('.season-note')
        assert p.evaluate('''async()=>{const i=new Image();i.src='img/sun-v1.webp';await i.decode();
          return i.naturalWidth===720 && i.naturalHeight===1280 &&
          document.querySelector('#mine').style.getPropertyValue('--bg-img').includes('sun-v1.webp')}''')
        p.tap(season)
        p.evaluate("""()=>{let now=performance.now();for(let i=0;i<1400&&!document.querySelector('#retry');i++){
          const picks=[...document.querySelectorAll('.choices button')];
          ['仲間','連鎖','油'].map(s=>picks.find(el=>el.innerText.includes(s))).find(Boolean)?.click();
          step(now+=43);
        }}""")
        verify_art('.season-prize')
        assert '手に入れた' in p.inner_text('.season-prize')
        assert p.evaluate("JSON.parse(localStorage.getItem('season.v1.hakkutsu.item.newyear-2027-gem')).earned")=='2026-12-31'
        assert old==p.evaluate("localStorage.getItem('ishiken-chika-1')")
        p.evaluate('shift+=86400000')
        p.tap('#backMenu')
        assert p.locator(season).count()==1
        verify_art('.season-book')
        assert '2026-12-31' in p.locator('.season-book').text_content()
        p.evaluate('shift+=7*86400000')
        p.wait_for_selector(season,state='detached')
        # A new run on an ordinary row retains the same collection.
        p.evaluate("window.__hold=true; window.realNow=Date.now; Date.now=()=>4")
        p.tap('[data-start="1"]')
        p.evaluate("Date.now=realNow")
        p.evaluate(play, False)
        assert '灯り切れ' in p.inner_text('#overlay')
        p.tap('#backMenu')
        assert p.locator(season).count()==0
        verify_art('.season-book')
        assert '2026-12-31' in p.locator('.season-book').text_content()
        p.tap('#classic')
        p.wait_for_selector('#bgo')
        assert p.url==url and not errors,errors
        print('PASS',w,'JST date, title, rescue, collection, return',flush=True)
        p.close()
    b.close()
