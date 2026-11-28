const {chromium,devices}=require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for(const standalone of [false,true]){
      // Chromium can test the page's iOS code path, but not Safari's toolbar UI.
      const page=await browser.newPage(devices['iPhone 13']);
      await page.addInitScript(value=>Object.defineProperty(navigator,'standalone',{value}),standalone);
      const url=process.argv[2];
      if(process.env.PARK_TEST_DATA){
        await page.route('**/conditions.json*',route=>route.fulfill({path:process.env.PARK_TEST_DATA}));
      }
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await page.locator('#storage').click();
      assert.equal(await page.locator('#storage-view').inputValue(),'gaugeCapacity','Default must show the gauge week');
      assert.equal(await page.locator('#storage-dates span').count(),7);
      assert.equal(await page.locator('tbody tr').count(),7);
      const gaugeRows=await page.locator('tbody tr').allTextContents();
      assert.ok(gaugeRows.every(row=>row.includes('%')||row.includes('Unavailable')));
      console.log('GMW gauge week:',gaugeRows);
      const dateCells=await page.locator('tbody tr td:first-child').allTextContents();
      for(let i=1;i<7;i++)assert.equal(Date.parse(dateCells[i]+' GMT')-Date.parse(dateCells[i-1]+' GMT'),86400000);
      await page.selectOption('#storage-view','gaugeLevel');
      assert.equal(await page.locator('tbody tr').count(),7);
      assert.equal(await page.locator('tbody tr td:nth-child(3)').count(),7);
      await page.locator('#trend summary').click();
      assert.equal(await page.locator('tbody tr:first-child td:last-child').innerText(),'—');
      await page.locator('#trend summary').click();
      await page.locator('canvas').press('Home');
      assert.ok((await page.locator('#reading').innerText()).startsWith(dateCells[0]));
      await page.selectOption('#storage-view','parkCapacity');
      const rows=page.locator('tbody tr');
      const count=await rows.count();
      assert.ok(count>=2,'Expected the retained reports');
      const last=await rows.last().locator('td').allTextContents();
      assert.equal(await page.locator('#reading').innerText(),last.join(' · '));
      const date=await page.locator('#waterstamp').innerText();
      assert.ok(date.endsWith(last[0]),'Last point must match headline report date');
      assert.equal(parseFloat(last[1]),parseFloat(await page.locator('#storage b').innerText()));
      console.log('Storage report chart:',last.join(' · '),'Rows:',count);
      await page.locator('canvas').press('ArrowLeft');
      const previous=await rows.nth(count-2).locator('td').allTextContents();
      assert.equal(await page.locator('#reading').innerText(),previous.join(' · '));
      await page.selectOption('#storage-view','parkLevel');
      const level=await page.locator('#reading').innerText();
      console.log('Water level chart:',level);
      assert.ok(level.startsWith(last[0]));
      assert.ok((await page.locator('#waterdetails').innerText()).includes(level.split(' · ')[1]));
      await page.selectOption('#storage-view','capacityDaily');
      assert.ok((await page.locator('#period').innerText()).includes('Daily means'));
      await page.locator('#close').click();
      const position=await page.evaluate(()=>({y:scrollY,extra:document.documentElement.scrollHeight-innerHeight,enabled:document.body.classList.contains('safari-toolbar-swipe')}));
      assert.equal(position.enabled,!standalone);
      assert.equal(position.extra,standalone?0:1);
      assert.equal(position.y,standalone?0:1);
      console.log('Simulated standalone',standalone,position);
      await page.close();
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
