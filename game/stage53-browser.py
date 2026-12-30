"""Run from any directory with Playwright and Chromium. No remote requests."""
import shutil
from rescue_test import stage_sample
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

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
    for w,h in [(320,568),(360,740),(393,852)]:
        p=browser.new_page(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,service_workers='block')
        p.set_default_timeout(5000)
        p.route('**/*',offline)
        stage_sample(p)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.add_init_script("""const raf=window.requestAnimationFrame.bind(window);
          window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.gameFrame=fn;return 1}return raf(fn)};
          localStorage.setItem('ishiken-chika-1','{"best":177}');""")
        for stage in [2,5]:
            p.goto('https://local.test/game/standalone.html')
            p.tap('[data-start="'+str(stage)+'"]')
            assert p.evaluate("""()=>{const o=document.querySelector('.objective');
              return o.scrollWidth<=o.clientWidth && o.getBoundingClientRect().bottom<=document.querySelector('#pit').getBoundingClientRect().top+1}""")
            box=p.locator('#lane0').bounding_box()
            session=p.context.new_cdp_session(p)
            session.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=box['x']+12,y=box['y']+10,id=1)]))
            p.evaluate("()=>{let t=performance.now();for(let i=0;i<96;i++)gameFrame(t+=50);window.t=t}")
            session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
            p.wait_for_timeout(100)
            assert p.get_attribute('#lane1','aria-pressed')=='true'
            p.evaluate("""()=>{for(let i=0;i<4000&&!document.querySelector('#retry');i++)gameFrame(t+=50)}""")
            assert 'あと少し' in p.inner_text('#overlay')
            assert p.is_disabled('#retry')
            p.tap('#retry')
            p.wait_for_selector('#pit')
            duration=p.evaluate("""()=>{
              let now=performance.now(),last='',n=0;
              for(;n<4000&&!document.querySelector('#retry');n++){
                const round=document.querySelector('#progress').textContent;
                if(last!==round){
                  last=round;
                  const buttons=[...document.querySelectorAll('.choices button')];
                  const b=['大結晶','5連鎖','油','連鎖','結晶'].map(s=>buttons.find(x=>x.textContent.includes(s))).find(Boolean);
                  for(let i=0;i<6;i++)b.click();
                }
                gameFrame(now+=50);
              }
              return n*.05;
            }""")
            assert 120<=duration<=180,duration
            assert '発掘成功' in p.inner_text('#overlay'),p.inner_text('#overlay')
            assert not errors,errors
            assert p.evaluate("localStorage.getItem('ishiken-chika-1')")== '{"best":177}'
            print('OK',w,stage,duration,flush=True)
        p.close()
    browser.close()
