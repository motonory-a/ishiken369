const {chromium}=require("playwright"),fs=require("fs"),assert=require("node:assert/strict"),path=require("path");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{
 for(const width of [320,360,393]){
  const p=await browser.newPage({viewport:{width,height:758},serviceWorkers:"block"});
  p.setDefaultTimeout(4200);
  const errors=[];
  p.on("pageerror",e=>{errors.push(e.message);console.error(e.message.slice(0,120))});
  await p.route('**/*',r=>{
   const u=new URL(r.request().url()),f=path.resolve('.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
   if(u.host!=='local.test'||!f.startsWith(process.cwd()+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile()) return r.abort();
   return r.fulfill({path:f});
  });
  const go=async(url='/')=>p.goto('https://local.test'+url,{waitUntil:'domcontentloaded'}),l=s=>p.locator(s).first(),click=s=>l(s).evaluate(b=>b.click());
  const measure=async s=>console.log(width,s,await p.evaluate(sel=>[document.body.scrollHeight,document.documentElement.scrollWidth,Math.ceil((document.querySelector(sel).getBoundingClientRect().top+scrollY)/758)],s));
 await go('/game/');await click('#bhow');await measure('#hgo');
 await click('#hgo');await p.waitForFunction(()=>window.__t?.state==='play');
 await click('#bpau');await click('#bpad');const before=await p.evaluate(()=>__t.S.coins);
 await click('#bend');await l('#rhome').waitFor();
 const title=await l('#res h2').innerText();
 console.log(width,title,await l('#rhome').evaluate(b=>b.getBoundingClientRect().top));
 if(process.env.BEFORE)continue;
 assert.equal(title,'ここまでの記録');
 assert.ok(await l('#rhome').evaluate(b=>b.getBoundingClientRect().bottom<758));
 assert.equal(await p.evaluate(()=>__t.S.coins)-before,Number((await l('#totalGain').innerText()).slice(1)));
 await click('#rhome');await l('#bgo').waitFor();
 await go('/game/?stage=1');await l('#mine .menu').waitFor();assert.equal(await p.locator('#loadingStage').count(),0);
  assert.deepEqual(errors,[]);
  await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
