const station = '405259';
const variable = '450.00'; // WMIS water temperature, °C
const query = {function:'get_latest_ts_values',version:'2',params:{
  site_list:station,datasource:'TELEM',trace_list:[{varfrom:variable,varto:variable}]
}};
export const weirTemperatureUrl = 'https://data.water.vic.gov.au/WMIS/cgi/webservice.exe?' +
  encodeURIComponent(JSON.stringify(query));

export function weirTemperature(payload) {
  const trace = payload?.return?.[station]?.[0];
  if (payload?.error_num !== 0 || trace?.error_num || trace?.varfrom !== variable || trace.varto !== variable) {
    throw Error('Goulburn Weir water-temperature feed unavailable');
  }
  const sample = trace.values?.[0];
  const parts = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(sample?.time);
  // The station supplies fixed UTC+10 timestamps, including during daylight saving.
  if (!parts) throw Error('Missing Goulburn Weir observation time');
  const [, year, month, day, hour, minute, second] = parts;
  const wallTime = year+'-'+month+'-'+day+'T'+hour+':'+minute+':'+second;
  const time = Date.parse(wallTime+'+10:00');
  if (!Number.isFinite(time) || new Date(time+36000000).toISOString().slice(0,19) !== wallTime) {
    throw Error('Invalid Goulburn Weir observation time');
  }
  const raw = sample.v;
  // WMIS codes 1–4 cover unedited, good-quality or telemetry readings.
  if ((typeof raw !== 'string' && typeof raw !== 'number') || String(raw).trim() === '' ||
      !Number.isFinite(Number(raw)) || ![1,2,3,4].includes(sample.q)) {
    throw Error('Missing or flagged Goulburn Weir temperature');
  }
  return {celsius:Number(raw),time:new Date(time).toISOString()};
}
