const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../public');
const live=process.argv[2],entry=live||'https://preview.invalid/';
const input=JSON.parse(fs.readFileSync(process.env.TABLET_DATA||'../tablet/conditions.json'));
const model=JSON.parse(fs.readFileSync(process.env.HOURLY_DATA||'../daywind/open-meteo.json'));
const clock='2026-12-23T06:18:00.000Z';
input.windOutlook={retrieved:clock,hourly:model.hourly};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
  for(const width of [320,768]){
   const p=await browser.newPage({viewport:{width,height:920},isMobile:true,hasTouch:true,serviceWorkers:'block',timezoneId:'Australia/Melbourne'});
   p.setDefaultTimeout(9000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.clock.setFixedTime(new Date(clock));
   await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(/vwskfa-page-opens|release-assets|\/releases\/(download|assets)\//.test(u.href))return r.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*'}});
    if(u.pathname.endsWith('conditions.json'))return r.fulfill({json:input});
    if(u.origin!==new URL(entry).origin)return r.abort();
    if(live)return r.continue();
    const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);return fs.existsSync(file)?r.fulfill({path:file}):r.abort();
   });
   await p.goto(new URL('forecast.html?v=daywind1',entry).href);
   const card=p.locator('#days li').filter({has:p.locator('[data-date="2026-12-28"]')});
   await card.waitFor();await card.scrollIntoViewIfNeeded();
   assert.match(await card.innerText(),/15.9/);
   const bands=card.locator('.daylight>div');
   assert.equal(await bands.count(),2);
   assert.deepEqual(await bands.evaluateAll(items=>items.map(x=>x.innerText.replace(/\s+/g,' ').trim())),['Wakeboard only 6:01 am – 7:00 am','Slalom + wakeboard 7:00 am – 8:40 pm']);
   assert.deepEqual(await bands.locator('img').evaluateAll(async a=>Promise.all(a.map(async i=>{await i.decode();return i.src.split('/').pop().split('?')[0]}))),['wake-only.svg','ski-wake.svg']);
   assert.equal(await p.locator('#hourly-wind tr').count(),24);
   assert.equal(await p.locator('#days li').count(),7);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(process.env.CAPTURE)await card.screenshot({path:process.env.CAPTURE+width+'.png'});
   assert.deepEqual(errors,[]);console.log('PASS',width,'28 Dec with 15.9 peak, sunrise 6:01 wakeboard, 7:00 both, sunset 20:40 and 24h chart preserved');
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
