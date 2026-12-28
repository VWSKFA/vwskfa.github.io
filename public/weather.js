import {observed,recent} from './station.js?v=station1';
import {parkData} from './park-data.js';
import {dailyUrl,storageTrends,parkStorageTrends,headGaugeTrends} from './storage-history.js?v=parkweek1';
const el = id => document.getElementById(id);
const fields = [
  ['temperature_2m','Temperature','°C'], ['precipitation_probability','Rain chance','%'],
  ['pressure_msl','Sea-level pressure',' hPa'], ['wind_speed_10m','Wind',' km/h'],
  ['relative_humidity_2m','Humidity','%'], ['uv_index','UV Index · estimate','']
];
const num = Number.isFinite;
const local = (t, options) => new Intl.DateTimeFormat('en-AU', {timeZone:'Australia/Melbourne', ...options}).format(new Date(t*1000));
const time = t => local(t,{hour:'numeric',minute:'2-digit'});
const stamp = t => local(t,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
const fmt = (v,u) => num(v) ? v.toLocaleString('en-AU',{maximumFractionDigits:2})+u : 'Unavailable';
const series = new Map();
let active = null;
function openTrend(key) {
  const item=series.get(key);
  if (!item) return;
  tapDemoFinished=true;
  for (const button of document.querySelectorAll('.tap-demo')) button.classList.remove('tap-demo');
  active=key;
  const storageView = el('storage-view');
  el('storage-controls').hidden = !storageViews.includes(key);
  if (!el('storage-controls').hidden) {
    for (const option of storageView.options) option.disabled = !series.get(option.value)?.values.some(([,v])=>num(v));
    storageView.value = key;
    const bureau=key==='capacityDaily'||key==='levelDaily';
    const source=el('storage-source');
    source.textContent=item.week?'GMW daily gauge table':bureau?'Water Data Online':'GMW report';
    source.href=item.week?'https://waterstatus.g-mwater.com.au/waterstatus/SSR/goulburn/storage/G405260A/location_daily_G405260A.shtml':bureau?'https://www.bom.gov.au/waterdata/':el('waterstamp').href;
  }
  const ticks = el('storage-dates');
  ticks.replaceChildren();
  if (item.daily && item.values.length > 1) {
    const indices = item.week ? item.values.keys() : new Set([0, Math.floor((item.values.length-1)/2), item.values.length-1]);
    for (const index of indices) {
      const label = document.createElement('span');
      label.textContent = item.values[index][0].replace(/ \d{4}$/, '');
      if (item.week && index>0 && index<6 && item.values[index-1][0].split(' ')[1]===item.values[index][0].split(' ')[1]) label.textContent=label.textContent.split(' ')[0];
      ticks.appendChild(label);
    }
  }
  el('title').textContent=item.label;
  const reportLine=item.daily && !item.week && latestGmwChange ? ' Latest GMW report: '+latestGmwChange+'.' : '';
  el('period').textContent=item.period+reportLine;
  const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,640,220);
  const points=item.values.filter(p=>num(p[1]));
  const tbody=document.querySelector('tbody');
  tbody.replaceChildren();
  el('daily-change-heading').hidden=!item.week;
  const changes=item.week ? item.values.map(([,value],i)=>{
    const previous=item.values[i-1]?.[1];
    if(!num(previous)||!num(value))return '';
    const level=key==='gaugeLevel';
    const delta=level ? Math.round((value-previous)*100) : Math.round((value-previous)*10)/10;
    return dailyMove(delta,level?' cm':' pts');
  }) : [];
  for (const [i,[label,v]] of item.values.entries()) {
    const tr=tbody.insertRow();
    tr.insertCell().textContent=label; tr.insertCell().textContent=fmt(v,item.unit);
    if(item.week)tr.insertCell().textContent=changes[i]||'—';
  }
  const cursor=el('cursor'), dot=el('dot');
  cursor.hidden=true;dot.hidden=true;
  el('reading').textContent='';
  canvas.onpointerdown=canvas.onpointermove=canvas.onkeydown=null;
  canvas.tabIndex=points.length ? 0 : -1;
  canvas.setAttribute('aria-disabled',String(!points.length));
  if (points.length) {
    const vs=points.map(p=>p[1]), low=Math.min(...vs), high=Math.max(...vs);
    const scale = v => low===high ? 110 : 185-(v-low)/(high-low)*152;
    ctx.strokeStyle='#c2d9eb';ctx.lineWidth=1;
    for(const y of [32,110,185]){ctx.beginPath();ctx.moveTo(12,y);ctx.lineTo(628,y);ctx.stroke();}
    ctx.beginPath();ctx.strokeStyle='#1164a2';ctx.lineWidth=3;
    let connected=false;
    item.values.forEach(([,v],i)=>{
      if (!num(v)) {connected=false;return;}
      const x=14+612*i/Math.max(1,item.values.length-1),y=scale(v);
      if(connected)ctx.lineTo(x,y);else ctx.moveTo(x,y);
      connected=true;
    });
    ctx.stroke();
    const last=item.values.length-1;
    let index=last;
    function select(position) {
      index=Math.min(last,Math.max(0,position));
      const [label,value]=item.values[index];
      const x=(14+612*index/Math.max(1,last))/640*100+'%';
      cursor.style.left=x;cursor.hidden=false;
      dot.hidden=!num(value);
      if(num(value)){dot.style.left=x;dot.style.top=scale(value)/220*100+'%';}
      const detail=label+' · '+fmt(value,item.unit)+(changes[index]?' · '+changes[index]:'');
      el('reading').textContent=detail;
      canvas.setAttribute('aria-valuenow',String(index+1));
      canvas.setAttribute('aria-valuetext',detail);
    }
    function track(event) {
      const rect=canvas.getBoundingClientRect();
      select(Math.round(((event.clientX-rect.left)/rect.width*640-14)/612*last));
    }
    canvas.setAttribute('aria-valuemax',String(last+1));
    canvas.onpointerdown=event=>{
      if(!event.isPrimary||event.button!==0)return;
      canvas.setPointerCapture(event.pointerId);track(event);
    };
    canvas.onpointermove=event=>{
      if(event.isPrimary&&(event.pointerType==='mouse'||canvas.hasPointerCapture(event.pointerId)))track(event);
    };
    canvas.onkeydown=event=>{
      const positions={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:last};
      if(Object.hasOwn(positions,event.key)){event.preventDefault();select(positions[event.key]);}
    };
    select(item.initialIndex ?? last);
    el('range').textContent=points[0][0]+' to '+points.at(-1)[0]+' · Range '+fmt(low,item.unit)+' to '+fmt(high,item.unit);
  } else el('range').textContent='No readings available.';
  if(!el('trend').open) el('trend').showModal();
}
el('close').onclick=()=>el('trend').close();
el('trend').onclose=()=>{active=null;};
function condition(code,day){
  if(code===0||code===1)return [day?'Mostly clear':'Clear night',day?'sun':'night'];
  if(code===2||code===3)return [code===2?'Partly cloudy':'Overcast','cloud'];
  if(code===45||code===48)return ['Fog','cloud'];
  if([51,53,55,56,57].includes(code))return ['Drizzle','rain'];
  if(code>=95)return ['Thunderstorms','rain'];
  if([71,73,75,77,85,86].includes(code))return ['Snow','cloud'];
  if(code>=61)return ['Rain or showers','rain'];
  return ['Conditions unavailable',''];
}
async function loadWeather(){
  try{
    const [model,rows]=await Promise.all([parkData('weather'),observed()]);
    let weather=model;
    const last=rows.at(-1);
    const station=recent(last?.time)?last:null;
    if(weather.saved){
      try {
        const live=await fetch('https://api.open-meteo.com/v1/forecast?latitude=-36.58669&longitude=145.0175&current=temperature_2m,relative_humidity_2m,pressure_msl,wind_speed_10m,weather_code,is_day,uv_index&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,pressure_msl,wind_speed_10m,weather_code,uv_index&past_days=2&forecast_days=2&timeformat=unixtime&timezone=Australia%2FMelbourne&daily=uv_index_max',{signal:AbortSignal.timeout(6000)});
        if(live.ok){const candidate=await live.json();if(candidate.current?.time>=weather.current.time)weather=candidate;}
      }catch{}
    }
    const {current:c,hourly:h}=weather;
    if(!num(c?.time)||!Array.isArray(h?.time))throw Error();
    const i=h.time.findLastIndex(t=>t<=c.time);
    if(i<0||c.time-h.time[i]>=3600)throw Error();
    const next=i+1;
    el('wxstamp').textContent=(weather.saved?'Saved model · ':'Model · ')+stamp(c.time);
    if(station&&num(station.temperature_2m))el('wxstamp').textContent=stamp(station.time);
    el('temperature').textContent=fmt(station&&num(station.temperature_2m)?station.temperature_2m:c.temperature_2m,'°C');
    const [desc,icon]=condition(c.weather_code,c.is_day);
    const wet=h.weather_code?.[next];
    const forecastRain=num(wet)&&condition(wet,1)[1]==='rain';
    el('symbol').className='symbol-'+(forecastRain?'rain':icon);
    el('condition').textContent=desc+(forecastRain?' · Rain by '+time(h.time[next]):'');
    const buttons=[];
    for(const [key,label,unit] of fields){
      const rain=key==='precipitation_probability';
      const pressure=key==='pressure_msl';
      const at=pressure?'pressureTime':'time';
      const measured=station&&recent(station[at])&&num(station[key]);
      const v=measured?station[key]:rain?h[key]?.[next]:c[key];
      const values=h.time.flatMap((t,k)=> t>c.time-86400 && t<=c.time ? [[stamp(t),h[key]?.[k]]] : []);
      series.set(key,{label,unit,values,period:rain?'Last 24 hourly model probabilities · rainfall likelihood':'Past 24 hours · hourly model estimates'});
      if(measured){
        const seen=new Map();
        for(const r of rows)if(num(r[at])&&r[at]<=station[at]&&r[at]>station[at]-86400)seen.set(r[at],num(r[key])?r[key]:null);
        series.set(key,{label,unit,values:[...seen].map(([t,value])=>[stamp(t),value]),period:'Bureau of Meteorology · '+(pressure?'Shepparton':'Tatura')+' · '+stamp(station[at])});
      }
      const btn=document.createElement('button');btn.className='metric';
      const a=document.createElement('span'),b=document.createElement('b');
      a.textContent=rain&&h.time[next]?'Rain by '+time(h.time[next]).replace(':00',''):label;
      btn.disabled=!series.get(key).values.some(([,value])=>num(value));
      if(key==='temperature_2m') el('temp-trend').disabled=btn.disabled;
      b.textContent=fmt(v,unit);
      if(measured&&key==='wind_speed_10m'&&station.direction){
        a.textContent+=' · '+station.direction;
      }
      if(station&&!measured&&['pressure_msl','wind_speed_10m','relative_humidity_2m'].includes(key))b.textContent+=' (model)';
      if(key!=='temperature_2m' && !btn.disabled){
        const link=document.createElement('span');
        link.className='trend-link';
        link.textContent='Trend';
        btn.classList.add('weather-trend');
        b.appendChild(link);
      }
      btn.append(a,b);btn.onclick=()=>openTrend(key);buttons.push(btn);
    }
    const dayFormat=new Intl.DateTimeFormat('en-AU',{timeZone:'Australia/Melbourne',year:'numeric',month:'2-digit',day:'2-digit'});
    const modelDay=dayFormat.format(c.time*1000);
    const sameDay=t=>num(t)&&dayFormat.format(t*1000)===modelDay;
    const dayIndex=weather.daily?.time?.findIndex(sameDay);
    const peak=weather.daily?.uv_index_max?.[dayIndex];
    const hours=h.time.flatMap((t,k)=>sameDay(t)?[[stamp(t),h.uv_index?.[k]]]:[]);
    const highest=Math.max(...hours.map(([,value])=>value).filter(num));
    series.set('peakUV',{label:'Peak UV forecast',unit:'',values:hours,
      period:modelDay+' · Hourly UV forecast · Melbourne time',
      initialIndex:hours.findIndex(([,value])=>value===highest)});
    const peakTile=document.createElement('button');
    peakTile.type='button';
    peakTile.className='metric weather-trend';
    peakTile.disabled=!num(highest);
    peakTile.onclick=()=>openTrend('peakUV');
    const peakLabel=document.createElement('span'), peakValue=document.createElement('b');
    peakLabel.textContent='Peak UV forecast';
    peakValue.textContent=fmt(peak,'');
    if(!peakTile.disabled){
      const link=document.createElement('span');
      link.className='trend-link';
      link.textContent='Trend';
      peakValue.appendChild(link);
    }
    peakTile.append(peakLabel,peakValue);
    el('metrics').replaceChildren(...buttons,peakTile);
    const measuredPressure=station&&recent(station.pressureTime)&&num(station.pressure_msl);
    const j=h.time.indexOf(h.time[i]-10800);
    const end=measuredPressure?station.pressure_msl:h.pressure_msl?.[i];
    const start=measuredPressure?rows.find(r=>r.pressureTime===station.pressureTime-10800)?.pressure_msl:h.pressure_msl?.[j];
    if(num(end)&&num(start)){
      const delta=Math.round((end-start)*10)/10;
      el('change').textContent='Pressure '+(delta<0?'fell '+fmt(-delta,' hPa'):delta>0?'rose '+fmt(delta,' hPa'):'held steady')+' over 3 hours to '+time(measuredPressure?station.pressureTime:h.time[i])+'.';
    }else el('change').textContent='Three-hour pressure change unavailable.';
  }catch{
    el('wxstamp').textContent=el('metrics').children.length?'Refresh unavailable · previous readings shown.':'Weather feed unavailable. Try again shortly.';
  }
}
let latestGmwChange='';
function dailyMove(value,unit) {
  if(value===0)return 'unchanged';
  return (value>0?'↑ ':'↓ ')+fmt(Math.abs(value),unit);
}
async function loadBasin(){
  try {
    const {report:r,alert,checked,snapshot,dailyChange,dailyReports,headGaugeWeek}=await parkData('basin');
    el('alert').textContent=alert?'Blue-green algae · '+alert+' (checked '+stamp(checked)+')':'Blue-green algae status unavailable. Check the GMW notices.';
    for(const [key,trend] of headGaugeTrends(headGaugeWeek)) series.set(key,trend);
    if(!r)throw Error();
    el('waterstamp').textContent=(snapshot?'Saved GMW · ':'GMW · ')+r.date.replace(/([A-Za-z]{3})[a-z]+/,'$1');
    const hasChange=dailyChange?.reportDate===r.date && num(dailyChange.levelCm) && num(dailyChange.capacityPoints);
    const previousDay=hasChange?new Date(dailyChange.previousDate+'T00:00:00Z'):null;
    const comparable=previousDay && Number.isFinite(previousDay.getTime());
    const change=comparable
      ? dailyMove(dailyChange.levelCm,' cm')+' since '+previousDay.toLocaleDateString('en-AU',{timeZone:'UTC',day:'numeric',month:'short'})
      : 'Daily change unavailable';
    latestGmwChange=r.date+', '+fmt(r.pct,'% full')+', '+change+(hasChange?' (capacity '+dailyMove(dailyChange.capacityPoints,' pts')+')':'');
    for(const [key,trend] of parkStorageTrends(dailyReports,r)) series.set(key,trend);
    const storage=el('storage');storage.firstElementChild.textContent='Capacity';
    const capacityValue=storage.lastElementChild;
    capacityValue.textContent=fmt(r.pct,'% full');
    if(comparable && dailyChange.capacityPoints!==0){
      const movement=document.createElement('small');
      const points=dailyChange.capacityPoints;
      movement.className=points>0?'capacity-rise':'capacity-fall';
      movement.textContent=fmt(Math.abs(points),' pts');
      movement.title='Capacity change in percentage points since the previous daily report';
      capacityValue.append(points>0?' ↑ ':' ↓ ',movement);
    }
    series.set('storage',{label:'Basin storage',unit:'%',values:r.months,period:'Monthly storage levels published by Goulburn-Murray Water · report dated '+r.date});
    updateStorageButton();
    const level=num(r.level)?fmt(r.level,' m AHD')+' · '+change:change;
    el('waterdetails').textContent=[level,num(r.volume)?fmt(r.volume,' ML'):null,
      num(r.last)?'Last year '+fmt(r.last,'% full'):null,num(r.weekly)?'Weekly '+(r.weekly>0?'+':'')+fmt(r.weekly,' pts'):null].filter(Boolean).join(' · ');
  }catch{latestGmwChange='';el('waterstamp').textContent='Storage update unavailable. See the dated GMW report.';
    updateStorageButton();el('storage').lastElementChild.textContent='—';el('waterdetails').textContent='';
    el('alert').textContent='Check GMW for the latest algae notices.';
  }finally{basinReady=true;updateStorageButton();}
}
async function refresh(){
  await Promise.all([loadWeather(),loadBasin(),loadGauge(),loadDailyStorage()]);
  showTrendHints();
  if(active)openTrend(active);
}


el('temp-trend').onclick=()=>openTrend('temperature_2m');


async function loadGauge(){
  const button=el('rain-total'), value=button.querySelector('b');
  try {
    const report=await parkData('rain');
    const readings=report.readings;
    const [t,mm]=readings.at(-1);
    const age=Date.now()/1000-t;
    if(age< -300 || !num(t))throw Error();
    const current=age<7200;
    const label='Tatura rain since 9 am';
    value.textContent=fmt(mm,' mm');
    button.querySelector('span').textContent=current?label:label+' (stale)';
    button.title='Gauge report '+stamp(t);
    series.set('gauge',{label,unit:' mm',period:'Bureau of Meteorology · measured at Tatura, near Rushworth. Cumulative gauge total since 9 am. Latest report '+stamp(t)+' local time.',values:readings.map(([time,amount])=>[stamp(time),amount])});
    button.disabled=!readings.some(([,amount])=>num(amount));button.onclick=()=>openTrend('gauge');
  }catch{
    value.textContent='Unavailable';button.disabled=true;
  }
}
const storageViews = ['gaugeCapacity','gaugeLevel','parkCapacity','parkLevel','capacityDaily','levelDaily','storage'];
let dailyStorageReady = false;
let basinReady = false;
let tapDemoFinished = false;
const chosenStorage = () => storageViews.find(key=>series.get(key)?.values.some(([,v])=>num(v)));

function updateStorageButton() {
  const button = el('storage');
  button.disabled = !basinReady || (!series.has('parkCapacity') && !dailyStorageReady) || !chosenStorage();
}

function showTrendHints() {
  if (tapDemoFinished) return;
  tapDemoFinished = true;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const buttons = [el('storage'), el('temp-trend'), ...el('metrics').querySelectorAll('button'), el('rain-total')];
  let delay = 0;
  for (const button of buttons) {
    if (button.disabled || !button.getClientRects().length) continue;
    const repeats = button.id === 'storage' ? 3 : 1;
    const duration = repeats === 3 ? 900 : 1200;
    button.style.setProperty('--tap-delay', delay+'ms');
    button.style.setProperty('--tap-duration', duration+'ms');
    button.style.setProperty('--tap-count', repeats);
    button.classList.add('tap-demo');
    delay += duration * repeats;
  }
}
el('storage').onclick = () => openTrend(chosenStorage());
el('storage-view').onchange = event => openTrend(event.target.value);

async function loadDailyStorage() {
  for (const [url, saved] of [[dailyUrl,false], ['./storage-snapshot.json',true]]) {
    try {
      const data = saved ? await (await fetch(url)).json() : await parkData('storageHistory');
      const trends = storageTrends(data, saved);
      if (!trends.size) continue;
      for (const [key, value] of trends) {
        if (!saved || !series.has(key)) series.set(key, value);
      }
      break;
    } catch { /* Try the dated snapshot if the upstream feed is unavailable. */ }
  }
  dailyStorageReady = true;
  updateStorageButton();
}

let refreshing = false;
let refreshAgain = false;
async function refreshVisibleReadings() {
  if (document.hidden) return;
  if (refreshing) {
    refreshAgain = true;
    return;
  }
  refreshing = true;
  try {
    do {
      refreshAgain = false;
      await refresh();
    } while (refreshAgain && !document.hidden);
  } finally {
    refreshing = false;
  }
}

document.addEventListener('visibilitychange', refreshVisibleReadings);
window.addEventListener('pageshow', event => {
  if (event.persisted) refreshVisibleReadings();
});
window.addEventListener('online', refreshVisibleReadings);
refreshVisibleReadings();
setInterval(refreshVisibleReadings, 5 * 60 * 1000);

// iOS Safari decides whether a real page scroll also minimizes its toolbar.
if (navigator.standalone === false && /Version\/.*Safari\//.test(navigator.userAgent) &&
    !matchMedia('(display-mode: standalone)').matches && !location.hash) {
  function tryCompactToolbar() {
    if (window.scrollY > 1 || document.querySelector('dialog[open]')) return;
    document.body.classList.add('safari-toolbar-swipe');
    window.scrollTo(0, 0);
    window.scrollTo(0, 1);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded',tryCompactToolbar,{once:true});
  } else {
    tryCompactToolbar();
  }
  window.addEventListener('orientationchange',()=>requestAnimationFrame(tryCompactToolbar));
}
