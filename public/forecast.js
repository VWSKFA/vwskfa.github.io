import {markBans} from './fire-ban.js?v=banfade1';
import {drawWindTrend} from './wind-trend.js?v=wind15';
import {observed,localStation,currentLimit} from './station.js?v=station1';
import {parkData} from './park-data.js';
import {outlookUrl, usable, zone, hasWindForecast, windDirection, hourlyWindUrl, windHours, daylightPeriods, dailyLakeOutlook, skiOutlook, waterSport} from './forecast-source.js?v=daywind1';

const windSymbol='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 8h8a3 3 0 1 0-3-3M2 12h16a3 3 0 1 0-3-3M4 16h9a3 3 0 1 1-3 3"/></svg>';
const conditions = new Map([
  [0,['Clear','sun']],[1,['Mostly clear','fair']],[2,['Partly cloudy','partly']],[3,['Overcast','overcast']],
  [45,['Fog','fog']],[48,['Rime fog','fog']],[51,['Light drizzle','drizzle']],[53,['Drizzle','drizzle']],[55,['Heavy drizzle','drizzle']],
  [56,['Freezing drizzle','ice']],[57,['Freezing drizzle','ice']],[61,['Light rain','rain']],[63,['Rain','rain']],[65,['Heavy rain','rain']],
  [66,['Freezing rain','ice']],[67,['Freezing rain','ice']],[71,['Light snow','snow']],[73,['Snow','snow']],[75,['Heavy snow','snow']],
  [77,['Snow grains','snow']],[80,['Light showers','rain']],[81,['Showers','rain']],[82,['Heavy showers','rain']],
  [85,['Snow showers','snow']],[86,['Heavy snow showers','snow']],[95,['Thunderstorms','storm']],
  [96,['Thunderstorms with hail','storm']],[99,['Thunderstorms with hail','storm']]
]);
const fmt = (value, unit) => Number.isFinite(value) ? value.toLocaleString('en-AU',{maximumFractionDigits:1}) + unit : '—';
const dates = new Intl.DateTimeFormat('en-AU',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const localDate = new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
const time = new Intl.DateTimeFormat('en-AU',{timeZone:zone,day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
async function json(url) {
  const response = await fetch(url,{signal:AbortSignal.timeout(7000),cache:'no-cache'});
  if (!response.ok) throw Error('Forecast unavailable');
  return response.json();
}
function skiMark(sport) {
  const both=sport==='both';
  const image=document.createElement('img');
  image.src=both?'./ski-wake.svg?v=wind15':'./wake-only.svg?v=wind15';image.className='ski-mark';
  image.alt=both?'Slalom and wakeboarding':'Wakeboarding';
  return image;
}

let dailyForecast, hourlyForecast;
let sunlight=[];
function display(data) {
  const today = localDate.format(new Date());
  if (!usable(data.daily)) return 0;
  dailyForecast=data;
  sunlight=daylightPeriods(data.daily);
  const list = document.getElementById('days');
  const rows = [];
  const d = data.daily;
  d.time.forEach((day,i) => {
    if (day < today) return;
    const row = document.createElement('li');
    const condition = conditions.get(d.weather_code[i]);
    const date = document.createElement('strong');
    date.className = 'forecast-date';
    date.dataset.date = day;
    date.textContent = dates.format(new Date(day+'T12:00:00Z'));
    const cell = document.createElement('div');
    cell.className = 'day-condition';
    const uv = d.uv_index_max?.[i];
    if (condition) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 36 36');
      svg.setAttribute('aria-hidden','true');
      const use = document.createElementNS(svg.namespaceURI,'use');
      const sunny = ['sun','fair','partly'].includes(condition[1]);
      const shades = sunny && Number.isFinite(uv) && uv >= 6;
      use.setAttribute('href','#wx-'+condition[1]+(shades ? '-shades' : ''));
      svg.append(use);
      cell.append(svg);
    }
    const caption = document.createElement('span');
    caption.textContent = condition?.[0] ?? 'Conditions unavailable';
    if (Number.isFinite(uv) && uv >= 0) {
      const peak = document.createElement('small');
      peak.className = 'forecast-uv';
      peak.textContent = 'Peak UV '+uv.toLocaleString('en-AU',{maximumFractionDigits:2});
      caption.append(peak);
    }
    cell.append(caption);
    const temperature = document.createElement('div');
    temperature.className = 'day-temp';
    const high = document.createElement('strong');
    high.className = 'temp-high';
    const highLabel = document.createElement('small');
    highLabel.textContent = 'High';
    high.append(highLabel,' '+fmt(d.temperature_2m_max[i],'°'));
    const low = document.createElement('span');
    low.className = 'temp-low';
    low.textContent = 'Low '+fmt(d.temperature_2m_min[i],'°');
    temperature.append(high,low);

    const metrics = document.createElement('dl');
    metrics.className = 'day-metrics';
    const speed = d.wind_speed_10m_max?.[i];
    const direction = windDirection(d.wind_direction_10m_dominant?.[i]);
    const windFrom = speed === 0 ? 'Calm' : direction === '—' ? '' : 'From '+direction;
    const readings = [
      ['Rain',fmt(d.precipitation_probability_max[i],'%'),'',fmt(d.precipitation_sum[i],' mm')],
      ['Max wind',fmt(speed,''),'km/h',windFrom],
      ['Gusts',fmt(d.wind_gusts_10m_max?.[i],''),'km/h','']
    ];
    for (const [label,value,unit,note] of readings) {
      const group = document.createElement('div');
      const term = document.createElement('dt');
      term.textContent = label;
      const reading = document.createElement('dd');
      reading.textContent = value;
      if (unit && value !== '—') {
        const units = document.createElement('small');
        units.textContent = ' '+unit;
        reading.append(units);
      }
      if (note) {
        const detail = document.createElement('span');
        detail.textContent = note;
        reading.append(detail);
      }
      if (label==='Max wind') {
        const link=document.createElement('a');
        link.className='willyWind';
        link.href='https://www.willyweather.com.au/graphs.html?startDate='+day+'&graph=outlook:1,location:13472,series=order:0,id:sunrisesunset,type:forecast,series=order:1,id:wind,type:forecast';
        link.rel='noreferrer';
        link.setAttribute('aria-label','Max wind '+reading.textContent+' · Waranga on '+date.textContent+' · WillyWeather');
        link.innerHTML=windSymbol;
        link.append(...reading.childNodes);
        reading.append(link);
      }
      group.append(term,reading);
      metrics.append(group);
    }
    const lake = document.createElement('div');
    lake.className = 'lake-outlook';
    lake.dataset.index = i;
    lake.hidden = true;
    const notice=document.createElement('div');
    notice.className='wind-notice';
    notice.hidden=true;
    row.append(date, cell, temperature, metrics, notice, lake);
    rows.push(row);
  });
  list.replaceChildren(...rows);list.hidden=!rows.length;
  if (rows.length) {
    document.getElementById('stamp').textContent='Forecast retrieved '+time.format(new Date(data.retrieved))+' · Melbourne time';
  }
  markBans();
  updateLakeOutlook();
  if (hourlyForecast) displayHourly(hourlyForecast);
  return rows.length;
}
async function load() {
  let count = 0;
  try {
    const saved = await parkData('outlook');
    count = display(saved);
    if (count === 7 && hasWindForecast(saved.daily) && Date.now()-Date.parse(saved.retrieved)<6*3600_000) return;
  } catch {}
  try {
    const fresh = await json(outlookUrl);
    count = display({daily:fresh.daily,retrieved:new Date().toISOString()}) || count;
  } catch {}
  if (!count) document.getElementById('stamp').textContent='Forecast temporarily unavailable.';
}
const hourLabel=new Intl.DateTimeFormat('en-AU',{timeZone:zone,weekday:'short',hour:'numeric',timeZoneName:'short'});
const windowLabel=new Intl.DateTimeFormat('en-AU',{timeZone:zone,weekday:'short',hour:'numeric',minute:'2-digit'});
const clockLabel=new Intl.DateTimeFormat('en-AU',{timeZone:zone,hour:'numeric',minute:'2-digit'});
// Keep forecast numbers intact. Only the current hour's activity advice
// depends on the station, even when the model merged several hours.
let check, checkBucket;
async function refreshCheck() {
  const bucket=Math.floor(Date.now()/300000);
  if (bucket===checkBucket) return;
  checkBucket=bucket;
  const reading=await (localStation ? observed().then(rows=>rows.at(-1)) : parkData('activityCheck').catch(()=>null));
  if (bucket!==checkBucket) return;
  check=reading;
  if (hourlyForecast) displayHourly(hourlyForecast);
  else updateLakeOutlook();
}
function checkedWindows(bands,now) {
  const windows=bands.map(w=>({...w,sport:waterSport(w.speed)}));
  const first=windows[0];
  const limit=currentLimit(check,now);
  if (!first?.active || limit==='both' || (limit==='wake' && first.sport==='wake')) return {windows};
  const boundary=(Math.floor(now/3600)+1)*3600;
  if (first.end>boundary) {
    windows.splice(1,0,{...first,start:boundary,active:false});
    first.end=boundary;
  }
  if (limit==='wake') {
    first.sport='wake';
    return {windows};
  }
  windows.shift();
  return {windows,notice:limit==='hold'?'Wind too strong':'Wind check unavailable'};
}
function updateLakeOutlook() {
  if (!dailyForecast) return;
  const now = Math.floor(Date.now()/1000);
  const age = forecast => (now - Date.parse(forecast?.retrieved)/1000);
  const fresh = forecast => age(forecast) >= 0 && age(forecast) < 6*3600;
  const hours = fresh(hourlyForecast) ? windHours(hourlyForecast.hourly, now, 7*24) : [];
  for (const cell of document.querySelectorAll('#days .lake-outlook')) {
    const i = Number(cell.dataset.index);
    const outlook = fresh(dailyForecast) && dailyLakeOutlook(dailyForecast.daily.wind_speed_10m_max?.[i], sunlight[i], hours, now);
    const notice=cell.previousElementSibling;
    const guide=checkedWindows(outlook?.windows ?? [],now);
    const dailyOnly=outlook?.allDay && sunlight[i][0]<=now;
    notice.textContent=guide.notice ? 'Now · '+guide.notice : dailyOnly ? 'Hourly wind unavailable' : '';
    notice.hidden=!notice.textContent;
    cell.hidden=!outlook || dailyOnly || (!!outlook.windows && !guide.windows.length);
    if (cell.hidden) { cell.replaceChildren(); continue; }
    cell.dataset.kind = outlook.windows ? (guide.windows[0].sport==='both'?'ski':'wake') : outlook.kind;
    cell.classList.toggle('daylight',!!outlook.windows);
    if (outlook.windows) {
      const count=guide.windows.length;
      cell.style.setProperty('--windows',count);
      cell.classList.toggle('multi',count>1);
      cell.classList.toggle('crowded',count>2);
      cell.replaceChildren(...guide.windows.map(w=>{
        const row=document.createElement('div');
        const icon=skiMark(w.sport);
        const both=w.sport==='both';
        const times=document.createElement('small');
        const clock=t=>clockLabel.format(t*1000).replace(':00','').replace(/\s/g,'');
        const end=clock(w.end),start=w.active?'Now':clock(w.start);
        const sameHalf=start.slice(-2)===end.slice(-2);
        times.textContent=(sameHalf?start.slice(0,-2):start)+'–'+end;
        row.title=icon.alt+' · '+start+' – '+end+' · '+(both?'≤10':'>10–15')+' km/h';
        const band=document.createElement('div');
        band.className='wind-band';
        band.innerHTML=windSymbol;
        band.setAttribute('role','img');
        band.setAttribute('aria-label',both?'Wind up to 10 km/h':'Wind over 10 and up to 15 km/h');
        const unit=document.createElement('i');unit.textContent=' km/h';
        band.append(both?'≤10':'>10–15',unit);
        row.append(icon,times,band);
        return row;
      }));
    } else {
      const image=document.createElement('img');image.alt='';
      const ski=outlook.kind==='ski',wake=outlook.kind==='wake';
      image.src=ski?'./ski-wake.svg?v=wind15':wake?'./wake-only.svg?v=wind15':'./choppy-water.svg';
      cell.replaceChildren(image,document.createTextNode(ski?'Slalom + wakeboard · daily estimate':wake?'Wakeboard · daily estimate':'Chop possible at peak wind'));
    }
  }
}
function displayHourly(data) {
  const now=Math.floor(Date.now()/1000);
  const hours=windHours(data.hourly,now);
  if (!hours.some(h=>Number.isFinite(h.speed))) {
    if (data===hourlyForecast) {
      document.getElementById('wind-trend').hidden=true;
      document.getElementById('hourly-wind').replaceChildren();
      document.getElementById('wind-detail').hidden=true;
      document.getElementById('ski-window').textContent='Hourly wind forecast unavailable.';
    }
    return false;
  }
  const summary=document.getElementById('ski-window');
  hourlyForecast=data;
  updateLakeOutlook();
  drawWindTrend(hours,now);
  document.getElementById('wind-trend').hidden=false;
  const {windows,bands}=skiOutlook(hours,sunlight,now);
  const guide=checkedWindows(bands,now);
  const next=guide.windows[0];
  if (guide.notice) {
    summary.textContent='Now · '+guide.notice;
  } else if (next) {
    summary.replaceChildren(skiMark(next.sport),document.createTextNode((next.sport==='both'?' Slalom + wakeboard · ':' Wakeboarding · ')+
      windowLabel.format(next.start*1000)+' to '+clockLabel.format(next.end*1000)));
  } else {
    summary.textContent=sunlight.some(Boolean)
      ? 'No daylight wind at or below 15 km/h in this forecast.'
      : 'Water sports forecast needs local sunrise and sunset times.';
  }
  const rows=hours.map((h,i)=>{
    const row=document.createElement('tr');
    row.insertCell().textContent=hourLabel.format(h.time*1000);
    row.insertCell().textContent=h.speed===0?'—':windDirection(h.direction);
    const speed=row.insertCell();speed.textContent=fmt(h.speed,'');
    const period=windows[i];
    const active=period?.[0]===now;
    if (period && !(active && guide.notice)) {
      speed.append(skiMark(active ? next.sport : waterSport(h.speed)));
      if (period[0]>Math.max(h.time,now) || period[1]<h.time+3600) {
        const bounds=document.createElement('small');
        bounds.className='ski-bounds';
        bounds.textContent=clockLabel.format(period[0]*1000)+'–'+clockLabel.format(period[1]*1000);
        speed.append(bounds);
      }
    }
    row.insertCell().textContent=fmt(h.gust,'');
    return row;
  });
  document.getElementById('hourly-wind').replaceChildren(...rows);
  document.getElementById('wind-detail').hidden=false;
  document.getElementById('wind-stamp').textContent='Open-Meteo forecast retrieved '+time.format(new Date(data.retrieved))+'. Daylight wind guide. Slalom up to 10 km/h, wakeboarding up to 15 km/h. Current activity icons also require a recent wind and gust check. Check gusts and lake conditions before heading out.';
  return true;
}
async function loadHourly() {
  let shown=false;
  try {
    const saved=await parkData('windOutlook');
    shown=displayHourly(saved);
    if (shown && Date.now()-Date.parse(saved.retrieved)<6*3600_000) return;
  } catch {}
  try {
    const fresh=await json(hourlyWindUrl);
    shown=displayHourly({hourly:fresh.hourly,retrieved:new Date().toISOString()}) || shown;
  } catch {}
  if (!shown) document.getElementById('ski-window').textContent='Hourly wind forecast unavailable.';
}
refreshCheck();
load();
loadHourly();

// An open forecast must drop an expired window even without a reload.
let lastRefreshHour=Math.floor(Date.now()/3600000);
function updateDaylight() {
  refreshCheck();
  if (dailyForecast) display(dailyForecast);
  else if (hourlyForecast) displayHourly(hourlyForecast);
  const hour=Math.floor(Date.now()/3600000);
  if (hour!==lastRefreshHour) {
    lastRefreshHour=hour;
    load();loadHourly();
  }
}
function onMinute() {
  if (!document.hidden) updateDaylight();
  setTimeout(onMinute,60000-Date.now()%60000);
}
setTimeout(onMinute,60000-Date.now()%60000);
document.addEventListener('visibilitychange',()=>{if (!document.hidden) updateDaylight();});
window.addEventListener('pageshow',event=>{if(event.persisted) updateDaylight();});
