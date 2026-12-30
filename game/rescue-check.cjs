const {test}=require('node:test');
const assert=require('node:assert/strict');
const Core=require('./core');
const {rescueGame,rescueDepth,Run}=require('./stage-core');
const row=require('./stages.json').find(r=>r.id===1);
const friend=row.mechanics.friend;
const Rescue=rescueGame(Core,friend);

test('通常面だけに1人を配置し、原石に触れる前には成功しない',()=>{
  for(let seed=1;seed<=30;seed++){
    const g=new Rescue({seed,color:'透明'});
    assert.ok(g instanceof Core.Game);
    g.gen(rescueDepth+18);
    const ids=g.rows.flat().filter(q=>q.t==='N').map(q=>q.n);
    assert.deepEqual(ids,[friend]);
    assert.ok(g.rows[rescueDepth+1].every(q=>q.t==='K'));
    const x=g.rows[rescueDepth].findIndex(q=>q.t==='N');
    g.blast(rescueDepth,x,2);
    assert.equal(g.at(rescueDepth,x).t,'N');
    Object.assign(g.p,{r:rescueDepth,c:x-1});
    g.update(1/120,null);
    assert.equal(g.clear,false);
    g.update(1/120,'right');
    assert.ok(g.clear&&g.over);
    assert.deepEqual(g.got,[friend]);
    assert.equal(g.depth,rescueDepth);
  }
});
test('三つの星は救出・4連鎖・灯り3割の元の境界で判定する',()=>{
  const game=new Run(row,0);
  Object.assign(game,{best:4,max:100,lamp:30,clear:false});
  assert.equal(game.stars,0);
  game.clear=true;
  assert.equal(game.stars,3);
  game.lamp=29;
  assert.equal(game.stars,2);
  game.best=3;
  assert.equal(game.stars,1);
});
test('369m版の特別な原石と通常の仲間は元のまま',()=>{
  const g=new Core.Game({seed:1,chars:Array.from({length:366},(_,i)=>({n:i+1,color:'透明'}))});
  g.gen(371);
  assert.ok(g.rows.slice(0,50).flat().some(q=>q.t==='N'));
  for(const [depth,n] of Object.entries(Core.SPECIAL)) assert.ok(g.rows[depth].some(q=>q.t==='N'&&q.n===n));
});
test('自動で直進するだけでは救出しない（以前は種4・10・18で成功）',()=>{
  for(let seed=1;seed<=30;seed++){
    const g=new Rescue({seed,color:'透明'});
    g.easy=true; g.aim=3; g.drain=.82;
    for(let i=0;i<120*160&&!g.over;i++)g.update(1/120,g.steer());
    assert.ok(g.over && !g.clear && g.lamp===0, 'seed '+seed);
  }
});
