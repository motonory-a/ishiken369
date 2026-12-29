'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const S=require('./season'),table=require('./seasons.json');
test('replacement art keeps original collection date and key',()=>{
 const mem=new Map(), bag=S.collection('hakkutsu',{getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)});
 const a=S.load(table,'hakkutsu')[0],ms=Date.parse('2026-12-31T12:00:00+09:00');
 assert.equal(bag.award(a,{saved:1},ms),'earned');
 const [b]=S.load([{...a,temporaryArt:false,background:'img/sun-v2.webp',gemArt:'img/gem-v2.webp'}],'hakkutsu');
 assert.equal(bag.award(b,{saved:1},ms+86400000),'owned');
 assert.deepEqual(bag.list().map(i=>[i.id,i.earned]),[[a.item.id,'2026-12-31']]);
 for(const gemArt of ['https://invalid.test/1.webp','img/../a.webp','data:','img/file.svg'])assert.throws(()=>S.load([{...a,gemArt}],'hakkutsu'));
});
test('stage-only picture can be used offline from a prepared cache',async()=>{
 const events={},self={registration:{scope:'https://local.test/ishiken369/'},addEventListener:(k,v)=>events[k]=v};
 const caches={open:async()=>({match:async()=>null}),match:async(req,opt)=>opt.cacheName==='hakkutsu-stage-v1'?'saved':null};
 vm.runInNewContext(require('node:fs').readFileSync(__dirname+'/../sw.js','utf8'),{self,caches,URL,location:new URL(self.registration.scope),fetch:async()=>{throw Error('offline')}});
 let response;
 const fetchImage=path=>{events.fetch({request:{method:'GET',url:self.registration.scope+path},respondWith:r=>response=r});return response};
 assert.equal(await fetchImage('game/img/gem-v2.webp'),'saved');
 await assert.rejects(fetchImage('img/test.webp'),/offline/);
});
