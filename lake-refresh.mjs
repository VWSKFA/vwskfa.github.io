import {readFile,writeFile} from 'node:fs/promises';
import {findSurface} from './lib/lake-surface.mjs';
const filename='public/data/lake-surface.json';
let state=JSON.parse(await readFile(filename,'utf8'));
const base=process.env.PAGES_URL;
if(base) {
  const url=new URL('data/lake-surface.json',base.replace(/\/?$/,'/'));
  if(url.protocol!=='https:' || !url.hostname.endsWith('.github.io')) throw Error('Unexpected Pages origin');
  try {
    const r=await fetch(url,{signal:AbortSignal.timeout(5000)});
    if(r.ok) {
      const deployed=await r.json();
      if(Date.parse(deployed.checked)> (Date.parse(state.checked)||0)) state=deployed;
    }
  } catch { /* The committed reading also includes its original observation time. */ }
}
if(!(Date.now()-Date.parse(state.checked)<12*3600_000)) {
  try {
    const reading=await findSurface(state.reading);
    state={reading,checked:new Date().toISOString()};
  } catch(error) { console.warn('Lake surface update unavailable:',error.message); }
}
await writeFile(filename,JSON.stringify(state)+'\n');
