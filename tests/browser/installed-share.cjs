const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const [pageUrl, setupBase, setupFixture]=process.argv.slice(2);
const setup=new URL('/get/',setupBase).href;
const memberLink='https://vwskfa.github.io/get/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/google-chrome'});
 try {
  const page=await browser.newPage({viewport:{width:390,height:680},isMobile:true,hasTouch:true});
  await page.addInitScript(()=>{
   Object.defineProperty(navigator,'standalone',{value:true});
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}}});
   Object.defineProperty(navigator,'share',{value:async data=>{window.sent=data.url;}});
  });
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(setupFixture && u.origin===new URL(setup).origin && u.pathname==='/get/')return route.fulfill({path:setupFixture,contentType:'text/html'});
   if(u.hostname.startsWith('vwskfa-page-opens.') || /page-open|\/releases\/download\//.test(u.pathname))return route.fulfill({status:204});
   return route.continue();
  });
  await page.goto(pageUrl,{waitUntil:'domcontentloaded'});
  const share=page.locator('footer .share-link,footer .share-app');
  const style=await share.evaluate(el=>({underline:getComputedStyle(el).textDecorationLine,bg:getComputedStyle(el).backgroundColor,width:el.getBoundingClientRect().width}));
  await share.click();await page.getByRole('button',{name:'Send link'}).waitFor({timeout:4000});
  await page.getByRole('button',{name:'Send link'}).click();
  assert.equal(await page.evaluate(()=>window.sent),memberLink);
  await page.getByRole('button',{name:'Copy link'}).click();
  assert.equal(await page.evaluate(()=>window.copied),memberLink);
  assert.ok(await page.locator('[data-open-setup] img').isVisible());
  assert.ok(style.underline.includes('underline') && style.bg==='rgba(0, 0, 0, 0)' && style.width<195,JSON.stringify(style));
  await page.goto(setup);
  const weather=page.getByRole('link',{name:'View weather now'});
  assert.ok(await weather.isVisible());
  assert.equal(await weather.evaluate(el=>el.href),new URL('/',setup).href);
  assert.ok(await page.locator('#phone').isHidden());
  console.log('Installed footer, QR, canonical shared URL and saved launch passed',setup);
 } finally {await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1});
