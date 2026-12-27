"""Generate and play both local drafts. No network or release catalogue changes."""
import shutil,subprocess,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
    subprocess.run(['node',Path(__file__).with_suffix('.cjs'),temp],check=True)
    b=pw.chromium.launch(executable_path=shutil.which('chromium'))
    for path in sorted(Path(temp).glob('*.html')):
        for w in (360,393):
            p=b.new_page(viewport=dict(width=w,height=790),service_workers='block')
            errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            def route(r):
                if r.request.url=='https://preview.test/':return r.fulfill(path=path)
                errors.append(r.request.url[:50])
                r.abort()
            p.route('**/*',route)
            p.add_init_script("""const raf=window.requestAnimationFrame.bind(window);
                window.requestAnimationFrame=f=>f.name==='frame'?(window.step=f,1):raf(f);""")
            p.goto('https://preview.test/')
            p.wait_for_timeout(300)
            assert not errors, errors
            assert p.locator('[data-start]').count()==1, p.inner_text('body')
            p.locator('[data-start]').click()
            p.evaluate("""()=>{let now=performance.now();for(let i=0;i<2000&&!document.querySelector('#retry');i++){
              const buttons=[...document.querySelectorAll('.choices button')];
              (buttons.find(el=>/[3456]連鎖/.test(el.innerText))||buttons.find(el=>el.innerText.includes('油')))?.click();
              step(now+=43);
            }}""")
            assert not errors, errors
            assert '発掘成功' in p.inner_text('#mine'),p.inner_text('#mine')
            assert p.evaluate('localStorage.length===0 && document.body.scrollWidth<=innerWidth')
            print(path.stem,w,'PASS')
            p.close()
    b.close()
