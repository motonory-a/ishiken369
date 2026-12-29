// Run from the repository root. Local only, no tracking or store requests.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
global.window={};
require('../data/chars.js');require('../data/videos.js');
const entries=window.MEMBER_VIDEOS,files=[];
assert.equal(window.CHARS.length,369);
for(const [k,v] of Object.entries(entries)){
 assert(window.CHARS.some(c=>String(c.n)===k));
 assert.match(v,/^(b|g|bg)$/);
 for(const kind of v){
  const file=kind+k.padStart(3,'0')+'.mp4';
  if(kind==='g' && (+k===52 || (+k>=96 && +k<=101)))assert(fs.statSync('video/'+file).size<=600000);
  files.push(file);assert(fs.statSync('video/'+file).size<=1000000);
 }
}
assert.deepEqual(fs.readdirSync('video').filter(x=>x.endsWith('.mp4')).sort(),files.sort());
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{
  for(const width of [320,360,393]){
   const page=await browser.newPage({viewport:{width,height:760},hasTouch:true,isMobile:true,serviceWorkers:'block'});
   const seen=[],errors=[];let fail=false;
   page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(5000);
   await page.route('**/*',r=>{
    const u=new URL(r.request().url()),f=path.resolve('.'+(u.pathname==='/'?'/index.html':u.pathname));
    if(u.origin!=='https://local.invalid'||!f.startsWith(process.cwd()+'/')||!fs.existsSync(f))return r.abort();
    if(u.pathname.startsWith('/video/')){
     seen.push(path.basename(f));if(fail)return r.abort();
    }
    return r.fulfill({path:f});
   });
   await page.goto('https://local.invalid/#/girl/92');
   assert.equal(await page.locator('video').count(),0);
   const n=await page.evaluate(()=>{
    for(const c of CHARS){
     const root=document.createElement('div');root.innerHTML='<section class="hero2"></section>';
     mountMemberVideos(root,c);
     if([...root.querySelectorAll('[data-movie]')].map(b=>b.dataset.movie).join('')!==(MEMBER_VIDEOS[c.n]?.includes('g')?'g':MEMBER_VIDEOS[c.n]||'')||root.querySelector('video'))throw Error(String(c.n));
     for(const b of root.querySelectorAll('[data-movie]')){
      Object.defineProperty(navigator,'onLine',{configurable:true,value:false});b.click();
      if(!root.querySelector('[role=status]').textContent.includes('通信が戻'))throw Error('offline');
     }
    }
    delete navigator.onLine;
    return CHARS.length;
   });
   assert.equal(n,369);assert.deepEqual(seen,[]);
   await page.evaluate(()=>{[...document.querySelectorAll('.member-movie *')].map(el=>[el,parseFloat(getComputedStyle(el).fontSize)]).forEach(([el,x])=>el.style.fontSize=x*1.3+'px')});
   assert(await page.locator('.member-movie').evaluate(e=>e.scrollWidth<=e.clientWidth&&[...e.querySelectorAll('button')].every(x=>x.scrollWidth<=x.clientWidth+1)));
   const position=trigger=>trigger.evaluate(el=>({
    y:scrollY, top:el.getBoundingClientRect().top, url:location.href,
    focused:document.activeElement===el
   }));
   for(const [kind,how] of [['g','button'],['b','escape'],['g','scroll']]){
    const trigger=page.locator('[data-movie=g]');
    await trigger.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await page.waitForTimeout(200);
    const before=await position(trigger);
    assert(before.y>0 && before.top>0 && before.top<720);
    await trigger.tap();
    if(kind==='b'){
     await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0);
     await page.getByRole('button',{name:/誕生日を再生/}).tap();
    }
    await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0);
    assert(await page.locator('video').evaluate(v=>v.muted&&v.playsInline&&v.videoWidth===540));
    if(how==='scroll'){
     // A swipe on the backdrop can move the underlying document on mobile.
     await page.evaluate(()=>window.scrollBy({top:220,behavior:'instant'}));
    }
    if(how==='escape')await page.keyboard.press('Escape');
    else await page.getByRole('button',{name:'閉じる',exact:true}).last().tap();
    await page.waitForSelector('dialog.member-player',{state:'detached'});
    await page.waitForTimeout(250);
    const after=await position(trigger);
    assert.equal(after.url,before.url);
    assert(after.focused);
    assert(Math.abs(after.y-before.y)<=1 && Math.abs(after.top-before.top)<=1,
     JSON.stringify({width,how,before,after}));
    console.log('return',width,how,before.y,after.y);
    assert.equal(await page.locator('video').count(),0);
   }
   assert.deepEqual([...new Set(seen)],['g092.mp4','b092.mp4']);
   for (const id of [93,94,95]){
    await page.goto('https://local.invalid/#/girl/'+id);
    const first=page.locator('[data-movie=g]');
    await first.waitFor();
    assert.equal(await page.locator('[data-movie]').count(),1);
    assert.equal(await page.locator('video').count(),0);
    const count=seen.length;
    await first.tap();
    const playing=kind=>page.waitForFunction(name=>{
     const v=document.querySelector('video');
     return v?.currentSrc.endsWith(name)&&v.currentTime>0&&v.muted&&v.videoWidth===540;
    },kind+String(id).padStart(3,'0')+'.mp4');
    await playing('g');
    assert.deepEqual([...new Set(seen.slice(count))],['g'+String(id).padStart(3,'0')+'.mp4']);
    await page.getByRole('button',{name:/誕生日を再生/}).tap();
    await playing('b');
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden;});
    assert.equal(await page.locator('video').count(),0);
   }
   await page.evaluate(()=>Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true,effectiveType:'2g'}}));
   for (const id of [52,96,97,98,99,100,101]){
     const count=seen.length;
     await page.goto('https://local.invalid/#/girl/'+id);
     await page.getByText('通信を節約しています。',{exact:false}).waitFor();
     assert.equal(seen.length,count);
     await page.tap('[data-movie=g]');
     await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0);
     assert.deepEqual([...new Set(seen.slice(count))],['g'+String(id).padStart(3,'0')+'.mp4']);
     await page.getByRole('button',{name:'閉じる',exact:true}).last().tap();
   }
   await page.route('**/video/g101.mp4',r=>setTimeout(()=>r.abort().catch(()=>{}),4200));
   await page.tap('[data-movie=g]');
   await page.getByText('読み込みに時間がかかるため、写真に戻りました。').waitFor();
   assert.equal(await page.locator('video').count(),0);
   await page.unroute('**/video/g101.mp4');
   fail=true;
   await page.tap('[data-movie=g]');
   await page.waitForFunction(()=>document.querySelector('.member-movie p').textContent.includes('開けません'));
   assert(await page.locator('.hero2').isVisible());
   await page.goto('https://local.invalid/#/girl/369');
   await page.waitForSelector('[data-oshi-big="369"]');
   assert.equal(await page.locator('.member-movie').count(),0);
   assert.deepEqual(errors,[]);
   console.log(width,n,files.length,'OK',seen.length);await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
