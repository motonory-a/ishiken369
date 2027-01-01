"""Do not change a visitor's old saves by playing, retrying or switching to the ordinary mode."""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
import shutil, json
root=Path(__file__).resolve().parent
classic='ishiken-chika-1'
old={classic:json.dumps(dict(best=369,runs=18,clears=6,found={'1':7,'18':2},coins=507,up=dict(lamp=3,drill=2,sense=1,spark=1),mate=1,tips=dict(tut=1),snd=False,legacy='retained'))}
for item,sprite,earned in [('newyear-2027-gem',10,'2026-12-31'),('legacy-trial',11,'2026-12-01')]:
 old['season.v1.hakkutsu.item.'+item]=json.dumps(dict(id=item,name='旧版の結晶',sprite=sprite,free=True,earned=earned))
def local(r):
 u=urlsplit(r.request.url)
 if u.hostname!='local.test' or not u.path.startswith('/game/') or '..' in u.path:return r.abort()
 f=root/(u.path[6:] or 'index.html')
 if not f.is_file():return r.abort()
 if r.request.method=='HEAD':return r.fulfill(status=200,headers={'Date':'Fri, 01 Jan 2027 03:00:00 GMT','Age':'0'})
 return r.fulfill(path=f)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--disable-dev-shm-usage'])
 for w,h in [(320,568),(393,739),(768,1024)]:
  p=b.new_page(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,service_workers='block')
  p.set_default_timeout(45000)
  errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
  p.route('**/*',local);p.add_init_script('window.__hold=true')
  p.goto('https://local.test/game/?stage=1')
  p.evaluate('data=>Object.entries(data).forEach(([k,v])=>localStorage.setItem(k,v))',old)
  p.reload();p.wait_for_selector('[data-start="30"]')
  assert '2個' in p.inner_text('.season-book summary')
  for n in (1,10,11,20,21,30):
   p.tap('[data-start="'+str(n)+'"]')
   p.wait_for_function('window.__t?.state==="play" && Draw.S>0')
   p.evaluate('__t.g.lamp=0;for(let i=0;i<90&&__t.state==="play";i++)__t.step(1/60)')
   p.tap('#retry');p.tap('#bpau');p.tap('#bend')
   p.wait_for_selector('#classic')
   assert p.evaluate('a=>Object.keys(a).every(k=>localStorage.getItem(k)===a[k])',old)
  p.tap('#classic');p.wait_for_url('https://local.test/game/');p.wait_for_selector('#bStages');p.wait_for_function('!!window.__t?.S')
  assert p.evaluate('__t.S.best===369 && __t.S.runs===18 && __t.S.up.lamp===3 && __t.S.coins===507')
  # Ordinary mode adds defaults, visit day and daily goals on first load.
  # Every value that was already in this old record must survive that migration.
  current=p.evaluate('Object.fromEntries(Object.entries(localStorage))')
  for k,v in old.items():
   if k!=classic:assert current[k]==v
   else:
    data=json.loads(current[k])
    for name,value in json.loads(v).items():assert data[name]==value,(name,data[name],value)
  p.tap('#bStages');p.wait_for_selector('[data-start="30"]')
  assert p.evaluate('a=>Object.keys(a).every(k=>localStorage.getItem(k)===a[k])',{k:current[k] for k in old})
  assert not errs,errs
  print(w,'stage 1/10/11/20/21/30 + classic: legacy fields + items preserved; normalized bytes identical after returning',flush=True)
  p.close()
 b.close()
