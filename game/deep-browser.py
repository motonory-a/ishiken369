"""python3 deep-browser.py [seed log from deep-runs.cjs]. No external requests."""
import json
from pathlib import Path
import shutil
import sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
POLICY = (ROOT/'deep-runs.cjs').read_text().split('module.exports=')[0]
PLAY = """({id})=>{
  const t=window.__t, g=t.g, cv=document.querySelector('#cv');
  if(!(g instanceof Core.Game)||document.querySelector('#lane0')||g.over)throw Error('not a fresh dig');
  const box=cv.getBoundingClientRect(),draw=Draw.frame;
  let frame=0,taps=0,errors=[];
  Draw.frame=(...args)=>{if(frame%450===0)draw(...args)};
  try {
    for(;frame<60*160&&t.state==='play';frame++){
      if(frame%42===0&&!g.over){
        const col=chooseColumn(g,id);
        if(col>=0&&col!==g.aim){
          const pos={pointerId:3,pointerType:'touch',isPrimary:true,bubbles:true,
            clientX:box.left+box.width*(col+.5)/7,clientY:box.top+box.height*.64};
          for(const type of ['pointerdown','pointerup'])cv.dispatchEvent(new PointerEvent(type,pos));
          if(g.aim!==col)throw Error('missed input');
          taps++;
        }
        if(g.gauge>=100&&(id===9||(id===25&&g.pair)||(id===30&&!(g.bands&(1<<Math.floor(g.depth/50))))||(id===14&&g.lamp*5<=g.lampMax*4)||(id===19&&!(g.bands&(1<<Math.floor(g.depth/50))))))document.querySelector('#skill').click();
      }
      t.step(1/60);
      if(frame%300===0&&t.state==='play')errors.push(...audit('#lay,#banner,#bsnd,#bpau,#cv,#skill'));
    }
  } finally { Draw.frame=draw }
  if(!g.over||!document.querySelector('#retry')||!taps)throw Error('dead end');
  errors.push(...audit('#overlay button,#overlay p,#overlay small,#overlay h2'));
  const result=document.querySelector('#overlay').innerText;
  if(/undefined|NaN/.test(result))throw Error(result);
  return [g.clear,frame/60,g.depth,g.tally||0,errors];
}"""
AUDIT = """window.audit = selector=>{
  const errors=[];
  for(const el of document.querySelectorAll(selector)){
    const r=el.getBoundingClientRect();
    if(!r.width||el.closest('[hidden]'))continue;
    if(r.left<-.5||r.right>innerWidth+.5||
      (el.tagName!=='CANVAS'&&getComputedStyle(el).display!=='inline'&&el.scrollWidth>el.clientWidth+1)||
      (el.tagName==='BUTTON'&&(r.width<44||r.height<44))||
      (!el.closest('.menu')&&!el.closest('.panel')&&(r.top<-.5||r.bottom>innerHeight+.5)))
        errors.push([el.id,el.innerText,r.x,r.width,r.height,el.scrollWidth]);
  }
  if(document.documentElement.scrollWidth>innerWidth)errors.push('page');
  return errors;
};"""
def route(r):
    u=urlparse(r.request.url)
    file=(ROOT/(u.path.removeprefix('/game/') or 'index.html')).resolve()
    if u.hostname!='local.test' or ROOT not in file.parents or not file.is_file():
        return r.abort()
    if r.request.method=='HEAD':
        return r.fulfill(status=200,headers={'Date':'Fri, 01 Jan 2027 03:00:00 GMT','Age':'0'})
    return r.fulfill(path=file)

def run():
    runs=json.loads(Path(sys.argv[1]).read_text()) if len(sys.argv)>1 else None
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=shutil.which('chromium'))
        for w,h in [(320,568),(390,844),(768,1024)]:
            p=b.new_page(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,service_workers='block')
            errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.route('**/*',route)
            p.add_init_script(POLICY+'\nwindow.chooseColumn=chooseColumn;'+AUDIT+"""
              window.__hold=true;
              localStorage.setItem('ishiken-chika-1',JSON.stringify({best:369,clears:5,coins:400}));
              localStorage.setItem('season.v1.hakkutsu.item.newyear-2027-gem','{"id":"newyear-2027-gem"}');
            """)
            p.goto('https://local.test/game/?stage=1')
            p.wait_for_selector('[data-start="30"]')
            saved=p.evaluate("Object.entries(localStorage).filter(([k])=>k.startsWith('ishiken-')||k.includes('.item.'))")
            issues=p.evaluate("audit('.tile button,.tile strong,.tile h2,.tile p')")
            assert not issues,issues
            for i in range(1,31):
                row=next(r for r in runs if r[0]==i and r[2]) if runs else [i,[2,2,2,3,2,2,2,2,2,1][i-21] if i>20 else (1 if i in (4,14,19) else 2)]
                p.evaluate('s=>{Date.now=()=>s}',row[1])
                print(w,i,row[1],flush=True)
                if i==1:
                    p.tap('[data-start="1"]')
                else:
                    p.tap('#next')
                p.wait_for_function('window.__t?.state==="play" && Draw.S>0')
                if i==6:
                    p.tap('#bpau')
                    assert p.evaluate('__t.state==="pau"')
                    p.tap('#bres')
                ok,seconds,depth,total,issues=p.evaluate(PLAY,{'id':i})
                assert ok and not issues and depth==300,(w,i,row,seconds,depth,total,issues)
                if runs:
                    assert total==row[5] and 0<seconds-row[3]<2.5,(w,i,row,seconds,total)
                assert p.locator('#next').count()==int(i<30)
                assert p.evaluate("s=>s.every(([k,v])=>localStorage.getItem(k)===v)",saved)
                assert not errors,errors
            p.tap('#retry')
            assert p.evaluate('__t.g.p.r===-1&&!__t.g.over')
            p.tap('#bpau')
            p.tap('#bend')
            p.wait_for_selector('[data-start="1"]')
            assert not p.evaluate("dataLayer.some(x=>x[0]==='event'&&x[1].startsWith('game_'))")
            print(w,'1-30 clear, retry, storage and layout OK',flush=True)
            p.close()
        b.close()
if __name__=='__main__':
    run()
