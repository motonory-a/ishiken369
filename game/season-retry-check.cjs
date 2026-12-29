'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const S=require('./season');
const table=require('./seasons.json').slice();
const legacy=require('../_checks/next-season.json');
table.push({...legacy,games:{kororin:legacy.games.kororin}});
const time=day=>Date.parse(day+'T12:00:00+09:00');
function storage(mode){
  const data=new Map();
  return {mode,data,get length(){return data.size},key:i=>[...data.keys()][i],
    getItem(k){if(this.mode==='denied')throw Error('SecurityError');return data.get(k)??null},
    setItem(k,v){if(this.mode)throw Error('QuotaExceededError');data.set(k,v)}};
}
for(const game of ['hakkutsu','kororin']){
  for(const event of S.load(table,game))for(const mode of ['denied','full']){
    test(game+' '+event.id+' '+mode+' retains first award until storage recovers',()=>{
      const store=storage(mode),book=S.collection(game,store);
      const result={[event.rule.metric]:event.rule.min};
      const first=time(event.start),later=first+86400000;
      assert.equal(book.award(event,result,first),'session');
      assert.equal(book.award(event,result,later),'session');
      assert.deepEqual(book.list().map(i=>i.earned),[event.start]);
      assert.equal(store.data.size,0);
      store.mode=null;
      book.list(); // reopen collection, even if the event already ended
      assert.deepEqual(S.collection(game,store).list().map(i=>i.earned),[event.start]);
      assert.equal(book.award(event,result,later),'owned');
      assert.equal(store.data.size,1);
    });
  }
}
test('read outage after a persistent award never overwrites the original',()=>{
  const e=S.load(table,'hakkutsu')[0],store=storage(null);
  const a=S.collection('hakkutsu',store);
  a.award(e,{saved:1},time(e.start));
  store.mode='denied';
  a.award(e,{saved:1},time(e.end));
  assert.equal(a.list()[0].earned,e.start);
  store.mode=null;
  assert.equal(a.award(e,{saved:1},time(e.end)),'owned');
  assert.equal(a.list()[0].earned,e.start);
});
test('retry after a write failure uses the old snapshot without an intervening list',()=>{
  const e=S.load(table,'hakkutsu')[0],store=storage('full'),book=S.collection('hakkutsu',store);
  book.award(e,{saved:1},time(e.start));store.mode=null;
  book.award({...e,item:{...e.item,name:'changed'}},{saved:1},time(e.end));
  const copy=S.collection('hakkutsu',store).list()[0];
  assert.equal(copy.earned,e.start);assert.equal(copy.name,e.item.name);
});
test('blocked storage getter on first load can recover without a new game',()=>{
  const e=S.load(table,'hakkutsu')[0],store=storage(null);
  let blocked=true;
  const book=S.collection('hakkutsu',()=>{if(blocked)throw Error('SecurityError');return store});
  assert.equal(book.award(e,{saved:1},time(e.start)),'session');
  assert.equal(book.award(e,{saved:0},time(e.end)),'short');
  assert.equal(store.data.size,0);
  blocked=false;
  book.list();
  assert.equal(S.collection('hakkutsu',store).list()[0].earned,e.start);
});
test('an older persistent record wins over a second tab with no access',()=>{
  const e=S.load(table,'hakkutsu')[0],store=storage(null);
  S.collection('hakkutsu',store).award(e,{saved:1},time(e.start));
  store.mode='denied';
  const other=S.collection('hakkutsu',store);
  assert.equal(other.award(e,{saved:1},time(e.end)),'session');
  store.mode=null;
  assert.equal(other.list()[0].earned,e.start);
  assert.equal(store.data.size,1);
});
