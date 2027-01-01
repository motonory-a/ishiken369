// node tests/wish-filter.cjs with Playwright and CHROMIUM
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const expected={
  "恋愛": "恋愛をテーマに、ピンクや赤の石を集めました。",
  "仕事・勉強": "仕事や勉強をテーマに、黄色や青、金色や銀色の石を集めました。",
  "金運": "金運をテーマに、黄色や金色、銀色、緑の石を集めました。",
  "癒やし": "水色や緑、紫の石を集めました。色の違いを見比べてみてね。",
  "お守り": "お守りをテーマに、黒や茶色、透明な石や白い石を集めました。",
  "直感": "直感をテーマに、紫や青、虹色の石を集めました。",
  "元気": "太陽を思わせる明るい色の石を見てみよう。"
};
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
 try {
  for(const width of [320,393]){
   const page=await browser.newPage({viewport:{width,height:740},serviceWorkers:'block'});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(4500);
   await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
    if(u.origin==='https://local.invalid'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
    return route.abort();
   });
   await page.goto('https://local.invalid/');
   await page.locator('.h-cta').getByText('8問で推し診断',{exact:false}).waitFor();
   await page.locator('.e-stones').click();
   await page.waitForSelector('[data-sw]');
   const chips=page.locator('[data-sw]');
   assert.equal(await chips.count(),7);
   for(const chip of await chips.all()){
    await chip.click();
    const label=await chip.getAttribute('data-sw');
    const text=await page.locator('#slist > p.muted:not(.center)').innerText();
    assert.equal(text,expected[label]);
    assert((await page.locator('#slist .scard').count())>0);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   await page.fill('#sq','zzzz0000');
   await page.getByText(/該当する石がありません/).waitFor();
   await page.locator('#sclear').click();
   assert.equal(await page.locator('#slist > p.muted:not(.center)').count(),0);
   await page.fill('#sq','');
   await page.locator('#slist .scard').first().click();
   await page.waitForURL('**/#/stone/**');
   await page.waitForSelector('a.back[href="#/stones"]');
   assert.doesNotMatch(await page.locator('#app').innerText(),/言い伝え|石を集めました/);
   await page.goto('https://local.invalid/#/girl/1');
   await page.waitForSelector('.hero2');
   assert.doesNotMatch(await page.locator('#app').innerText(),/言い伝え|石を集めました/);
   await page.goto('https://local.invalid/#/girls');
   await page.fill('#q','zzzz0000');
   await page.getByText(/条件に合う部員がいません/).waitFor();
   assert.deepEqual(errors,[]);
   console.log('PASS',width,'7 filters, reset, details, two empty states');
   await page.close();
  }
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
