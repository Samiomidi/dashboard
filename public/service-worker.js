const CACHE_VERSION = "dashboard-pwa-v2";
const STATIC_CACHE_URLS = [
  "/manifest.webmanifest",
  "/icons/pwa-icon.svg"
];

function offlineHtml() {
  return `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>اتصال برقرار نیست</title>
    <style>
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #07111f; color: #e2e8f0; font-family: Tahoma, Arial, sans-serif; }
      main { width: min(92vw, 520px); border: 1px solid rgba(248, 113, 113, 0.35); border-radius: 24px; padding: 28px; background: rgba(15, 23, 42, 0.96); box-shadow: 0 30px 80px rgba(0, 0, 0, 0.35); }
      h1 { margin: 0 0 12px; font-size: 22px; color: #fff; }
      p { margin: 0; line-height: 2; font-size: 14px; color: #cbd5e1; }
      button { width: 100%; margin-top: 22px; border: 0; border-radius: 14px; padding: 13px 16px; cursor: pointer; background: #059669; color: #fff; font-weight: 800; }
    </style>
  </head>
  <body>
    <main>
      <h1>اتصال به اینترنت برقرار نیست</h1>
      <p>برای جلوگیری از نمایش اطلاعات قدیمی، نسخه کش‌شده سایت بارگذاری نشد. لطفاً اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.</p>
      <button onclick="window.location.reload()">بررسی مجدد اتصال</button>
    </main>
  </body>
</html>`;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(STATIC_CACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const requestUrl = new URL(request.url);

  if (request.method !== "GET") {
    return;
  }

  if (requestUrl.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request).catch(() =>
        new Response(JSON.stringify({ offline: true }), {
          headers: { "Content-Type": "application/json; charset=utf-8" },
          status: 503,
          statusText: "Offline"
        })
      )
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        new Response(offlineHtml(), {
          headers: { "Content-Type": "text/html; charset=utf-8" },
          status: 503,
          statusText: "Offline"
        })
      )
    );
    return;
  }

  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});
