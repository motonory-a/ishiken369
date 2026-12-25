// Run from repo root with Playwright and CHROMIUM pointing to a local browser.
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{
  for(const width of [360,393]){
   const p=await b.newPage({viewport:{width,height:700},timezoneId:'Asia/Tokyo',serviceWorkers:'block'});
   await p.route('**/*',r=>{
    const u=new URL(r.request().url()),f=path.resolve('.'+u.pathname);
    return u.hostname==='book.invalid' && f.startsWith(process.cwd()+'/') && fs.existsSync(f)
      ? r.fulfill({path:f}) : r.abort();
   });
   await p.clock.install({time:new Date('2026-12-31T23:59:50+09:00')});
   await p.goto('https://book.invalid/index.html');
   await p.addStyleTag({content:'html{font-size:150%}'});
   const card=p.locator('section.today h2');
   assert.equal(await card.textContent(),'シュンナ');
   await p.evaluate(()=>window.heroBefore=document.querySelector('.hero369'));
   await p.context().setOffline(true);
   await p.clock.fastForward(11000);
   assert.equal(await card.textContent(),'アルマ');
   assert.equal(await p.locator('section.today a').first().getAttribute('href'),'#/girl/100');
   for(const event of ['pageshow','focus','visibilitychange']){
    await p.clock.setSystemTime(new Date('2026-12-31T23:59:30+09:00'));
    await p.evaluate(e=>(e==='visibilitychange'?document:window).dispatchEvent(new Event(e)),event);
    assert.equal(await card.textContent(),'シュンナ');
    await p.clock.fastForward(31000);
    assert.equal(await card.textContent(),'アルマ');
   }
   assert.ok(await p.evaluate(()=>window.heroBefore===document.querySelector('.hero369')));
   await p.close();console.log('PASS',width);
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
