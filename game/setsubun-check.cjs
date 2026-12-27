const assert=require('node:assert/strict');
const {Run,seasonStage}=require('./stage-core');
const {rng}=require('./core'), S=require('./season');
const base=require('./stages.json')[0];
const [ny,bean]=S.load(require('./seasons.json').slice(0,1).concat(require('../_checks/next-season.json')),'hakkutsu');
function play(row,seed,style) {
 const hand=rng(seed+491),g=new Run(row,0,rng(seed));
 let prev=0;
 while(g.phase!=='done'&&g.time<70){
  if(g.phase==='fall'&&prev!==g.round&&g.elapsed>=0.6){
   prev=g.round;
   const target=(...types)=>types.map(t=>g.targets.findIndex(x=>x.kind===t)).find(i=>i>=0);
   const best=target('friend','vein','oil','pair','single','stone');
   const pick={left:0,right:2,center:1,alternate:prev%2?0:2,random:Math.floor(hand()*3),
    beginner:hand()<.2?1:best,aim:best}[style];
   g.choose(pick);
  }
  g.tick(1/60);
 }
 assert.equal(g.phase,'done');
 return [Number(g.triples>=bean.rule.min),Number(g.clear)];
}
for(const variant of ['old','easy','normal']){
 const row=variant==='old'?base:seasonStage(base,{...bean,rule:{...bean.rule,course:variant}});
 for(const style of ['left','right','center','alternate','random','beginner','aim']){
  const counts=[0,0];
  for(let i=0;i<1000;i++)play(row,i+20001,style).forEach((x,k)=>counts[k]+=x);
  console.log(variant,style,...counts);
  if(variant!=='old'&&['left','right','center'].includes(style))assert.equal(counts[0],0);
  if(variant!=='old'&&style==='aim')assert.deepEqual(counts,[1000,1000]);
 }
}
assert.strictEqual(seasonStage(base,ny).terrain,base.terrain);
assert.strictEqual(bean.rule.course,'easy');
