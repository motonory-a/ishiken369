'use strict';
const Core=require('../core'), E=require('../stage-core'), choose=require('../deep-runs.cjs');
const rows=require('./stages.json'), assert=require('node:assert/strict');
assert.equal(new Set(rows.map(s=>s.id)).size,4);
const log=['season,seed,seconds,depth,tally,target,stars,clear'];
for (const r of rows) {
  const Dig=E.digGame(Core,r.goal),times=[];
  let clear=0,gifts=0,stars=0;
  for(let seed=1;seed<=100;seed++){
    const g=new Dig({seed,color:'透明',found:new Set([1])});
    g.easy=true;g.drain=.78;g.aim=3;
    let f=0;
    for(;f<60*160&&!g.over;f++){
      if(f%42===0){
        const col=choose(g,r.id);
        if(col>=0&&g.aim!==col){g.aim=col;g.aimed=true}
      }
      for(let k=0;k<2;k++)g.update(1/120,g.steer());
      g.ev.length=0;
    }
    assert(g.over);
    const a=E.digResult(r,g);
    const earned=a.tally>=r.goal.count;
    assert.equal(a.clear,earned&&a.depth===300&&a.lamp>0);
    assert.equal(a.stars,a.clear?1+Number(a.best>=r.reward.chain)+Number(100*a.lamp>=r.reward.lampPercent*a.max):0);
    clear+=+a.clear;gifts+=+earned;stars+=Number(a.stars===3);
    const time=+(f/60).toFixed(3);
    times.push(time);
    log.push([r.id,seed,time,a.depth,a.tally,r.goal.count,a.stars,+a.clear].join(','));
  }
  times.sort((a,b)=>a-b);
  assert(clear>0&&clear<100&&stars>0);
  console.log(r.id,clear,gifts,stars,times[49],times[89],0);
}
if(process.argv[2])require('node:fs').writeFileSync(process.argv[2],log.join('\n')+'\n',{flag:'wx'});
