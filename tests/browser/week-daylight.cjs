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
  for(const width of [320,390,768,1024]){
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
   await p.goto(new URL('forecast.html?v=slimwind1',entry).href);
   const card=p.locator('#days li').filter({has:p.locator('[data-date="2026-12-28"]')});
   await card.waitFor();await card.scrollIntoViewIfNeeded();
   assert.match(await card.innerText(),/15.9/);
   const bands=card.locator('.daylight>div');
   assert.equal(await bands.count(),2);
   assert.deepEqual(await bands.locator('small').allInnerTexts(),['6:01–7am','7am–8:40pm']);
   assert.deepEqual(await bands.locator('img').evaluateAll(a=>a.map(i=>i.alt)),['Wakeboarding','Slalom and wakeboarding']);
   assert.deepEqual(await bands.locator('img').evaluateAll(async a=>Promise.all(a.map(async i=>{await i.decode();return i.src.split('/').pop().split('?')[0]}))),['wake-only.svg','ski-wake.svg']);
   const sun=p.locator('#days li').filter({has:p.locator('[data-date="2026-12-27"]')});
   const trio=sun.locator('.daylight>div');
   assert.deepEqual(await trio.locator('small').allInnerTexts(),['7–10am','10am–3pm','3–5pm']);
   assert.deepEqual(await trio.locator('img').evaluateAll(a=>a.map(i=>i.alt)),['Wakeboarding','Slalom and wakeboarding','Wakeboarding']);
   assert.deepEqual(await trio.locator('.wind-band').allTextContents(),['>10–15 km/h','≤10 km/h','>10–15 km/h']);
   assert.deepEqual(await bands.locator('.wind-band').allTextContents(),['>10–15 km/h','≤10 km/h']);
   assert.deepEqual(await trio.locator('.wind-band').evaluateAll(a=>a.map(e=>e.innerText.trim().split(/\s+/)[0])),['>10–15','≤10','>10–15']);
   assert.equal(await trio.locator('.wind-band svg').count(),3);
   if(process.env.CAPTURE)await sun.screenshot({path:process.env.CAPTURE+'sun'+width+'.png'});
   const chop=p.locator('.lake-outlook:visible:not(.daylight)').first();
   await chop.locator('img').evaluate(i=>i.decode());
   const limit=(await chop.boundingBox()).height;
   for(const group of [trio,bands]){
    const fit=await group.evaluateAll(nodes=>{
     const bar=nodes[0].parentElement;
     const centres=nodes.flatMap(n=>[...n.querySelectorAll('img,small,.wind-band')]).map(e=>{
      const r=e.getBoundingClientRect();return r.top+r.height/2;
     });
     return {height:bar.clientHeight,overflow:bar.scrollWidth-bar.clientWidth,spread:Math.max(...centres)-Math.min(...centres)};
    });
    console.log('Daylight vs chop',width,fit,limit);
    assert(fit.height<=limit+1&&fit.height<=44,'no taller than chop');
    assert(fit.spread<2,'images, times and wind on one line');
    assert(fit.overflow<=1,'all windows fit');
   }
   const checkRow=async (locator,count)=>{
     const info=await locator.evaluate(el=>{
       const rect=el.getBoundingClientRect();
       return [...el.children].map(c=>{
         const r=c.getBoundingClientRect();
         return [r.top,r.width,(r.left+r.width/2-rect.left)/rect.width,c.scrollWidth-c.clientWidth];
       });
     });
     assert.equal(info.length,count);
     info.forEach(([top,w,mid,over],i)=>{
       assert(Math.abs(top-info[0][0])<1,'windows must sit side by side at '+width);
       assert(Math.abs(w-info[0][1])<1&&Math.abs(mid-(i+.5)/count)<.02,'share the banner equally');
       assert(over<=1,'no clipping at '+width);
     });
   };
   await checkRow(sun.locator('.daylight'),3);
   await checkRow(card.locator('.daylight'),2);
   await sun.locator('.daylight').evaluate(el=>{el.replaceChildren(el.firstElementChild)});
   await checkRow(sun.locator('.daylight'),1);
   console.log('PASS',width,'27 Dec three chronological windows, 1/2/3 equal shares');
   assert.equal(await p.locator('#hourly-wind tr').count(),24);
   assert.equal(await p.locator('#days li').count(),7);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(process.env.CAPTURE)await card.screenshot({path:process.env.CAPTURE+width+'.png'});
   assert.deepEqual(errors,[]);console.log('PASS',width,'28 Dec with 15.9 peak, sunrise 6:01 wakeboard, 7:00 both, sunset 20:40 and 24h chart preserved');
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
