const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../public');
const start=Date.parse('2026-12-17T12:56:00Z');
const dates=Array.from({length:7},(_,i)=>'2026-12-'+(17+i));
const fixture=JSON.parse(fs.readFileSync(path.join(root,'data/outlook.json')));
fixture.daily.time=dates;
for(const k of ["sunrise","sunset"]) fixture.daily[k]=dates.map((day,i)=>day+fixture.daily[k][i].slice(10));
fixture.daily.wind_speed_10m_max=dates.map(()=>21);
fixture.daily.wind_gusts_10m_max=dates.map(()=>33);
fixture.daily.wind_direction_10m_dominant=dates.map(()=>180);
fixture.retrieved=new Date(start).toISOString();
const entry=()=>({declared:true,checked:start/1000});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  for(const width of [320,390,1024]){
   const p=await b.newPage({viewport:{width,height:width===320?568:844},timezoneId:'America/New_York'});
   p.setDefaultTimeout(4500);
   let fireBans,errors=[];
   p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
   await p.clock.setFixedTime(start);
   await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.hostname!=='preview.invalid')return r.abort();
    if(u.pathname==='/conditions.json')return r.fulfill({json:{fireBans,outlook:fixture,weather:{current:{time:start/1000,temperature_2m:29,is_day:1,weather_code:0},hourly:{time:[]}}}});
    const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);
    return fs.existsSync(file)?r.fulfill({path:file}):r.abort();
   });
   for(const page of ['index','forecast']){
    const home=page==='index';
    fireBans={district:'Northern Country',days:{[dates[0]]:entry(),[dates[1]]:entry(),[dates[3]]:{declared:false,checked:start/1000}}};
    await p.goto('https://preview.invalid/'+page+'.html');
    const badges=p.locator('.fire-ban');
    await p.waitForFunction(n=>document.querySelectorAll('.fire-ban').length===n,home?1:2);
    assert.deepEqual(await badges.evaluateAll(a=>a.map(x=>x.dataset.date)),dates.slice(0,home?1:2));
    assert.ok(await badges.first().evaluate(a=>a.href.includes('/northern-country-fire-district')));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(!home){
     assert.equal(await p.locator('#days li').count(),7);
     assert.equal(await p.locator('#days .day-condition svg').count(),7);
     // At 23:56 Melbourne time today's daylight window has already ended.
     assert.equal(await p.locator('#days li:first-child .lake-outlook').isHidden(),true);
     assert.deepEqual(await p.locator('#days .lake-outlook[data-kind="chop"]').evaluateAll(list=>list.map(x=>x.dataset.index)),['1','2','3','4','5','6']);
    }
    await p.clock.setFixedTime(start+5*60000);
    await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await p.waitForFunction(day=>document.querySelector('.fire-ban')?.dataset.date===day,dates[1]);
    assert.equal(await badges.count(),1);
    fireBans.days[dates[1]].declared=false;
    await p.clock.setFixedTime(start+10*60000);
    await p.evaluate(()=>window.dispatchEvent(new Event('online')));
    await p.waitForFunction(()=>!document.querySelector('.fire-ban'));
    fireBans=undefined;
    await p.reload();
    await p.locator(home?'#temperature':'#days li').first().waitFor();
    assert.equal(await badges.count(),0);
    await p.clock.setFixedTime(start);
   }
   assert.deepEqual(errors,[]);
   console.log('PASS',width,'today, future, local rollover, cancellation, missing report, weather and lake icons');
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
