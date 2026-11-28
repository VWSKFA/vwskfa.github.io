import {parkData} from './park-data.js';
const zone = 'Australia/Melbourne';
const displayDate = new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:zone});
async function showWater() {
  const detail=document.getElementById('lake-reading');
  if (!detail) return;
  try {
    const {reading:r}=await parkData('lake');
    if(!Number.isFinite(r?.celsius)||!Number.isFinite(Date.parse(r.time)))throw Error();
    const day=displayDate.format(new Date(r.time));
    detail.textContent=r.celsius+'°C · '+day+' at '+new Intl.DateTimeFormat('en-AU',{hour:'numeric',minute:'2-digit',timeZone:zone}).format(new Date(r.time))+' local time';
  } catch {
    detail.textContent='No verified clear-water observation available.';
  }
}
showWater();

const shortTime = new Intl.DateTimeFormat('en-AU',{timeZone:zone,hour:'numeric',minute:'2-digit'});
async function showWeir() {
  const summary = document.getElementById('lake-summary');
  const detail = document.getElementById('weir-reading');
  try {
    const reading = await parkData('weirTemperature');
    const time = Date.parse(reading.time);
    if (!Number.isFinite(reading.celsius) || !Number.isFinite(time)) throw Error();
    const stale = Date.now()-time > 6*3600_000;
    const temp = reading.celsius.toFixed(1)+'°C';
    const day = displayDate.format(time);
    const hour = shortTime.format(time);
    if (summary) {
      const stamp = day === displayDate.format(Date.now()) ? hour : day;
      summary.textContent = 'Upstream · Goulburn Weir '+temp+' · '+stamp+(stale?' (last known)':'');
    }
    if (detail) detail.textContent = temp+' · '+day+' at '+hour+' Melbourne time'+(stale?' · Last known reading':'');
  } catch {
    if (summary) summary.textContent = 'Goulburn Weir temperature unavailable';
    if (detail) detail.textContent = 'Upstream reading unavailable.';
  }
}
showWeir();
setInterval(() => { if (!document.hidden) showWeir(); }, 300_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) showWeir(); });
