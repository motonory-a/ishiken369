// node tests/zh-hant-1106.cjs [--count] — audit the HTML to be served, including accessible labels.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {pages}=require('../tools/build_zukan.cjs');
const target=pages().filter(([p])=>p.startsWith('zh-hant/'));
assert.equal(target.length,399);
const stats={pages:target.length,japanese:0,oldLabel:0,repeatedPrefix:0};
for(const [p,expected] of target){
  const html=fs.readFileSync(p+'index.html','utf8');
  const ui=html.replace(/<script\b[^>]*>[^]*?<\/script>/g,'')
    .replace(/<a [^>]*lang="ja"[^>]*>日本語<\/a>/g,'');
  stats.japanese+=(ui.match(/[ぁ-ヿ]+|日本語|社員図鑑|誕生日|設定画|部員一覧/gu)||[]).length;
  const body=ui.split('<main>')[1];
  stats.oldLabel+=(body.match(/社員圖鑑|依顏色查詢|社員生日|天然石圖鑑/g)||[]).length;
  stats.repeatedPrefix+=(body.match(/<a [^>]*>天然石研究社｜/g)||[]).length;
  assert.match(html,/<head>[^]*?G-CX2WH9VGQ5/);
  assert.match(html,/lang="ja"[^>]*>日本語<\/a>/);
  assert.match(html,/lang="zh-Hant"/);
  if(!process.argv.includes('--count'))assert.equal(html,expected,p);
}
console.log(stats);
if(!process.argv.includes('--count'))assert.deepEqual(stats,{pages:399,japanese:0,oldLabel:0,repeatedPrefix:0});
