// Bureau of Meteorology Water Data Online, Waranga Basin (sp-o11534).
// Published series: total storage volume (ML) and storage elevation (m AHD).
const definitions = [
  {id:'374732010', key:'capacityDaily', label:'Daily basin capacity', unit:'%'},
  {id:'374002010', key:'levelDaily', label:'Daily water level', unit:' m AHD'}
];
export const dailyUrl = 'https://www.bom.gov.au/waterdata/services?' + new URLSearchParams({
  service:'kisters', type:'queryServices', request:'getTimeseriesValues', datasource:'0',
  ts_id:definitions.map(series=>series.id).join(','), period:'P90D', format:'json',
  returnfields:'Timestamp,Value,Quality Code'
});
const dayMs = 86400000;
const dateLabel = new Intl.DateTimeFormat('en-AU', {
  timeZone:'UTC', day:'numeric', month:'short', year:'numeric'
});
const fullCapacityMl = 432360; // GMW's published Waranga Basin storage capacity.

export function storageTrends(payload, saved = false) {
  const result = new Map();
  for (const def of definitions) {
    const source = payload.find(row=>String(row.ts_id) === def.id);
    if (source?.columns !== 'Timestamp,Value,Quality Code' || !Array.isArray(source.data)) continue;
    const days = new Map();
    for (const [timestamp, value, quality] of source.data) {
      // A daily mean is labelled by the source's local calendar date.
      const date = /^(\d{4}-\d{2}-\d{2})T/.exec(timestamp)?.[1];
      if (!date || !Number.isFinite(value) || ![10,90,110,140].includes(quality)) continue;
      const day = Date.parse(date+'T00:00:00Z');
      if (Number.isFinite(day)) days.set(day, def.key==='capacityDaily' ? value*100/fullCapacityMl : value);
    }
    if (!days.size) continue;
    const last = Math.max(...days.keys());
    const first = Math.max(Math.min(...days.keys()), last - 89*dayMs);
    const values = [];
    for (let day=first; day<=last; day+=dayMs) {
      values.push([dateLabel.format(day), days.get(day) ?? null]);
    }
    const sourceName = saved ? 'Saved Bureau of Meteorology data' : 'Bureau of Meteorology';
    const period = sourceName+' · Daily means through '+dateLabel.format(last)+
      (def.key==='capacityDaily' ? '. Calculated from volume using GMW’s 432,360 ML capacity.' : '. Elevation above Australian Height Datum.');
    result.set(def.key, {label:def.label, unit:def.unit, period, values, daily:true});
  }
  return result;
}

// The park stores GMW's report for its own calendar date, even when the report
// arrives later. Keep a missing day empty so drawing and scrubbing show a gap.
export function parkStorageTrends(history, report) {
  const reports=new Map();
  for(const [date,row] of Object.entries(history ?? {})){
    const day=Date.parse(date+'T00:00:00Z');
    if(Number.isFinite(day) && new Date(day).toISOString().slice(0,10)===date && row)
      reports.set(day,row);
  }
  // Older published files have a dated report but no archive yet.
  const last=Date.parse(report?.date+' 00:00:00 GMT');
  if(!Number.isFinite(last))return [];
  reports.set(last,report);
  const first=Math.max(Math.min(...reports.keys()),last-89*dayMs);
  return [
    ['parkCapacity','Daily basin capacity','pct','%'],
    ['parkLevel','Daily water level','level',' m AHD']
  ].map(([key,label,field,unit])=>{
    const values=[];
    for(let day=first;day<=last;day+=dayMs){
      const value=reports.get(day)?.[field];
      values.push([dateLabel.format(day),Number.isFinite(value)?value:null]);
    }
    return [key,{label,unit,values,daily:true,period:'Park records of GMW daily storage reports.'}];
  });
}

// These are the head gauge's own daily values, reported separately from
// the storage operator's headline report and the Bureau's daily means.
export function headGaugeTrends(week) {
  if (!Array.isArray(week) || week.length!==7) return [];
  return [
    ['gaugeCapacity','Basin capacity · last 7 days',2,'%'],
    ['gaugeLevel','Water level · last 7 days',1,' m AHD']
  ].map(([key,label,column,unit])=>[key,{
    label,unit,daily:true,week:true,
    period:'GMW · Waranga Basin Head Gauge, station 405260.',
    values:week.map(row=>[dateLabel.format(Date.parse(row[0])),row[column]])
  }]);
}
