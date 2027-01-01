// Run at repo root. Only local files are served. Count entire files, not ranges.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
global.window={};require('../data/videos');require('../data/chars');
const profiles=[];
for(const c of window.CHARS){
 const id=String(c.n).padStart(3,'0'),file='zukan/'+id+'/index.html';
 const html=fs.readFileSync(file,'utf8');
 const enabled=Object.hasOwn(window.MEMBER_VIDEOS,c.n);
 assert.equal(html.split('zukan/watch.js').length-1,enabled?1:0,id);
 if(!enabled)continue;
 assert(html.includes('<h1>'+c.name+'<'),id);
 assert(html.includes('data-member="'+c.n+'"'));
 assert(html.includes('G-CX2WH9VGQ5'));
 const kinds=window.MEMBER_VIDEOS[c.n];
 const files=new Set([file,...Array.from(html.matchAll(/(?:href|src)="(\.\.\/[^"]+\.(?:png|jpg|webp|css|js))"/g),m=>path.join(path.dirname(file),m[1]))]);
 const size=()=>[...files].reduce((n,f)=>n+fs.statSync(f).size,0);
 const before=size();
 for(const k of kinds)files.add('video/'+k+id+'.mp4');
 assert(size()<=3000000,id+' '+size());
 profiles.push({id,name:c.name,kinds,before,all:size()});
}
assert.equal(profiles.length,Object.keys(window.MEMBER_VIDEOS).length);
assert.deepEqual(profiles.flatMap(({id,kinds})=>[...kinds].map(k=>k+id+'.mp4')).sort(),
 fs.readdirSync('video').filter(f=>/^[bg]\d{3}\.mp4$/.test(f)).sort());
console.log(JSON.stringify(profiles));
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{
 for(const width of [360,393]){
 const p=await b.newPage({viewport:{width,height:800},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 p.setDefaultTimeout(5000);
 const media=[],errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin!=='https://local.test')return r.abort();
   const f=u.pathname.slice(1)+(u.pathname.endsWith('/')?'index.html':'');
   if(f.endsWith('.mp4'))media.push(f);
   if(!fs.existsSync(f)){errors.push(f);return r.abort()}
   return r.fulfill({path:f});
 });
 for(const {id,kinds,name} of profiles){
   media.length=0;
   await p.goto('https://local.test/zukan/'+id+'/');
   const button=p.locator('[data-movie]');
   assert((await button.getAttribute('aria-label')).includes(name),id);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.equal(await p.locator('video').count(),0);
   assert.deepEqual(media,[]);
   const first=kinds.includes('g')?'g':'b';
   await button.tap();
   for(const k of [first,...[...kinds].filter(k=>k!==first)]){
     if(k!==first)await p.locator('dialog button').first().tap();
     const f='video/'+k+id+'.mp4';
     await p.waitForFunction(f=>{
       const v=document.querySelector('video');
       return v?.currentSrc.endsWith(f)&&v.currentTime>0&&v.videoWidth>0;
     },f);
     assert.equal(media.at(-1),f);
   }
   await p.locator('dialog button').last().tap();
   assert.equal(await p.locator('video').count(),0);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS',width,profiles.length,profiles.reduce((a,r)=>a+r.kinds.length,0));
 await p.close();
 }
 }finally{await b.close()}
})();
