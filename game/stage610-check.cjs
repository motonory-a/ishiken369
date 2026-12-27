// 6〜10面(下書き)の決まりを確かめる。 node stage610-check.cjs
'use strict';
const assert=require('node:assert/strict');
const {Run,spread,waves}=require('./stage-core'),{rng}=require('./core');
const rows=require('./stages-next.json'),old=require('./stages.json');
const {fixed,strategies,plans}=require('./stage610-players.cjs');
const by=id=>rows.find(r=>r.id===id);
assert.deepEqual(old.map(r=>r.id),[1,2,3,4,5],'公開中の表は1〜5面のまま');
assert.deepEqual(rows.map(r=>r.id),[6,7,8,9,10]);

// 虹はどの色ともつながる。黒水晶どうしはつながる。ひび岩の中の仲間にも光が届く。
const gem=(x,y,color=1,more={})=>({kind:'gem',color,x,y,...more});
let cells=[gem(1,0),gem(1,1),gem(2,1,21,{wild:true}),gem(2,2,5),gem(2,3,5),gem(4,1,7)];
assert.deepEqual(waves(cells,1).map(g=>g.length),[1,1,1,1,1],'虹が2つの色をつなぐ。離れた色には届かない');
cells=[gem(1,0),gem(1,1),gem(2,1,5)];
assert.equal(waves(cells,1).length,2,'虹が無ければ、ちがう色はつながらない');
cells=[gem(1,0),gem(1,1),{kind:'cage',x:2,y:1}];
assert.deepEqual(spread(cells,waves(cells,1)).map(g=>g.map(c=>c.kind)),[['gem'],['gem'],['cage']]);

// 新しい決まりは1面に1つ。先の面の決まりが前の面に出てこない。
const kinds=r=>new Set(r.terrain.flat());
const stageOf={tri:6,bow:8,kuro2:9,kuro3:9,kuro4:9,cage:10,farcage:10,kcage:10};
for(const r of old)for(const k of kinds(r))assert(!(k in stageOf),'1〜5面に新しい部品が無い');
for(const r of rows){
  for(const k of kinds(r))if(k in stageOf)assert(stageOf[k]<=r.id&&(stageOf[k]===r.id||r.id===10),r.id+'面に '+k);
  assert.equal(!!r.mechanics.dimBelow,r.id===7,'暗がりは7面だけ');
  assert.equal(r.goal.type,{6:'colors',7:'chain',8:'rainbow',9:'dark',10:'rescue'}[r.id]);
  assert(r.terrain.length>=14&&r.terrain.length<=20,'1回が長すぎない');
}
assert(!kinds(by(8)).has('stone'),'8面(休みの面)に硬い岩は無い');

// 理不尽な並びが出ない: マスの重なり・はみ出し無し。目標に届く道は、そのための部品の道だけ。
for(const r of rows)for(let seed=1;seed<=300;seed++){
  const g=new Run(r,0,rng(seed));
  for(let k=0;k<r.terrain.length;k++){
    const seen=new Set();
    for(const c of g.cells){
      const key=c.x+','+c.y;
      assert(!seen.has(key)&&c.x>=0&&c.x<7&&c.y>=0&&c.y<4,'マスの重なり・はみ出し '+r.id+'面 '+g.round+'段');
      seen.add(key);
    }
    for(const t of g.targets){
      assert.equal(t.wilds>0,t.kind==='bow',r.id+'面 虹に届く道');
      assert.equal(t.cages>0,t.kind==='cage'||t.kind==='kcage',r.id+'面 仲間に届く道');
      assert.equal(t.darks>0,t.kind.startsWith('kuro')||t.kind==='kcage',r.id+'面 黒水晶の道');
    }
    if(k<r.terrain.length-1)g.next();
  }
}
console.log('OK 並び: 重なり無し、目標に届く道は決まった部品だけ(5面×300通り)');

// 境目
for(const [id,key,n] of [[8,'rainbows',5],[9,'darks',10],[10,'saved',3],[6,'sets',2],])
  for(const [value,ok] of [[n-1,false],[n,true]]){
    const r=by(id),g=new Run(r,0,rng(5));g.round=r.terrain.length;g[key]=value;g.finish();
    assert.equal(g.clear,ok,id+'面 '+key+' '+value);
  }
{ // 黒水晶は灯りを吸う。灯りが尽きたら、数が足りていても失敗。
  const r=by(9),g=new Run(r,0,rng(3));
  while(g.round===1)g.tick(1/60);
  const m=r.mechanics,want=m.lamp-m.drain*m.seconds-3*m.darkCost;
  assert(g.darks===3&&Math.abs(g.lamp-want)<.2,'9面 1段目(中央)で黒水晶3個、その分だけ灯りが減る');
}

// 最初の10秒: 何も押さなくても、1段目(約4.5秒)で新しい決まりが目の前で起きる。
function watch(r,seed,until,see){
  const g=new Run(r,0,rng(seed));let at=null;
  while(g.phase!=='done'&&g.time<until){g.tick(1/60);if(at===null&&see(g))at=g.time}
  return at;
}
for(let seed=1;seed<=300;seed++){
  const g7=new Run(by(7),0,rng(seed));
  assert(g7.blind,'7面: 暗い所から始まる');
  for(const [id,see] of [[6,g=>g.tray.length===1],[7,g=>!g.blind],[8,g=>g.rainbows>=1],[9,g=>g.darks>=3],[10,g=>g.saved>=1]]){
    const at=watch(by(id),seed,10,see);
    assert(at!==null&&at<=4.6,id+'面: 1段目で新しい決まりが起きる '+at);
  }
}
console.log('OK 最初の10秒: 6色が入る/7明るくなる/8虹が光る/9黒水晶で灯りが減る/10仲間を助ける(300通り・操作なし)');

// 選び方: 考えて選べば必ず届く。放置や、道の位置だけで決める選び方では届かない。
const N=400;
for(const r of rows){
  let think=0,strong=0,idle=0;
  for(let seed=1;seed<=200;seed++){
    think+=fixed(r,'考えて選ぶ',seed).win;
    strong+=fixed(r,'考えて選ぶ',seed,2).win;   // 369m版でランプを最大まで強化した人
    idle+=fixed(r,'中央だけ',seed,2).win;
  }
  assert.equal(think,200,r.name+' 考えて選べば必ず届く');
  assert.equal(strong,200,r.name+' ランプ強化の人も同じ');
  assert.equal(idle,0,r.name+' 放置では届かない');
  const s=Object.fromEntries(strategies(r,N).map(x=>[x.plan,x.clear]));
  for(const plan of ['左だけ','中央だけ','右だけ','左右を交互'])assert(s[plan]<=N*.05,r.name+' '+plan+' '+s[plan]);
  assert(s['当てずっぽう']<=N*(r.id===8?.45:.15),r.name+' 当てずっぽう '+s['当てずっぽう']);
  assert.equal(s['いつも油'],r.id===6?s['いつも油']:0,r.name+' 油だけでは届かない');
  console.log('OK',r.id,r.name,'考えて選ぶ 200/200','放置 0/200','|',Object.entries(s).map(([k,v])=>k+' '+v).join(' / '),'(各'+N+'回)');
}
// 9面: 灯りを見ずに黒水晶へ行くと尽きる。10面: 一番長い連鎖だけでは仲間に届かない。
{
  const s9=Object.fromEntries(strategies(by(9),N).map(x=>[x.plan,x.clear]));
  assert(s9['目標だけ(灯りを見ない)']<=N*.05&&s9['いつも一番長い連鎖']===0);
  // ランプを強化した人(+3、+6)でも同じ。強化で決まりが抜けない。
  for(const level of [1,2]){
    let n=0;for(let seed=1;seed<=200;seed++)n+=fixed(by(9),'目標だけ(灯りを見ない)',seed,level).win;
    assert(n<=10,'9面 強化'+level+' 灯りを見ないと尽きる '+n);
  }
  // 7面: いちばん長い連鎖だけでは届かない。油を自分で取らないと、灯りが線の下で終わる。強化した人でも同じ。
  for(const level of [0,1,2]){
    let n=0,top=0;
    for(let seed=1;seed<=400;seed++){const x=fixed(by(7),'いつも一番長い連鎖',seed,level);n+=x.win;if(x.bottom)top=Math.max(top,x.lamp)}
    assert(n===0&&top<=by(7).goal.lampPercent-5,'7面 強化'+level+' 長い連鎖だけ '+n+' 最後の灯りの最大 '+top);
  }
  for(const [value,ok] of [[39.99,false],[40,true]]){
    const r=by(7),g=new Run(r,0,rng(5));g.round=r.terrain.length;g.longs=2;g.lamp=value;g.finish();
    assert.equal(g.clear,ok,'7面 5連鎖2回でも、灯りが線の下なら届かない');
  }
  const s10=Object.fromEntries(strategies(by(10),N).map(x=>[x.plan,x.clear]));
  assert(s10['いつも一番長い連鎖']<=N*.3);
}
console.log('全部OK');
