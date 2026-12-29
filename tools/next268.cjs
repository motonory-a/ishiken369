const path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const dir=path.join(__dirname,'../data/next268');
const all=key=>fs.readdirSync(dir).filter(x=>x.startsWith(key)).sort().flatMap(x=>require(path.join(dir,x)));
const stories=new Map(all('stories').map(r=>[r.n,r])),guides=all('guides');
assert.equal(stories.size,201);
assert.equal(guides.length,30);
exports.story=(c,esc)=>{
 const r=stories.get(c.n);if(!r)return '';
 assert(c.name===r.name&&c.stone===r.stone);
 return '<section class="card pad"><h2 class="sec-t">部室のひとこま</h2><p>'+esc(r.body)+'</p></section>';
};
exports.group=(p,esc)=>{
 const slots=['blue','red','green','pink','yellow','lightblue','purple','white','black','orange'];
 return guides.filter(({n})=>p===(n<=12?'zukan/birthday/'+String(n).padStart(2,'0')+'/':n<=22?'zukan/color/'+slots[n-13]+'/':'zukan/stones/')).map(({n,title,body,refs})=>{
 const links=refs.map(line=>[...line.matchAll(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g)].map(([,label,url])=>'<a style="display:inline-block;max-width:100%;overflow-wrap:anywhere;min-height:44px" href="'+esc(url)+'">'+esc(label)+'</a>').join(' ／ '));
 assert(links.length===2&&links.every(Boolean));
 return '<details class="card pad" id="guide-'+n+'"><summary style="min-height:44px;cursor:pointer;overflow-wrap:anywhere">'+esc(title)+'</summary>'+body.map(x=>'<p>'+esc(x)+'</p>').join('')+'<p>図鑑で見比べる　'+links[0]+'</p><p>資料　'+links[1]+'</p></details>';
 }).join('');
};
