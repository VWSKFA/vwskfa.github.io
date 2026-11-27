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
  await fit('overview');
  assert.equal(await page.locator('[data-panel]').count(),0,'Overview must not require a panel switch');
  for(const selector of ['figure img.map','.weather-metrics','#waterdetails','#alert','header .history-open']){
    const box=await page.locator(selector).boundingBox();
    assert.ok(box && box.height>0 && box.y>=0 && box.y+box.height<=height+1,selector+' is off screen');
  }
  await page.getByRole('link',{name:'History',exact:true}).click();
  const date=page.locator('#dates button[aria-current=date]');await date.waitFor();await fit('calendar');await date.click();
  await page.locator('#details').waitFor();await page.locator('#field').selectOption('5');await page.locator('#value').waitFor();
  assert.ok(await page.locator('#value').textContent());await fit('day');
  await page.close();
 }
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
