import {zone} from './forecast-source.js?v=wind15';

const chart=document.getElementById('wind-chart');
const readout=document.getElementById('wind-reading');
const dayHour=new Intl.DateTimeFormat('en-AU',{timeZone:zone,weekday:'short',hour:'numeric'});
const hourLabel=new Intl.DateTimeFormat('en-AU',{timeZone:zone,weekday:'short',hour:'numeric',timeZoneName:'short'});
const left=22, right=350, top=12, bottom=94, hour=3600;
const x=index=>left+(right-left)*index/23;
let selectedTime;

function element(name,attributes,text) {
  const node=document.createElementNS('http://www.w3.org/2000/svg',name);
  for (const [key,value] of Object.entries(attributes)) node.setAttribute(key,value);
  if (text!==undefined) node.textContent=text;
  return node;
}

export function drawWindTrend(hours,now) {
  const start=Math.floor(now/hour)*hour;
  const byTime=new Map(hours.map(row=>[row.time,row]));
  const values=hours.flatMap(row=>[row.speed,row.gust]).filter(Number.isFinite);
  const ceiling=Math.max(20,Math.ceil(Math.max(...values)/10)*10);
  const y=value=>bottom-(bottom-top)*value/ceiling;
  const fragment=document.createDocumentFragment();
  for (const value of new Set([0,ceiling/2,ceiling,10,15])) {
    fragment.append(element('line',{x1:left,x2:right,y1:y(value),y2:y(value),class:value===10?'threshold':value===15?'threshold wake':'grid'}));
    fragment.append(element('text',{x:left-4,y:y(value)+3,'text-anchor':'end'},value));
  }
  for (const i of [0,8,16,23]) {
    const anchor=i===0?'start':i===23?'end':'middle';
    fragment.append(element('text',{x:x(i),y:112,'text-anchor':anchor},dayHour.format((start+i*hour)*1000).replace(',','')));
  }
  for (const field of ['gust','speed']) {
    let path='',connected=false;
    for (let i=0;i<24;i++) {
      const value=byTime.get(start+i*hour)?.[field];
      if (!Number.isFinite(value)) {connected=false;continue;}
      path+=(connected?' L':' M')+x(i)+' '+y(value);
      connected=true;
      fragment.append(element('circle',{cx:x(i),cy:y(value),r:1.6,class:field}));
    }
    fragment.append(element('path',{d:path.trim(),class:field}));
  }
  const cursor=element('line',{class:'cursor',y1:top,y2:bottom});
  fragment.append(cursor);
  chart.replaceChildren(fragment);

  function select(index) {
    const i=Math.max(0,Math.min(23,index));
    selectedTime=start+i*hour;
    const row=byTime.get(selectedTime);
    const speed=v=>Number.isFinite(v)?v+' km/h':'unavailable';
    const label=hourLabel.format(selectedTime*1000)+' · Wind '+speed(row?.speed)+' · Gusts '+speed(row?.gust);
    readout.textContent=label;
    chart.setAttribute('aria-valuenow',i+1);
    chart.setAttribute('aria-valuetext',label);
    cursor.setAttribute('x1',x(i));cursor.setAttribute('x2',x(i));
  }
  function track(event) {
    const bounds=chart.getBoundingClientRect();
    const pos=(event.clientX-bounds.left)/bounds.width*360;
    select(Math.round(23*(pos-left)/(right-left)));
  }
  chart.onpointerdown=event=>{
    if (!event.isPrimary||event.button!==0) return;
    chart.setPointerCapture(event.pointerId);
    track(event);
  };
  chart.onpointermove=event=>{
    if (event.isPrimary && (event.pointerType==='mouse'||chart.hasPointerCapture(event.pointerId))) track(event);
  };
  chart.onkeydown=event=>{
    const i=(selectedTime-start)/hour;
    const keys={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:23};
    if (Object.hasOwn(keys,event.key)) {event.preventDefault();select(keys[event.key]);}
  };
  select(selectedTime===undefined?0:(selectedTime-start)/hour);
}
