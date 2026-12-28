const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {chromium}=require(process.env.PLAYWRIGHT_CORE)
const root=path.resolve(__dirname,'../../public')
const data=JSON.parse(fs.readFileSync(process.argv[2]))
const now=Date.parse('2026-12-29T08:39:00+11:00')/1000
const speeds=data.windOutlook.hourly.wind_speed_10m
assert.equal(speeds[8],13.1)
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN})
 try {
  for(const local of [true,false]){
   const p=await browser.newPage({viewport:{width:local?390:320,height:844},isMobile:true,timezoneId:'Australia/Melbourne',serviceWorkers:'block'})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.setDefaultTimeout(5000)
   let station,requests=0
   await p.route('**/*',r=>{
    const u=new URL(r.request().url())
    if(u.hostname!=='preview.invalid')return r.abort()
    if(u.pathname==='/conditions.json')return r.fulfill({json:data})
    if(u.pathname==='/station.json'){requests++;return r.fulfill({json:{history:station?[station]:[]}})}
    if(u.pathname==='/forecast.html')return r.fulfill({contentType:'text/html',body:fs.readFileSync(root+'/forecast.html','utf8').replace('<html ',local?'<html data-local-observations ':'<html ')})
    const f=path.join(root,u.pathname)
    return fs.existsSync(f)?r.fulfill({path:f}):r.abort()
   })
   const today=p.locator('#days li').first(),row=p.locator('#hourly-wind tr').first(),summary=p.locator('#ski-window')
   async function load(limit,wind,gust,age=540){
    station=limit?{time:now-age,wind_speed_10m:wind,gust}:null
    data.activityCheck=limit?{time:now-age,limit}:null
    await p.clock.setFixedTime(now*1000)
    await p.goto('https://preview.invalid/forecast.html',{waitUntil:'networkidle'})
    await row.waitFor({state:'attached'})
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   }
   speeds[8]=13.1
   await load('hold',20,33)
   console.log({local,card:await today.innerText(),summary:await summary.innerText(),hour:await row.textContent(),icons:await row.locator('img').count()})
   if(process.env.CAPTURE)await today.screenshot({path:process.env.CAPTURE+(local?'390':'320')+'.png'})
   const held=async message=>{
    assert((await today.innerText()).includes(message))
    assert((await summary.innerText()).includes(message))
    assert.equal(await summary.locator('img').count(),0)
    assert.equal(await row.locator('img').count(),0)
    assert.deepEqual(await today.locator('.daylight small').allInnerTexts(),['7–8pm'])
    assert.equal(await today.locator('.daylight img').getAttribute('alt'),'Wakeboarding')
   }
   await held('Wind too strong')
   assert.match(await row.textContent(),/13\.1/)
   const tomorrow=await p.locator('#days li').nth(1).innerText()
   await load('hold',8,21);await held('Wind too strong')
   await load(null);await held('Wind check unavailable')
   await load('both',7,8,1201);await held('Wind check unavailable')
   await load('both',7,8)
   assert.equal(await row.locator('img').getAttribute('alt'),'Wakeboarding')
   assert.match(await today.innerText(),/Now–9am/)
   speeds[8]=8
   await load('wake',8,14)
   for(const el of [row,summary,today])assert.equal(await el.locator('img.ski-mark').first().getAttribute('alt'),'Wakeboarding')
   assert.equal(await p.locator('#days li').nth(1).innerText(),tomorrow)
   await load('both',7,8)
   assert.equal(await row.locator('img').getAttribute('alt'),'Slalom and wakeboarding')
   await p.clock.setFixedTime((now+720)*1000)
   await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})))
   await held('Wind check unavailable')
   // A merged forecast period must keep its later hours after a live hold.
   speeds[9]=8
   await load('hold',20,33)
   assert.deepEqual(await today.locator('.daylight small').allInnerTexts(),['9–10am','7–8pm'])
   assert.equal(await p.locator('#hourly-wind tr').nth(1).locator('img').getAttribute('alt'),'Slalom and wakeboarding')
   speeds[9]=15.4
   speeds[8]=17
   await load('both',7,8)
   assert.equal(await row.locator('img').count(),0)
   assert.doesNotMatch(await today.innerText(),/Now–/)
   assert.equal(requests>0,local)
   assert.deepEqual(errors,[])
   await p.close()
  }
  console.log('PASS forecast daily card, 24-hour summary, hourly icons, gusts, expiry and recovery')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
