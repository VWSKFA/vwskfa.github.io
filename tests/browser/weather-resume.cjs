const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const root = path.resolve(__dirname, '../../public');
const start = Date.parse('2026-12-01T04:01:00+11:00');

async function check(browser, event) {
  const page = await browser.newPage({viewport:{width:390,height:740}, isMobile:true, timezoneId:'Australia/Melbourne'});
  try {
    await page.clock.setFixedTime(start);
    let updated = false;
    let observations = 0;
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.pathname === '/conditions.json') {
        observations++;
        const time = (start-60000)/1000 + (updated ? 4*3600 : 0);
        return route.fulfill({json:{weather:{current:{time,temperature_2m:updated?13.4:10.2,weather_code:0,is_day:1},hourly:{time:[time,time+3600]}}}});
      }
      if (url.hostname !== 'preview.invalid') return route.abort();
      const file = path.join(root, url.pathname === '/' ? 'index.html' : url.pathname);
      return fs.existsSync(file) ? route.fulfill({path:file}) : route.abort();
    });
    await page.goto('https://preview.invalid/');
    await page.waitForFunction(()=>document.querySelector('#temperature')?.textContent.includes('10.2'));
    const before = observations;
    updated = true;
    await page.clock.setFixedTime(start+4*3600000);
    if (event === 'pageshow') await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    else await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForFunction(()=>document.querySelector('#wxstamp')?.textContent.includes('8:00 am'),null,{timeout:2500});
    assert.match(await page.locator('#temperature').innerText(),/13\.4/);
    assert.equal(observations,before+1,'One shared observation request per return');
    console.log(event,'updated from 4:00 to 8:00 am');
  } finally {await page.close();}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try {for(const event of ['visibilitychange','pageshow']) await check(browser,event);}
 finally {await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
