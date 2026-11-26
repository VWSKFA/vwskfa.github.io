export const levels = 'https://www.g-mwater.com.au/storages/mobilestorages.asp?storage=WARANGA%20BASIN';
export const alerts = 'https://www.g-mwater.com.au/water-operations/bga';
export function parseLevels(html) {
  const plain = html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
  const date = plain.match(/Waranga Basin (\d{1,2} [A-Za-z]+ \d{4})/)?.[1];
  if (!date) throw Error('Missing Waranga Basin report');
  function value(label) {
    const match = plain.match(new RegExp('([-+]?[\\d,.]+)\\s*' + label + '\\b'));
    return match ? Number(match[1].replaceAll(',','')) : null;
  }
  const row = type => html.match(new RegExp('<tr class="'+type+'">([\\s\\S]*?)</tr>'))?.[1] || '';
  const months = [...row('month').matchAll(/<td[^>]*>\s*([A-Za-z]+)\s*<\/td>/g)].map(m=>m[1]);
  const numbers = [...row('data').matchAll(/<td[^>]*>\s*([\d.]+)%/g)].map(m=>Number(m[1]));
  return {date, pct:value('% Capacity'), level:value('mAHD Current level'), full:value('mAHD Full supply level'), volume:value('ML Current Volume'), last:value('% Full Same Time Last Year'), weekly:value('% Weekly Change'), months:months.length===numbers.length?months.map((m,i)=>[m,numbers[i]]):[]};
}
export function parseAlert(html) {
  return html.match(/<h4 class="location">Waranga Basin<\/h4>\s*<p class="statusTitle">([^<]+)<\/p>/)?.[1]?.trim() || null;
}
