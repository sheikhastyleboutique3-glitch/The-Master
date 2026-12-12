/* App-shell cache + Android share target. Only same-origin requests are handled; API calls are never intercepted. */
const CACHE = 'bg-shell-v1.3.0';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/i18n.js', 'js/core.js', 'js/brain.js', 'js/kingdoms.js', 'js/data.js', 'js/ui.js', 'js/exercises.js', 'js/labs.js', 'js/vision.js', 'js/screens.js', 'js/agents.js', 'js/companion.js', 'js/voicedata.js', 'js/tutor.js', 'js/realms.js', 'js/main.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'design/tokens.json'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== 'bg-share').map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  if (e.request.method === 'POST' && u.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      try {
        const fd = await e.request.formData(); const c = await caches.open('bg-share'); const f = fd.get('file');
        const meta = { title: fd.get('title') || '', text: fd.get('text') || '', url: fd.get('url') || '', fileName: f && f.name, fileType: f && f.type };
        await c.put('shared/meta', new Response(JSON.stringify(meta), { headers: { 'Content-Type': 'application/json' } }));
        if (f && f.size && f.size < 25e6) await c.put('shared/file', new Response(f, { headers: { 'Content-Type': f.type || 'application/octet-stream' } }));
      } catch (err) { /* ignore malformed share */ }
      return Response.redirect('./index.html?shared=1#chat', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
