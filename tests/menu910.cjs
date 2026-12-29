// CHROMIUM=/usr/bin/chromium node tests/menu910.cjs [変更前のgit参照]
const {chromium}=require("playwright");
const fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {gzipSync}=require("node:zlib"),assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const root=path.resolve(__dirname,"..");
const mix=process.argv.includes('--mix');
const hold=mix||process.argv.includes('--hold-app');
if(mix&&!process.argv.some(a=>/^[0-9a-f]{7,40}$/.test(a))) throw Error("Specify the old commit SHA for --mix");
const ref=process.argv.slice(2).find(s=>!s.startsWith('--')), old=new Map(), cache=new Map();
if(ref)for(const file of ["index.html","app.js"]){
  old.set(file,execFileSync("git",["show",ref+":"+file],{cwd:root}));
}
const serve=http.createServer((req,res)=>{
  const u=new URL(req.url,"http://localhost");
  const [,version,...parts]=u.pathname.split("/");
  const name=parts.join("/")||"index.html",file=path.resolve(root,name);
  if(req.method!=="GET"||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
    res.writeHead(404);return res.end();
  }
  const ext=path.extname(name).slice(1);
  const type=({html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",jpg:"image/jpeg"})[ext]||"image/"+ext;
  const compress=/^(html|css|js|json)$/.test(ext);
  if(!cache.has(u.pathname)){
    const previous=version==="before"||(version==="oldJS"&&name==="app.js")||(version==="oldHTML"&&name==="index.html");
    const data=(previous&&old.get(name))||fs.readFileSync(file);
    cache.set(u.pathname,compress?gzipSync(data,{level:6}):data);
  }
  res.writeHead(200,{"Content-Type":type,"Cache-Control":"no-store",...(compress?{"Content-Encoding":"gzip"}:{})});
  res.end(cache.get(u.pathname));
});
(async()=>{
  await new Promise(r=>serve.listen(0,"127.0.0.1",r));
  const origin="http://127.0.0.1:"+serve.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:["--no-sandbox","--disable-dev-shm-usage"]});
  const stats={};
  const openedImmediately=p=>p.evaluate(()=>!drawer.hidden&&menuBtn.getAttribute("aria-expanded")==="true");
  async function run(version,i){
    const ctx=await browser.newContext({viewport:{width:mix?[320,390,430][i]:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,serviceWorkers:"block"});
    const p=await ctx.newPage(),errors=[];
    p.on("pageerror",err=>errors.push(err.message));
    try{
      let release;
      const gate=new Promise(resolve=>{release=resolve});
      await ctx.route("**/*",async r=>{
        const url=r.request().url();
        if(!url.startsWith(origin+"/")||r.request().method()!=="GET")return r.abort();
        if(hold&&new URL(url).pathname.endsWith("/app.js"))await gate;
        return r.continue();
      });
      await p.addInitScript(seed=>{
        Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
        document.addEventListener("click",e=>{
          if(e.target.closest("#menuBtn")&&window.early===undefined)
            window.early=!document.querySelector('#app a[href="#/quiz"]');
        },true);
      },865+i%5);
      const c=await ctx.newCDPSession(p);
      await c.send("Network.enable");
      if(!hold)await c.send("Network.emulateNetworkConditions",{offline:false,latency:100,downloadThroughput:500000,uploadThroughput:125000});
      if(!hold)await c.send("Emulation.setCPUThrottlingRate",{rate:4});
      await p.goto(origin+"/"+version+"/",{waitUntil:"commit",timeout:20000});
      await p.waitForFunction(()=>performance.getEntriesByType("paint").length&&document.querySelector("#menuBtn")?.offsetWidth===44);
      await p.waitForTimeout(150);
      const xy=await p.evaluate(()=>{
        const b=document.querySelector("#menuBtn"),r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        return !b.disabled&&b.contains(document.elementFromPoint(x,y))?[x,y]:null;
      });
      assert(xy);await p.touchscreen.tap(...xy);
      if(hold){
        await p.waitForFunction(()=>window.early===true);
        assert.equal(await openedImmediately(p),version==="after"||version==="oldJS");
      }
      release();
      await p.waitForLoadState("load");await p.waitForTimeout(120);
      const opened=()=>p.evaluate(()=>!drawer.hidden&&menuBtn.getAttribute("aria-expanded")==="true"&&drawer.getBoundingClientRect().height>0);
      const hit=await opened(),early=await p.evaluate(()=>window.early);
      if(mix)assert.equal(hit,version==="after"||version==="oldJS",version+" after render");
      if(!hit)await p.touchscreen.tap(...xy);
      assert(await opened(),"再タップでも開かなかった");
      await p.keyboard.press("Escape");assert(!await opened());
      await p.touchscreen.tap(...xy);assert(await opened(),version+" tap");
      await p.keyboard.press("Escape");assert(!await opened());
      await p.locator("#menuBtn").press("Enter");assert(await opened());
      await p.locator('#drawer a[href="#/quiz"]').tap();
      await p.waitForURL("**/#/quiz");await p.waitForFunction(()=>drawer.hidden);
      assert.deepEqual(errors,[]);
      const s=stats[version]??={opened:0,early:0,tests:0};
      s.opened+=Number(hit);s.early+=Number(early);s.tests++;
      console.log(i,version,early,hit);
    }finally{await ctx.close()}
  }
  try{
    if(mix){
      for(let i=0;i<3;i++)for(const version of ["oldJS","oldHTML","before","after"])await run(version,i);
      console.log(JSON.stringify(stats));return;
    }
    for(let i=0;i<20;i++)for(const v of ref?(i%2?["after","before"]:["before","after"]):["after"])await run(v,i);
    console.log(JSON.stringify(stats));assert.equal(stats.after.opened,20);
  }finally{await browser.close();serve.close()}
})().catch(e=>{console.error(e);process.exitCode=1;serve.close()});
