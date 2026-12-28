// node game/stage699-check.cjs (1/60秒、端末強化なしと最大、目標と固定位置を比較)
'use strict';
const assert=require('node:assert/strict');
const {Run}=require('./stage-core'),{rng}=require('./core');
const {fixed,table}=require('./stage610-players.cjs');
const fs=require('node:fs'), path=require('node:path');
const rows=require('./stages-699.json');
assert.deepEqual([...require('./stages.json'),...require('./stages-next.json'),...rows].map(r=>r.id),Array.from({length:20},(_,i)=>i+1));
for (const row of rows) {
  const {id,goal,mechanics:m,terrain}=row;
  assert.ok(fs.existsSync(path.join(__dirname,row.background)));
  if(m.friends) assert.equal(new Set(m.friends).size,terrain.flat().filter(k=>['cage','kcage'].includes(k)).length);
  for(let i=0;i<100;i++){
    const g=new Run(row,0,rng(700001+i*719));
    for(let j=1;j<=terrain.length;j++){
      assert.equal(new Set(g.cells.map(c=>c.x+','+c.y)).size,g.cells.length,id+' overlap '+j);
      assert.ok(g.cells.every(c=>c.x>=0&&c.x<7&&c.y>=0&&c.y<4));
      for(const t of g.targets){
        assert.equal(!!t.wilds,t.kind==='bow');
        assert.equal(!!t.cages,['cage','kcage'].includes(t.kind));
        assert.equal(!!t.darks,/^(kuro|kcage)/.test(t.kind));
      }
      if(j<terrain.length)g.next();
    }
  }
  const results={id,rounds:terrain.length};
  for(const plan of ['考えて選ぶ','左だけ','中央だけ','右だけ']){
    let win=0,stars=0;
    for(let i=0;i<300;i++){
      const seed=700001+i*719;
      const x=fixed(row,plan,seed);
      assert.ok(x.time<180);
      if(x.win){win++;assert.equal(x.round,terrain.length)}
      if(x.stars===3)stars++;
      if(plan==='考えて選ぶ')assert.ok(fixed(row,plan,seed,2).win,id+' upgraded '+seed);
    }
    results[plan]=win;
    if(plan==='考えて選ぶ'){
      results.stars=stars;
      assert.equal(win,300,id+' clear');
      assert.ok(stars>0,id+' stars');
    }else assert.ok(win<60,id+' fixed lane');
  }
  results.roles=table(row,300,700001).map(r=>r.clear);
  console.log(JSON.stringify(results));
}