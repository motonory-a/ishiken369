// Offline browser checks. Products and stock are fixtures, never open a store.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,".."),host="https://local.invalid";
const pairs=[["アイリスクォーツ",19,"95353011"],["オニキス",43,"95353610"],["アマゾナイト",78,"95353230"],["ヒマラヤ水晶",209,"95352983"],["シュンガイト",321,"95352932"],["淡水パール",332,"95353588"]];
const products=pairs.map(([stone,n,item])=>({item,stone,available:true}));
const feed=()=>({version:1,checkedAt:Date.now()-500,products});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{
 for(const [width,zoom] of [[360,1],[393,1.3],[320,1.5]]){
  const page=await browser.newPage({viewport:{width,height:780},serviceWorkers:"block"});
  const errors=[];
  let mock=feed,reads=0;
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(6000);
  await page.route("**/*",async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==host || r.request().method()!=="GET")return r.abort();
   if(u.pathname==="/data/shop-stock.json"){
    reads++;
    assert.equal(u.search,"");assert(!r.request().headers().referer);
    const result=mock();
    if(result===null)return r.abort();
    return r.fulfill({json:result});
   }
   const f=path.resolve(root,"."+u.pathname);
   return f.startsWith(root+"/")&&fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({path:f}):r.abort();
  });
  const go=async route=>{
   await page.goto(host+"/index.html#/"+route);
   await page.waitForFunction(()=>document.querySelector("[data-stock-stone]"));
  };
  await go("stone/アマゾナイト");
  await page.addStyleTag({content:"html{font-size:"+(100*zoom)+"%}"});
  const link=page.locator("[data-stock-stone] a");
  // FIX64:人のページは main のまま(今ある購入ボタンを残す。在庫の案内は石のページにだけ足す)
  for(const [stone,n,item] of pairs){
   await page.goto(host+"/index.html#/girl/"+n);
   const buy=page.locator('section.card.shop a[href^="https://kojigen.base.shop/items/'+item+'?"]');
   await buy.waitFor();
   assert.equal(await buy.count(),1);assert.equal(await page.locator("#app [data-stock-stone]").count(),0);
  }
  for(const [stone,n,item] of pairs)for(const url of ["stone/"+stone]){
   await go(url);
   await link.waitFor();
   assert.equal(await link.getAttribute("href"),"https://kojigen.base.shop/items/"+item);
   assert.equal(await link.getAttribute("rel"),"noopener noreferrer");
   assert(await link.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().right<=innerWidth+1));
   assert.equal(await page.locator("[data-stock-stone]").getAttribute("data-stock-stone"),stone);
  }
  for(const route of ["stone/北投石","stone/ピンクサンゴ","stone/水晶"]){
   await go(route);await page.waitForTimeout(50);assert.equal(await link.count(),0);
  }
  await go("stone/アマゾナイト");
  await link.waitFor();
  for(const bad of [null,{}, {products}, {...feed(),checkedAt:Date.now()-300001},{...feed(),checkedAt:Date.now()+60000},
    {...feed(),products:[]},{...feed(),products:[...products,...products]},
    ...[{available:false},{available:1},{available:"true"},{stone:"水晶"},{item:"../x"}].map(x=>({...feed(),products:[{...products[2],...x}]}))]){
   mock=()=>bad;const n=reads;await page.evaluate(()=>mountStoneShop());
   assert.equal(reads,n+1);assert.equal(await link.count(),0);
  }
  mock=feed;await page.evaluate(()=>mountStoneShop());await link.waitFor();
  await page.evaluate(()=>dispatchEvent(new Event("offline")));assert.equal(await link.count(),0);
  await page.evaluate(()=>dispatchEvent(new Event("online")));await link.waitFor();
  mock=()=>({...feed(),checkedAt:Date.now()-299500});
  await page.evaluate(()=>mountStoneShop());await link.waitFor();mock=()=>null;
  await link.waitFor({state:"detached"});
  await page.evaluate(()=>{const original=window.fetch;let finish;window.fetch=()=>new Promise(r=>finish=r);
    const old=mountStoneShop();window.fetch=original;location.hash="/stone/水晶";
    window.finish=()=>{finish(Response.json({version:1,checkedAt:Date.now(),products:[{item:"95353230",stone:"アマゾナイト",available:true}]}));return old};
  });
  await page.waitForSelector('[data-stock-stone="水晶"]',{state:"attached"});
  await page.evaluate(()=>finish());assert.equal(await link.count(),0);
  assert.deepEqual(errors,[]);await page.close();
  console.log("PASS",width,zoom,"6 kept buy buttons, 6 exact targets, 3 exclusions, 12 unavailable, offline/online, expiry, late reply");
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
