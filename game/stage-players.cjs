// 3種類の遊び手を同じ種で200回ずつ動かす。 node stage-players.cjs [stages.json] [--json]
// 人の成功率の推定ではない。直す前と後を同じ物差しで比べるための数字。
'use strict';
const {Run}=require('./stage-core'),{rng}=require('./core');
// [目標を読める割合, 反応できない割合]。stage53-play.cjs と同じ値・同じ種・同じ乱数の順。
const styles={first:[.39,.28],normal:[.65,.14],expert:[.95,.02]};
const names={first:'初めて',normal:'少し慣れた',expert:'上手'};
// obvious=true は「仲間は見れば分かる」とした参考用。仲間の段だけ、反応できた人は必ず仲間を選ぶ。
function play(row,style,seed,obvious=false){
  const [read,miss]=styles[style],hand=rng(seed+372819),g=new Run(row,0,rng(seed)),goal=row.goal;
  let round=0;
  while(g.phase!=='done' && g.time<240){
    // 段が始まって0.8秒後に1回だけ決める。見えているのは今の段の3本だけ。
    if(g.round!==round&&g.phase==='fall'&&g.elapsed>=.8){
      round=g.round;
      const attention=hand(),reaction=hand(),guess=Math.floor(3*hand());
      const score=t=>t.kind==='friend'?11:t.kind==='large'||t.groups.length>=5?10:
        t.rocks&&goal.type==='crack'&&g.cracks<goal.count?9:
        (t.kind==='oil'||t.rocks)&&g.percent<=85?8:t.kind==='stone'?-1:t.groups.length;
      const best=g.targets.reduce((i,t,j)=>score(t)>score(g.targets[i])?j:i,0);
      // 反応できない時は中央のまま。読めた時は一番よい道、読めない時は3本から当てずっぽう。
      if(reaction>=miss)g.choose(attention<read||obvious&&g.targets[best].kind==='friend'?best:guess);
    }
    g.tick(1/60);
  }
  if(g.phase!=='done')throw Error('timeout');
  const bottom=g.lamp>0;
  const near=!g.clear&&bottom&&(
    goal.type==='chain'?g.best===goal.count-1:
    goal.type==='large'?(g.large===goal.count-1&&g.percent>=goal.lampPercent)||(g.large>=goal.count&&g.percent>=goal.lampPercent-10):
    goal.type==='lamp'?g.percent>=goal.lampPercent-10:
    goal.type==='crack'?g.cracks===goal.count-1:true); // 救出は最後の道を外しただけ
  return {win:g.clear,near,bottom,stars:g.stars,time:g.time,best:g.best,triples:g.triples,lamp:g.percent,round:g.round};
}
function table(row,N=200,SEED=100001,obvious=false){
  return Object.keys(styles).map(style=>{
    const a=Array.from({length:N},(_,i)=>play(row,style,SEED+i*719,obvious));
    const n=f=>a.filter(f).length,mean=k=>+(a.reduce((t,r)=>t+r[k],0)/a.length).toFixed(1);
    return {stage:row.id,name:row.name,player:names[style],runs:N,clear:n(r=>r.win),near:n(r=>r.near),
      short:n(r=>r.bottom&&!r.win),out:n(r=>!r.bottom),bottom:n(r=>r.bottom),
      seconds:mean('time'),best:mean('best'),triples:mean('triples'),lamp:mean('lamp'),stars:+(a.reduce((t,r)=>t+r.stars,0)/N).toFixed(2)};
  });
}
module.exports={play,table,styles};
if(require.main===module){
  // 既定は200回。別の種でぶれを見る時は SEED=… N=… を付ける。
  const file=process.argv.slice(2).find(a=>!a.startsWith('--'))||__dirname+'/stages.json';
  const rows=JSON.parse(require('node:fs').readFileSync(file)).filter(r=>r.status==='playable');
  const all=rows.flatMap(r=>table(r,Number(process.env.N||200),Number(process.env.SEED||100001)));
  if(process.argv.includes('--json'))console.log(JSON.stringify(all));
  else{
    console.log('面 | 遊び手 | 回数 | クリア | あと少し | 最下層で目標に届かず | 灯り切れ | 平均秒 | 最長連鎖の平均 | 3連鎖以上の回数 | 残りの灯り% | 星の平均');
    for(const r of all)console.log([r.stage+' '+r.name,r.player,r.runs,r.clear,r.near,r.short,r.out,r.seconds,r.best,r.triples,r.lamp,r.stars].join(' | '));
  }
}
