import { StrictMode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './styles/app.css';
import './styles/seasons-social.css';
import './styles/india.css';
import './styles/home.css';
import './styles/advice.css';
import './styles/food.css';
import './styles/scene.css';
import './styles/premium.css';
import './styles/doc.css';
import './styles/motion.css';
import { App } from './app/App';
import { seasonOf } from './lib/seasons';

// Script errors outside React (and failed promises) are shown on screen instead of failing silently.
function showError(message: string) {
  const el = document.getElementById('err');
  if (!el) return;
  el.hidden = false;
  el.textContent = 'Something went wrong: ' + message + '. Reload the page to try again.';
}
window.addEventListener('error', (e) => { if (e.message) showError(e.message); });
window.addEventListener('unhandledrejection', (e) => showError((e.reason && e.reason.message) || String(e.reason)));

// "Still" mode (?still in the address) turns every animation off, for screenshots and for anyone who wants it.
if (new URLSearchParams(location.search).has('still')) document.documentElement.classList.add('still');

// The look follows India's season (winter, summer, monsoon, after the monsoon); see app.css.
document.documentElement.dataset.season = seasonOf(new Date().getMonth() + 1);

// Render the first screen straight away (before the page's load event), so it never flashes empty.
const root = createRoot(document.getElementById('root')!);
flushSync(() => root.render(
  <StrictMode>
    <App />
  </StrictMode>,
));
