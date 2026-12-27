from pathlib import Path
from playwright.sync_api import sync_playwright
from zipfile import ZipFile
import shutil, mimetypes
from urllib.parse import urlsplit
import re
game=Path(__file__).resolve().parents[1]
helpers=(game/'stage345-browser.py').read_text()
def js(name):return helpers.split(name+'="""')[1].split('"""')[0]
plans=[['Ameria','Oil','chain'],['5 chain','Oil','chain','Gem'],['Oil','chain','Gem'],['+rock','Oil','chain','Gem'],['Giant','5 chain','Oil','chain','Gem']]
drive=(game/'stage610-browser.py').read_text().split('finish="""')[1].split('"""')[0]
drive=drive.replace(chr(92)*2,chr(92))
for a,b in [('灯り','Light'),('硬い岩','Rock'),('油','Oil'),('連鎖',' chain'),('＋虹','+Wild'),('黒','Dark'),('＋仲間','+Pal'),('＋岩','+rock')]:
    drive=drive.replace(a,b)
with ZipFile(game.parent/'ai-reports/codex/Ishiken-Gem-Dig-EN-Preview.zip') as z,sync_playwright() as pw:
    assert z.testzip() is None
    b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
    for w,h in [(320,640),(360,800),(393,852),(960,720)]:
        errors=[]
        p=b.new_page(viewport={'width':w,'height':h})
        p.on('pageerror',lambda e:errors.append(str(e)))
        def intercept(r):
            u=urlsplit(r.request.url)
            path=u.path[1:] or 'index.html'
            if u.netloc!='offline.test' or path not in z.namelist():
                errors.append(r.request.url)
                return r.abort()
            return r.fulfill(body=z.read(path),content_type=mimetypes.guess_type(path)[0])
        p.route('**/*',intercept)
        p.add_init_script(js('init').split('window.buzz')[0])
        p.goto('https://offline.test/')
        assert not errors,errors
        assert p.locator('[data-start]').count()==10
        p.locator('#sound').click(timeout=2000)
        for i,plan in enumerate(plans+[6,7,8,9,10],1):
            def check():
                for f in ('clipped','small'):
                    bad=p.evaluate(js(f))
                    if bad:errors.append([w,i,f,bad])
            p.evaluate("i=>document.querySelectorAll('[data-start]')[i-1].click()",i)
            check()
            p.locator('#pause').click(timeout=2000)
            check()
            p.locator('#resume').click(timeout=2000)
            p.evaluate("window.testNow=performance.now()")
            p.evaluate(js('finish') if i<=5 else drive,plan)
            check()
            print(w,i,p.locator('#overlay h2').all_text_contents(),errors[:2],flush=True)
            assert p.locator('#retry').count(),errors
            if i<10:assert p.locator('#next').count()
            else:assert 'Rescue' in p.inner_text('#overlay') and not p.locator('#next').count()
            p.locator('#backMenu').click(timeout=3000)
        p.close()
        assert not errors,errors
