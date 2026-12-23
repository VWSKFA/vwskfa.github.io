const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const entry=process.argv[2],root=path.resolve(__dirname,'../../public');
const start=entry||'https://preview.invalid/';
const capture=process.env.TABLET_CAPTURE;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
 const p=await b.newPage({userAgent:'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',isMobile:true,hasTouch:true,viewport:{width:768,height:1024},timezoneId:'Australia/Melbourne',serviceWorkers:'block'});
 p.setDefaultTimeout(15000);
 let counts=0;const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(/vwskfa-page-opens|release-assets|\/releases\/(download|assets)\//.test(u.href)){counts++;return r.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*'}})}
  if(u.pathname==='/weather-check')return r.fulfill({headers:{'Access-Control-Allow-Origin':new URL(start).origin},json:{visible:true}});
  if(entry)return r.continue();
  if(u.hostname!=='preview.invalid')return r.abort();
  if(u.pathname==='/conditions.json')return r.fulfill({path:process.env.TABLET_DATA||'../current.json',contentType:'application/json'});
  const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);
  return fs.existsSync(file)?r.fulfill({path:file}):r.abort();
 });
 await p.goto(start,{waitUntil:'domcontentloaded'});
 async function ready(){
  await p.waitForFunction(()=>document.querySelector('#temperature').textContent.includes('°')&&document.querySelector('#metrics').childElementCount>=6&&document.querySelector('.map').naturalWidth&&document.querySelector('#storage').innerText.includes('%'));
  await p.evaluate(()=>document.fonts.ready);
 }
 await ready();
 console.log('Current',await p.innerText('#temperature'),await p.innerText('#storage'));
 const problems=[];
 for(const [width,height] of [[768,1024],[820,1180],[834,1194],[744,1133],[810,1080],[1024,1366],[768,920],[1024,768],[1180,820],[390,844],[320,568],[768,1024]]){
  await p.setViewportSize({width,height});
  if(width===820){await p.evaluate(()=>localStorage.setItem('park-signin-display-v1','e'.repeat(64)));await p.reload();await ready();await p.waitForSelector('.park-signin')}
  await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  const g=await p.evaluate(()=>{
   const box=s=>{const q=document.querySelector(s).getBoundingClientRect();return [q.x,q.y,q.right,q.bottom].map(Math.round)};
   return {width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,head:box('.park-head'),map:box('.map'),weather:box('.conditions-tile'),nav:box('.park-nav'),metrics:box('.weather-metrics'),basin:box('.basin'),footer:box('footer')};
  });
  console.log(width,height,JSON.stringify(g));
  if(capture)await p.screenshot({path:capture+'-'+width+'x'+height+(await p.locator('.park-signin').count()?'-member':'')+'.png',fullPage:true});
  if(g.width>width+1)problems.push([width,'horizontal overflow']);
  if(width>700&&height>width){
   if(g.map[1]-g.head[3]>25||Math.abs(g.weather[1]-g.map[1])>24)problems.push([width,'top gap']);
   if(g.nav[1]-g.weather[3]>25||g.nav[1]<g.weather[3]-1)problems.push([width,'navigation separated']);
   const gap=g.metrics[1]-Math.max(g.map[3],g.nav[3]);
   if(gap<3||gap>25||g.metrics[2]-g.metrics[0]<width*.90)problems.push([width,'metrics not grouped']);
   if(g.basin[1]-g.metrics[3]>25||g.basin[1]<g.metrics[3]+3||g.basin[2]-g.basin[0]<width*.90)problems.push([width,'basin not grouped']);
   if(height>=920&&g.footer[3]>height+1)problems.push([width,'footer off screen']);
  }
 }
 await p.locator('#temp-trend').tap();await p.locator('#trend').waitFor();await p.locator('#close').tap();
 await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await ready();
 if(new URL(start).hostname==='vwskfa.github.io'){await p.waitForTimeout(3300);assert(counts>0)}else assert.equal(counts,0);
 console.log('Counter requests intercepted',counts);assert.deepEqual(errors,[]);assert.deepEqual(problems,[]);
 console.log('PASS portrait, rotation, phones, linked shortcut, trends, resume and counts');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
