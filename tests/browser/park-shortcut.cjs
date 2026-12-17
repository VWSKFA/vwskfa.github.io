const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const root = path.resolve(__dirname, '../../public');
const entry = process.argv[2];
const destination = 'https://hn70bpxrsgj.sn.mynetname.net/arrive';

const register = 'https://sapling-point-register.cbwtnk7qx2.chatgpt.site/';
async function verify(browser, width) {
  const page = await browser.newPage({viewport:{width,height:width===320?568:844},
    isMobile:true,hasTouch:true,serviceWorkers:'block',timezoneId:'Australia/Melbourne'});
  const attempts = [], counts = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(16000);
  await page.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if(url.hostname.includes('vwskfa-page-opens') || url.hostname.includes('release-assets') ||
       /\/releases\/(download|assets)\//.test(url.pathname)){
      counts.push(url.pathname);
      return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*'}});
    }
    if([destination,register].some(target=>url.hostname===new URL(target).hostname)){
      attempts.push([request.method(),request.url(),request.headers().referer,request.isNavigationRequest()]);
      return route.fulfill({contentType:'text/html',body:'<title>Portal destination</title>'});
    }
    if(entry) return route.continue();
    if(url.hostname!=='preview.invalid') return route.abort();
    if(url.pathname==='/conditions.json') return route.fulfill({json:{weather:{current:{time:Date.now()/1000,temperature_2m:24,is_day:1,weather_code:0},hourly:{time:[Math.floor(Date.now()/1000)],temperature_2m:[24]}}}});
    const file = path.join(root,url.pathname==='/'?'index.html':url.pathname);
    return fs.existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  const start = entry || 'https://preview.invalid/';
  await page.goto(start,{waitUntil:'domcontentloaded'});
  async function ready(){
    await page.waitForFunction(()=>document.querySelector('#temperature')?.textContent.includes('°'));
    assert.equal(await page.locator('footer .share-link,footer .share-app').getAttribute('href'),'https://vwskfa.github.io/get/?share=1');
    assert.equal(await page.locator('body').innerText().then(s=>/outdoors wi-fi|share with family/i.test(s)),false);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await ready();
  if(width===390){
    await page.reload({waitUntil:'domcontentloaded'});
    await ready();
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    await ready();
  }
  const target = page.locator(width===320 ? '.park-head h1' : '.park-head .basin-mark');
  const box = await target.boundingBox();
  assert.ok(box);
  const x = Math.round(box.x+box.width/2), y = Math.round(box.y+box.height/2);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type,points=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  await target.tap();
  await touch('touchStart',[{x,y}]);
  await touch('touchMove',[{x:x+25,y}]);
  await page.waitForTimeout(1150);
  await touch('touchEnd');
  await touch('touchStart',[{x,y}]);
  await touch('touchCancel');
  await page.waitForTimeout(1100);
  assert.deepEqual(attempts,[]);
  assert.equal(page.url(),start);
  assert.equal(counts.length>0,new URL(start).hostname==='vwskfa.github.io');
  assert.deepEqual(errors,[]);
  console.log(width,'normal taps, movement, cancellation, layout, weather and counts passed',counts.length);
  await touch('touchStart',[{x,y}]);
  await page.waitForTimeout(1150);
  await touch('touchEnd');
  await page.waitForURL(destination,{timeout:3000});
  assert.deepEqual(attempts,[['GET',destination,undefined,true]]);
  assert.deepEqual(errors,[]);
  console.log(width,'single portal navigation without a token or referrer');
  await page.goto(start,{waitUntil:'domcontentloaded'});
  await ready();
  const subtitle=page.locator('.park-head .subtitle');
  const label=await subtitle.boundingBox();assert.ok(label);
  const point={x:Math.round(label.x+label.width/2),y:Math.round(label.y+label.height/2)};
  await subtitle.tap();await page.waitForTimeout(1050);
  assert.equal(attempts.length,1);
  await touch('touchStart',[point]);await page.waitForTimeout(1150);await touch('touchEnd');
  await page.waitForURL(register,{timeout:3000});
  assert.deepEqual(attempts[1],['GET',register,undefined,true]);assert.equal(attempts.length,2);
  assert.deepEqual(errors,[]);
  console.log(width,'Sapling Point hold opens private register address, no referrer');
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||process.env.CHROME_PATH});
  try {for(const width of [390,320,1024])await verify(browser,width);}
  finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
