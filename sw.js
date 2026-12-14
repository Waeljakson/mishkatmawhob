// Service Worker: يحفظ واجهة المنصة لتفتح بسرعة كتطبيق. البيانات تُجلب دائمًا من الشبكة.
const CACHE = 'kashaf-v34';
const SHELL = ['./', 'index.html', 'css/style.css', 'manifest.json', 'assets/logo.png', 'assets/gifted.png', 'assets/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Firebase وغيرها: من الشبكة مباشرة
  // الشبكة أولًا (لتصل التحديثات فورًا)، والنسخة المحفوظة عند انقطاع الاتصال
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request).then(m => m || caches.match('index.html'))));
});
