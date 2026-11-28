import {outlookUrl, usable, hasWindForecast} from './public/forecast-source.js';
import {readFile, writeFile} from 'node:fs/promises';
import {levels, alerts, parseLevels, parseAlert} from './lib/basin.mjs';
import {gaugeFeed, gaugeHistory} from './lib/rain.mjs';
import {dailyUrl, storageTrends} from './public/storage-history.js';

const forecast = new URL('https://api.open-meteo.com/v1/forecast');
forecast.search = new URLSearchParams({
  latitude: '-36.58669', longitude: '145.0175', timeformat: 'unixtime',
  past_days: '2', forecast_days: '2', timezone: 'Australia/Melbourne', daily: 'uv_index_max',
  hourly: 'temperature_2m,relative_humidity_2m,precipitation_probability,pressure_msl,wind_speed_10m,weather_code,uv_index',
  current: 'temperature_2m,relative_humidity_2m,pressure_msl,wind_speed_10m,weather_code,is_day,uv_index'
});
async function get(url, type) {
  const r = await fetch(url, {signal: AbortSignal.timeout(12000)});
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r[type]();
}
async function optional(source, read) {
  try { return await read(); }
  catch (error) { console.warn(source + ': ' + error.message); return null; }
}
async function previous(name, fallback) {
  const base = process.env.PAGES_URL;
  if (base) {
    const previousUrl = new URL('data/' + name + '.json', base.replace(/\/?$/, '/'));
    if (previousUrl.protocol !== 'https:' || !previousUrl.hostname.endsWith('.github.io')) throw Error('Unexpected public Pages origin');
    const saved = await optional(name + ' previous deployment', () => get(previousUrl, 'json'));
    if (saved) return saved;
  }
  return JSON.parse(await readFile(fallback, 'utf8'));
}
const [weather, rain, report, alert, daily] = await Promise.all([
  optional('Open-Meteo', async () => {
    const data = await get(forecast, 'json');
    if (!Number.isFinite(data.current?.time) || !data.hourly?.time?.length) throw Error('Empty forecast');
    return data;
  }),
  optional('BOM Tatura', async () => gaugeHistory(await get(gaugeFeed, 'json'))),
  optional('GMW storage', async () => parseLevels(await get(levels, 'text'))),
  optional('GMW algae', async () => parseAlert(await get(alerts, 'text'))),
  optional('BOM daily storage', async () => {
    const data = await get(dailyUrl, 'json');
    if (storageTrends(data).size !== 2) throw Error('Incomplete daily series');
    return data;
  })
]);
const savedBasin = report ? null : await previous('basin', 'snapshots/snapshot.json');
const basin = {report: report ?? savedBasin?.report ?? savedBasin, snapshot: !report, alert,
  checked: Math.floor(Date.now()/1000)};
const feeds = {
  weather: weather ?? {...await previous('weather', 'snapshots/weather-snapshot.json'), saved:true},
  rain: rain ?? {...await previous('rain', 'snapshots/rain-snapshot.json'), saved:true},
  basin
};
for (const [name, data] of Object.entries(feeds)) {
  await writeFile('public/data/' + name + '.json', JSON.stringify(data));
}
if (daily) await writeFile('public/storage-snapshot.json', JSON.stringify(daily));
console.log('Fresh sources:', {weather:!!weather, rain:!!rain, report:!!report, alert:!!alert, daily:!!daily});

const outlook = await optional('Waranga Basin seven-day forecast', async () => {
  const data = await get(outlookUrl, 'json');
  if (!usable(data.daily) || !hasWindForecast(data.daily)) throw Error('Incomplete daily forecast');
  return {daily:data.daily, retrieved:new Date().toISOString()};
});
if (outlook) {
  await writeFile('public/data/outlook.json', JSON.stringify(outlook));
} else if (process.env.PAGES_URL) {
  const last = await previous('outlook', 'public/data/outlook.json');
  const bundled = JSON.parse(await readFile('public/data/outlook.json','utf8'));
  if (usable(last.daily) && Date.parse(last.retrieved) > Date.parse(bundled.retrieved)) {
    await writeFile('public/data/outlook.json', JSON.stringify(last));
  }
}
