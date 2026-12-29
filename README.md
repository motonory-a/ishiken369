# いしけん！〜天然石研究部〜

天然石を女の子にした369人の部員から、推しを見つけるサイトです。
公開: https://motonory-a.github.io/ishiken369/

## 図鑑の静かなページ（zukan/）

369人の1人1ページと、石の名前・色・誕生月の一覧は、`data/` から自動で作ります。手で直さないでください。

- 作り直す: `node tools/build_zukan.cjs`（`zukan/` と `sitemap.xml` を書き直します。1秒かかりません）
- 古いままか調べる: `node tools/build_zukan.cjs --check`
- 点検: `node tests/zukan-static.cjs` と `CHROMIUM=（Chromiumの場所） node tests/zukan.cjs`
- `data/chars.js`・`data/stone_photos.js`・`app.js` のストアのリンクや利用条件を変えたら、作り直してから保存します。
