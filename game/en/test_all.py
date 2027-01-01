"""python3 game/en/test_all.py ALL.html. UI and save compatibility. Offline only."""
from test_next import BASE,PLAY,WAIT,INIT
from playwright.sync_api import sync_playwright
from pack_all import page as build,seasons
from pathlib import Path
import sys,json,shutil
file=Path(sys.argv[1])
assert file.read_text()==build()
host='https://local.test/preview'
key='kira.preview.1212.v1'
sample={'ishiken-chika-1':'{"found":{"1":2},"best":369,"coins":700,"extra":1}',
        'season.v1.hakkutsu.item.newyear-2027-gem':'{"id":"newyear-2027-gem","earned":"2026-12-31","free":true,"sprite":10,"name":"初日の出の結晶"}'}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which("chromium"),args=['--disable-dev-shm-usage'])
 for width,height,size in [(320,568,150),(393,852,100)]:
  p=b.new_page(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,service_workers="block")
  p.set_default_timeout(45000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.route("**/*",lambda r:r.fulfill(path=file.resolve(),content_type="text/html;charset=utf-8") if r.request.url==host else r.abort())
  p.add_init_script(INIT+BASE["POLICY"]+";window.chooseColumn=chooseColumn;window.fast=true")
  p.goto(host);p.evaluate("data=>Object.entries(data).forEach(([k,v])=>localStorage.setItem(k,v))",sample)
  p.evaluate("size=>document.documentElement.style.fontSize=size+'%'",size)
  def check():
   bad=p.evaluate('checkScreen()')
   assert not errors+bad,(errors,bad)
   if p.evaluate("document.documentElement.lang==='en'"):
    assert not p.evaluate(r"()=>/[ぁ-ヿ一-鿿]/.test(document.body.innerText.replace('日本語',''))"),p.inner_text('body')
  for lang in ['ja','en']:
   if lang=='en':
    assert len(json.loads(p.evaluate("k=>localStorage.getItem(k)",key))['found'])>=4
    if width==393:
     p.evaluate("k=>localStorage.removeItem(k)",key);p.reload()
    p.tap('#language');p.tap('#regular');p.evaluate("canvasText.clear()")
   assert p.evaluate("document.documentElement.lang")==lang
   for group,ids in [('regular',list(range(1,31))),('events',[s['id'] for s in seasons])]:
    p.tap('#'+group)
    assert p.locator('[data-start]').count()==len(ids);check()
    for j,n in enumerate(ids):
     seed=[2,2,2,3,2,2,2,2,2,1][n-21] if isinstance(n,int) and n>20 else (1 if n in (4,14,19,'hanami-2027') else 2)
     p.evaluate("n=>{Date.now=()=>n}",seed)
     p.evaluate("id=>document.querySelector('[data-start=\"'+id+'\"]').click()",n)
     check()
     p.evaluate("document.querySelector('#start').click()");p.evaluate(WAIT)
     check()
     if j==0:
      p.tap('#bpau');check();p.tap('#bres');p.evaluate(WAIT)
     ok,sec,depth,total,bad=p.evaluate(PLAY,{'id':n})
     assert ok and not bad and depth==300,(lang,n,sec,total,bad)
     check()
     assert p.locator('#next').count()==int(j<len(ids)-1)
     p.evaluate("document.querySelector('#backMenu').click()")
    print(width,lang,group,len(ids),flush=True)
   if lang=='en':assert not p.evaluate(r"()=>[...canvasText].some(t=>/[ぁ-ヿ一-鿿]/.test(t))"),p.evaluate(r"()=>[...canvasText].filter(t=>/[ぁ-ヿ一-鿿]/.test(t))")
  p.reload();assert p.locator('.card').count()==30
  assert p.evaluate("a=>Object.keys(a).every(k=>localStorage.getItem(k)===a[k])",sample)
  record=json.loads(p.evaluate("k=>localStorage.getItem(k)",key))
  assert len(record['best'])==36
  p.tap('#events');assert p.locator('.card').count()==6
  assert len(record['found'])>=4,record
  p.evaluate("k=>localStorage.setItem(k,'broken')",key);p.reload()
  assert '保存できません' in p.inner_text('#overlay')
  assert p.evaluate('k=>localStorage.getItem(k)',key)=='broken'
  p.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}})")
  p.reload();p.tap('#events');p.tap('#language')
  assert 'Saving is unavailable' in p.inner_text('#overlay') and not errors,errors
  p.close()
 b.close()
