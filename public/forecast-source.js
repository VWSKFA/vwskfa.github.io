export const zone = 'Australia/Melbourne';
export const fields = ['weather_code', 'temperature_2m_min', 'temperature_2m_max', 'precipitation_probability_max', 'precipitation_sum'];
const windFields = ['wind_speed_10m_max','wind_gusts_10m_max','wind_direction_10m_dominant'];
const compass = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];

export function windDirection(degrees) {
  if (!Number.isFinite(degrees) || degrees<0 || degrees>360) return '—';
  return compass[Math.round(degrees/22.5) % compass.length];
}

export function hasWindForecast(daily) {
  return windFields.every(field=>Array.isArray(daily?.[field]) &&
    daily[field].length===7 && daily[field].some(Number.isFinite));
}

export const outlookUrl = new URL('https://api.open-meteo.com/v1/forecast');
outlookUrl.search = new URLSearchParams({
  latitude: '-36.555', longitude: '145.100', timezone: zone,
  daily: [...fields, ...windFields, 'sunrise', 'sunset', 'uv_index_max'].join(','), wind_speed_unit: 'kmh', forecast_days: '7'
});
export function usable(daily) {
  return Array.isArray(daily?.time) && daily.time.length === 7 &&
    daily.time.every(day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)) &&
    ['sunrise','sunset'].every(key => Array.isArray(daily[key]) && daily[key].length === 7 &&
      daily[key].every((value,i) => typeof value === 'string' && value.startsWith(daily.time[i]+'T') && Number.isFinite(Date.parse(value+'Z')))) &&
    fields.every(key => Array.isArray(daily[key]) && daily[key].length === 7) &&
    daily.temperature_2m_max.some(Number.isFinite);
}

export const hourlyWindUrl = new URL(outlookUrl);
hourlyWindUrl.searchParams.delete('daily');
hourlyWindUrl.searchParams.set('hourly','wind_speed_10m,wind_gusts_10m,wind_direction_10m');
hourlyWindUrl.searchParams.set('timeformat','unixtime');

export function waterSport(speed) {
  if (!Number.isFinite(speed) || speed < 0 || speed > 15) return null;
  return speed <= 10 ? 'both' : 'wake';
}

export function skiWind(speed) {
  return waterSport(speed) !== null;
}

// Keep the interactive chart at 24 hours. The cards use the full model week.
export function windHours(hourly, now, count=24) {
  const start = Math.floor(now/3600)*3600;
  if (!Array.isArray(hourly?.time)) return [];
  return hourly.time.flatMap((time,i)=>{
    if (!Number.isFinite(time) || time<start || time>=start+count*3600) return [];
    return [{time,speed:hourly.wind_speed_10m?.[i] ?? null,gust:hourly.wind_gusts_10m?.[i] ?? null,
      direction:hourly.wind_direction_10m?.[i] ?? null}];
  });
}

const melbourneClock = new Intl.DateTimeFormat('sv-SE',{
  timeZone:zone, year:'numeric',month:'2-digit',day:'2-digit',
  hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
});

function solarTime(value,day) {
  if (typeof value!=='string' || !value.startsWith(day+'T')) return NaN;
  const wall = Date.parse(value+'Z');
  if (!Number.isFinite(wall)) return NaN;
  // Use the difference between UTC and Melbourne clocks at this date.
  const local = Date.parse(melbourneClock.format(wall).replace(' ','T')+'Z');
  const instant = wall-(local-wall);
  return melbourneClock.format(instant).replace(' ','T').slice(0,16)===value ? instant/1000 : NaN;
}

export function daylightPeriods(daily) {
  return (daily?.time ?? []).map((day,i)=>{
    const rise=solarTime(daily.sunrise?.[i],day), set=solarTime(daily.sunset?.[i],day);
    return rise<set ? [rise,set] : null;
  });
}

export function skiPeriod(speed,start,end,sun) {
  if (!skiWind(speed) || !sun) return null;
  const from=Math.max(start,sun[0]), to=Math.min(end,sun[1]);
  return from<to ? [from,to] : null;
}

export function skiOutlook(hours,sunlight,now) {
  const windows=hours.map(h=>{
    const end=h.time+3600;
    const sun=sunlight.find(period=>period && period[0]<end && period[1]>h.time);
    return skiPeriod(h.speed,Math.max(h.time,now),end,sun);
  });
  // Keep separate windows when the activity changes, daylight ends, or
  // an hour is missing. Preserve the hourly array for the 24-hour table.
  const bands=[];
  for (const [i,period] of windows.entries()) {
    if (!period) continue;
    const [start,end]=period;
    const {speed,gust}=hours[i],last=bands.at(-1);
    if (last && last.end===start && waterSport(last.speed)===waterSport(speed)) last.end=end;
    else bands.push({start,end,active:start===now,speed,gust});
  }
  return {windows,window:bands[0]??null,bands};
}

// Clip to this Melbourne day's daylight before considering its daily peak.
// A peak outside daylight must not mask skiing or wakeboarding.
export function dailyLakeOutlook(maxWind, sun, hours, now) {
  if (!sun || now >= sun[1]) return null;
  const relevant=hours.filter(h=>h.time<sun[1] && h.time+3600>Math.max(now,sun[0]));
  const {window,bands}=skiOutlook(relevant,[sun],now);
  if (window) return {kind:waterSport(window.speed)==='both'?'ski':'wake',window,windows:bands};
  // Only a daily summary is possible if the hourly forecast is unavailable.
  // Never fill gaps between actual observations or invent start/end times.
  if (!relevant.length && skiWind(maxWind)) return {kind:waterSport(maxWind)==='both'?'ski':'wake',allDay:true};
  return Number.isFinite(maxWind) && maxWind > 15 ? {kind:'chop'} : null;
}
