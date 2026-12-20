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

export const cfg = () => ({
  api: 'https://clear-sense.onrender.com',
  lang: 'hi-IN',
  size: 1,
  auto: false,
  rate: 1,
  ...LS.get('cfg', {})
});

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

export const addDoc = document => LS.set(
  'docs',
  [document, ...docs().filter(existing => existing.id !== document.id)].slice(0, 100)
);

export const delDoc = id => LS.set('docs', docs().filter(document => document.id !== id));
