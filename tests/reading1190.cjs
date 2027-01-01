const fs=require('fs'),assert=require('node:assert/strict');
const rows=require('../data/reading1190/stories.json'), days=require('../data/reading1190/greetings.json');
const z=require('../tools/build_zukan.cjs');
for(const [i,row] of rows.entries()){
 assert.equal(row.n,i+1);
 for(const language of ['en','ja']){
  const file=(language==='en'?'en/':'')+'zukan/'+String(row.n).padStart(3,'0')+'/index.html';
  const html=fs.readFileSync(file,'utf8');
  assert.equal(html.split('id="club-story"').length,2,file);
  assert(html.includes(row[language].replaceAll('&','&amp;').replaceAll("'",'&#39;').replaceAll('"','&quot;')),file);
  assert.equal((html.match(/G-CX2WH9VGQ5/g)||[]).length,2);
 }
}
for(let d=0;d<366;d++){
 const k=new Date(Date.UTC(2028,0,1+d)).toISOString().slice(5,10);
 const [id,...texts]=days[k];assert.equal(z.C[id-1].date,k.split('-').map(Number).join('月')+'日');
 assert.equal(texts.filter(Boolean).length,3);
}
console.log('369 pairs / 366 dates OK');
