// 1〜10面を通した難しさの線。表(Markdown)と図(SVG)を作る。 node stage-curve.cjs [出力の置き場]
// 1〜5面は stage-players.cjs、6〜10面は stage610-players.cjs。同じ物差し・同じ種(N=1000、SEED=100001 が既定)。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const a=require('./stage-players.cjs'),b=require('./stage610-players.cjs');
const N=Number(process.env.N||1000),SEED=Number(process.env.SEED||100001),out=process.argv[2]||'.';
const rows=[...require('./stages.json').filter(r=>r.status==='playable').map(r=>[r,a.table(r,N,SEED)]),
  ...require('./stages-next.json').map(r=>[r,b.table(r,N,SEED)])];
const pct=x=>Math.round(100*x/N);
const data=rows.map(([r,t])=>({id:r.id,name:r.name,rows:r.terrain.length,first:pct(t[0].clear),mid:pct(t[1].clear),top:pct(t[2].clear),
  near:pct(t[0].near),out:pct(t[0].out),sec:t[0].seconds}));
let md='|面|名前|段|初めて|ふつう|上手|初めての人の あと少し|初めての人の 灯り切れ|1回の秒|\n|---|---|---|---|---|---|---|---|---|\n';
for(const d of data)md+=`|${d.id}|${d.name}|${d.rows}|${d.first}%|${d.mid}%|${d.top}%|${d.near}%|${d.out}%|${d.sec}|\n`;
// 図: 色は見分けやすい順の3色(青・だいだい・水色)。線の右端に名前、点の上に初めての人の数字。
const W=960,H=540,L=64,R=120,T=70,B=86,x=i=>L+(W-L-R)*i/9,y=v=>T+(H-T-B)*(1-v/100);
const series=[['上手','top','#00b894'],['ふつう','mid','#f47230'],['初めて','first','#257de0']];
let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="'Noto Sans CJK JP','Noto Sans JP','Hiragino Sans',sans-serif">
<rect width="${W}" height="${H}" fill="#ffffff"/>
<text x="${L}" y="30" font-size="20" font-weight="700" fill="#191919">キラキラ発掘 1〜10面の難しさの線(クリアできた割合)</text>
<text x="${L}" y="52" font-size="13" fill="#666666">同じ遊び手の物差しで各${N}回。人の成功率の予想ではなく、面どうしを比べるための数字</text>`;
for(const v of [0,25,50,75,100])svg+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="#e6e6e6"/><text x="${L-10}" y="${y(v)+4}" font-size="12" text-anchor="end" fill="#666666">${v}%</text>`;
svg+=`<rect x="${x(7)-26}" y="${T}" width="52" height="${H-T-B}" fill="#f3f3f3"/><text x="${x(7)}" y="${T+16}" font-size="12" text-anchor="middle" fill="#666666">休みの面</text>`;
svg+=`<line x1="${x(4.5)}" x2="${x(4.5)}" y1="${T}" y2="${H-B}" stroke="#bdbdbd" stroke-dasharray="4 4"/><text x="${x(4.5)+6}" y="${H-B-8}" font-size="12" fill="#666666">ここから下書き(6〜10面)</text>`;
data.forEach((d,i)=>{svg+=`<text x="${x(i)}" y="${H-B+20}" font-size="13" font-weight="700" text-anchor="middle" fill="#191919">${d.id}面</text><text x="${x(i)}" y="${H-B+38}" font-size="11" text-anchor="middle" fill="#666666">${d.name.length>6?d.name.slice(0,6)+'…':d.name}</text>`});
for(const [label,key,color] of series){
  svg+=`<polyline fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" points="${data.map((d,i)=>x(i)+','+y(d[key])).join(' ')}"/>`;
  data.forEach((d,i)=>{svg+=`<circle cx="${x(i)}" cy="${y(d[key])}" r="4.5" fill="${color}" stroke="#ffffff" stroke-width="2"/>`});
  const last=data[data.length-1][key];
  svg+=`<text x="${x(9)+14}" y="${y(last)+5}" font-size="14" font-weight="700" fill="#191919">${label} ${last}%</text>`;
}
data.forEach((d,i)=>{svg+=`<text x="${x(i)}" y="${y(d.first)+(i===0?22:-12)}" font-size="13" font-weight="700" text-anchor="middle" fill="#191919">${d.first}</text>`});
svg+=`<text x="${x(0)+18}" y="${y(data[0].first)+22}" font-size="11" fill="#666666">物差しが厳しく出る面</text>`;
svg+=`<text x="${L}" y="${H-14}" font-size="12" fill="#666666">点の上の数字は「初めて」の人。初めて=28%は反応できず、読めるのは39%。ふつう=14%・65%。上手=2%・95%。</text></svg>`;
fs.writeFileSync(path.join(out,'nanido_1_10.svg'),svg);
fs.writeFileSync(path.join(out,'nanido_1_10.md'),md);
fs.writeFileSync(path.join(out,'nanido_1_10.json'),JSON.stringify(data));
console.log(md);
