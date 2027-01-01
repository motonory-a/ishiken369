const z=require('../tools/build_zukan.cjs'),assert=require('node:assert/strict');
const pages=new Map(z.pages()),guides=new Set(),short=[],seen=new Set();
for(const [url,h] of pages){
 for(const [,id] of h.matchAll(/id="guide-(\d+)"/g)){
  assert(!guides.has(id));guides.add(id);
 }
 if(!/^zukan\/\d+\/$/.test(url))continue;
 const n=+url.split('/')[1];
 const scene=h.match(/id="club-story">([\s\S]*?)<\/details>/);
 assert.equal(!!scene,true);
 if(scene){assert(!seen.has(scene[1]));seen.add(scene[1]);}
 if(!scene)short.push(n);
}
assert.equal(guides.size,30);assert.equal(seen.size,369);
assert(pages.get('zukan/stones/').includes('表面加工の有無は販売元の表示も見よう'));
assert(pages.get('zukan/birthday/04/').includes('比較'));
assert(pages.get('zukan/birthday/05/').includes('比較'));
console.log('pages',pages.size,'scenes',seen.size,'kept',short.length,'guides',guides.size);
