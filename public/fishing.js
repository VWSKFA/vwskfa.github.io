const zone='Australia/Melbourne';
async function data(name) {
  const res=await fetch('./data/'+name+'.json',{cache:'no-cache'});
  if(!res.ok) throw Error('Feed unavailable');
  return res.json();
}
// Compare Melbourne wall-clock times. Both one-hour windows fall in daylight.
const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const label=new Intl.DateTimeFormat('en-AU',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
const time=new Intl.DateTimeFormat('en-AU',{timeZone:'UTC',hour:'numeric',minute:'2-digit'});
const hour=3600000;
function renderWindow(daily,now) {
  const current=Date.parse(clock.format(now).replace(' ','T')+'Z');
  const card=document.getElementById('window'), field=document.getElementById('when');
  card.classList.remove('active');
  for(let i=0;i<(daily?.time?.length||0);i++) {
    for(const [key,offset] of [['sunrise',0],['sunset',-hour]]) {
      const value=daily[key]?.[i];
      if(typeof value!=='string'||!value.startsWith(daily.time[i]+'T'))continue;
      const start=Date.parse(value+'Z')+offset, end=start+hour;
      if(!Number.isFinite(start)||current>=end)continue;
      const active=current>=start;
      card.classList.toggle('active',active);
      field.textContent=(active?'Suggested fishing hour now · ':'Next suggested hour · ')+label.format(start)+' – '+time.format(end);
      return;
    }
  }
  field.textContent='Sunrise and sunset times unavailable.';
}
async function refreshWindows() {
  try {const {daily}=await data('outlook');renderWindow(daily,new Date());}
  catch {renderWindow(null,new Date());}
}
async function refreshPressure() {
  const field=document.getElementById('pressure');
  try {
    const {hourly}=await data('weather');
    const now=Date.now()/1000;
    const i=hourly.time.findLastIndex(t=>t<=now);
    const end=hourly.time[i], j=hourly.time.indexOf(end-10800);
    const a=hourly.pressure_msl[j], b=hourly.pressure_msl[i];
    if(!Number.isFinite(a)||!Number.isFinite(b)||now-end>=3600)throw Error();
    const d=Math.round((b-a)*10)/10;
    field.textContent=(d===0?'Steady':(d>0?'Rose ':'Fell ')+Math.abs(d)+' hPa')+' over three hours to '+new Intl.DateTimeFormat('en-AU',{timeZone:zone,hour:'numeric',minute:'2-digit'}).format(end*1000)+' · model estimate';
  } catch {field.textContent='Recent pressure trend unavailable.';}
}
refreshWindows();refreshPressure();
setInterval(refreshWindows,60000);setInterval(refreshPressure,15*60000);
