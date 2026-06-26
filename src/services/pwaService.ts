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

  clearBrowserCaches();
  window.addEventListener("load", clearBrowserCaches, { once: true });
}
