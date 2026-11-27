// Both dashboards use the observation file produced by the park hAP.
const published = 'https://raw.githubusercontent.com/VWSKFA/park-observations/main/conditions.json';
const url = location.hostname.toLowerCase() === 'vwskfa.github.io' ? published : './conditions.json';
let bucket, pending;
export async function parkData(key) {
  const interval = Math.floor(Date.now()/300000);
  if (!pending || interval !== bucket) {
    bucket = interval;
    pending = fetch(url+'?v='+interval,{cache:'no-cache',signal:AbortSignal.timeout(12000)})
      .then(r=>{if(!r.ok)throw Error('Park observations HTTP '+r.status);return r.json();})
      .catch(error=>{pending=undefined;throw error;});
  }
  const value=(await pending)[key];
  if(value==null) throw Error('Park observation unavailable: '+key);
  return value;
}
