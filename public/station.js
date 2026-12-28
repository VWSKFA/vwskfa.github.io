// A local observation is independent of the Rushworth model and the lake outlook.
// Public clients get only the club activity check through the shared feed.
export const localStation=document.documentElement.hasAttribute('data-local-observations');
let request,bucket;
export function observed(){
 if(!localStation)return Promise.resolve([]);
 const next=Math.floor(Date.now()/300000);
 if(!request||bucket!==next){
  bucket=next;
  request=fetch('./station.json?v='+next,{cache:'no-store',signal:AbortSignal.timeout(8000)})
   .then(r=>{if(!r.ok)throw Error();return r.json()})
   .then(d=>Array.isArray(d.history)?d.history:[]).catch(()=>[]);
 }
 return request;
}
export function recent(t,now=Date.now()/1000){
 return Number.isFinite(t)&&t<=now&&now-t<=1200;
}
export function currentLimit(row,now){
 if(!recent(row?.time,now))return null;
 if(!localStation)return ['both','wake','hold'].includes(row.limit)?row.limit:null;
 const {wind_speed_10m:w,gust:g}=row;
 if(!Number.isFinite(w)||!Number.isFinite(g)||w<0||g<0)return null;
 const peak=Math.max(w,g);
 return peak>15?'hold':peak>10?'wake':'both';
}
