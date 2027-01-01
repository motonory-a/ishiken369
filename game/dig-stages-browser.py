"""Run 30 seeds per regular stage and size against the real seven-column UI, locally."""
import os
from pathlib import Path
import shutil
import statistics
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
url = 'https://local.test/game/?stage=1'
def local(route):
    u = urlparse(route.request.url)
    path = (root / (u.path.removeprefix('/game/') or 'index.html')).resolve()
    if u.hostname != 'local.test' or root not in path.parents or not path.is_file():
        return route.abort()
    if route.request.method == 'HEAD':
        return route.fulfill(status=200,headers={'Date':'Fri, 01 Jan 2027 03:00:00 GMT','Age':'0'})
    return route.fulfill(path=path)

# Check the live HUD and results at their full size. Skip intermediate paints
# only during fast-forward, without replacing a cell, score, timer or objective.
play = """id=>{
  const t=window.__t, g=t.g, cv=document.querySelector('#cv'), rect=cv.getBoundingClientRect();
  if (!(g instanceof Core.Game) || document.querySelector('#lane0') || g.over)
    throw Error('expected the ordinary digger');
  const check=()=>{
    for(const el of document.querySelectorAll('#cv,#lay,#banner,#bpau,#bsnd,#skill,#dep,#overlay button,#overlay h2,#overlay p,#overlay small')){
      const r=el.getBoundingClientRect();
      if(r.width && (r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
        (el.tagName!=='CANVAS'&&el.scrollWidth>el.clientWidth+1 && getComputedStyle(el).display!=='inline')))
          throw Error('clipped '+el.tagName+' '+el.id+' '+r.bottom+' '+el.innerText);
    }
    if(document.documentElement.scrollWidth>innerWidth)throw Error('page');
  };
  const draw=Draw.frame;
  let frame=0;
  Draw.frame=(...args)=>{if(frame%300===0)draw(...args)};
  try{
    for(;frame<60*160 && t.state==='play';frame++){
      if(frame%42===0 && !g.over){
        let col=-1;
        // Visible cells only: aim for oil and, on stage 5, matching 3x3 groups.
        for(let y=Math.max(0,g.p.r);y<=g.p.r+5;y++){
          const q=g.rows[y];
          if(col<0)col=q.findIndex(cell=>cell.t==='O');
          if(id===5 && g.large<2 && y>210 && y<270){
            const x=q.findIndex((cell,i)=>cell.t==='G' && i<=4 &&
              g.rows.slice(y,y+3).every(row=>row.slice(i,i+3).every(k=>k.t==='G'&&k.c===cell.c)));
            if(x>=0){col=x+1;break;}
          }
        }
        if(col>=0 && g.aim!==col){
          const touch={pointerId:3,pointerType:'touch',isPrimary:true,bubbles:true,
            clientX:rect.left+rect.width*(col+.5)/7,clientY:rect.top+rect.height*.64};
          for(const type of ['pointerdown','pointerup'])cv.dispatchEvent(new PointerEvent(type,touch));
          if(g.aim!==col)throw Error('column');
        }
      }
      t.step(1/60);
      if(frame%300===0 && t.state==='play'){
        check();
        const progress=document.querySelector('#lay').textContent;
        if(!progress.includes(['','','最長','灯り','ひび岩','大結晶'][id]))throw Error(progress);
      }
    }
  }finally{Draw.frame=draw}
  const ratio=100*g.lamp/g.lampMax, lamp=Math.floor(ratio);
  const goal=[,,g.best>=5,ratio>=50,g.cracks>=3,g.large>=2&&ratio>=30][id];
  if(!g.over || g.got.length || g.clear!==(g.depth===300 && g.lamp>0 && goal))
    throw Error('goal or time');
  check();
  const result=document.querySelector('#overlay').innerText;
  if(g.clear!==result.includes('発掘成功') || (g.clear&&!result.includes('ランプ '+lamp+'%')))
    throw Error('incorrect result '+result);
  if((g.clear && id<20)!==!!document.querySelector('#next'))throw Error('wrong next');
  if(!g.clear && !result.includes(g.lamp?'あと':'灯り切れ'))throw Error(result);
  return [g.clear?'clear':!g.lamp?'empty':id===5&&g.large<2?'large':'goal',frame/60,g.depth,lamp];
}"""

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('chromium'))
    for w,h in [(390,760),(320,568)]:
        p=b.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,service_workers='block')
        p.route('**/*',local)
        p.set_default_timeout(14000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.add_init_script("""window.__hold=true;
            localStorage.setItem('ishiken-chika-1',JSON.stringify({best:369,clears:5,coins:400,
              found:{1:2,128:1},up:{lamp:4,sense:2,spark:1,drill:1},snd:false}));
            localStorage.setItem('season.v1.hakkutsu.item.newyear-2027-gem',JSON.stringify({
              id:'newyear-2027-gem',name:'初日の出の結晶',earned:'2026-12-31',sprite:10,free:true}));""")
        p.goto(url)
        p.wait_for_selector('[data-start="season-newyear-2027"]')
        saved=p.evaluate("Object.entries(localStorage).filter(([k])=>k.startsWith('ishiken-')||k.includes('.item.'))")
        for stage in [2,3,4,5]:
            select=f'[data-start="{stage}"]'
            p.tap(select)
            p.wait_for_selector('#cv')
            p.touchscreen.tap(w*.9,h*.6)
            assert p.evaluate('__t.g.aim===6')
            p.tap('#bpau')
            p.tap('#bpad')
            p.tap('#bres')
            p.tap('#pad [data-d=left]')
            p.tap('#bpau')
            p.tap('#bpad')
            p.tap('#bend')
            trials=[]
            followed=False
            for seed in range(1,int(os.environ.get('SEEDS','30'))+1):
                p.evaluate('seed=>{Date.now=()=>seed}',seed)
                p.tap(select)
                p.wait_for_selector('#cv')
                p.wait_for_function('Draw.S>0')
                result=p.evaluate(play,stage)
                trials.append(result)
                assert p.evaluate("s=>s.every(([k,v])=>localStorage.getItem(k)===v)",saved)
                assert not errors,errors
                if seed==1:
                    assert p.is_disabled('#retry')
                    p.tap('#retry')
                    assert p.evaluate('__t.g.p.r===-1 && !__t.g.over')
                    p.tap('#bpau')
                    p.tap('#bend')
                elif not followed and result[0]=='clear' and stage<5:
                    p.tap('#next')
                    p.evaluate('__t.step(1/60)')
                    assert ['','','最長','灯り','ひび岩','大結晶'][stage+1] in p.inner_text('#lay')
                    p.tap('#bpau')
                    p.tap('#bend')
                    followed=True
                else:
                    p.tap('#backMenu')
            counts={k:sum(t[0]==k for t in trials) for k in ['clear','empty','goal','large']}
            seconds=[x[1] for x in trials]
            print(w,stage,counts,'min/mean/median/max',
                  [round(f(seconds),2) for f in (min,statistics.mean,statistics.median,max)],flush=True)
            if len(trials)==30:assert counts['clear'] and (stage==5 or followed)
        assert not p.evaluate("dataLayer.some(x=>x[0]==='event'&&x[1].startsWith('game_'))")
        assert not errors,errors
        p.close()
    b.close()
