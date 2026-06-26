export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  function clearBrowserCaches() {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) =>
        Promise.all(registrations.map((registration) => registration.unregister())),
      )
      .then(() => caches.keys())
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .catch(() => {
        // Cache cleanup should never break the main dashboard experience.
      });
  }

  function scheduleCacheCleanup() {
    const storageKey = "dashboard-cache-cleaned-v2";
    try {
      if (sessionStorage.getItem(storageKey) === "1") return;
      sessionStorage.setItem(storageKey, "1");
    } catch {
      // Storage can be unavailable in private or restricted browser modes.
    }

    const run = () => clearBrowserCaches();
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(run, { timeout: 3000 });
    } else {
      window.setTimeout(run, 1200);
    }
  }

  window.addEventListener("load", scheduleCacheCleanup, { once: true });
}
