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
 await go('/#/calendar');
 await p.addStyleTag({content:'html{font-size:130%!important}'});
 const edge=await l('[data-cm="12"]').evaluate(b=>b.getBoundingClientRect().right);
 console.log(width,edge);
 if(!process.env.BEFORE){assert.ok(edge<=width);await l('[data-cm="12"]').click()}
 await p.evaluate(()=>location.hash='#/stones');await l('#sq').waitFor();
 await click('[data-sc="透明"]');await p.fill('#sq','すいしょう');
 console.log(await l('.count-row').innerText());
 if(process.env.BEFORE)continue;
 assert.equal(await p.locator('.scard').count(),4);
 // #114's color themes and #103's phonetic query must compose.
 await click('[data-sw="お守り"]');
 assert.equal(await p.locator('.scard').count(),4);
 assert.match(await l('#slist > p.muted').innerText(),/透明/);
 assert.equal(await l('[data-sc="透明"]').getAttribute('aria-pressed'),'true');
 await click('[data-sw="恋愛"]');
 assert.equal(await p.locator('.scard').count(),0);
 assert.match(await l('#slist p.center').innerText(),/該当する石/);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await click('[data-sw="恋愛"]');
 assert.equal(await p.locator('.scard').count(),4);
 await p.fill('#sq','スイ');await click('#clearQuery');assert.equal(await p.locator('.scard').count(),23);
 await click('#sclear');assert.equal(await p.locator('.scard').count(),369);
 await p.locator('.scard').nth(186).click();await l('.stone-box, .stock-link').waitFor();
 await p.goBack();await l('#sq').waitFor();assert.ok(await p.evaluate(()=>scrollY>500));
 await p.evaluate(()=>location.hash='#/quiz');await l('[data-sex=n]').waitFor();await click('[data-sex=n]');await click('[data-ans]');
 await p.goBack();await l('#sq').waitFor();await p.goForward();await l('.progress').waitFor();assert.match(await l('.progress').innerText(),/2\/8/);
  assert.deepEqual(errors,[]);
  await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
