// The Bureau's Tatura observation series is a cumulative gauge reading since 9 am.
export const gaugeFeed = 'https://reg.bom.gov.au/fwo/IDV60801/IDV60801.95836.json';
export function gaugeHistory(payload, allDays = false) {
  const rows = payload?.observations?.data || [];
  const times = new Map();
  for (const row of rows) {
    if (row.wmo !== 95836 || row.name !== 'Tatura') continue;
    const date = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(row.aifstime_utc);
    const local = /^(\d{8})(\d{6})$/.exec(row.local_date_time_full);
    if (!date || !local) continue;
    const t = Date.UTC(+date[1], +date[2]-1, +date[3], +date[4], +date[5], +date[6])/1000;
    const value = /^\d+(?:\.\d+)?$/.test(String(row.rain_trace)) ? Number(row.rain_trace) : null;
    times.set(t,{t,day:local[1],clock:local[2],mm:value});
  }
  const readings=[...times.values()].sort((a,b)=>a.t-b.t);
  const last=readings.at(-1);
  if (!last) throw Error('Tatura gauge unavailable');
  // The observation at 09:00 closes the previous rainfall day.
  const y=+last.day.slice(0,4), m=+last.day.slice(4,6), d=+last.day.slice(6);
  const startDay=new Date(Date.UTC(y,m-1,d-(last.clock<='090000'?1:0))).toISOString().slice(0,10).replaceAll('-','');
  const observations=allDays ? readings : readings.filter(r=>r.day+r.clock>startDay+'090000');
  return {station:'Tatura',readings:observations.map(({t,mm})=>[t,mm])};
}
