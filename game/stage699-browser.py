"""python game/stage699-browser.py  ローカルの試遊版で11〜20を続けて遊ぶ。外部通信は遮断。"""
import json,sys,os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent

def offline(r):
    u=urlparse(r.request.url)
    path=(root/(u.path.removeprefix('/game/') or 'index.html')).resolve()
    if u.hostname!='local.test' or root not in path.parents or not path.is_file():return r.abort()
    if r.request.method=='HEAD':
        return r.fulfill(status=200,headers={'Date':'Sun, 27 Dec 2026 03:00:00 GMT','Age':'0'})
    return r.fulfill(path=path)


# 6〜10面と同じ表示を読む操作役。盤の内部や記録は操作しない。
init="""
const raf=window.requestAnimationFrame.bind(window);
window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.gameFrame=fn;return 1}return raf(fn)};
window.advance=(n=1)=>{for(let i=0;i<n;i++)gameFrame(window.testNow=(window.testNow||performance.now())+50)};
"""
clipped="""()=>{
  const mine=document.querySelector('#mine').getBoundingClientRect(),bad=[];
  for(const el of document.querySelectorAll('#mine *')){
    if(![...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;
    const r=el.getBoundingClientRect(),s=getComputedStyle(el);
    if(!r.width||s.visibility==='hidden'||el.closest('[hidden]')||(el.closest('.dark')&&s.opacity==='0'))continue;
    const range=document.createRange();range.selectNodeContents(el);
    const t=range.getBoundingClientRect(),box=el.closest('button,.objective,.hint')?.getBoundingClientRect();
    if(t.left<mine.left-1||t.right>mine.right+1||el.scrollWidth>el.clientWidth+1||
       (s.overflow!=='visible'&&el.scrollHeight>el.clientHeight+1)||
       (box&&(t.left<box.left-1||t.right>box.right+1||t.bottom>box.bottom+1||t.top<box.top-1)))
      bad.push(el.textContent.trim().slice(0,24));
  }
  return bad}"""
small="""()=>[...document.querySelectorAll('#mine button')].filter(b=>{
  const r=b.getBoundingClientRect(),s=getComputedStyle(b);
  return r.width&&s.visibility!=='hidden'&&!b.closest('[hidden]')&&(r.width<44||r.height<44)}).map(b=>b.textContent.trim()+' '+Math.round(b.getBoundingClientRect().width)+'x'+Math.round(b.getBoundingClientRect().height))"""
# 画面に出ている字と絵だけで道を選ぶ(人と同じ情報)。灯りの残りも画面の数字から読む。
finish="""(stage)=>{
  function pick(){
    const b=[...document.querySelectorAll('.choices button')],txt=b.map(x=>x.textContent);
    const p=parseInt(document.querySelector('#percent').textContent),goalDone=/(\\d+)\\/\\1/.test(document.querySelector('#combo').textContent);
    const find=(...w)=>{for(const s of w){const i=txt.findIndex(t=>t.includes(s));if(i>=0)return i}return -1};
    const cost=t=>Number((t.match(/灯り−(\\d+)/)||[0,0])[1]);
    let i=-1;
    if(txt[0]==='？')i=txt[1].includes('硬い岩')?0:1;                       // 7面: 暗い間は中央
    else if(p<=(stage===7?58:35)&&find('油')>=0)i=find('油');                // 危ない時は油
    else if(stage===6&&!goalDone)i=b.findIndex(x=>x.querySelector('.dot:not(.off)'));
    else if(stage===7&&!goalDone)i=find('5連鎖');
    else if(stage===8&&!goalDone)i=find('＋虹');
    else if(stage===9&&!goalDone)i=txt.map((t,k)=>[t.includes('黒')&&p-cost(t)>=28?cost(t):0,k]).sort((x,y)=>y[0]-x[0]).filter(x=>x[0])[0]?.[1]??-1;
    else if(stage===10&&!goalDone)i=txt.findIndex(t=>t.includes('＋仲間')&&p-cost(t)>=28);
    if(i<0)i=p<=85?find('＋岩','油'):-1;
    if(i<0)i=txt.map((t,k)=>[t.includes('黒')||t.includes('硬い岩')?-1:parseInt(t.replace(/^\\D+/,''))||0,k]).sort((x,y)=>y[0]-x[0])[0][1];
    b[i].click();
  }
  let last='',n=0;
  for(;n<6000&&!document.querySelector('#retry');n++){
    const layer=document.querySelector('#overlay');
    if(layer&&!layer.hidden&&layer.querySelector('.thanks'))layer.click();   // 救出の場面はタップで進む
    const round=document.querySelector('#progress').textContent;
    if(last!==round){last=round;advance(23);pick()}
    advance()}
  return n*.05}"""

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for w,h in [(360,640),(393,852)]:
        p=browser.new_page(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True)
        p.set_default_timeout(5500)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.route('**/*',offline)
        p.add_init_script(init)
        for flag,n in [('',5),('&draft=1',10),('&draft=699',20)]:
            p.goto('https://local.test/game/?stage=1'+flag)
            p.wait_for_selector('.stage-row')
            assert p.eval_on_selector_all('.stage-row','a=>a.map(b=>Number(b.dataset.start))')==list(range(1,n+1))
        p.tap('[data-start="11"]')
        for n,kind in enumerate([8,7,9,10,6,8,9,7,6,10],11):
            p.wait_for_selector('#pit')
            assert p.inner_text('.hud .eyebrow').startswith(str(n))
            assert not p.evaluate(clipped),(n,p.evaluate(clipped))
            assert not p.evaluate(small),(n,p.evaluate(small))
            sec=p.evaluate(finish,kind)
            result=p.inner_text('#overlay')
            assert sec<180 and '成功' in result,(n,sec,result)
            assert not p.evaluate(clipped),(n,p.evaluate(clipped))
            assert p.locator('#next').count()==int(n<20)
            print(w,n,round(sec,1),flush=True)
            p.tap('#next' if n<20 else '#backMenu')
        p.reload()
        p.wait_for_selector('.stage-row.done')
        assert p.eval_on_selector_all('.stage-row.done','a=>a.map(b=>Number(b.dataset.start))')==list(range(11,21))
        assert not errors,errors
        p.close()
    browser.close()
