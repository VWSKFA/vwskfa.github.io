import {parkData} from './park-data.js';
import {parts,endingDay,shift,summary} from './history-format.js';
const el=id=>document.getElementById(id);
const dateLabel=(day,options)=>new Date(day+'T12:00:00Z').toLocaleDateString('en-AU',{timeZone:'UTC',...options});
const units=['',' °C','%',' hPa',' km/h','','',' mm'];
const cache=new Map();
let recent=[],hourlyRows=[];
let months=[],month='',days=[],selected='',rows=[],request=0;
const now=()=>Date.now()/1000;
const number=v=>v.toLocaleString('en-AU',{maximumFractionDigits:2});
async function monthData(m){
  if(!cache.has(m)){
    const base=location.hostname==='vwskfa.github.io'?'https://raw.githubusercontent.com/VWSKFA/park-observations/main/':'./';
    const response=await fetch(base+'history/'+m+'.json?v='+Math.floor(now()/300),{cache:'no-cache',signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw Error();
    const entries=await response.json(), groups=new Map();
    for(const row of entries){
      const day=endingDay(row[0]);
      if(!groups.has(day))groups.set(day,[]);
      groups.get(day).push(row);
    }
    cache.set(m,groups);
  }
  return cache.get(m);
}
async function showMonth(m,which,detail=false){
  const id=++request;
  try{
    const groups=await monthData(m);
    if(id!==request)return;
    month=m;days=[...groups.keys()].sort();
    const lastComplete=days.filter(d=>d<endingDay(now()) || (d===endingDay(now()) && parts(now()).clock==='09:00')).at(-1);
    selected=which==='first'?days[0]:which==='last'?days.at(-1):which&&groups.has(which)?which:lastComplete||days.at(-1);
    if(!selected)throw Error();
    el('status').textContent='';
    render(groups);
    document.body.classList.toggle('view-day',detail);
  }catch{if(id===request)el('status').textContent='History could not be loaded. Refresh to retry.';}
}
function render(groups){
  const start=month+'-01', mi=months.indexOf(month);
  el('month').textContent=dateLabel(start,{month:'long',year:'numeric'});
  el('prev-month').disabled=mi===0;el('next-month').disabled=mi===months.length-1;
  const buttons=[];
  const end=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate();
  for(let n=1;n<=end;n++){
    const d=month+'-'+String(n).padStart(2,'0'), b=document.createElement('button');
    b.textContent=n;b.disabled=!groups.has(d);
    if(n===1)b.style.gridColumnStart=(new Date(start+'T12:00Z').getUTCDay()+6)%7+1;
    if(d===selected)b.setAttribute('aria-current','date');
    if(!b.disabled){
      const {rain,icon}=summary(groups.get(d));
      b.setAttribute('aria-label',dateLabel(d,{month:'long',day:'numeric'})+(rain!=null?', '+rain+' millimetres of rain':''));
      if(icon){const badge=document.createElement('small');badge.textContent=icon;b.append(badge);}
      b.onclick=()=>showMonth(month,d,true);
    }
    buttons.push(b);
  }
  el('dates').replaceChildren(...buttons);
  rows=groups.get(selected);
  el('day').textContent=dateLabel(selected,{weekday:'short',day:'numeric',month:'short'});
  el('period').textContent='9 am '+dateLabel(shift(selected,-1),{day:'numeric',month:'short'})+' – 9 am '+dateLabel(selected,{day:'numeric',month:'short'})+' · Melbourne';
  const {rain}=summary(rows);
  const inProgress=selected===endingDay(now()) && parts(now()).clock!=='09:00';
  const latest=rows.filter(r=>Number.isFinite(r[8])).at(-1);
  el('total').textContent=rain!=null?'Tatura rainfall · '+number(rain)+' mm':inProgress&&latest?'Rain so far · '+number(latest[8])+' mm at '+parts(latest[0]).clock:'Closing rainfall reading unavailable';
  el('prev-day').disabled=mi===0&&selected===days[0];
  el('next-day').disabled=mi===months.length-1&&selected===days.at(-1);
  el('details').hidden=false;
  // Preserve gaps, including skipped hours on a disconnected station.
  const first=rows[0][0], last=rows.at(-1)[0], byTime=new Map(rows.map(r=>[r[0],r]));
  rows=[];
  for(let t=first;t<=last;t+=3600)rows.push(byTime.get(t)||[t]);
  hourlyRows=rows;
  el('detail-mode').checked=false;
  selectSeries();
}
function selectSeries(){
  const field=Number(el('field').value);
  const ticks=recent.filter(r=>endingDay(r[0])===selected && Number.isFinite(r[field]));
  const available=field<=5 && ticks.length>0;
  el('detail-option').hidden=!available;
  rows=available && el('detail-mode').checked?ticks:hourlyRows;
  el('cursor').max=Math.max(0,rows.length-1);el('cursor').value=rows.length-1;
  draw();
}
function draw(){
  if(!rows.length)return;
  const canvas=el('chart'),width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height)return;
  const scale=devicePixelRatio||1;
  canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
  const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
  const field=Number(el('field').value),values=rows.map(r=>r[field]),valid=values.filter(Number.isFinite);
  const min=field===7?0:Math.min(...valid),max=Math.max(...valid);
  const x=i=>8+(width-16)*(rows[i][0]-rows[0][0])/Math.max(1,rows.at(-1)[0]-rows[0][0]);
  const y=v=>max===min?(field===7?height-8:height/2):height-8-(height-16)*(v-min)/(max-min);
  ctx.strokeStyle='#166f9d';ctx.fillStyle='#368ab6';ctx.lineWidth=2;ctx.beginPath();let connected=false;
  values.forEach((v,i)=>{
    if(!Number.isFinite(v)){connected=false;return;}
    if(field===7){ctx.fillRect(x(i)-2,y(v),4,Math.max(1,height-7-y(v)));return;}
    if(connected)ctx.lineTo(x(i),y(v));else ctx.moveTo(x(i),y(v));
    ctx.fillRect(x(i)-1,y(v)-1,2,2);connected=true;
  });
  ctx.stroke();
  const i=Number(el('cursor').value);ctx.strokeStyle='#7594a8';ctx.beginPath();ctx.moveTo(x(i),0);ctx.lineTo(x(i),height);ctx.stroke();
  const value=values[i],p=parts(rows[i][0]);
  el('value').textContent=dateLabel(p.date,{day:'numeric',month:'short'})+' '+p.clock+' · '+(Number.isFinite(value)?number(value)+units[field]:'No reading');
  el('source').textContent=field===7?'Tatura gauge · rain in the hour ending at the selected time':rows!==hourlyRows?'Rushworth · saved Open-Meteo updates, at source timestamps':'Rushworth · Open-Meteo hourly model estimates';
}
function step(offset){
  const d=days[days.indexOf(selected)+offset],m=months[months.indexOf(month)+offset];
  if(d)showMonth(month,d,true);else if(m)showMonth(m,offset<0?'last':'first',true);
}
el('next-month').onclick=()=>showMonth(months[months.indexOf(month)+1]);
el('prev-month').onclick=()=>showMonth(months[months.indexOf(month)-1]);
el('next-day').onclick=()=>step(1);el('prev-day').onclick=()=>step(-1);
el('pick').onclick=()=>document.body.classList.remove('view-day');
el('field').onchange=el('detail-mode').onchange=selectSeries;el('cursor').oninput=draw;
const chart=el('chart');
function scrub(e){const rect=chart.getBoundingClientRect();if(!rows.length)return;
 const t=rows[0][0]+(rows.at(-1)[0]-rows[0][0])*(e.clientX-rect.left-8)/Math.max(1,rect.width-16);
 el('cursor').value=rows.reduce((best,r,i)=>Math.abs(r[0]-t)<Math.abs(rows[best][0]-t)?i:best,0);draw();}
chart.onpointerdown=e=>{chart.setPointerCapture(e.pointerId);scrub(e);};
chart.onpointermove=e=>{if(chart.hasPointerCapture(e.pointerId))scrub(e);};
new ResizeObserver(draw).observe(chart);
try{recent=await parkData('recentWeather').catch(()=>[]);months=(await parkData('historyMonths')).filter(m=>/^\d{4}-\d\d$/.test(m)).sort();if(!months.length)throw Error();await showMonth(months.at(-1));}
catch{el('status').textContent='No weather archive available yet.';}
