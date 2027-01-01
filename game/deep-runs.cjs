// The same policy runs against Core in Node and against the touch UI in Chromium.
function chooseColumn(g,id) {
  let col=-1;
  for(let r=Math.max(0,g.p.r);r<=g.p.r+5;r++){
    const row=g.rows[r];
    if(col<0)col=row.findIndex(q=>q.t==='O'||q.t==='N');
    if(id===5&&g.large<2&&r>210&&r<270){
      const x=row.findIndex((q,i)=>q.t==='G' && i<=4 &&
        g.rows.slice(r,r+3).every(line=>line.slice(i,i+3).every(k=>k.t==='G'&&k.c===q.c)));
      if(x>=0)return x+1;
    }
  }
  return col;
}
module.exports=chooseColumn;
if(require.main===module){
  const Core=require('./core'),E=require('./stage-core'),rows=require('./stages.json').concat(E.deepStages||[],E.moreStages||[]);
  const assert=require('node:assert/strict');
  const count=Number(process.argv[2]||100);
  const runs=[];
  for(const {id,goal,mechanics} of rows){
    const Dig=id===1?E.rescueGame(Core,mechanics.friend):E.digGame(Core,goal);
    const times=[],progress=[];
    let clear=0,empty=0,stars=0;
    for(let seed=1;seed<=count;seed++){
      const g=new Dig({seed,color:'透明',found:new Set([1])});
      g.easy=true;g.aim=3;g.drain=id===1 ? .82 : .78;
      let frame=0,slow=0;
      for(;frame<60*160&&!g.over;frame++){
        if(frame%42===0){
          const col=chooseColumn(g,id);
          if(col>=0&&g.aim!==col){g.aim=col;g.aimed=true}
          if(g.gauge>=100&&(id===9||(id===25&&g.pair)||((id===30)&&!(g.bands&(1<<Math.floor(g.depth/50))))||(id===14&&g.lamp*5<=g.lampMax*4)||(id===19&&!(g.bands&(1<<Math.floor(g.depth/50)))))){g.useSkill();slow=.1}
        }
        const dt=(slow>0 ? .18 : 1)/120;slow-=1/60;
        for(let i=0;i<2;i++)g.update(dt,g.steer());
        g.ev.length=0;
      }
      assert(g.over,'timeout '+id+'/'+seed);
      assert.equal(g.clear,g.depth===300&&g.lamp>0&&(
        id===1?g.got.length===1:id===2?g.best>=5:id===3?g.lamp*2>=g.lampMax:
        id===4?g.cracks>=3:id===5?g.large>=2&&100*g.lamp>=30*g.lampMax:g.tally>=goal.count));
      const sec=+(frame/60).toFixed(3);
      clear+=+g.clear;empty+=+(g.lamp<=0);
      times.push(sec);progress.push(g.tally||0);
      if(E.digResult&&E.digResult(rows[id-1],g).stars===3)stars++;
      runs.push([id,seed,+g.clear,sec,g.depth,g.tally||0]);
    }
    const quant=(a,q)=>a.slice().sort((x,y)=>x-y)[Math.ceil(count*q)-1];
    console.log(id,clear,empty,stars,...[.1,.5,.9].map(q=>quant(times,q)),...[.1,.25,.5,.9].map(q=>quant(progress,q)));
  }
  if(process.argv[3])require('node:fs').writeFileSync(process.argv[3],JSON.stringify(runs));
}
