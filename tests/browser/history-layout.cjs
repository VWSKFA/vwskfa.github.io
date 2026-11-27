const {chromium}=require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
try{
 const target=process.argv[2] || 'https://vwskfa.github.io/';
 const sizes=process.argv[3]==='live'?[[390,620],[1366,768]]:[[320,480],[375,550],[390,620],[390,740],[844,350],[768,700],[1024,600],[1366,768]];
 for(const [width,height] of sizes){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true});
  await page.goto(target,{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:/UV Index · estimate/}).waitFor();
  await page.waitForFunction(()=>!document.querySelector('#waterdetails').textContent.includes('Loading')&&document.querySelector('#waterdetails').textContent.length>0);
  const fit=async name=>{
   const result=await page.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,viewport:[innerWidth,innerHeight],parts:[...document.querySelectorAll('main > *, section')].filter(e=>e.clientHeight>0).map(e=>[e.tagName+'#'+e.id,Math.round(e.getBoundingClientRect().height)])}));
   console.log(width,height,name,result.w,result.h,result.h>height?JSON.stringify(result.parts):'');
   assert.ok(result.w<=width&&result.h<=height,name+' overflows '+width+'x'+height);
  };
  const phone=width<=700 || (width<=950 && height<=475);
  if(!phone)await fit('overview');
  assert.equal(await page.locator('[data-panel]').count(),0,'Overview must not require a panel switch');
  async function visibleOverview(){
    for(const selector of ['header .history-open','figure img.map','.conditions-tile','.park-nav','.weather-metrics','.basin','footer .share-link']){
      const box=await page.locator(selector).boundingBox();
      assert.ok(box && box.height>0 && box.y>=-1 && box.y+box.height<=height+1 &&
        box.x>=-1 && box.x+box.width<=width+1,selector+' is off screen at '+width+'x'+height);
    }
  }
  await visibleOverview();
  if(phone){
    const client=await page.context().newCDPSession(page);
    const swipe=async distance=>{
      const x=Math.floor(width/2),start=Math.floor(height/2);
      await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:start}]});
      for(let step=1;step<=5;step++){
        await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:start+step*distance/5}]});
        await page.evaluate(()=>new Promise(requestAnimationFrame));
      }
      await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    };
    const distance=Math.min(200,Math.floor(height/3));
    await swipe(-distance);
    const bottom=await page.evaluate(()=>({y:scrollY,range:document.documentElement.scrollHeight-innerHeight,
      width:document.documentElement.scrollWidth}));
    assert.equal(bottom.range,height,'Expected one viewport of native scroll travel');
    assert.ok(bottom.y>8,'A swipe must move past the old 8px limit');
    assert.ok(bottom.width<=width,'Horizontal overflow');
    await visibleOverview();
    for(let i=0;i<10 && await page.evaluate(()=>scrollY<document.documentElement.scrollHeight-innerHeight-1);i++)await swipe(-distance);
    assert.ok(await page.evaluate(()=>scrollY>=document.documentElement.scrollHeight-innerHeight-1),'Forward swipes must reach the end');
    await visibleOverview();
    for(let i=0;i<10 && await page.evaluate(()=>scrollY>1);i++)await swipe(distance);
    assert.ok(await page.evaluate(()=>scrollY<=1),'Reverse swipe must return to the top');
    await visibleOverview();
    await client.detach();
    console.log(width,height,'overview swipe',bottom.range);
  }
  await page.getByRole('link',{name:'History',exact:true}).click();
  const date=page.locator('#dates button[aria-current=date]');await date.waitFor();await fit('calendar');await date.click();
  await page.locator('#details').waitFor();await page.locator('#field').selectOption('5');await page.locator('#value').waitFor();
  assert.ok(await page.locator('#value').textContent());await fit('day');
  await page.close();
 }
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
