// The basin has a wind forecast. No on-water wind sensor is connected.
import {parkData} from './park-data.js';
import {waterSport,daylightPeriods,skiOutlook,windHours,zone} from './forecast-source.js?v=daywind1';

const card=document.getElementById('ski-status');
const title=document.getElementById('ski-title'), detail=document.getElementById('ski-detail');
const clock=new Intl.DateTimeFormat('en-AU',{timeZone:zone,hour:'numeric',minute:'2-digit'});
const dayTime=new Intl.DateTimeFormat('en-AU',{timeZone:zone,weekday:'short',hour:'numeric',minute:'2-digit'});
let hourly=null, daily=null;

function update() {
  const now=Math.floor(Date.now()/1000);
  const hours=windHours(hourly?.hourly,now,7*24);
  const sun=daylightPeriods(daily?.daily);
  const age=(Date.now()-Date.parse(hourly?.retrieved))/1000;
  const {window:next}=skiOutlook(hours,sun,now);
  if (!(age>=0 && age<6*3600) || !hours.some(h=>Number.isFinite(h.speed)) || !sun.some(Boolean)) {
    card.dataset.state='unknown';
    title.textContent='Wind forecast unavailable';
    detail.textContent='See hourly wind and gusts';
    return;
  }
  if (!next) {
    card.dataset.state='none';
    title.textContent='No ski or wake window';
    detail.textContent='No daylight wind at or below 15 km/h in the forecast';
    return;
  }
  const end=clock.format(next.end*1000);
  card.dataset.state=next.active?'now':'next';
  const both=waterSport(next.speed)==='both';
  const sport=both?'Slalom + wakeboard':'Wakeboard only';
  const image=card.querySelector('img');
  image.src=both?'./ski-wake.svg?v=wind15':'./wake-only.svg?v=wind15';
  title.textContent=sport+(next.active?' now':' · '+dayTime.format(next.start*1000));
  const gust=Number.isFinite(next.gust)?'gusts '+next.gust+' km/h':'gusts unavailable';
  detail.textContent='Wind '+next.speed+' km/h · '+gust+' · until '+end;
}

async function refresh() {
  try {
    [hourly,daily]=await Promise.all([parkData('windOutlook'),parkData('outlook')]);
  } catch { /* Keep the last dated forecast until it is stale. */ }
  update();
}
let previousBucket=Math.floor(Date.now()/300000);
function tick() {
  const bucket=Math.floor(Date.now()/300000);
  if (bucket!==previousBucket) {
    previousBucket=bucket;
    refresh();
  }
  update();
}
function nextMinute() {
  if (!document.hidden) tick();
  setTimeout(nextMinute,60000-Date.now()%60000);
}
refresh();
setTimeout(nextMinute,60000-Date.now()%60000);
document.addEventListener('visibilitychange',()=>{if (!document.hidden) tick();});
