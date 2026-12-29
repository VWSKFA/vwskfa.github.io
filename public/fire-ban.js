import {parkData} from './park-data.js';

const district = 'Northern Country';
const source = 'https://www.cfa.vic.gov.au/warnings-and-restrictions/fire-bans-ratings-and-restrictions/total-fire-bans-fire-danger-ratings/northern-country-fire-district';
const calendar = new Intl.DateTimeFormat('en-CA',{timeZone:'Australia/Melbourne',year:'numeric',month:'2-digit',day:'2-digit'});
export const melbourneDay = now => calendar.format(now);
export function declaredOn(report, date, now) {
  const entry = report?.days?.[date];
  const age = now - entry?.checked*1000;
  return report?.district === district && entry?.declared === true &&
    Number.isFinite(entry.checked) && age >= 0 && age < 20*60000;
}

let latest;
export function markBans() {
  const now = Date.now(), today = melbourneDay(now);
  for (const slot of document.querySelectorAll('.park-head, .forecast-date[data-date]')) {
    const date = slot.dataset.date || today;
    const existing = slot.querySelector('.fire-ban');
    if (date < today || !declaredOn(latest,date,now)) {
      existing?.remove();
      continue;
    }
    const current = date === today;
    if (existing?.dataset.date === date) {
      existing.classList.toggle('is-today', current);
      continue;
    }
    existing?.remove();
    const link = document.createElement('a');
    link.className = 'fire-ban';
    link.classList.toggle('is-today', current);
    link.href = source;
    link.dataset.date = date;
    link.setAttribute('aria-label','Total Fire Ban, Northern Country, '+date+'. Check CFA details');
    const icon = document.createElement('img');
    icon.src = './fire-ban.svg?v=fireban1';
    icon.alt = '';
    link.append(icon,'Total Fire Ban');
    if (!slot.dataset.date) {
      const area = document.createElement('span');
      area.textContent = 'Northern Country';
      link.append(area);
      slot.querySelector('header').after(link);
    } else slot.append(link);
  }
}

if (typeof document !== 'undefined') {
  async function refresh() {
    if (document.hidden) return;
    markBans(); // Drop expired notices even when the network is down.
    try { latest = await parkData('fireBans'); } catch { /* Retain only until expiry. */ }
    markBans();
  }
  refresh();
  setInterval(refresh,60000);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh();});
  window.addEventListener('online',refresh);
}
