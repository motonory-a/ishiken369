// Build local-only HTML samples. Does not modify game assets, service workers or store records.
const fs=require('node:fs'), path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const table=JSON.parse(read('seasons.json'));
const image=name=>'data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,name)).toString('base64');
const common=read('season.js');
const calendar=['hakkutsu','kororin'].flatMap(game=>require('./season').load(table,game));
const dates=[...new Set(calendar.flatMap(r=>[new Date(Date.parse(r.start)-86400000).toISOString().slice(0,10),
  r.start,r.end,new Date(Date.parse(r.end)+86400000).toISOString().slice(0,10)]))].sort();
const header=`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>季節のステージ｜通信なしの見本</title>
<style>*{box-sizing:border-box}body{margin:0;background:#0b1021;color:#fff;font:16px/1.5 system-ui,sans-serif}
select,button{font:inherit;cursor:pointer}select{padding:5px;border-radius:8px;background:#fff;color:#181c39}
#sample{display:flex;gap:10px;align-items:center;justify-content:center;padding:6px 0;height:48px;background:#171c32;color:#ffe499;font-size:14px}
</style></head><body><label id="sample">試験日（日本時間） <select id="when">${dates.map(d=>'<option>'+d+'</option>').join('')}</select></label>
<script>
const table=${JSON.stringify(table).replaceAll('<','\\u003c')};
const when=document.getElementById('when');
when.value=when.options[1].value;
function sampleTime(){return Date.parse(when.value+'T12:00:00+09:00')}
const backgrounds=${JSON.stringify(Object.fromEntries(table.map(e=>[e.background,image(e.background)])))};
${common}
</script>`;
const kororin=`<style>
main{max-width:440px;margin:auto;padding:24px 16px}h1{font-size:22px;margin:0}p{color:#cdcbe4;font-size:14px}
article{border:1px solid #736798;border-radius:20px;background:#242540;overflow:hidden;margin-top:16px}
section{padding:16px}#cover{padding:48px 16px 15px;background-size:cover;background-position:center;font-weight:bold;font-size:23px}
h2{font-size:18px;margin:8px 0}button{border:0;background:#ffda80;color:#28193e;font-weight:bold;border-radius:12px;padding:12px}
#keys{display:flex;gap:10px;margin:12px 0}#keys button{flex:1}output{color:#ffde88}#items>div{display:flex;align-items:center;gap:12px;margin-top:12px}
i{display:block;width:52px;aspect-ratio:1;background-size:613.636% 511.364%;background-image:url(${image('img/parts.webp')})}
</style><main><h1>ころりんジュエル</h1><p>接続見本 ・ 仮の絵<br>試験日を選び、ゲーム終了時の最大連鎖を入力します。本編の記録は使いません。</p>
<article><div id="cover"></div><section id="play"><strong id="condition"></strong><div id="keys"></div><output id="notice" aria-live="polite"></output></section></article>
<h2>集めた季節の結晶</h2><div id="items"></div></main>
<script>
const events=Season.load(table,'kororin');
let storage;try{storage=window.localStorage}catch{}
const bag=Season.collection('demo-kororin',storage);
const el=id=>document.getElementById(id);
function shelf(){
 el('items').replaceChildren();
 for (const item of bag.list()){
   const tile=document.createElement('div'), icon=document.createElement('i'),n=item.sprite;
   icon.style.backgroundPosition=(n%6*180/904*100)+'% '+(Math.floor(n/6)*180/724*100)+'%';
   tile.append(icon,item.name+' ・ '+item.earned);
   el('items').append(tile);
 }
 if(!el('items').children.length)el('items').textContent='まだありません';
}
function render(){
 const e=events.find(e=>Season.within(e,sampleTime()));
 el('cover').textContent=e?e.name:'開催中のステージはありません';
 el('cover').style.backgroundImage=e?'linear-gradient(transparent,#131633e6),url('+backgrounds[e.background]+')':'none';
 el('notice').textContent='';
 el('play').hidden=!e;
 shelf();
 if(!e)return;
 el('condition').textContent=Season.describe(e)+'で「'+e.item.name+'」 ・ 無料';
 el('keys').replaceChildren();
 for(const best of [e.rule.min-1,e.rule.min,e.rule.min+1]){
   const btn=document.createElement('button');btn.textContent=best+'連鎖';
   btn.onclick=()=>{
     const state=bag.award(e,{best},sampleTime());
     el('notice').textContent={earned:'結晶を手に入れた！',owned:'獲得済み',short:'条件に届きませんでした',closed:'開催期間外',session:'この画面を開いている間のみ有効です'}[state];
     shelf();
   };
   el('keys').append(btn);
 }
}
when.onchange=render;render();
</script></body></html>`;
fs.writeFileSync('season-kororin.html',header+kororin);

let css=read('stage.css');
for(const f of ['parts','parts2','b0'])css=css.replaceAll('img/'+f+'.webp',image('img/'+f+'.webp'));
const game=read('stage.js')
 .replace('const clock=Season.clock(storage);','const clock={now:sampleTime};')
 .replace("Season.collection('hakkutsu'","Season.collection('demo-hakkutsu'")
 .replace("'+r.background+'","'+(backgrounds[r.background]||r.background)+'")
 .replace("return 'background-image:url(img/b'+Math.floor(i/12)+'.webp);background-position:'+", "return 'background-position:'+")
 .replace('    game = null;', '    when.disabled=false;game = null;')
 .replace('    game = new Run(row,level);','    when.disabled=true;game = new Run(row,level);')
 .replace('  boot().catch', '  when.onchange=menu;boot().catch');
const stages=JSON.parse(read('stages.json'));
for(const r of stages) if(r.status==='playable')r.background=image(r.background);
fs.writeFileSync('season-hakkutsu.html',header+`<style>${css}
#mine{height:calc(100dvh - 48px)}[hidden]{display:none!important}
@media(max-height:729px){#mine .face-slot{top:80px;height:100px}#mine #face{height:92px;width:92px;font-size:74px}#mine .objective{top:185px}#mine .pit{top:230px}#mine .overlay.result{padding-top:186px}}
</style><script>
window.stageOffline=${JSON.stringify(stages).replaceAll('<','\\u003c')};
window.seasonOffline=table;
window.seasonArt=${JSON.stringify(Object.fromEntries(table.filter(e=>e.gemArt).map(e=>[e.gemArt,image(e.gemArt)])))};
window.stageFaces=${JSON.stringify(Object.fromEntries(
  ['normal','smile','joy','surprise','sweat','hurt','focus','regret']
    .map(name=>[name,image('img/stage-face/'+name+'.webp')])))};
${read('chars.js')}
${read('sound.js')}
${read('stage-core.js')}
${game}
</script></body></html>`);
