const z=require('../tools/build_zukan.cjs'),{translate}=require('../tools/intl.cjs'),assert=require('node:assert/strict');
const ja=z.pages().filter(([p])=>p.startsWith('zukan/'));
for(const lang of ['en','zh-hant']){
 const rows=z.C.map(c=>({n:c.n,stoneJa:c.stone,stone:'Mineral',name:'Member '+c.n,body:'Sample '+c.n,reviewed:true}));
 const make=a=>translate(ja,z.C,z.SITE,l=>l===lang?a:[]);
 assert.throws(()=>make([...rows,rows[0]]));assert.throws(()=>make([{...rows[0],reviewed:false}]));
 const full=make([...rows,{stoneJa:rows[0].stoneJa,stone:'Mineral',body:'Reading text',reviewed:true}]),out=full.slice(399);
 assert.equal(out.length,399);
 // Comparing two stones in a Japanese article must never add members to a foreign list.
 const injected=ja.map(([p,h])=>[p,p==='zukan/birthday/01/'?
   h.replace(/<body[^>]*>/, '$&<details id="guide-999"><a href="zukan/369/">test</a><a href="zukan/001/">test</a></details>'):h]);
 const target=lang+'/zukan/birthday/01/';
 assert.notEqual(injected.find(([p])=>p==='zukan/birthday/01/')[1],ja.find(([p])=>p==='zukan/birthday/01/')[1]);
 const pageFor=pages=>translate(pages,z.C,z.SITE,l=>l===lang?rows:[]).find(([p])=>p===target)[1];
 assert.equal(pageFor(injected),pageFor(ja));
 const targets=new Set(full.map(([p])=>z.SITE+p));
 for(const [p,h] of out){
 assert(h.includes('G-CX2WH9VGQ5')&&h.includes('hreflang="ja"')&&h.includes('og:image'));
 for(const [,url] of h.matchAll(/href="([^"]+)"/g))assert(targets.has(url),url);
 if(p.endsWith('001/'))assert(h.includes('Reading text'));
 }
 assert.equal((out.find(([p])=>p===lang+'/zukan/')[1].match(/\/zukan\/\d{3}\//g)||[]).length,369);
 assert(make(rows.slice(0,1)).every(([p,h])=>!p.startsWith(lang+'/')||!h.includes('zukan/002/')));
 console.log(lang,out.length,Math.max(...out.map(x=>Buffer.byteLength(x[1]))));
}
const trio=translate(ja,z.C,z.SITE,l=>[{n:1,stoneJa:z.C[0].stone,name:l==='en'?'Example':'範例',stone:'X',body:'Test',reviewed:true}]);
for(const [p,h] of trio.filter(([p])=>p.endsWith('001/'))) for(const l of ['ja','en','zh-Hant'])assert(h.includes('hreflang="'+l+'"'));
