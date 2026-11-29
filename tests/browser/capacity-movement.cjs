const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

async function run() {
  const home = process.argv[2];
  assert.equal(new URL(home).hostname, '127.0.0.1', 'Use a local preview to avoid counting page opens');
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const page = await browser.newPage({viewport:{width:375,height:700},isMobile:true,hasTouch:true});
    const report = {date:'29 November 2026',level:121,pct:95.22,volume:411711,months:[]};
    let dailyChange;
    await page.route('**/conditions.json*', route => route.fulfill({json:{basin:{report,dailyChange}}}));
    for (const [points,cm,date,expected] of [
      [0.15,1,report.date,'↑ 0.15 pts'],[-0.15,-1,report.date,'↓ 0.15 pts'],
      [0,0,report.date,''],[0.15,1,'28 November 2026',''],[null,null,report.date,''],
    ]) {
      dailyChange = {capacityPoints:points,levelCm:cm,reportDate:date,previousDate:'2026-11-28'};
      await page.goto(home);
      await page.waitForFunction(() => document.querySelector('#waterdetails')?.textContent.includes('411,711 ML'));
      const value = page.locator('#storage b');
      assert.equal(await value.innerText(), '95.22% full'+(expected?' '+expected:''));
      const detail = value.locator('small');
      assert.equal(await detail.count(), Number(Boolean(expected)));
      if (expected) {
        assert.equal(await detail.innerText(), Math.abs(points)+' pts');
        assert.equal(await detail.evaluate(el => getComputedStyle(el).color), points>0?'rgb(39, 101, 72)':'rgb(152, 70, 64)');
        assert.ok(await detail.evaluate(el => parseFloat(getComputedStyle(el).fontSize) < parseFloat(getComputedStyle(el.parentElement).fontSize)));
        assert.ok(await detail.evaluate(el => el.getBoundingClientRect().right <= document.documentElement.clientWidth));
      }
    }
    console.log('Capacity change passes for rises, falls, zero, stale and missing readings.');
  } finally { await browser.close(); }
}
run().catch(error => {console.error(error);process.exitCode=1;});
