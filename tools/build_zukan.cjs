#!/usr/bin/env node
/* 図鑑の「静かなページ」を data/ から作る。開いた時点で文がHTMLに入っている。
   使い方（リポジトリの一番上で）:
     node tools/build_zukan.cjs          zukan/ と sitemap.xml を書き直す
     node tools/build_zukan.cjs --check  書き直さず、今のファイルとの差だけ調べる（差があれば終了コード1）
   決まり:
     ・data/ に無い事実は足さない。文は data の言葉をそのまま引用して組む。
     ・石の効き目に読める文（SKIP）は出さない。言い伝えは「紹介しています」までにとどめる。
     ・絵は今ある物だけを使う（作らない・変えない）。
     ・ストアのリンクと利用条件の文は app.js から読む（二重に持たない）。 */
"use strict";
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.resolve(__dirname, "..");
const SITE = "https://nigihayahi03.com/ishiken369/"; // 引っ越すときはここ1か所
const SITE_NAME = "いしけん！〜天然石研究部〜";
const GA_ID = "G-CX2WH9VGQ5";
const CHECK = process.argv.includes("--check");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");

/* ---------- データを読む ---------- */
const box = { window: {} };
vm.createContext(box);
for (const f of ["data/chars.js", "data/images.js", "data/stone_photos.js", "data/videos.js"]) vm.runInContext(read(f), box, { filename: f });
const C = box.window.CHARS, IMG = box.window.IMAGES, STONEPH = box.window.STONEPH || {};
// First 30 approved profiles, pinned so adding a new video never removes a page.
const pilot = new Set([1,3,4,6,7,10,12,13,14,15,16,19,20,21,23,27,29,31,38,39,43,45,46,47,52,53,54,56,57,63]);
const BY = new Map(C.map(c => [c.n, c]));
const readings = require("../data/readings.json");
const readingByNumber = new Map();
for (const item of readings) {
  const matches = C.filter(c => c.stone === item.stone && item.body.join("").includes(c.name));
  if (matches.length !== 1 || readingByNumber.has(matches[0].n) || !item.sources.length)
    throw Error("担当・出典を確認: "+item.stone);
  readingByNumber.set(matches[0].n,item);
}
function reading(c) {
  const r = readingByNumber.get(c.n);
  if (!r) return "";
  const peers = r.exercise ? [...readingByNumber].filter(([n,x])=>n!==c.n && x.exercise===r.exercise) : [];
  if (r.exercise && peers.length!==2) throw Error("比較課題 "+r.exercise);
  return `<section class="card pad" id="reading">
<h2>${esc(c.stone)}｜${esc(r.title)}</h2>
${r.body.map(p=>`<p>${esc(p)}</p>`).join("\n")}
<p>色や形だけでは種類・産地・加工の有無は確定できません。手入れは加工や金具に合わせ、お店の説明を優先してください。</p>
<p>資料　${r.sources.map(([label,url])=>{
  if(new URL(url).protocol!=="https:") throw Error(url);
  return `<a href="${esc(url)}">${esc(label)}</a>`;
}).join(" ／ ")}</p>
${peers.length ? `<nav>同じ観察を別の石で試す　${peers.map(([n,x])=>`<a href="../${pad3(n)}/#reading">${esc(x.stone)}</a>`).join(" ／ ")}</nav>` : ""}<a href="#main">担当の${esc(c.name)}を見る ↑</a></section>`;
}

const appJs = read("app.js");
function pick(re, what) { const m = appJs.match(re); if (!m) throw new Error("app.js から読めません: " + what); return m[1]; }
const literal = (name) => vm.runInNewContext("(" + pick(new RegExp("const " + name + " = (\\{[\\s\\S]*?\\});\\n"), name) + ")");
const COLOR = literal("COLOR"), WISH = literal("WISH");
const COLOR_ORDER = vm.runInNewContext(pick(/const COLOR_ORDER = (\[[^\]]*\]);/, "COLOR_ORDER"));
const PLAY_URL = pick(/const PLAY_URL = "([^"]+)";/, "PLAY_URL");
const APPSTORE_URL = pick(/const APPSTORE_URL = "([^"]+)";/, "APPSTORE_URL");
const TALK_CONDITIONS = pick(/function talkConditions\(\)\{\s*return `([\s\S]*?)`;\s*\}/, "talkConditions").trim();
const VOICE_HISTORY = pick(/function voiceHistory\(\)\{\s*return `([\s\S]*?)`;\s*\}/, "voiceHistory").trim();

const COLOR_SLUG = { "透明": "clear", "白": "white", "ピンク": "pink", "赤": "red", "橙": "orange", "黄": "yellow", "緑": "green", "水色": "lightblue", "青": "blue", "紫": "purple", "茶": "brown", "黒": "black", "金銀": "gold-silver", "虹": "rainbow" };
for (const k of COLOR_ORDER) if (!COLOR_SLUG[k] || !COLOR[k]) throw new Error("色の名前が増えています: " + k);

/* ---------- 小物 ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
const pad3 = n => String(n).padStart(3, "0");
const pad2 = n => String(n).padStart(2, "0");
const clean = s => String(s || "").replace(/【[^】]*】/g, "").trim();
const sentences = s => clean(s).split("。").map(x => x.trim()).filter(Boolean);
const colorOf = c => COLOR[c.color] || "#c9b2ff";
const wishesOf = c => Object.keys(WISH).filter(w => WISH[w].c.includes(c.color));
const dateOf = c => { const m = /^(\d+)月(\d+)日$/.exec(c.date || ""); return m ? { m: +m[1], d: +m[2] } : null; };
const memberPath = c => `zukan/${pad3(c.n)}/`;
const url = p => SITE + p;
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

/* 効き目に読める文は、静かなページには出さない（元のデータは変えない） */
const SKIP = /体を温める|波動/;
/* 部内メモのうち、作業の申し送り（確認・想定など）は出さない。石そのものの説明だけ残す */
const MEMO_DROP = /^ショール等$|確認|想定|検討|商品化|区別|表示|決めつけない/;

// 既存の図鑑で個別に校正された石の説明。共通の原稿データは変更しない。
const publishedNotes = {
  8: "シトリンは黄色からオレンジ色の石英。自然にこの色になったものは少なく、市場に出回るものの多くは、アメジストを加熱して色を変えたものだよ。",
  12: "お店で「ラベンダー」と呼ばれるのは、紫の淡いアメジスト。",
  14: "山のような線を探してみよう。水晶が今より小さかったころの輪郭が、内側に残ることがあるよ。",
  15: "流通名（お店などで使われる呼び名）。庭のような景色を作る水晶の中の粒は、石によって違います。",
};
function stoneNote(c) {
  if (publishedNotes[c.n]) return publishedNotes[c.n];
  // 201番以降: hook の1文目が石の説明。200番まで: memo のうち石の説明の部分だけ。
  if (c.n > 200) {
    const s = sentences(c.hook);
    if (!s.length || /役$|特別枠$/.test(s[0]) || SKIP.test(s[0])) return "";
    return s[0] + "。";
  }
  const keep = String(c.memo || "").split("。").map(x => x.trim()).filter(x => x && !MEMO_DROP.test(x) && !SKIP.test(x));
  // 「流通名」だけでは伝わりにくいので、言葉の意味を添える（石についての新しい事実ではない）
  return keep.length ? keep.map(x => x === "流通名" ? "流通名（お店などで使われる呼び名）" : x).join("。") + "。" : "";
}
function girlNote(c) {
  // 201番以降の hook のうち、その子の話の部分。200番までの hook は制作メモなので使わない。
  if (!(c.n > 200)) return "";
  const s = sentences(c.hook);
  const rest = (s.length && !/役$|特別枠$/.test(s[0])) ? s.slice(1) : s;
  const keep = rest.filter(x => !SKIP.test(x));
  return keep.length ? keep.join("。") + "。" : "";
}
const VERB_END = /[るうくすつぬむぶぐ]$/;
function intro(c) {
  const v1 = c.n % 3, v2 = Math.floor(c.n / 3) % 3, v3 = Math.floor(c.n / 9) % 3;
  const [a, b] = c.pers.split("。").map(x => x.trim()).filter(Boolean);
  const N = c.name, S = c.stone, D = c.date;
  let who;
  if (c.grade && c.role) {
    who = [
      `${N}は、${S}を担当する${c.grade}生の部員です。部での役割は「${c.role}」。誕生日は${D}です。`,
      `${S}の担当は、${c.grade}生の${N}。部での役割は「${c.role}」で、誕生日は${D}です。`,
      `天然石研究部の${c.grade}生、${N}。担当の石は${S}、部での役割は「${c.role}」です。誕生日は${D}。`
    ][v1];
  } else {
    who = [
      `${N}は、${S}を担当する天然石研究部の部員です。誕生日は${D}。`,
      `${S}の担当は${N}。誕生日は${D}です。`,
      `天然石研究部で${S}を担当しているのが${N}です。誕生日は${D}。`
    ][v1];
  }
  const pers = [
    `性格をひとことで言うと「${a}」。` + (b ? `「${b}」という一面もあります。` : ""),
    `「${a}」。それが${N}の人柄です。` + (b ? `そして「${b}」という面も持っています。` : ""),
    `${N}の紹介文は「${a}」。` + (b ? `続きには「${b}」とあります。` : "")
  ][v2];
  const t = c.trig;
  const trig = !t ? "" : VERB_END.test(t) ? [
    `成長のきっかけは、「${t}」こと。`,
    `${N}の「成長のきっかけ」の欄には、「${t}」とあります。`,
    `成長のきっかけとして書かれているのは、「${t}」ことです。`
  ][v3] : `成長のきっかけは「${t}」。`;
  return [who, girlNote(c), pers + trig].filter(Boolean);
}
function description(c) {
  const a = c.pers.split("。")[0];
  return `${c.stone}を担当する部員「${c.name}」の紹介ページ。ひとことで言うと「${a}」。誕生日は${c.date}。石の特徴や、似た石の子も見られます。いしけん！〜天然石研究部〜の図鑑。`;
}
function similar(c) {
  // 似た石の子: 同じ仲間（同じ色を先、番号が近い順）→ 足りなければ同じ色。
  // 「基本の6人」「みろくの3人」は石の種類の分け方ではないので、色を先に見る。
  const near = (x, y) => Math.abs(x.n - c.n) - Math.abs(y.n - c.n);
  const cast = /^(基本の6人|みろくの3人)$/.test(c.group);
  const sameGroup = C.filter(x => x.n !== c.n && x.group === c.group)
    .sort((x, y) => ((y.color === c.color) - (x.color === c.color)) || near(x, y))
    .map(x => ({ c: x, why: cast ? `同じ「${c.group}」` : x.color && x.color === c.color ? "同じ仲間・同じ色" : "同じ仲間" }));
  const sameColor = c.color ? C.filter(x => x.n !== c.n && x.color === c.color && x.group !== c.group).sort(near).map(x => ({ c: x, why: "同じ色" })) : [];
  const out = (cast ? [...sameColor, ...sameGroup] : [...sameGroup, ...sameColor]).slice(0, 3);
  if (out.length < 3) throw new Error("似た石の子が3人そろいません: " + c.n);
  return out;
}

/* ---------- 共通の枠 ---------- */
const GA = `<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');</script>`;
const WEBSITE = { "@type": "WebSite", "@id": SITE + "#website", name: SITE_NAME, url: SITE };
function crumbs(list) {
  return { "@type": "BreadcrumbList", itemListElement: list.map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: url(p) })) };
}
function shell({ p, title, desc, image, imageAlt, graph, body, crumb }) {
  const depth = p.split("/").filter(Boolean).length;
  const R = "../".repeat(depth);
  const no=Number(p.split("/")[1]);
  const focus=require("./search226.cjs")(p,BY.get(no),readingByNumber.get(no));
  let content=body(R);
  if(focus){
    title=focus.subject+"｜"+title;
    const prefix=focus.subject+"。"+focus.summary;
    desc=prefix+desc.split("。").filter(Boolean).reduce((out,line)=>prefix.length+out.length+line.length<130?out+line+"。":out,"");
    graph=graph.map(x=>x.description?{...x,description:desc}:x);
    content=content.replace("</h1>",()=>`<small style="display:block;font-size:.72em">${esc(focus.subject)}</small></h1><p class="zk-focus">${esc(focus.summary)}</p>`);
  }
  const img = image || "img/icon/icon-512.png";
  const size = image ? [480, 480] : [512, 512];
  return `<!DOCTYPE html>
<html lang="ja">
<head>
${GA}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${url(p)}">
<meta property="og:site_name" content="${esc(SITE_NAME)}">
<meta property="og:locale" content="ja_JP">
<meta property="og:type" content="${image ? "article" : "website"}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url(p)}">
<meta property="og:image" content="${url(img)}">
<meta property="og:image:width" content="${size[0]}">
<meta property="og:image:height" content="${size[1]}">
<meta property="og:image:alt" content="${esc(imageAlt || SITE_NAME)}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#DCCFFB">
<meta name="apple-itunes-app" content="app-id=${APPSTORE_URL.replace(/^.*\/id/, "")}">
<link rel="icon" type="image/png" sizes="192x192" href="${R}img/icon/icon-192.png">
<link rel="apple-touch-icon" href="${R}img/icon/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@500;700;800&family=Noto+Sans+JP:wght@400;500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${R}style.css">
<link rel="stylesheet" href="${R}zukan/zukan.css">
${ld({ "@context": "https://schema.org", "@graph": [WEBSITE, ...graph, crumbs(crumb)] })}
</head>
<body class="zk">
<a class="zk-skip" href="#main">本文へ進む</a>
<header class="hd">
  <a href="${R}" class="logo" aria-label="いしけん！ホームへ"><img class="logo-img" src="${R}img/logo.webp" alt="${esc(SITE_NAME)}" width="1200" height="400"></a>
  <button class="menu-btn" id="menuBtn" aria-label="メニュー" aria-expanded="false" aria-controls="drawer"><span></span><span></span><span></span></button>
</header>
<nav class="drawer" id="drawer" aria-label="メニュー" hidden>
  <a href="${R}">ホーム</a><a href="${R}zukan/">図鑑（369人）</a><a href="${R}zukan/stones/">石の名前で探す</a><a href="${R}zukan/color/">色で探す</a><a href="${R}zukan/birthday/">誕生月で探す</a><a href="${R}#/quiz">質問から探す</a><a href="${R}#/about">いしけん！について</a>
</nav>
<main id="main">
<nav class="zk-crumb" aria-label="現在の場所"><ol>${crumb.map(([name, cp], i) => i === crumb.length - 1 ? `<li aria-current="page">${esc(name)}</li>` : `<li><a href="${R}${cp}">${esc(name)}</a></li>`).join("")}</ol></nav>
${content}
</main>
<footer class="ft">
  <p>${esc(SITE_NAME)}</p>
  <p class="ft-links"><a href="${R}">ホーム</a>　<a href="${R}zukan/">図鑑</a>　<a href="${R}talk/privacy.html">プライバシーポリシー</a></p>
  <p class="ft-note">石の言い伝えは昔から伝わるお話で、効果を約束するものではありません。<br>登場人物はすべて架空の人物です。</p>
  <p class="ft-copy">© リュウライド株式会社</p>
</footer>
<nav class="tabs" aria-label="メインメニュー">
  <a href="${R}"><i class="ic ic-home"></i>ホーム</a>
  <a href="${R}zukan/" class="on"><i class="ic ic-girls"></i>図鑑</a>
  <a href="${R}zukan/stones/"><i class="ic ic-gem"></i>石から</a>
  <a href="${R}#/quiz"><i class="ic ic-q"></i>質問から</a>
  <a href="${R}#/oshi"><i class="ic ic-heart"></i>推しベスト5</a>
  <a href="${R}zukan/birthday/"><i class="ic ic-cal"></i>誕生月</a>
</nav>
<script defer src="${R}zukan/zukan.js"></script>${pilot.has(no) && box.window.MEMBER_VIDEOS[no] ? `
<script defer src="${R}data/videos.js"></script>
<script defer src="${R}member-video.js"></script>
<script defer src="${R}zukan/watch.js" data-member="${no}"></script>` : ""}
</body>
</html>
`;
}
const thumb = (c, R) => `<img src="${R}img/thumb/${c.n}.webp" alt="" width="150" height="180" loading="lazy" decoding="async">`;
/* 一覧の1行。絵は飾り（名前は文字で読む）なので alt は空 */
const row = (c, R, extra = "") => `<li><a class="zk-row" href="${R}${memberPath(c)}"><span class="zk-av" style="--c:${colorOf(c)}">${thumb(c, R)}</span><span class="zk-tx"><b>${esc(c.name)}</b><span>${esc(c.stone)}</span>${extra ? `<span class="zk-ex">${esc(extra)}</span>` : ""}</span><span class="zk-no">No.${pad3(c.n)}</span></a></li>`;
const itemList = list => list.length > 60 ? undefined : ({ "@type": "ItemList", numberOfItems: list.length, itemListElement: list.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: `${c.name}（${c.stone}）`, url: url(memberPath(c)) })) });

/* ---------- 1人のページ ---------- */
function talkBlock(c) {
  const voice = c.n === 369 ? VOICE_HISTORY.replace(
    "キャラクターの声は会員特典です。無料でもログインボーナスの分は聞けます。",
    "声は月額パスの特典です。無料でも、おまけの声が残っていて利用できるときは聞けます。"
  ) : VOICE_HISTORY;
  const conditions = c.n === 367 ? TALK_CONDITIONS.replace(
    "会話と声の利用には、AIへの送信に同意が必要です。無料では推し1人と文字で話せます。1日の回数には上限があります。",
    "会話と声の利用には、AIへの送信に同意が必要です。無料で話せる回数には、1日ごとの上限があります。"
  ) : TALK_CONDITIONS;
  return `<h2 class="sec-t" id="talk">この子と話す</h2>
<section class="card pad install-card zk-talk" data-talk-guide>
  <p class="zk-talk-lead"><strong>いしけん！トーク（13歳以上）</strong><br>アプリで${esc(c.name)}を推しに選ぶと、文字で話せます。無料で話せるのは推し1人です。</p>
  <details><summary>くわしく（利用の条件）</summary>
    ${conditions}
    <b>声と履歴について</b>
    ${voice}
  </details>
  <div class="row-btns">
    <a class="btn pri" href="${APPSTORE_URL}" target="_blank" rel="noopener" data-talkbtn="app_store">この子と話す（App Store）</a>
    <a class="btn pri" href="${PLAY_URL}" target="_blank" rel="noopener" data-talkbtn="google_play">この子と話す（Google Play）</a>
  </div>
</section>`;
}
function memberPage(c) {
  const p = memberPath(c), title = `${c.name}（${c.stone}）｜いしけん！図鑑 No.${pad3(c.n)}`, desc = description(c);
  const ph = STONEPH[c.n], w = wishesOf(c), note = stoneNote(c), sim = similar(c);
  const prev = BY.get(c.n === 1 ? C.length : c.n - 1), next = BY.get(c.n === C.length ? 1 : c.n + 1);
  const d = dateOf(c);
  const prof = [["学年", c.grade], ["身長", c.height], ["誕生日", c.date], ["部での役割", c.role], ["見た目", c.look], ["小物", c.acc]].filter(x => x[1]);
  const face = (IMG[c.n] && IMG[c.n].face) || `img/face/${c.n}.webp`;
  const bust = (IMG[c.n] && IMG[c.n].bust) || IMG[c.n].main;
  const graph = [{
    "@type": "WebPage", "@id": url(p), url: url(p), name: title, description: desc, inLanguage: "ja",
    isPartOf: { "@id": SITE + "#website" },
    primaryImageOfPage: { "@type": "ImageObject", url: url(face), width: 480, height: 480 },
    about: [{ "@type": "Thing", name: c.stone }], mainEntity: { "@type": "Thing", name: c.name, description: `${c.stone}を担当する架空の登場人物`, image: url(face) }
  }];
  const body = R => `<article>
<section class="card hero2">
  <div class="hero2-pics"><div class="hp-bust"><div class="pic" style="--c1:${colorOf(c)}55;--c2:${colorOf(c)}cc"><img src="${R}${esc(bust)}" alt="${esc(c.name)}（${esc(c.stone)}の担当）のイラスト" decoding="async" fetchpriority="high"></div></div></div>
  <div class="hero-tx">
    <span class="kana">No.${pad3(c.n)}</span>
    <h1>${esc(c.name)}</h1>
    <div class="stone">${esc(c.stone)}の担当</div>
  </div>
</section>
<div class="card pad zk-intro">
${intro(c).map(t => `<p>${esc(t)}</p>`).join("\n")}
</div>
<h2 class="sec-t">プロフィール</h2>
<div class="card pad"><dl class="prof">${prof.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl></div>
<h2 class="sec-t">担当の石「${esc(c.stone)}」</h2>
<div class="card pad"><div class="stone-box">
  ${ph ? `<div class="stone-img has-ph"><img src="${R}${esc(ph.src)}" alt="${esc(c.stone)}の写真" loading="lazy" decoding="async"></div>`
       : `<div class="stone-img" style="--sc:${colorOf(c)};background:linear-gradient(160deg,#fff,${colorOf(c)}44)" aria-hidden="true"></div>`}
  <dl class="zk-stone">
    ${c.color ? `<dt>色</dt><dd><a href="${R}zukan/color/${COLOR_SLUG[c.color]}/">${esc(c.color)}</a></dd>` : ""}
    <dt>仲間</dt><dd>${esc(c.group)}</dd>
    ${note ? `<dt>${c.n > 200 ? "特徴" : "石のメモ"}</dt><dd>${esc(note)}</dd>` : ""}
  </dl></div>
  ${w.length ? `<p class="zk-wish">いしけん！では、${esc(c.color)}の石を「${w.map(esc).join("」「")}」の言い伝えで紹介しています。くわしくは<a href="${R}zukan/color/${COLOR_SLUG[c.color]}/">${esc(c.color)}の石の一覧</a>へ。</p>` : ""}
  ${ph ? `<p class="ph-credit">写真：${esc(ph.by)}（<a href="${esc(ph.url)}" target="_blank" rel="noopener">${esc(ph.lic)}</a>・ウィキメディア・コモンズ）。写真は同じ種類の石の一例です。</p>` : ""}
  ${/加工石と人工素材/.test(c.group) ? `<div class="note-art">この子の担当は「加工石と人工素材」の仲間です。人の手で加工した石や、人の手でつくった素材が入っています。</div>` : ""}
</div>
${talkBlock(c)}${reading(c)}${require("./next268.cjs").story(c,esc)}
<h2 class="sec-t">似た石の子</h2>
<ul class="zk-list">${sim.map(o => row(o.c, R, o.why)).join("")}</ul>
<p class="zk-more"><a class="btn" href="${R}#/girl/${c.n}">絵をもっと見る・推しに登録 ›</a></p>
${d ? `<p class="zk-more"><a href="${R}zukan/birthday/${pad2(d.m)}/">${d.m}月生まれの部員を見る</a></p>` : ""}
<nav class="zk-pn" aria-label="前後の部員"><a href="${R}${memberPath(prev)}">‹ No.${pad3(prev.n)} ${esc(prev.name)}</a><a href="${R}${memberPath(next)}">No.${pad3(next.n)} ${esc(next.name)} ›</a></nav>
</article>`;
  return [p, shell({ p, title, desc, image: face, imageAlt: `${c.name}（${c.stone}の担当）`, graph, body, crumb: [["ホーム", ""], ["図鑑", "zukan/"], [`${c.name}（${c.stone}）`, p]] })];
}

/* ---------- 一覧のページ ---------- */
function listPage({ p, title, desc, h1, lead, sections, crumb, extra = () => "" }) {
  const all = sections.flatMap(s => s.list);
  const graph = [{ "@type": "CollectionPage", "@id": url(p), url: url(p), name: title, description: desc, inLanguage: "ja", isPartOf: { "@id": SITE + "#website" }, mainEntity: itemList(all) }];
  const body = R => `<h1 class="ribbon">${esc(h1)}</h1>
<div class="card pad zk-intro">${lead(R)}</div>
${extra(R)}${require("./next268.cjs").group(p,esc)}
${sections.map(s => `${s.title ? `<h2 class="sec-t"${s.id ? ` id="${s.id}"` : ""}>${esc(s.title)}</h2>` : ""}${s.note ? `<p class="muted zk-note">${esc(s.note)}</p>` : ""}
<ul class="zk-list">${s.list.map(c => row(c, R, s.extra ? s.extra(c) : "")).join("")}</ul>`).join("\n")}`;
  return [p, shell({ p, title, desc, graph, body, crumb })];
}
const KANA_ROWS = [["ア行", "アイウエオヴ"], ["カ行", "カキクケコガギグゲゴ"], ["サ行", "サシスセソザジズゼゾ"], ["タ行", "タチツテトダヂヅデド"], ["ナ行", "ナニヌネノ"], ["ハ行", "ハヒフヘホバビブベボパピプペポ"], ["マ行", "マミムメモ"], ["ヤ行", "ヤユヨ"], ["ラ行", "ラリルレロ"], ["ワ行", "ワヲン"]];
function pages() {
  const out = [];
  const collator = new Intl.Collator("ja");
  // 図鑑の入口（番号順）
  out.push(listPage({
    p: "zukan/", title: "図鑑｜369人の部員と担当の石｜いしけん！〜天然石研究部〜",
    desc: "天然石をモチーフにした369人の部員を、番号順に1人1ページで紹介する図鑑です。石の名前・石の色・誕生月からも探せます。",
    h1: "いしけん！図鑑", crumb: [["ホーム", ""], ["図鑑", "zukan/"]],
    lead: R => `<p>私立結晶ヶ丘学園の天然石研究部には、天然石をモチーフにした369人の部員がいます。部員の紹介と担当の石が読めます。似た石を担当する部員も探せます。</p>
<div class="row-btns zk-entry"><a class="btn" href="${R}zukan/stones/">石の名前で探す</a><a class="btn" href="${R}zukan/color/">色で探す</a><a class="btn" href="${R}zukan/birthday/">誕生月で探す</a></div>`,
    sections: [{ title: "番号順の一覧（369人）", list: C }]
  }));
  // 石の名前で探す
  const kana = KANA_ROWS.map(([t, chars]) => ({ title: t, id: "k" + KANA_ROWS.findIndex(x => x[0] === t), list: C.filter(c => chars.includes(c.stone[0])).sort((a, b) => collator.compare(a.stone, b.stone)) })).filter(s => s.list.length);
  const kanji = C.filter(c => !KANA_ROWS.some(([, chars]) => chars.includes(c.stone[0])));
  if (kana.reduce((n, s) => n + s.list.length, 0) + kanji.length !== C.length) throw new Error("石の名前の振り分けに漏れがあります");
  const stoneSecs = [...kana, { title: "漢字ではじまる石", id: "kj", note: "読みがなのデータが無いため、番号順に並べています。", list: kanji }];
  const stoneFirst = s => `<span class="zk-stone-first">${esc(s)}</span>`;
  out.push((() => {
    const p = "zukan/stones/", title = "石の名前で探す｜369種類の石と担当の部員｜いしけん！図鑑";
    const desc = "水晶、アメジスト、ラピスラズリなど、369種類の石の名前から担当の部員のページを探せます。カタカナの名前は五十音順です。";
    const graph = [{ "@type": "CollectionPage", "@id": url(p), url: url(p), name: title, description: desc, inLanguage: "ja", isPartOf: { "@id": SITE + "#website" }, mainEntity: itemList(stoneSecs.flatMap(s => s.list)) }];
    const body = R => `<h1 class="ribbon">石の名前で探す</h1>
<div class="card pad zk-intro"><p>いしけん！の石は369種類。1つの石を1人の部員が担当しています。石の名前を押すと、その石と担当の子のページが開きます。</p>
<nav class="zk-jump" aria-label="行へ移動">${stoneSecs.map(s => `<a href="#${s.id}">${esc(s.title.replace("ではじまる石", ""))}</a>`).join("")}</nav></div>
${require("./next268.cjs").group(p,esc)}
${stoneSecs.map(s => `<h2 class="sec-t" id="${s.id}">${esc(s.title)}</h2>${s.note ? `<p class="muted zk-note">${esc(s.note)}</p>` : ""}
<ul class="zk-names">${s.list.map(c => `<li><a href="${R}${memberPath(c)}"><i style="background:${colorOf(c)}" aria-hidden="true"></i>${stoneFirst(c.stone)}<span>担当：${esc(c.name)}</span></a></li>`).join("")}</ul>`).join("\n")}`;
    return [p, shell({ p, title, desc, graph, body, crumb: [["ホーム", ""], ["図鑑", "zukan/"], ["石の名前で探す", p]] })];
  })());
  // 色で探す
  const noColor = C.filter(c => !c.color);
  out.push((() => {
    const p = "zukan/color/", title = "石の色で探す｜14色の石と部員｜いしけん！図鑑";
    const desc = "透明・白・ピンク・赤・橙・黄・緑・水色・青・紫・茶・黒・金銀・虹。14の色から、その色の石と担当の部員を探せます。";
    const graph = [{ "@type": "CollectionPage", "@id": url(p), url: url(p), name: title, description: desc, inLanguage: "ja", isPartOf: { "@id": SITE + "#website" } }];
    const body = R => `<h1 class="ribbon">色で探す</h1>
<div class="card pad zk-intro"><p>石の色は、いしけん！の図鑑で付けている14の色分けです。色を押すと、その色の石と担当の子の一覧が開きます。</p></div>
<ul class="zk-colors">${COLOR_ORDER.map(k => `<li><a href="${R}zukan/color/${COLOR_SLUG[k]}/"><i style="background:${k === "虹" ? "conic-gradient(#f4a5c4,#f1cf55,#79c99a,#86d0e8,#a07ae0,#f4a5c4)" : COLOR[k]}" aria-hidden="true"></i><b>${k}</b><span>${C.filter(c => c.color === k).length}人</span></a></li>`).join("")}</ul>
${noColor.length ? `<h2 class="sec-t">色分けがまだの子</h2><p class="muted zk-note">図鑑のデータに色が入っていない部員です。</p><ul class="zk-list">${noColor.map(c => row(c, R)).join("")}</ul>` : ""}`;
    return [p, shell({ p, title, desc, graph, body, crumb: [["ホーム", ""], ["図鑑", "zukan/"], ["色で探す", p]] })];
  })());
  for (const k of COLOR_ORDER) {
    const list = C.filter(c => c.color === k), ws = Object.keys(WISH).filter(w => WISH[w].c.includes(k));
    const p = `zukan/color/${COLOR_SLUG[k]}/`;
    out.push(listPage({
      p, title: `${k}の石と部員（${list.length}人）｜いしけん！図鑑`,
      desc: `${k}の石を担当する部員${list.length}人の一覧です。${list.slice(0, 4).map(c => c.stone).join("、")}など。それぞれの石と担当の子のページへ進めます。`,
      h1: `${k}の石`, crumb: [["ホーム", ""], ["図鑑", "zukan/"], ["色で探す", "zukan/color/"], [`${k}の石`, p]],
      lead: () => `<p>${k}の石を担当する部員は${list.length}人です。</p>` + ws.map(w => `<p><b>言い伝え「${esc(w)}」</b>　${esc(WISH[w].t)}</p>`).join("") + (ws.length ? `<p class="muted">言い伝えは昔から伝わるお話です。効果を約束するものではありません。</p>` : ""),
      sections: [{ title: `${k}の石の子`, list }]
    }));
  }
  // 誕生月で探す
  const byMonth = m => C.filter(c => (dateOf(c) || {}).m === m).sort((a, b) => dateOf(a).d - dateOf(b).d || a.n - b.n);
  out.push((() => {
    const p = "zukan/birthday/", title = "誕生月で探す｜部員の誕生日と担当の石｜いしけん！図鑑";
    const desc = "1月から12月まで、部員の誕生日を月ごとに並べた一覧です。自分の誕生日と同じ日の子と、その子が担当する石を探せます。";
    const graph = [{ "@type": "CollectionPage", "@id": url(p), url: url(p), name: title, description: desc, inLanguage: "ja", isPartOf: { "@id": SITE + "#website" } }];
    const body = R => `<h1 class="ribbon">誕生月で探す</h1>
<div class="card pad zk-intro"><p>部員には1人ずつ誕生日があります。自分の誕生日と同じ日の子が担当する石を、いしけん！では「誕生日石」と呼んでいます。</p>
<p class="muted">この誕生日は、いしけん！の中の設定です。一般に言われる月ごとの誕生石とは別のものです。</p></div>
<ul class="zk-colors zk-months">${Array.from({ length: 12 }, (_, i) => `<li><a href="${R}zukan/birthday/${pad2(i + 1)}/"><b>${i + 1}月</b><span>${byMonth(i + 1).length}人</span></a></li>`).join("")}</ul>`;
    return [p, shell({ p, title, desc, graph, body, crumb: [["ホーム", ""], ["図鑑", "zukan/"], ["誕生月で探す", p]] })];
  })());
  for (let m = 1; m <= 12; m++) {
    const list = byMonth(m), p = `zukan/birthday/${pad2(m)}/`;
    out.push(listPage({
      p, title: `${m}月生まれの部員と担当の石（${list.length}人）｜いしけん！図鑑`,
      desc: `${m}月が誕生日の部員${list.length}人を、日付の順に並べた一覧です。${list.slice(0, 3).map(c => `${c.date}は${c.name}（${c.stone}）`).join("、")}など。`,
      h1: `${m}月生まれの部員`, crumb: [["ホーム", ""], ["図鑑", "zukan/"], ["誕生月で探す", "zukan/birthday/"], [`${m}月`, p]],
      lead: R => `<p>${m}月が誕生日の部員は${list.length}人です。自分の誕生日と同じ日の子を探してみてください。</p>
<p class="muted">この誕生日は、いしけん！の中の設定です。一般に言われる${m}月の誕生石とは別のものです。</p>
<p class="zk-pn"><a href="${R}zukan/birthday/${pad2(m === 1 ? 12 : m - 1)}/">‹ ${m === 1 ? 12 : m - 1}月</a><a href="${R}zukan/birthday/${pad2(m === 12 ? 1 : m + 1)}/">${m === 12 ? 1 : m + 1}月 ›</a></p>`,
      sections: [{ title: `${m}月の誕生日（日付順）`, list, extra: c => c.date }]
    }));
  }
  for (const c of C) out.push(memberPage(c));
  return require("./intl.cjs").translate(out,C,SITE);
}

/* ---------- 書き出し ---------- */
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 日本の日付
function build() {
  const t0 = process.hrtime.bigint();
  const out = pages();
  const seen = new Set();
  for (const [p] of out) { if (seen.has(p)) throw new Error("同じ場所が2回: " + p); seen.add(p); }
  // sitemap: zukan/ 以外の行は今のまま残す。zukan/ は中身が変わったページだけ日付を新しくする
  const oldMap = fs.existsSync(path.join(ROOT, "sitemap.xml")) ? read("sitemap.xml") : "";
  const oldRows = [...oldMap.matchAll(/^\s*<url>.*<\/url>\s*$/gm)].map(m => m[0].trim());
  const keep = oldRows.filter(r => !["","en/","zh-hant/"].some(l=>r.includes(`<loc>${SITE}${l}zukan/`)));
  const oldDate = new Map(oldRows.map(r => [(/<loc>([^<]+)<\/loc>/.exec(r) || [])[1], (/<lastmod>([^<]+)<\/lastmod>/.exec(r) || [])[1]]));
  let changed = 0; const diff = [];
  const rows = [];
  for (const [p, html] of out) {
    const file = path.join(ROOT, p, "index.html");
    const same = fs.existsSync(file) && fs.readFileSync(file, "utf8") === html;
    if (!same) { changed++; diff.push(p); if (!CHECK) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, html); } }
    const date = (same && oldDate.get(url(p))) || today();
    const pr = p === "zukan/" ? "0.8" : /^zukan\/\d{3}\/$/.test(p) ? "0.6" : "0.5";
    rows.push(`<url><loc>${url(p)}</loc><lastmod>${date}</lastmod><priority>${pr}</priority></url>`);
  }
  // data から消えた部員のフォルダが残っていないか
  const stale = [];
  const walk = d => { for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.name === "index.html") { const rel = path.relative(ROOT, d).split(path.sep).join("/") + "/"; if (!seen.has(rel)) stale.push(rel); } } };
  walk(path.join(ROOT, "zukan"));
  for(const lang of ["en","zh-hant"]) walk(path.join(ROOT,lang,"zukan"));
  if (!CHECK) for (const s of stale) fs.rmSync(path.join(ROOT, s, "index.html"));
  const map = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...keep, ...rows].map(r => "  " + r).join("\n")}\n</urlset>\n`;
  const mapSame = map === oldMap;
  if (!mapSame && !CHECK) fs.writeFileSync(path.join(ROOT, "sitemap.xml"), map);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const bytes = out.reduce((n, [, h]) => n + Buffer.byteLength(h), 0);
  console.log(`${CHECK ? "点検" : "作成"}: ${out.length}ページ（日本語部員${C.length}・日本語一覧30・外国語${out.length - C.length - 30}） / 合計${(bytes / 1024 / 1024).toFixed(2)}MB / 変わった${changed}・消す${stale.length} / sitemap ${keep.length + rows.length}行${mapSame ? "" : "（更新）"} / ${ms.toFixed(0)}ms`);
  if (CHECK && (changed || stale.length || !mapSame)) { console.log("古いまま: " + [...diff, ...stale].slice(0, 10).join(" ") + (mapSame ? "" : " sitemap.xml") + "\n→ node tools/build_zukan.cjs を実行してください"); process.exit(1); }
}
if (require.main === module) build();
module.exports = { pages, intro, stoneNote, girlNote, similar, description, SITE, PLAY_URL, APPSTORE_URL, C };
