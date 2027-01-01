// Run after regenerating data/images.js. Keep the full catalog for other consumers.
const fs = require('node:fs'), assert = require('node:assert/strict');
const text = fs.readFileSync('data/images.js','utf8').trim();
assert(text.startsWith('window.IMAGES=') && text.endsWith(';'));
const rows = JSON.parse(text.slice('window.IMAGES='.length,-1));
assert(!/\.sheets\b|["']sheets["']/.test(fs.readFileSync('app.js','utf8')));
const people = Object.values(rows).filter(x=>x && typeof x ==='object');
assert.equal(people.length,369);
for(const [k,v] of Object.entries(rows)) if(people.includes(v)){const {sheets,...home}=v;rows[k]=home;}
const out = 'window.IMAGES='+JSON.stringify(rows)+';\n';
if(process.argv.includes('--check'))assert.equal(fs.readFileSync('data/home-images.js','utf8'),out);
else fs.writeFileSync('data/home-images.js',out);
