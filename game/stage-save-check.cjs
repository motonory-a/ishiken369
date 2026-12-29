// クリアと星の控えを確かめる。失わない・二重にならない。 node stage-save-check.cjs
'use strict';
const assert=require('node:assert/strict');
const {progress}=require('./stage-core');
const KEY='season.v1.hakkutsu.stages';
// 端末の保存の代わり。fail で「書けない」「読めない」を作る。
function store(init={},fail={}){
  const m=new Map(Object.entries(init));let writes=0;
  return {getItem(k){if(fail.read)throw Error('denied');return m.has(k)?m.get(k):null},
    setItem(k,v){if(fail.write)throw Error('quota');writes++;m.set(k,String(v))},
    get length(){return m.size},key(i){return [...m.keys()][i]},dump:()=>Object.fromEntries(m),get writes(){return writes},fail};
}
const read=db=>JSON.parse(db.getItem(KEY));

// 1. ふつうの端末: 書ける。同じ面を何度クリアしても星は足されず、多いほうが残る。
{
  const db=store(),p=progress(db);
  assert.deepEqual(p.all(),{});
  assert.equal(p.save(6,1,2),'saved');
  assert.equal(p.save(6,1,1),'saved');
  assert.equal(p.save(6,1,2),'saved');
  assert.deepEqual(read(db),{v:1,s:{6:{rev:1,stars:2}}},'少ない星で上書きしない・足さない');
  p.save(6,1,3);p.save(7,1,1);
  assert.deepEqual(p.all(),{6:{rev:1,stars:3},7:{rev:1,stars:1}});
  for(const bad of [0,4,2.5,NaN,'3',undefined])assert.equal(p.save(8,1,bad),'ignored');
  assert.equal(p.all()[8],undefined,'星の数として変な物は書かない');
  // 開き直しても同じ。
  assert.deepEqual(progress(db).all(),{6:{rev:1,stars:3},7:{rev:1,stars:1}});
}
// 2. 保存できない端末(読めない): 落ちずに、この画面の間だけ覚える。
{
  const db=store({},{read:true,write:true}),p=progress(db);
  assert.deepEqual(p.all(),{});
  assert.equal(p.save(6,1,2),'session');
  assert.equal(p.save(6,1,3),'session');
  assert.deepEqual(p.all(),{6:{rev:1,stars:3}});
  assert.deepEqual(progress(db).all(),{},'開き直すと残らない(正直に「この画面の間だけ」と出す)');
  // 保存の入口そのものが取れない端末(プライベート表示など)
  const p2=progress(()=>{throw Error('SecurityError')});
  assert.equal(p2.save(1,1,1),'session');assert.deepEqual(p2.all(),{1:{rev:1,stars:1}});
  const p3=progress(undefined);
  assert.equal(p3.save(1,1,2),'session');assert.deepEqual(p3.all(),{1:{rev:1,stars:2}});
}
// 3. 読めるが書けない端末(容量いっぱい): 前の控えは残り、新しい分はこの画面の間だけ。あとで書けるようになったら一緒に書く。
{
  const db=store({[KEY]:JSON.stringify({v:1,s:{1:{rev:1,stars:3}}})},{write:true}),p=progress(db);
  assert.equal(p.save(2,2,2),'session');
  assert.deepEqual(p.all(),{1:{rev:1,stars:3},2:{rev:2,stars:2}});
  assert.deepEqual(read(db),{v:1,s:{1:{rev:1,stars:3}}},'前の控えはそのまま');
  db.fail.write=false;
  assert.equal(p.save(3,1,1),'saved');
  assert.deepEqual(read(db).s,{1:{rev:1,stars:3},2:{rev:2,stars:2},3:{rev:1,stars:1}},'書けなかった分も一緒に入る');
}
// 4. 古い記録だけの人(369m版の記録と季節の結晶はあるが、面の控えは無い): 何も消さず、控えは最初のクリアで初めてできる。
{
  const old={'ishiken-chika-1':'{"best":177,"up":{"lamp":2}}','season.v1.hakkutsu.item.newyear-2027-gem':'{"id":"newyear-2027-gem"}','season.v1.clock':'{"server":1,"wall":1}'};
  const db=store(old),p=progress(db);
  assert.deepEqual(p.all(),{});
  assert.equal(db.writes,0,'読むだけでは何も書かない');
  p.save(1,1,2);
  const now=db.dump();
  for(const k of Object.keys(old))assert.equal(now[k],old[k],k+' はそのまま');
  assert.deepEqual(Object.keys(now).sort(),[...Object.keys(old),KEY].sort(),'増える鍵は1つだけ');
}
// 5. 途中で新しい版になった人。
{
  // 5a. 1〜5面の控えがある所へ6〜10面が増えた: 前の星は残る。
  const db=store({[KEY]:JSON.stringify({v:1,s:{1:{rev:1,stars:3},2:{rev:2,stars:2},5:{rev:2,stars:1}}})}),p=progress(db);
  p.save(6,1,2);
  assert.deepEqual(read(db).s,{1:{rev:1,stars:3},2:{rev:2,stars:2},5:{rev:2,stars:1},6:{rev:1,stars:2}});
  // 5b. 古い版の画面を開いたまま、別のタブで新しい版が進んだ: あとから書いても、相手の分を消さない。
  const tabOld=progress(db),tabNew=progress(db);
  tabNew.save(7,1,3);tabNew.save(6,1,3);
  tabOld.save(6,1,1);tabOld.save(8,1,2);
  assert.deepEqual(read(db).s,{1:{rev:1,stars:3},2:{rev:2,stars:2},5:{rev:2,stars:1},6:{rev:1,stars:3},7:{rev:1,stars:3},8:{rev:1,stars:2}},'2つのタブの分が両方残り、6面は多いほうの星');
  assert.deepEqual(tabOld.all(),tabNew.all());
  // 5c. 面の決まりが変わって版(rev)が上がった: 前の星は消さない。同じ星なら新しい版の印にする。
  tabNew.save(2,3,2);
  assert.deepEqual(read(db).s[2],{rev:3,stars:2});
  tabNew.save(2,3,1);
  assert.deepEqual(read(db).s[2],{rev:3,stars:2});
  // 5d. この版が知らない面の控え(先に出た面)も、書き直す時に落とさない。
  const db2=store({[KEY]:JSON.stringify({v:1,s:{11:{rev:1,stars:2},1:{rev:1,stars:1}}})});
  progress(db2).save(1,1,2);
  assert.deepEqual(read(db2).s,{1:{rev:1,stars:2},11:{rev:1,stars:2}});
  // 5e. もっと先の版(v:2)が書いた控えは読むだけ。こちらの形で上書きしない。
  const raw=JSON.stringify({v:2,s:{1:{rev:1,stars:3,time:31.2}},extra:{coins:5}}),db3=store({[KEY]:raw}),p3=progress(db3);
  assert.deepEqual(p3.all(),{1:{rev:1,stars:3}});
  assert.equal(p3.save(2,2,2),'session');
  assert.equal(db3.getItem(KEY),raw,'先の版の控えは1文字も変えない');
  assert.deepEqual(p3.all(),{1:{rev:1,stars:3},2:{rev:2,stars:2}});
}
// 6. こわれた控え: 落ちない。中身は別の鍵に1回だけ写し、新しく書ける。
{
  for(const raw of ['{','null','[]','{"v":1}','{"v":"1","s":{}}','{"v":1,"s":{"6":{"stars":9},"7":{"stars":2}}}']){
    const db=store({[KEY]:raw}),p=progress(db);
    const all=p.all();
    if(raw.includes('"7"'))assert.deepEqual(all,{7:{rev:1,stars:2}},'読める行だけ生かす');
    else if(raw==='{"v":1}')assert.deepEqual(all,{});
    else{assert.deepEqual(all,{});assert.equal(db.getItem(KEY+'.bad'),raw)}
    assert.equal(p.save(6,1,1),'saved');
    assert.equal(read(db).s[6].stars,1);
  }
  const db=store({[KEY]:'{',[KEY+'.bad']:'first'});progress(db).all();
  assert.equal(db.getItem(KEY+'.bad'),'first','写しは最初の1回だけ');
}
console.log('OK 控え: 書ける端末 / 保存できない端末 / 書けない端末 / 古い記録だけの人 / 途中で新しい版 / こわれた控え');
