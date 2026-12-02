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
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(setupFixture && u.origin===new URL(setup).origin && u.pathname==='/get/')return route.fulfill({path:setupFixture,contentType:'text/html'});
   if(u.origin===new URL(memberLink).origin && new URL(setup).hostname==='127.0.0.1' && (u.pathname.startsWith('/get/') || u.pathname==='/sw.js')) {
    return route.fulfill({response:await page.request.get(new URL(u.pathname+u.search,setup).href)});
   }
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
  await page.locator('#sharing img').evaluate(img=>img.decode());
  assert.ok(await page.locator('#sharing img').isVisible());
  assert.equal(new URL(page.url()).searchParams.get('share'),'1');
  assert.ok(style.underline.includes('underline') && style.bg==='rgba(0, 0, 0, 0)' && style.width<195,JSON.stringify(style));
  await page.goto(setup);
  const weather=page.getByRole('link',{name:'View weather now'});
  assert.ok(await weather.isVisible());
  assert.equal(await weather.evaluate(el=>el.href),new URL('/',setup).href);
  assert.ok(await page.locator('#phone').isHidden());
  // Share from an ordinary browser also works when native sharing and clipboard access are unavailable.
  const limited=await browser.newPage({viewport:{width:320,height:568}});
  await limited.addInitScript(()=>{
   Object.defineProperty(navigator,'share',{value:undefined});
   Object.defineProperty(navigator,'clipboard',{value:undefined});
  });
  await limited.goto(setup+'?share=1');
  assert.ok(await limited.locator('#sharing img').isVisible());
  assert.ok(await limited.locator('#send-link').isHidden());
  await limited.getByRole('button',{name:'Copy link'}).click();
  const field=limited.getByRole('textbox',{name:'Link to Park Weather setup'});
  assert.ok(await field.isVisible());
  assert.equal(await field.inputValue(),setup);
  assert.equal(await field.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),setup);
  assert.ok(await limited.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('Installed footer, QR, canonical shared URL and saved launch passed',setup);
 } finally {await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1});
