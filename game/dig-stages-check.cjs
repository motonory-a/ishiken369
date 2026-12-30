const {test}=require('node:test');
const assert=require('node:assert/strict');
const Core=require('./core');
const {digGame,Run,rescueDepth}=require('./stage-core');
const rows=require('./stages.json');
const at=(id,seed=1)=>new (digGame(Core,rows[id-1].goal))({seed,color:'透明'});
function land(id,values) {
  const g=at(id);
  g.gen(rescueDepth+18);
  g.depth=rescueDepth-1;
  g.update(0,null);
  assert.equal(g.over,false);
  Object.assign(g,values);
  Object.assign(g.p,{r:rescueDepth,y:rescueDepth,d:0.01,t:0.01});
  g.update(0,null);
  assert(g.over);
  g.update(.1,'down');
  assert.equal(g.ev.filter(e=>e.k==='over').length,1);
  return g.clear;
}
test('到達前は成功せず、最長連鎖・残量・ひび岩・大結晶の境界で判定',()=>{
  assert(!land(2,{best:4}));
  assert(land(2,{best:5,combo:0}));
  assert(!land(3,{lampMax:122,lamp:60.99}));
  assert(land(3,{lampMax:122,lamp:61}));
  assert(!land(4,{cracks:2}));
  assert(land(4,{cracks:3}));
  assert(!land(5,{large:1,lamp:100}));
  assert(!land(5,{large:2,lamp:29.99}));
  assert(land(5,{large:2,lamp:30}));
  assert(!land(5,{large:2,lamp:0}));
});
test('3連鎖を1回と数え、切れてからの次の3連鎖で加算',()=>{
  const g=at(2);
  for (let n=0;n<8;n++) g.gem(0,0,'青');
  assert.equal(g.triples,1);
  g.update(1.3,null);
  for (let n=0;n<3;n++) g.gem(0,0,'青');
  assert.equal(g.triples,2);
  const result=Object.assign(new Run(rows[1],0),{clear:true,lamp:60,max:100,triples:15});
  assert.equal(result.stars,2);
  result.triples++;
  assert.equal(result.stars,3);
});
test('4面の光だけ。単なるひび、直掘り、斜め、同じ岩、別の面を除く',()=>{
  for (const id of [2,4]) {
    const g=at(id);
    for (let r=0;r<6;r++) for (let c=0;c<7;c++) g.set(r,c,{t:0});
    g.set(0,3,{t:'S',hp:2});
    g.act('down');
    assert.equal(g.at(0,3).hp,1);
    g.act('down');
    assert.equal(g.cracks,0);
    for(const c of [2,3])g.set(1,c,{t:'S',hp:2});
    for(let n=0;n<2;n++)g.gem(2,3,'青');
    assert.equal(g.cracks,0);
    for(let n=0;n<4;n++)g.gem(2,3,'青');
    assert.equal(g.cracks,id===4?1:0);
    assert.equal(g.at(1,2).t,'S');
  }
});
test('5面は異なる3×3を2つ以上用意。9粒を1個と数え、油も残す',()=>{
  for (let seed=1;seed<=30;seed++) {
    const g=at(5,seed);
    g.gen(rescueDepth+18);
    const sets=new Set(g.blocks.values());
    assert(sets.size>=2);
    for (const [r,b] of g.blocks) {
      for (let c=b.c;c<b.c+3;c++) {
        assert.equal(g.at(r,c).t,'G');
        assert.equal(g.at(r,c).c,b.col);
      }
    }
    assert(g.rows.slice(224,262).some(row=>row.some(q=>q.t==='O')));
    assert(!g.rows.flat().some(q=>q.t==='N'));
    const [r,b]=g.blocks.entries().next().value;
    g.breakCell(r,b.c);
    assert.equal(g.large,1);
    g.breakCell(r+1,b.c+1);
    assert.equal(g.large,1);
    const [y,z]=[...g.blocks].find(([,v])=>v!==b);
    g.breakCell(y,z.c);
    assert.equal(g.large,2);
  }
});
