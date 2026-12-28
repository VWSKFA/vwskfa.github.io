// The basin has a wind forecast. No on-water wind sensor is connected.
import {observed,localStation,currentLimit} from './station.js?v=station1';
import {parkData} from './park-data.js';
import {waterSport,daylightPeriods,skiOutlook,windHours,zone} from './forecast-source.js?v=daywind1';

const card=document.getElementById('ski-status');
const title=document.getElementById('ski-title'), detail=document.getElementById('ski-detail');
const clock=new Intl.DateTimeFormat('en-AU',{timeZone:zone,hour:'numeric',minute:'2-digit'});
const dayTime=new Intl.DateTimeFormat('en-AU',{timeZone:zone,weekday:'short',hour:'numeric',minute:'2-digit'});
let hourly=null, daily=null, check=null;

function update() {
  const now=Math.floor(Date.now()/1000);
  const hours=windHours(hourly?.hourly,now,7*24);
  const sun=daylightPeriods(daily?.daily);
  const age=(Date.now()-Date.parse(hourly?.retrieved))/1000;
  const {window:next}=skiOutlook(hours,sun,now);
  if (!(age>=0 && age<6*3600) || !hours.some(h=>Number.isFinite(h.speed)) || !sun.some(Boolean)) {
    card.dataset.state='unknown';
    title.textContent='Wind unavailable';
    detail.textContent='Hourly forecast';
    return;
  }
  const limit=currentLimit(check,now);
  if(next?.active&&(!limit||limit==='hold')){
    card.dataset.state=limit?'hold':'unknown';
    title.textContent=limit?'Wind too strong':'Wind check unavailable';
    detail.textContent=limit?(localStation?'Wind '+check.wind_speed_10m+' · Gusts '+check.gust+' km/h':'Check lake conditions'):'Check the lake';
    return;
  }
  if (!next) {
    card.dataset.state='none';
    title.textContent='Daylight wind';
    detail.textContent='No window ≤15 km/h';
    return;
  }
  const compact=s=>s.replace(':00','').replace(/(\d)\s+([ap]m)/,'$1$2');
  const end=compact(clock.format(next.end*1000));
  card.dataset.state=next.active?'now':'next';
  const both=waterSport(next.speed)==='both'&&(!next.active||limit==='both');
  const image=card.querySelector('img');
  image.src=both?'./ski-wake.svg?v=wind15':'./wake-only.svg?v=wind15';
  image.alt=both?'Slalom and wakeboarding':'Wakeboarding';
  const start=next.active?'Now':compact(dayTime.format(next.start*1000));
  title.textContent=(start.slice(-2)===end.slice(-2)?start.slice(0,-2):start)+'–'+end;
  if(next.active&&localStation){
    detail.textContent='Wind '+check.wind_speed_10m+' · Gusts '+check.gust+' km/h';
    return;
  }
  const gust=Number.isFinite(next.gust)?next.gust:'—';
  detail.textContent='Wind '+next.speed+' · Gusts '+gust+' km/h';
}

async function refresh() {
  const reading=localStation?observed().then(rows=>rows.at(-1)):parkData('activityCheck').catch(()=>null);
  try {
    [hourly,daily]=await Promise.all([parkData('windOutlook'),parkData('outlook')]);
  } catch { /* Keep the last dated forecast until it is stale. */ }
  check=await reading;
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
// A restored forecast round trip may skip visibilitychange on mobile Safari.
// Re-evaluate the observation age immediately and share the normal feed refresh.
window.addEventListener('pageshow',event=>{if(event.persisted)tick();});
