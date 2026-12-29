'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const S=require('./season'), table=require('./seasons.json').slice();
const legacy=require('../_checks/next-season.json');
table.push({...legacy,games:{kororin:legacy.games.kororin}});
const jst=s=>Date.parse(s+'+09:00');
function mock(){
  const data=new Map();
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),
    get length(){return data.size},key:i=>[...data.keys()][i]};
}
const dates=[
  ['2026-12-31','2027-01-01','2027-01-07','2027-01-08'],
  ['2027-01-24','2027-01-25','2027-02-03','2027-02-04']
];
for (const game of ['kororin','hakkutsu']) {
  const events=S.load(table,game);
  for (const [i,evt] of events.slice(0,2).entries()) {
    const bounds=game==='hakkutsu' && i===0 ? ['2026-12-30','2026-12-31',...dates[i].slice(2)] : game==='hakkutsu' ? ['2027-01-25','2027-01-26',...dates[i].slice(2)] : dates[i];
    bounds.forEach((date,n)=>{
      const ms=jst(date+(n===0||n===2?'T23:59:59.999':'T00:00:00'));
      test(game+' '+date,()=>{
        const open=n===1||n===2;
        assert.equal(S.within(evt,ms),open);
        const bag=S.collection(game,mock());
        assert.equal(bag.award(evt,{[evt.rule.metric]:evt.rule.min},ms),open?'earned':'closed');
        assert.equal(bag.list().length,Number(open));
      });
    });
    test(game+' '+evt.id+' 閾値・再取得・終了後の再起動',()=>{
      const store=mock(), t=jst(evt.start+'T12:00:00'), bag=S.collection(game,store);
      const result={[evt.rule.metric]:evt.rule.min};
      assert.equal(bag.award(evt,{[evt.rule.metric]:evt.rule.min-1},t),'short');
      assert.equal(bag.award(evt,result,t),'earned');
      assert.equal(bag.award(evt,result,t),'owned');
      assert.equal(bag.award(evt,result,t+20*86400000),'closed');
      assert.equal(S.collection(game,store).list()[0].name,evt.item.name);
      assert.equal(S.collection(game,store).list().length,1);
    });
  }
}
test('1行追加で両ゲームに反映、元の表を削除しても獲得品は残る',()=>{
  const copy=structuredClone(table[0]);
  delete copy.games.hakkutsu.start;
  copy.id='spring'; copy.item.id='spring-item'; copy.start='2027-03-01';copy.end='2027-03-02';
  const ext=[...table,copy],store=mock();
  for(const game of ['kororin','hakkutsu']){
    const [r]=S.load(ext,game).filter(x=>S.within(x,jst('2027-03-01T10:00:00')));
    assert.equal(r.id,'spring');
    assert.equal(S.collection(game,store).list().length,0);
    S.collection(game,store).award(r,{saved:1,best:3},jst('2027-03-01T10:00:00'));
  }
  ext.pop();
  assert.equal(S.collection('kororin',store).list()[0].id,'spring-item');
});
for(const drift of [-86400000,86400000]){
  test('時計ずれ '+drift+'ms、再同期・オフライン再起動',()=>{
    const store=mock(), base=jst('2027-01-07T23:59:59');
    let elapsed=0,wall=base+drift;
    const c=S.clock(store,()=>wall,()=>elapsed);
    assert(c.sync(new Date(base).toUTCString(),120));
    assert.equal(c.now(),base+120000);
    assert.equal(S.clock(store,()=>wall+5000,()=>0).now(),base+125000);
    assert.equal(c.sync(new Date(0).toUTCString(),601),false);
    assert.equal(c.now(),base+120000);
    assert(c.sync(new Date(base).toUTCString(),0));
    assert.equal(c.now(),base);
    elapsed+=1000;wall-=3600000;
    assert.equal(S.day(c.now()),'2027-01-08');
    assert.equal(S.clock(store,()=>base+drift+5000,()=>0).now(),base+5000);
    assert.equal(c.sync(null,null),false);
  });
}
test('新規オフライン、保存不可でも同じセッションで表示',()=>{
  const c=S.clock(null,()=>jst('2027-01-02T10:00:00'),()=>0);
  assert.equal(c.source,'device');
  const bag=S.collection('kororin',null);
  assert.equal(bag.award(S.load(table,'kororin')[0],{best:2},c.now()),'session');
  assert.equal(bag.list().length,1);
});
test('有料、重複、日付不正、未知の条件を拒否',()=>{
  for(const edit of [x=>x.item.free=false,x=>x.item.price=1,x=>x.start='2027-02-29',x=>x.games.kororin.metric='buy']){
    const r=structuredClone(table[0]);edit(r);assert.throws(()=>S.load([r],'kororin'));
  }
  assert.throws(()=>S.load([...table,table[0]],'kororin'));
});
