const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const root = path.resolve(__dirname, '../../public');
const receiver = 'https://vwskfa-page-opens.cbwtnk7qx2.chatgpt.site/open';

async function test(browser, host) {
  const page = await browser.newPage();
  const opens = [];
  const isPublic = host === 'vwskfa.github.io';
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname === host) {
      const file = path.join(root, url.pathname === '/' ? 'index.html' : url.pathname);
      if (fs.existsSync(file)) return route.fulfill({path:file});
    }
    if (url.href === receiver) {
      const request = route.request();
      assert.equal(request.method(), 'POST');
      opens.push(request.postData());
      return route.fulfill({status:204, headers:{'Access-Control-Allow-Origin':'https://vwskfa.github.io'}});
    }
    return route.abort();
  });
  const show = async state => {
    await page.evaluate(state => {
      Object.defineProperty(document, 'visibilityState', {configurable:true, value:state});
      document.dispatchEvent(new Event('visibilitychange'));
    },state);
  };
  await page.clock.install();
  await page.goto('https://' + host + '/');
  const icon = page.locator('#ski-status img');
  await icon.evaluate(image => image.decode());
  assert.equal(opens.length, isPublic ? 1 : 0, 'initial open');
  await page.clock.fastForward(360000);
  await show('visible');
  assert.equal(opens.length, isPublic ? 1 : 0, 'foreground weather refresh');
  await show('hidden');
  await page.clock.fastForward(60000);
  await show('visible');
  await icon.evaluate(image => image.decode().catch(() => {}));
  assert.equal(opens.length, isPublic ? 2 : 0, 'return from Messages to the same open tab');
  await show('visible');
  assert.equal(opens.length, isPublic ? 2 : 0, 'duplicate visible event');
  if (isPublic) assert.equal(new Set(opens).size, 2, 'new opening gets a fresh event ID');
  await page.close();
}
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    await test(browser, 'vwskfa.github.io');
    await test(browser, 'ha.test');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
