"""6〜10面(下書き)と1〜10面の一覧を Playwright と Chromium で開いて確かめる。外への通信なし。
python3 stage610-browser.py [画像の置き場]
見る事: 360・393幅で字が切れない / 押す所が44px以上 / 最初の10秒 / 放置では届かず、画面の字だけで選べば届く /
一覧で次に遊ぶ面が分かる / 下書きの印が無い時は1〜5面のまま / 369m版の記録と季節の結晶がそのまま。
"""
import json,sys,os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
out=Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:out.mkdir(parents=True,exist_ok=True)
problems=[]
def check(label,ok,more=''):
    print('OK' if ok else 'FAIL',label,more if not ok else '',flush=True)
    if not ok:problems.append(label)

def offline(r):
    u=urlparse(r.request.url)
    path=(root/(u.path.removeprefix('/game/') or 'index.html')).resolve()
    if u.hostname!='local.test' or root not in path.parents or not path.is_file():return r.abort()
    if r.request.method=='HEAD':
        return r.fulfill(status=200,headers={'Date':'Sun, 27 Dec 2026 03:00:00 GMT','Age':'0'})
    return r.fulfill(path=path)

saved={
 'ishiken-chika-1':json.dumps({"found":{"1":1,"2":1},"coins":120,"up":{"lamp":1,"drill":0,"sense":0,"spark":0},"best":177,"snd":False},separators=(',',':')),
 'season.v1.hakkutsu.item.newyear-2027-gem':json.dumps({"id":"newyear-2027-gem","name":"初日の出の結晶","sprite":10,"free":True,"temporaryArt":False,"earned":"2026-12-31"},ensure_ascii=False,separators=(',',':')),
}
done5={"v":1,"s":{"1":{"rev":1,"stars":3},"2":{"rev":2,"stars":2},"3":{"rev":1,"stars":1},"4":{"rev":1,"stars":3},"5":{"rev":2,"stars":2}}}
init="""
const raf=window.requestAnimationFrame.bind(window);
window.requestAnimationFrame=fn=>{if(fn.name==='frame'){window.gameFrame=fn;return 1}return raf(fn)};
window.advance=(n=1)=>{for(let i=0;i<n;i++)gameFrame(window.testNow=(window.testNow||performance.now())+50)};
window.audioMade=0;
for(const k of ['AudioContext','webkitAudioContext']){const A=window[k];if(A)window[k]=class extends A{constructor(...a){super(...a);window.audioMade++}}}
if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');
  for(const [k,v] of Object.entries(SAVED))localStorage.setItem(k,v);
  if(window.name==='done5')localStorage.setItem('season.v1.hakkutsu.stages',JSON.stringify(DONE5))}
""".replace('SAVED',json.dumps(saved)).replace('DONE5',json.dumps(done5))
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
    if(last!==round){last=round;advance(3);pick()}
    advance()}
  return n*.05}"""
# 1段目を何もせずに終えた時、新しい決まりが画面で起きたか。
first={
 6:("標本箱に1色入る","document.querySelectorAll('#combo .dot:not(.off)').length===1"),
 7:("油で灯りが線を越え、左右が見えるようになる","!document.querySelector('#pit').classList.contains('blind')&&document.querySelector('#label0').textContent!=='？'&&parseInt(document.querySelector('#percent').textContent)>=40"),
 8:("虹が光って 1/5","document.querySelector('#combo').textContent.includes('1/5')"),
 9:("黒水晶 3/10、灯りが80%より下","document.querySelector('#combo').textContent.includes('3/10')&&parseInt(document.querySelector('#percent').textContent)<80"),
 10:("仲間を1人助ける","document.querySelector('#combo').textContent.includes('1/3')||!!document.querySelector('#overlay .thanks')"),
}
names={6:'三色の標本箱',7:'暗がりの坑道',8:'虹のかけ橋',9:'黒水晶の火口',10:'仲間のねむる岩'}
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
    for w,h in [(360,740),(393,852)]:
        def page(name=''):
            p=browser.new_page(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,service_workers='block')
            p.set_default_timeout(5000);p.route('**/*',offline)
            p.add_init_script(f"window.name={json.dumps(name)};"+init)
            return p
        def shot(p,name):
            if out:p.screenshot(path=out/f'{w}-{name}.jpg',type='jpeg',quality=88,animations='disabled')
        def look(p,label):
            bad=p.evaluate(clipped);check(f'{w} 字が切れない {label}',not bad,bad)
            tiny=p.evaluate(small);check(f'{w} 押す所44px以上 {label}',not tiny,tiny)
        # 下書きの印が無い時は、今までどおり1〜5面だけ。
        p=page();p.goto('https://local.test/game/?stage=1');p.wait_for_selector('[data-start="5"]')
        order=p.evaluate("[...document.querySelectorAll('[data-start]')].map(b=>b.dataset.start)")
        check(f'{w} 印なしは1〜5面だけ',order==['1','2','3','4','5'],order)
        check(f'{w} 印なしでは下書きの表を読まない',p.evaluate("!Object.keys(localStorage).some(k=>k.includes('stages-next'))"))
        look(p,'一覧(1〜5面)');shot(p,'menu5');p.close()
        # 初めての人: 次に遊ぶ面は1面。
        p=page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto('https://local.test/game/?stage=1&draft=1');p.wait_for_selector('[data-start="10"]')
        order=p.evaluate("[...document.querySelectorAll('[data-start]')].map(b=>b.dataset.start)")
        check(f'{w} 一覧は1〜10面',order==[str(i) for i in range(1,11)],order)
        check(f'{w} 初めての人の次は1面',p.evaluate("document.querySelector('.tile.next').textContent.includes('STAGE 1')&&document.querySelector('.stage-row.now').dataset.start==='1'&&document.querySelectorAll('.stage-row.now').length===1"))
        look(p,'一覧(初めて)');shot(p,'menu-first');p.close()
        # 1〜5面をクリア済みの人: 次は6面。開いた最初の画面に、スクロールせずに出ている。
        p=page('done5');p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto('https://local.test/game/?stage=1&draft=1');p.wait_for_selector('[data-start="10"]')
        check(f'{w} 次に遊ぶ面(6面)が最初の画面に出ている',p.evaluate("""()=>{const t=document.querySelector('.tile.next'),b=document.querySelector('#continue').getBoundingClientRect();
          return t.textContent.includes('つぎはここ')&&t.textContent.includes('STAGE 6')&&t.textContent.includes('三色の標本箱')&&b.top>0&&b.bottom<=innerHeight}"""))
        check(f'{w} 一覧の行にも印(6面だけ)と、クリア済みの星',p.evaluate("""()=>{const now=[...document.querySelectorAll('.stage-row.now')];
          return now.length===1&&now[0].dataset.start==='6'&&now[0].textContent.includes('つぎ')&&document.querySelectorAll('.stage-row.done').length===5&&
            document.querySelector('[data-start="1"]').textContent.includes('★★★')&&document.querySelector('.list-head').textContent.includes('5 / 10')}"""))
        look(p,'一覧(6面が次)');shot(p,'menu-next6')
        p.evaluate("document.querySelector('.stage-list').scrollIntoView()");look(p,'一覧の下');shot(p,'menu-list')
        p.evaluate("document.querySelector('.menu').scrollTo(0,0)")
        p.tap('#continue');p.wait_for_selector('#pit')
        check(f'{w} 「掘りにいく」で6面が始まる',p.inner_text('.hud .eyebrow').startswith('6'))
        for stage in [6,7,8,9,10]:
            p.goto('https://local.test/game/?stage=1&draft=1');p.wait_for_selector('[data-start="10"]')
            p.tap(f'[data-start="{stage}"]');p.wait_for_selector('#pit')
            p.evaluate("async()=>{await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));await document.fonts.ready}")
            look(p,f'{stage}面 始まり');shot(p,f's{stage}-00s')
            if stage==7:
                p.wait_for_timeout(1000)   # 合図の間に幕が下りきるまで
                check(f'{w} 7面 始まりは暗い: 左右に幕と「？」、線が棒の中に見える',p.evaluate("""()=>{const l=document.querySelector('.bar .line').getBoundingClientRect(),b=document.querySelector('.bar').getBoundingClientRect();
                  return document.querySelector('#pit').classList.contains('blind')&&document.querySelector('#label0').textContent==='？'&&document.querySelector('#label2').textContent==='？'&&
                    getComputedStyle(document.querySelector('.dark')).opacity==='1'&&l.left>b.left&&l.right<b.right&&document.querySelector('#face').dataset.mood!=='sweat'}"""))
            if stage==6:
                check(f'{w} 6面 色の枠は24px以上',p.evaluate("[...document.querySelectorAll('#combo .dot')].every(d=>{const r=d.getBoundingClientRect();return r.width>=24&&r.height>=24})&&document.querySelectorAll('#combo .dot').length===3"))
            if stage==10:
                check(f'{w} 10面 岩の中の顔は44px以上で、画面の中',p.evaluate("(()=>{const r=document.querySelector('.friend.in').getBoundingClientRect(),pit=document.querySelector('#pit').getBoundingClientRect();return r.width>=44&&r.height>=44&&r.left>=pit.left&&r.right<=pit.right&&r.bottom<=pit.bottom+1})()"),p.evaluate("JSON.stringify(document.querySelector('.friend.in').getBoundingClientRect())"))
            if stage in (7,9):
                # 始まる前の1秒: 灯りは減らず、段も進まない。合図が出ている。
                before=p.inner_text('#percent')
                if stage==9:
                    check(f'{w} 9面 これから吸われる分が棒に紫で出ている',p.evaluate("(()=>{const c=document.querySelector('#cost').getBoundingClientRect(),f=document.querySelector('#fuel').getBoundingClientRect();return c.width>=20&&Math.abs(c.right-f.right)<=2})()"))
                    shot(p,'s9-cue')
                p.evaluate("advance(18)")
                check(f'{w} {stage}面 始まる前の1秒は灯りが減らず、合図が出ている',p.inner_text('#percent')==before and p.evaluate("document.querySelector('#mine').classList.contains('cue')") and p.inner_text('#progress').startswith('1 /'),p.inner_text('#percent'))
                p.evaluate("advance(3)")
                check(f'{w} {stage}面 1秒たつと合図が終わって動き出す',p.evaluate("!document.querySelector('#mine').classList.contains('cue')"))
                if stage==9:
                    p.tap('#lane0')
                    check(f'{w} 9面 黒水晶の無い道を選ぶと紫が消える',p.evaluate("(advance(1),document.querySelector('#cost').getBoundingClientRect().width===0)"))
                    p.tap('#lane1');p.evaluate("advance(1)")
            p.evaluate("advance(70)");shot(p,f's{stage}-03s')
            if stage==9:check(f'{w} 9面 黒水晶を吸った時、棒の色が変わる',p.evaluate("document.querySelector('.meter').classList.contains('cost')"))
            p.evaluate("advance(22)")
            label,js=first[stage]
            check(f'{w} {stage}面 何も押さなくても4.6秒で: {label}',p.evaluate(js),p.inner_text('#combo'))
            if stage==10:
                p.evaluate("advance(16)")
                shot(p,f's{stage}-rescue');look(p,'10面 救出の場面')
                check(f'{w} 10面 助けた仲間の名前と人数',p.evaluate("document.querySelector('#overlay .thanks b').textContent.includes('ロゼを助けた')&&document.querySelector('#overlay .thanks b').textContent.includes('1 / 3人')"))
            p.evaluate("advance(108)");look(p,f'{stage}面 10秒');shot(p,f's{stage}-10s')
            # 放置では届かない → あと少し(数字つき)→ もう一度
            p.evaluate("()=>{for(let i=0;i<6000&&!document.querySelector('#retry');i++)advance()}")
            text=p.inner_text('#overlay')
            check(f'{w} {stage}面 放置では届かない','あと少し' in text,text[:40])
            why=p.inner_text('#overlay p')
            check(f'{w} {stage}面 あとどれだけかが数字で出る',any(ch.isdigit() for ch in why),why)
            look(p,f'{stage}面 あと少し');shot(p,f's{stage}-miss')
            check(f'{w} {stage}面 失敗では「もう一度」が主のボタンで画面の中',p.evaluate("""()=>{const b=document.querySelector('#retry'),r=b.getBoundingClientRect();
              return r.top>=0&&r.bottom<=innerHeight&&b.classList.contains('primary')&&!document.querySelector('#next')}"""))
            check(f'{w} {stage}面 失敗は控えに書かない',p.evaluate(f"!JSON.parse(localStorage.getItem('season.v1.hakkutsu.stages')).s[{stage}]"))
            p.wait_for_timeout(730);p.tap('#retry');p.wait_for_selector('#pit')
            check(f'{w} {stage}面 押すと1段目から始まる',p.inner_text('#progress').startswith('1 /'))
            p.tap('#pause');look(p,f'{stage}面 ひと休み');p.tap('#resume')
            seconds=p.evaluate(finish,stage)
            text=p.inner_text('#overlay')
            check(f'{w} {stage}面 画面の字だけで選べば届く','成功' in text,text[:70])
            look(p,f'{stage}面 成功');shot(p,f's{stage}-clear')
            check(f'{w} {stage}面 成功の主のボタン',p.evaluate("""(last)=>{const n=document.querySelector('#next'),r=document.querySelector('#retry');
              const inside=b=>{const q=b.getBoundingClientRect();return q.top>=0&&q.bottom<=innerHeight};
              return last?!n&&r.classList.contains('primary')&&inside(r):
                n&&n.classList.contains('primary')&&n.textContent.includes('次の面へ')&&!r.classList.contains('primary')&&inside(n)&&inside(r)}""",stage==10))
            check(f'{w} {stage}面 クリアと星を控える',p.evaluate(f"(()=>{{const s=JSON.parse(localStorage.getItem('season.v1.hakkutsu.stages')).s[{stage}];return s&&s.stars>=1&&s.stars<=3}})()"))
            check(f'{w} {stage}面 音なしのままでは音を作らない',p.evaluate("window.audioMade")==0)
            print('  ',w,stage,'秒',round(seconds,1),text.split('\n')[2:4],flush=True)
            now={k:p.evaluate("k=>localStorage.getItem(k)",k) for k in saved}
            check(f'{w} {stage}面 369m版の記録と季節の結晶がそのまま',now==saved,now)
            p.wait_for_timeout(730)
            if stage==6:
                p.tap('#next');p.wait_for_selector('#pit')
                check(f'{w} 6面の成功から7面へ進む',p.inner_text('.hud .eyebrow').startswith('7') and p.inner_text('#progress').startswith('1 /'))
                p.tap('#pause');p.tap('#backMenu')
            else:p.tap('#backMenu')
            p.wait_for_selector('.stage-row')
            want=str(stage+1) if stage<10 else None
            got=p.evaluate("document.querySelector('.stage-row.now')?.dataset.start")
            check(f'{w} {stage}面のあと、一覧の「つぎ」は'+(want or '星の少ない面'),got==want if want else got is not None and '星をふやそう' in p.inner_text('.tile.next'),got)
        look(p,'一覧(全部クリア)');shot(p,'menu-all')
        stars=p.evaluate("localStorage.getItem('season.v1.hakkutsu.stages')")
        p.reload();p.wait_for_selector('[data-start="10"]')
        check(f'{w} 開き直しても星がそのまま(増えも減りもしない)',p.evaluate("localStorage.getItem('season.v1.hakkutsu.stages')")==stars and p.evaluate("document.querySelectorAll('.stage-row.done').length")==10)
        keys=p.evaluate("Object.keys(localStorage).sort()")
        check(f'{w} 保存の鍵は季節の形のまま',all(k in saved or k.startswith('season.v1.') for k in keys),keys)
        check(f'{w} 画面の誤りなし',not errors,errors[:2])
        p.close()
    # 保存できない端末・先の版の控え・背の低い画面
    def one(setup,size=(360,740)):
        p=browser.new_page(viewport=dict(width=size[0],height=size[1]),has_touch=True,is_mobile=True,service_workers='block')
        p.set_default_timeout(5000);p.route('**/*',offline);bad=[];p.on('pageerror',lambda e:bad.append(str(e)))
        p.add_init_script(init.split('if(!sessionStorage')[0]+setup)
        p.goto('https://local.test/game/?stage=1&draft=1');p.wait_for_selector('[data-start="10"]')
        return p,bad
    p,bad=one("Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError')}})")
    check('保存できない端末 一覧が開き、次は1面',p.evaluate("document.querySelector('.stage-row.now').dataset.start==='1'"))
    p.tap('[data-start="8"]');p.wait_for_selector('#pit');p.evaluate(finish,8)
    check('保存できない端末 クリアでき、「この画面の間だけ」と出る','成功' in p.inner_text('#overlay') and 'この画面を開いている間だけ' in p.inner_text('#overlay'),p.inner_text('#overlay')[:80])
    bad2=p.evaluate(clipped);check('保存できない端末 字が切れない',not bad2,bad2)
    if out:p.screenshot(path=out/'360-nosave.jpg',type='jpeg',quality=88,animations='disabled')
    p.wait_for_timeout(730);p.tap('#backMenu');p.wait_for_selector('.stage-row')
    check('保存できない端末 この画面の間は星が残る',p.evaluate("document.querySelector('[data-start=\"8\"]').classList.contains('done')"))
    check('保存できない端末 画面の誤りなし',not bad,bad[:2]);p.close()
    newer=json.dumps({"v":2,"s":{"1":{"rev":1,"stars":3,"time":31.2}},"extra":1})
    p,bad=one("localStorage.setItem('season.v1.hakkutsu.stages',"+json.dumps(newer)+")")
    check('先の版の控え 読める星は出る',p.evaluate("document.querySelector('[data-start=\"1\"]').textContent.includes('★★★')&&document.querySelector('.stage-row.now').dataset.start==='2'"))
    p.tap('[data-start="8"]');p.wait_for_selector('#pit');p.evaluate(finish,8)
    check('先の版の控え 上書きしない',p.evaluate("localStorage.getItem('season.v1.hakkutsu.stages')")==newer and not bad);p.close()
    p,bad=one("",(360,640))
    p.tap('[data-start="10"]');p.wait_for_selector('#pit')
    check('背の低い画面(360×640) 10面の顔は44px以上',p.evaluate("(()=>{const r=document.querySelector('.friend.in').getBoundingClientRect();return r.width>=44&&r.height>=44})()"))
    bad2=p.evaluate(clipped);check('背の低い画面 10面 字が切れない',not bad2,bad2)
    p.goto('https://local.test/game/?stage=1&draft=1');p.wait_for_selector('[data-start="10"]');p.tap('[data-start="6"]');p.wait_for_selector('#pit')
    bad2=p.evaluate(clipped);check('背の低い画面 6面 字が切れない',not bad2,bad2);p.close()
    browser.close()
assert not problems,problems
print('全部OK')
