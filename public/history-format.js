const local = new Intl.DateTimeFormat('en-GB', {timeZone:'Australia/Melbourne',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export const weatherFields = ['temperature_2m','relative_humidity_2m','pressure_msl','wind_speed_10m','uv_index','weather_code'];
export function parts(t) {
  const p = Object.fromEntries(local.formatToParts(t*1000).map(x=>[x.type,x.value]));
  return {date:p.year+'-'+p.month+'-'+p.day, clock:p.hour+':'+p.minute};
}
export function shift(date, days) {
  const t = Date.parse(date+'T12:00:00Z') + days*86400000;
  return new Date(t).toISOString().slice(0,10);
}
// A 09:00 observation closes the day bearing that date.
export function endingDay(t) {
  const {date,clock}=parts(t);
  return clock > '09:00' ? shift(date,1) : date;
}
export function summary(rows) {
  const closing = rows.find(([t])=>parts(t).clock==='09:00');
  const rain = closing?.[8] ?? null;
  const wet = rows.some(row=>Number.isFinite(row[8]) && row[8]>0);
  const daylight = rows.filter(([t])=>{const h=parts(t).clock;return h>='10:00' && h<='16:00';});
  const sky = daylight.map(r=>r[6]).filter(Number.isFinite);
  const icon = wet ? '🌧' : rain===0 && sky.length>=4 ? (sky.filter(v=>v<=1).length>sky.length/2?'☀️':'☁️') : '';
  return {rain,icon};
}
