"""Local game only. Chromium drives real UI handlers, with an accelerated frame clock."""
import sys,shutil
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
problems=[]
def check(label,ok):
    print('OK' if ok else 'FAIL',label,flush=True)
    if not ok:problems.append(label)

def route(r):
    u=urlparse(r.request.url)
    path=(root/(u.path.removeprefix('/game/') or 'index.html')).resolve()
    if u.hostname!='local.test' or root not in path.parents or not path.is_file():return r.abort()
    if r.request.method=='HEAD':
        return r.fulfill(status=200,headers={'Date':'Sun, 24 Jan 2027 14:58:00 GMT','Age':'120'})
    return r.fulfill(path=path)

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('chromium'))
    for w,h in [(360,740),(393,852),(320,568)]:
        t=b.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,service_workers='block')
        errors=[];t.on('pageerror',lambda e:errors.append(str(e)))
        t.route('**/*',route)
        t.set_default_timeout(5000)
        t.add_init_script("""let seed=284;
          Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
          const raf=window.requestAnimationFrame.bind(window);
          window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.stageFrame=fn;return 1}return raf(fn)};
          window.advance=()=>stageFrame(window.testNow=(window.testNow||performance.now())+50);
        """)
        t.goto('https://local.test/game/?stage=1&test=kept')
        t.wait_for_selector('[data-start="1"]')
        ev=t.evaluate
        def shot(k):t.screenshot(path=out/f'{w}-{k}.jpg',type='jpeg',quality=90,animations='disabled')
        def begin():
            ev("""()=>{(document.querySelector('[data-start="season-setsubun-2027"]')||document.querySelector('[data-start="1"]')).click()}""")
        check('cached date rolls over JST '+str(w),ev('!!document.querySelector(\'[data-start="season-setsubun-2027"]\')'))
        shot('menu')
        begin()
        ev("""async()=>{await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))}""")
        check('art '+str(w),ev("""async()=>{
           const names=['normal','smile','joy','surprise','sweat','hurt','focus','regret'];
           return Promise.all(names.map(async name=>{
             const img=new Image();img.src='img/stage-face/'+name+'.webp';
             try{await img.decode();return img.naturalWidth===720&&img.naturalHeight===540}catch{return false}
           })).then(ok=>ok.every(Boolean)&&document.querySelector('#face').classList.contains('art'))
        }"""))
        t.tap('#lane0')
        shot('left')
        check('next lane '+str(w),ev("""()=>{
          for(let j=0;j<140&&document.querySelector('#progress').textContent.startsWith('1 ');j++)advance();
          return document.querySelector('#lane1').getAttribute('aria-pressed')==='true'
        }"""))
        ev("""()=>{for(let j=0;j<1000&&!document.getElementById('retry');j++)advance()}""")
        check('first taps blocked '+str(w),ev("""async()=>{
          const retry=document.querySelector('#retry'),back=document.querySelector('#backMenu');
          for(let i=0;i<10;i++){
            if(retry.isConnected)retry.click();
            if(back.isConnected)back.click();
            await new Promise(resolve=>setTimeout(resolve,10));
          }
          return retry.disabled&&back.disabled&&retry.isConnected
        }"""))
        if ev("!!document.querySelector('#retry')"):
            shot('idle')
            t.wait_for_timeout(730)
            t.tap('#retry')
        elif ev("!document.querySelector('#pit')"):begin()
        check('play again '+str(w),ev("!!document.querySelector('#pit')"))
        ev("""()=>{
          for(let j=0;j<1000&&!document.getElementById('retry');j++){
            const options=[...document.querySelectorAll('.choices button')];
            const choice=['仲間','連鎖','油'].map(s=>options.find(b=>b.textContent.includes(s))).find(Boolean);
            choice?.click();advance();
          }
        }""")
        check('rescue and award '+str(w),ev("""()=>{
          const overlay=document.getElementById('overlay');
          return overlay.innerText.includes('救出成功')&&overlay.innerText.includes('手に入れた')&&
            document.getElementById('face').dataset.mood==='joy'
        }"""))
        shot('rescue')
        t.wait_for_timeout(730)
        t.tap('#backMenu')
        if t.locator('#classic').count():
            t.tap('#classic')
            t.wait_for_selector('#title',state='attached')
            check('369m '+str(w),ev("!document.getElementById('mine')&&location.search==='?test=kept'"))
        else:check('369m '+str(w),False)
        check('no page errors '+str(w),not errors)
        if errors:print(errors[:2])
        t.close()
    b.close()
assert not problems,problems
