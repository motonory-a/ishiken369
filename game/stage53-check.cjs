const assert=require('node:assert/strict');
const {Run}=require('./stage-core'),{rng}=require('./core'),rows=require('./stages.json');
for(const r of rows.filter(r=>[2,5].includes(r.id))){
  const run=()=>new Run(r,0,rng(89));
  for(const [lamp,got,ok] of [[29.99,2,false],[30,2,true],[31,1,false]]){
    const g=run();
    g.round=r.terrain.length;
    g.large=got; g.best=got+3; g.lamp=lamp;g.finish();
    assert.equal(g.clear,r.id===2?got===2:ok);
  }
  for(const seed of Array.from({length:100},(_,i)=>i+1)){
    for(const aim of [true,false]){
      const g=new Run(r,aim?0:2,rng(seed));
      let round=0;
      while(g.phase!=='done'&&g.time<181){
        if(round!==g.round){
          round=g.round;
          if(aim){
            const rank=t=>['stone','single','pair','vein','oil','long','large'].indexOf(t.kind);
            const index=g.targets.indexOf([...g.targets].sort((a,b)=>rank(b)-rank(a))[0]);
            for(let i=0;i<20;i++)g.choose(index);
          }
        }
        g.tick(1/60);
      }
      assert.equal(g.clear,aim);
      if(aim)assert(g.time>=120&&g.time<=180);
    }
  }
  console.log('OK',r.name,'100 targeted, 100 straight, thresholds');
}
