const {test}=require('node:test');
const assert=require('node:assert/strict'),Core=require('./core');
const {moreStages,moreProgress,digGame,rescueDepth}=require('./stage-core');
const make=id=>new (digGame(Core,moreStages[id-21].goal))({seed:2,color:'透明'});
test('10面に1目標ずつ。日英のヒントとルールが全てある',()=>{
  assert.deepEqual(moreStages.map(r=>r.id),[21,22,23,24,25,26,27,28,29,30]);
  assert.equal(new Set(moreStages.map(r=>r.goal.type)).size,10);
  for(const {id,goal,en} of moreStages){
    assert(goal.text.includes(String(goal.count))&&goal.hint);
    assert(en.length===4&&en[1].includes(String(goal.count)));
    for(const english of [false,true]){
      const g=make(id);
      assert(moreProgress(g,goal.type,english));
    }
  }
});
for(const {id,goal} of moreStages)test(id+'面の境界・終了後の加算なし',()=>{
  for(const [offset,lamp,expected] of [[-1,100,false],[0,0,false],[0,60,true],[1,59,true]]){
    const g=make(id);
    g.gen(rescueDepth+18);
    g.tally=goal.count+offset;g.best=12;
    g.update(0,null);assert.equal(g.over,false);
    Object.assign(g,{lamp,lampMax:100,depth:rescueDepth});
    Object.assign(g.p,{r:rescueDepth,y:rescueDepth,d:.01,t:.01});
    g.update(0,null);g.update(.1,'down');
    assert.equal(g.clear,expected);
    const before=g.tally;
    g.emit('gem',{combo:10,c:3,col:1});g.emit('oil',{});g.emit('skill',{});
    assert.equal(g.tally,before);
  }
});
function feed(g,events){
  for(const ev of events){
    if(typeof ev==='number'){g.depth=ev;continue}
    const [k,c=0,n=0]=ev;
    g.emit(k,{c,n,col:c,combo:n,t:c})
  }
  return g.tally
}
const oil=['oil'],rock=['dig','S'],skill=['skill'];
test('21〜23 左右の同じ端・岩以外・中央・4粒は対象外',()=>{
  assert.equal(feed(make(21),[0,0,3,6,6,0].map(c=>['gem',c])),2);
  assert.equal(feed(make(22),[rock,oil,oil,['dig','D'],rock,rock]),1);
  assert.equal(feed(make(23),[0,2,3,5,6].map(c=>['cluster',c,5]).concat([['cluster',1,4]])),1);
});
test('24〜27 色の持越し、油の重複、列と連鎖、深さ',()=>{
  const g=make(24);
  const colors=[0,1,2,2].map(c=>['gem',c]);
  assert.equal(feed(g,[49,...colors,50,['gem',3]]),0);
  assert.equal(feed(g,[...colors,...colors]),1);
  assert.equal(feed(make(25),[skill,oil,oil,skill,skill]),1);
  assert.equal(feed(make(26),[['gem',3,9],['gem',4,10],['gem',3,10]]),1);
  assert.equal(feed(make(27),[149,oil,150,oil]),1)
});
test('28〜30 同一50m内の複合条件、先後、重複、境界',()=>{
  const g=make(28);
  assert.equal(feed(g,[49,rock,rock,rock,50,oil,rock,rock]),0);
  assert.equal(feed(g,[rock,oil,100,rock,rock,rock,oil]),2);
  assert.equal(feed(make(29),[0,9,10,11,20,1,10].map(n=>['gem',0,n])),3);
  const all=Array.from({length:7},(_,c)=>['gem',c]);
  const f=make(30);
  assert.equal(feed(f,[49,...all,50,skill]),0);
  assert.equal(feed(f,[...all,...all,skill,100,...all,skill,300,...all,skill]),2);
});
