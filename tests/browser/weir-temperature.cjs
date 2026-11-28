const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const page = await browser.newPage({viewport:{width:390,height:690},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    await page.route('**/open',route => route.abort());
    for (const home of process.argv.slice(2)) {
      await page.goto(home,{waitUntil:'domcontentloaded'});
      const badge = page.locator('#lake-summary');
      await page.waitForFunction(() => document.querySelector('#lake-summary')?.textContent.includes('°C'));
      const text = await badge.innerText();
      assert.match(text,/Upstream · Goulburn Weir [\d.]+°C · /);
      for (const selector of ['#lake-summary','.share-link']) {
        const box=await page.locator(selector).boundingBox();
        assert.ok(box && box.x>=0 && box.x+box.width<=391 && box.y+box.height<=691,'Outside mobile overview: '+selector);
      }
      await badge.click();
      await page.waitForFunction(() => document.querySelector('#weir-reading')?.textContent.includes('°C'));
      assert.ok((await page.locator('#weir-reading').innerText()).startsWith(text.match(/[\d.]+°C/)[0]));
      assert.match(await page.locator('#lake-reading').innerText(),/°C/);
      console.log(new URL(home).hostname, await page.locator('#weir-reading').innerText());
    }
    const home = process.argv[2];
    for (const [reading,label] of [
      [{celsius:18,time:'2026-01-01T00:00:00Z'}, 'last known'],
      [null, 'temperature unavailable'],
    ]) {
      await page.route('**/conditions.json*',route=>route.fulfill({json:{weirTemperature:reading}}));
      await page.goto(home,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(expected=>document.getElementById('lake-summary')?.textContent.includes(expected),label);
      await page.unroute('**/conditions.json*');
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
