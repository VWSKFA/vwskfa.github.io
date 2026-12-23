// Each visible opening gets a new ID. A retry reuses it so the receiver counts it once.
const receiver = 'https://vwskfa-page-opens.cbwtnk7qx2.chatgpt.site/open';

async function reportOpen(id) {
  for (const delay of [0, 1000, 4000]) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    try {
      const response = await fetch(receiver, {
        method: 'POST', body: id, credentials: 'omit', referrerPolicy: 'no-referrer',
        keepalive: true, signal: AbortSignal.timeout(8000),
      });
      if (response.ok || (response.status >= 400 && response.status < 500 && response.status !== 429)) return;
    } catch { /* Retry a transient connection failure with the same event ID. */ }
  }
}

// Each public browser uses one random ID per Melbourne date. No fingerprint,
// account ID, display marker or sign-in URL is included in the report.
const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Australia/Melbourne', year: 'numeric', month: '2-digit', day: '2-digit',
});
const storageKey = 'park-weather-browser-day-v1';

async function browserDay(day) {
  // A localStorage write can still be invisible in another tab after a
  // Web Lock is released. Serialize this single daily value in a transaction.
  // Keep the existing day's ID during migration. If storage is blocked, only
  // count the opening, as before.
  const valid = v => typeof v === 'string' && v.startsWith(day + '|') &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v.slice(11));
  try {
    const previous = localStorage.getItem(storageKey);
    return await new Promise(resolve => {
      const open = indexedDB.open(storageKey, 1);
      open.onupgradeneeded = () => open.result.createObjectStore('current');
      open.onerror = open.onblocked = () => resolve(null);
      open.onsuccess = () => {
        const db = open.result;
        try {
          const tx = db.transaction('current', 'readwrite');
          const store = tx.objectStore('current');
          const read = store.get('day');
          let record;
          read.onsuccess = () => {
            record = valid(read.result) ? read.result :
              valid(previous) ? previous : day + '|' + crypto.randomUUID();
            if (record !== read.result) store.put(record, 'day');
          };
          tx.onabort = () => resolve(null);
          tx.oncomplete = () => {
            if (previous !== null) {
              try { localStorage.removeItem(storageKey); } catch { /* Already migrated. */ }
            }
            resolve(record.slice(11));
          };
        } catch { resolve(null); }
        finally { db.close(); }
      };
    });
  } catch { return null; }
}

// Observe the existing permission check. A missing permission is inconclusive.
// Capture the outcome only. Do not send the register marker to the counter.
function displayConfirmed() {
  const visible = () => !!document.querySelector('.park-head header .park-signin');
  if (visible()) return true;
  try {
    if (!localStorage.getItem('park-signin-display-v1') || !navigator.onLine) return false;
  } catch { return false; }
  return new Promise(resolve => {
    const observer = new MutationObserver(() => { if (visible()) finish(); });
    const timeout = setTimeout(finish, 6200);
    function finish() {
      observer.disconnect();
      clearTimeout(timeout);
      window.removeEventListener('pagehide', finish);
      document.removeEventListener('visibilitychange', finish);
      resolve(visible());
    }
    observer.observe(document.querySelector('.park-head header') || document.body, {childList:true});
    window.addEventListener('pagehide', finish);
    document.addEventListener('visibilitychange', finish);
    if (visible()) finish();
  });
}

async function opening() {
  const id = crypto.randomUUID();
  let payload = id;
  try {
    const day = calendar.format(Date.now());
    const [browser, recognised] = await Promise.all([browserDay(day), displayConfirmed()]);
    if (browser) payload = [id,day,browser,Number(recognised)].join('|');
  } catch { /* Count this open without guessing whether it is a repeat. */ }
  return reportOpen(payload);
}

function automatedVisit(agent) {
  // Match known crawlers and link previews, without excluding normal in-app browsers.
  return /bot\b|bot[-_]|googlebot|bingbot|crawler|spider|slurp|headlesschrome|facebookexternalhit|facebookcatalog|whatsapp\/|skypeuripreview|google-inspectiontool|googleother|google-read-aloud|mediapartners-google|adsbot-google|bingpreview|applebot|slack-imgproxy|discordbot|linkedinbot|meta-external|previewbot|pinterestbot|bytespider|lighthouse|pingdom|uptimerobot|wget\/|curl\//i.test(agent);
}

if (location.hostname === 'vwskfa.github.io' && !automatedVisit(navigator.userAgent)) {
  // Count only a continuous three seconds in the foreground.
  let timer = null, counted = false;
  function leave() {
    clearTimeout(timer);
    timer = null;
    counted = false;
  }
  function syncVisibility() {
    if (document.visibilityState !== 'visible' || document.prerendering) return leave();
    if (counted || timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      if (document.visibilityState !== 'visible' || document.prerendering) return;
      counted = true;
      void opening();
    }, 3000);
  }
  document.addEventListener('visibilitychange', syncVisibility);
  document.addEventListener('prerenderingchange', syncVisibility);
  window.addEventListener('pagehide', leave);
  window.addEventListener('pageshow', syncVisibility);
  syncVisibility();
}
