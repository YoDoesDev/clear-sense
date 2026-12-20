import { $ } from './core/dom.js';
import { applyTheme, getMode, setMode } from './core/storage.js';
import { tts } from './services/speech.js';
import { drawNav } from './components/navigation.js';
import { openSettings } from './components/settings.js';
import { renderHome } from './pages/home.js';
import { renderRead } from './pages/read.js';
import { renderHear } from './pages/hear.js';
import { renderAsk } from './pages/ask.js';
import { renderLibrary } from './pages/library.js';

const pages = {
  home: renderHome,
  read: renderRead,
  hear: renderHear,
  ask: renderAsk,
  library: renderLibrary
};

// The active page owns route-specific listeners and media resources. Cleanup is
// invoked before navigation to prevent speech, keyboard, and microphone leaks.
let cleanup = null;

export function route() {
  if (cleanup) {
    try {
      cleanup();
    } catch {}
    cleanup = null;
  }
  tts.stop();

  const raw = (location.hash || '#home').slice(1);
  const [name, queryString] = raw.split('?');
  const key = pages[name] ? name : 'home';
  const main = $('#main');
  applyTheme();
  setMode(getMode());
  drawNav(key);
  cleanup = pages[key](main, new URLSearchParams(queryString || '')) || null;

  const gear = $('#gear');
  if (gear) gear.onclick = openSettings;
  main?.focus();
}

export function initRouter() {
  applyTheme();
  window.addEventListener('hashchange', route);
  window.addEventListener('keydown', event => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return;
    const key = event.key.toLowerCase();
    if (key === 's') tts.stop();
    if (key === 'l') $('#ls')?.click();
    if (key === 'm') $('#mic')?.click();
  });
  route();
}