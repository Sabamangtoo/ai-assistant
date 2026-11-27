// App entry point: hash router, online/offline indicator, service worker registration.
import { APP_CONFIG } from '../config/app-config.js';
import { views } from './ui/views.js';

const viewEl = document.getElementById('view');
const netEl = document.getElementById('net-status');
document.getElementById('app-name').textContent = APP_CONFIG.name;

function currentRoute() {
  const r = location.hash.replace(/^#\/?/, '') || 'home';
  return views[r] ? r : 'home';
}

async function render() {
  const route = currentRoute();
  document.querySelectorAll('.nav a').forEach((a) => {
    a.toggleAttribute('aria-current', a.dataset.route === route);
  });
  viewEl.replaceChildren();
  await views[route](viewEl);
  viewEl.focus({ preventScroll: true });
}

function updateNet() {
  const on = navigator.onLine;
  netEl.textContent = on ? 'Online' : 'Offline';
  netEl.className = `pill ${on ? 'ok' : 'warn'}`;
}

window.addEventListener('hashchange', render);
window.addEventListener('online', updateNet);
window.addEventListener('offline', updateNet);
updateNet();
render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((err) => {
    console.error('Service worker registration failed:', err);
  });
}
