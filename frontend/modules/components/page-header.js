import { getMode } from '../core/storage.js';
import { I } from './icons.js';

export const head = (title, subtitle) => {
  const mode = getMode();
  return `<div class="top"><div><a class="mbrand" href="#home"><svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#2563EB"/><circle cx="16" cy="16" r="6" fill="#fff"/><path d="M16 8v16M10 12v8M22 12v8" stroke="#2563EB" stroke-width="2" stroke-linecap="round"/></svg>Clear Sense</a>${mode ? `<span class="badge">${mode === 'blind' ? 'Mode 1 · Listen' : 'Mode 2 · Caption'}</span>` : ''}<h1>${title}</h1><p class="mute">${subtitle}</p></div><button class="g" id="gear" aria-label="Settings">${I.gear}</button></div>`;
};
