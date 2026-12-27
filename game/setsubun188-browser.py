"""JST midnight on a mounted stage list, served locally with / without data connectivity."""
import json,shutil
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
sel='[data-start="season-setsubun-2027"]'
anchor='Mon, 25 Jan 2027 14:59:00 GMT'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('chromium'))
    for offline,w in [(False,360),(True,393)]:
        p=b.new_page(viewport={'width':w,'height':780},timezone_id='America/New_York',service_workers='block')
        p.set_default_timeout(5000)
        def route(r):
            u=urlparse(r.request.url)
            f=(root/(u.path.removeprefix('/game/') or 'index.html')).resolve()
            if u.hostname!='preview.test' or root not in f.parents or not f.is_file():return r.abort()
            if offline and f.suffix=='.json':return r.abort()
            if r.request.method=='HEAD':return r.fulfill(status=200,headers={'Date':anchor,'Age':'0'})
            r.fulfill(path=f)
        p.route('**/*',route)
        p.add_init_script("""const time=performance.now.bind(performance);window.shift=0;
        performance.now=()=>time()+shift;
        const raf=window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame=f=>f.name==='frame'?(window.step=f,1):raf(f);
        localStorage.setItem('season.v1.clock',JSON.stringify({wall:Date.now(),server:Date.parse('2027-01-25T23:59:00+09:00')}));""")
        if offline:
            for k in ['stages.json','seasons.json']:
                p.add_init_script("localStorage.setItem('season.v1.data."+k+"',"+json.dumps((root/k).read_text())+")")
        p.goto('https://preview.test/game/?stage=1')
        p.wait_for_selector('[data-start="1"]')
        assert not p.locator(sel).count()
        p.evaluate('shift+=61000')
        p.wait_for_selector(sel)
        assert not p.locator('[data-start="season-newyear-2027"]').count()
        p.click(sel)
        p.evaluate("""()=>{let now=performance.now();for(let i=0;i<1600&&!document.querySelector('#retry');i++){
          const picks=[...document.querySelectorAll('.choices button')];
          const best=picks.sort((a,b)=>parseInt(b.innerText.match(/(\\d+)連鎖/)?.[1]||0)-parseInt(a.innerText.match(/(\\d+)連鎖/)?.[1]||0));
          (best.find(el=>/[345]連鎖/.test(el.innerText))||best.find(el=>el.innerText.includes('油'))||best[0])?.click();
          step(now+=43);
        }}""")
        assert '手に入れた' in p.inner_text('.season-prize'),p.inner_text('#mine')
        p.click('#backMenu')
        p.evaluate('shift+=9*86400000')
        p.wait_for_selector(sel,state='detached')
        assert '2027-01-26' in p.locator('.season-book').text_content()
        print(w,offline,'PASS')
        p.close()
    b.close()
