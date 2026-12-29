"""遅いスマホを想定して、面ごとの重さと動きの滑らかさを数える。外への通信なし。
python3 stage-perf.py [結果のjson] [CPUを何倍遅くするか(既定6)]
数える物: 読み込む量(KB)、画面の部品の数、1コマの計算時間、8秒間のコマの間隔(33ms超え=カクつき)、並べ直しの回数。
本物のスマホの数字ではない。直す前と後、面どうしを同じ条件で比べるための物。
"""
import json,sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parent
out=sys.argv[1] if len(sys.argv)>1 else None
rate=float(sys.argv[2]) if len(sys.argv)>2 else 6
loaded={}
def offline(r):
    u=urlparse(r.request.url)
    path=(root/(u.path.removeprefix('/game/') or 'index.html')).resolve()
    if u.hostname!='local.test' or root not in path.parents or not path.is_file():return r.abort()
    if r.request.method=='HEAD':return r.fulfill(status=200,headers={'Date':'Sun, 27 Dec 2026 03:00:00 GMT','Age':'0'})
    loaded[path.name]=path.stat().st_size
    return r.fulfill(path=path)
init="""
let seed=7;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
const raf=window.requestAnimationFrame.bind(window);
window.frames=[];window.work=[];
window.requestAnimationFrame=fn=>raf(fn.name==='frame'?t=>{const a=performance.now();fn(t);const b=performance.now();frames.push(t);work.push(b-a)}:fn);
"""
rows=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for stage in range(1,11):
        loaded.clear()
        p=browser.new_page(viewport=dict(width=360,height=740),has_touch=True,is_mobile=True,service_workers='block')
        p.route('**/*',offline);p.add_init_script(init)
        cdp=p.context.new_cdp_session(p)
        p.goto('https://local.test/game/?stage=1&draft=1');p.wait_for_selector('[data-start="10"]')
        p.tap(f'[data-start="{stage}"]');p.wait_for_selector('#pit')
        p.evaluate("async()=>{await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))}")
        p.wait_for_timeout(1200)
        cdp.send('Performance.enable');cdp.send('Emulation.setCPUThrottlingRate',{'rate':rate})
        m0={m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
        p.evaluate("frames.length=0;work.length=0")
        p.wait_for_timeout(8000)
        m1={m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
        f,wk,nodes=p.evaluate("[frames,work,document.querySelectorAll('#mine *').length]")
        gaps=sorted(b-a for a,b in zip(f,f[1:]));wk.sort()
        pick=lambda a,q:round(a[min(len(a)-1,int(len(a)*q))],1) if a else 0
        rows.append(dict(stage=stage,kb=round(sum(loaded.values())/1024),files=len(loaded),nodes=nodes,frames=len(f),
          gap50=pick(gaps,.5),gap95=pick(gaps,.95),over33=sum(g>33.4 for g in gaps),over50=sum(g>50 for g in gaps),
          work50=pick(wk,.5),work95=pick(wk,.95),
          script=round(1000*(m1['ScriptDuration']-m0['ScriptDuration'])),layout=round(1000*(m1['LayoutDuration']-m0['LayoutDuration'])),
          style=round(1000*(m1['RecalcStyleDuration']-m0['RecalcStyleDuration'])),layouts=round(m1['LayoutCount']-m0['LayoutCount']),styles=round(m1['RecalcStyleCount']-m0['RecalcStyleCount'])))
        print(rows[-1],flush=True)
        p.close()
    browser.close()
if out:json.dump(rows,open(out,'w'),ensure_ascii=False,indent=1)
