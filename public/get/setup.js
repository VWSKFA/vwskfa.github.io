(() => {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPod/i.test(ua);
  const android = /Android/i.test(ua);
  const embedded = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|Messenger|Instagram|\bLine\b|Gmail|GoogleMail|com\.google\.android\.gm\b/i.test(ua);
  const chromeAndroid = android && /Chrome\//i.test(ua) && !/EdgA|OPR\/|SamsungBrowser|Vivaldi|YaBrowser|; wv\)/i.test(ua);
  const iosChrome = ios && /CriOS\//i.test(ua);
  const iosSafari = ios && /Version\/.*Safari\//i.test(ua) && !/FxiOS|EdgiOS|OPiOS/i.test(ua);
  const device = ios && embedded ? 'safari' : android && embedded ? 'android'
    : iosChrome ? 'crios' : iosSafari ? 'safari' : chromeAndroid ? 'android' : 'desktop';
  const mode = matchMedia('(display-mode: standalone)');
  const memberUrl = new URL('./', location.href).href;
  // Keep sender mode on this history entry. Sharing its address opens setup on another phone.
  const fromShareButton = new URLSearchParams(location.search).get('share') === '1';
  const shareRequested = fromShareButton || history.state?.parkShare === true;
  if (fromShareButton) history.replaceState({parkShare: true}, '', memberUrl);
  const dismissalKey = 'park-weather-open-browser-' + (ios ? 'ios' : 'android');
  const el = id => document.getElementById(id);
  let dismissed = false;
  let installEvent = null;
  let installed = false;
  try { dismissed = localStorage.getItem(dismissalKey) === '1'; } catch {}

  function render() {
    if (!el('search-tip')) return;
    const saved = installed || mode.matches || navigator.standalone === true;
    const phone = !saved && !shareRequested && device !== 'desktop';
    el('sharing').hidden = !shareRequested;
    el('send-link').hidden = typeof navigator.share !== 'function';
    el('banner').hidden = !phone || !embedded || dismissed;
    el('open-in').textContent = ios ? 'Open in Safari' : 'Open in browser';
    el('phone').hidden = !phone;
    el('desktop').hidden = saved || shareRequested || device !== 'desktop';
    for (const name of ['android', 'safari', 'crios']) el(name).hidden = !phone || name !== device;
    el('install').hidden = !phone || !installEvent;
    el('manual').hidden = Boolean(installEvent);
    el('find').hidden = !phone;
    el('search-tip').textContent = ios ? 'Swipe down on the Home Screen.' : 'Open the list of apps on your phone.';
  }

  window.addEventListener('beforeinstallprompt', event => {
    if (device !== 'android' || embedded || mode.matches || installed || shareRequested) return;
    event.preventDefault();
    installEvent = event;
    render();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    installEvent = null;
    render();
  });
  window.addEventListener('pageshow', render);
  mode.addEventListener?.('change', render);
  document.addEventListener('DOMContentLoaded', () => {
    el('send-link').addEventListener('click', async () => {
      el('share-status').textContent = '';
      try {
        await navigator.share({title: 'Park Weather', url: memberUrl});
      } catch (error) {
        if (error.name !== 'AbortError') el('share-status').textContent = 'Tap Copy link to share.';
      }
    });
    el('copy-link').addEventListener('click', async () => {
      const field = el('share-url');
      try {
        await navigator.clipboard.writeText(memberUrl);
        field.hidden = true;
        el('share-status').textContent = 'Link copied. Paste it into a message.';
      } catch {
        field.value = memberUrl;
        field.hidden = false;
        field.focus();
        field.select();
        el('share-status').textContent = 'Select Copy to copy this link.';
      }
    });
    el('dismiss').addEventListener('click', () => {
      dismissed = true;
      try { localStorage.setItem(dismissalKey, '1'); } catch {}
      render();
      el('save-title').focus();
    });
    el('install').addEventListener('click', async () => {
      const event = installEvent;
      if (!event) return;
      installEvent = null;
      try {
        await event.prompt();
        const choice = await event.userChoice;
        if (choice.outcome === 'accepted') installed = true;
      } catch {
        // If Chrome withdraws the prompt, the menu instructions are still usable.
      }
      render();
    });
    render();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
})();
