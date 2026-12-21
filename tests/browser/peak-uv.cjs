const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const entry = process.argv[2], root = path.resolve(__dirname,'../../public');
// 20 Dec Melbourne model, with higher neighbouring values to catch cross-day leakage.
const midnight=1797685200;
const uv=[11,0,0,0,0,0,0,0,.25,1.35,3.05,5,6.85,8.3,9.2,9.45,8.95,7.8,6.15,4.2,2.3,.6,0,0,0,12];
async function check(browser,width){
  const page=await browser.newPage({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',viewport:{width,height:width===320?568:844},isMobile:true,hasTouch:true,timezoneId:'UTC',serviceWorkers:'block'});
  page.setDefaultTimeout(13000);
  const errors=[],counts=[];
  let missing=false;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(/vwskfa-page-opens|release-assets|\/releases\/(download|assets)\//.test(url.href)){
      counts.push(url.pathname);
      return r.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*'}});
    }
    if(entry)return r.continue();
    if(url.hostname!=='preview.invalid')return r.abort();
    if(url.pathname==='/conditions.json')return r.fulfill({json:{weather:{
      current:{time:1797761700,temperature_2m:25.7,uv_index:0},
      hourly:{time:uv.map((_,i)=>midnight+(i-1)*3600),uv_index:missing?undefined:uv},
      daily:{time:[midnight-86400,midnight,midnight+86400],uv_index_max:[11,9.45,12]}
    }}});
    const file=path.join(root,url.pathname==='/'?'index.html':url.pathname);
    return fs.existsSync(file)?r.fulfill({path:file}):r.abort();
  });
  await page.goto(entry||'https://preview.invalid/',{waitUntil:'domcontentloaded'});
  const tile=page.locator('#metrics .metric').filter({hasText:'Peak UV forecast'});
  const dialog=page.locator('#trend');
  await tile.waitFor();
  await tile.tap();
  assert.equal(await dialog.isVisible(),true,'Peak UV must open its chart on tap');
  assert.equal(await page.locator('#title').textContent(),'Peak UV forecast');
  const rows=await page.locator('#trend tbody tr').evaluateAll(rr=>rr.map(r=>Array.from(r.cells,c=>c.textContent)));
  assert.ok(rows.length>=23 && rows.length<=25);
  const max=rows.reduce((a,b)=>Number(b[1])>Number(a[1])?b:a);
  assert.equal(await page.locator('#reading').innerText(),max.join(' · '));
  if(!entry){
    assert.deepEqual(rows.map(r=>Number(r[1])),uv.slice(1,-1));
    assert.match(max[0],/20 Dec.*2:00 pm/i);
  }
  console.log(width,rows.length,'hours, selected',max.join(' · '));
  assert.ok(await dialog.evaluate(e=>e.getBoundingClientRect().right<=innerWidth+1));
  await page.locator('canvas').press('Home');
  assert.equal(await page.locator('#reading').innerText(),rows[0].join(' · '));
  await page.locator('#close').tap();
  await page.locator('#metrics .metric').filter({hasText:'UV Index'}).tap();
  assert.match(await page.locator('#period').innerText(),/Past 24 hours/);
  await page.locator('#close').tap();
  if(!entry){
    missing=true;
    await page.reload({waitUntil:'domcontentloaded'});
    await tile.waitFor();
    assert.ok(await tile.isDisabled());
    assert.equal(await tile.locator('b').evaluate(e=>getComputedStyle(e,'::after').content),'none');
  }else if(width===390){
    await page.reload({waitUntil:'domcontentloaded'});await tile.waitFor();
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    await tile.tap();await dialog.waitFor();
  }
  if(entry && new URL(entry).hostname==='vwskfa.github.io') await page.waitForTimeout(3250);
  assert.equal(counts.length>0,!!entry&&new URL(entry).hostname==='vwskfa.github.io');
  assert.deepEqual(errors,[]);
  await page.close();
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||process.env.CHROME_BIN});
  try{for(const width of [390,320,1024])await check(browser,width)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
