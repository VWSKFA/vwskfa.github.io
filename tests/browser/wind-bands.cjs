const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const fixture=JSON.parse(fs.readFileSync(process.env.TABLET_DATA||'../tablet/conditions.json','utf8'));
const root=path.resolve(__dirname,'../../public');
const start=process.argv[2]||'https://preview.invalid/';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
 const p=await b.newPage({viewport:{width:320,height:680},isMobile:true,hasTouch:true,timezoneId:'Australia/Melbourne',serviceWorkers:'block'});p.setDefaultTimeout(9000);
 const errors=[],counts=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.clock.setFixedTime(new Date(Date.parse(fixture.windOutlook.retrieved)+1000));
 // Isolate the original model cutoffs with a fresh, non-restricting observation.
 // observed-wind.cjs separately covers missing, stale and limiting checks.
 fixture.activityCheck={time:Date.parse(fixture.windOutlook.retrieved)/1000,limit:'both'};
 const h=fixture.windOutlook.hourly;
 const offsets=h.time.indexOf(Math.floor(Date.parse(fixture.windOutlook.retrieved)/3600000)*3600);
 assert(offsets>=0);
 await p.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(/vwskfa-page-opens|release-assets|\/releases\/(download|assets)\//.test(u.href)){counts.push(u.href);return r.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*'}})}
  if(u.pathname.endsWith('conditions.json'))return r.fulfill({json:fixture});
  if(u.origin!==new URL(start).origin)return r.abort();
  if(process.argv[2])return r.continue();
  const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);return fs.existsSync(file)?r.fulfill({path:file}):r.abort();
 });
 for(const [speed,expected] of [[10,'ski-wake'],[10.1,'wake-only'],[15,'wake-only'],[15.1,null],[null,null]]){
  h.wind_speed_10m.fill(17);h.wind_speed_10m[offsets]=speed;
  await p.goto(start);
  await p.waitForSelector('#ski-status[data-state]');
  const a=p.locator('#ski-status img');
  console.log(speed,await a.evaluate(el=>[el.parentElement.dataset.state,el.parentElement.innerText,el.getBoundingClientRect().width,getComputedStyle(el).display]));
  if(expected){assert.match(await a.getAttribute('src'),new RegExp(expected));await a.evaluate(i=>i.decode());assert(await a.isVisible())}
  else assert(!await a.isVisible());
  if(expected){
   assert.match(await p.locator('#ski-title').innerText(),/^Now–[0-9]+(:[0-9]{2})?[ap]m$/);
   assert.equal(await a.getAttribute('alt'),speed<=10?'Slalom and wakeboarding':'Wakeboarding');
   assert((await p.locator('#ski-detail').innerText()).startsWith('Wind '+speed+' · Gusts '));
  }
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 h.wind_speed_10m.splice(offsets,5,10,10.1,15,15.1,null);
 await p.click('#ski-status');await p.waitForSelector('#days li');
 await p.locator('#wind-detail summary').click();
 assert.equal(await p.locator('#wind-chart line.threshold').count(),2);
 const icons=await p.locator('#hourly-wind tr').evaluateAll(a=>a.slice(0,5).map(e=>e.querySelector('img')?.getAttribute('alt')||null));
 assert.deepEqual(icons,['Slalom and wakeboarding','Wakeboarding','Wakeboarding',null,null]);
 assert.doesNotMatch(await p.locator('body').innerText(),/wakeboard(ing)? only/i);
 const links=p.locator('.willyWind');assert.equal(await links.count(),7);
 for(let i=0;i<7;i++){
  const url=new URL(await links.nth(i).getAttribute('href'));
  assert.equal(url.origin+url.pathname,'https://www.willyweather.com.au/graphs.html');
  assert.equal(url.searchParams.get('startDate'),fixture.outlook.daily.time[i]);
  assert.match(url.searchParams.get('graph'),/outlook:1,location:13472,.*id:wind,type:forecast/);
 }
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const item=p.locator('li').filter({has:p.locator('[data-date="2026-12-28"]')}).locator('.willyWind');
 await item.scrollIntoViewIfNeeded();if(process.env.WIND_CAPTURE)await p.screenshot({path:process.env.WIND_CAPTURE});
 await p.route('https://www.willyweather.com.au/graphs.html*',r=>r.fulfill({status:200,body:'Example navigation',contentType:'text/html'}));
 await item.locator('svg').tap();await p.waitForURL('https://www.willyweather.com.au/graphs.html*');
 assert.equal(new URL(p.url()).searchParams.get('startDate'),'2026-12-28');
 if(!start.includes('vwskfa.github.io'))assert.equal(counts.length,0);
 assert.deepEqual(errors,[]);
 console.log('PASS phone, both wind cutoffs, missing wind, all 7 Waranga links, 28 December tap, hourly forecast and limits');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
