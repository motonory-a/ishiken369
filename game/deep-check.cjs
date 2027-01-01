'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Core=require('./core');
const {deepStages,digGame,digResult,rescueDepth}=require('./stage-core');
const make=id=>new (digGame(Core,deepStages[id-6].goal))({seed:2,color:'透明'});

test('追加15面は7列専用で、別々の目標を一つだけ持つ',()=>{
  assert.deepEqual(deepStages.map(s=>s.id),Array.from({length:15},(_,i)=>i+6));
  assert.equal(new Set(deepStages.map(s=>s.goal.type)).size,15);
  for(const row of deepStages){
    assert(!row.terrain&&!row.event&&row.goal.hint&&row.goal.count>0);
    assert(make(row.id) instanceof Core.Game);
    assert.equal(make(row.id).rows[0].length,7);
    assert(require('node:fs').existsSync(require('node:path').join(__dirname,row.background)));
  }
});
test('油、3連鎖、塊、技は実際に起きた回数だけ',()=>{
  const oil=make(6);
  oil.rows[1][2]={t:'O',hp:1};
  oil.breakCell(1,2);oil.breakCell(1,2);
  assert.equal(oil.tally,1);
  const streak=make(7);
  for(let k=0;k<12;k++)streak.gem(1,1,'白');
  assert.equal(streak.tally,1);
  streak.combo=0;
  for(let k=0;k<3;k++)streak.gem(1,1,'白');
  assert.equal(streak.tally,2);
  const cluster=make(8);
  for(let r=0;r<5;r++)cluster.rows[r]=Array.from({length:7},()=>({t:0}));
  for(let i=0;i<5;i++)cluster.rows[1][i]={t:'G',c:'黄',hp:1};
  for(let i=0;i<4;i++)cluster.rows[3][i]={t:'G',c:'黄',hp:1};
  cluster.breakCell(3,1);assert.equal(cluster.tally,0);
  cluster.breakCell(1,1);assert.equal(cluster.tally,1);
  const skill=make(9);
  skill.useSkill();assert.equal(skill.tally,0);
  skill.gauge=100;skill.useSkill();skill.useSkill();
  assert.equal(skill.tally,1);
});
test('50mの境界、同一区間での重複、底の外を区別',()=>{
  const g=make(10);
  for(const [depth,combo,expected] of [[49,19,0],[49,20,1],[49,21,1],[50,22,2],[299,20,3],[300,20,3]]){
    g.depth=depth;g.emit('gem',{combo});
    assert.equal(g.tally,expected);
  }
});
for(const row of deepStages)test(row.id+'面は到達、目標、残灯の3つがそろった時だけ成功',()=>{
  for(const [offset,lamp,expected] of [[-1,100,false],[0,0,false],[0,60,true],[1,59,true]]){
    const g=make(row.id);
    g.gen(rescueDepth+18);
    g.tally=row.goal.count+offset;g.best=12;
    g.update(0,null);assert.equal(g.over,false);
    Object.assign(g,{lamp,lampMax:100,depth:rescueDepth});
    Object.assign(g.p,{r:rescueDepth,y:rescueDepth,d:.01,t:.01});
    g.update(0,null);g.update(.1,'down');
    assert.equal(g.clear,expected);
    assert.equal(g.ev.filter(e=>e.k==='over').length,1);
    assert.equal(digResult(row,g).stars,expected?(lamp===60?3:2):0);
  }
});
test('11〜18面の上下限と三色のリセット',()=>{
  for(const [id,key,bad,good] of [
    [11,'gem',{c:1},{c:6}],[12,'cluster',{n:5,c:2},{n:5,c:3}],
    [16,'cluster',{n:7},{n:8}],[17,'dig',{t:'G'},{t:'S'}]]){
    const g=make(id);
    g.emit(key,bad);assert.equal(g.tally,0);
    g.emit(key,good);assert.equal(g.tally,1);
  }
  const p=make(13);
  for(const col of [1,1,2,3,2,3])p.emit('gem',{col});
  assert.equal(p.tally,1);assert.equal(p.shades.size,2);
  p.emit('gem',{col:1});assert.equal(p.tally,2);
  const d=make(14);d.lampMax=100;
  for(const lamp of [81,80]){d.lamp=lamp;d.emit('skill',{})}
  assert.equal(d.tally,1);
  const o=make(15);
  for(const combo of [9,10]){o.combo=combo;o.emit('oil',{})}
  assert.equal(o.tally,1);
  const h=make(18);
  for(const [depth,combo] of [[149,15],[150,14],[150,15],[150,16]]){
    h.depth=depth;h.emit('gem',{combo});
  }
  assert.equal(h.tally,1);
});
test('19・20面は50mごとの重複を除き、次の区間に途中の列を持ち越さない',()=>{
  const a=make(19);
  for(const depth of [0,49,50,299,300]){a.depth=depth;a.emit('skill',{})}
  assert.equal(a.tally,3);
  const b=make(20);
  for(const depth of [49,50,99,100,101,300]){
    b.depth=depth;
    for(const c of (depth===49?[1,2,3,4,5,6]:depth===50?[0]:[0,1,2,3,4,5,6,6]))b.emit('gem',{c});
    assert.equal(b.tally,depth<=50?0:depth===99?1:2);
  }
});
