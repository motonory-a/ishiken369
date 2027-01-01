const {chromium}=require("playwright"),fs=require("fs"),assert=require("node:assert/strict"),path=require("path");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{
 for(const width of [320,360,393]){
  const p=await browser.newPage({viewport:{width,height:758},serviceWorkers:"block"});
  p.setDefaultTimeout(4200);
  const errors=[];
  p.on("pageerror",e=>{errors.push(e.message);console.error(e.message.slice(0,120))});
  await p.route('**/*',r=>{
   const u=new URL(r.request().url()),f=path.resolve('.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
   if(u.host!=='local.test'||!f.startsWith(process.cwd()+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile()) return r.abort();
   return r.fulfill({path:f});
  });
  const go=async(url='/')=>p.goto('https://local.test'+url,{waitUntil:'domcontentloaded'}),l=s=>p.locator(s).first(),click=s=>l(s).evaluate(b=>b.click());
  const measure=async s=>console.log(width,s,await p.evaluate(sel=>[document.body.scrollHeight,document.documentElement.scrollWidth,Math.ceil((document.querySelector(sel).getBoundingClientRect().top+scrollY)/758)],s));
 for(const [prefix,col] of [['',1],['en/',2],['zh-hant/',3]]){
  const time=width===320?'2028-02-29':width===360?'2027-03-01':'2027-01-01';
  await p.clock.setFixedTime(new Date(time+'T01:00:00Z'));
  await go('/'+prefix+'zukan/');
  const row=JSON.parse(fs.readFileSync('data/reading1190/greetings.json'))[time.slice(-5)];
  await l('#greeting a').waitFor();assert.equal(await l('#greeting a').textContent(),row[col]);
  await l('#greeting a').click();
  assert.ok(p.url().endsWith('/'+String(row[0]).padStart(3,'0')+'/'));
  if(col!==3){await l('#club-story summary').click();await l('#club-story p').waitFor()}
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 console.log(width,'ok');
  assert.deepEqual(errors,[]);
  await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
