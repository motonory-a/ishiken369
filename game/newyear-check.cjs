const test=require('node:test'),assert=require('node:assert/strict');
const S=require('./season'),table=require('./seasons.json');
const event=game=>S.load(table,game).find(e=>e.id==='newyear-2027');
const begin=Date.parse('2026-12-30T15:00Z'),end=Date.parse('2027-01-07T15:00Z');
test('発掘だけが大晦日から開く',()=>{
 const e=event('hakkutsu');
 assert.equal(e.start,'2026-12-31');
 assert.equal(S.within(e,begin-1),false);
 assert.equal(S.within(e,begin),true);
 assert.equal(S.within(event('kororin'),begin),false);
 assert.equal(event('kororin').start,'2027-01-01');
 assert.equal(S.within(e,end-1),true);
 assert.equal(S.within(e,end),false);
});
test('大晦日の獲得を年越し後も1個だけ保持。終了後に新規付与しない',()=>{
 const e=event('hakkutsu'),m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),key:i=>[...m.keys()][i],get length(){return m.size}};
 const first=S.collection('hakkutsu',store),result={saved:1};
 assert.equal(first.award(e,result,begin-1),'closed');
 assert.equal(first.award(e,{saved:0},begin),'short');
 assert.equal(first.award(e,result,begin),'earned');
 const again=S.collection('hakkutsu',store);
 assert.equal(again.award(e,result,begin+86400000),'owned');
 assert.deepEqual(again.list().map(i=>i.earned),['2026-12-31']);
 assert.equal(S.collection('hakkutsu',null).award(e,result,end),'closed');
});
test('ゲーム固有の開始日も検証する',()=>{
 for(const start of ['2026-12-32','2027-01-08','']){
  const rows=structuredClone(table);
  rows[0].games.hakkutsu.start=start;
  assert.throws(()=>S.load(rows,'hakkutsu'));
 }
});
test('お正月と節分の間は開催しない。ころりんはお正月のみ',()=>{
 assert.deepEqual(table.map(r=>r.id),['newyear-2027','setsubun-2027']);
 for(const game of ['hakkutsu','kororin']){
  const rows=S.load(table,game);
  for(const day of ['2027-01-08','2027-01-25',...(game==='kororin'?['2027-02-03']:[])])
   assert(!rows.some(row=>S.within(row,Date.parse(day+'T12:00:00+09:00'))));
 }
});
