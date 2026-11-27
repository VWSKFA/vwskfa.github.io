import {parkData} from './park-data.js';
import {outlookUrl, usable, zone} from './forecast-source.js';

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
    if (count === 7 && Date.now()-Date.parse(saved.retrieved)<6*3600_000) return;
  } catch {}
  try {
    const fresh = await json(outlookUrl);
    count = display({daily:fresh.daily,retrieved:new Date().toISOString()}) || count;
  } catch {}
  if (!count) document.getElementById('stamp').textContent='Forecast temporarily unavailable.';
}
load();
