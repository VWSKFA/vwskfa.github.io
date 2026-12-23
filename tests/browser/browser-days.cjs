const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const host='https://vwskfa.github.io';
const probe='https://vwskfa-page-opens.cbwtnk7qx2.chatgpt.site/open';
const script=fs.readFileSync('public/page-opens.js','utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  const ctx=await browser.newContext({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',timezoneId:'UTC',serviceWorkers:'block'});
  const posts=[];
  await ctx.route('**/*',async r=>{
   const url=r.request().url();
   if(url===probe){
    const body=r.request().postData();
    assert(!body.includes('d'.repeat(64)));
    assert.equal(r.request().headers().cookie,undefined);
    posts.push(body.split('|'));
    return r.fulfill({status:204,headers:{'Access-Control-Allow-Origin':host}});
   }
   if(url.startsWith(host+'/'))return r.fulfill({contentType:'text/html',body:'<div class="park-head"><header></header></div>'});
   return r.abort();
  });
  const open=async(page,time,action)=>{
    await page.goto(host+'/');
    await page.clock.install({time:new Date(time)});
    if(action)await page.evaluate(action);
    await page.addScriptTag({type:'module',content:script});
    await page.clock.fastForward(3001);
  };
  const wait=async n=>{for(let t=0;t<100&&posts.length<n;t++)await new Promise(r=>setTimeout(r,30));assert.equal(posts.length,n)};
  const a=await ctx.newPage(),b=await ctx.newPage(),before='2026-12-20T12:59:00Z',after='2026-12-20T13:01:00Z';
  await Promise.all([open(a,before),open(b,before)]);await wait(2);
  assert.equal(posts[0][1],'2026-12-20');assert.equal(posts[0][3],'0');
  assert.notEqual(posts[0][0],posts[1][0]);assert.equal(posts[0][2],posts[1][2]);
  await open(a,before,()=>localStorage.setItem('park-signin-display-v1','d'.repeat(64)));
  await a.evaluate(()=>document.querySelector('header').innerHTML='<a class="park-signin">Park sign-in</a>');
  await wait(3);assert.equal(posts[2][3],'1');assert.equal(posts[2][2],posts[0][2]);
  await open(b,after,()=>localStorage.removeItem('park-signin-display-v1'));await wait(4);
  assert.equal(posts[3][1],'2026-12-21');assert.notEqual(posts[3][2],posts[2][2]);
  await open(b,after,()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));await wait(5);
  assert.equal(posts[4].length,1);
  // An upgrade must carry the same anonymous daily value over exactly once.
  const migrated='2026-12-22|12345678-1234-4321-8123-123456789abc';
  await open(a,'2026-12-22T01:00:00Z',()=>localStorage.setItem('park-weather-browser-day-v1','2026-12-22|12345678-1234-4321-8123-123456789abc'));
  await wait(6);assert.equal(posts[5][2],migrated.slice(11));
  assert.equal(await a.evaluate(()=>localStorage.getItem('park-weather-browser-day-v1')),null);
  await open(b,'2026-12-22T02:00:00Z');await wait(7);assert.equal(posts[6][2],posts[5][2]);
  await open(a,'2026-12-22T02:10:00Z',()=>Object.defineProperty(window,'indexedDB',{get(){throw new Error('blocked')}}));await wait(8);
  assert.equal(posts[7].length,1);
  console.log('PASS simultaneous tabs, repeated opens, Melbourne rollover, sign-in marker withheld, storage blocked');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
