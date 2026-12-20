import { $ } from '../core/dom.js';
import { cfg } from '../core/storage.js';
import { I } from './icons.js';

const NAV = [
  ['home', 'Home', I.home],
  ['read', 'Listen', I.read],
  ['hear', 'Caption', I.hear],
  ['ask', 'Ask', I.ask],
  ['library', 'Library', I.lib]
];

export async function checkBackend() {
  const dot = $('#bdot');
  const text = $('#btxt');
  if (!dot || !text) return;
  try {
    const response = await fetch(cfg().api.replace(/\/$/, '') + '/');
    dot.className = 'dot ' + (response.ok ? 'on' : 'off');
    text.textContent = response.ok ? 'Backend online' : 'Backend error';
  } catch {
    dot.className = 'dot off';
    text.textContent = 'Backend offline';
  }
}

export function drawNav(current) {
  const nav = $('#nav');
  if (!nav) return;
  nav.innerHTML = `<div class="in"><a class="brand" href="#home"><svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#2563EB"/><circle cx="16" cy="16" r="6" fill="#fff"/><path d="M16 8v16M10 12v8M22 12v8" stroke="#2563EB" stroke-width="2" stroke-linecap="round"/></svg><span>Clear Sense</span></a>
    ${NAV.map(([id, label, icon]) => `<a class="l" href="#${id}" ${current === id ? 'aria-current="page"' : ''}>${icon}<span>${label}</span></a>`).join('')}
    <div class="pill"><div class="s"><span class="dot" id="bdot"></span><span id="btxt">Checking backend…</span></div></div></div>`;
  checkBackend();
}
