"""python3 tests/ken-gate.py OUT [old-app.js] [文字倍率]"""
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlparse
import sys,shutil,csv
root=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1]);out.mkdir(exist_ok=True)
z=float(sys.argv[3]) if len(sys.argv)>3 else 1
with sync_playwright() as p,open(out/'gate.csv','w',encoding='utf-8-sig') as f:
 b=p.chromium.launch(executable_path=shutil.which('chromium'))
 w=csv.writer(f);w.writerow(['版','幅','番号','案内','ストア'])
 for old in ([True,False] if len(sys.argv)>2 else [False]):
  for ua,width in [('Android',360),('iPhone',393),('Android',320),('Desktop',980)]:
   errors=[]
   t=b.new_page(viewport={'width':width,'height':640 if width<=360 else 844},user_agent=ua,service_workers='block',is_mobile=True,has_touch=True)
   t.set_default_timeout(4500)
   def local(r):
    u=urlparse(r.request.url);path=(root/u.path.lstrip('/')).resolve()
    if u.netloc!='local.invalid' or root not in path.parents or (z>1 and u.path.startswith('/img/')):return r.abort()
    if old and path.name=='app.js':path=Path(sys.argv[2])
    if not path.is_file():return r.abort()
    if path.suffix=='.js' and u.path=='/app.js':return r.fulfill(body=path.read_text().replace('function vGirl(n){','window.renderProfile=vGirl;function vGirl(n){'),content_type='text/javascript')
    r.fulfill(path=path)
   t.route('**/*',local);t.on('pageerror',lambda e:errors.append(str(e)))
   t.goto('https://local.invalid/index.html#/girl/7')
   # 装飾の光がボタンの外を通る瞬間を文字幅に含めない。
   t.add_style_tag(content=".btn.pri::after{animation:none!important}")
   t.locator('[data-oshi-big="7"]').wait_for()
   t.evaluate("""z=>{document.addEventListener('click',e=>{if(e.target.closest('[data-playlink],[data-applink]'))e.preventDefault()},true);
   if(z>1){let zoom=()=>{for(let x of document.querySelectorAll('main *:not([data-z])')){
   if([...x.childNodes].some(t=>t.nodeType===3&&t.textContent.trim())){x.dataset.z=1;x.style.fontSize=(parseFloat(getComputedStyle(x).fontSize)*z)+'px'}}};
   new MutationObserver(zoom).observe(document.body,{childList:true,subtree:true});zoom()}}""",z)
   counts=t.evaluate("""()=>Array.from({length:369},(_,i)=>{let d=document.createElement('template');d.innerHTML=window.renderProfile(i+1);
   return [d.content.querySelectorAll('[data-sample],[data-member-talk]').length,d.content.querySelectorAll('[data-applink],[data-playlink]').length]})""")
   for i,(g,l) in enumerate(counts,1):
    assert g==int(not old or i<=6) and l==(0 if old or i<=6 else (2 if ua=='Desktop' else 1)),(i,g,l)
    w.writerow(['before' if old else 'after',width,i,g,l])
   if not old and width in [320,360,393]:
    checked=t.evaluate("""()=>{
     const main=document.querySelector('main'),saved=[...main.childNodes];
     let galleries=0;
     for(let n=1;n<=369;n++){
       const tpl=document.createElement('template');tpl.innerHTML=window.renderProfile(n);
       for(const img of tpl.content.querySelectorAll('img'))img.removeAttribute('src');
       main.replaceChildren(tpl.content);
       const card=main.querySelector('[data-member-talk]'), pics=main.querySelector('.scenes')||main.querySelector('.hero2');
       if(pics.classList.contains('scenes'))galleries++;
       if(pics.getBoundingClientRect().bottom>card.getBoundingClientRect().top+1 || card.scrollWidth>card.clientWidth+1)throw Error('order/width '+n);
       if(n<=6)continue;
       const d=card.querySelector('details');
       if(d.open||!card.innerText.includes('13歳以上'))throw Error('closed '+n);
       d.querySelector('summary').click();
       if(!d.open||!d.innerText.includes('最大90日')||!d.innerText.includes('自動更新')||card.scrollWidth>card.clientWidth+1)throw Error('open '+n);
     }
     main.replaceChildren(...saved);return galleries;
    }""")
    print(width,'369 profiles, galleries',checked,flush=True)
   t.locator('[data-oshi-big]').evaluate('x=>x.scrollIntoView({block:"start"})')
   t.wait_for_timeout(450)
   t.screenshot(path=out/f"{width}-{'before' if old else 'after'}.png")
   if not old:
    for n,src in [(7,'profile'),(1,'sample'),(0,'home')]:
     t.evaluate("n=>location.hash=n?'/girl/'+n:'/'",n)
     if n==1:
      t.locator('[data-trial=open]').tap()
      t.locator('[data-trial="1"]').tap()
     if not n:t.locator('.install-card [data-talk-guide]').wait_for()
     gate=t.locator('[data-talk-guide]');assert gate.count()==1
     assert '13歳以上' in gate.inner_text()
     assert gate.evaluate("d=>[d,...d.querySelectorAll('p,a')].every(x=>x.scrollWidth<=x.clientWidth+1)"),(width,n,gate.evaluate("d=>[d,...d.querySelectorAll('p,a')].map(x=>[x.tagName,x.scrollWidth,x.clientWidth])"))
     for a in gate.locator('a').all():
      t.evaluate("window.ev=[];window.gtag=(...a)=>ev.push(a);true")
      url=a.get_attribute('href')
      a.tap();e=t.evaluate('ev')
      assert len(e)==1 and e[0][1]==('play_store_click' if 'play.google' in url else 'app_store_click') and e[0][2]['talk_entry']==src,e
      assert 'girl/' not in str(e)
   assert not errors,errors
   print(old,width,'OK',flush=True);t.close()
 b.close()
