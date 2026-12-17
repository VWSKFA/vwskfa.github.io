// CFA's district forecast supplies four local dates. Do not interpret a rating,
// seasonal restrictions or a statewide narrative as a district declaration.
export const district = 'Northern Country';
const endpoint = 'https://www.cfa.vic.gov.au/api/cfa/tfbfdr/district';
export function forecastDates(today) {
  // Use UTC only for calendar arithmetic on an already Melbourne-local date.
  const start = Date.parse(today + 'T00:00:00Z');
  return Array.from({length:4}, (_,i) => new Date(start + i*86400000).toISOString().slice(0,10));
}
export function declaration(rows, date) {
  const [row] = Array.isArray(rows) ? rows : [];
  if (rows?.length !== 1 || row?.DistrictName !== district ||
      row.IssueDate !== date+'T00:00:00') throw Error('Unexpected CFA district or date');
  if (row.Status === 'Y' && row.DistrictData === 'YES - TOTAL FIRE BAN IN FORCE') return true;
  if (row.Status === 'N' && /^NO(?:\s*-|$)/.test(row.DistrictData)) return false;
  throw Error('Unrecognised CFA declaration');
}
export async function districtForecast(today, previous, checked, read) {
  const dates = forecastDates(today);
  const days = {};
  const failed = [];
  await Promise.all(dates.map(async date => {
    try {
      const rows = await read(endpoint, {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({IssueDate:date,DistrictName:district})
      });
      days[date] = {declared:declaration(rows,date),checked};
    } catch {
      failed.push(date);
      const prior = previous?.district === district && previous.days?.[date];
      if (prior && checked >= prior.checked && checked-prior.checked < 1200) days[date] = prior;
    }
  }));
  return {report:{district,days:Object.fromEntries(dates.filter(d=>days[d]).map(d=>[d,days[d]]))},failed};
}
