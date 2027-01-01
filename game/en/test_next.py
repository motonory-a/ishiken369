"""Run against a generated preview file. No server, service or live account."""
from pathlib import Path
import runpy
import sys
import shutil
from playwright.sync_api import sync_playwright

BASE=runpy.run_path(str(Path(__file__).resolve().parents[1]/"deep-browser.py"))
AUDIT=BASE["AUDIT"].replace("!el.closest('.menu')&&!el.closest('.panel')","el.closest('#field')")
PLAY=BASE["PLAY"].replace("#lay,#banner,#bsnd,#bpau,#cv,#skill","#field *,#cv")
# Observe the guard in the same task as the result, even on a slow browser.
PLAY=PLAY.replace('return [g.clear,',"""if([...document.querySelectorAll('#overlay button')].some(b=>!b.disabled))
    throw Error('unguarded result');
  return [g.clear,""")
INIT = """
window.__hold=true;
window.words=new Set();
window.canvasText=new Set();
window.spill=new Set();
const ctx=CanvasRenderingContext2D.prototype;
const orig=ctx.fillText;
ctx.fillText=function(text,x,y,...rest) {
  if(this.canvas.id==='cv'){
    canvasText.add(String(text));
    const w=this.measureText(text).width;
    if(this.textAlign==='center'&&(x<w/2-1||x+w/2>this.canvas.clientWidth+1))spill.add(String(text));
  }
  return orig.call(this,text,x,y,...rest);
};
const timeout=window.setTimeout.bind(window);
window.setTimeout=(fn,ms,...args)=>{
  if(ms===700)window.guardMs=ms;
  return timeout(fn,ms===700&&window.fast ? 1 : ms,...args);
};
""" + AUDIT + """
window.checkScreen=()=>{
  const issues=audit('#field *,#overlay *');
  for(const el of document.querySelectorAll('main,main *')){
    if(!el.getClientRects().length)continue;
    for(const s of [el.title,el.getAttribute('aria-label'),...Array.from(el.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent)])
      if(s)words.add(s);
    if(el.scrollHeight>el.clientHeight+2&&getComputedStyle(el).display!=='inline'&&el.tagName!=='CANVAS')
      issues.push([el.tagName,el.id,el.className,el.innerText.slice(0,60),'height',el.scrollHeight,el.clientHeight]);
  }
  return issues;
};
"""
WAIT="() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))"


def run(path, lang="en", seeds=None):
    seeds=seeds or {i:1 if i in (4,14,19) else 2 for i in range(1,21)}
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=shutil.which('chromium'))
        for w,h in [(320,568),(390,844),(393,852),(768,1024)]:
            for size in [100,150]:
                p=b.new_page(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True)
                p.set_default_timeout(4000)
                errors=[]
                p.on("pageerror",lambda e:errors.append(str(e)))
                p.on("request",lambda req:errors.append(req.url[:50]) if not req.url.startswith(("https://local.test/preview","data:")) else None)
                p.add_init_script(INIT+BASE["POLICY"]+";window.chooseColumn=chooseColumn")
                p.route("**/*",lambda r:r.fulfill(path=Path(path).resolve(),content_type="text/html; charset=utf-8") if r.request.url=='https://local.test/preview' else r.abort())
                p.goto("https://local.test/preview")
                p.evaluate("size=>document.documentElement.style.fontSize=size+'%'",size)
                def check(where):
                    issues=p.evaluate("checkScreen()")
                    assert not errors+issues,(w,size,where,errors,issues)
                check("menu")
                assert p.evaluate("document.documentElement.lang")==lang
                assert p.locator('[data-start]').count()==len(seeds)
                assert p.evaluate("Promise.all(Object.values(preview.images).map(src=>{const img=new Image(); img.src=src; return img.decode().then(()=>img.width>0)})).then(a=>a.every(Boolean))")
                for j,(i,seed) in enumerate(seeds.items()):
                    p.evaluate('s=>{Date.now=()=>s}',seed)
                    p.tap('#next' if j else '[data-start="'+str(i)+'"]')
                    check("brief")
                    p.tap('#start')
                    p.evaluate(WAIT)
                    check("play")
                    if not j:
                        p.tap('#cv',position={'x':4,'y':30})
                        assert p.evaluate("__t.g.aim===0")
                        p.tap('#cv',position={'x':w/2,'y':30})
                        p.tap('#bpau')
                        check("pause")
                        assert p.evaluate("__t.step(1); __t.elapsed===0 && __t.state==='pause'")
                        p.tap('#bres')
                        p.evaluate(WAIT)
                    ok,sec,depth,total,issues=p.evaluate(PLAY,{'id':i})
                    assert not issues and ok and depth==300,(w,size,i,sec,depth,total,issues,errors)
                    check("win")
                    assert p.locator("#next").count()==int(j+1<len(seeds))
                    if not j:
                        assert p.evaluate('window.guardMs===700')
                        p.evaluate("window.fast=true")
                p.tap('#retry')
                p.evaluate(WAIT)
                # A missed goal or empty lamp must still offer a way back.
                p.evaluate("__t.g.lamp=0; __t.step(1/60)")
                assert p.evaluate("!__t.g.clear && __t.state==='done'")
                check("loss")
                p.tap('#retry')
                p.tap('#bpau')
                p.tap('#bend')
                check("return")
                issues=p.evaluate(r"""()=>{
                  const all=[...words,...canvasText];
                  return [all.filter(s=>/undefined|NaN/.test(s)||(document.documentElement.lang==='en'&&/[ぁ-ヿ一-鿿]/.test(s))),
                    [...spill],words.size,canvasText.size,localStorage.length,sessionStorage.length];
                }""")
                print(w,size,len(seeds),issues,errors,flush=True)
                assert not any(issues[:2]+issues[4:]+errors)
                p.close()
        b.close()


if __name__=='__main__':
    run(sys.argv[1])
