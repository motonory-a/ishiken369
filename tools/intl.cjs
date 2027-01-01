const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const esc=v=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const root=path.resolve(__dirname,'..','data/locales');
function read(lang){
 const dir=path.join(root,lang);
 return fs.existsSync(dir)?fs.readdirSync(dir).filter(f=>f.endsWith('.json')).sort().flatMap(f=>{
 const a=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
 assert(Array.isArray(a)&&a.length<=30,f);return a;}):[];
}
function translate(ja,C,site,source=read){
 const result=[],versions=new Map(),names={ja:'日本語',en:'English','zh-hant':'繁體中文'},tags={ja:'ja',en:'en','zh-hant':'zh-Hant'};
 const member=n=>'zukan/'+String(n).padStart(3,'0')+'/';
 for(const lang of Object.keys(tags).slice(1)){
 const records=new Map(),stones=new Map(),titles=new Set(),texts=new Set();
 for(const r of source(lang)){
  assert((r.reviewed===true||(!process.argv.includes("--release")&&r.reviewed===false&&r.source==="ZUKAN-EN-TEXT-271"&&lang==="en"))&&typeof r.body==='string'&&r.body.trim()&&!/[ぁ-ヿ]/.test(r.body),'review/body');
  const key=r.n??r.stoneJa,table=r.n?records:stones;
  assert(!table.has(key)&&!texts.has(r.body)&&typeof r.stone==='string'&&r.stone.trim(),'duplicate/stone');
  if(r.n)assert(C.some(c=>c.n===r.n&&c.stone===r.stoneJa)&&typeof r.name==='string'&&r.name.trim(),'member mismatch');
  else assert(C.some(c=>c.stone===key),'unknown stone');
  table.set(key,r);texts.add(r.body);
 }
 if(!records.size)continue;
 const L=require('./locale-'+lang+'.cjs'),pages=new Map();
 for(const [p,h] of ja){
  const id=Number(p.split('/')[1]),r=records.get(id);
  if(id&&!r)continue;
  const m=p.match(/birthday\/(\d+)/),color=p.match(/color\/([^/]+)/);
  const title=r?(L.memberTitle||'')+r.name+' · '+r.stone+' #'+id:L.title(p,m,color);
  assert(title&&!titles.has(title)&&!/[ぁ-ヿ]/.test(title),title);titles.add(title);
  // Japanese reading guides can link outside this birthday or colour group.
  // Only the original member list determines membership and order abroad.
  const directory=h.replace(/<details [^>]*id="guide-\d+"[^>]*>[\s\S]*?<\/details>/g,'');
  const linked=[...new Set([...directory.matchAll(/href="[^"]*zukan\/(\d{3})\/"/g)].map(v=>+v[1]))];
  const ids=linked.filter(i=>records.has(i));
  if(!id&&(m||color)&&!ids.length)continue;
  pages.set(p,{r,title,ids,image:h.match(/<meta property="og:image" content="([^"]+)"/)[1]});
 }
 for(const [p,{r,title,ids,image}] of pages){
  const url=site+lang+'/'+p,desc=esc(r?r.body.slice(0,155):L.desc(title));
  const link=(to,t)=>'<a href="'+site+lang+'/'+to+'">'+esc(t)+'</a>';
  const label=t=>L.linkLabel?L.linkLabel(t):t;
  const links=Array.from(pages).filter(([q,v])=>!v.r&&q!==p&&q.split('/').length<=4).map(([q,v])=>link(q,label(v.title)));
  const note=r&&stones.get(r.stoneJa);
  assert(!note||note.stone===r.stone);
  const para=s=>s.split('\n').map(x=>'<p>'+esc(x)+'</p>').join('');
  const details=r?'<img width="160" height="160" src="'+image+'" alt="'+esc(r.name)+'">'+para(r.body)+(note?'<h2>'+esc(note.stone)+'</h2>'+para(note.body):''):'';
  const list=r?'':(['zukan/color/','zukan/birthday/'].includes(p)?Array.from(pages).filter(([q])=>q.startsWith(p)&&q!==p).map(([q,v])=>link(q,label(v.title))):ids.map(i=>link(member(i),records.get(i).name+' · '+records.get(i).stone))).map(l=>'<li>'+l+'</li>').join('');
  const head=ja[0][1].split('<head>')[1].split('</script>').slice(0,2).join('</script>')+'</script>';
  const ld=JSON.stringify({'@context':'https://schema.org','@type':r?'WebPage':'CollectionPage',name:title,url,inLanguage:tags[lang]}).replace(/</g,'\\u003c');
  const html='<!doctype html><html lang="'+tags[lang]+'"><head>'+head+'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><meta name="description" content="'+desc+'"><link rel="canonical" href="'+url+'">'+Object.entries({title:esc(title),description:desc,url,image,type:r?'article':'website',locale:L.locale}).map(([k,v])=>'<meta property="og:'+k+'" content="'+v+'">').join('')+ '<script type="application/ld+json">'+ld+'</script><style>body{max-width:44rem;margin:auto;padding:1rem;line-height:1.7;overflow-wrap:anywhere;color:#322844;background:#fcfaff}a{color:#593a95;display:inline-block;padding:.55rem}img{object-fit:contain}</style></head><body><main><nav>'+links.join(' ')+'</nav><h1>'+esc(title)+'</h1>'+details+'<ul>'+list+'</ul></main></body></html>';
  result.push([lang+'/'+p,html]);if(!versions.has(p))versions.set(p,['ja']);versions.get(p).push(lang);
 }
 }
 return ja.concat(result).map(([p,h])=>{
  const q=p.slice(p.indexOf('zukan/')),langs=versions.get(q);if(!langs)return [p,h];
  const addr=l=>site+(l==='ja'?'':l+'/')+q;
  return [p,h.replace('</head>',langs.map(l=>'<link rel="alternate" hreflang="'+tags[l]+'" href="'+addr(l)+'">').join('')+'</head>').replace(/<main[^>]*>/,b=>b+'<nav'+(p.startsWith('en/')?' aria-label="Language"':p.startsWith('zh-hant/')?' aria-label="語言"':'')+' style="text-align:center;position:relative">'+langs.map(l=>'<a style="display:inline-block;min-height:44px;line-height:44px" lang="'+tags[l]+'" href="'+addr(l)+'">'+names[l]+'</a>').join(' · ')+'</nav>')];
 });
}
module.exports={translate,read};
