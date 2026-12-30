// From the repository root, run node tests/newyear1000.cjs with Playwright.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{
  for(const [i,timezoneId] of ['Asia/Tokyo','Pacific/Honolulu'].entries()){
   const p=await browser.newPage({timezoneId,viewport:{width:i?390:320,height:800},serviceWorkers:'block'});
   p.setDefaultTimeout(4000);
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>{
    const u=new URL(r.request().url()),f=path.resolve('.'+u.pathname);
    if(u.hostname!=='local.invalid'||!f.startsWith(process.cwd()+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
    return r.fulfill({path:f});
   });
   const url='https://local.invalid/index.html';
   async function wake(d){
    await p.clock.setFixedTime(new Date('2027-01-'+String(d).padStart(2,'0')+'T00:00:02'+offset));
    await p.evaluate(d=>{
     const ev=['visibilitychange','pageshow','focus'][d%3];
     (ev==='visibilitychange'?document:window).dispatchEvent(new Event(ev));
    },d);
   }
   const offset=i?'-10:00':'+09:00';
   await p.clock.install({time:new Date('2026-12-31T23:59:35'+offset)});
   await p.clock.pauseAt(new Date('2026-12-31T23:59:58'+offset));
   await p.goto(url);
   await p.clock.runFor(100);
   await p.evaluate(()=>location.hash='/calendar');
   await p.waitForSelector('[data-cd]');
   const day=()=>p.textContent('.day.today');
   assert.equal(await day(),'31');
   await p.clock.runFor(2300);
   assert.equal(await day(),'1');
   assert.equal(await p.textContent('[data-cm].on'),'1月');
   for(let d=1;d<=11;d++){
    await wake(d);
    assert.equal(await day(),String(d));
    assert.equal(await p.textContent('.day.on'),String(d>4?20:d));
    if(d===4) await p.evaluate(()=>document.querySelector('[data-cd="20"]').click());
   }
   await p.evaluate(()=>document.querySelector('[data-cm="2"]').click());
   await wake(12);
   assert.equal(await p.textContent('[data-cm].on'),'2月');
   assert.equal(await p.locator('.day.today').count(),0);
   assert.deepEqual(errors,[]);
   console.log(timezoneId,'PASS Dec 31 -> Jan 1 (timer), Jan 1-11 (wake), selections');
   await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
