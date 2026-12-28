const assert=require('node:assert/strict'),fs=require('fs'),z=require('../tools/build_zukan.cjs');
const all=new Map(z.pages()),titles=new Set(),map=fs.readFileSync('sitemap.xml','utf8');
for(const [p,h] of all){
 assert.equal(fs.readFileSync(p+'index.html','utf8'),h);
 assert.equal(map.split('<loc>'+z.SITE+p+'</loc>').length,2,p);
 const title=h.match(/<title>(.*?)<\/title>/)[1];assert(!titles.has(title),title);titles.add(title);
 for(const [,href] of h.matchAll(/rel="alternate" hreflang="[^"]+" href="([^"]+)"/g)){
 const peer=all.get(href.slice(z.SITE.length));assert(peer&&peer.includes('href="'+z.SITE+p+'"'),p);
 }
 if(p.startsWith('zukan/'))continue;
 assert(h.includes('G-CX2WH9VGQ5')&&h.includes('rel="canonical" href="'+z.SITE+p+'"'));
 const ja=all.get(p.slice(p.indexOf('zukan/')));
 assert(ja.includes(h.match(/property="og:image" content="([^"]+)"/)[1]));
 for(const [,url] of h.matchAll(/href="([^"]+)"/g))assert(all.has(url.slice(z.SITE.length)),url);
 assert(!/[ぁ-ヿ]/.test(h));
}
console.log('OK',all.size,'unique titles');
