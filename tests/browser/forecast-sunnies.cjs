const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const root = path.resolve(__dirname,'../../public');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const daily=JSON.parse(fs.readFileSync(path.join(root,'data/outlook.json'))).daily;
  await page.clock.setFixedTime(Date.parse(daily.time[0]+'T02:00:00Z'));
  daily.weather_code=[0,0,0,1,2,3,0];
  daily.uv_index_max=[5.9,6,11,8,7,9,null];
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.hostname!=='preview.invalid') return route.abort();
   if(url.pathname==='/conditions.json')return route.fulfill({json:{outlook:{daily,retrieved:daily.time[0]+'T01:59:00Z'}}});
   const file=path.join(root,url.pathname);
   return fs.existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  await page.goto('https://preview.invalid/forecast.html');
  await page.locator('#days li').first().waitFor();
  const rendered=await page.locator('#days .day-condition').evaluateAll(cells=>cells.map(cell=>{
   const use=cell.querySelector('use');
   return [use.getAttribute('href'),use.getBBox().width>0,cell.querySelector('small')?.textContent||''];
  }));
  const expected=['sun','sun-shades','sun-shades','fair-shades','partly-shades','overcast','sun'];
  assert.deepEqual(rendered,expected.map((id,i)=>['#wx-'+id,true,daily.uv_index_max[i]===null?'':'Peak UV '+daily.uv_index_max[i]]));
  console.log('Sunglasses, threshold, cloud and missing UV cases passed');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
