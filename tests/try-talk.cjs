// Run with Playwright and Chromium from the repository root. Never open a store.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..');
const origin='https://local.invalid';
const ap='https://apps.apple.com/jp/app/id6848507377';
const gp='https://play.google.com/store/apps/details?id=jp.co.ryuride.ishikentalk';
async function checkNotice(container){
 const notice=container.locator('[data-talk-conditions]');
 assert.equal(await notice.count(),1);
 const txt=await notice.innerText();
 for(const re of [/13歳以上/,/18歳未満.*利用前.*購入前.*保護者の同意/,/会話と声.*AI.*同意/,/無料.*推し1人.*文字.*1日/,/アプリ内購入.*月額.*自動更新.*追加購入/])assert.match(txt,re);
 assert(await notice.evaluate(n=>n.getBoundingClientRect().bottom<=n.closest('[data-talk-guide]').querySelector('.row-btns').getBoundingClientRect().top+1));
 assert(await notice.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
}
const cases=[
 ['Android',360,[gp]],['Android large',360,[gp]],['iPhone',393,[ap]],['Desktop',980,[ap,gp]],['Android offline',320,[gp]]
];
const names=['','スイ','アメリア','ロゼ','トラナ','ルチカ','ルリ'];
const replies=[[],['今日は青','窓ぎわで水晶'],['銀色かな','部活のしおり'],
 ['おそろいのしおり','自分のカップ'],['石を傾ける','八回'],['窓辺で三十枚','五回目'],['黄鉄鉱','ルーペ']];
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{
  for(const [ua,width,links] of cases){
   const large=ua.endsWith('large');
   const p=await b.newPage({viewport:{width,height:large?640:800},isMobile:large,userAgent:ua,serviceWorkers:'block',hasTouch:ua!=='Desktop'});
   const errors=[],outgoing=[];
   p.setDefaultTimeout(4000);
   p.on('pageerror',e=>errors.push(e.stack));
   p.on('popup',()=>errors.push('unexpected popup'));
   await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
    if(u.origin!==origin||r.request().method()!=='GET'){
     outgoing.push(u.origin);
     return r.abort();
    }
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return r.abort();
    if(ua.endsWith('offline') && u.pathname.startsWith('/img/'))return r.abort();
    return r.fulfill({path:file});
   });
   const data=()=>p.evaluate(()=>[location.href,JSON.stringify(localStorage),JSON.stringify(sessionStorage),JSON.stringify(window.dataLayer)]);
   await p.goto(origin+'/');
   const home=p.locator('section.install-card').filter({hasText:'いしけん！トークで推しと話そう'});
   await home.waitFor();
   await checkNotice(home);
   for(const n of [1,2,3,4,5,6]){
    await p.goto(origin+'/#/girl/'+n);
    const card=p.locator('[data-sample="'+n+'"]');
    await card.waitFor();
    if(large && n===1)await p.evaluate(()=>{
      const done=new WeakSet();
      const scale=()=>{
        const sizes=new Map();
        for(const e of document.querySelectorAll('body *'))if(!done.has(e)){
          sizes.set(e,parseFloat(getComputedStyle(e).fontSize));
        }
        for(const [e,s] of sizes){done.add(e);e.style.fontSize=(s*1.3)+'px'}
      };
      scale();
      new MutationObserver(scale).observe(document.body,{subtree:true,childList:true});
    });
    const visible=async(first,last)=>{
      if(!large)return;
      const [start,top,end,bottom]=await card.evaluate(async(el,[a,b])=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        return [el.querySelector(a).getBoundingClientRect().top,document.querySelector('.hd').getBoundingClientRect().bottom,
          el.querySelector(b).getBoundingClientRect().bottom,document.querySelector('.tabs').getBoundingClientRect().top];
      },[first,last]);
      assert(start>=top && end<=bottom,JSON.stringify({n,first,start,top,end,bottom}));
    };
    const btn=k=>card.locator('[data-trial="'+k+'"]');
    const snapshot=await data(),outside=outgoing.length;
    assert.equal(await card.locator('input,textarea,a').count(),0);
    assert.equal(await p.locator('[data-trial="open"]').count(),1);
    assert.match(await btn('open').innerText(),/1往復/);
    await btn('open').press('Enter');
    assert.match(await btn('open').innerText(),/閉じる/);
    assert.match(await card.innerText(),/保存しません/);
    assert.equal(await card.locator('a').count(),0);
    assert.match(await card.innerText(),/用意した返事/);
    assert.equal(await card.locator('.opt').count(),2);
    await btn('close').click();
    assert.equal(await btn('open').getAttribute('aria-expanded'),'false');
    await btn('open').click();
    for(const i of [0,1]){
     await visible('#trial','[data-trial="close"]');
     const q=await btn(i).innerText();
     await btn(i).click();
     assert.equal(await card.locator('.opt').count(),0);
     await visible('[data-turn]','.bubble');
     const result=await card.innerText();
     assert(result.includes(q)&&result.includes(names[n])&&result.includes(replies[n][i]));
     const details=card.locator('details');
     assert.equal(await details.locator('summary').innerText(),'くわしく');
     assert.equal(await details.evaluate(d=>d.open),false);
     await details.locator('summary').click();
     await checkNotice(card);
     assert.match(await card.innerText(),/13歳以上[\s\S]*18歳未満[\s\S]*保護者の同意[\s\S]*アプリ内購入/);
     assert.match(await details.innerText(),/ログインボーナス[\s\S]*端末[\s\S]*最大90日/);
     await details.locator('summary').click();
     assert.deepEqual(await card.locator('a').evaluateAll(as=>as.map(a=>a.href)),links);
     assert.equal(await card.locator('.bubble').count(),1);
     assert.deepEqual(await data(),snapshot);
     assert.equal(outgoing.length,outside);
     assert(await card.evaluate(e=>Array.from(e.querySelectorAll('button,a,.bubble')).every(el=>el.scrollWidth<=el.clientWidth+1)));
     if(ua.endsWith('offline')){
      await card.locator('.pic .ph').waitFor();
      assert.equal(await card.locator('.pic b').innerText(),names[n][0]);
     }
     if(process.env.SHOTS&&i===0)await card.screenshot({path:path.join(process.env.SHOTS,ua+n+'.png')});
     if(!i)await btn('again').click();
    }
    await btn(n%2?'close':'open').click();
    assert.match(await btn('open').innerText(),/1往復/);
    assert.equal(await card.locator('a,.bubble').count(),0);
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.trial),'open');
    await p.locator('[data-oshi-big]').click();
    assert.equal(await p.locator('[data-oshi-big]').getAttribute('aria-pressed'),'true');
    // 登録上限は5人。各ケース後に解除して次の人を試す。
    await p.locator("[data-oshi-big]").click();
    assert.equal(await p.locator("[data-oshi-big]").getAttribute("aria-pressed"),"false");
    assert.equal(await btn('open').getAttribute('aria-expanded'),'false');
   }
   await p.goto(origin+'/#/girl/7');
   await p.locator('[data-oshi-big="7"]').waitFor();
   assert.equal(await p.locator('[data-sample]').count(),0);
   await p.goBack();
   await p.locator('[data-sample="6"]').waitFor();
   assert.equal(await p.locator('.res .bubble').count(),0);
   assert.deepEqual(errors,[]);
   console.log(ua,width,'12 replies, close, return, favorite, other member OK');
   await p.close();
  }
 }finally{await b.close()}
})();
