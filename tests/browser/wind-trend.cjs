const {chromium,devices}=require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const fs=require('node:fs'),assert=require('node:assert/strict');

(async()=>{
  const [url,fixture]=process.argv.slice(2);
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const page=await browser.newPage({...devices['iPhone 13'],viewport:{width:320,height:568}});
    if (fixture) {
      const data=JSON.parse(fs.readFileSync(fixture,'utf8'));
      const now=Date.parse(data.windOutlook.retrieved);
      await page.clock.install({time:new Date(now)});
      const h=data.windOutlook.hourly;
      const i=h.time.indexOf(Math.floor(now/3600000)*3600);
      h.wind_speed_10m[i+1]=null;
      h.wind_gusts_10m[i+2]=null;
      await page.route('**/conditions.json*',r=>r.fulfill({json:data}));
    }
    await page.goto(url);
    const chart=page.locator('#wind-chart');
    await chart.waitFor();
    assert.equal(await page.locator('#wind-detail').evaluate(e=>e.open),false);
    await page.locator('#wind-detail summary').click();
    const rows=page.locator('#hourly-wind tr');
    assert.equal(await rows.count(),24);
    for (let i=0;i<24;i++) {
      await chart.press(i===0?'Home':'ArrowRight');
      const cells=rows.nth(i).locator('td');
      const wind=await cells.nth(2).evaluate(e=>e.firstChild.textContent);
      const gust=await cells.nth(3).innerText();
      const expected=v=>v==='—'?'unavailable':v+' km/h';
      const label=(await cells.first().innerText())+' · Wind '+expected(wind)+' · Gusts '+expected(gust);
      assert.equal(await page.locator('#wind-reading').innerText(),label);
      assert.equal(await chart.getAttribute('aria-valuetext'),label);
    }
    if (fixture) {
      for (const field of ['speed','gust']) {
        const path=await chart.locator('path.'+field).getAttribute('d');
        assert.ok(path.split('M').length>=3,'Missing '+field+' must break the line');
      }
    }
    const bounds=await chart.boundingBox();
    await page.touchscreen.tap(bounds.x+23/360*bounds.width,bounds.y+bounds.height/2);
    assert.equal(await chart.getAttribute('aria-valuenow'),'1');
    assert.equal(await chart.locator('line.threshold').count(),1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    console.log('Verified both series for 24 hours against the table, threshold, touch and keyboard at 320px:',url);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
