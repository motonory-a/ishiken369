// 同じ種と操作方針を調整の前後で使用する。実際の継続率の推定ではない。
const {Run}=require('./stage-core'),{rng}=require('./core');
const rows=JSON.parse(require('node:fs').readFileSync(process.argv[2]||__dirname+'/stages.json'));
const styles={expert:[.95,.02],normal:[.65,.14],first:[.39,.28]};
function play(row,style,seed){
  const [read,miss]=styles[style],hand=rng(seed+372819),g=new Run(row,0,rng(seed));
  let round=0;
  while(g.phase!=='done' && g.time<180){
    if(g.round!==round&&g.phase==='fall'&&g.elapsed>=.8){
      round=g.round;
      const attention=hand(),reaction=hand(),guess=Math.floor(3*hand());
      // 目標に気づいたら優先。次に灯り、連鎖数。迷った時は見えている3択から選ぶ。
      const score=t=>t.kind==='large'||t.groups.length>=5?10:t.kind==='oil'&&g.percent<=85?8:t.kind==='stone'?-1:t.groups.length;
      const best=g.targets.reduce((i,t,j)=>score(t)>score(g.targets[i])?j:i,0);
      if(reaction>=miss)g.choose(attention<read?best:guess);
    }
    g.tick(1/60);
  }
  if(g.phase!=='done')throw Error('timeout');
  const near=!g.clear&&g.lamp>0&&(row.id===2?g.best===4:
    (g.large===1&&g.percent>=30)||(g.large>=2&&g.percent>=20));
  return {win:g.clear,near,out:g.lamp===0,time:g.time};
}
function rate(n,N=200){
  const p=n/N,z=1.96,a=1+z*z/N,b=p+z*z/(2*N),d=z*Math.sqrt((p*(1-p)+z*z/(4*N))/N);
  return [n,...[p,(b-d)/a,(b+d)/a].map(x=>+(100*x).toFixed(1))];
}
for(const row of rows.filter(r=>[2,5].includes(r.id))){
  for(const style of Object.keys(styles)){
    const runs=Array.from({length:200},(_,i)=>play(row,style,100001+i*719));
    console.log(row.id,style,rate(runs.filter(r=>r.win).length),'near',runs.filter(r=>r.near).length,'out',runs.filter(r=>r.out).length);
  }
  const triples=Array.from({length:200},(_,i)=>[0,1,2].map(j=>play(row,'normal',940001+(3*i+j)*719)).some(x=>x.win));
  console.log(row.id,'three',rate(triples.filter(Boolean).length));
}
