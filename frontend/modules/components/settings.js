import { $ } from '../core/dom.js';
import { esc } from '../core/dom.js';
import { applyTheme, cfg, LS, langOpts } from '../core/storage.js';
import { toast } from './ui.js';
import { checkBackend } from './navigation.js';

const THEMES = [
  ['system', 'System'],
  ['light', 'Light'],
  ['dark', 'Dark']
];

export function openSettings() {
  const config = cfg();
  const dialog = $('#settings');
  dialog.innerHTML = `<h2>Settings</h2>
    <label for="s-api">Backend URL</label><input type="text" id="s-api" value="${esc(config.api)}">
    <label for="s-theme">Theme</label><select id="s-theme">${THEMES.map(([v, label]) => `<option value="${v}" ${v === (config.theme || 'system') ? 'selected' : ''}>${label}</option>`).join('')}</select>
    <label for="s-lang">Default language</label><select id="s-lang">${langOpts(config.lang)}</select>
    <label for="s-rate">Speech speed (${config.rate}x)</label><input type="range" id="s-rate" min="0.7" max="1.6" step="0.1" value="${config.rate}">
    <label class="row" style="margin-top:.9rem;cursor:pointer"><input type="checkbox" id="s-auto" ${config.auto ? 'checked' : ''}><span>Read answers aloud automatically</span></label>
    <p></p><div class="row"><button id="s-save">Save</button><button class="g" id="s-close">Cancel</button></div>`;

  $('#s-save').onclick = () => {
    const nextTheme = $('#s-theme').value;
    LS.set('cfg', {
      api: $('#s-api').value.trim() || 'https://clear-sense.onrender.com',
      theme: nextTheme,
      lang: $('#s-lang').value,
      size: 1,
      auto: $('#s-auto').checked,
      rate: +$('#s-rate').value
    });
    applyTheme(nextTheme);
    dialog.close();
    toast('Settings saved');
    checkBackend();
  };
  $('#s-close').onclick = () => dialog.close();
  dialog.showModal();
}