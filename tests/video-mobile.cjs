// Run inside a checkout with BASELINE pointing to main. Simulated mobile, no outbound requests.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const base=process.env.BASELINE,ids=process.argv.slice(2).map(Number);
assert(base&&ids.length);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--disable-background-networking']});
 try{for(const n of ids)for(const mode of (n%2?['main','change']:['change','main'])){
 const p=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 p.setDefaultTimeout(7500);
 const totals={bytes:0,movies:[],miss:[],bad:[]};
 p.on('pageerror',e=>totals.bad.push(e.message));
 await p.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!=='https://local.invalid')return r.abort();
  const key=u.pathname==='/'?'index.html':u.pathname.slice(1);
  const root=mode==='main'&&fs.existsSync(path.join(base,key))?base:'.',f=path.resolve(root,key);
  if(!f.startsWith(path.resolve(root)+'/')||!fs.existsSync(f)){totals.miss.push(key);return r.abort()}
  const bytes=fs.statSync(f).size;
  if(key.endsWith('.mp4'))totals.movies.push([key,bytes]);else totals.bytes+=bytes;
  return r.fulfill({path:f});
 });
 await p.addInitScript(()=>{
  document.addEventListener('pointerup',()=>{window.t0=performance.now()},true);
  document.addEventListener('playing',e=>{window.file=e.target.currentSrc;window.muted=e.target.muted;window.begin=performance.now()-t0},true);
  new MutationObserver(()=>{const img=document.querySelector('.face-top img');if(!img||window.watch)return;window.watch=true;img.decode().then(()=>requestAnimationFrame(()=>window.ready=performance.now()))}).observe(document,{childList:true,subtree:true});
 });
 await p.goto('https://local.invalid/#/girl/'+n);
 await p.waitForFunction(()=>window.ready>0);await p.waitForTimeout(210);
 const shown=await p.evaluate(()=>Math.round(window.ready)),bytes=totals.bytes;
 assert(!totals.movies.length);assert.equal(await p.locator('video').count(),0);
 const kind=await p.evaluate(n=>MEMBER_VIDEOS[n]?.includes('g')?'g':MEMBER_VIDEOS[n],n);
 if(!kind){console.log(JSON.stringify({n,mode,shown,bytes,...totals}));await p.close();continue}
 const btn=p.locator('[data-movie="'+kind+'"]');
 await btn.scrollIntoViewIfNeeded();await p.waitForTimeout(90);assert.equal(totals.movies.length,0);
 await btn.tap();await p.waitForFunction(()=>window.begin>0);
 const info=await p.evaluate(()=>({play:Math.round(begin),file,muted}));
 assert(info.muted&&info.file.endsWith('/'+kind+String(n).padStart(3,'0')+'.mp4'));
 assert(totals.movies.length&&totals.movies.every(x=>info.file.endsWith(x[0])));
 await p.getByRole('button',{name:'閉じる',exact:true}).last().tap();
 await p.waitForSelector('video',{state:'detached'});
 console.log(JSON.stringify({n,mode,shown,bytes,play:info.play,...totals}));await p.close();
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
