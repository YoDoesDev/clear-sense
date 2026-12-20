import { $ } from '../core/dom.js';
import { esc } from '../core/dom.js';
import { cfg, delDoc, docs } from '../core/storage.js';
import { fmt } from '../core/format.js';
import { I } from '../components/icons.js';
import { head } from '../components/page-header.js';
import { orb, toast } from '../components/ui.js';
import { listenBtn } from '../services/speech.js';

/** Render the browser-local saved-document cache. */
export function renderLibrary(element) {
  const list = docs();
  element.innerHTML = head('Library', 'Everything saved locally on this device.') + (list.length
    ? list.map(document => `<div class="card"><div class="row"><h2 class="grow">${esc(document.title)}</h2><span class="tag ${document.source_type}">${document.source_type}</span></div><p class="mute">${fmt(document.created_at)} · ${document.language}</p><div class="out" lang="${(document.language || 'en').slice(0, 2)}">${esc((document.text || '').slice(0, 500))}${(document.text || '').length > 500 ? '…' : ''}</div><p></p><div class="row"><button class="pl" data-id="${document.id}"></button><a class="btn" href="#ask?doc=${document.id}">${I.ask} Ask</a><button class="x dl" data-id="${document.id}">Delete</button></div></div>`).join('')
    : `<div class="card empty">${orb()}<h2>Nothing saved yet</h2><p class="mute">Read a document or save a transcript to see it here.</p><a class="btn" href="#read">Go to Listen</a></div>`);

  element.querySelectorAll('.pl').forEach(button => {
    const document = list.find(item => item.id === button.dataset.id);
    if (document) listenBtn(button, () => document.text, () => document.language || cfg().lang);
  });
  element.querySelectorAll('.dl').forEach(button => button.onclick = () => {
    delDoc(button.dataset.id);
    toast('Deleted');
    renderLibrary(element);
  });
}
