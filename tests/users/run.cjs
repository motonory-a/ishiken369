const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const path=require('node:path')
async function run(browser,u){
 const page=await browser.newPage({viewport:{width:u.width||390,height:u.height||820},
  locale:u.lang||'ja',hasTouch:!!u.touch,deviceScaleFactor:u.dpi||1,
  colorScheme:u.dark?'dark':'light',contrast:u.contrast,reducedMotion:u.calm?'reduce':'no-preference',serviceWorkers:'block'})
 page.setDefaultTimeout(5000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{
  const url=new URL(r.request().url())
  if(url.origin!=='https://local.invalid'||!/^\/game\/(index\.html|\w+\.js|snd\/\w+\.mp3|img\/\w+\.webp)$/.test(url.pathname))return r.abort()
  return r.fulfill({path:path.join(__dirname,'../..',url.pathname)}).catch(()=>r.abort())
 })
 // Observe real Web Audio nodes without replacing the sound engine.
 await page.addInitScript(()=>{
  window.gains=[]
  const make=AudioContext.prototype.createGain
  AudioContext.prototype.createGain=function(){
   const node=make.call(this)
   gains.push(node)
   return node
  }
 })
 const press=s=>page.locator(s)[u.touch?'tap':'click']()
 const levels=async expected=>{
  const actual=await page.evaluate(()=>gains.slice(0,4).map(g=>+g.gain.value.toFixed(3)))
  assert.deepEqual(actual,expected)
 }
 try{
  await page.goto('https://local.invalid/game/index.html')
  if(u.zoom)await page.addStyleTag({content:'#soundPanel{font-size:'+16*u.zoom+'px}'})
  await press('#bmus')
  for(const [key,value] of Object.entries({music:50,effects:25,speech:75}))await page.fill('#'+key,String(value))
  await press('#silent')
  await press('#soundClose')
  await page.reload()
  await press('#bgo')
  await levels([0,.31,.25,.75])
  await press('#bsnd')
  await levels([.55,.31,.25,.75])
  await page.waitForTimeout(u.delay||0)
  if(u.offline)await page.context().setOffline(true)
  await press('#bpau')
  await press('#pauseSound')
  await press('#focusMode')
  await levels([.55,0,.25,.75])
  assert(await page.locator('html.focus').count())
  if(u.backs)await page.evaluate(()=>window.__ishikenBack())
  else await press('#soundClose')
  await press('#bres')
  await page.waitForFunction(()=>window.__t.state==='play')
  await press('#bpau')
  await press('#pauseSound')
  await press('#focusMode')
  await levels([.55,.31,.25,.75])
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({profileId:u.id,success:true}))
 }catch(e){console.error(u.id,errors.slice(0,2),e.message.slice(0,250));process.exitCode=1}
 finally{await page.context().close()}
}
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME})
 try{for(const u of require('./users.json'))await run(browser,u)}
 finally{await browser.close()}
})()
