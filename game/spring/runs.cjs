// node game/spring/runs.cjs [path to #64's game directory] [seed log.json]
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const Core=require('../core'), E=require('../stage-core'), chooseColumn=require('../deep-runs.cjs');
const rows=require('./stages.json'), log=[];
const count=1000;

// The previous courses in #64 (_checks/haru189.cjs, 1091fdac), for paired timings only.
const previous={
  'hina-2027':[['vein','pair','oil'],['oil','single','pair'],['pair','vein','single'],
    ['single','pair','vein'],['oil','single','stone'],['vein','single','pair'],
    ['pair','single','vein'],['oil','pair','single']],
  'hanami-2027':[['crack','single','pair'],['oil','pair','stone'],['pair','single','crack'],
    ['single','oil','pair'],['pair','crack','single'],['stone','single','oil'],
    ['crack','pair','oil'],['oil','single','pair'],['single','pair','crack']]
};
function oldRun(row,seed) {
  const old=f=>require(path.resolve(process.argv[2],f));
  const base=old('stages.json')[row.base-1];
  const course={...base,id:row.id,terrain:previous[row.id],goal:row.goal,reward:row.reward,
    mechanics:{...base.mechanics,shuffle:false,drain:3.65}};
  const g=new (old('stage-core.js').Run)(course,0,old('core.js').rng(seed));
  while(g.phase!=='done' && g.time<160){
    if(g.phase==='fall') g.choose(g.targets.findIndex(t=>t.groups.length>=3||t.kind==='oil'));
    g.tick(1/30);
  }
  return [g.phase==='done',g.time,g.clear,g.stars,g.triples];
}
function newRun(row,seed) {
  const Dig=E.digGame(Core,row.goal);
  const g=new Dig({seed,color:'透明',found:new Set([1])});
  g.easy=true;g.drain=.78;g.aim=3;
  let frame=0;
  for(;frame<60*160&&!g.over;frame++){
    if(frame%42===0){
      const col=chooseColumn(g,row.base);
      if(col>=0&&col!==g.aim){g.aim=col;g.aimed=true}
    }
    g.update(1/120,g.steer());
    g.update(1/120,g.steer());
    g.ev.length=0;
  }
  const r=E.digResult(row,g);
  assert.equal(r.clear,r.depth===300&&r.lamp>0&&(row.base===2?r.triples:r.cracks)>=3);
  if (row.base===2) assert.equal(r.triples,r.tally);
  assert.equal(r.stars,r.clear?1+Number(r.best>=row.reward.chain)+Number(100*r.lamp>=row.reward.lampPercent*r.max):0);
  return [g.over,frame/60,r.clear,r.stars,r.triples];
}
for (const row of rows){
  assert.ok(row.reward.chain>0 && row.reward.lampPercent>0);
  for (const run of (process.argv[2]?[oldRun,newRun]:[newRun])) {
    let dead=0,win=0,stars=0,prizes=0;
    const times=[];
    for(let i=0;i<count;i++){
      const seed=124001+719*i;
      const [done,time,clear,n,tr]=run(row,seed);
      if (!done) dead++;
      win+=+clear; stars+=+(n===3); prizes+=+(tr>=row.season.min);
      times.push(time);
      log.push([row.id,run.name,seed,+done,+time.toFixed(3),+clear,n,tr]);
    }
    times.sort((a,b)=>a-b);
    console.log(row.id,run.name,{count,win,stars,prizes,dead},[.1,.5,.9].map(q=>+times[Math.ceil(q*count)-1].toFixed(3)));
    assert.equal(dead,0);
    assert.ok(win && stars);
  }
}
if(process.argv[3]) require('node:fs').writeFileSync(process.argv[3],JSON.stringify(log));
