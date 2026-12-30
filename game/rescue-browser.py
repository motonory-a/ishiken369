"""python3 rescue-browser.py [comparison.png]. Local files, no analytics or remote requests."""
from base64 import b64encode
from pathlib import Path
import shutil, statistics, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from rescue_test import play

root=Path(__file__).resolve().parent
url='https://local.test/game/'
def route(r):
    u=urlparse(r.request.url)
    path=(root/(u.path.removeprefix('/game/') or 'index.html')).resolve()
    if u.hostname!='local.test' or root not in path.parents or not path.is_file():return r.abort()
    if r.request.method=='HEAD':return r.fulfill(status=200,headers={'Date':'Fri, 01 Jan 2027 03:00:00 GMT','Age':'0'})
    return r.fulfill(path=path)

check="""()=>{
  const bad=[];
  for(const el of document.querySelectorAll('#cv,#lay,#bpau,#bsnd,#skill,#dep,#overlay button,#overlay h2,#overlay p')){
    const r=el.getBoundingClientRect();
    if(r.width&&(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
       (el.tagName!=='CANVAS'&&el.scrollWidth>el.clientWidth+1)))bad.push(el.id||el.tagName);
  }
  if(document.documentElement.scrollWidth>innerWidth)bad.push('page');
  return bad
}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('chromium'))
    shots=[]
    for w,h in [(390,760),(320,568)]:
        p=b.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,service_workers='block')
        p.route('**/*',route)
        p.set_default_timeout(10000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.add_init_script("""window.__hold=true;Date.now=()=>1;
          if(!localStorage.getItem('ishiken-chika-1')) {
            localStorage.setItem('ishiken-chika-1',JSON.stringify({best:369,clears:5,coins:300,
              found:{1:2,128:1},up:{lamp:4,sense:2,spark:1,drill:0},tips:{tut:1},snd:false}));
            localStorage.setItem('season.v1.hakkutsu.item.newyear-2027-gem',JSON.stringify({
              id:'newyear-2027-gem',name:'初日の出の結晶',earned:'2026-12-31',sprite:10,free:true}));
          }""")
        def layout():
            bad=p.evaluate(check)
            assert not bad,(w,bad)
        def screen():
            p.wait_for_function('Draw.S>0',polling=50)
            p.wait_for_timeout(300)
            p.evaluate('()=>{for(let i=0;i<160;i++)__t.step(1/60)}')
            layout()
            if w==390:shots.append(b64encode(p.screenshot(animations='disabled')).decode())
        p.goto(url)
        p.tap('#bgo')
        screen()
        saved=p.evaluate("Object.entries(localStorage).filter(([k])=>k.startsWith('ishiken-')||k.includes('.item.'))")
        p.goto(url+'?stage=1')
        p.tap('[data-start="1"]')
        screen()
        p.touchscreen.tap(w*.92,h*.65)
        assert p.evaluate('__t.g.aim===6')
        p.tap('#bpau')
        p.tap('#bpad')
        p.tap('#bres')
        p.tap('#pad [data-d=left]')
        p.tap('#bpau')
        p.tap('#bpad')
        p.tap('#bend')
        p.wait_for_selector('[data-start="season-newyear-2027"]')
        trials=[]
        for seed in range(1,31):
            p.evaluate('seed=>{Date.now=()=>seed}',seed)
            p.tap('[data-start="1"]')
            p.wait_for_selector('#cv')
            assert p.evaluate("__t.g instanceof Core.Game && document.querySelectorAll('#lane0,#lane1,#lane2').length===0")
            result=p.evaluate(play,True)
            trials.append(result)
            layout()
            if result[0]:
                assert '救出成功' in p.inner_text('#overlay')
            else:
                assert result[3]==0 and '灯り切れ' in p.inner_text('#overlay')
            assert p.evaluate("s=>s.every(([k,v])=>localStorage.getItem(k)===v)",saved)
            assert not errors,errors
            if seed==30 and result[0]:
                p.tap('#next')
                p.wait_for_selector('#cv')
                p.evaluate('__t.step(1/60)')
                assert '最長' in p.inner_text('#lay') and not p.locator('#lane1').count()
            else:p.tap('#backMenu')
        assert not p.evaluate("dataLayer.some(x=>x[0]==='event'&&x[1].startsWith('game_'))")
        wins=sum(x[0] for x in trials)
        seconds=[x[1] for x in trials]
        print(w,h,'success',wins,'lamp',30-wins,'time min/mean/median/max',
            [round(f(seconds),2) for f in (min,statistics.mean,statistics.median,max)],'overflow/errors',0,errors,flush=True)
        print('seed, clear, elapsed, depth, lamp',list(enumerate(trials,1)),flush=True)
        assert 18<=wins<=27 and not errors
        p.close()
    if len(sys.argv)>1:
        p=b.new_page(viewport={'width':820,'height':830})
        p.set_content('<style>body{margin:0;background:#f3f5fa;display:flex;justify-content:space-evenly;font:600 19px sans-serif;color:#242537;text-align:center}header{line-height:52px}img{display:block}</style>'+
            ''.join(f'<section><header>{name}</header><img src="data:image/png;base64,{img}"></section>'
              for name,img in zip(['369m版','ステージ1　仲間を1人助ける'],shots)))
        p.screenshot(path=sys.argv[1])
    b.close()
