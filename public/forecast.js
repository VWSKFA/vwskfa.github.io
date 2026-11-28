import {parkData} from './park-data.js';
import {outlookUrl, usable, zone, hasWindForecast, windDirection, hourlyWindUrl, windHours, skiWind} from './forecast-source.js?v=basinwind1';

const conditions = new Map([
  [0,'Clear'],[1,'Mostly clear'],[2,'Partly cloudy'],[3,'Overcast'],
  [45,'Fog'],[48,'Rime fog'],[51,'Light drizzle'],[53,'Drizzle'],[55,'Heavy drizzle'],
  [56,'Freezing drizzle'],[57,'Freezing drizzle'],[61,'Light rain'],[63,'Rain'],[65,'Heavy rain'],
  [66,'Freezing rain'],[67,'Freezing rain'],[71,'Light snow'],[73,'Snow'],[75,'Heavy snow'],
  [77,'Snow grains'],[80,'Light showers'],[81,'Showers'],[82,'Heavy showers'],
  [85,'Snow showers'],[86,'Heavy snow showers'],[95,'Thunderstorms'],
  [96,'Thunderstorms with hail'],[99,'Thunderstorms with hail']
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
function skiMark() {
  const image=document.createElement('img');
  image.src='./ski-boat.svg';image.className='ski-mark';
  image.alt='Skiing: forecast wind below 10 km/h';
  return image;
}

function display(data) {
  const today = localDate.format(new Date());
  if (!usable(data.daily)) return 0;
  const list = document.getElementById('days');
  const rows = [];
  const d = data.daily;
  d.time.forEach((day,i) => {
    if (day < today) return;
    const row = document.createElement('li');
    const labels = [dates.format(new Date(day+'T12:00:00Z')),conditions.get(d.weather_code[i]) ?? 'Conditions unavailable',
      'Low '+fmt(d.temperature_2m_min[i],'°')+' / High '+fmt(d.temperature_2m_max[i],'°'),
      'Rain '+fmt(d.precipitation_probability_max[i],'%')+' · '+fmt(d.precipitation_sum[i],' mm')];
    labels.forEach((text,index) => {
      const cell = document.createElement(index ? 'span' : 'strong');
      cell.textContent=text;row.append(cell);
    });
    const wind = document.createElement('div');
    wind.className='wind-line';
    const speed = d.wind_speed_10m_max?.[i], gust = d.wind_gusts_10m_max?.[i];
    const direction = windDirection(d.wind_direction_10m_dominant?.[i]);
    const summary = document.createElement('b');
    summary.textContent = speed===0 ? 'Wind calm' : direction==='—' ? 'Wind' : 'Wind from '+direction;
    if (skiWind(speed)) wind.append(skiMark());
    wind.append(summary);
    for (const text of ['Max '+fmt(speed,' km/h'), 'Gusts '+fmt(gust,' km/h')]) {
      const span = document.createElement('span');
      span.textContent=text;
      wind.append(span);
    }
    row.append(wind);
    rows.push(row);
  });
  if (rows.length) {
    list.replaceChildren(...rows);list.hidden=false;
    document.getElementById('stamp').textContent='Forecast retrieved '+time.format(new Date(data.retrieved))+' · Melbourne time';
  }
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
load();

const hourLabel=new Intl.DateTimeFormat('en-AU',{timeZone:zone,weekday:'short',hour:'numeric',timeZoneName:'short'});
function displayHourly(data) {
  const hours=windHours(data.hourly,Date.now()/1000);
  if (!hours.some(h=>Number.isFinite(h.speed))) return false;
  const summary=document.getElementById('ski-window');
  const first=hours.findIndex(h=>skiWind(h.speed));
  if (first>=0) {
    let last=first;
    while(last+1<hours.length && hours[last+1].time===hours[last].time+3600 && skiWind(hours[last+1].speed)) last++;
    summary.replaceChildren(skiMark(),document.createTextNode(' Wind below 10 km/h · '+
      hourLabel.format(hours[first].time*1000)+' to '+hourLabel.format((hours[last].time+3600)*1000)));
  } else {
    summary.textContent=hours.length===24 && hours.every(h=>Number.isFinite(h.speed))
      ? 'No hours forecast below 10 km/h.' : 'No wind below 10 km/h in the available hours.';
  }
  const rows=hours.map(h=>{
    const row=document.createElement('tr');
    row.insertCell().textContent=hourLabel.format(h.time*1000);
    row.insertCell().textContent=h.speed===0?'—':windDirection(h.direction);
    const speed=row.insertCell();speed.textContent=fmt(h.speed,'');
    if (skiWind(h.speed)) speed.append(skiMark());
    row.insertCell().textContent=fmt(h.gust,'');
    return row;
  });
  document.getElementById('hourly-wind').replaceChildren(...rows);
  document.getElementById('wind-detail').hidden=false;
  document.getElementById('wind-stamp').textContent='Open-Meteo forecast retrieved '+time.format(new Date(data.retrieved))+'. Boat and skier mark hours with wind below 10 km/h. Gusts can be higher.';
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
loadHourly();
