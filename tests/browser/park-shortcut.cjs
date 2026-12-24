const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const root = path.resolve(__dirname, '../../public');
const entry = process.argv[2];
const privateEntry = !!entry && process.env.PARK_PRIVATE_ENTRY === entry;
const destination = privateEntry ? process.env.PARK_PRIVATE_TARGET : undefined;
if(privateEntry)assert.ok(destination&&new URL(destination).protocol==='https:');
const publicSafety = script => assert.doesNotMatch(script, /mynetname|\/arrive|192\.168\.|10\.\d+\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\./i);
if(!entry)publicSafety(fs.readFileSync(path.join(root,'park-shortcut.js'),'utf8'));
const register = 'https://sapling-point-register.cbwtnk7qx2.chatgpt.site/';
async function verify(browser, width) {
  const page = await browser.newPage({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',viewport:{width,height:width===320?568:844},
    isMobile:true,hasTouch:true,serviceWorkers:'block',timezoneId:'Australia/Melbourne'});
  let permission=false; const checks=[];
  const attempts = [], counts = [], errors = [];
  let script;
  page.on('response',r=>{if(new URL(r.url()).pathname.endsWith('/park-shortcut.js'))script=r.text()});
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(16000);
  await page.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if(url.hostname.includes('vwskfa-page-opens') || url.hostname.includes('release-assets') ||
       /\/releases\/(download|assets)\//.test(url.pathname)){
      counts.push(url.pathname);
      return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*'}});
    }
    if(url.href===register+'weather-check'){
      checks.push({method:request.method(),body:request.postData(),ref:request.headers().referer,cookie:request.headers().cookie});
      if(permission==='offline')return route.abort();
      return route.fulfill({headers:{'Access-Control-Allow-Origin':new URL(start).origin},json:{visible:permission}});
    }
    if([destination,register].filter(Boolean).some(target=>url.hostname===new URL(target).hostname)){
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
  const chip=page.locator('header .park-signin');
  assert.equal(await chip.count(),0);assert.deepEqual(checks,[]);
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
  if(entry && new URL(entry).hostname==='vwskfa.github.io') await page.waitForTimeout(3250);
  assert.equal(counts.length>0,new URL(start).hostname==='vwskfa.github.io');
  assert.deepEqual(errors,[]);
  console.log(width,'normal taps, movement, cancellation, layout, weather and counts passed',counts.length);
  await touch('touchStart',[{x,y}]);
  await page.waitForTimeout(1150);
  await touch('touchEnd');
  if(!privateEntry){
    assert.equal(page.url(),start);
    assert.deepEqual(attempts,[]);
    assert.ok(script);publicSafety(await script);
    for(const sel of ['.park-head .basin-mark','.park-head h1','.park-head .subtitle']){
      const area=await page.locator(sel).boundingBox();
      if(!area)continue;
      await touch('touchStart',[{x:Math.round(area.x+area.width/2),y:Math.round(area.y+area.height/2)}]);
      await page.waitForTimeout(1150);await touch('touchEnd');
      assert.equal(page.url(),start);assert.deepEqual(attempts,[]);
    }
    console.log(width,'public long presses stay on Weather without a local destination');
  }else{
  await page.waitForURL(destination,{timeout:3000});
  assert.deepEqual(attempts,[['GET',destination,undefined,true]]);
  assert.deepEqual(errors,[]);
  console.log(width,'single portal navigation without a token or referrer');
  await page.goto(start,{waitUntil:'domcontentloaded'});
  await ready();
  }
  const offset=privateEntry?1:0;
  const map=page.locator('.park-hero img.map');
  const label=await map.boundingBox();assert.ok(label&&label.width>=60&&label.height>=60);
  const point={x:Math.round(label.x+label.width/2),y:Math.round(label.y+label.height/2)};
  await map.tap();await page.waitForTimeout(1050);
  assert.equal(attempts.length,offset);
  await touch('touchStart',[point]);await page.waitForTimeout(1150);await touch('touchEnd');
  await page.waitForURL(u=>u.href.startsWith(register)&&/^#weather=[a-f0-9]{64}$/.test(u.hash),{timeout:3000});
  const key=new URL(page.url()).hash.slice(9);
  assert.deepEqual(attempts[offset],['GET',register,undefined,true]);assert.equal(attempts.length,offset+1);
  assert.deepEqual(errors,[]);
  console.log(width,'lake photo hold opens private register address, no referrer');
  await page.goto(start,{waitUntil:'domcontentloaded'});await ready();
  await page.waitForTimeout(300);
  assert.ok(checks.length>0);assert.equal(await chip.count(),0);
  await page.context().addCookies([{name:'dummy',value:'test',url:register}]);
  const recheck=()=>page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  permission=true;await recheck();await chip.waitFor();
  const checkLayout=async()=>{
    const [left,centre,right,ski]=await Promise.all(['header > div','header .park-signin','header a[href*="history"]','.ski-status'].map(sel=>page.locator(sel).boundingBox()));
    assert.ok(left.x+left.width<centre.x&&centre.x+centre.width<right.x&&right.x+right.width<=page.viewportSize().width,JSON.stringify([left,centre,right]));
    assert.ok(centre.height>=39&&centre.y+centre.height<=ski.y+1);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  await checkLayout();
  if(!entry){
    await page.locator('.park-head').screenshot({path:'../park-login/header'+width+'.png'});
    if(width===390)for(const w of [320,360,365,375,414,430,768,390]){
      await page.setViewportSize({width:w,height:844});await checkLayout();
    }
  }
  assert.equal(await chip.innerText(),'Park sign-in');
  assert.equal(await chip.getAttribute('href'),register+'#returning');
  for(const value of [false,'offline','true']){
    permission=value;await recheck();await chip.waitFor({state:'detached'});
    permission=true;await recheck();await chip.waitFor();
  }
  for(const check of checks)assert.deepEqual(check,{method:'POST',body:key,ref:undefined,cookie:undefined});
  await chip.tap();await page.waitForURL(register+'#returning',{timeout:3000});
  assert.deepEqual(attempts[offset+1],['GET',register,undefined,true]);assert.deepEqual(errors,[]);
  await page.goto(start,{waitUntil:'domcontentloaded'});await ready();await chip.waitFor();
  const rect=await map.boundingBox();
  await touch('touchStart',[{x:Math.round(rect.x+rect.width/2),y:Math.round(rect.y+rect.height/2)}]);
  await page.waitForTimeout(1150);await touch('touchEnd');
  await page.waitForURL(register+'#returning',{timeout:3000});
  assert.deepEqual(attempts.slice(offset+2),[['GET',register,undefined,true]]);
  assert.deepEqual(errors,[]);
  console.log(width,'verified sign-in placement, revocation, errors, privacy, and tap');
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||process.env.CHROME_PATH});
  try {for(const width of [390,320,1024])await verify(browser,width);}
  finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
