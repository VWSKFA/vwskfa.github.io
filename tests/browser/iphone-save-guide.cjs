const {chromium, devices} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    for (const [width,height,chrome] of [[320,460,false],[375,550,false],[393,658,false],[390,640,true],[667,320,false]]) {
      const phone = devices['iPhone 13'];
      const p = await browser.newPage({...phone,viewport:{width,height},reducedMotion:'reduce',
        userAgent:chrome ? phone.userAgent.replace('Version/', 'CriOS/') : phone.userAgent});
      await p.goto(process.argv[2]);
      await p.locator('#save > summary').click();
      await p.locator('#toolbar-cue').waitFor();
      const expectedSide = chrome ? 'top' : 'bottom';
      assert.equal(await p.locator('body').getAttribute('data-toolbar'),expectedSide);
      async function fits() {
        const box = await p.evaluate(()=>({height:innerHeight,width:innerWidth,
          pageHeight:document.documentElement.scrollHeight,pageWidth:document.documentElement.scrollWidth,
          arrow:document.querySelector('.toolbar-arrow').getBoundingClientRect().toJSON(),
          side:document.body.dataset.toolbar}));
        assert.ok(box.pageHeight<=box.height+1 && box.pageWidth<=box.width+1,JSON.stringify(box));
        if (box.side === 'bottom' && box.width < box.height) {
          // Share is centred at x=341 in Jamie's 588-pixel portrait screenshot.
          const shareX = box.width * 341 / 588;
          assert.ok(Math.abs(box.arrow.x + box.arrow.width / 2 - shareX) < 3, JSON.stringify(box));
        }
        assert.ok(box.side==='top' ? box.arrow.top<30 : box.height-box.arrow.bottom<30,JSON.stringify(box));
      }
      await fits();
      await p.locator('#flip-cue').click();
      await fits();
      assert.equal(await p.locator('#example-caption').innerText(),'Tap the toolbar Share icon');
      await p.locator('#example-next').click();
      assert.equal(await p.locator('#example-caption').innerText(),'Tap View More if needed');
      assert.equal(await p.locator('.screen-row:visible .tap-target').innerText(),'View More');
      assert.match(await p.locator('#iphone ol').innerText(), /View More/);
      await fits();
      await p.locator('#example-next').click();
      assert.equal(await p.locator('#example-caption').innerText(),'Choose Add to Home Screen');
      await p.locator('#example-next').click();
      assert.equal(await p.locator('#example-caption').innerText(),'Tap Add');
      await p.locator('#find-demo').click();
      assert.match(await p.locator('#example-caption').innerText(), /Swipe down/);
      await p.locator('#example-next').click();
      assert.match(await p.locator('#example-caption').innerText(), /Search Park Weather/);
      await fits();
      await p.locator('#save > summary').click();
      await p.locator('#toolbar-cue').waitFor({state:'hidden'});
      assert.ok(await p.getByRole('link',{name:'View weather now'}).isVisible());
      console.log('Phone guide fits',width,height,expectedSide);
      await p.close();
    }
  } finally {await browser.close();}
})().catch(err=>{console.error(err.message);process.exitCode=1;});
