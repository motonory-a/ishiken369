// node tests/proof1264.cjs [--guides]  英語版は1201の1185反映分。ガイドは任意。
const assert=require('node:assert/strict');
const z=require('../tools/build_zukan.cjs');
const stories=require('../data/reading1190/stories.json');
const selected=process.argv.includes('--guides') || require('node:fs').existsSync(require('node:path').join(__dirname,'../data/next268/guides-001.json'));
const pages=new Map(z.pages());
assert.equal(pages.size,1197);
assert.equal(new Set(stories.map(r=>r.en)).size,369);
for(const [n,sample] of [
  [2,'A tiny backup knot'],[210,'What did I say after that yesterday?'],
  [226,'the first-year student’s shoulders'],[329,'a pair of pancakes with a sweet filling'],
  [338,'Both of them. To clap.'],[369,'Can I ask you all a favor?']
])assert(stories[n-1].en.includes(sample),n);
const guides=[];
for(const [p,h] of pages){
  assert(h.includes('G-CX2WH9VGQ5'),p);
  for(const [,n] of h.matchAll(/id="guide-(\d+)"/g)){
    assert(/^zukan\/(birthday|color|stones)\//.test(p),p);
    guides.push(+n);
  }
}
assert.deepEqual(guides.sort((a,b)=>a-b),Array.from({length:selected?30:0},(_,i)=>i+1));
console.log('1201 checks OK. Guides:',guides.length);
