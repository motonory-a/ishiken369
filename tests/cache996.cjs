// Run from the repository root. Requires Chromium, Playwright and both historical commits.
// No request routing (it disables the HTTP cache). Do not contact analytics or public hosts.
const {chromium}=require('playwright'), http=require('node:http'), fs=require('node:fs');
const assert=require('node:assert/strict'), {execFileSync}=require('node:child_process');
const path=require('node:path');
const appVersion = fs.readFileSync('index.html','utf8').match(/src="(app\.js\?v=[^"]+)"/)[1];
for (const file of ['sw.js','game/stage.js']) {
  assert(fs.readFileSync(file,'utf8').includes(appVersion),file+' must use '+appVersion);
}
const deployed=['f3e0b3d','3f90076',null], snapshots=new Map();
let phase,home,hits=[], offline=false;
const mount='/ishiken369/';
for(const hash of deployed.slice(0,2)){
  for(const file of ["app.js","index.html","sw.js","game/index.html","game/ui.js","game/stage.js","game/stage-core.js"]){
    snapshots.set(hash+file,execFileSync('git',['show',hash+':'+file],{maxBuffer:4e6}));
  }
}
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,home);
  if(offline || !url.pathname.startsWith(mount))return req.socket.destroy();
  const file=url.pathname.slice(mount.length)+(url.pathname.endsWith('/')?'index.html':'');
  const abs=path.resolve(file);
  if(!abs.startsWith(process.cwd()+'/') || !fs.existsSync(abs) || !fs.statSync(abs).isFile()){
    res.writeHead(404);res.end();return;
  }
  const type={js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',webp:'image/webp',png:'image/png'}[file.split('.').pop()];
  if(type==='text/javascript') hits.push(req.url);
  res.writeHead(200,{
    'Content-Type':(type||'application/octet-stream')+(type?.startsWith('text/')?'; charset=utf-8':''),
    'Cache-Control':type==='text/javascript'&&file!=='sw.js'?'public,max-age=604800':'no-store',
    'Content-Security-Policy':"default-src 'self' blob: data: 'unsafe-inline'; connect-src 'self'; form-action 'none'"
  });
  res.end(snapshots.get(deployed[phase]+file)??fs.readFileSync(abs));
});
(async()=>{
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 home='http://127.0.0.1:'+server.address().port+mount;
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--host-resolver-rules=MAP * ~NOTFOUND,EXCLUDE 127.0.0.1']});
 try {
  for(const timezoneId of ['Asia/Tokyo','Pacific/Honolulu']){
   for(const mode of ['HTTP','immediate','updated']){
    const sw=mode!=='HTTP';
    const cx=await b.newContext({timezoneId,serviceWorkers:sw?'allow':'block',viewport:{width:360,height:800},hasTouch:true});
    cx.setDefaultTimeout(20000);
    const errors=[];
    const open=async()=>{
      const p=await cx.newPage();
      p.on('pageerror',e=>errors.push(e.message));
      return p;
    };
    await open(); // Keep the HTTP cache alive between tabs.
    for(phase of [0,1,2,3,4]){
      if(!sw && phase>2) break;
      offline=phase===3;
      if(phase>=3) await cx.setOffline(offline);
      hits=[];
      await check();
      console.log(timezoneId,mode,phase,hits.filter(u=>/app\.js|stage(-core)?\.js|ui\.js/.test(u)));
      assert.deepEqual(errors,[]);
    }
    await cx.close();
    async function loadCalendar(page){
      await page.clock.setFixedTime(new Date('2026-12-31T23:50:00+09:00'));
      await page.addInitScript(()=>{
        const create=URL.createObjectURL.bind(URL);
        URL.createObjectURL=b=>{if(b.type.startsWith('text/calendar'))window.ics=b.text();return create(b)};
        document.addEventListener('click',e=>{if(e.target.download)e.preventDefault()},true);
      });
      await page.goto(home);
    }
    function calendar(page){
      return page.evaluate(async()=>{
        document.querySelector('#ohayoTime').value='23:55';
        document.querySelector('#ohayoAdd').click();
        return Array.from((await window.ics).matchAll(/DT(?:START|END)[^:]+:(\d+T\d+)/g),m=>m[1]);
      });
    }
    async function check(){
      const page=await open();
      await loadCalendar(page);
      if(sw && (phase===0 || mode==='updated')) await page.evaluate(async refresh=>{
        const reg=await navigator.serviceWorker.ready;
        if(refresh) await reg.update();
      },phase===2);
      if(mode==='updated' && phase===2){
        await page.waitForFunction(async()=>{
          const cache=await caches.match(location.href);
          return cache && (await cache.text()).includes('app.js?v=20261230-1031');
        });
      }
      const [start,end]=await calendar(page);
      console.log(timezoneId,mode,phase,'calendar',start,end);
      assert.equal(start,'20270101T235500');
      if(!sw||phase>=2)assert.equal(end,phase<2?'20270101T000000':'20270102T000000');
      const saved={
        'ishiken-chika-1':JSON.stringify({best:369,clears:5,coins:400,found:{1:2},up:{lamp:4},snd:false}),
        'season.v1.hakkutsu.item.newyear-2027-gem':JSON.stringify({id:'newyear-2027-gem',name:'初日の出の結晶',earned:'2026-12-31',sprite:10,free:true})
      };
      if(phase===0) await page.evaluate(s=>Object.assign(localStorage,s)&&true,saved);
      const g=mode==='immediate'?page:await open();
      await g.addInitScript(()=>{window.__hold=true});
      await g.goto(home+'game/?stage=1');
      await g.waitForSelector('[data-start="2"]');
      if(sw&&phase===2){
        // Wait for the real Save for offline action, not just registration.
        await g.waitForFunction(()=>document.querySelector('#prepare')?.textContent.includes('保存済み'));
        // Cut both links before inspecting the saved data. No update or sleep in immediate mode.
        if(mode==='immediate'){offline=true;await cx.setOffline(true);}
        assert(await g.evaluate(async()=>{
          const c=await caches.open('hakkutsu-stage-v1');
          return (await Promise.all([...document.scripts].filter(s=>s.src.startsWith(location.origin)).map(s=>c.match(s.src)))).every(r=>r?.ok);
        }));
      }
      if(mode==='immediate' && phase===2){
        // First offline navigation. Do not wait for touches, a page close or a worker update.
        const back=await open();
        await loadCalendar(back);
        const dates=await calendar(back);
        console.log(timezoneId,mode,'immediately offline',dates);
        assert.deepEqual(dates,['20270101T235500','20270102T000000']);
        await back.close();
      }
      await g.locator('[data-start="2"]').click();
      await g.waitForSelector('#lane0, #cv');
      const modern=await g.locator('#cv').isVisible();
      console.log('stage',modern?'7 columns':'3 choices');
      if(!sw||phase>=2) assert.equal(modern,phase>=2);
      if(modern){
        await g.touchscreen.tap(319,470);
        assert(await g.evaluate(()=>__t.g.aim===6));
      }
      assert(await g.evaluate(s=>Object.entries(s).every(([k,v])=>localStorage.getItem(k)===v),saved));

      await g.close();
      if(page!==g)await page.close();
    }
   }
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
