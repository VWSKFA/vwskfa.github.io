const zone = 'Australia/Melbourne';
const displayDate = new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:zone});
async function showWater() {
  const summary=document.getElementById('lake-summary');
  const detail=document.getElementById('lake-reading');
  try {
    const res=await fetch('./data/lake-surface.json',{cache:'no-cache'});
    if(!res.ok) throw Error();
    const {reading:r}=await res.json();
    if(!Number.isFinite(r?.celsius)||!Number.isFinite(Date.parse(r.time)))throw Error();
    const day=displayDate.format(new Date(r.time));
    if(summary) summary.textContent='Lake surface '+r.celsius+'°C ('+day+')';
    if(detail) detail.textContent=r.celsius+'°C · '+day+' at '+new Intl.DateTimeFormat('en-AU',{hour:'numeric',minute:'2-digit',timeZone:zone}).format(new Date(r.time))+' local time';
  } catch {
    if(detail) detail.textContent='No verified clear-water observation available.';
  }
}
showWater();
