export const LS = {
  get: (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem('cs.' + key)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set: (key, value) => localStorage.setItem('cs.' + key, JSON.stringify(value))
};

/**
 * Merge persisted preferences with defaults. Missing preferences fall back
 * automatically; malformed local values are handled by LS.get().
 */
export const cfg = () => ({
  api: 'https://clear-sense.onrender.com',
  lang: 'hi-IN',
  size: 1,
  auto: false,
  rate: 1,
  theme: 'system',
  ...LS.get('cfg', {})
});

let systemThemeMq = null;
let systemThemeListener = null;

export function applyTheme(theme = cfg().theme) {
  if (typeof document === 'undefined' || !document.body) return;

  if (systemThemeMq && systemThemeListener) {
    systemThemeMq.removeEventListener('change', systemThemeListener);
    systemThemeListener = null;
  }

  const prefersDark = typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;

  const isDark = theme === 'dark' || (theme === 'system' && Boolean(prefersDark?.matches));
  document.body.dataset.theme = isDark ? 'dark' : 'light';

  if (theme === 'system' && prefersDark) {
    systemThemeMq = prefersDark;
    systemThemeListener = () => {
      if (cfg().theme === 'system') {
        document.body.dataset.theme = prefersDark.matches ? 'dark' : 'light';
      }
    };
    prefersDark.addEventListener('change', systemThemeListener);
  }
}

export const getMode = () => LS.get('mode', null);

export const setMode = mode => {
  LS.set('mode', mode);
  document.body.dataset.mode = mode || '';
};

export const LANGS = [
  ['hi-IN', 'हिन्दी (Hindi)'],
  ['en-IN', 'English'],
  ['mr-IN', 'मराठी (Marathi)']
];

export const langOpts = selected => LANGS
  .map(([value, label]) => `<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`)
  .join('');

export const docs = () => LS.get('docs', []);

// Keep a bounded, newest-first local cache for offline page previews. This is
// separate from the backend's authoritative document and chunk records.
export const addDoc = document => LS.set(
  'docs',
  [document, ...docs().filter(existing => existing.id !== document.id)].slice(0, 100)
);

export const delDoc = id => LS.set('docs', docs().filter(document => document.id !== id));