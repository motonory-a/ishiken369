'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs');
const {Run}=require('./stage-core'), {rng}=require('./core'), S=require('./season');
const row=require('./stages.json')[0], event=S.load(require('./seasons.json').concat(require('../_checks/next-season.json')),'hakkutsu').find(e=>e.id==='setsubun-2027');
const stats=[];
function trial(seed,level,style,attempt=0){
  const g=new Run(row,level,rng(seed)),hand=rng(seed+7331);
  let last=0,choices=0;
  while(g.phase!=='done'&&g.time<90){
    if(g.round!==last&&g.elapsed>=1&&g.phase==='fall'){
      last=g.round;
      const i=['friend',g.percent<55?'oil':'vein','vein','oil','single','stone']
        .map(k=>g.targets.findIndex(t=>t.kind===k)).find(n=>n>=0);
      if((style==='left'||style==='right')&&g.round===1){g.choose(style==='left'?0:2);choices++}
      if(style==='aim'||style==='new'&&hand()>[.22,.09][attempt]){g.choose(i);choices++}
    }
    g.tick(1/60);
  }
  assert.equal(g.phase,'done');
  const earned=g[event.rule.metric]>=event.rule.min;
  const r={style,seed,level,attempt:attempt+1,choices,clear:+g.clear,best:g.best,triples:g.triples||0,earned:+earned,seconds:+g.time.toFixed(2)};
  stats.push(r);
  return r;
}
for(const level of [0,8])for(const style of ['left','right','idle','aim']){
  test('level '+level+' '+style,()=>{
    const a=Array.from({length:1000},(_,i)=>trial(101+i,level,style));
    const sum=f=>a.filter(f).length, clear=sum(x=>x.clear), prize=sum(x=>x.earned);
    console.log(style,level,'clear,3+,award / 1000',clear,sum(x=>x.best>=3),prize);
    if(style==='aim')assert(clear>=950 && prize>=900);
    else {assert.equal(clear,0);assert.equal(prize,0)}
  });
}
test('beginners, same policy as stage-check',()=>{
  let first=0,second=0;
  for(let i=0;i<300;i++){
    if(trial(7000+i*3,0,'new').clear)first++;
    else if(trial(7001+i*3,0,'new',1).clear)second++;
  }
  console.log('new: first, second, cumulative / 300',first,second,first+second);
  assert(first+second>=270);
});
test('reset between steps; crossing the third wave counts once per step',()=>{
  const g=new Run(row,0,()=>.99);
  for(let i=0;i<2;i++){
    assert.equal(g.lane,1);
    const n=g.targets.findIndex(t=>t.kind==='vein');
    g.choose(n);
    const round=g.round;
    while(g.round===round)g.tick(1/60);
    assert.equal(g.triples,i+1);
    assert.equal(g.lane,1);
    assert.equal(g[event.rule.metric]>=event.rule.min,i===1);
  }
});
test('cached Date + Age at JST midnight; malformed ages cannot replace a good anchor',()=>{
  const c=S.clock(null,()=>0,()=>0),base=Date.parse('2027-01-24T23:59:00+09:00');
  for(const age of [null,'0','60',120,'600']){
    assert(c.sync(new Date(base).toUTCString(),age));
    assert.equal(c.now(),base+Number(age)*1000);
    assert.equal(S.within(event,c.now()),Number(age)>=60);
  }
  const good=c.now();
  for(const age of ['601','-1','no','0.5','1e2',''])assert.equal(c.sync(new Date(0).toUTCString(),age),false);
  assert.equal(c.now(),good);
});
test.after(()=>{
  if(process.env.STAGE_STATS)fs.writeFileSync(process.env.STAGE_STATS,
    [Object.keys(stats[0]).join(','),...stats.map(r=>Object.values(r).join(','))].join('\n')+'\n');
});
