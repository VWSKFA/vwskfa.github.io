const base = 'https://waterstatus.g-mwater.com.au/waterstatus/SSR/goulburn/storage/G405260A/';
export const gaugeStation = base + 'location_G405260A.shtml';
export const gaugeTable = base + 'location_daily_G405260A.shtml';
const dayMs = 86400000;

export function gaugeReportDate(html) {
  const match = /Time of Report:[\s\S]*?(\d{2})\/(\d{2})\/(\d{4})\s+\d{2}:\d{2}/i.exec(html);
  if (!match || !html.includes('405260 Waranga Basin Head Gauge')) throw Error('Missing head gauge report date');
  return match[3]+'-'+match[2]+'-'+match[1];
}

export function parseHeadGaugeWeek(html, reportDate) {
  if (!html.includes('405260 Waranga Basin Head Gauge') ||
      !/Observed Water Level[\s\S]*Calculated Volume[\s\S]*Percentage full/i.test(html))
    throw Error('Unexpected head gauge table');
  const end = Date.parse(reportDate+'T00:00:00Z');
  const validDates = new Map();
  for (let i=32; i>=0; i--) {
    const date = new Date(end-i*dayMs).toISOString().slice(0,10);
    validDates.set(date.slice(8)+'-'+date.slice(5,7), date);
  }
  const readings = new Map();
  const number = text => /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : null;
  for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row[1].matchAll(/<td\b[^>]*>([^<]*)<\/td>/gi)].map(m=>m[1].trim());
    if (cells.length!==4) continue;
    const [dateText,time] = cells[0].split(/\s+/);
    const date = validDates.get(dateText);
    const level = number(cells[1]), capacity = number(cells[3]);
    if (date && /^\d\d:\d\d$/.test(time) && (level!==null || capacity!==null))
      readings.set(date,[date,level,capacity]);
  }
  const last = [...readings.keys()].sort().at(-1);
  if (!last || end-Date.parse(last)>2*dayMs) throw Error('Missing recent daily head gauge readings');
  return Array.from({length:7}, (_,i)=>{
    const date = new Date(Date.parse(last)-(6-i)*dayMs).toISOString().slice(0,10);
    return readings.get(date) ?? [date,null,null];
  });
}
