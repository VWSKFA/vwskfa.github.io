const {chromium}=require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true});
try{
 const target=process.argv[2] || 'https://vwskfa.github.io/';
 const sizes=process.argv[3]==='live'?[[390,620],[393,794],[390,844],[1366,768]]:[[320,480],[375,550],[390,620],[390,740],[393,794],[390,844],[430,932],[844,350],[768,700],[1024,600],[1366,768]];
 for(const [width,height] of sizes){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true});
  const standalone=width<=430 && height>=844;
  await page.goto(target,{waitUntil:'domcontentloaded'});
  if(standalone){
    // Exercise the standalone CSS in a regular headless tab with sample safe
    // insets. The actual iOS launch and system insets require a physical phone.
    await page.evaluate(()=>{
      const sheet=[...document.styleSheets].find(sheet=>sheet.href && new URL(sheet.href).pathname.endsWith('/style.css'));
      const rules=[...sheet.cssRules].filter(rule=>rule.media?.mediaText.includes('display-mode: standalone'));
      if(!rules.length)throw Error('Missing standalone layout');
      for(const rule of rules){
        rule.media.mediaText=rule.media.mediaText.replace('(display-mode: standalone)','all');
        for(const styleRule of rule.cssRules){
          styleRule.style.cssText=styleRule.style.cssText.replaceAll('env(safe-area-inset-top)','47px').replaceAll('env(safe-area-inset-bottom)','34px');
        }
      }
    });
  }
  await page.getByRole('button',{name:/UV Index · estimate/}).waitFor();
  await page.waitForFunction(()=>!document.querySelector('#waterdetails').textContent.includes('Loading')&&document.querySelector('#waterdetails').textContent.length>0);
  const fit=async name=>{
   const result=await page.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,viewport:[innerWidth,innerHeight],parts:[...document.querySelectorAll('main > *, section')].filter(e=>e.clientHeight>0).map(e=>[e.tagName+'#'+e.id,Math.round(e.getBoundingClientRect().height)])}));
   console.log(width,height,name,result.w,result.h,result.h>height?JSON.stringify(result.parts):'');
   assert.ok(result.w<=width&&result.h<=height,name+' overflows '+width+'x'+height);
  };
  const phone=width<=700 || (width<=950 && height<=475);
  await fit('overview');
  assert.equal(await page.locator('[data-panel]').count(),0,'Overview must not require a panel switch');
  async function visibleOverview(){
    for(const selector of ['header .history-open','figure img.map','.conditions-tile','.park-nav','.weather-metrics','.basin','footer .share-link']){
      const box=await page.locator(selector).boundingBox();
      assert.ok(box && box.height>0 && box.y>=-1 && box.y+box.height<=height+1 &&
        box.x>=-1 && box.x+box.width<=width+1,selector+' is off screen at '+width+'x'+height);
    }
  }
  await visibleOverview();
  if(width<=700){
    const image=await page.locator('img.map').boundingBox();
    const card=await page.locator('.conditions-tile').boundingBox();
    const nav=await page.locator('.park-nav').boundingBox();
    assert.ok(Math.abs(card.y-image.y)<=1 && Math.abs(nav.x-card.x)<=1 && nav.y>=card.y+card.height-1,
      'Weather and navigation must stack beside the lake');
    assert.ok(Math.abs(nav.y+nav.height-image.y-image.height)<=2,'Lake and weather buttons must end together');
    const first=await page.locator('.park-nav a').first().boundingBox();
    const last=await page.locator('.park-nav a').last().boundingBox();
    assert.ok(Math.abs((first.x+last.x+last.width)/2-(card.x+card.width/2))<=1,'Center the navigation buttons under the weather card');
    const weather=await page.locator('.weather-metrics').boundingBox();
    assert.ok(weather.y-nav.y-nav.height>=9,'Divider needs breathing room');
    const labels=page.locator('#metrics .weather-trend:enabled:visible .trend-link');
    for(const label of await labels.all())assert.ok(await label.isVisible(),'Every enabled weather trend needs a visible label');
    const trendButton=page.locator('#metrics .weather-trend').first();
    await page.waitForFunction(()=>document.querySelector('#metrics .weather-trend.tap-demo'));
    assert.equal(await trendButton.evaluate(el=>getComputedStyle(el,'::after').animationName),'park-tap-pointer');
  }
  if(phone){
    const header=await page.locator('header').boundingBox();
    const padding=await page.locator('main').evaluate(el=>parseFloat(getComputedStyle(el).paddingTop));
    assert.ok(header.y<=padding+1,'Unexpected space above header: '+header.y);
    const footer=await page.locator('footer').boundingBox();
    const bottomPadding=await page.locator('main').evaluate(el=>parseFloat(getComputedStyle(el).paddingBottom));
    if(standalone)assert.ok(padding>=47 && bottomPadding>=34,'Standalone safe areas');
    const unused=height-footer.y-footer.height-bottomPadding;
    assert.ok(unused<=1,'Unused space below phone overview: '+unused+'px');
  }
  await page.getByRole('link',{name:'History',exact:true}).click();
  const date=page.locator('#dates button[aria-current=date]');await date.waitFor();await fit('calendar');await date.click();
  await page.locator('#details').waitFor();await page.locator('#field').selectOption('5');await page.locator('#value').waitFor();
  assert.ok(await page.locator('#value').textContent());await fit('day');
  await page.close();
 }
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
