const fs=require('node:fs'),assert=require('node:assert/strict');
for(const [lang,check] of [['en','EN-TEXT-CHECK-276'],['zh-hant','TW-TEXT-CHECK-286']]){
 const dir='data/locales/'+lang;
 if(!fs.existsSync(dir))continue;
 const all=fs.readdirSync(dir).filter(f=>f.endsWith('.json')).flatMap(f=>JSON.parse(fs.readFileSync(dir+'/'+f)));
 const members=all.filter(r=>r.n),stories=all.filter(r=>!r.n);
 for(const [rows,key,len] of [[members,'n',369],[stories,'number',180]]){
  assert.deepEqual(rows.map(r=>r[key]).sort((a,b)=>a-b),Array.from({length:len},(_,i)=>i+1));
  for(const row of rows)assert(row.reviewed===true&&row.check===check&&!/[ぁ-ヿ]|##|→/.test(row.body));
 }
 for(const row of stories){
  const peers=members.filter(m=>m.stoneJa===row.stoneJa);
  assert.equal(peers.length,1,row.stoneJa);
  const m=peers[0];assert.equal(m.stone,row.stone);
  const html=fs.readFileSync(lang+'/zukan/'+String(m.n).padStart(3,'0')+'/index.html','utf8');
  assert(html.includes('<h2>'+row.stone.replaceAll('&','&amp;')+'</h2>'));
 }
 console.log(lang,members.length,stories.length);
}
