const assert=require('node:assert/strict');
const S=require('./season'), {seasonStage,Run}=require('./stage-core'), {rng}=require('./core');
const {play}=require('./stage-players.cjs');
const [ny,bean]=S.load(require('./seasons.json'),'hakkutsu');
const make=e=>seasonStage(require('./stages.json')[0],e);
const row=make(bean);
const old=make(S.load([require('../_checks/next-season.json')],'hakkutsu')[0]);
for (const [key,level,n,start] of [['old',old,2000,100001],['tuned',row,2000,100001],['fresh',row,10000,901733]]) {
  let wins=0,earned=0;
  for (let i=0;i<n;i++) {
    const r=play(level,'first',start+i*719);
    wins+=Number(r.win); earned+=Number(r.triples>=2);
  }
  console.log(key,n,wins,earned);
  if (key!=='old') for (const x of [wins,earned]) assert(x>=.5*n && x<=.6*n);
}
for(const lane of [0,1,2,-1,-2]) {
  let items=0,wins=0;
  for(let i=0;i<1000;i++){
    const g=new Run(row,0,rng(1234+731*i));
    let picked=0;
    while (g.phase!=='done' && g.time<100) {
      if(g.phase==='fall' && g.round!==picked) {
        picked=g.round;
        if(lane>=0)g.choose(lane);
        if(lane===-2)g.choose(['vein','friend','oil','pair','single'].map(k=>g.targets.findIndex(t=>t.kind===k)).find(n=>n>=0));
      }
      g.tick(1/60);
    }
    items+=Number(g.triples>=2);wins+=Number(g.clear);
  }
  console.log('lane',lane,wins,items);
  assert.equal(items,lane===-2?1000:0);
   assert.equal(wins,lane===-2?1000:0);
}
const start=Date.parse('2027-01-26T00:00+09:00'),end=Date.parse('2027-02-04T00:00+09:00');
const box=new Map(),store={getItem:k=>box.get(k),setItem:(k,v)=>box.set(k,v),get length(){return box.size},key:i=>[...box.keys()][i]};
const book=()=>S.collection('hakkutsu',store);
assert.equal(book().award(ny,{saved:1},Date.parse('2027-01-01')),'earned');
for (const [t,n,s] of [[start-1,2,'closed'],[start,1,'short'],[start,2,'earned'],[end-1,2,'owned'],[end,2,'closed']])
  assert.equal(book().award(bean,{triples:n},t),s);
assert.deepEqual(book().list().map(s=>s.earned).sort(),['2027-01-01','2027-01-26']);
