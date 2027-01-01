// 入力は審査用の確定原稿。言語別ページを作ってから、該当する1人分だけ出力する。
const assert = require('node:assert/strict');
const stories = require('../data/reading1190/stories.json');
const notes = new Map(require('../data/reading1190/notes.json').map(item=>[item.n,item]));
const days = require('../data/reading1190/greetings.json');
assert.equal(stories.length,369);
assert.equal(notes.size,120);
assert.equal(Object.keys(days).length,366);
function observation(item,esc){
  const sources = item.sources.map(([name,link])=>{
    assert.equal(new URL(link).protocol,'https:');
    return '<a href="'+esc(link)+'">'+esc(name)+'</a>';
  });
  assert.equal(sources.length,2);
  return '<section class="card pad" id="stone-observation"><h2>'+esc(item.title)+'</h2>'+
    item.body.map(text=>'<p>'+esc(text)+'</p>').join('')+
    '<p>参考資料　'+sources.join(' ／ ')+'</p></section>';
}
module.exports = (pages,esc)=>pages.map(([path,html])=>{
  const lang=path.split('/')[0];
  if(/^(?:en\/|zh-hant\/)?zukan\/$/.test(path)){
    const prefix=lang==='zukan'?'../':'../../';
    const block='<aside id="greeting"></aside><script defer src="'+prefix+'data/reading1190/morning.js"></script>';
    html=html.replace('</h1>','</h1>'+block);
  }
  const member=/^(?:en\/)?zukan\/(\d{3})\/$/.exec(path);
  if(!member)return [path,html];
  const id=Number(member[1]),story=stories[id-1],english=lang==='en';
  assert.equal(story.n,id);
  const section='<details class="card pad" id="club-story"><summary style="cursor:pointer;min-height:44px">'+
    (english?'After School at the Gem Club':'部室のひとこま')+'</summary><p>'+esc(english?story.en:story.ja)+'</p></details>';
  // #54 の読み物30件は維持し、既存の短編だけを現稿へ一本化。
  html=html.replace(/<section class="card pad"><h2 class="sec-t">部室のひとこま<\/h2><p>[^<]*<\/p><\/section>/,'');
  html=html.replace('</h1>',end=>end+section);
  if(!english && notes.has(id))html=html.replace('</main>',end=>observation(notes.get(id),esc)+end);
  return [path,html];
});
