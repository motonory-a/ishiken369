"""Playwright/Chromium, local responses only. python game/boot1212.py"""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
import json, shutil
game=Path(__file__).resolve().parent
def go(b,w):
 p=b.new_page(viewport={"width":w,"height":800},is_mobile=True,has_touch=True,service_workers="block")
 seen={};errors=[]
 def local(r):
  u=urlsplit(r.request.url)
  if u.hostname!="local.test" or not u.path.startswith('/game/') or '..' in u.path:return r.abort()
  path=u.path[6:] or 'index.html'
  f=game/path
  if not f.is_file():return r.abort()
  if r.request.method=='HEAD':return r.fulfill(status=200,headers={"Date":"Fri, 01 Jan 2027 03:00:00 GMT","Age":"0"})
  seen[path]=f.stat().st_size
  return r.fulfill(path=f)
 p.route('**/*',local)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("Math.random=()=>.43")
 p.goto("https://local.test/game/",wait_until="domcontentloaded")
 p.wait_for_timeout(2000)
 first=sorted(v for v in seen if v.startswith("img/lay"))
 print(w,sum(seen.values()),len(seen),first,'overflow',p.evaluate('document.documentElement.scrollWidth-innerWidth'),flush=True)
 assert p.evaluate("document.documentElement.scrollWidth<=innerWidth && !!window.__t")
 assert first==['img/lay0.webp','img/lay1.webp'],first
 p.evaluate("""()=>{window.__hold=true;__t.S.snd=false;__t.start();
   const g=__t.g;g.gen(370);
   for(const y of [0,45,95,155,215,275,335]){
     g.p.y=y;Draw.frame(g,.1,false)
   }
 }""")
 p.wait_for_timeout(400)
 p.evaluate('Draw.frame(__t.g,1/60,false)')
 layers=[k for k in seen if k.startswith("img/lay")]
 assert len(layers)==7,layers
 print(w,"all layers requested",len(layers))
 assert not errors,errors
 p.close()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which("chromium"),args=['--disable-dev-shm-usage'])
 for w in (320,390):go(b,w)
 b.close()
