(()=>{
"use strict";
// ストアを開けない時も、今読んでいるページと診断結果を保つ。
document.addEventListener("click", e => {
  const a = e.target.closest?.("[data-talkbtn],[data-applink],[data-playlink]");
  if (!a || navigator.onLine !== false) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  const box = a.parentElement;
  if (box.querySelector("[data-talk-offline]")) return;
  const note = document.createElement("p");
  note.dataset.talkOffline = "";
  note.setAttribute("role","status");
  box.append(note);
  note.textContent = "電波が届いていません。通信が戻ってから、もう一度お試しください。";
  window.addEventListener("online", () => note.remove(), {once:true});
}, true);

const C = window.CHARS || [];
const IMG = window.IMAGES || {};
const BY = new Map(C.map(c=>[c.n,c]));
const LINE_ADD = "https://lin.ee/zapyKLV";
const LINE_ID = "@425vvwoh";
const lineOrder = (stones, who) => `https://line.me/R/oaMessage/${encodeURIComponent(LINE_ID)}/?${encodeURIComponent(`【いしけん！ブレスレットの相談】\n${who? who+"\n":""}使いたい石：${stones.join("・")}\nこの石でブレスレットを作りたいです。`)}`;
const lineHello = () => `https://line.me/R/oaMessage/${encodeURIComponent(LINE_ID)}/?${encodeURIComponent("いしけん")}`;
const SITE = "https://nigihayahi03.com/ishiken369/";
const lineBtns = (stones, who, label="LINEでブレスレットを相談・注文") => `<a class="btn line" href="${lineOrder(stones, who)}" target="_blank" rel="noopener">${label} ›</a>`;
const INSTA = "https://www.instagram.com/ishiken369/";
const INSTA_ON = false; // Instagram の運用が始まったら true に
const app = document.getElementById("app");

/* ---------- 色・言い伝え ---------- */
const COLOR = {"緑":"#79c99a","茶":"#b88a5a","ピンク":"#f4a5c4","赤":"#df5f6c","黒":"#4b4a59","白":"#efeaf6","青":"#4f6fd8","黄":"#f1cf55","透明":"#dcebf7","水色":"#86d0e8","虹":"#c9a7f0","紫":"#a07ae0","橙":"#f2a057","金銀":"#d4bf78"};
const COLOR_ORDER = ["透明","白","ピンク","赤","橙","黄","緑","水色","青","紫","茶","黒","金銀","虹"];
const WISH = {
  "恋愛":   {c:["ピンク","赤"], t:"やさしい気持ちや人とのご縁を育てる石として、昔から大切にされてきたと言われています。"},
  "仕事・勉強":{c:["黄","青","金銀"], t:"集中力や前に進む力を後押しする石として、身につける人が多いと言われています。"},
  "金運":   {c:["黄","金銀","緑"], t:"豊かさや実りを呼ぶ色の石として、お財布のそばに置かれてきたと言われています。"},
  "癒やし": {c:["水色","緑","紫"], t:"心を落ち着かせ、ほっとする時間をくれる石と言われています。"},
  "お守り": {c:["黒","茶","透明","白"], t:"身をまもるお守りの石として、旅や新しい場所へ持っていく人がいると言われています。"},
  "直感":   {c:["紫","青","虹"], t:"ひらめきや自分らしさに気づかせてくれる石と言われています。"},
  "元気":   {c:["赤","橙","黄"], t:"太陽のような明るさで、やる気を引き出してくれる石と言われています。"}
};
const wishesOf = c => Object.keys(WISH).filter(w=>WISH[w].c.includes(c.color));
const isArtificial = c => /人工/.test(c.group||"");
const colorOf = c => COLOR[c.color] || "#c9b2ff";

/* ---------- 保存(推しベスト5) ---------- */
const store = {
  get(){ try{ const v = JSON.parse(localStorage.getItem("ishiken_oshi")||"[]"); return Array.isArray(v)? v.filter(n=>BY.has(n)).slice(0,5):[]; }catch(e){ return mem; } },
  set(v){ mem = v; try{ localStorage.setItem("ishiken_oshi", JSON.stringify(v)); }catch(e){} }
};
let mem = [];
let pickMem = null;
function getPick(v){
  let p = pickMem;
  if(!p){ try{ p = JSON.parse(localStorage.getItem("ishiken_pick")||"null"); }catch(e){} }
  p = Array.isArray(p) ? p.filter(n=>v.includes(n)).slice(0,3) : [];
  if(!p.length) p = v.slice(0,3);
  return p;
}
function setPick(p){ pickMem = p; try{ localStorage.setItem("ishiken_pick", JSON.stringify(p)); }catch(e){} }
function toggleOshi(n){
  const v = store.get(); const i = v.indexOf(n);
  if(i>=0){ v.splice(i,1); store.set(v); toast(`${BY.get(n).name}を推しから外しました`); return false; }
  if(v.length>=5){ toast("推しは5人までです。推しベスト5で入れ替えてください"); return true===false; }
  v.push(n); store.set(v); toast(`${BY.get(n).name}を推し${v.length}位に登録しました`); return true;
}

/* ---------- 小物 ---------- */
const clean = s => String(s||"").replace(/【[^】]*】/g,"").trim();
const esc = s => String(s??"").replace(/[&<>"']/g, m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const pad3 = n => String(n).padStart(3,"0");
function mainSrc(c){ const v = IMG[c.n]; return v ? (typeof v==="string"? v : v.main) : ""; }
function bustSrc(c){ const v = IMG[c.n]; return (v && v.bust) || mainSrc(c); }
function pic(c, cls="", full=false){
  const src = full ? mainSrc(c) : bustSrc(c);
  const style = `--c1:${colorOf(c)}55;--c2:${colorOf(c)}cc`;
  const ph = `<div class="ph"${src?' hidden':''}><i></i><b>${esc(c.name.slice(0,1))}</b></div>`;
  const im = src ? `<img src="${esc(src)}" alt="${esc(c.name)}（${esc(c.stone)}）" loading="lazy" decoding="async" onerror="if(!this.dataset.retried && this.src.endsWith('/187.webp')){this.dataset.retried=1;this.src+='?retry=1'}else{this.nextElementSibling.hidden=false;this.remove()}">` : "";
  return `<div class="pic ${cls}" style="${style}">${im}${ph}</div>`;
}
function heart(c){ const on = store.get().includes(c.n); return `<button class="heart${on?' on':''}" data-oshi="${c.n}" aria-label="${esc(c.name)}を推しに登録" aria-pressed="${on}"><i></i></button>`; }
function gcard(c){
  return `<div class="gcard-wrap" style="position:relative"><a class="gcard" href="#/girl/${c.n}">${pic(c)}<span class="no">No.${pad3(c.n)}</span><div class="meta"><b>${esc(c.name)}</b><span>${esc(c.stone)}</span></div></a>${heart(c)}</div>`;
}
function toast(msg){ const t=document.getElementById("toast"); t.textContent=msg; t.classList.add("show"); clearTimeout(toast.t); toast.t=setTimeout(()=>t.classList.remove("show"),2200); }
function hash(s){ let h=2166136261; for(const ch of s){ h^=ch.codePointAt(0); h=Math.imul(h,16777619); } return h>>>0; }
const todayKey = (d=new Date()) => `${d.getMonth()+1}月${d.getDate()}日`;
function byDate(key){ return C.filter(c=>c.date===key); }
function greeting(c){
  const list = [
    `おはよう！今日は${c.date}、わたしの誕生日だよ。${c.stone}みたいに、きらっといい一日にしようね。`,
    `おはようございます。${c.stone}担当の${c.name}です。今日もいっしょにがんばろうね。`,
    `おはよう！部室で待ってるね。今日のラッキーカラーは${c.color||"きらきら"}かも？`
  ];
  return list[hash(c.name+todayKey())%list.length];
}
function friendsOf(c){
  const same = C.filter(x=>x.n!==c.n && x.group===c.group);
  same.sort((a,b)=>Math.abs(a.n-c.n)-Math.abs(b.n-c.n));
  const f = same.slice(0,4);
  if(f.length<3){ for(const n of [1,2,3,4,5,6]) if(n!==c.n && !f.find(x=>x.n===n) && f.length<4) f.push(BY.get(n)); }
  return f;
}
function bracelet(cols){
  const beads = 14; let html="";
  for(let i=0;i<beads;i++){
    const a = i/beads*Math.PI*2, x = 50+40*Math.cos(a), y = 50+34*Math.sin(a);
    const col = cols[i%cols.length];
    html += `<span style="left:calc(${x}% - 12px);top:calc(${y}% - 12px);background:radial-gradient(circle at 35% 30%,#fff,${col} 55%,${col})"></span>`;
  }
  return `<div class="bracelet" aria-hidden="true">${html}</div>`;
}

/* ---------- 毎朝のおはよう(カレンダー) ---------- */
function ohayoTime(){ try{ return localStorage.getItem("ishiken_ohayo") || "07:30"; }catch(e){ return "07:30"; } }
function makeIcs(hhmm){
  const [h,m] = hhmm.split(":").map(Number);
  // Asia/Tokyo の壁時計で翌日を選ぶ。端末のタイムゾーンや夏時間に依存させない。
  const start = new Date(Date.now() + 9 * 60 * 60 * 1000);
  start.setUTCDate(start.getUTCDate() + 1);
  start.setUTCHours(h, m, 0, 0);
  const end = new Date(start.getTime() + 5 * 60 * 1000);
  const localStamp = date => date.toISOString().slice(0, 19).replace(/[-:]/g, "");
  const url = location.origin + location.pathname + "#/today";
  const stamp = new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"");
  return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//ishiken369//ohayo//JA","CALSCALE:GREGORIAN","BEGIN:VTIMEZONE","TZID:Asia/Tokyo","BEGIN:STANDARD","DTSTART:19700101T000000","TZOFFSETFROM:+0900","TZOFFSETTO:+0900","TZNAME:JST","END:STANDARD","END:VTIMEZONE","BEGIN:VEVENT",
    `UID:ishiken-ohayo-${Date.now()}@motonory-a.github.io`,`DTSTAMP:${stamp}`,
    `DTSTART;TZID=Asia/Tokyo:${localStamp(start)}`,`DTEND;TZID=Asia/Tokyo:${localStamp(end)}`,"RRULE:FREQ=DAILY",
    "SUMMARY:いしけん！今日の誕生日の子から「おはよう」",
    `DESCRIPTION:今日の誕生日の子に会いに行こう\\n${url}`,`URL:${url}`,
    "BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:いしけん！おはよう","TRIGGER:PT0M","END:VALARM",
    "END:VEVENT","END:VCALENDAR"].join("\r\n");
}
function addOhayo(){
  const el = document.getElementById("ohayoTime"); const v = (el && el.value) || "07:30";
  try{ localStorage.setItem("ishiken_ohayo", v); }catch(e){}
  const blob = new Blob([makeIcs(v)], {type:"text/calendar;charset=utf-8"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "ishiken-ohayo.ics";
  document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  toast(`日本時間の明日から、毎日${v}の予定を作りました。カレンダーに追加してください`);
}

/* ---------- ホーム画面に追加(アプリのように使う) ---------- */
let installEvt = null;
function isStandalone(){ try{ return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; }catch(e){ return false; } }
function isIOS(){ return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1); }
function isAndroid(){ return /android/i.test(navigator.userAgent); }
const PLAY_URL = "https://play.google.com/store/apps/details?id=jp.co.ryuride.ishikentalk";
const APPSTORE_URL = "https://apps.apple.com/jp/app/id6848507377";
function talkLinks(){ // アプリの案内。iPhoneはApp Store、AndroidはGoogle Play、パソコンは両方
  const ap = `<a class="btn pri" href="${APPSTORE_URL}" target="_blank" rel="noopener" data-applink="1">App Storeで見る</a>`, gp = `<a class="btn pri" href="${PLAY_URL}" target="_blank" rel="noopener" data-playlink="1">Google Playで見る</a>`;
  return isIOS() ? ap : isAndroid() ? gp : ap + gp;
}
// 見本とホームで、ストアへ進む前の案内をそろえる。
function talkConditions(){
  return `<div data-talk-conditions>
    <p>アプリは13歳以上が対象です。18歳未満の方は、利用前と購入前に保護者の同意が必要です。</p>
    <p>会話と声の利用には、AIへの送信に同意が必要です。無料では推し1人と文字で話せます。1日の回数には上限があります。</p>
    <p>アプリ内購入は任意です。月額の部員パスと特別部員は自動更新です。会員は文字や声の回数を追加購入できます。</p>
  </div>`;
}
// 同じ利用条件とストアをホームと図鑑で共有。見本の選択内容は引き継がない。
function voiceHistory(){
  return `<p>キャラクターの声は会員特典です。無料でもログインボーナスの分は聞けます。</p>
      <p>アプリの会話履歴は端末に残ります。話したことの要約は「思い出メモ」としてサーバーに最大90日保存されます。図鑑の会話見本のやりとりは保存しません。</p>`;
}
function profileTalk(){
  return `<div data-talk-guide>
    <strong>いしけん！トーク（13歳以上）</strong><br>無料で推し1人と文字で話せます。
    <details><summary>くわしく</summary>
      ${talkConditions()}
      <b>声と履歴について</b>
      ${voiceHistory()}
    </details>
    <div class="row-btns">${talkLinks()}</div>
  </div>`;
}
function talkGuide(title="いしけん！トークで推しと話そう"){
  return `<div data-talk-guide>
    <h2 class="sec-t" style="margin-top:0">${title}</h2>
    ${talkConditions()}
    <details><summary>声と履歴について</summary>
      ${voiceHistory()}
    </details>
    <div class="row-btns">${talkLinks()}</div>
  </div>`;
}
// 診断結果からアプリへ進むボタン。1つだけ出す。
// iPhoneはApp Store、AndroidはGoogle Play、それ以外は図鑑のページ（両方のストアと利用条件がある）へ。
// トーク1.2の年齢確認に合わせて表示。入口を止めるときは false。
const QUIZ_TALK_ON = true;
function quizTalk(c){
  if(!QUIZ_TALK_ON) return "";
  const store = isIOS() ? "app_store" : isAndroid() ? "google_play" : "zukan_page";
  const href = store==="app_store" ? APPSTORE_URL : store==="google_play" ? PLAY_URL : `zukan/${pad3(c.n)}/#talk`;
  return `<section class="card pad install-card qr-talk" data-talk-guide aria-label="${esc(c.name)}とアプリで話す">
    <strong>いしけん！トーク（13歳以上）</strong><br>アプリで${esc(c.name)}を推しに選ぶと、文字で話せます。無料で話せるのは推し1人です。
    <details><summary>くわしく</summary>
      ${talkConditions()}
      <b>声と履歴について</b>
      ${voiceHistory()}
    </details>
    <div class="row-btns"><a class="btn pri wide" href="${href}"${store==="zukan_page"?"":' target="_blank" rel="noopener"'} data-talkbtn="${store}">この子と話す ›</a></div>
  </section>`;
}
function talkCard(){
  return `<section class="card pad install-card">${talkGuide()}</section>`;
}
function installCard(){
  if(isAndroid()) return talkCard();
  if(isStandalone()) return talkCard();
  const btn = installEvt ? `<button class="btn pri" id="installBtn">ホーム画面に追加する</button>` : "";
  const how = isIOS()
    ? `<ol class="install-how"><li>Safariの下にある <b>共有ボタン</b>（四角から矢印が出ているマーク）を押す</li><li><b>「ホーム画面に追加」</b>を選ぶ</li><li>右上の<b>「追加」</b>を押す</li></ol>`
    : (installEvt ? "" : `<ol class="install-how"><li>ブラウザのメニュー（︙）を開く</li><li><b>「ホーム画面に追加」</b>または<b>「アプリをインストール」</b>を選ぶ</li></ol>`);
  return talkCard() + `<section class="card pad install-card"><h2 class="sec-t" style="margin-top:0">いしけん！をホーム画面に置く</h2>
    <p class="muted" style="margin:0 0 8px">ホーム画面にアイコンを置くと、ワンタップで部室に来られます。推しベスト5もそのまま残ります。</p>${btn}${how}</section>`;
}
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; if(typeof rerender==="function" && (location.hash===""||location.hash==="#/")) rerender(); });
window.addEventListener("appinstalled", () => { installEvt = null; try{ gtag("event","app_installed"); }catch(e){} toast("ホーム画面に追加しました"); });
document.addEventListener("click", e => {
  const link=e.target.closest?.("[data-playlink],[data-applink]");
  if(!link)return;
  const source=link.closest("[data-sample]")?"sample":link.closest("[data-member-talk]")?"profile":"home";
  try{
    gtag("event",link.hasAttribute("data-playlink")?"play_store_click":"app_store_click",{
      talk_entry:source, page_location:"https://nigihayahi03.com/ishiken369/",
      page_title:"いしけん！", page_referrer:""
    });
  }catch(err){}
});
// 「この子と話す」が押された回数。送るのは決まった言葉だけ（診断の答え・誕生日・部員の番号は送らない）。
document.addEventListener("click", e => {
  const b=e.target.closest?.("[data-talkbtn]");
  if(!b)return;
  const store=["app_store","google_play","zukan_page"].find(x=>x===b.dataset.talkbtn);
  if(!store)return;
  try{
    gtag("event","talk_button_click",{
      talk_entry:"quiz_result", talk_store:store, page_location:"https://nigihayahi03.com/ishiken369/",
      page_title:"いしけん！", page_referrer:""
    });
  }catch(err){}
});
if("serviceWorker" in navigator){ window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(()=>{}); }); }
try{ if(isStandalone()) gtag("event","open_from_homescreen"); }catch(e){}

function lineCard(){
  return `<p class="line-soft">いしけん！の新しいお知らせは、運営の<a href="${LINE_ADD}" target="_blank" rel="noopener">公式LINE</a>でもお届けしています。</p>`;
}
function shareCard(){
  return `<section class="card pad share-card"><b>このサイトを友だちに紹介する</b><p class="muted" style="margin:2px 0 8px">推しがかぶるか、くらべてみよう。</p>
    <div class="row-btns"><a class="btn line" href="https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(SITE)}" target="_blank" rel="noopener">LINEで送る</a><a class="btn sm" href="https://x.com/intent/post?text=${encodeURIComponent("天然石が女の子になった369人の部員から推しを探せる「いしけん！」")}&url=${encodeURIComponent(SITE)}" target="_blank" rel="noopener">Xで紹介</a><button class="btn sm" data-sharesite="1">ほかの方法・リンクをコピー</button></div></section>`;
}

/* ---------- 画面 ---------- */
function birthdayCard(day=todayKey()){
  const t = byDate(day);
  const c = t[0] || BY.get(1);
  return `
  <section class="card today" data-day="${day}" aria-label="今日の誕生日の子">
    <div class="today-in">
      <a href="#/girl/${c.n}">${pic(c)}</a>
      <div class="today-tx">
        <span class="today-tag">${t.length? "今日の誕生日の子":"今日の部員"}</span>
        <h2>${esc(c.name)}</h2>
        <div class="stone">${esc(c.stone)}</div>
        <div class="bubble">${esc(greeting(c))}</div>
        ${t.length>1? `<p class="muted">今日はほかに ${t.slice(1).map(x=>`<a href="#/girl/${x.n}">${esc(x.name)}</a>`).join("・")} も誕生日</p>`:""}
      </div>
    </div>
  </section>
`;
}

// 端末の次の午前0時。休止中にタイマーが止まった場合は復帰時にも照合する。
let birthdayTimer;
const CAL = {manual:false};
function calendarDay(now){
  if(!CAL.manual){ CAL.m=now.getMonth()+1; CAL.d=now.getDate(); }
}
function refreshBirthday(){
  clearTimeout(birthdayTimer);
  const now = new Date(), day = todayKey(now);
  const card = document.querySelector("section.today");
  if(card && card.dataset.day !== day) card.outerHTML = birthdayCard(day);
  const days = document.querySelector(".days[data-local-day]");
  if(days && days.dataset.localDay!==day){
    if(CAL.manual){
      days.dataset.localDay=day;
      days.querySelectorAll("[data-cd]").forEach(b=>
        b.classList.toggle("today", CAL.m===now.getMonth()+1 && +b.dataset.cd===now.getDate()));
    }else{
      const focus=document.activeElement;
      const keep=focus.matches("[data-cd],[data-cm]") && (focus.dataset.cd?"cd":"cm");
      rerender();
      if(keep) document.querySelector('[data-'+keep+'="'+focus.dataset[keep]+'"]')?.focus({preventScroll:true});
    }
  }
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate()+1);
  birthdayTimer = setTimeout(refreshBirthday, tomorrow-now+50);
}
window.addEventListener("pageshow", refreshBirthday);
window.addEventListener("focus", refreshBirthday);
document.addEventListener("visibilitychange", () => {
  if(!document.hidden) refreshBirthday();
});
refreshBirthday();

function vHome(){
  const best = store.get();
  let row = "";
  for(let i=0;i<5;i++){
    const b = best[i] && BY.get(best[i]);
    row += b ? `<a href="#/girl/${b.n}"><span class="rank">${i+1}位</span>${pic(b)}${esc(b.name)}</a>`
             : `<a class="empty" href="#/girls"><span class="rank">${i+1}位</span><div class="pic"><div class="ph"><b>＋</b></div></div>さがす</a>`;
  }
  return `
  <h1 class="top-logo"><img src="img/logo.webp" srcset="img/logo-792.webp 792w, img/logo.webp 1200w" sizes="(max-width:396px) 100vw, 600px" alt="いしけん！〜天然石研究部〜" width="1200" height="400"></h1>
  <section class="hero369" aria-label="369人の部員">
    <div class="sparkles" aria-hidden="true">${"<i></i>".repeat(14)}</div>
    ${marqRows()}
    <div class="h-center${IMG.group?" has-group":""}">
      ${IMG.group? `<a href="${IMG.group}" data-groupzoom="1"><img class="group" src="${IMG.group}" srcset="img/group-600.webp 600w, ${IMG.group} 1000w" sizes="(max-width:450px) 66vw, 500px" alt="いしけん！主要メンバーの集合絵"></a>`:`<div class="h-copy"><span class="h-count" data-count="369">0</span><span class="h-unit">人の部員が</span><span class="h-line">あなたの推しを<br>待っています</span></div>`}
    </div>
  </section>
  <p class="h-hint">✦ 流れていく部員の中から、気になる子をタップ ✦</p>
  ${IMG.group? `<p class="h-sub"><b data-count="369">369</b>人の部員が、あなたの推しを待っています</p>`:""}
  <div class="h-cta"><a class="btn pri" href="#/quiz">3分で推し診断 ›</a><a class="btn" href="#/girls">369人を見る</a></div>
  ${birthdayCard()}
  <div class="entries">
    <a class="entry e-girls" href="#/girls"><span class="eic"><i class="ic ic-girls"></i></span><span>女の子から探す<small>369人の中からビビッとくる子を</small></span></a>
    <a class="entry e-stones" href="#/stones"><span class="eic"><i class="ic ic-gem"></i></span><span>石から探す<small>好きな色・願い事から</small></span></a>
    <a class="entry e-quiz" href="#/quiz"><span class="eic"><i class="ic ic-q"></i></span><span>質問から探す<small>8つの質問であなたのタイプと推し石がわかる</small></span></a>
  </div>
  <h2 class="sec-t">あなたの推しベスト5</h2>
  <div class="card best-row">${row}</div>
  <section class="card pad ohayo">
    <h2 class="sec-t" style="margin-top:0">好きな時間に「おはよう」を受け取る</h2>
    <p class="muted" style="margin:0 0 8px">日本時間の明日から、毎日この時刻に5分間の予定を入れます。通知を押すと、その日の誕生日の子に会えます。</p>
    <div class="ohayo-row"><label>毎朝 <input type="time" id="ohayoTime" value="${esc(ohayoTime())}" step="300"></label><button class="btn pri" id="ohayoAdd">カレンダーに入れる</button></div>
  </section>
  ${installCard()}
  ${lineCard()}
  ${shareCard()}
  ${INSTA_ON?`<a class="card insta" href="${INSTA}" target="_blank" rel="noopener"><span class="ig"></span><span><b>毎朝7:30に「おはよう」が届く</b><br><span class="muted">Instagram @ishiken369 で部員たちの日常を配信中</span></span></a>`:""}`;
}

const LS = {q:"", grade:"", color:"", group:"", sort:"no", shown:40};
function vGirls(){
  const groups = [...new Set(C.map(c=>c.group))];
  const grades = ["1年","2年","3年"];
  const chip = (k,v,label=v) => `<button class="chip${LS[k]===v?' on':''}" data-f="${k}" data-v="${esc(v)}">${esc(label)}</button>`;
  return `
  <h1 class="ribbon">女の子から探す</h1>
  <label class="search"><span aria-hidden="true">🔍</span><input id="q" type="search" placeholder="名前・石の名前で検索（例：スイ、ラピスラズリ）" value="${esc(LS.q)}"></label>
  <div class="card filters">
    <div class="lbl">学年</div><div class="chips">${chip("grade","","すべて")}${grades.map(g=>chip("grade",g)).join("")}</div>
    <div class="lbl">石の色</div><div class="chips">${chip("color","","すべて")}${COLOR_ORDER.map(g=>chip("color",g)).join("")}</div>
    <div class="lbl">石の仲間</div><div class="chips">${chip("group","","すべて")}${groups.map(g=>chip("group",g)).join("")}</div>
  </div>
  <div id="list"></div>`;
}
function renderList(){
  const q = LS.q.trim();
  let r = C.filter(c => (!q || c.name.includes(q) || c.stone.includes(q)) && (!LS.grade || c.grade===LS.grade) && (!LS.color || c.color===LS.color) && (!LS.group || c.group===LS.group));
  if(LS.sort==="kana") r = [...r].sort((a,b)=>a.name.localeCompare(b.name,"ja"));
  if(LS.sort==="date") r = [...r].sort((a,b)=>dateNum(a)-dateNum(b));
  const el = document.getElementById("list"); if(!el) return;
  el.innerHTML = `
    <div class="count-row"><span>全 <b>${r.length}</b> 人</span>
      <select id="sort" aria-label="並べ替え"><option value="no"${LS.sort==="no"?" selected":""}>番号順</option><option value="kana"${LS.sort==="kana"?" selected":""}>あいうえお順</option><option value="date"${LS.sort==="date"?" selected":""}>誕生日順</option></select></div>
    ${r.length? `<div class="grid2">${r.slice(0,LS.shown).map(gcard).join("")}</div>`:`<p class="center muted">見つかりませんでした。条件を変えてみてね。</p>`}
    ${r.length>LS.shown? `<div class="center"><button class="btn more" id="more">もっと見る（あと${r.length-LS.shown}人）</button></div>`:""}`;
}
function dateNum(c){ const m=(c.date||"").match(/(\d+)月(\d+)日/); return m? +m[1]*100+ +m[2] : 9999; }

// 図鑑だけの一往復。選んだ内容はこのカードだけに表示する。
const samples = new Map([
  [1, [
    ["透明な石、何色と合わせる？", "わたし、今日は青！　でも白い糸を通したらどう見えるかも気になるな。"],
    ["いま何してるの？", "窓ぎわで水晶をくるくる回してたの。机に落ちる光まで動くんだよ。"]
  ]],
  [2, [
    ["紫に合う色は？", "……銀色かな。紫の隣に、ひとつだけ置いてみたい。"],
    ["いま何してるの？", "部活のしおりを作ってるの。……押し花を入れる場所、ここでいいと思う？"]
  ]],
  [3, [
    ["ピンクの石で何を作る？", "おそろいのしおり！　ねえ、ひもを結ぶとこだけ、ちょっと手伝ってくれる？"],
    ["いま何してるの？", "みんなの分のお茶をいれてたの。あっ、自分のカップ忘れちゃった！"]
  ]],
  [4, [
    ["金色の線、動いた？", "見えた？　石を傾けるとスッと走るんだ。よし、次は反対から！"],
    ["いま何してるの？", "石を立てるのに挑戦中！　もう八回倒れたけど、次こそいける！"]
  ]],
  [5, [
    ["金色の針をきれいに撮るには？", "光を横から当ててみて。ふふ、この一枚のために窓辺で三十枚も撮ったの。"],
    ["いま何してるの？", "展示のリボンを結んでるの。左右ぴったりでしょ？　……五回目でやっとね。"]
  ]],
  [6, [
    ["青い石の金色の点は何？", "黄鉄鉱という鉱物よ。この三つをつないで、二人だけの星座に名前をつけない？"],
    ["いま何してるの？", "ルーペで石の模様を描き写してるの。ほら、この白いところ、雲みたいでしょう？"]
  ]]
]);
function sampleCard(c){
  if(!samples.has(c.n)) return `<section class="card pad install-card" data-member-talk>
    ${profileTalk()}
  </section>`;
  return `<section class="card pad install-card" data-member-talk data-sample="${c.n}" aria-label="${esc(c.name)}との会話の見本">
    <button class="btn wide" data-trial="open" aria-controls="trial" aria-expanded="false">会話の見本を試す</button>
    <div id="trial" hidden>
      <p>会話の見本です。選んだ言葉に、用意した返事が出ます。アプリではAIが返事を作ります。</p>
      <div data-turn></div>
      <button class="btn wide" data-trial="close">図鑑へ戻る</button>
    </div>
  </section>`;
}
function showSample(button){
  const card=button.closest("[data-sample]");
  const c=BY.get(+card.dataset.sample), lines=samples.get(c.n);
  const open=card.querySelector('[data-trial="open"]'), panel=card.querySelector("#trial");
  const turn=card.querySelector("[data-turn]");
  const action=button.dataset.trial;
  const close=action==="close" || (button===open && !panel.hidden);
  open.setAttribute("aria-expanded", String(!close));
  panel.hidden=close;
  if(close){
    turn.replaceChildren();
    open.focus();
    open.scrollIntoView({block:"center"});
    return;
  }
  const pair=lines[Number(action)];
  turn.innerHTML=pair ? `
    <p>あなた「${esc(pair[0])}」</p>
    <div class="card res" tabindex="-1">${pic(c)}
      <div class="res-tx"><b>${esc(c.name)}</b><div class="bubble">${esc(pair[1])}</div></div>
    </div>
    ${profileTalk()}
    <button class="btn wide" data-trial="again">もうひとつ試す</button>` : `
    <h2 class="sec-t" tabindex="-1">${esc(c.name)}に何を聞く？</h2>
    <div class="opts">${lines.map(([q],i)=>`<button class="opt" data-trial="${i}">${esc(q)}</button>`).join("")}</div>`;
  turn.querySelector("[tabindex]").focus({preventScroll:true});
  // 固定欄の高さは文字サイズで変わる。質問と答えの先頭を欄の下にそろえる。
  requestAnimationFrame(()=>{
    if(!panel.isConnected || panel.hidden) return;
    const top=document.querySelector(".hd").getBoundingClientRect().bottom;
    scrollBy({top:(pair ? turn : panel).getBoundingClientRect().top-top-10,behavior:"instant"});
  });
}

function vGirl(n){
  const c = BY.get(n); if(!c) return vNotFound();
  const v = IMG[c.n]; const scenes = (v && typeof v==="object" && v.scenes) || [];
  const fr = friendsOf(c);
  const on = store.get().includes(c.n);
  const prof = [["学年",c.grade],["身長",c.height],["誕生日",c.date],["部活の役割",c.role],["見た目",c.look],["小物",c.acc]].filter(x=>x[1]);
  const w = wishesOf(c);
  return `
  <a class="back" href="#/girls">‹ 一覧へ</a>
  <section class="card hero2">
    ${v&&v.face? `<div class="face-top"><img src="${esc(v.face)}" alt="${esc(c.name)}の顔アップ" decoding="async" fetchpriority="high"></div>`:""}
    <div class="hero2-pics">
      <div class="hp-bust">${pic(c)}</div>
      ${IMG[c.n]&&IMG[c.n].bust? `<a class="hp-full" href="${esc(mainSrc(c))}" data-scenezoom="1" aria-label="${esc(c.name)}の全身を大きく見る">${pic(c,"",true)}</a>`:""}
    </div>
    <div class="hero-tx">
      <span class="kana">No.${pad3(c.n)}</span>
      <h1>${esc(c.name)}</h1>
      <div class="stone">${esc(c.stone)}</div>
      <button class="btn pink" data-oshi-big="${c.n}" aria-pressed="${on}">${on? "♥ 推し登録ずみ":"♡ 推しに登録"}</button>
    </div>
  </section>
  ${scenes.length? `<h2 class="sec-t">${esc(c.name)}のいろんな顔</h2><div class="scenes">${scenes.map(s=>`<a class="scene" href="${esc(s)}" data-scenezoom="1"><img src="${esc(s)}" alt="${esc(c.name)}のイラスト" loading="lazy"></a>`).join("")}</div>`:""}
  ${sampleCard(c)}
  <h2 class="sec-t">プロフィール</h2>
  <div class="card pad"><dl class="prof">${prof.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}
    ${c.pers? `<dt>性格</dt><dd>${esc(c.pers)}</dd>`:""}${c.trig? `<dt>成長のきっかけ</dt><dd>${esc(c.trig)}</dd>`:""}</dl></div>
  ${c.hook && c.n>200? `<h2 class="sec-t">好きになるきっかけ</h2><div class="card pad">${esc(clean(c.hook))}</div>`:""}
  <h2 class="sec-t">担当の石</h2>
  <div class="card pad"><div class="stone-box">
    ${(()=>{ const ph = (window.STONEPH||{})[c.n]; return ph
      ? `<a class="stone-img has-ph" href="${esc(ph.src)}" data-scenezoom="1" aria-label="${esc(c.stone)}の写真を大きく見る"><img src="${esc(ph.src)}" alt="${esc(c.stone)}の写真" loading="lazy"></a>`
      : `<a class="stone-img" href="#/stone/${encodeURIComponent(c.stone)}" style="--sc:${colorOf(c)};background:linear-gradient(160deg,#fff,${colorOf(c)}44)" aria-label="${esc(c.stone)}のページへ"></a>`; })()}
    <div><h3>${esc(c.stone)}</h3>
      <p class="muted">色：${esc(c.color||"—")}　仲間：${esc(c.group)}</p>
      ${w.length? `<p><b>言い伝え</b>　${esc(WISH[w[0]].t)}</p>`:""}
    </div></div>
    ${(()=>{ const ph = (window.STONEPH||{})[c.n]; return ph? `<p class="ph-credit">写真：${esc(ph.by)}（<a href="${esc(ph.url)}" target="_blank" rel="noopener">${esc(ph.lic)}</a>・ウィキメディア・コモンズ）。写真は同じ種類の石の一例です</p>`:""; })()}
    ${isArtificial(c)? `<div class="note-art">この子の担当は、人の手でつくられた素材です（天然石ではありません）。</div>`:""}
  </div>
  ${(()=>{ const m = MG.filter(e=>e.c.includes(c.n)); return m.length? `<h2 class="sec-t">${esc(c.name)}が出てくる4コマ</h2><div class="mg-grid">${[...m].reverse().map(mgCard).join("")}</div>`:""; })()}
  <h2 class="sec-t">仲のいい子</h2>
  <div class="friends">${fr.map(f=>`<a href="#/girl/${f.n}">${pic(f)}${esc(f.name)}</a>`).join("")}</div>
  <section class="card shop" style="margin-top:16px">
    ${bracelet([colorOf(c),"#ffffff",colorOf(c),"#f3ece0"])}
    <div class="shop-tx"><h3>${esc(c.name)}の石でつくる<br>ブレスレット</h3>${window.SHOP&&SHOP[c.n]? `<p class="muted" style="margin:0 0 8px">${esc(c.stone)}のブレスレットは、高次元SHOPで買えます。</p><a class="btn" href="${shopUrl(c.n,"site")}" target="_blank" rel="noopener">この子の石のブレスレットを見る ›</a><p class="muted" style="margin:8px 0">石や大きさを変えたいときは、オーダーメイドで相談できます。</p>${lineBtns([c.stone], `推し：${c.name}（No.${pad3(c.n)}）`, "オーダーメイドで相談する")}` : `<p class="muted" style="margin:0 0 8px">${esc(c.stone)}を使ったオーダーメイド。LINEで気軽に相談できます。</p>${lineBtns([c.stone], `推し：${c.name}（No.${pad3(c.n)}）`, "オーダーメイドで相談する")}`}</div>
  </section>
  <p class="center"><button class="btn sm" data-share="${c.n}">この子をシェア</button></p>`;
}

/* 石から探す */
function stones(){
  const m = new Map();
  for(const c of C){ if(!m.has(c.stone)) m.set(c.stone, []); m.get(c.stone).push(c); }
  return [...m.entries()].map(([name,list])=>({name, list, color:list[0].color, rep:list[0]}));
}
// 鉱物名の漢字部分だけを読み替える。表示名・掲載順は変えない。
const stoneReading = {
  水晶:'すいしょう',北投石:'ほくとうせき',黒蝶真珠:'くろちょうしんじゅ',白蝶真珠:'しろちょうしんじゅ',
  赤:'あか',合成:'ごうせい',桜石:'さくらいし',菊花石:'きっかせき',姫川薬石:'ひめかわやくせき',
  糸魚川翡翠:'いといがわひすい',日本式双晶水晶:'にほんしきそうしょうすいしょう',佐渡赤玉石:'さどあかだまいし',
  神居古潭石:'かむいこたんせき',十和田石:'とわだいし',天眼石:'てんがんせき',隕石:'いんせき',
  白:'しろ',淡水:'たんすい',自然銅:'しぜんどう',自然銀:'しぜんぎん',化石:'かせき'
};
const kana = s=>s.normalize('NFKC').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
const reading = name=>kana(name).replace(/[一-龥]+/g,k=>stoneReading[k]||k);
let stoneBack = '';
const SS = {q:"", color:"", wish:"", month:""};
function vStones(){
  return `
  <h1 class="ribbon">石から探す</h1>
  <label class="search"><span aria-hidden="true">🔍</span><input aria-label="石の名前・読み（部員名は対象外）" id="sq" type="search" placeholder="石の名前で検索（例：水晶、アメジスト）" value="${esc(SS.q)}"></label>
  <div class="card filters">
    <div class="lbl">色で探す</div>
    <p>石の読みでも検索できます。スイなどの<a href="#/girls">部員名はこちら</a></p>
    <div class="colors">${COLOR_ORDER.map(k=>`<button class="cdot${SS.color===k?' on':''}" data-sc="${k}" title="${k}" aria-label="${k}" aria-pressed="${SS.color===k}" style="--dot:${k==="虹"?"conic-gradient(#f4a5c4,#f1cf55,#79c99a,#86d0e8,#a07ae0,#f4a5c4)":COLOR[k]}">${esc(k)}</button>`).join("")}</div>
    <div class="lbl">願い事で探す（言い伝え）</div>
    <div class="chips">${Object.keys(WISH).map(w=>`<button class="chip${SS.wish===w?' on':''}" data-sw="${w}">${w}</button>`).join("")}</div>
    <div class="lbl">誕生日の月で探す</div>
    <div class="chips">${Array.from({length:12},(_,i)=>`<button class="chip${SS.month==i+1?' on':''}" data-sm="${i+1}">${i+1}月</button>`).join("")}</div>
  </div>
  <div id="slist"></div>`;
}
function renderStones(){
  const q = SS.q.trim();
  let r = stones().filter(s => (!q || kana(s.name).includes(kana(q)) || reading(s.name).includes(kana(q))) && (!SS.color || s.color===SS.color) && (!SS.wish || WISH[SS.wish].c.includes(s.color)) && (!SS.month || s.list.some(c=>dateNum(c)>=SS.month*100 && dateNum(c)<SS.month*100+100)));
  const el = document.getElementById("slist"); if(!el) return;
  el.innerHTML = `<div class="count-row"><span>全 <b>${r.length}</b> 種類の石${SS.color?"・"+esc(SS.color):""}</span>${SS.q?`<button class="chip" id="clearQuery">検索語だけ消す</button>`:""}${(SS.q||SS.color||SS.wish||SS.month)?`<button class="chip" id="sclear">すべて解除</button>`:""}</div>
  ${r.length? `<div class="grid3">${r.map(s=>`<a class="scard" href="#/stone/${encodeURIComponent(s.name)}"><div class="stone-img" style="--sc:${colorOf(s.rep)};background:linear-gradient(160deg,#fff,${colorOf(s.rep)}55)"></div>${pic(s.rep,"face")}<b>${esc(s.name)}</b></a>`).join("")}</div>`:`<p class="center muted">見つかりませんでした。</p>`}`;
}
function vStone(name){
  const s = stones().find(x=>x.name===name); if(!s) return vNotFound();
  const c = s.rep; const w = wishesOf(c);
  return `
  <a class="back" href="#/stones">‹ 一覧へ</a>
  <h1 class="ribbon">石の詳細</h1>
  <section class="card pad"><div class="stone-box">
    <div class="stone-img" style="--sc:${colorOf(c)};background:linear-gradient(160deg,#fff,${colorOf(c)}55)"></div>
    <div><h2 style="font-size:24px">${esc(s.name)}</h2><p class="muted">色：${esc(c.color||"—")}<br>仲間：${esc(c.group)}</p></div></div>
    ${(()=>{const h=s.list.find(x=>x.n>200&&x.hook);return h? `<p><b>特徴</b>　${esc(clean(h.hook).split("。")[0])}。</p>`:"";})()}
    ${w.length? `<p><b>言い伝え</b>　${w.map(x=>esc(WISH[x].t)).slice(0,2).join("")}</p><p class="muted">願い事：${w.join("・")}</p>`:""}
    ${isArtificial(c)? `<div class="note-art">人の手でつくられた素材です（天然石ではありません）。</div>`:""}
  </section>
  <div class="stock-link" data-stock-stone="${esc(s.name)}"></div>
  <h2 class="sec-t">この石の担当の子</h2>
  <div class="grid2">${s.list.map(gcard).join("")}</div>
  <section class="card shop" style="margin-top:16px">${bracelet([colorOf(c),"#ffffff"])}
    <div class="shop-tx"><h3>${esc(s.name)}の<br>ブレスレット</h3>${lineBtns([s.name], "", "LINEで相談する")}</div></section>`;
}

/* 質問から探す */
const QUIZ_POOL = [
  {q:"休みの日はどう過ごしたい？", a:[["🏠","のんびりおうちで過ごしたい",["白","水色","ピンク"]],["🏙️","気になる街へおでかけしたい",["黄","橙","虹"]],["👭","友だちとにぎやかに遊びたい",["赤","橙","ピンク"]],["📖","好きなことをじっくり楽しみたい",["紫","青","茶"]]]},
  {q:"部室で好きな場所は？", a:[["🪟","光が入る窓ぎわ",["透明","白","水色"]],["🛠️","作業台の前",["茶","黒","金銀"]],["☕","みんなが集まる給湯スペース",["ピンク","橙","黄"]],["💎","ショーウインドーの前",["虹","紫","青"]]]},
  {q:"好きな季節は？", a:[["🌸","春",["ピンク","緑","白"]],["🌻","夏",["水色","黄","青"]],["🍁","秋",["茶","橙","赤"]],["❄️","冬",["白","透明","紫"]]]},
  {q:"友だちからよく言われるのは？", a:[["😊","いつも明るいね",["黄","橙","赤"]],["🌙","落ち着いてるね",["青","紫","黒"]],["🫶","やさしいね",["ピンク","緑","水色"]],["✨","不思議な雰囲気だね",["虹","紫","透明"]]]},
  {q:"もらってうれしいプレゼントは？", a:[["💐","花束",["ピンク","赤","白"]],["📚","本や文房具",["青","茶","緑"]],["🧁","甘いおやつ",["橙","黄","ピンク"]],["🔮","きらきらした小物",["透明","金銀","虹"]]]},
  {q:"今いちばん大切にしたいことは？", a:[["💗","人とのご縁",["ピンク","赤"]],["📈","目標に向かう力",["黄","金銀","青"]],["🌿","心のやすらぎ",["緑","水色","紫"]],["🛡️","自分らしさを守ること",["黒","茶","透明"]]]},
  {q:"放課後の寄り道先は？", a:[["🌊","海辺や川べり",["水色","青","白"]],["🌳","公園や森",["緑","茶"]],["🏮","商店街の夜市",["赤","橙","金銀"]],["🌌","星が見える丘",["紫","黒","虹"]]]},
  {q:"ブレスレットを作るなら？", a:[["🤍","透明感のあるシンプル系",["透明","白"]],["🌈","いろんな色のカラフル系",["虹","黄","ピンク"]],["🖤","シックで大人っぽい系",["黒","茶","金銀"]],["💜","深い色のミステリアス系",["紫","青","緑"]]]},
  {q:"寮の夕飯、うれしいメニューは？", a:[["🍛","みんなで食べるカレー",["橙","黄","赤"]],["🍲","ほっとするお鍋",["茶","白","緑"]],["🍝","おしゃれなパスタ",["ピンク","水色","金銀"]],["🍣","ちょっと特別なお寿司",["青","紫","黒"]]]},
  {q:"雨の日の過ごし方は？", a:[["🎧","音楽を聴いてゆっくり",["青","紫","水色"]],["🍪","お菓子を作る",["ピンク","黄","橙"]],["🧩","パズルやゲームに集中",["黒","茶","金銀"]],["☔","あえて散歩に出る",["透明","緑","虹"]]]},
  {q:"文化祭でやりたい係は？", a:[["🎤","ステージで目立つ係",["赤","金銀","虹"]],["🎨","飾りつけ・デザイン係",["紫","ピンク","虹"]],["🧮","お金や準備のまとめ役",["茶","青","黒"]],["🍡","お店で呼び込み係",["黄","橙","赤"]]]},
  {q:"夜、眠る前にすることは？", a:[["📱","友だちとメッセージ",["ピンク","黄","橙"]],["📔","日記を書く",["白","紫","茶"]],["🌙","窓から月を見る",["透明","水色","紫"]],["🛁","ゆっくりお風呂",["緑","白","水色"]]]},
  {q:"旅行に行くならどこ？", a:[["🏝️","南の島の海",["水色","青","黄"]],["⛩️","古いお寺や神社",["茶","紫","金銀"]],["🏔️","雪の山",["白","透明","青"]],["🎡","にぎやかなテーマパーク",["虹","赤","橙"]]]},
  {q:"好きな時間帯は？", a:[["🌅","朝日がのぼるころ",["橙","黄","白"]],["☀️","お昼の明るい時間",["黄","緑","水色"]],["🌇","夕焼けのころ",["赤","ピンク","橙"]],["🌃","静かな夜ふけ",["黒","紫","青"]]]},
  {q:"困っている友だちがいたら？", a:[["🤗","まずそばにいる",["ピンク","白","緑"]],["💡","解決の方法を一緒に考える",["青","金銀","茶"]],["😂","笑わせて元気づける",["黄","橙","虹"]],["🛡️","代わりに言い返してあげる",["赤","黒"]]]},
  {q:"飲みたいのは？", a:[["🍵","あったかい緑茶",["緑","茶"]],["🧋","タピオカミルクティー",["ピンク","茶","黄"]],["🥤","しゅわっとソーダ",["水色","透明","青"]],["☕","苦めのコーヒー",["黒","茶","紫"]]]},
  {q:"部屋に飾りたいのは？", a:[["🪴","観葉植物",["緑","茶"]],["🖼️","好きな絵や写真",["紫","虹","青"]],["🕯️","キャンドル",["橙","赤","金銀"]],["🔮","水晶のかたまり",["透明","白","紫"]]]},
  {q:"テストの前の日は？", a:[["📝","計画どおりコツコツ",["青","茶","金銀"]],["🔥","一夜漬けで全力",["赤","橙"]],["👯","友だちと教え合う",["黄","ピンク","緑"]],["😴","早く寝て運にまかせる",["水色","白","虹"]]]},
  {q:"好きな空の色は？", a:[["🩵","晴れた日の青空",["水色","青"]],["🩷","朝やけのピンク",["ピンク","橙"]],["💜","夕方のむらさき",["紫","虹"]],["🤍","雪雲の白",["白","透明"]]]},
  {q:"もし動物になれるなら？", a:[["🐱","気ままなねこ",["黒","紫","水色"]],["🐶","人なつっこいいぬ",["黄","橙","ピンク"]],["🦉","かしこいふくろう",["茶","青","金銀"]],["🐬","自由なイルカ",["水色","透明","青"]]]},
  {q:"買い物で迷ったら？", a:[["⚡","直感でえらぶ",["赤","橙","虹"]],["🔍","よく調べてから",["青","茶","黒"]],["👀","友だちに聞く",["ピンク","黄","白"]],["🌱","一度帰ってゆっくり考える",["緑","水色","紫"]]]},
  {q:"部活でいちばん好きな時間は？", a:[["🔬","石をじっくり観察する",["青","透明","紫"]],["💬","みんなとおしゃべり",["ピンク","黄","橙"]],["🧵","ブレスレットを作る",["茶","金銀","緑"]],["🗺️","石を探しに出かける",["赤","水色","虹"]]]},
  {q:"あこがれる人は？", a:[["👑","みんなを引っぱるリーダー",["赤","金銀","黄"]],["🕊️","おだやかでやさしい人",["白","緑","ピンク"]],["🎭","個性がきらりと光る人",["虹","紫","黒"]],["📐","何でもきちんとできる人",["青","茶","透明"]]]},
  {q:"休み時間によく行くのは？", a:[["🌳","中庭",["緑","水色"]],["📚","図書室",["青","紫","茶"]],["🛒","購買",["黄","橙","ピンク"]],["🏫","屋上",["透明","白","虹"]]]}
];
// 毎回ちがう質問に:用意した質問から8つを選び、答えの並びも入れかえる
const QUIZ_N = 8;
const shuffled = a => { const b = a.slice(); for(let i=b.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [b[i],b[j]]=[b[j],b[i]]; } return b; };
const pickQuiz = () => shuffled(QUIZ_POOL).slice(0, QUIZ_N).map(it => ({q:it.q, a:shuffled(it.a)}));
let QUIZ = pickQuiz();
let QS = {i:-1, ans:[], sex:"", bm:"", bd:""};
function vQuiz(){
  if(QS.i<0) return vQuizStart();
  if(QS.i>=QUIZ.length) return vQuizResult();
  const it = QUIZ[QS.i];
  return `
  <h1 class="ribbon">質問から探す</h1>
  <section class="card qwrap">
    <div class="progress">質問 ${QS.i+1}/${QUIZ.length}</div>
    <div class="bar"><i style="width:${(QS.i)/QUIZ.length*100}%"></i></div>
    <div class="card qbox">${esc(it.q)}</div>
    <div class="opts">${it.a.map((o,k)=>`<button class="opt" data-ans="${k}"><span class="oe" aria-hidden="true">${o[0]}</span>${esc(o[1])}</button>`).join("")}</div>
    <p class="center"><button class="btn sm" id="qback">‹ 戻る</button></p>
  </section>`;
}
function vQuizStart(){
  const opt = (n,v) => `<option value="${n}"${String(v)===String(n)?" selected":""}>${n}</option>`;
  return `
  <h1 class="ribbon">推し石診断</h1>
  <section class="card qwrap qs-start">
    <p class="center" style="margin:0 0 12px">8つの質問に答えると、あなたのタイプと、369人の中からあなたの推し石の子がわかります。<br><small class="muted">質問は毎回かわります。何度でもためしてね</small></p>
    <div class="lbl">生年月日（任意）</div>
    <div class="qs-bday"><select id="qbm" aria-label="誕生月"><option value="">月</option>${Array.from({length:12},(_,i)=>opt(i+1,QS.bm)).join("")}</select><select id="qbd" aria-label="誕生日"><option value="">日</option>${Array.from({length:31},(_,i)=>opt(i+1,QS.bd)).join("")}</select></div>
    <p class="muted" style="font-size:12px;margin:4px 0 14px">入れると「誕生日石の子」も一緒にわかります</p>
    <div class="lbl">あなたについて教えてください</div>
    <div class="opts qs-sex">
      <button class="opt" data-sex="f"><span class="oe" aria-hidden="true">👧</span>女性</button>
      <button class="opt" data-sex="m"><span class="oe" aria-hidden="true">👦</span>男性</button>
      <button class="opt" data-sex="n"><span class="oe" aria-hidden="true">🌙</span>答えない</button>
    </div>
  </section>`;
}
function quizRank(){
  const score = {};
  QS.ans.forEach((k,i)=>QUIZ[i].a[k][2].forEach((col,j)=>score[col]=(score[col]||0)+(3-j)));
  const seed = QS.ans.join("");
  return [...C].sort((a,b)=>((score[b.color]||0)-(score[a.color]||0)) || (hash(seed+a.n)%1000)-(hash(seed+b.n)%1000)).slice(0,3);
}
const TYPE = {
  "透明":["澄みきり素直タイプ","まわりの空気をそのまま映せる、まっすぐな人。迷ったときほど、心の底の本音はくっきり透けて見えています。"],
  "白":["やさしい月あかりタイプ","そばにいる人をふんわり安心させる人。強く主張しないけれど、あなたがいるだけで場がやわらかくなります。"],
  "金銀":["きらめく努力家タイプ","目標に向かって自分を磨き続ける人。涼しい顔をしていても、見えないところでちゃんと積み上げています。"],
  "黄":["陽だまり社交タイプ","明るさで人を引き寄せる人。あなたの「いいね！」の一言に救われている友だちは、きっと多いはず。"],
  "橙":["元気な火付け役タイプ","思い立ったらすぐ動ける人。あなたが最初の一歩をふむと、まわりも自然とついてきます。"],
  "赤":["情熱まっすぐタイプ","好きなことにはとことん本気の人。負けず嫌いなところも、仲間を守る強さにつながっています。"],
  "ピンク":["世話焼きあまえんぼタイプ","人の気持ちに気づくのが得意な人。たまには自分が甘える番だということも、忘れないでいてね。"],
  "紫":["静かな職人タイプ","言葉より手を動かして気持ちを伝える人。こだわりの深さは、時間がたつほど周りに伝わっていきます。"],
  "青":["物知り観察タイプ","好きなことを深く掘り下げる人。あなたの「実はね」から始まる話を、楽しみにしている人がいます。"],
  "水色":["さわやか自由タイプ","風通しのいい考え方ができる人。決まった形にとらわれないところが、いちばんの魅力です。"],
  "緑":["癒やしの育て屋タイプ","人やものをじっくり育てられる人。あなたが水をやったものは、ゆっくりでも必ず芽を出します。"],
  "茶":["どっしり安心タイプ","地に足のついた、頼れる人。派手さより確かさを選ぶあなたに、みんな最後は相談に来ます。"],
  "黒":["クールな守り人タイプ","一見クールでも、大切なものは全力で守る人。ふとした笑顔に、ギャップを感じる人も多いはず。"],
  "虹":["変幻自在アーティストタイプ","見るたびにちがう表情を見せる人。気分屋に見えて、実はいろんな角度から物事を感じとっています。"]
};
const typeOf = c => TYPE[c.color] || ["ひみつの原石タイプ","まだ誰も知らない魅力を秘めた人。これからどんな色に輝くか、楽しみです。"];
const COMP = {"透明":"虹","虹":"透明","白":"赤","赤":"白","金銀":"青","青":"金銀","黄":"紫","紫":"黄","橙":"水色","水色":"橙","ピンク":"黒","黒":"ピンク","緑":"茶","茶":"緑"};
function quizResult(){
  const top = quizRank()[0];
  let main = top;
  if(QS.sex==="m"){
    const col = COMP[top.color] || top.color, seed = QS.ans.join("");
    const pool = C.filter(x=>x.color===col);
    if(pool.length) main = pool.sort((a,b)=>(hash(seed+a.n)%1000)-(hash(seed+b.n)%1000))[0];
  }
  const bday = QS.bm && QS.bd ? byDate(`${+QS.bm}月${+QS.bd}日`)[0] : null;
  return {main, mates: friendsOf(main).slice(0,4), you: typeOf(top), male: QS.sex==="m", bday};
}
function vQuizResult(){
  const {main:c, mates, you:t, male, bday} = quizResult();
  const w = wishesOf(c)[0];
  const on = store.get().includes(c.n);
  const teaser = f => clean(f.trig||f.hook||"") ? `気になるのは…「${esc(clean(f.trig||f.hook))}」` : `${esc(f.stone)}担当。どんな子か会いにいこう`;
  return `
  <h1 class="ribbon">診断結果</h1>
  <section class="card qr-main" style="--tc:${colorOf(c)}">
    <p class="qr-kicker">あなたは</p>
    <h2 class="qr-type">${esc(t[0])}</h2>
    <a class="qr-pic" href="#/girl/${c.n}">${pic(c,"",true)}</a>
    <p class="qr-kicker">${male? "あなたと相性ぴったりの推し石は":"あなたに似ている推し石は"}</p>
    <div class="qr-name">${esc(c.name)}<small>${esc(c.stone)}の子</small></div>
    <p class="qr-desc">${esc(t[1])}</p>
    ${male? `<p class="qr-desc" style="margin-top:0">そんなあなたと相性がいいのは、${esc(c.name)}。あなたにない魅力を持った子です。</p>`:""}
    ${c.pers? `<p class="qr-pers"><b>${esc(c.name)}はこんな子</b>${esc(c.pers)}</p>`:""}
    ${w? `<p class="muted qr-wish">${esc(c.stone)}は「${esc(w)}」の言い伝えがある石です。</p>`:""}
    <div class="row-btns qr-btns"><button class="btn pink" data-oshi-big="${c.n}" aria-pressed="${on}">${on? "♥ 推し登録ずみ":"♡ 推しに登録"}</button><a class="btn" href="#/girl/${c.n}">${esc(c.name)}のページへ ›</a></div>
  </section>
  ${quizTalk(c)}

  ${bday? `<section class="card qr-bday" style="--tc:${colorOf(bday)}"><a class="qr-mpic" href="#/girl/${bday.n}">${pic(bday)}</a><div><span class="qr-kicker">${+QS.bm}月${+QS.bd}日生まれのあなたの</span><b>誕生日石の子</b><div class="qr-bname">${esc(bday.name)}<small>${esc(bday.stone)}</small></div><a class="btn sm" href="#/girl/${bday.n}">会いにいく ›</a></div></section>`:""}
  <section class="card qr-share">
    <b>結果を画像でシェア</b>
    <p class="muted">${esc(c.name)}と仲良しの仲間が入ったカードを作ります。ストーリーやLINEに貼ってね。</p>
    <button class="btn pri wide" id="qcard">結果カードを作る</button>
    <div id="qcardOut"></div>
  </section>

  <h2 class="sec-t qr-mt">${esc(c.name)}の仲良しの仲間</h2>
  <p class="muted qr-mlead">同じ「${esc(c.group)}」で、いつも${esc(c.name)}と一緒にいる子たち。気になる子がいたら会いにいってみてね。</p>
  <div class="qr-mates">${mates.map(f=>`<div class="qr-mate card" style="--tc:${colorOf(f)}">
    <a class="qr-mpic" href="#/girl/${f.n}">${pic(f)}</a>${heart(f)}
    <a class="qr-mtx" href="#/girl/${f.n}"><b>${esc(f.name)}</b><span>${esc(f.stone)}</span>
      ${f.pers? `<em>${esc(f.pers)}</em>`:""}
      <small>${teaser(f)}</small></a>
  </div>`).join("")}</div>

  <section class="card shop" style="margin-top:16px">${bracelet([c,...mates.slice(0,2)].map(colorOf))}
    <div class="shop-tx"><h3>${esc(c.name)}と仲間の石で<br>ブレスレットを作る</h3><p class="muted" style="margin:0 0 8px">${[c,...mates.slice(0,2)].map(x=>esc(x.stone)).join("・")}</p>${lineBtns([c,...mates.slice(0,2)].map(x=>x.stone), `診断の推し：${c.name}（仲間：${mates.slice(0,2).map(x=>x.name).join("・")}）`, "LINEで相談する")}</div></section>
  <div class="row-btns" style="justify-content:center;margin-top:12px">
    <button class="btn sm" id="qshare">結果をシェア</button>
    <button class="btn sm" id="qretry">↻ もう一度診断する</button>
    ${INSTA_ON?`<a class="btn sm" href="${INSTA}" target="_blank" rel="noopener">Instagramで会う ›</a>`:""}
  </div>
  ${shareCard()}`;
}

/* 結果カード(画像) */
function loadImg(src){ return new Promise(r=>{ if(!src) return r(null); const im = new Image(); im.onload=()=>r(im); im.onerror=()=>r(null); im.src=src; }); }
function rr(g,x,y,w,h,r){ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); }
function cover(g,im,x,y,w,h,fy=.2){ const s=Math.max(w/im.width,h/im.height), iw=im.width*s, ih=im.height*s; g.drawImage(im, x+(w-iw)/2, y+(h-ih)*fy, iw, ih); }
async function makeCard(){
  const {main:c, mates, you:t, male} = quizResult(); const col = colorOf(c);
  const W=1080, H=1920, cv=document.createElement("canvas"); cv.width=W; cv.height=H; const g=cv.getContext("2d");
  try{ await document.fonts.ready; }catch(e){}
  const bg=g.createLinearGradient(0,0,0,H); bg.addColorStop(0,"#fbf7ff"); bg.addColorStop(.55,col+"66"); bg.addColorStop(1,"#fff"); g.fillStyle=bg; g.fillRect(0,0,W,H);
  g.textAlign="center"; const head='"M PLUS Rounded 1c","Zen Maru Gothic",sans-serif';
  g.fillStyle="#7d5bcc"; g.font=`800 44px ${head}`; g.fillText("いしけん！ 推し石診断",W/2,120);
  g.fillStyle="#4a3a78"; g.font=`700 46px ${head}`; g.fillText("わたしは",W/2,215);
  g.font=`800 78px ${head}`; g.fillText(t[0],W/2,310);
  const mi = await loadImg(mainSrc(c)||bustSrc(c));
  g.save(); rr(g,150,360,780,900,56); g.fillStyle="#fff"; g.fill(); g.clip(); if(mi) cover(g,mi,150,360,780,900,.15); g.restore();
  g.lineWidth=8; g.strokeStyle="#e6c98a"; rr(g,150,360,780,900,56); g.stroke();
  g.fillStyle="#4a3a78"; g.font=`700 44px ${head}`; g.fillText(male? "相性ぴったりの推し石は":"わたしに似ている推し石は",W/2,1340);
  g.font=`800 120px ${head}`; g.fillText(c.name,W/2,1460);
  g.font=`700 48px ${head}`; g.fillStyle="#6b5aa0"; g.fillText(`${c.stone}の子`,W/2,1530);
  g.font=`700 38px ${head}`; g.fillStyle="#4a3a78"; g.fillText("仲良しの仲間",W/2,1615);
  const n=mates.length, R=78, gap=40, x0=W/2-((n*2*R)+(n-1)*gap)/2+R;
  for(let i=0;i<n;i++){ const f=mates[i], x=x0+i*(2*R+gap), y=1715, im=await loadImg(bustSrc(f));
    g.save(); g.beginPath(); g.arc(x,y,R,0,Math.PI*2); g.fillStyle=colorOf(f); g.fill(); g.clip(); if(im) cover(g,im,x-R,y-R,2*R,2*R,.15); g.restore();
    g.lineWidth=6; g.strokeStyle="#fff"; g.beginPath(); g.arc(x,y,R,0,Math.PI*2); g.stroke();
    g.fillStyle="#4a3a78"; g.font=`700 30px ${head}`; g.fillText(f.name,x,y+R+40); }
  g.fillStyle="#8a7fb0"; g.font=`500 28px ${head}`; g.fillText("nigihayahi03.com/ishiken369",W/2,H-30);
  return cv;
}
/* 推しベスト5 */
function vOshi(){
  const v = store.get();
  const pick = getPick(v);
  const items = v.map((n,i)=>{ const c = BY.get(n); return `
    <section class="card oshi-item${i===0?" first":""}">
      <span class="crown r${i+1}">${i+1}</span>
      <a href="#/girl/${c.n}">${pic(c)}</a>
      <div><b>${esc(c.name)}</b><span class="muted">${esc(c.stone)}</span>
        <div class="oshi-ctrl"><button data-up="${i}" ${i===0?"disabled":""} aria-label="順位を上げる">▲</button><button data-down="${i}" ${i===v.length-1?"disabled":""} aria-label="順位を下げる">▼</button><button data-del="${n}">× 外す</button></div></div>
    </section>`; }).join("");
  const cols = v.map(n=>colorOf(BY.get(n)));
  return `
  <h1 class="ribbon">推しベスト5</h1>
  <p class="center muted">📱 会員登録なしで、このスマホに保存されます</p>
  ${items}
  ${v.length<5? `<a class="add-slot" href="#/girls">＋ 推しを追加（あと${5-v.length}人）</a>`:""}
  ${v.length? `<section class="card pad pick3">
    <h2 class="sec-t" style="margin-top:0">ブレスレットにする3人を選ぶ</h2>
    <p class="muted" style="margin:0 0 8px">ベスト5の中から、石を使いたい子を3人まで選んでね（はじめは1〜3位）。</p>
    <div class="pick-row">${v.map((n,i)=>{const c=BY.get(n);const on=pick.includes(n);return `<button class="pick${on?" on":""}" data-pick="${n}" aria-pressed="${on}">${pic(c)}<span>${i+1}位 ${esc(c.name)}</span><small>${esc(c.stone)}</small></button>`;}).join("")}</div>
  </section>
  <section class="card shop">${bracelet(pick.length?pick.map(n=>colorOf(BY.get(n))):["#c9b2ff"])}
    <div class="shop-tx"><h3>選んだ${pick.length}人の石でつくる<br>ブレスレット案</h3><p class="muted" style="margin:0 0 8px">${pick.map(n=>esc(BY.get(n).stone)).join("・")||"3人まで選んでね"}</p>${pick.length? lineBtns(pick.map(n=>BY.get(n).stone), "選んだ推し："+pick.map(n=>BY.get(n).name).join("・"), "このブレスレットをLINEで注文"):""}</div></section>
  <p class="center"><button class="btn" id="oshare">ベスト5をシェア</button></p>
  ${shareCard()}`
  : `<p class="center">まだ推しがいません。<br>3つの入口から見つけてみよう！</p><div class="row-btns" style="justify-content:center"><a class="btn" href="#/girls">女の子から</a><a class="btn" href="#/stones">石から</a><a class="btn" href="#/quiz">質問から</a></div>`}`;
}

/* 誕生日カレンダー */
function vCalendar(){
  const t = new Date(); calendarDay(t);
  const days = new Date(2024, CAL.m, 0).getDate(); // うるう年で2/29まで
  const pick = byDate(`${CAL.m}月${CAL.d}日`);
  return `
  <h1 class="ribbon">誕生日カレンダー</h1>
  <div class="months">${Array.from({length:12},(_,i)=>`<button class="chip${CAL.m===i+1?" on":""}" data-cm="${i+1}">${i+1}月</button>`).join("")}</div>
  <div class="card pad"><div class="days" data-local-day="${todayKey(t)}">${Array.from({length:days},(_,i)=>{const d=i+1;const isT=t.getMonth()+1===CAL.m&&t.getDate()===d;return `<button class="day${isT?" today":""}${CAL.d===d?" on":""}" data-cd="${d}">${d}</button>`;}).join("")}</div></div>
  <h2 class="sec-t">${CAL.m}月${CAL.d}日 生まれ</h2>
  ${pick.length? `<div class="grid2">${pick.map(gcard).join("")}</div>`:`<p class="muted center">この日の子はまだいません。</p>`}`;
}

function vAbout(){
  return `<h1 class="ribbon">いしけん！について</h1>
  <section class="card pad">
  <p>舞台は<b>私立結晶ヶ丘学園</b>（けっしょうがおかがくえん）。旧校舎の元・宝飾工房を部室にした「天然石研究部」には、天然石・鉱物・宝石を担当する369人の部員がいます。みんな学園寮「あかり寮」で暮らしています。</p>
  <p>部員は放課後、天然石ブレスレットを作って、校内の販売会や学園祭、商店街の夜市に出展しています。</p>
  <p>気になる子が見つかったら「推し」に登録して、あなただけのベスト5を作ってみてください。</p>
  <p class="muted">石の言い伝えは昔から伝わるお話です。効果を約束するものではありません。人の手でつくられた素材を担当する子には、そのことを書いています。</p>
  </section>`;
}

/* ---------- 4コマ漫画 ---------- */
const MG = (window.MANGA||[]);
function mgSrc(e){ return `img/4koma/${e.no}.webp`; }
function mgWho(e){ return e.c.map(n=>BY.get(n)).filter(Boolean); }
function mgCard(e){ return `<a class="mg-card card" href="#/manga/${e.no}"><img src="${mgSrc(e)}" alt="4コマ「${esc(e.t)}」" loading="lazy"><span class="mg-no">第${+e.no}話</span><b>${esc(e.t)}</b><small>${mgWho(e).map(c=>esc(c.name)).join("・")}</small></a>`; }
function vManga(){
  const list = [...MG].reverse();
  return `<h1 class="ribbon">いしけん！4コマ</h1>
  <p class="center muted" style="margin:-4px 0 12px">部員たちの放課後を描いた4コマ漫画。全${MG.length}話、無料で読めます。</p>
  <div class="mg-grid">${list.map(mgCard).join("")}</div>`;
}
function vMangaOne(no){
  const i = MG.findIndex(e=>e.no===no); if(i<0) return vNotFound();
  const e = MG[i], prev = MG[i-1], next = MG[i+1];
  return `<a class="back" href="#/manga">‹ 4コマ一覧へ</a>
  <h1 class="ribbon">第${+e.no}話「${esc(e.t)}」</h1>
  <div class="card mg-view"><img src="${mgSrc(e)}" alt="4コマ「${esc(e.t)}」"></div>
  <div class="mg-nav">${prev? `<a class="btn sm" href="#/manga/${prev.no}">‹ 前の話</a>`:"<span></span>"}${next? `<a class="btn sm" href="#/manga/${next.no}">次の話 ›</a>`:"<span></span>"}</div>
  <h2 class="sec-t">この話に出てくる子</h2>
  <div class="friends">${mgWho(e).map(f=>`<a href="#/girl/${f.n}">${pic(f)}${esc(f.name)}</a>`).join("")}</div>`;
}
function vNotFound(){ return `<p class="center" style="margin-top:40px">ページが見つかりませんでした。</p><p class="center"><a class="btn" href="#/">ホームへ</a></p>`; }

/* ---------- ルーター ---------- */
const homeTitle = document.title;
let rowObservers = [];
function watchThumbnails(){
  rowObservers.forEach(observer=>observer.disconnect());
  rowObservers = [];
  function bind(img,done){
    const button=img.closest('.mq-c');
    img.onload=()=>{
      button.disabled=false;
      done();
    };
    img.onerror=()=>{
      button.textContent=button.getAttribute('aria-label');
      done();
    };
  }
  const pending=new Set();
  let busy=0, closed=false;
  const pump=()=>{
    while(!closed && busy<2 && pending.size){
      const img=pending.values().next().value;
      pending.delete(img);
      observer.unobserve(img);
      busy++;
      bind(img,()=>{busy--;pump()});
      img.decoding="async";
      img.fetchPriority="low";
      img.src=img.dataset.thumb;
    }
  };
  const pictures=app.querySelectorAll(".mq-row img[data-thumb]");
  if(!pictures.length)return;
  if(!window.IntersectionObserver){
    pictures.forEach(img=>{bind(img,()=>{});img.loading="lazy";img.src=img.dataset.thumb});
    return;
  }
  // Observe the viewport as well as the clipped marquee, in either direction.
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(isIntersecting) pending.add(target);
      else pending.delete(target);
    }
    pump();
  });
  const timer=setTimeout(()=>pictures.forEach(img=>observer.observe(img)),1200);
  rowObservers.push({disconnect(){
    closed=true;clearTimeout(timer);observer.disconnect();pending.clear();
  }});
}
function route(){
  const h = decodeURIComponent(location.hash.replace(/^#/,"")) || "/";
  const [, p, a] = h.split("/");
  let html, tab = p||"home";
  switch(p||""){
    case "": html = vHome(); tab="home"; break;
    case "girls": html = vGirls(); break;
    case "girl": html = vGirl(+a); tab="girls"; break;
    case "stones": html = vStones(); break;
    case "stone": html = vStone(a); tab="stones"; break;
    case "quiz": html = vQuiz(); break;
    case "oshi": html = vOshi(); break;
    case "calendar": html = vCalendar(); break;
    case "about": html = vAbout(); tab=""; break;
    case "manga": html = a? vMangaOne(a) : vManga(); tab=""; break;
    case "today": { const t = byDate(todayKey())[0] || BY.get(1); location.replace(`#/girl/${t.n}`); return; }
    default: html = vNotFound();
  }
  app.innerHTML = html;
  window.mountStoneShop?.();
  if(p==="girl" && BY.has(+a)) window.mountMemberVideos?.(app,BY.get(+a));
  watchThumbnails();
  document.body.classList.toggle("at-home", !p); topLogoCheck();
  if(!p){ const el=document.querySelector('[data-count]'); if(el){ const to=+el.dataset.count, t0=performance.now(); const step=t=>{ const k=Math.min(1,(t-t0)/1400); el.textContent=Math.round(to*(1-Math.pow(1-k,3))); if(k<1) requestAnimationFrame(step); }; requestAnimationFrame(step); } }
  if(p==="girls") renderList();
  if(p==="stones") renderStones();
  document.querySelectorAll(".tabs a").forEach(x=>x.classList.toggle("on", x.dataset.tab===tab));
  const c = p==="girl" && BY.get(+a);
  document.title = p==="manga" ? "4コマ漫画｜いしけん！〜天然石研究部〜" : c ? `${c.name}（${c.stone}）｜いしけん！〜天然石研究部〜` : homeTitle;
  if(location.hash==="#faq") document.getElementById("faq").scrollIntoView();
  else if(p==="stones" && !route.keep && stoneBack){
    const card=Array.from(app.querySelectorAll(".scard")).find(a=>a.hash===stoneBack);
    if(card){card.focus({preventScroll:true});card.scrollIntoView({block:"center"});}
    else window.scrollTo(0,0);
    stoneBack="";
  }else if(!route.keep) window.scrollTo(0,0);
  route.keep = false;
}
function rerender(){ const y = scrollY; route.keep = true; route(); scrollTo(0,y); }

/* ---------- 顔のアップ(ライトボックス) ---------- */
let LB = null;
function faceSrc(n){ const v = IMG[n]||{}; return v.bust || v.main || ""; }
function lbHtml(n){
  const c = BY.get(n); const src = faceSrc(n);
  return `<div class="lb-pic">${src?`<img src="${src}" alt="${esc(c.name)}">`:`<div class="ph"><b>${esc(c.name[0])}</b></div>`}</div>
    <div class="lb-tx"><span class="lb-no">No.${n}</span><h3>${esc(c.name)}</h3><p class="lb-st"><span class="dot" style="background:${colorOf(c)}"></span>${esc(c.stone)}　${esc(c.date||"")}生まれ</p>
    <a class="btn pri" href="#/girl/${n}">この子のページへ ›</a></div>`;
}
/* ---------- トップ:集合絵の後ろを流れる部員(2026-11-26 集合体が苦手な人にも見やすく) ---------- */
function marqRows(){
  const ns = C.map(c=>c.n).sort(()=>Math.random()-.5);
  const ROWS = 7, PER = 16; let k = 0, html = "";
  for(let r=0;r<ROWS;r++){
    const row = ns.slice(k, k+PER); k += PER;
    const cells = row.map(n=>{ const c = BY.get(n); return `<button disabled class="mq-c" data-mq="${n}" aria-label="${esc(c.name)}"><img data-thumb="img/thumb/${n}.webp" alt="" decoding="async"></button>`; }).join("");
    html += `<div class="mq-row${r%2?" rev":""}" style="--dur:${70+((r*17)%30)}s"><div class="mq-track">${cells}${cells}</div></div>`;
  }
  return `<div class="marq" aria-label="いしけん！の部員たち">${html}</div>`;
}
document.addEventListener("click", e=>{ const b = e.target.closest(".mq-c"); if(!b||b.disabled) return; e.stopPropagation(); openFace(+b.dataset.mq, b); }, true);

function openFace(n, fromEl){
  closeFace(true);
  const box = document.createElement("div");
  box.className = "lb"; box.setAttribute("role","dialog"); box.setAttribute("aria-modal","true");
  box.innerHTML = `<div class="lb-bg"></div><div class="lb-card"><button class="lb-x" aria-label="閉じる">×</button><div class="lb-body">${lbHtml(n)}</div>
    <button class="lb-nav lb-prev" aria-label="前の子">‹</button><button class="lb-nav lb-next" aria-label="次の子">›</button><p class="lb-swipe">左右にスワイプで次の子へ</p></div>`;
  document.body.appendChild(box); document.body.classList.add("lb-open");
  LB = {n, box};
  const pic = box.querySelector(".lb-pic");
  if(fromEl && pic.animate){
    const a = fromEl.getBoundingClientRect(), b = pic.getBoundingClientRect();
    const sx = a.width/b.width, dx = a.left + a.width/2 - (b.left + b.width/2), dy = a.top + a.height/2 - (b.top + b.height/2);
    pic.animate([{transform:`translate(${dx}px,${dy}px) scale(${sx})`, borderRadius:"50%"},{transform:"none", borderRadius:"28px"}],{duration:520, easing:"cubic-bezier(.2,.9,.25,1.15)"});
    box.querySelector(".lb-tx").animate([{opacity:0, transform:"translateY(14px)"},{opacity:1, transform:"none"}],{duration:420, delay:220, fill:"backwards", easing:"ease-out"});
  }
  box.querySelector(".lb-bg").animate?.([{opacity:0},{opacity:1}],{duration:300});
  box.querySelector(".lb-x").focus({preventScroll:true});
  let x0 = null;
  const card = box.querySelector(".lb-card");
  card.addEventListener("pointerdown", e=>{ x0 = e.clientX; });
  card.addEventListener("pointerup", e=>{ if(x0===null) return; const dx = e.clientX - x0; x0 = null; if(Math.abs(dx) > 50) stepFace(dx < 0 ? 1 : -1); });
}
function stepFace(k){
  if(!LB) return;
  const n = ((LB.n - 1 + k + 369) % 369) + 1;
  LB.n = n;
  const body = LB.box.querySelector(".lb-body");
  body.innerHTML = lbHtml(n);
  body.animate?.([{opacity:0, transform:`translateX(${k*40}px)`},{opacity:1, transform:"none"}],{duration:300, easing:"ease-out"});
}
function closeFace(now){
  if(!LB) return;
  const box = LB.box; LB = null; document.body.classList.remove("lb-open");
  if(now || !box.animate){ box.remove(); return; }
  box.animate([{opacity:1},{opacity:0}],{duration:200}).onfinish = ()=>box.remove();
}
document.addEventListener("click", e=>{
  const g = e.target.closest("[data-groupzoom]"); if(g){ e.preventDefault(); openGroup(g); return; }
  const sc = e.target.closest("[data-scenezoom]"); if(sc){ e.preventDefault(); openGroup(sc, sc.getAttribute("href")); return; }
  if(!LB) return;
  if(e.target.closest(".lb-x") || e.target.classList.contains("lb-bg")){ closeFace(); return; }
  if(e.target.closest(".lb-prev")){ stepFace(-1); return; }
  if(e.target.closest(".lb-next")){ stepFace(1); return; }
  if(e.target.closest(".lb a")) closeFace(true);
}, true);
function openGroup(el, src){
  closeFace(true);
  const box = document.createElement("div"); box.className = "lb lb-group";
  box.innerHTML = `<div class="lb-bg"></div><div class="lb-card"><button class="lb-x" aria-label="閉じる">×</button><div class="lb-pic"><img src="${src||IMG.group}" alt=""></div></div>`;
  document.body.appendChild(box); document.body.classList.add("lb-open"); LB = {n:0, box};
  const pic = box.querySelector(".lb-pic");
  if(pic.animate){ const a = el.getBoundingClientRect(), b = pic.getBoundingClientRect();
    pic.animate([{transform:`translate(${a.left+a.width/2-(b.left+b.width/2)}px,${a.top+a.height/2-(b.top+b.height/2)}px) scale(${a.width/b.width})`, borderRadius:"50%"},{transform:"none", borderRadius:"24px"}],{duration:520, easing:"cubic-bezier(.2,.9,.25,1.1)"}); }
}
document.addEventListener("keydown", e=>{ if(!LB) return; if(e.key==="Escape") closeFace(); if(e.key==="ArrowRight") stepFace(1); if(e.key==="ArrowLeft") stepFace(-1); });
window.addEventListener("hashchange", ()=>closeFace(true));

/* ---------- 虫めがね ---------- */
const LZ = 3.4, LS_ = 176;
let LP = null;
function lensFaces(cx, cy, m){
  const M = window.MOSAIC; if(!M) return [];
  const r = LS_/2/LZ + m.width*M.d/200;
  return M.p.map(([n,x,y])=>({n, fx:m.left + x/100*m.width, fy:m.top + y/100*m.height}))
    .filter(f=>Math.hypot(f.fx-cx, f.fy-cy) < r);
}
function drawLens(){
  if(!LP) return;
  const hero = document.querySelector(".hero369"), mo = hero && hero.querySelector(".mosaic img");
  if(!mo){ LP = null; return; }
  const m = mo.getBoundingClientRect(), h = hero.getBoundingClientRect();
  LP.cx = Math.min(h.right-10, Math.max(h.left+10, LP.cx)); LP.cy = Math.min(h.bottom-10, Math.max(h.top+10, LP.cy));
  const {cx, cy, el} = LP;
  // 虫めがねは指より少し上に浮かせる(指で隠れないように)
  const lx = Math.min(h.width - LS_/2 - 4, Math.max(LS_/2 + 4, cx - h.left));
  const ly = Math.max(LS_/2 + 4, cy - h.top - (LP.touch ? LS_*0.62 : 0));
  el.style.left = lx + "px"; el.style.top = ly + "px";
  const glass = el.querySelector(".lens-glass");
  glass.style.backgroundSize = (m.width*LZ) + "px " + (m.height*LZ) + "px";
  glass.style.backgroundPosition = (-(cx - m.left)*LZ + LS_/2) + "px " + (-(cy - m.top)*LZ + LS_/2) + "px";
  const fs = lensFaces(cx, cy, m);
  const d = m.width*(window.MOSAIC.d/100)*LZ;
  let best = null, bd = 1e9;
  glass.querySelector(".lens-faces").innerHTML = fs.map(f=>{
    const x = LS_/2 + (f.fx - cx)*LZ, y = LS_/2 + (f.fy - cy)*LZ, dd = Math.hypot(f.fx-cx, f.fy-cy);
    if(dd < bd){ bd = dd; best = f.n; }
    return `<button class="lens-face" data-lface="${f.n}" style="left:${x}px;top:${y}px;width:${d}px;height:${d}px" aria-label="${esc(BY.get(f.n).name)}"></button>`;
  }).join("");
  glass.querySelectorAll(".lens-face").forEach(b=>b.classList.toggle("on", +b.dataset.lface===best));
  const c = best && BY.get(best);
  el.querySelector(".lens-name").innerHTML = c ? `<b>${esc(c.name)}</b>${esc(c.stone)}<span>タップで会う</span>` : "動かして探してね";
  LP.best = best;
  const nm = el.querySelector(".lens-name"); nm.style.marginLeft = "0px";
  const r = nm.getBoundingClientRect();
  const shift = r.left < h.left + 6 ? (h.left + 6 - r.left) : (r.right > h.right - 6 ? (h.right - 6 - r.right) : 0);
  nm.style.marginLeft = shift + "px";
}
function openLens(cx, cy, touch){
  const hero = document.querySelector(".hero369"); if(!hero) return;
  if(!LP){
    const el = document.createElement("div"); el.className = "lens";
    el.innerHTML = `<div class="lens-glass"><div class="lens-faces"></div></div><div class="lens-name"></div><button class="lens-x" aria-label="虫めがねを閉じる">×</button>`;
    hero.appendChild(el);
    LP = {el};
    el.animate?.([{transform:"translate(-50%,-50%) scale(.2)", opacity:0},{transform:"translate(-50%,-50%) scale(1)", opacity:1}],{duration:280, easing:"cubic-bezier(.2,.9,.3,1.3)"});
    bindLens(el);
  }
  Object.assign(LP, {cx, cy, touch});
  drawLens();
  setTimeout(drawLens, 320);
}
function closeLens(){ if(!LP) return; const el = LP.el; LP = null; el.animate ? (el.animate([{opacity:1},{opacity:0, transform:"translate(-50%,-50%) scale(.6)"}],{duration:160}).onfinish=()=>el.remove()) : el.remove(); }
function bindLens(el){
  let st = null;
  el.addEventListener("pointerdown", e=>{
    if(e.target.closest(".lens-x")) return;
    e.preventDefault(); el.setPointerCapture(e.pointerId);
    st = {x:e.clientX, y:e.clientY, cx:LP.cx, cy:LP.cy, moved:false, t:e.target};
  });
  el.addEventListener("pointermove", e=>{
    if(!st || !LP) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if(Math.hypot(dx,dy) > 6) st.moved = true;
    if(st.moved){ LP.cx = st.cx + dx/LZ*1.6; LP.cy = st.cy + dy/LZ*1.6; drawLens(); }
  });
  el.addEventListener("pointerup", e=>{
    if(!st || !LP) return;
    const s0 = st; st = null;
    if(s0.moved) return;
    const f = document.elementFromPoint(e.clientX, e.clientY)?.closest(".lens-face");
    const n = f ? +f.dataset.lface : (e.target.closest(".lens-name") ? LP.best : 0);
    if(n) openFace(n, f || el.querySelector(".lens-glass"));
  });
  el.querySelector(".lens-x").addEventListener("click", e=>{ e.stopPropagation(); closeLens(); });
}
document.addEventListener("click", e=>{
  const hero = e.target.closest(".hero369");
  if(!hero || !hero.querySelector(".mosaic") || e.target.closest(".h-center") || e.target.closest(".lens")) return;
  openLens(e.clientX, e.clientY, false);
});
window.addEventListener("hashchange", closeLens);
document.addEventListener("contextmenu", e=>{ if(e.target.closest(".hero369")) e.preventDefault(); });
window.addEventListener("resize", ()=>LP && drawLens());

/* ---------- 操作 ---------- */
async function share(text){
  const url = location.href;
  try{ if(navigator.share){ await navigator.share({title:"いしけん！〜天然石研究部〜", text, url}); return; } }catch(e){ return; }
  try{ await navigator.clipboard.writeText(`${text}\n${url}`); toast("リンクをコピーしました"); }catch(e){ toast(url); }
}
document.addEventListener("click", e=>{
  const stone=e.target.closest(".scard"); if(stone) stoneBack=stone.hash;
  const t = e.target.closest("button"); if(!t) return;
  const d = t.dataset;
  if(d.trial!==undefined){ showSample(t); return; }
  if(d.oshi){ e.preventDefault(); const on = toggleOshi(+d.oshi); t.classList.toggle("on", store.get().includes(+d.oshi)); t.setAttribute("aria-pressed", String(store.get().includes(+d.oshi))); return; }
  if(d.oshiBig){ toggleOshi(+d.oshiBig); rerender(); return; }
  if(d.f!==undefined){ LS[d.f] = d.v; LS.shown = 40; rerender(); return; }
  if(t.id==="more"){ LS.shown += 40; renderList(); return; }
  if(d.sc){ SS.color = SS.color===d.sc? "": d.sc; rerender(); return; }
  if(d.sw){ SS.wish = SS.wish===d.sw? "": d.sw; rerender(); return; }
  if(d.sm){ SS.month = SS.month==d.sm? "": +d.sm; rerender(); return; }
  if(t.id==="clearQuery"){ SS.q=""; rerender(); document.getElementById("sq").focus(); return; }
  if(t.id==="sclear"){ SS.q=SS.color=SS.wish=SS.month=""; rerender(); return; }
  if(d.ans!==undefined){ QS.ans[QS.i] = +d.ans; QS.i++; route(); return; }
  if(t.id==="qback"){ QS.i = Math.max(-1,QS.i-1); route(); return; }
  if(t.id==="qretry"){ QUIZ = pickQuiz(); QS.i = -1; QS.ans = []; route(); return; }
  if(d.sex){ QUIZ = pickQuiz(); QS.sex = d.sex; QS.bm = (document.getElementById("qbm")||{}).value||""; QS.bd = (document.getElementById("qbd")||{}).value||""; QS.i = 0; QS.ans = []; route(); return; }
  if(t.id==="qshare"){ const {main:c, mates, you, male} = quizResult(); share(`わたしは「${you[0]}」！${male?"相性ぴったりの":""}推し石は${c.name}（${c.stone}）でした。仲良しの仲間は${mates.map(x=>x.name).join("・")} #いしけん #推し石診断`); return; }
  if(t.id==="qcard"){ t.disabled = true; t.textContent = "作っています…"; makeCard().then(cv=>{ let url=""; try{ url = cv.toDataURL("image/png"); }catch(e){} const out = document.getElementById("qcardOut"); if(!out) return;
      if(!url){ out.innerHTML = `<p class="muted">カードを作れませんでした。時間をおいてもう一度試してね。</p>`; t.disabled=false; t.textContent="結果カードを作る"; return; }
      out.innerHTML = `<img class="qr-card" src="${url}" alt="診断結果カード"><p class="muted center" style="font-size:12px">スマホは画像を長押しで保存できます</p><div class="row-btns" style="justify-content:center"><a class="btn sm" href="${url}" download="ishiken-oshi.png">画像を保存</a>${navigator.canShare? `<button class="btn sm pri" id="qcardShare">画像をシェア</button>`:""}</div>`;
      out._cv = cv; t.hidden = true; }); return; }
  if(t.id==="qcardShare"){ const cv = document.getElementById("qcardOut")._cv; cv && cv.toBlob(async b=>{ try{ const f = new File([b],"ishiken-oshi.png",{type:"image/png"}); if(navigator.canShare({files:[f]})) await navigator.share({files:[f], text:"#いしけん #推し石診断", title:"いしけん！推し石診断"}); else toast("この端末では画像のシェアができません。保存してから送ってね"); }catch(e){} }); return; }
  if(d.up!==undefined || d.down!==undefined){ const v = store.get(); const i = +(d.up ?? d.down); const j = d.up!==undefined? i-1 : i+1; [v[i],v[j]]=[v[j],v[i]]; store.set(v); rerender(); return; }
  if(d.del){ toggleOshi(+d.del); rerender(); return; }
  if(d.pick){ const n = +d.pick; const p = getPick(store.get()); const i = p.indexOf(n); if(i>=0) p.splice(i,1); else { if(p.length>=3){ toast("選べるのは3人までです。外したい子を先に押してね"); return; } p.push(n); } setPick(p); rerender(); return; }
  if(d.sharesite){ (async()=>{ const text="天然石が女の子になった369人の部員から推しを探せる「いしけん！」"; try{ if(navigator.share){ await navigator.share({title:"いしけん！〜天然石研究部〜", text, url:SITE}); return; } }catch(e){ return; } try{ await navigator.clipboard.writeText(text+"\n"+SITE); toast("リンクをコピーしました"); }catch(e){ toast(SITE); } })(); return; }
  if(t.id==="ohayoAdd"){ addOhayo(); return; }
  if(t.id==="installBtn" && installEvt){ installEvt.prompt(); installEvt.userChoice.finally(()=>{ installEvt=null; rerender(); }); return; }
  if(t.id==="oshare"){ const v = store.get(); share(`わたしのいしけん推しベスト5：${v.map((n,i)=>`${i+1}位 ${BY.get(n).name}`).join("／")}`); return; }
  if(d.share){ const c = BY.get(+d.share); share(`いしけん！の${c.name}（${c.stone}）`); return; }
  if(d.cm){ CAL.manual=true; CAL.m = +d.cm; CAL.d = Math.min(CAL.d, new Date(2024,CAL.m,0).getDate()); rerender(); return; }
  if(d.cd){ CAL.manual=true; CAL.d = +d.cd; rerender(); return; }
  if(d.full){ const c = BY.get(+d.full); const box = t.parentElement; const isFull = box.classList.toggle("is-full"); box.querySelector(".pic").outerHTML = pic(c, "", isFull); t.textContent = isFull? "顔を見る" : "全身を見る"; return; }
});
document.addEventListener("input", e=>{
  if(e.target.id==="q"){ LS.q = e.target.value; LS.shown = 40; renderList(); }
  if(e.target.id==="sq"){ SS.q = e.target.value; renderStones(); }
});
document.addEventListener("change", e=>{ if(e.target.id==="sort"){ LS.sort = e.target.value; renderList(); } });
const menuBtn = document.getElementById("menuBtn"), drawer = document.getElementById("drawer");
function closeMenu(){ drawer.hidden = true; menuBtn.setAttribute("aria-expanded","false"); }
menuBtn.addEventListener("click", ()=>{ drawer.hidden = !drawer.hidden; menuBtn.setAttribute("aria-expanded", String(!drawer.hidden)); });
drawer.addEventListener("click", e=>{ if(e.target.closest("a")) closeMenu(); });
document.addEventListener("keydown", e=>{
  if(e.key==="Escape" && !drawer.hidden){ closeMenu(); menuBtn.focus({preventScroll:true}); }
});
window.addEventListener("hashchange", closeMenu);
window.addEventListener("hashchange", route);
route();
})();

// トップでは大きなロゴを見せ、上部の小さなロゴは大きなロゴが画面から出たときだけ出す(ロゴが二重に見えないように)
function topLogoCheck(){
  const big = document.querySelector(".top-logo");
  const out = !big || big.getBoundingClientRect().bottom < 70;
  document.body.classList.toggle("logo-out", out);
}
window.addEventListener("scroll", topLogoCheck, {passive:true});