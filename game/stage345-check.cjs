// 3面・4面・直した5面の決まりを確かめる。 node stage345-check.cjs
'use strict';
const assert=require('node:assert/strict');
const {Run,spread,waves}=require('./stage-core'),{rng}=require('./core'),rows=require('./stages.json');
const by=id=>rows.find(r=>r.id===id);
assert.deepEqual(rows.map(r=>r.id),[1,2,3,4,5]);

// 光はとなりのひび岩を1拍おくれで割る。離れた岩は割れない。
const gem=(x,y)=>({kind:'gem',color:1,x,y}),rock=(x,y)=>({kind:'crack',x,y});
let cells=[gem(1,0),gem(1,1),gem(1,2),rock(2,2),rock(4,3)];
assert.deepEqual(spread(cells,waves(cells,1)).map(g=>g.map(c=>c.kind)),[['gem'],['gem'],['gem'],['crack']]);
cells=[gem(1,0),gem(1,1),rock(2,0),rock(2,3)];
assert.deepEqual(spread(cells,waves(cells,1)).map(g=>g.length),[1,2]);
assert.deepEqual(spread([rock(2,0)],[]),[]);

// 覚える事は1面に1つ。先の面の決まりが前の面に出てこない。
const kinds=r=>new Set(r.terrain.flat());
for(const r of rows){
  const k=kinds(r),has=s=>k.has(s);
  assert.equal(has('friend'),r.id===1,'仲間は1面');
  assert.equal(has('long'),r.id===2,'5連鎖の鉱脈は2面');
  assert.equal(!!r.goal.lampPercent,r.id===3||r.id===5,'灯りの線は3面から');
  assert.equal(has('crack'),r.id>=4,'ひび岩は4面から');
  assert.equal(has('far'),r.id===4);
  assert.equal(has('large'),r.id===5,'大結晶は5面');
  for(const row of r.terrain)if(row.some(s=>s==='crack'||s==='far'))
    assert(!row.some(s=>s==='vein'||s==='long'),'ひび岩の段に長い鉱脈を並べない(重なり防止)');
}
assert.deepEqual([1,2,3,4,5].map(id=>by(id).goal.type),['rescue','chain','lamp','crack','large']);

const rank=['stone','single','pair','far','vein','oil','long','crack','large','friend'];
function play(r,seed,level,aim,watch){
  const g=new Run(r,level,rng(seed));
  let round=0;
  while(g.phase!=='done'&&g.time<240){
    if(round!==g.round){
      round=g.round;
      const seen=new Set();
      for(const c of g.cells){
        const k=c.x+','+c.y;
        assert(!seen.has(k)&&c.x>=0&&c.x<7&&c.y>=0&&c.y<4,'マスの重なり・はみ出し '+r.id+' '+g.round);
        seen.add(k);
      }
      if(aim){
        // 見えている3本だけで決める。3面は線より下なら油、上なら連鎖。
        const value=t=>r.id===3&&t.kind==='oil'?(g.percent<80?20:0):t.rocks?15:rank.indexOf(t.kind);
        g.choose(g.targets.indexOf([...g.targets].sort((a,b)=>value(b)-value(a))[0]));
      }
    }
    g.tick(1/60);
    watch?.(g);
  }
  assert.equal(g.phase,'done');
  return g;
}
for(const r of rows){
  const lamp=r.goal.lampPercent;
  // 境目: 灯りは切り捨てで比べる。49.99%は届かない。
  if(r.goal.type==='lamp')for(const [value,ok] of [[lamp-.01,false],[lamp,true]]){
    const g=new Run(r,0,rng(5));g.round=r.terrain.length;g.lamp=value;g.finish();
    assert.equal(g.clear,ok);
  }
  if(r.goal.type==='crack')for(const [n,ok] of [[r.goal.count-1,false],[r.goal.count,true]]){
    const g=new Run(r,0,rng(5));g.round=r.terrain.length;g.cracks=n;g.finish();
    assert.equal(g.clear,ok);
  }
  let clears=0,idle=0,stars=0;
  const seconds=[];
  for(let seed=1;seed<=200;seed++){
    const a=play(r,seed,0,true);
    clears+=a.clear;stars+=a.stars;seconds.push(a.time);
    idle+=play(r,seed,2,false).clear; // 灯りを最大まで強化して放置
  }
  if(r.id>=3){
    assert.equal(clears,200,r.name+' 狙えば必ず届く');
    assert.equal(idle,0,r.name+' 放置では届かない');
  }
  console.log('OK',r.id,r.name,'狙い',clears+'/200','放置',idle+'/200','星の平均',(stars/200).toFixed(2),
    '秒',Math.min(...seconds).toFixed(1)+'〜'+Math.max(...seconds).toFixed(1));
}
// 最初の10秒: 何も押さなくても、1段目(約4.4秒)で新しい決まりが目の前で起きる。
for(let seed=1;seed<=300;seed++){
  let crossed=null,started=null;
  const three=by(3);
  play(three,seed,0,false,g=>{
    if(started===null)started=g.percent;
    if(crossed===null&&g.percent>=three.goal.lampPercent)crossed=g.time;
  });
  assert(started<three.goal.lampPercent&&crossed!==null&&crossed<=4.5,'3面: 線の下から始まり、油で線を越える');
  let first=null;
  play(by(4),seed,0,false,g=>{if(first===null&&g.cracks)first=g.time});
  assert(first!==null&&first<=4.5,'4面: 1段目でひび岩が割れる');
}
console.log('OK 最初の10秒: 3面は線を越える、4面はひび岩が割れる(300通り・操作なし)');
