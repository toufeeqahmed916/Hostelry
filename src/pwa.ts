// Registers the service worker (offline app shell). Production only, so
// development always shows fresh code. New versions install quietly and
// take over on the next start.
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  import('virtual:pwa-register')
    .then(({ registerSW }) => registerSW({ immediate: true }))
    .catch(() => undefined);
}
