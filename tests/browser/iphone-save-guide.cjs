// Run with Node, playwright-core and a URL serving public/get/.
const {chromium, devices} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome'});
  const url = process.argv[2];
  const iphone = devices['iPhone 13'].userAgent;
  const android = devices['Pixel 7'].userAgent;
  const desktop = devices['Desktop Chrome'].userAgent;
  const weather = new URL('/', url).href;
  async function open(ua, standalone = '', width = 320) {
    const page = await browser.newPage({userAgent: ua, viewport: {width, height: 550}, isMobile: true});
    await page.addInitScript(flag => {
      if (flag === 'apple') Object.defineProperty(navigator, 'standalone', {value: true});
      if (flag === 'display') {
        const original = window.matchMedia.bind(window);
        window.matchMedia = query => query === '(display-mode: standalone)' ? {matches:true} : original(query);
      }
      // Simulate prompt availability deterministically, including when Chrome delays the event.
      window.addEventListener('beforeinstallprompt', event => {
        if (event.isTrusted) event.stopImmediatePropagation();
      });
    }, standalone);
    await page.goto(url);
    return page;
  }
  async function guide(page, device) {
    for (const name of ['safari','crios','android','desktop']) {
      assert.equal(await page.locator('#'+name).isVisible(), name === device, name);
    }
    assert.equal(await page.locator('#find').isVisible(), ['android','safari','crios'].includes(device));
    assert.equal(await page.getByRole('link',{name:'View weather now'}).evaluate(el => el.href), weather);
    const weatherButton = page.getByRole('link',{name:'View weather now'});
    assert.ok(await weatherButton.evaluate(el => [...document.querySelectorAll('main > section')]
      .filter(section => !section.hidden).every(section =>
        el.getBoundingClientRect().bottom <= section.getBoundingClientRect().top)));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('body *')].every(el =>
      !el.getClientRects().length || !el.textContent.trim() || parseFloat(getComputedStyle(el).fontSize) >= 22)));
  }
  async function prompt(page, outcome) {
    return page.evaluate(result => {
      const event = new Event('beforeinstallprompt', {cancelable: true});
      event.prompt = () => { window.calls = (window.calls || 0) + 1; return Promise.resolve(); };
      event.userChoice = Promise.resolve({outcome:result});
      window.dispatchEvent(event);
      return event.defaultPrevented;
    }, outcome);
  }
  try {
    for (const width of [320, 390, 667]) {
      const page = await open(iphone, '', width);
      await guide(page, 'safari');
      assert.equal(await page.locator('#safari li').count(), 3);
      assert.match(await page.locator('#safari').innerText(), /bottom edge[\s\S]+View More/);
      assert.ok(await page.locator('#safari svg').isVisible());
      assert.ok(await page.locator('#banner').isHidden());
      await page.close();
    }
    const iosChrome = await open(iphone.replace('Version/', 'CriOS/'));
    await guide(iosChrome, 'crios');
    assert.match(await iosChrome.locator('#crios').innerText(), /top right, next to the address bar/);
    await iosChrome.close();

    const chrome = await open(android);
    await guide(chrome, 'android');
    assert.ok(await chrome.locator('#manual').isVisible());
    for (const result of ['dismissed','accepted']) {
      assert.ok(await prompt(chrome, result));
      assert.ok(await chrome.locator('#manual').isHidden());
      await chrome.getByRole('button', {name:'Add to Home Screen'}).click();
      assert.ok(await chrome.locator('#install').isHidden());
      if (result === 'dismissed') assert.ok(await chrome.locator('#manual').isVisible());
    }
    assert.equal(await chrome.evaluate(() => window.calls), 2);
    await guide(chrome, null);
    await chrome.reload();
    await prompt(chrome, 'dismissed');
    await chrome.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
    await guide(chrome, null);
    await chrome.close();

    for (const [ua, device, label] of [[iphone,'safari','Open in Safari'], [android,'android','Open in browser']]) {
      for (const marker of ['[FBAN/FB4A]', 'MessengerForiOS', 'Instagram 300', 'Line/16', 'Gmail/6']) {
        const page = await open(ua+' '+marker);
        await guide(page, device);
        assert.ok(await page.locator('#banner').isVisible());
        assert.equal(await page.locator('#open-in').innerText(), label);
        assert.equal(await prompt(page, 'accepted'), false);
        await page.getByRole('button', {name:'OK', exact:true}).click();
        await page.reload();
        assert.ok(await page.locator('#banner').isHidden());
        await guide(page, device);
        await page.close();
      }
    }
    for (const flag of ['apple','display']) {
      const saved = await open(iphone+' Messenger', flag);
      await guide(saved, null);
      await saved.locator('#sharing img').evaluate(img => img.decode());
      assert.ok(await saved.locator('#sharing img').isVisible());
      assert.ok(await saved.getByRole('button',{name:'Copy link'}).isVisible());
      assert.ok(await saved.locator('#banner').isHidden());
      await saved.close();
    }
    for (const ua of [desktop, android.replace(/Chrome\/[^ ]+/, 'Firefox/130')]) {
      const pc = await open(ua);
      await guide(pc, 'desktop');
      assert.ok(await pc.locator('#desktop img').evaluate(el => el.complete && el.naturalWidth > 0));
      const scope = await pc.evaluate(async () => (await navigator.serviceWorker.ready).scope);
      assert.equal(scope, weather);
      const session = await pc.context().newCDPSession(pc);
      const manifest = await session.send('Page.getAppManifest');
      assert.deepEqual(manifest.errors, []);
      const app = JSON.parse(manifest.data);
      assert.equal(new URL(app.start_url, manifest.url).href, weather);
      assert.equal(app.display, 'standalone');
      await pc.close();
    }
    // Isolated Playwright pages are incognito, where Chrome disables installation.
    const profile = await chromium.launchPersistentContext('', {
      executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
      userAgent: android
    });
    try {
      const page = await profile.newPage();
      await page.goto(url);
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      const session = await profile.newCDPSession(page);
      const eligibility = await session.send('Page.getInstallabilityErrors');
      assert.deepEqual(eligibility.installabilityErrors, []);
      await page.reload();
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      assert.ok(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)));
      await profile.setOffline(true);
      await page.reload();
      assert.match(await page.locator('body').innerText(), /You’re offline/);
    } finally { await profile.close(); }
    console.log('Passed guide routing, small-screen text and width, QR, install states, dismissals, standalone and Chromium installability checks.');
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
