'use strict';
const assert = require('node:assert/strict');
const {active,waves,Run} = require('./stage-core');
const {Game,rng} = require('./core');
const rows = require('./stages.json'), row = rows[0];
global.window = {};
require('./chars');
const chars = window.CHARS.map(([n,name,stone,color])=>({n,name,stone,color}));
const trial = {...row,id:99,start:'2026-12-26',end:'2026-12-27'};
for (const [time,expected] of [['25T23:59:59',false],['26T00:00:00',true],['27T23:59:59',true],['28T00:00:00',false]]) {
  assert.equal(active([...rows,trial],Date.parse('2026-12-'+time+'+09:00')).includes(trial),expected);
}
const gems = [[1,0],[1,1],[2,1],[1,2],[1,3],[5,1]].map(([x,y])=>({x,y,kind:'gem',color:1}));
gems.push({x:1,y:4,kind:'gem',color:2});
assert.deepEqual(waves(gems,1).map(g=>g.length),[1,1,2,1]);
assert.equal(waves(gems.filter(c=>c.y!==1),1).length,1);
assert.equal(new Run(row,8).max,new Run(row,2).max);

function old(seed,level,style) {
  const up=Object.fromEntries(['lamp','drill','spark','sense'].map(k=>[k,level]));
  const g=new Game({seed,up,chars,color:'透明',found:new Set([1])});
  while (!g.over && g.time<180) {
    const dir=style==='straight'?g.steer():g.p.d===0&&g.p.cd<=0?g.bot():null;
    g.update(1/120,dir);
    g.ev.length=0;
  }
  return [Number(!!g.clear),g.best,g.time,g.depth];
}
function play(seed,level,style,attempt=0) {
  const g=new Run(row,level,rng(seed));
  const random=rng(seed+7331);
  let last=0;
  while(g.phase!=='done' && g.time<90) {
    if (style!=='straight' && g.round!==last && g.elapsed>=1) {
      last=g.round;
      const order=['friend',g.percent<55?'oil':'vein','vein','oil','single','stone'];
      const choice=order.map(k=>g.targets.findIndex(t=>t.kind===k)).find(i=>i>=0);
      if (style!=='new' || random()>[.22,.09,.03][attempt]) g.choose(choice);
    }
    g.tick(1/60);
  }
  assert.equal(g.phase,'done');
  if(g.clear) assert(g.time>=30 && g.time<=60);
  return [Number(g.clear),g.best,g.time,g.stars];
}
for(const level of [0,8]) {
  for(const fn of [old,play]) {
    const rates=[];
    for(const style of ['straight','aim']){
      const a=Array.from({length:300},(_,i)=>fn(101+i,level,style));
      const mean=k=>a.reduce((t,r)=>t+r[k],0)/a.length;
      rates.push(mean(0));
      console.log(fn.name,level,style,a.filter(r=>r[0]).length,(mean(0)*100).toFixed(1),mean(1).toFixed(2),mean(2).toFixed(2),mean(3).toFixed(2));
      if (fn===play && style==='straight') assert(mean(0)<=.5 && mean(1)<=2);
    }
    if (fn===play) assert(rates[1]-rates[0]>=.4);
  }
}
const counts=[0,0,0,0];
for(let i=0;i<300;i++){
  let n=0;
  while(n<3 && !play(7000+3*i+n,0,'new',n)[0]) n++;
  counts[n]++;
}
console.log('beginner, first success at 1/2/3/miss',counts);
