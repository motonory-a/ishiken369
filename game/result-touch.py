"""Run from any directory with Playwright and Chromium. No remote requests."""
import shutil
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
def offline(r):
    u=urlparse(r.request.url)
    path=(root/(u.path.removeprefix('/game/') or 'index.html')).resolve()
    if u.hostname!='local.test' or root not in path.parents or not path.is_file():return r.abort()
    if r.request.method=='HEAD':
        return r.fulfill(status=200,headers={'Date':'Fri, 01 Jan 2027 03:00:00 GMT','Age':'0'})
    return r.fulfill(path=path)

failures=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
    for width,height in [(320,568),(360,740),(393,852)]:
        p=browser.new_page(viewport=dict(width=width,height=height),is_mobile=True,has_touch=True,service_workers='block')
        p.route('**/*',offline)
        p.set_default_timeout(4000)
        p.add_init_script("""const raf=window.requestAnimationFrame.bind(window);
          window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.gameFrame=fn;return 1}return raf(fn)};""")
        cdp=p.context.new_cdp_session(p)
        def touch(kind,points):
            cdp.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=points))
        def finish():
            p.goto('https://local.test/game/?stage=1')
            p.wait_for_selector('[data-start="season-newyear-2027"]')
            p.evaluate("""()=>{document.querySelector('[data-start="season-newyear-2027"]').click();
              let t=performance.now();
              for(let i=0;i<1100&&!document.querySelector('#retry');i++){
                const buttons=[...document.querySelectorAll('.choices button')];
                ['仲間','連鎖','油'].map(s=>buttons.find(b=>b.textContent.includes(s))).find(Boolean)?.click();
                gameFrame(t+=50);
              }
              window.shown=performance.now();
            }""")
            assert '初日の出の結晶' in p.inner_text('#overlay')
            assert '救出成功' in p.inner_text('#overlay')
        def point(btn):
            p.locator(btn).scroll_into_view_if_needed()
            box=p.locator(btn).bounding_box()
            return dict(x=box['x']+box['width']/2,y=box['y']+box['height']/2,id=7)
        for btn in ['#retry','#backMenu']:
            finish()
            pos=point(btn)
            assert p.is_disabled(btn)
            touch('Start',[pos])
            start=p.evaluate('performance.now()-shown')
            assert start<700
            p.wait_for_timeout(760)
            touch('End',[])
            p.wait_for_timeout(100)
            stayed=p.locator('#retry').count()==1
            print(width,btn,'start ms',round(start),'held',stayed,flush=True)
            if not stayed:
                failures.append((width,btn))
                continue
            # A cancelled contact, or one ending outside the button, cannot trigger it.
            touch('Start',[pos]);touch('Cancel',[])
            touch('Start',[pos]);touch('Move',[dict(pos,y=10)]);touch('End',[])
            assert p.locator('#retry').count()==1
            p.tap(btn)
            p.wait_for_selector('#pit' if btn=='#retry' else '#classic')
        finish()
        p.wait_for_timeout(750)
        p.focus('#backMenu');p.keyboard.press('Enter');p.wait_for_selector('#classic')
        assert p.evaluate("JSON.parse(localStorage.getItem('season.v1.hakkutsu.item.newyear-2027-gem')).earned")== '2027-01-01'
        print(width,'keyboard and New Year award OK',flush=True)
        p.close()
    browser.close()
assert not failures,failures
