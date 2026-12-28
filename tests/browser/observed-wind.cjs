const {chromium}=require(process.env.PLAYWRIGHT_CORE)
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const data=JSON.parse(fs.readFileSync(process.argv[2]))
const now=Date.parse('2026-12-29T08:14:00+11:00')/1000
const root=path.resolve(__dirname,'../../public')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN})
 try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,timezoneId:'Australia/Melbourne',serviceWorkers:'block'})
 p.setDefaultTimeout(6000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 let station,local=true
 await p.clock.setFixedTime(now*1000)
 await p.route('**/*',r=>{
  const u=new URL(r.request().url())
  if(u.pathname.endsWith('conditions.json'))return r.fulfill({json:data})
  if(u.pathname.endsWith('/station.json'))return r.fulfill({json:{history:[station]}})
  if(u.hostname!=='preview.invalid')return r.abort()
  if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(root+'/index.html','utf8').replace('<html ',local?'<html data-local-observations ':'<html ')})
  const file=path.join(root,u.pathname);return fs.existsSync(file)?r.fulfill({path:file}):r.abort()
 })
 async function load(limit,age=240,speed=19,gust=32){
  station={time:now-age,wind_speed_10m:speed,temperature_2m:25.7,relative_humidity_2m:54,gust,direction:'NE',pressureTime:now-age,pressure_msl:1009.8}
  data.activityCheck=limit?{time:now-age,limit}:null
  await p.goto('https://preview.invalid/')
  await p.waitForSelector('#ski-status[data-state]');await p.waitForSelector('#metrics button',{state:'attached'})
  const result=await p.locator('#ski-status').evaluate(e=>[e.dataset.state,e.innerText])
  console.log(result,await p.innerText('#temperature'))
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  return result[0]
 }
 const state=await load('hold')
 if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+'.png',fullPage:true})
 assert.equal(state,'hold')
 assert.equal(await p.innerText('#temperature'),'25.7°C')
 assert.match(await p.textContent('#metrics'),/19 km\/h/);assert.match(await p.textContent('#metrics'),/54%/);assert.match(await p.textContent('#metrics'),/1,?009.8 hPa/)
 assert.match(await p.innerText('#ski-detail'),/32/)
 assert.equal(await load('both',1201,5,8),'unknown')
 assert.equal(await load('both',-600,5,8),'unknown')
 assert.equal(await load('both',240,7,8),'now')
 assert.equal(await p.getAttribute('#ski-status img','alt'),'Wakeboarding')
 assert.equal(await load('hold',240,6,20),'hold')
 local=false
 assert.equal(await load('hold'),'hold')
 assert.equal(await load(null),'unknown')
 assert.equal(await load('both',240,7,9),'now')
 assert.deepEqual(errors,[])
 console.log('PASS nearby override, observed fields, timestamps, gusts, no forecast upgrade, shared guard and missing readings')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
