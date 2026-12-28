const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {chromium}=require(process.env.PLAYWRIGHT_CORE)
const {execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'../../public')
const fixture=JSON.parse(fs.readFileSync(process.argv[2]))
const now=Date.parse('2026-12-29T08:14:00+11:00')
const stamp=now/1000-240
const past=f=>execFileSync('git',['show','1c91477:public/'+f])
const station={time:stamp,wind_speed_10m:19,gust:32,direction:'NE',temperature_2m:25.7,relative_humidity_2m:54}
fixture.activityCheck={time:stamp,limit:'hold'}
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN})
 try{
  for(const local of [true,false]){
   const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Australia/Melbourne',serviceWorkers:'block'})
   p.setDefaultTimeout(7000)
   const errors=[];p.on('pageerror',e=>errors.push(e.message))
   await p.clock.setFixedTime(now)
   const base='https://preview.invalid/'
   const stale=[]
   await p.route('**/*',r=>{
    const u=new URL(r.request().url())
    if(u.origin!==new URL(base).origin)return r.abort()
    if(u.pathname==='/conditions.json')return r.fulfill({json:fixture})
    if(u.pathname==='/station.json')return r.fulfill({json:{history:[station]}})
    const file=u.pathname==='/'?'index.html':u.pathname.slice(1)
    if(u.searchParams.get('v')==='slimwind1'&&['index.html','forecast.html','ski-status.js'].includes(file)){
     stale.push(file);return r.fulfill({body:past(file),contentType:file.endsWith('.html')?'text/html':'application/javascript'})
    }
    if(file==='index.html'&&local)return r.fulfill({contentType:'text/html',body:fs.readFileSync(root+'/index.html','utf8').replace('<html ','<html data-local-observations ')})
    return fs.existsSync(path.join(root,file))?r.fulfill({path:path.join(root,file)}):r.abort()
   })
   await p.goto(base)
   const card=p.locator('#ski-status[data-state]')
   const state=async()=>[await card.getAttribute('data-state'),await card.innerText()]
   const initial=await state()
   assert.equal(initial[0],'hold')
   await card.tap()
   await p.waitForURL('**/forecast.html*')
   await p.locator('a[href*="index.html"]').first().tap()
   await p.waitForURL('**/index.html*')
   const after=await state()
   console.log({local,initial,after,stale})
   assert.deepEqual(after,initial)
   assert.deepEqual(stale,[])
   await card.tap();await p.waitForURL('**/forecast.html*')
   await p.goBack();assert.deepEqual(await state(),initial)
   await p.clock.setFixedTime(now+21*60000)
   await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})))
   await p.waitForSelector('#ski-status[data-state="unknown"]')
   assert.deepEqual(errors,[])
   await p.close()
  }
  console.log('PASS warm cache, forecast link, browser Back and stale page restore')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
