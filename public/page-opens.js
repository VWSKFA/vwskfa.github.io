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

if (location.hostname === 'vwskfa.github.io') {
  let open = false;
  function syncVisibility() {
    const visible = document.visibilityState === 'visible';
    if (visible && !open) void reportOpen(crypto.randomUUID());
    open = visible;
  }
  document.addEventListener('visibilitychange', syncVisibility);
  window.addEventListener('pagehide', () => { open = false; });
  window.addEventListener('pageshow', syncVisibility);
  syncVisibility();
}
