"""Stage 1 uses the seven-column digger. Drive the same pointer handlers and simulation clock.
Skip intermediate canvas paints during fast-forward only, without modifying the game state."""
play = """aim=>{
  const t=window.__t, g=t.g, cv=document.querySelector('#cv'), box=cv.getBoundingClientRect();
  const draw=Draw.frame;
  let frame=0;
  Draw.frame=(...args)=>{if(frame%300===0)draw(...args)};
  try {
    for(;frame<60*160 && t.state==='play';frame++){
      if(aim && frame%42===0 && !g.over){
        for(let y=Math.max(0,g.p.r);y<=g.p.r+5;y++){
          const col=g.rows[y].findIndex(q=>q.t==='O'||q.t==='N');
          if(col<0)continue;
          if(col!==g.aim){
            const pos={pointerId:3,pointerType:'touch',isPrimary:true,bubbles:true,
              clientX:box.left+box.width*(col+.5)/7,clientY:box.height*.64};
            for(const type of ['pointerdown','pointerup'])cv.dispatchEvent(new PointerEvent(type,pos));
            if(g.aim!==col)throw Error('列が変わらない');
          }
          break;
        }
      }
      t.step(1/60);
    }
  } finally { Draw.frame=draw }
  if(!document.querySelector('#retry'))throw Error('結果に着かない');
  if(g.clear!==(g.got.length===1 && g.got[0]===2))throw Error('救出の判定');
  return [g.clear,frame/60,g.depth,g.lamp];
}"""

def run_stage_one(p,saved,look,shot):
    p.evaluate("window.__hold=true; Date.now=()=>2")
    p.tap('[data-start="1"]')
    p.wait_for_selector('#cv')
    assert not p.locator('#lane1').count()
    shot('s1-00s')
    p.evaluate("()=>{for(let i=0;i<600;i++)__t.step(1/60)}")
    shot('s1-10s')
    assert p.evaluate('window.audioMade')==0
    assert not p.evaluate(play,False)[0]
    assert '灯り切れ' in p.inner_text('#overlay') and 'あと少し' in p.inner_text('#overlay')
    look('1面 あと少し')
    shot('s1-miss')
    assert p.evaluate("""async()=>{const b=document.querySelector('#retry'),t=performance.now();
      if(!b.classList.contains('primary')||b.getBoundingClientRect().bottom>innerHeight||document.querySelector('#next'))return false;
      while(b.disabled&&performance.now()-t<1000)await new Promise(r=>setTimeout(r,10));
      return !b.disabled}""")
    p.tap('#retry')
    assert p.evaluate("__t.g.p.r===-1")
    p.tap('#bpau')
    p.tap('#pauseSound')
    p.tap('#silent')
    p.tap('#soundClose')
    assert p.evaluate('Snd.on && audioMade===1')
    p.evaluate("window.played=[]; const old=Snd.play; Snd.play=(k,a)=>{played.push(k); return old(k,a)}")
    p.tap('#bres')
    success,seconds,*_=p.evaluate(play,True)
    assert success and '救出成功' in p.inner_text('#overlay') and p.evaluate('played.includes("girl")')
    look('1面 成功')
    shot('s1-clear')
    assert p.evaluate("""()=>{const a=document.querySelector('#next'),b=document.querySelector('#retry');
       return a.classList.contains('primary')&&a.getBoundingClientRect().top<b.getBoundingClientRect().top&&
              !b.classList.contains('primary')&&b.getBoundingClientRect().bottom<=innerHeight}""")
    p.tap('#backMenu')
    p.tap('#sound')
    assert p.inner_text('#sound')=='音なし' and p.evaluate('!Snd.on && !buzz')
    assert {k:p.evaluate("k=>localStorage.getItem(k)",k) for k in saved}==saved
    print('1面 失敗・再挑戦・音・成功・記録 OK',seconds,flush=True)


# The standalone seasonal sample still uses the three-lane renderer.
# Load its scripts without ui.js. The online stages run in dig-stages-browser.py.
def stage_sample(page):
    def serve(route):
        route.fulfill(content_type='text/html',body="""<!doctype html><html lang="ja">
          <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
          <link rel="stylesheet" href="stage.css"><body>
          <script src="chars.js"></script><script src="sound.js"></script>
          <script src="stage-core.js"></script><script src="season.js"></script>
          <script src="stage.js"></script></body></html>""")
    page.route('https://local.test/game/standalone.html',serve)
