// 6〜10面の遊び手と、決まった選び方の比べ。 node stage610-players.cjs [--strategies] [--json]
// 人の成功率の推定ではない。1〜5面(stage-players.cjs)と同じ物差し(同じ割合・同じ乱数の順)で比べるための数字。
// 別の種は SEED=… N=… を付ける。既定は N=1000、SEED=100001。
'use strict';
const {Run}=require('./stage-core'),{rng}=require('./core'),{styles}=require('./stage-players.cjs');
const names={first:'初めて',normal:'ふつう',expert:'上手'};
// この道で目標がどれだけ進むか。
function gain(t,g){
  const goal=g.row.goal;
  return goal.type==='colors'?(g.sets<goal.count&&t.groups.length>=3&&t.color!==null&&!g.tray.includes(t.color)?1:0):
    goal.type==='rainbow'?(g.rainbows<goal.count?t.wilds:0):
    goal.type==='dark'?(g.darks<goal.count?t.darks:0):
    goal.type==='rescue'?(g.saved<goal.count?t.cages+Number(t.kind==='friend'):0):
    goal.type==='chain'?(g.longs<goal.times&&t.groups.length>=goal.count?1:0):0;
}
// 考えて選ぶ人の物差し。見えているのは今の段の3本と、灯りの残りだけ。
// think=false は「灯りを見ない」人: 目標の道があれば必ず行く。
function value(t,g,think=true){
  const m=g.m,p=g.percent,cost=t.darks*(m.darkCost||0)*100/g.max,oil=t.kind==='oil';
  if(t.kind==='stone')return -1;
  if(think&&oil&&p<=(m.dimBelow?m.dimBelow+18:35))return 12; // 危ない時は油が先。暗がりの面は、見える明るさを保つ
  const gains=gain(t,g);
  if(gains)return !think||p-cost>=28?10+gains/10:.2; // 払える時だけ黒水晶へ
  if((oil||t.rocks)&&p<=85)return 8;
  return Math.min(7,t.groups.length);
}
// 暗い間は左右が読めない。中央が硬い岩でなければ中央、岩なら左右どちらか。
function best(g,think,coin){
  if(g.blind)return g.targets[1].kind==='stone'?(coin<.5?0:2):1;
  return g.targets.reduce((i,t,j)=>value(t,g,think)>value(g.targets[i],g,think)?j:i,0);
}
const plans={
  '左だけ':()=>0,'中央だけ':()=>1,'右だけ':()=>2,
  '左右を交互':g=>g.round%2?0:2,
  '当てずっぽう':(g,r)=>Math.floor(3*r),
  'いつも油':g=>g.blind?1:g.targets.reduce((i,t,j)=>{const v=t=>t.kind==='oil'?9:t.kind==='stone'?-1:t.groups.length;return v(t)>v(g.targets[i])?j:i},0),
  'いつも一番長い連鎖':g=>g.blind?1:g.targets.reduce((i,t,j)=>t.groups.length>g.targets[i].groups.length?j:i,0),
  '目標だけ(灯りを見ない)':(g,r)=>best(g,false,r),
  '考えて選ぶ':(g,r)=>best(g,true,r),
};
function near(g){
  const goal=g.row.goal;
  return !g.clear&&g.lamp>0&&(
    goal.type==='colors'?(goal.count-g.sets)*g.m.colors.length-g.tray.length<=1:
    goal.type==='rainbow'?g.rainbows===goal.count-1:
    goal.type==='dark'?g.darks>=goal.count-2:
    goal.type==='rescue'?g.saved===goal.count-1:
    goal.type==='chain'?(g.longs===goal.times-1&&g.percent>=(goal.lampPercent||0))||(g.longs>=goal.times&&g.percent>=goal.lampPercent-10):false);
}
function result(g){return {win:!!g.clear,near:near(g),bottom:g.lamp>0,stars:g.stars,time:g.time,best:g.best,lamp:g.percent,round:g.round}}
// 3種類の遊び手。段が始まって0.8秒後に1回だけ決める(1〜5面と同じ)。
function play(row,style,seed){
  const [read,miss]=styles[style],hand=rng(seed+372819),g=new Run(row,0,rng(seed));
  let round=0;
  while(g.phase!=='done'&&g.time<300){
    if(g.round!==round&&g.phase==='fall'&&g.elapsed>=.8){
      round=g.round;
      const attention=hand(),reaction=hand(),coin=hand();
      if(reaction>=miss)g.choose(attention<read?best(g,true,coin):Math.floor(3*coin));
    }
    g.tick(1/60);
  }
  if(g.phase!=='done')throw Error('timeout');
  return result(g);
}
// 決まった選び方。反応の遅れも読みまちがいも無し(選び方そのものの強さを見る)。
function fixed(row,plan,seed,level=0){
  const hand=rng(seed+55),g=new Run(row,level,rng(seed));
  let round=0;
  while(g.phase!=='done'&&g.time<300){
    if(g.round!==round&&g.phase==='fall'){round=g.round;g.choose(plans[plan](g,hand()))}
    g.tick(1/60);
  }
  return result(g);
}
function table(row,N=1000,SEED=100001){
  return Object.keys(styles).map(style=>{
    const a=Array.from({length:N},(_,i)=>play(row,style,SEED+i*719));
    const n=f=>a.filter(f).length,mean=k=>+(a.reduce((t,r)=>t+r[k],0)/N).toFixed(1);
    return {stage:row.id,name:row.name,player:names[style],runs:N,clear:n(r=>r.win),near:n(r=>r.near),
      short:n(r=>r.bottom&&!r.win),out:n(r=>!r.bottom),seconds:mean('time'),best:mean('best'),lamp:mean('lamp'),stars:mean('stars')};
  });
}
function strategies(row,N=1000,SEED=100001){
  return Object.keys(plans).map(plan=>{
    const a=Array.from({length:N},(_,i)=>fixed(row,plan,SEED+i*719));
    return {stage:row.id,plan,clear:a.filter(r=>r.win).length,out:a.filter(r=>!r.bottom).length};
  });
}
module.exports={play,fixed,table,strategies,plans,value,gain,best};
if(require.main===module){
  const rows=require('./stages-next.json'),N=Number(process.env.N||1000),SEED=Number(process.env.SEED||100001);
  const only=process.env.STAGE?rows.filter(r=>String(r.id)===process.env.STAGE):rows;
  if(process.argv.includes('--strategies')){
    const all=only.flatMap(r=>strategies(r,N,SEED));
    if(process.argv.includes('--json'))console.log(JSON.stringify(all));
    else{
      console.log('選び方 | '+only.map(r=>r.id+'面').join(' | ')+'   (クリア/'+N+'回。かっこは灯り切れ)');
      for(const plan of Object.keys(plans))console.log(plan+' | '+only.map(r=>{const x=all.find(a=>a.stage===r.id&&a.plan===plan);return x.clear+'('+x.out+')'}).join(' | '));
    }
  }else{
    const all=only.flatMap(r=>table(r,N,SEED));
    if(process.argv.includes('--json'))console.log(JSON.stringify(all));
    else{
      console.log('面 | 遊び手 | 回数 | クリア | あと少し | 最下層で目標に届かず | 灯り切れ | 平均秒 | 最長連鎖 | 残りの灯り% | 星の平均');
      for(const r of all)console.log([r.stage+' '+r.name,r.player,r.runs,r.clear,r.near,r.short,r.out,r.seconds,r.best,r.lamp,r.stars].join(' | '));
    }
  }
}
