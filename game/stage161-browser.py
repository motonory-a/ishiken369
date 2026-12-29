"""Run with python3 stage161-browser.py; only local assets, no network."""
from pathlib import Path
from urllib.parse import urlparse
import shutil
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
def route(r):
    u = urlparse(r.request.url)
    f = (root / (u.path.removeprefix('/game/') or 'index.html')).resolve()
    if u.hostname != 'local.test' or root not in f.parents or not f.is_file():
        return r.abort()
    if r.request.method == 'HEAD':
        return r.fulfill(status=200, headers={'Date':'Fri, 01 Jan 2027 03:00:00 GMT','Age':'0'})
    r.fulfill(path=f)

def descend(p, stage='1'):
    p.tap(f'[data-start="{stage}"]')
    p.evaluate("""() => {
      let t=performance.now(), row="";
      for(let i=0;i<1500;i++) {
        if (document.querySelector('#progress').textContent==='8 / 8') return;
        if (document.querySelector('.rescue-cue')) throw Error('early');
        const progress=document.querySelector('#progress').textContent;
        if(row!==progress){
          row=progress;
          [...document.querySelectorAll('.choices button')].find(b=>b.textContent.includes('油'))?.click();
        }
        gameFrame(t+=50);
      }
      throw Error('no final row');
    }""")

def finish(p):
    p.evaluate("""() => {
      let t=performance.now()+90000;
      for(let i=0;i<200&&!document.querySelector('#retry');i++) gameFrame(t+=50);
    }""")
    p.wait_for_selector('#retry')

key = 'hakkutsu-rescue-cue-v1'
url = 'https://local.test/game/?stage=1'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    for w,h in [(320,568),(360,740),(393,852)]:
        for flip in [0.2,0.8]:
            p=browser.new_page(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,service_workers='block')
            p.set_default_timeout(3500)
            p.route('**/*',route)
            p.add_init_script("""const raf=requestAnimationFrame;
              window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.gameFrame=fn;return 1}return raf(fn)};
              Math.random=()=>"""+str(flip))
            p.goto(url)
            if w==320:
                descend(p,p.locator('[data-start^="season-"]').first.get_attribute('data-start'))
                assert p.locator('.rescue-cue').count()==0
                p.reload()
            if w==360:
                p.evaluate("() => {Storage.prototype.setItem=()=>{throw Error('quota')}}")
            p.tap('[data-start="1"]')
            assert p.evaluate(f"localStorage.getItem('{key}')")==None
            p.tap('#pause')
            p.tap('#backMenu')
            descend(p)
            side=p.evaluate("Array.from(document.querySelectorAll('.choices small')).findIndex(e=>e.textContent.includes('仲間'))")
            assert side in (0,2)
            button=p.locator('#lane'+str(side))
            print(w,side,p.inner_text('#hint'),flush=True)
            assert p.locator('.choices .rescue-cue').count()==1
            assert 'rescue-cue' in button.get_attribute('class')
            assert '仲間の道を押そう' in p.inner_text('#hint')
            assert p.get_attribute('#lane1','aria-pressed')=='true'
            assert p.evaluate("""[...document.querySelectorAll('.choices button, #hint')].every(e=>
                e.scrollWidth<=e.clientWidth && e.scrollHeight<=e.clientHeight &&
                e.getBoundingClientRect().bottom<=innerHeight+1)""")
            p.tap('#pause')
            p.tap('#resume')
            assert '仲間の道を押そう' in p.inner_text('#hint')
            if w!=320:
                button.tap()
                assert button.get_attribute('aria-pressed')=='true'
                assert '仲間の道を押そう' not in p.inner_text('#hint')
            finish(p)
            assert bool(p.locator('#next').count())==(w!=320),p.inner_text('#overlay')
            if w==360:
                p.wait_for_selector('#retry:enabled')
                p.tap('#backMenu')
            else:
                assert p.evaluate(f"localStorage.getItem('{key}')")=='1'
                p.reload()
            descend(p)
            assert p.locator('.rescue-cue').count()==0
            assert '仲間の道を押そう' not in p.inner_text('#hint')
            p.close()
    browser.close()
print('PASS 6 first arrivals and retries')
