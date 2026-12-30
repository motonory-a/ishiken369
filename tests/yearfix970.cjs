// Run from repository root with Playwright and CHROMIUM. Serve only this checkout.
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const url='https://local.invalid/index.html';
const zones=['Asia/Tokyo','Pacific/Honolulu'];
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM});
 try {
  for(const [i,timezoneId] of zones.entries()){
   const p=await b.newPage({viewport:{width:i?393:360,height:800},timezoneId,serviceWorkers:'block',hasTouch:true});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message.slice(0,150)));
   await p.route('**/*',r=>{
    const u=new URL(r.request().url()), f=path.resolve('.'+u.pathname);
    return u.hostname==='local.invalid' && f.startsWith(process.cwd()+'/') && fs.existsSync(f) && fs.statSync(f).isFile()
      ? r.fulfill({path:f}) : r.abort();
   });
   // Intercept the in-memory calendar blob before the browser could download it.
   await p.addInitScript(()=>{
     const create=URL.createObjectURL.bind(URL);
     URL.createObjectURL=blob=>{if(blob.type.startsWith('text/calendar'))window.capture=blob.text();return create(blob);};
     document.addEventListener('click',e=>{if(e.target.download==='ishiken-ohayo.ics')e.preventDefault();},true);
   });
   await p.clock.setFixedTime(new Date('2026-12-31T23:50:00+09:00'));
   await p.goto(url);
   const days=[
     ['2026-12-30T12:00','20261231','20270101'],
     ['2026-12-31T23:50','20270101','20270102'],
     ['2027-01-01T00:00','20270102','20270103'],
     ['2027-01-01T09:00','20270102','20270103'],
     ['2027-01-04T00:00','20270105','20270106'],
     ['2027-01-07T00:00','20270108','20270109'],
     ['2027-01-08T00:00','20270109','20270110'],
     ['2027-01-30T23:59','20270131','20270201'],
     ['2028-02-28T10:00','20280229','20280301']
   ];
   let wrongStart=0,wrongEnd=0,count=0;
   for(const [now,day,after] of days){
    await p.clock.setFixedTime(new Date(now+':00+09:00'));
    for(const [input,start,end] of [['07:30','073000',day+'T073500'],['23:50','235000',day+'T235500'],['23:55','235500',after+'T000000'],['23:59','235900',after+'T000400']]){
     const ics=await p.evaluate(async time=>{
       document.querySelector('#ohayoTime').value=time;
       window.capture=null;
       document.querySelector('#ohayoAdd').click();
       return window.capture;
     },input);
     assert(ics.includes('RRULE:FREQ=DAILY')&&ics.includes('TRIGGER:PT0M'));
     if(!ics.includes('DTSTART;TZID=Asia/Tokyo:'+day+'T'+start+'\r\n'))wrongStart++;
     if(!ics.includes('DTEND;TZID=Asia/Tokyo:'+end+'\r\n'))wrongEnd++;
     count++;
    }
   }
   const note=await p.locator('.ohayo').innerText();
   console.log(timezoneId,{count,wrongStart,wrongEnd});
   assert.equal(wrongStart+wrongEnd,0);
   assert.match(note,/日本時間/);
   assert.match(note,/明日|翌日/);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(errors,[]);
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
