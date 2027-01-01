// 図鑑の静かなページと、診断結果の「この子と話す」を Chromium で確かめる。
// リポジトリの一番上で: CHROMIUM=/usr/bin/chromium node tests/zukan.cjs
// 外への通信はすべて止める（ストアも開かない）。SHOTS=フォルダ で画面の写真を残す。ZUKAN_SEED で無作為の種を変える。
"use strict";
const { chromium } = require("playwright");
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const root = path.resolve(__dirname, "..");
const origin = "https://local.invalid";
const z = require("../tools/build_zukan.cjs");
const AP = z.APPSTORE_URL, GP = z.PLAY_URL;
const SHOTS = process.env.SHOTS;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

// 種つきの無作為（毎回同じ20人。種を変えれば別の20人）
let seed = +(process.env.ZUKAN_SEED || 20261227);
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
const picks = []; while (picks.length < 20) { const n = 1 + Math.floor(rnd() * 369); if (!picks.includes(n)) picks.push(n); }
const pad3 = n => String(n).padStart(3, "0");
const LISTS = ["zukan/", "zukan/stones/", "zukan/color/", "zukan/color/green/", "zukan/color/gold-silver/", "zukan/birthday/", "zukan/birthday/02/"];

async function open(browser, { width, ua = "Desktop", height = 800 }) {
  const page = await browser.newPage({ viewport: { width, height }, userAgent: ua, isMobile: ua !== "Desktop", hasTouch: ua !== "Desktop", serviceWorkers: "block" });
  const log = { errors: [], outside: [], bytes: 0, files: [] };
  page.setDefaultTimeout(8000);
  page.on("pageerror", e => log.errors.push(String(e)));
  page.on("popup", () => log.errors.push("popup"));
  await page.route("**/*", r => {
    const u = new URL(r.request().url());
    if (u.origin !== origin || r.request().method() !== "GET") { log.outside.push(u.host); return r.abort(); }
    let rel = decodeURIComponent(u.pathname); if (rel.endsWith("/")) rel += "index.html";
    const file = path.resolve(root, "." + rel);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { log.errors.push("404 " + rel); return r.abort(); }
    const size = fs.statSync(file).size; log.bytes += size; log.files.push([rel, size]);
    return r.fulfill({ path: file });
  });
  return { page, log };
}
// 画面の点検。倍率 1.5 は、全部の文字を1.5倍にした状態
async function inspect(page, label) {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth, out = { over: 0, small: [], clipped: [], noAlt: 0, h1: 0, order: [], heads: [] };
    out.over = Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) - vw;
    out.h1 = document.querySelectorAll("h1").length;
    out.heads = [...document.querySelectorAll("main h1,main h2,main h3")].map(h => +h.tagName[1]);
    out.noAlt = [...document.querySelectorAll("img:not([alt])")].length;
    const shown = e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && e.checkVisibility({ checkVisibilityCSS: true }); }; // 閉じた「くわしく」の中は数えない
    for (const e of document.querySelectorAll("a,button,summary")) {
      if (!shown(e) || e.classList.contains("zk-skip")) continue;
      const b = e.getBoundingClientRect();
      if (b.right > vw + 1 || b.left < -1) out.clipped.push("外: " + e.textContent.trim().slice(0, 20));
      // 文の途中の文字リンクは押す所の決まりの外（WCAG 2.5.8 の例外）
      const inline = getComputedStyle(e).display === "inline";
      if (!inline && (b.height < 44 || b.width < 44)) out.small.push(`${Math.round(b.width)}x${Math.round(b.height)} ${e.textContent.trim().slice(0, 16) || e.getAttribute("aria-label")}`);
    }
    for (const e of document.querySelectorAll("main *,.tabs a,.ft *")) {
      if (!shown(e) || !e.childNodes.length) continue;
      const cs = getComputedStyle(e);
      if (/hidden|clip/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 1 && e.textContent.trim() && !e.querySelector("img")) out.clipped.push("切れ: " + e.textContent.trim().slice(0, 20));
    }
    // 読み上げの順: 本文の中で、後に書いた見出し・段落が前より上に来ていない
    let last = -1e9;
    for (const e of document.querySelectorAll("main h1,main h2,main p,main dl,main ul")) {
      if (!shown(e)) continue; const top = e.getBoundingClientRect().top + scrollY;
      if (top < last - 400) out.order.push(e.tagName + ":" + e.textContent.trim().slice(0, 14)); last = Math.max(last, top);
    }
    return out;
  });
  assert(r.over <= 1, `${label}: 横にはみ出し ${r.over}px`);
  assert.deepEqual(r.clipped, [], label);
  assert.deepEqual(r.small, [], `${label}: 44px未満`);
  assert.equal(r.h1, 1, label + ": h1");
  assert.equal(r.noAlt, 0, label + ": alt");
  assert.equal(r.heads[0], 1, label + ": 最初の見出しはh1");
  assert(r.heads.every((h, i) => i === 0 || h - r.heads[i - 1] <= 1), label + ": 見出しの段が飛ぶ");
  assert.deepEqual(r.order, [], label + ": 見た目と読む順がずれる");
}
const bigger = page => page.evaluate(() => { const m = new Map(); for (const e of document.querySelectorAll("body *")) m.set(e, parseFloat(getComputedStyle(e).fontSize)); for (const [e, s] of m) e.style.fontSize = s * 1.5 + "px"; });
const events = page => page.evaluate(() => Array.from(window.dataLayer || []).map(a => Array.from(a)).filter(a => a[0] === "event").map(a => [a[1], a[2]]));
async function pressCentered(page, locator) {
  const point = await locator.evaluate(async el => {
    el.scrollIntoView({block:"center",behavior:"instant"});
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const r=el.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
    if (!el.contains(document.elementFromPoint(x,y))) throw Error("ボタンが隠れています");
    return [x-visualViewport.offsetLeft,y-visualViewport.offsetTop];
  });
  if (await page.evaluate(()=>navigator.maxTouchPoints>0)) await page.touchscreen.tap(...point);
  else await page.mouse.click(...point);
}
async function offlineDoor(page) {
  const before=page.url(), recorded=await events(page);
  await page.context().setOffline(true);
  const a=page.locator('[data-talkbtn]:visible').first();
  for(let n=0;n<2;n++)assert.equal(await a.evaluate(el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}))),false);
  assert.equal(page.url(),before);
  assert.equal(await page.locator('[data-talk-offline]').count(),1);
  assert.deepEqual(await events(page),recorded);
  await page.context().setOffline(false);
  await page.locator('[data-talk-offline]').waitFor({state:'detached'});
}
const noNav = page => page.evaluate(() => document.addEventListener("click", e => { if (e.target.closest("[data-talkbtn]")) e.preventDefault(); }));

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const weights = [];
  try {
    // 1. 無作為20人 + 一覧: 360 / 393、文字1.5倍、読む順
    for (const [ua, width] of [["Android", 360], ["iPhone", 393]]) {
      for (const p of [...picks.map(n => `zukan/${pad3(n)}/`), ...LISTS]) {
        const { page, log } = await open(browser, { width, ua });
        await page.goto(`${origin}/${p}`);
        await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important}" });
        const first = log.bytes, n1 = log.files.length, html = log.files[0][1];
        await inspect(page, `${p} ${width}`);
        if (SHOTS && width === 360) await page.screenshot({ path: path.join(SHOTS, p.replace(/\//g, "_") + "360.png"), fullPage: true });
        await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 30)); } scrollTo(0, 0); });
        await page.waitForLoadState("networkidle");
        if (width === 360) weights.push({ p, html, first, firstFiles: n1, all: log.bytes, shared: log.files.filter(f => /style\.css|zukan\.(css|js)|logo\.webp/.test(f[0])).reduce((n, f) => n + f[1], 0) });
        // 読み上げ: 目印（ヘッダー・メニュー・本文・フッター）と、本文の最初の見出し
        const aria = await page.locator("body").ariaSnapshot();
        assert(aria.indexOf("main") < aria.indexOf("contentinfo") && aria.indexOf("heading") > aria.indexOf("main"), p + ": 目印の順");
        if (/\d{3}\/$/.test(p)) {
          const c = z.C[+p.slice(6, 9) - 1];
          const heads = await page.locator("main h1, main h2").allInnerTexts();
          const reading=require("../data/readings.json").find(x=>x.stone===c.stone);
          const focus=require("../tools/search226.cjs")(p,c,reading);
          if(focus)assert.equal(heads[0].replace(/\s/g,""),(c.name+focus.subject).replace(/\s/g,""));
          const extraNote=require("../data/reading1190/notes.json").find(x=>x.n===c.n);
          assert.deepEqual(heads, [focus?heads[0]:c.name, "プロフィール", `担当の石「${c.stone}」`, "この子と話す", ...(reading ? [c.stone+"｜"+reading.title] : []), "似た石の子",...(extraNote?[extraNote.title]:[])], p);
          // 押せるボタンは、その端末のストア1つだけ
          const links = await page.locator("[data-talkbtn]:visible").evaluateAll(a => a.map(x => x.href));
          assert.deepEqual(links, [ua === "iPhone" ? AP : GP], p);
        }
        await bigger(page);
        await inspect(page, `${p} ${width} 文字1.5倍`);
        if (SHOTS && width === 360 && /\d{3}\/$/.test(p) && picks.indexOf(+p.slice(6, 9)) < 3) await page.screenshot({ path: path.join(SHOTS, p.replace(/\//g, "_") + "360_x15.png"), fullPage: true });
        assert.deepEqual(log.errors, [], p);
        // 外へ出ようとしたのは、今のタグ（Googleアナリティクス）と今の書体だけ
        assert.deepEqual([...new Set(log.outside)].sort(), ["fonts.googleapis.com", "www.googletagmanager.com"], p);
        await page.close();
      }
    }
    // 2. 画面を1.5倍に拡大したのと同じ幅（360÷1.5=240）でもはみ出さない
    for (const p of [`zukan/${pad3(picks[0])}/`, "zukan/", "zukan/birthday/02/"]) {
      const { page } = await open(browser, { width: 240, ua: "Android" });
      await page.goto(`${origin}/${p}`);
      const over = await page.evaluate(() => Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) - document.documentElement.clientWidth);
      assert(over <= 1, `${p} 幅240: はみ出し ${over}`);
      await page.close();
    }
    // 3. 図鑑のボタンの計測: 決まった名前1つ、決まった言葉だけ
    for (const [ua, width, stores] of [["Android", 360, ["google_play"]], ["iPhone", 393, ["app_store"]], ["Desktop", 1000, ["app_store", "google_play"]]]) {
      const { page, log } = await open(browser, { width, ua });
      await page.goto(`${origin}/zukan/${pad3(picks[1])}/`);
      await offlineDoor(page);
      await noNav(page);
      assert.deepEqual(await page.locator("[data-talkbtn]:visible").evaluateAll(a => a.map(x => x.dataset.talkbtn)), stores);
      for (const s of stores) await page.locator(`[data-talkbtn="${s}"]`).click();
      assert.deepEqual(await events(page), stores.map(s => ["talk_button_click", { send_to: "G-CX2WH9VGQ5", talk_entry: "zukan_page", talk_store: s }]));
      // メニューは鍵盤でも開け閉めできる
      await page.locator("#menuBtn").focus(); await page.keyboard.press("Enter");
      assert.equal(await page.locator("#drawer").isVisible(), true);
      await page.keyboard.press("Escape");
      assert.equal(await page.locator("#drawer").isVisible(), false);
      assert.deepEqual(log.errors, []);
      await page.close();
    }
    // 4. 診断結果: ボタンは1つ、44px以上、答えや誕生日は送らない
    for (const [ua, width, store, href] of [["Android", 360, "google_play", GP], ["iPhone", 393, "app_store", AP], ["Desktop", 320, "zukan_page", null], ["Desktop", 360, "zukan_page", null], ["Desktop", 430, "zukan_page", null], ["Desktop", 1000, "zukan_page", null]]) {
      for (const big of [false, true]) {
        const { page, log } = await open(browser, { width, ua });
        if (ua === "Desktop" && width <= 430) await page.addInitScript(() => { Math.random = () => 0.45; });
        await page.goto(`${origin}/#/quiz`);
        await page.selectOption("#qbm", "2"); await page.selectOption("#qbd", "14");
        await page.locator('[data-sex="m"]').click();
        for (let i = 0; i < 8; i++) await page.locator(".opt").nth(i % 4).click();
        await page.locator(".qr-main").waitFor();
        await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important}" });
        if (big) await bigger(page);
        const btn = page.locator("[data-talkbtn]");
        assert.equal(await btn.count(), 1);
        assert.equal(await page.locator(".qr-talk a").count(), 1, "ストアのリンクは1つ");
        assert.equal(await btn.innerText(), "この子と話す ›");
        const n = +(await page.locator(".qr-main [data-oshi-big]").getAttribute("data-oshi-big"));
        assert.equal(await btn.getAttribute("href"), href || `zukan/${pad3(n)}/#talk`);
        assert(fs.existsSync(path.join(root, "zukan", pad3(n), "index.html")));
        const box = await btn.boundingBox();
        assert(box.height >= 44 && box.width >= 44, `診断 ${width}: ${box.width}x${box.height}`);
        // じゃまにならない: 結果の名前・説明・推し登録より下、ほかのボタンに重ならない
        const pos = await page.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect(); return { main: y(".qr-main").bottom, talk: y(".qr-talk").top, talkB: y(".qr-talk").bottom, next: y(".qr-bday, .qr-share").top, over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          card: Math.max(...[document.querySelector(".qr-talk"), ...document.querySelectorAll(".qr-talk *")].map(e => Math.max(e.getBoundingClientRect().right - y(".qr-main").right, e.scrollWidth - e.clientWidth))) }; });
        // 文字1.5倍でも、診断の見出しを含めてページ全体が画面内に収まること。
        assert(pos.main <= pos.talk + 1 && pos.talkB <= pos.next + 1 && pos.card <= 1 && pos.over <= 1, JSON.stringify(pos));
        assert.match(await page.locator(".qr-talk").innerText(), /13歳以上/);
        await page.waitForLoadState("networkidle");
        await page.evaluate(()=>document.fonts.ready);
        console.log("quiz",ua,big,n);
        await pressCentered(page,page.locator(".qr-talk summary"));
        assert(await page.locator(".qr-talk [data-talk-conditions]").isVisible());
        assert.match(await page.locator(".qr-talk [data-talk-conditions]").innerText(), /18歳未満.*保護者の同意/s);
        if (SHOTS && !big) await page.screenshot({ path: path.join(SHOTS, `quiz_${width}.png`), fullPage: true });
        if (SHOTS && big && width === 360) await page.screenshot({ path: path.join(SHOTS, `quiz_${width}_x15.png`), fullPage: true });
        await offlineDoor(page);
        await noNav(page);
        await pressCentered(page,btn);
        const ev = (await events(page)).filter(e => e[0] === "talk_button_click");
        assert.deepEqual(ev, [["talk_button_click", { talk_entry: "quiz_result", talk_store: store, page_location: "https://nigihayahi03.com/ishiken369/", page_title: "いしけん！", page_referrer: "" }]]);
        // ほかの計測にも、誕生日・性別・部員の番号は入らない
        const all = JSON.stringify(await page.evaluate(() => Array.from(window.dataLayer).map(a => Array.from(a))));
        assert(!/"2月14日"|bm|bd|sex|qbm|girl\//.test(all), all);
        assert.deepEqual(log.errors, []);
        await page.close();
      }
    }
    // 5. 重さ（自分のサイトのファイルだけ。Googleの書体とタグは外なので別）
    const m = weights.filter(w => /\d{3}\/$/.test(w.p)), kb = n => (n / 1024).toFixed(0);
    const avg = k => m.reduce((n, w) => n + w[k], 0) / m.length, max = k => Math.max(...m.map(w => w[k]));
    console.log(`部員ページ ${m.length}件の重さ(KB): HTML 平均${kb(avg("html"))} 最大${kb(max("html"))} / 開いた時 平均${kb(avg("first"))} 最大${kb(max("first"))} / 下まで見た時 平均${kb(avg("all"))} 最大${kb(max("all"))} / うち共通(CSS・JS・ロゴ) ${kb(m[0].shared)}`);
    for (const w of weights.filter(w => !/\d{3}\/$/.test(w.p))) console.log(`一覧 ${w.p}: HTML ${kb(w.html)}KB / 開いた時 ${kb(w.first)}KB / 下まで ${kb(w.all)}KB`);
    assert(max("first") < 400 * 1024 && max("all") < 500 * 1024, "部員ページが重すぎる");
    console.log(`zukan OK: 無作為の部員 ${picks.map(pad3).join(" ")} と一覧${LISTS.length}を 360/393・文字1.5倍で確認`);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
