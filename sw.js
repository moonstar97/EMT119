/* 오프라인 실행용 서비스 워커
   인터넷이 되면 항상 최신 파일을 받고, 안 되면 저장해 둔 파일로 실행합니다.
   파일을 새로 추가하면 FILES 목록에 넣고 VERSION 숫자를 올려 주세요. */
const VERSION = 'ems119-v9';
const FILES = [
  './', './index.html', './manifest.webmanifest',
  './css/app.css', './css/sheet.css',
  './js/sha256.js', './js/config.js', './js/gate.js',
  './js/schema.js', './js/signature.js', './js/sheet.js', './js/ktas-data.js', './js/ktas.js', './js/pdf.js', './js/app.js', './js/install.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* 네트워크 우선, 실패하면(오프라인) 저장된 파일 사용
   cache: 'no-cache' — 브라우저에 남은 옛 파일 대신 항상 서버에 새 버전이 있는지 확인 (GitHub Pages는 10분 캐시) */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
