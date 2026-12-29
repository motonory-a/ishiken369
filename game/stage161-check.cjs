// Reproduce CHECK-142, then sample cue response independently of the normal lane choice.
// These are behavioural assumptions, not measured conversion rates.
'use strict';
const assert=require('node:assert/strict');
const {Run}=require('./stage-core');
const row=require('./stages.json').find(r=>r.id===1);
function random(x) {
  return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296};
}
function simulate(mode) {
  let clear=0, dark=0, miss=0, presses=0;
  for(let i=0;i<5000;i++){
    const game=new Run(row,0,random(2027142+9973*i));
    const play=random(906181+37781*i),response=random(861214+419*i);
    let round=0,delay,choice;
    while(game.phase!=='done'){
      if(round!==game.round){
        round=game.round;
        delay=.35+play()*(game.m.seconds-.55);
        const skip=play(),u=play();
        const weights=game.targets.map(t=>{
          if(t.kind==='stone')return .26;
          if(t.kind==='friend'||t.groups.length>=5)return 4.3;
          if(t.kind==='oil')return game.percent<75?3.4:1.25;
          return t.groups.length>=3?2.25:t.groups.length===2?1.35:1;
        });
        let p=u*weights.reduce((a,b)=>a+b,0);
        const pick=weights.findIndex(w=>(p-=w)<0);
        choice=skip<.25?-1:pick;
        if(round===row.terrain.length){
          const side=game.targets.findIndex(t=>t.kind==='friend');
          assert.ok(side===0||side===2);
          assert.equal(game.lane,1);
          // Exact original estimate, including its shared random draw.
          if(mode==='142' && skip>=.12 && u<.85)choice=side;
          // 12% skip. Of the rest, a specified fraction follows the cue.
          if(typeof mode==='number')choice=skip<.12?-1:response()<mode?side:pick;
          if(mode==='skip-final')choice=-1;
        }
        if(mode==='idle')choice=-1;
      }
      if(game.phase==='fall' && game.elapsed>=delay && choice>=0){
        game.choose(choice);presses++;choice=-1;
      }
      game.tick(1/30);
      assert.ok(game.time<90);
    }
    if(game.clear)clear++;else if(game.lamp>0)miss++;else dark++;
  }
  assert.equal(clear+dark+miss,5000);
  console.log(mode,{clear,dark,miss,presses,percent:clear/50});
  return clear;
}
assert.equal(simulate('baseline'),2653);
assert.equal(simulate('142'),3722);
const low=simulate(.5), reference=simulate(.7), high=simulate(.85);
assert.ok(low<reference && reference<high);
assert.equal(simulate('idle'),0);
assert.equal(simulate('skip-final'),0);
