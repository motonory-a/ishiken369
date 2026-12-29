// 今ある購入ボタンが消えていない事と、在庫の案内が「足すだけ」になっている事を確かめる。手元のChromeだけ(外へは出ない)。
// 使い方: CHROMIUM=/usr/bin/google-chrome node tests/shop-keep64.cjs [木のフォルダ]
const fs=require("node:fs"),path=require("node:path");const {chromium}=require("playwright");
const root=path.resolve(process.argv[2]||path.join(__dirname,"..")),host="https://local.invalid";
const SHOP={19:"95353011",43:"95353610",78:"95353230",168:"86348185",209:"95352983",321:"95352932",329:"95353246",332:"95353588"};
const pairs=[["アイリスクォーツ","95353011"],["オニキス","95353610"],["アマゾナイト","95353230"],["ヒマラヤ水晶","95352983"],["シュンガイト","95352932"],["淡水パール","95353588"]];
const fresh=()=>({version:1,checkedAt:Date.now()-1000,products:pairs.map(([stone,item])=>({item,stone,available:true}))});
// 台帳の場面:空(今のまま)/在庫あり/古い(1日前)/読めない(404)/こわれている/案内の部品が読めない
const scenes=[["台帳が空(今の本番と同じ)",{}],["台帳に在庫あり",{stock:fresh}],["台帳が1日前",{stock:()=>({...fresh(),checkedAt:Date.now()-86400e3})}],
  ["台帳が読めない",{block:/shop-stock\.json/}],["台帳がこわれている",{stock:'{"version":1,'}],["shop-link.js が読めない",{block:/shop-link\.js/,stock:fresh}]];
let pass=0,fail=0;const ok=(label,cond,extra="")=>{cond?pass++:fail++;console.log((cond?"OK  ":"NG  ")+label+(cond?"":" "+extra))};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||"/usr/bin/google-chrome"});
 const open=async(opt={},w=393)=>{const p=await browser.newPage({viewport:{width:w,height:800},isMobile:true,hasTouch:true,serviceWorkers:"block"});p.errs=[];p.on("pageerror",e=>p.errs.push(e.message));
  await p.route("**/*",r=>{const u=new URL(r.request().url());if(u.origin!==host)return r.abort();const f=decodeURIComponent(u.pathname.slice(1))||"index.html";
   if(opt.block&&opt.block.test(f))return r.abort();
   if(f==="data/shop-stock.json"&&opt.stock!==undefined)return typeof opt.stock==="string"?r.fulfill({body:opt.stock,contentType:"application/json"}):r.fulfill({json:opt.stock()});
   const full=path.join(root,f);return fs.existsSync(full)&&fs.statSync(full).isFile()?r.fulfill({path:full}):r.fulfill({status:404,body:""})});return p};
 const girl=async(p,n)=>{await p.goto(host+"/index.html#/girl/"+n);await p.waitForSelector("section.card.shop");await p.waitForTimeout(300);
  return p.evaluate(item=>{const s=document.querySelector("section.card.shop"),a=[...s.querySelectorAll("a")];
   return {buy:a.filter(x=>x.href.startsWith("https://kojigen.base.shop/items/"+item+"?")&&x.textContent.includes("この子の石のブレスレットを見る")).length,
    shopLinks:a.filter(x=>x.href.includes("kojigen.base.shop")).length,line:a.filter(x=>/line\.me|lin\.ee/.test(x.href)).length,
    text:s.innerText.includes("高次元SHOPで買えます")&&s.innerText.includes("オーダーメイドで相談できます")}},SHOP[n])};
 try{
 // 1 今ある購入ボタン8件:どの場面でも残る(1人につき購入リンクはちょうど1つ・説明2行・LINEのボタン)
 for(const [name,opt] of scenes){const p=await open(opt);let kept=0;const bad=[];
  for(const n of Object.keys(SHOP)){const g=await girl(p,n);if(g.buy===1&&g.shopLinks===1&&g.line>=1&&g.text)kept++;else bad.push(n+JSON.stringify(g))}
  ok(`${name}:購入ボタンが残る人数 ${kept}/8・エラー ${p.errs.length}`,kept===8&&p.errs.length===0,bad.join(" ")+JSON.stringify(p.errs));await p.close()}
 // 2 在庫の案内は石のページに足すだけ:在庫ありの時だけ6つの石に出て、行き先はその商品。空・古い・読めない時は出ない(枠の高さ0)
 for(const [name,opt,want] of [["台帳に在庫あり",{stock:fresh},6],["台帳が空(今の本番と同じ)",{},0],["台帳が1日前",{stock:()=>({...fresh(),checkedAt:Date.now()-86400e3})},0],["台帳が読めない",{block:/shop-stock\.json/},0]]){
  const p=await open(opt);let shown=0,right=0,gap=0;
  for(const [stone,item] of pairs){await p.goto(host+"/index.html#/stone/"+encodeURIComponent(stone));await p.waitForSelector(".grid2");await p.waitForTimeout(350);
   const s=await p.evaluate(()=>{const e=document.querySelector(".stock-link");return {href:[...(e?.querySelectorAll("a")||[])].map(a=>a.href),h:e?e.getBoundingClientRect().height:-1,cards:document.querySelectorAll(".grid2 > *").length}});
   if(s.href.length)shown++;if(s.href.length===1&&s.href[0]==="https://kojigen.base.shop/items/"+item)right++;if(!s.href.length&&s.h>0)gap++;if(!s.cards)gap++}
  ok(`石のページ・${name}:案内が出た石 ${shown}/6(正しい行き先 ${right})`,shown===want&&right===want&&gap===0&&p.errs.length===0,JSON.stringify(p.errs));await p.close()}
 // 3 幅320・393、文字1.5倍で、人のページ(購入ボタン)と石のページ(案内)が横にはみ出さない
 for(const w of [320,393]){const p=await open({stock:fresh},w);let over=0,seen=0;
  for(const h of ["girl/43","girl/168","stone/"+encodeURIComponent("オニキス"),"stone/"+encodeURIComponent("淡水パール")]){await p.goto(host+"/index.html#/"+h);await p.waitForTimeout(400);
   await p.evaluate(()=>{const m=new Map();for(const e of document.querySelectorAll("body *"))m.set(e,parseFloat(getComputedStyle(e).fontSize));for(const [e,s] of m)e.style.fontSize=s*1.5+"px"});
   const r=await p.evaluate(()=>({o:document.documentElement.scrollWidth-innerWidth,a:[...document.querySelectorAll('section.card.shop a[href*="kojigen"],.stock-link a')].filter(x=>x.getBoundingClientRect().right>innerWidth+1).length,n:document.querySelectorAll('section.card.shop a[href*="kojigen"],.stock-link a').length}));
   if(r.o>0||r.a>0)over++;if(r.n>0)seen++}
  ok(`幅${w}・文字1.5倍:4ページとも購入の入口が見え、横はみ出し無し`,over===0&&seen===4,`はみ出し${over} 見えた${seen}`);await p.close()}
 }finally{await browser.close()}
 console.log(`\n合格 ${pass} / ${pass+fail}`);process.exitCode=fail?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
