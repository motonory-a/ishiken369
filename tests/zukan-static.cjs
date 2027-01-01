// 図鑑の静かなページの点検（ブラウザなし）。リポジトリの一番上で: node tests/zukan-static.cjs
"use strict";
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { execFileSync } = require("node:child_process");
const root = path.resolve(__dirname, "..");
const z = require("../tools/build_zukan.cjs");
const read = f => fs.readFileSync(path.join(root, f), "utf8");
const text = html => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, "");
const one = (html, re, what, p) => { const m = [...html.matchAll(re)]; assert.equal(m.length, 1, `${p}: ${what} が${m.length}個`); return m[0][1]; };

// 1. 作り直しても同じ（古いままのページが無い）
execFileSync(process.execPath, [path.join(root, "tools/build_zukan.cjs"), "--check"], { cwd: root, stdio: "pipe" });

const pages = z.pages().filter(([p])=>p.startsWith("zukan/"));
const members = pages.filter(([p]) => /^zukan\/\d{3}\/$/.test(p));
assert.equal(members.length, 369);
assert.equal(pages.length, 369 + 30);

// 2. 今ある絵だけを使っている（HEAD に入っている絵の一覧と照らす）
const tracked = new Set(execFileSync("git", ["ls-tree", "-r", "--name-only", "-z", "HEAD"], { cwd: root, maxBuffer: 1 << 26 }).toString().split("\0"));
const sitemap = read("sitemap.xml");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
assert.equal(new Set(locs).size, locs.length, "sitemap に同じURLが2回");

const titles = new Map(), descs = new Map(), bodies = new Map();
const banned = /効果があ|効きます|治る|治す|治癒|波動|体を温め|運気が上|開運|浄化|パワーが/;        // 効き目の言い切り
const leaked = /確認|を想定|検討|ローテーション|エントリー価格|ゲストヒロイン|として起用|商品化/;   // 部内メモの申し送り
for (const [p, html] of pages) {
  assert.equal(read(p + "index.html"), html);
  const depth = p.split("/").filter(Boolean).length, R = "../".repeat(depth);
  const title = one(html, /<title>([^<]+)<\/title>/g, "title", p);
  const desc = one(html, /<meta name="description" content="([^"]+)">/g, "description", p);
  assert.equal(one(html, /<link rel="canonical" href="([^"]+)">/g, "canonical", p), z.SITE + p);
  assert.equal(one(html, /<meta property="og:url" content="([^"]+)">/g, "og:url", p), z.SITE + p);
  one(html, /<h1[ >]([\s\S]*?)<\/h1>/g, "h1", p);
  assert(!/noindex/i.test(html), p + ": noindex");
  assert.equal(locs.filter(u => u === z.SITE + p).length, 1, p + ": sitemap に1回");
  assert(desc.length >= 50 && desc.length <= 130, `${p}: 説明の長さ ${desc.length}`);
  for (const [map, v, what] of [[titles, title, "題名"], [descs, desc, "説明"], [bodies, text(html.split("<main")[1].split("</main>")[0]), "本文"]]) {
    assert(!map.has(v), `${p}: ${what}が ${map.get(v)} と同じ`); map.set(v, p);
  }
  // 構造化データは読めるJSONで、パンくずの最後がこのページ
  const data = JSON.parse(one(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, "JSON-LD", p));
  const crumb = data["@graph"].find(x => x["@type"] === "BreadcrumbList");
  assert.equal(crumb.itemListElement.at(-1).item, z.SITE + p);
  assert(data["@graph"].some(x => /WebPage|CollectionPage/.test(x["@type"]) && x.url === z.SITE + p));
  // 共有用の絵は今ある絵
  const og = one(html, /<meta property="og:image" content="([^"]+)">/g, "og:image", p);
  assert(og.startsWith(z.SITE) && tracked.has(og.slice(z.SITE.length)), p + ": og:image " + og);
  // サイト内のリンクと絵は実在する
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const ref = m[1];
    if (/^(https?:|#|mailto:)/.test(ref)) continue;
    const clean = ref.split("#")[0];
    const file = path.posix.normalize(p + clean);
    assert(!file.startsWith(".."), `${p}: 外に出るリンク ${ref}`);
    const target = file === "" || file === "./" || file === "." ? "index.html" : file.endsWith("/") ? file + "index.html" : file;
    assert(fs.existsSync(path.join(root, target)), `${p}: リンク先が無い ${ref}`);
    if (/\.(webp|png|jpe?g|svg)$/.test(target)) assert(tracked.has(target), `${p}: 新しい絵 ${target}`);
  }
  assert(html.includes(`'${"G-CX2WH9VGQ5"}'`) && (html.match(/googletagmanager\.com\/gtag\/js/g) || []).length === 1, p + ": GAのタグは今の1つ");
  assert.equal((html.match(new RegExp(R.replace(/\./g, "\\.") + "zukan/zukan\\.js", "g")) || []).length, 1);
  const main = text(html.split("<main")[1].split("</main>")[0]);
  assert(!banned.test(main.replace(/効果を約束するものではありません/g, "")), `${p}: 効き目の言い切り ${(main.match(banned) || [])[0]}`);
}
for (const [p, html] of members) {
  const c = z.C[+p.slice(6, 9) - 1], main = html.split("<main")[1].split("</main>")[0], t = text(main);
  for (const v of [c.name, c.stone, c.date, c.group, c.look, c.trig, ...c.pers.split("。").filter(Boolean)]) assert(html.includes(v.replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]))), `${p}: ${v} が無い`);
  // 読み物の「加工の記録を確認」等は編集メモではない。本文を原稿と照合する。
  const r = require("../data/readings.json").find(x=>x.stone===c.stone);
  const article=main.match(/<section class="card pad" id="reading">[\s\S]*?<\/section>/)?.[0] || "";
  assert.equal(Boolean(article),Boolean(r),p);
  if(r){
    const paragraphs=[...article.matchAll(/<p>(.*?)<\/p>/g)].map(m=>text(m[1]));
    assert.deepEqual(paragraphs.slice(0,-2),r.body.map(text),p);
    assert(!/要確認|検討中|掲載外|部内メモ/.test(text(article)),p);
  }
  const scene=main.match(/<details class="card pad" id="club-story">[\s\S]*?<\/details>/)?.[0] || "";
  const addition=main.match(/<section class="card pad" id="stone-observation">[\s\S]*?<\/section>/)?.[0] || "";
  const story=require("../data/reading1190/stories.json")[c.n-1];
  const note=require("../data/reading1190/notes.json").find(x=>x.n===c.n);
  assert.equal(text(scene),"部室のひとこま"+text(story.ja),p);
  assert.equal(Boolean(note),Boolean(addition),p);
  if(note)for(const part of note.body)assert(text(addition).includes(text(part)),p);
  assert(!/要確認|検討中|掲載外|部内メモ/.test(text(scene+addition)),p);
  assert(!leaked.test(text(main.replace(article,"").replace(scene,"").replace(addition,"")).replace(/利用前と購入前に保護者の同意が必要です|AIへの送信に同意が必要です/g, "")), `${p}: 部内メモが出ている ${(t.match(leaked) || [])[0]}`);
  // 似た石の子は自分以外の3人
  const sim = main.split("似た石の子</h2>")[1].split("</ul>")[0];
  const ids = [...sim.matchAll(/href="\.\.\/\.\.\/zukan\/(\d{3})\/"/g)].map(m => +m[1]);
  assert.equal(ids.length, 3, p); assert.equal(new Set(ids).size, 3, p); assert(!ids.includes(c.n), p);
  // 「この子と話す」は今サイトで使っている2つのリンクだけ
  const talk = [...main.matchAll(/<a class="btn pri" href="([^"]+)"[^>]*data-talkbtn="([a-z_]+)">([^<]+)<\/a>/g)].map(m => m.slice(1));
  assert.deepEqual(talk, [[z.APPSTORE_URL, "app_store", "この子と話す（App Store）"], [z.PLAY_URL, "google_play", "この子と話す（Google Play）"]], p);
  // 367は冒頭で人数、詳細で1日ごとの上限を案内する。両方を全ページで確認。
  assert.match(t, /13歳以上.*無料で話せるのは推し1人です。.*18歳未満.*保護者の同意.*AIへの送信に同意.*無料.*1日.*上限.*アプリ内購入/, p);
}
// 3. 一覧: 色14・月12の合計が合う
const count = re => pages.filter(([p]) => re.test(p)).reduce((n, [, h]) => n + (h.split("<main")[1].match(/class="zk-row"/g) || []).length, 0);
assert.equal(count(/^zukan\/color\/[a-z-]+\/$/) + (pages.find(([p]) => p === "zukan/color/")[1].match(/class="zk-row"/g) || []).length, 369, "色の一覧の合計");
assert.equal(count(/^zukan\/birthday\/\d\d\/$/), 369, "誕生月の一覧の合計");
assert.equal((pages.find(([p]) => p === "zukan/stones/")[1].match(/<li><a href="\.\.\/\.\.\/zukan\/\d{3}\/">/g) || []).length, 369, "石の名前の一覧");

// 4. 文の使い回し: 部員ページどうしで、紹介の段落がまるごと同じものは無い
const intros = new Map();
for (const c of z.C) for (const s of z.intro(c)) { assert(!intros.has(s), `紹介の段落が同じ: No.${c.n} と No.${intros.get(s)}`); intros.set(s, c.n); }

// 5. 診断結果のボタンと計測の名前
const app = read("app.js"), zjs = read("zukan/zukan.js");
assert.equal((app.match(/\$\{quizTalk\(c\)\}/g) || []).length, 1, "診断結果のボタンは1か所");
assert.equal((app.split("function quizTalk")[1].split("function talkCard")[0].match(/data-talkbtn=/g) || []).length, 1, "ボタンは1つ");
for (const [name, src] of [["app.js", app], ["zukan.js", zjs]]) {
  const calls = [...src.matchAll(/gtag\("event",\s*"talk_button_click",\s*\{([\s\S]*?)\}\)/g)];
  assert.equal(calls.length, 1, name + ": talk_button_click は1回");
  const keys = [...calls[0][1].matchAll(/(\w+)\s*:/g)].map(m => m[1]).filter(k => k !== "https");
  for (const k of keys) assert(["send_to", "talk_entry", "talk_store", "page_location", "page_title", "page_referrer"].includes(k), name + ": 送る項目 " + k);
  assert(!/QS\.|\.value|localStorage|c\.n\b|c\.name/.test(calls[0][1]), name + ": 入力や番号を送っている");
}
console.log(`zukan-static OK: ${pages.length}ページ（部員369・一覧30）、題名・説明・本文・正規URLの重なり0、sitemap ${locs.length}行`);
