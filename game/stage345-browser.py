"""3面・4面と直した5面を Playwright と Chromium で開いて確かめる。外への通信なし。
python stage345-browser.py [画像の置き場]
見る事: 字が切れない / 押す所が44px以上 / 音なしでは鳴らさない・振動を足していない / 記録がそのまま残る / 最初の10秒。
"""
import json,shutil,sys
from rescue_test import run_stage_one, stage_sample
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:out.mkdir(parents=True,exist_ok=True)
problems=[];waited=[]
def check(label,ok,more=''):
    print('OK' if ok else 'FAIL',label,more if not ok else '',flush=True)
    if not ok:problems.append(label)

def offline(r):
    u=urlparse(r.request.url)
    path=(root/(u.path.removeprefix('/game/') or 'index.html')).resolve()
    if u.hostname!='local.test' or root not in path.parents or not path.is_file():return r.abort()
    if r.request.method=='HEAD':
        return r.fulfill(status=200,headers={'Date':'Fri, 01 Jan 2027 03:00:00 GMT','Age':'0'})
    return r.fulfill(path=path)

# 369m版の記録と、獲得済みの季節の結晶。遊んだ後も1文字も変わらない事を見る。
saved={
 'ishiken-chika-1':json.dumps({"found":{"1":1,"2":1},"coins":120,"up":{"lamp":1,"drill":0,"sense":0,"spark":0},"best":177,"snd":False,"audio":{"focus":True,"music":40,"effects":60,"speech":80}},separators=(',',':')),
 'season.v1.hakkutsu.item.newyear-2027-gem':json.dumps({"id":"newyear-2027-gem","name":"初日の出の結晶","sprite":10,"free":True,"temporaryArt":False,"earned":"2026-12-31"},ensure_ascii=False,separators=(',',':')),
}
init="""
const raf=window.requestAnimationFrame.bind(window);
window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.gameFrame=fn;return 1}return raf(fn)};
window.advance=(n=1)=>{for(let i=0;i<n;i++)gameFrame(window.testNow=(window.testNow||performance.now())+50)};
window.buzz=0;
try{Object.defineProperty(Navigator.prototype,'vibrate',{configurable:true,value(){window.buzz++;return true}})}catch{}
window.audioMade=0;
for(const k of ['AudioContext','webkitAudioContext']){const A=window[k];if(A)window[k]=class extends A{constructor(...a){super(...a);window.audioMade++}}}
if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  for(const [k,v] of Object.entries(SAVED))localStorage.setItem(k,v)}
""".replace('SAVED',json.dumps(saved))

# 字が切れていないか: はみ出し(横・縦)と、画面の外に出た字。
clipped="""()=>{
  const mine=document.querySelector('#mine').getBoundingClientRect(),bad=[];
  for(const el of document.querySelectorAll('#mine *')){
    if(![...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;
    const r=el.getBoundingClientRect(),s=getComputedStyle(el);
    if(!r.width||s.visibility==='hidden'||el.closest('[hidden]'))continue;
    const range=document.createRange();range.selectNodeContents(el);
    const t=range.getBoundingClientRect();
    if(t.left<mine.left-1||t.right>mine.right+1||el.scrollWidth>el.clientWidth+1||
       (s.overflow!=='visible'&&el.scrollHeight>el.clientHeight+1)||
       (el.closest('button,.objective,.hint')&&(t.left<el.closest('button,.objective,.hint').getBoundingClientRect().left-1||
         t.right>el.closest('button,.objective,.hint').getBoundingClientRect().right+1||
         t.bottom>el.closest('button,.objective,.hint').getBoundingClientRect().bottom+1)))
      bad.push(el.textContent.trim().slice(0,24));
  }
  return bad}"""
small="""()=>[...document.querySelectorAll('#mine button')].filter(b=>{
  const r=b.getBoundingClientRect(),s=getComputedStyle(b);
  return r.width&&s.visibility!=='hidden'&&!b.closest('[hidden]')&&(r.width<44||r.height<44)}).map(b=>b.textContent.trim()+' '+Math.round(b.getBoundingClientRect().width)+'x'+Math.round(b.getBoundingClientRect().height))"""
# 見えている3つのボタンの字だけで道を選ぶ(人と同じ情報)。
pick="""(words)=>{const b=[...document.querySelectorAll('.choices button')];
  const c=words.map(s=>b.find(x=>x.textContent.includes(s))).find(Boolean);if(c)c.click()}"""
finish="""(words)=>{let last='',n=0;
  for(;n<4000&&!document.querySelector('#retry');n++){
    const round=document.querySelector('#progress').textContent;
    if(last!==round){last=round;
      const b=[...document.querySelectorAll('.choices button')];
      const c=words.map(s=>b.find(x=>x.textContent.includes(s))).find(Boolean);if(c)c.click()}
    advance()}
  return n*.05}"""
plans={1:['仲間','油','連鎖'],2:['5連鎖','油','連鎖','結晶'],3:['油','連鎖','結晶'],4:['＋岩','油','連鎖','結晶'],5:['大結晶','5連鎖','油','連鎖','結晶']}

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
    for w,h in [(360,740),(393,852),(320,568)]:
        p=browser.new_page(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,service_workers='block')
        p.set_default_timeout(5000)
        p.route('**/*',offline)
        stage_sample(p)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.add_init_script(init)
        def shot(name):
            if out:p.screenshot(path=out/f'{w}-{name}.jpg',type='jpeg',quality=88,animations='disabled')
        def look(label):
            bad=p.evaluate(clipped);check(f'{w} 字が切れない {label}',not bad,bad)
            tiny=p.evaluate(small);check(f'{w} 押す所44px以上 {label}',not tiny,tiny)
        p.goto('https://local.test/game/?stage=1')
        p.wait_for_selector('[data-start="5"]')
        order=p.evaluate("[...document.querySelectorAll('[data-start]')].map(b=>b.dataset.start)")
        check(f'{w} 並びは お正月,1,2,3,4,5',order==['season-newyear-2027','1','2','3','4','5'],order)
        check(f'{w} 獲得済みの結晶が棚に出る','1個' in p.inner_text('.season-book summary') and p.evaluate("document.querySelector('.season-book').textContent.includes('初日の出の結晶')"))
        look('一覧');shot('menu')
        for stage in [3,4,5,1,2]:
            p.goto('https://local.test/game/?stage=1' if stage==1 else 'https://local.test/game/standalone.html')
            if stage==1:
                run_stage_one(p, saved, look, shot)
                continue
            p.tap(f'[data-start="{stage}"]')
            p.wait_for_selector('#pit')
            p.evaluate("async()=>{await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));await document.fonts.ready}")
            look(f'{stage}面 始まり');shot(f's{stage}-00s')
            if stage in (3,5):
                check(f'{w} {stage}面 灯りの線が棒の中に見える',p.evaluate("""()=>{const l=document.querySelector('.bar .line').getBoundingClientRect(),b=document.querySelector('.bar').getBoundingClientRect();
                  return l.width>=3&&l.left>b.left&&l.right<b.right&&l.height>=12}"""))
            # 最初の10秒: 何も押さずに1段目を終える(約4.4秒)。新しい決まりが勝手に起きる。
            if stage==3:
                check(f'{w} 3面 始まりは線の下。青い棒と言葉で「これから上げる」と伝える',p.evaluate("""()=>document.querySelector('.meter').classList.contains('under')&&
                  getComputedStyle(document.querySelector('#fuel')).backgroundImage.includes('rgb(90, 169, 255)')&&
                  document.querySelector('#hint').textContent.includes('白い線の上へ')&&document.querySelector('#face').dataset.mood!=='sweat'"""))
            p.evaluate("advance(60)");shot(f's{stage}-03s')
            p.evaluate("advance(20)");shot(f's{stage}-04s')
            p.evaluate("advance(10)")
            if stage==3:
                check(f'{w} 3面 何も押さなくても4.5秒で線を越える',p.evaluate("!document.querySelector('.meter').classList.contains('under')&&parseInt(document.querySelector('#percent').textContent)>=50"))
            if stage==4:
                check(f'{w} 4面 何も押さなくても4.5秒でひび岩が1つ割れる','1/3' in p.inner_text('#combo'),p.inner_text('#combo'))
            p.evaluate("advance(110)");look(f'{stage}面 10秒');shot(f's{stage}-10s')
            # 放置では届かない → あと少し → もう一度
            p.evaluate("()=>{for(let i=0;i<4000&&!document.querySelector('#retry');i++)advance()}")
            text=p.inner_text('#overlay')
            check(f'{w} {stage}面 放置では届かない','あと少し' in text,text[:40])
            look(f'{stage}面 あと少し');shot(f's{stage}-miss')
            calls_off=p.evaluate("window.audioMade")
            check(f'{w} {stage}面 音なしのままでは音を作らない',calls_off==0,calls_off)
            # 失敗の画面: どこまで行けたかが数字で出て、「もう一度」が1秒以内に押せる(実時間)
            why=p.inner_text('#overlay p')
            check(f'{w} {stage}面 あとどれだけかが数字で出る',any(ch.isdigit() for ch in why),why)
            ms=p.evaluate("""()=>new Promise(done=>{const t=performance.now(),b=document.querySelector('#retry');
              const tick=()=>b.disabled?setTimeout(tick,10):done(performance.now()-t);tick()})""")
            waited.append(ms)
            check(f'{w} {stage}面 もう一度が1秒以内に押せる',ms<=1000,ms)
            check(f'{w} {stage}面 もう一度が画面の中にあり主のボタン',p.evaluate("""()=>{const b=document.querySelector('#retry'),r=b.getBoundingClientRect();
              return r.top>=0&&r.bottom<=innerHeight&&b.classList.contains('primary')&&!document.querySelector('#next')}"""))
            p.tap('#retry');p.wait_for_selector('#pit')
            check(f'{w} {stage}面 押すと1段目から始まる',p.inner_text('#progress').startswith('1 /'))
            # 一時停止の中の音の切り替えがそのまま効く
            p.tap('#pause');look(f'{stage}面 ひと休み')
            p.tap('#sound')
            check(f'{w} {stage}面 音ありに切り替え',p.inner_text('#sound')=='音あり' and p.evaluate("Snd.on===true&&window.audioMade===1"))
            p.evaluate("window.played=[];const o=Snd.play;Snd.play=(k,a)=>{played.push(k);return o(k,a)}")
            p.tap('#resume')
            seconds=p.evaluate(finish,plans[stage])
            text=p.inner_text('#overlay')
            check(f'{w} {stage}面 狙えば届く','成功' in text,text[:60])
            check(f'{w} {stage}面 音ありでは効果音を呼ぶ',p.evaluate("played.length>0"))
            if stage==4:check(f'{w} 4面 ひび岩の音',p.evaluate("played.includes('crack')"))
            look(f'{stage}面 成功');shot(f's{stage}-clear')
            check(f'{w} {stage}面 成功の主のボタン',p.evaluate("""(last)=>{const n=document.querySelector('#next'),r=document.querySelector('#retry');
              const inside=b=>{const q=b.getBoundingClientRect();return q.top>=0&&q.bottom<=innerHeight};
              return last?!n&&r.classList.contains('primary')&&inside(r):
                n&&n.classList.contains('primary')&&n.textContent.includes('次の面へ')&&!r.classList.contains('primary')&&
                n.getBoundingClientRect().top<r.getBoundingClientRect().top&&inside(n)&&inside(r)}""",stage==5))
            print('  ',w,stage,'秒',seconds,text.split('\n')[3:4],flush=True)
            # 音なしへ戻す。次の面に持ち越さない事も見る。
            p.wait_for_timeout(730);p.tap('#backMenu');p.wait_for_selector('#sound')
            p.tap('#sound')
            check(f'{w} {stage}面 音なしに戻る',p.inner_text('#sound')=='音なし' and p.evaluate("Snd.on===false"))
            check(f'{w} {stage}面 振動は使っていない',p.evaluate("window.buzz")==0)
            now={k:p.evaluate("k=>localStorage.getItem(k)",k) for k in saved}
            check(f'{w} {stage}面 記録がそのまま',now==saved,now)
        # 成功 →「次の面へ」で次の番号の面が始まる
        p.goto('https://local.test/game/standalone.html');p.tap('[data-start="3"]');p.wait_for_selector('#pit')
        p.evaluate(finish,plans[3]);p.wait_for_timeout(730);p.tap('#next');p.wait_for_selector('#pit')
        check(f'{w} 3面の成功から4面へ進む',p.inner_text('.hud .eyebrow').startswith('4') and p.inner_text('#progress').startswith('1 /'))
        keys=p.evaluate("Object.keys(localStorage).sort()")
        check(f'{w} 保存の鍵は増えても季節の形のまま',all(k in saved or k.startswith('season.v1.') for k in keys),keys)
        check(f'{w} 画面の誤りなし',not errors,errors[:2])
        p.close()
    browser.close()
assert not problems,problems
print('もう一度が押せるまで ms 最小〜最大',round(min(waited)),round(max(waited)))
print('全部OK')
