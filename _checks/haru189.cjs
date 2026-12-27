// node _checks/haru189.cjs /path/to/empty-folder
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const dir=path.join(__dirname,'../game');
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const S=require('../game/season'), {seasonStage,Run}=require('../game/stage-core');
const {rng}=require('../game/core'), {play}=require('../game/stage-players.cjs');
const stages=JSON.parse(read('stages.json'));
const theme=(id,name,start,end,base,gem,sprite,terrain)=>({
  id,name,start,end,background:stages[base-1].background,temporaryArt:true,
  item:{id:id+'-gem',name:gem,sprite,free:true},
  games:{hakkutsu:{base,metric:'triples',min:3}},terrain
});
const drafts=[
  theme('hina-2027','ひな壇の三色結晶','2027-02-25','2027-03-03',2,'ひし餅の結晶',12,[
    ['vein','pair','oil'],['oil','single','pair'],['pair','vein','single'],
    ['single','pair','vein'],['oil','single','stone'],['vein','single','pair'],
    ['pair','single','vein'],['oil','pair','single']
  ]),
  theme('hanami-2027','桜の下のひび岩','2027-03-25','2027-04-07',4,'花びらの結晶',17,[
    ['crack','single','pair'],['oil','pair','stone'],['pair','single','crack'],
    ['single','oil','pair'],['pair','crack','single'],['stone','single','oil'],
    ['crack','pair','oil'],['oil','single','pair'],['single','pair','crack']
  ])
];
function test(row){
  const counts={};
  for(const mode of ['first','normal','expert',0,1,2,'aim']){
    let wins=0,gems=0;
    for(let i=0;i<1000;i++){
      const seed=124001+i*719;
      if(typeof mode==='string'&&mode!=='aim'){
        const r=play(row,mode,seed);
        wins+=+r.win;gems+=+(r.triples>=3);continue;
      }
      const g=new Run(row,0,rng(seed));
      while(g.phase!=='done'&&g.time<80){
        if(g.phase==='fall')g.choose(mode==='aim'?g.targets.findIndex(t=>t.groups.length>=3||t.kind==='oil'):mode);
        g.tick(1/30);
      }
      assert.equal(g.phase,'done');
      wins+=+g.clear;gems+=+(g.triples>=3);
    }
    counts[mode]=[wins,gems];
    if(typeof mode==='number')assert.deepEqual(counts[mode],[0,0]);
    if(mode==='aim')assert.deepEqual(counts[mode],[1000,1000]);
  }
  console.log(row.id,counts);
}
// 星と結果の文字の検査(LONG-D32 の止める物の再発防止):星の基準が空のまま出さない。上手に選べば星3つが出る。
function stars(row){
  const want=row.goal.type==='chain'?row.reward.triples:row.reward.chain;
  assert(Number.isSafeInteger(want)&&want>0,row.id+':星の基準(連鎖の数)が空です');
  assert(Number.isSafeInteger(row.reward.lampPercent),row.id+':星の基準(灯り)が空です');
  const count=[0,0,0,0];
  for(let i=0;i<1000;i++){
    const g=new Run(row,0,rng(5000+i*31));
    while(g.phase!=='done'&&g.time<80){
      if(g.phase==='fall')g.choose(g.targets.findIndex(t=>t.groups.length>=3||t.kind==='oil'));
      g.tick(1/30);
    }
    count[g.stars]++;
  }
  assert(count[3]>0,row.id+':上手に選んでも星3つが出ません '+count);
  console.log(row.id,'星0/1/2/3',count,'星の条件',want+'連鎖','灯り'+row.reward.lampPercent+'%');
}
const image=f=>'data:image/webp;base64,'+fs.readFileSync(path.join(dir,f)).toString('base64');
function write(row,out){
  let css=read('stage.css');
  for(const file of ['parts','parts2','b0'])css=css.replaceAll('img/'+file+'.webp',image('img/'+file+'.webp'));
  const faces=Object.fromEntries(['normal','smile','joy','surprise','sweat','hurt','focus','regret'].map(f=>[f,image('img/stage-face/'+f+'.webp')]));
  const code=read('stage.js').replace('const clock=Season.clock(storage);',
    "const clock={now:()=>Date.parse(window.stageOffline[0].start+'T12:00:00+09:00')};")
    .replace('同じ色が3つ以上つながる道を2回','同じ色が3つ以上つながる道を3回')
    .replace("return 'background-image:url(img/b'+Math.floor(i/12)+'.webp);background-position:'+", "return 'background-position:'+");
  assert(!code.includes('const clock=Season.clock(storage);'));
  row.background=image(row.background);
  const html='<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="robots" content="noindex">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>試遊用・'+row.name+'</title><style>'+css+
    '</style></head><body><script>window.stageOffline='+JSON.stringify([row])+';window.stageFaces='+JSON.stringify(faces)+';\n'+
    ['season.js','chars.js','sound.js','stage-core.js'].map(read).join('\n')+
    '\n((localStorage,window)=>{'+code+'\n})(null,{stageOffline:window.stageOffline,stageFaces:window.stageFaces,localStorage:null});</script></body></html>';
  fs.writeFileSync(path.join(out,row.id+'.html'),html);
}
for(const event of S.load(drafts,'hakkutsu')){
  const row=seasonStage(stages[event.rule.base-1],event);
  row.mechanics={...row.mechanics,shuffle:false,drain:3.65};
  row.terrain=event.terrain;
  if(event.id==='hina-2027'){
    row.goal={type:'triples',count:3,text:'3連鎖以上を3回'};
    // 土台の2面は星の基準が「3連鎖の回数」(reward.triples)だけ。目標を差し替えた面は「何連鎖で星」(reward.chain)を読むので、足す。
    // 4連鎖=公開中の節分(土台1面)と同じ基準。この地形で上手に選ぶと最長4連鎖。
    row.reward={...row.reward,chain:4};
  }
  test(row);
  stars(row);
  if(process.argv[2]) {
    fs.mkdirSync(process.argv[2],{recursive:true});
    write(row,process.argv[2]);
  }
}
