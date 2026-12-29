const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,"..");
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{
  for(const width of [320,390]){
   const game=false;
    const p=await b.newPage({viewport:{width,height:800},isMobile:true,hasTouch:true});
    const seen=new Set(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',r=>{
     const u=new URL(r.request().url()),f=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
     if(u.origin!=='https://local.invalid'||!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.abort();
     seen.add(u.pathname);
     return r.fulfill({path:f});
    });
    await p.goto('https://local.invalid/'+(game?'game/':''));
    await p.waitForTimeout(1500);

     const a=p.locator('a[href^="mailto:"]');
     assert.equal(await a.count(),1);
     await a.scrollIntoViewIfNeeded();
     await a.click({trial:true});
     assert(seen.has('/data/home-images.js')&&!seen.has('/data/images.js'));
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert.deepEqual(errors,[]);
    console.log("PASS",width,game?'game':'home',[...seen].filter(x=>x.includes('/img/lay')).length);
    await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
