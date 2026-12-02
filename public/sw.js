// Keep weather readings and visit counts on their normal network paths.
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || !['/', '/get/', '/index.html', '/get/index.html'].includes(url.pathname)) return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Park Weather offline</title><body style="font:24px/1.5 system-ui;padding:1em"><h1>Park Weather</h1><p>You’re offline. Connect to the internet, then refresh this page.</p></body></html>',
    {status: 503, headers: {'Content-Type': 'text/html; charset=utf-8'}}
  )));
});
