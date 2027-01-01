'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Core=require('./core');
const {deepStages,digGame,digResult,rescueDepth}=require('./stage-core');
const make=id=>new (digGame(Core,deepStages[id-6].goal))({seed:2,color:'透明'});

test('追加5面は7列専用で、別々の目標を一つだけ持つ',()=>{
  assert.deepEqual(deepStages.map(s=>s.id),[6,7,8,9,10]);
  assert.equal(new Set(deepStages.map(s=>s.goal.type)).size,5);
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
