const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM});try{
 for(const width of [320,360,393]){
 const p=await b.newPage({viewport:{width,height:750},serviceWorkers:'block'});
 await p.route('**/*',r=>{
 const u=new URL(r.request().url()),f='.'+u.pathname.slice('/ishiken369'.length)+(u.pathname.endsWith('/')?'index.html':'');
 return u.host==='motonory-a.github.io'&&u.pathname.startsWith('/ishiken369/')&&fs.existsSync(f)?r.fulfill({path:f}):r.abort();
 });
 for(const suffix of ['','001/','090/','color/blue/','birthday/01/','stones/']){
 await p.goto('https://motonory-a.github.io/ishiken369/zh-hant/zukan/'+suffix);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.images].every(i=>i.naturalWidth>0)));
 await p.locator('main nav a[lang=ja]').first().click({timeout:3500});
 await p.locator('main nav a[lang=zh-Hant]').first().click({timeout:3500});
 assert(p.url().endsWith('/zh-hant/zukan/'+suffix));
 }
 await p.close();console.log('PASS',width);
 }
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
