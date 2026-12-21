import { $, esc } from '../core/dom.js';
import { api } from '../core/api.js';
import { addDoc, cfg, langOpts } from '../core/storage.js';
import { busy, cleanOcrText } from '../core/format.js';
import { I } from '../components/icons.js';
import { head } from '../components/page-header.js';
import { orb, toast } from '../components/ui.js';
import { listenBtn, tts } from '../services/speech.js';

/**
 * Render the document ingestion view. A route-local key listener and cleanup
 * prevent speech from continuing after the user leaves this page.
 */
export function renderRead(element) {
  let file = null;
  let mode = 'file';
  let currentPlay = null;

  element.innerHTML = head('Read it for me', 'Upload a photo or PDF (up to 12 MB), or paste text. We extract it, save it, and read it aloud.') + `<div class="hero">${orb()}<p class="mute">Shortcuts: <kbd>L</kbd> listen · <kbd>S</kbd> stop</p></div>
  <div class="card glass"><div class="tabs" role="tablist"><button role="tab" data-m="file" aria-selected="true">Photo / PDF</button><button role="tab" data-m="text" aria-selected="false">Paste text</button></div>
  <div id="p-file"><div class="drop" id="drop"><p><strong>Drop a file here</strong> or choose one</p>
    <div class="row" style="justify-content:center"><label class="btn" style="margin:0">Choose file<input id="f" type="file" accept="image/*,application/pdf" hidden></label><label class="btn g" style="margin:0">Take photo<input id="cam" type="file" accept="image/*" capture="environment" hidden></label></div><div id="prev"></div></div></div>
  <div id="p-text" hidden><label for="raw">Text</label><textarea id="raw" placeholder="Paste or type text to save and read aloud"></textarea></div>
  <div class="row"><div class="grow"><label for="ti">Title (optional)</label><input type="text" id="ti"></div><div><label for="lg">Language of the document</label><select id="lg">${langOpts(cfg().lang)}</select></div></div>
  <p></p><button id="go" class="big">${I.read} Read it</button><div id="msg"></div></div><div id="res"></div>`;

  const stopReading = () => {
    tts.stop();
    const listenEl = $('#ls');
    if (listenEl && listenEl.getAttribute('aria-pressed') === 'true') {
      listenEl.click();
    }
  };

  const triggerListen = () => {
    const listenEl = $('#ls');
    if (listenEl) {
      if (listenEl.getAttribute('aria-pressed') !== 'true') {
        listenEl.click();
      }
    } else if (typeof currentPlay === 'function') {
      currentPlay();
    }
  };

  const onKeyDown = event => {
    const target = event.target;
    const isTyping =
      target instanceof HTMLElement &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    if (isTyping || event.metaKey || event.ctrlKey || event.altKey || event.repeat) {
      return;
    }

    const key = event.key.toLowerCase();
    if (key === 'l') {
      event.preventDefault();
      triggerListen();
    } else if (key === 's') {
      event.preventDefault();
      stopReading();
    }
  };

  window.addEventListener('keydown', onKeyDown);

  const pick = selected => {
    if (!selected) return;
    if (selected.size > 12 * 1024 * 1024) return toast('File is larger than 12 MB');
    file = selected;
    $('#prev').innerHTML = selected.type.startsWith('image/')
      ? `<img alt="Selected" src="${URL.createObjectURL(selected)}">`
      : `<p>📄 ${esc(selected.name)}</p>`;
  };

  $('#f').onchange = event => pick(event.target.files[0]);
  $('#cam').onchange = event => pick(event.target.files[0]);
  const drop = $('#drop');
  drop.ondragover = event => {
    event.preventDefault();
    drop.classList.add('over');
  };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = event => {
    event.preventDefault();
    drop.classList.remove('over');
    pick(event.dataTransfer.files[0]);
  };

  element.querySelectorAll('.tabs button').forEach(button => button.onclick = () => {
    mode = button.dataset.m;
    element.querySelectorAll('.tabs button').forEach(tab => tab.setAttribute('aria-selected', tab === button));
    $('#p-file').hidden = mode !== 'file';
    $('#p-text').hidden = mode !== 'text';
  });

  $('#go').onclick = async () => {
    const language = $('#lg').value;
    const title = $('#ti').value.trim();
    let options;

    if (mode === 'file') {
      if (!file) return toast('Choose a photo or PDF first');
      const formData = new FormData();
      formData.append('file', file);
      formData.append('language', language);
      if (title) formData.append('title', title);
      options = { method: 'POST', body: formData };
    } else {
      const rawText = $('#raw').value.trim();
      if (!rawText) return toast('Paste some text first');
      options = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText, language, title: title || 'Pasted text' })
      };
    }

    const button = $('#go');
    const steps = ['Uploading…', 'Reading the text…', 'Making it searchable…', 'Almost done…'];
    let step = 0;
    busy(button, true, steps[0]);
    const timer = setInterval(() => {
      button.innerHTML = '<span class="sp"></span> ' + steps[Math.min(++step, 3)];
    }, 6000);
    $('#msg').innerHTML = '';

    try {
      const response = await api('/api/ingest-doc', options);
      const cleanedText = cleanOcrText(response.extractedText);
      const document = {
        id: response.document.id,
        title: response.document.title,
        source_type: response.sourceType,
        language,
        created_at: response.document.created_at,
        text: cleanedText.slice(0, 60000),
        chunks: response.chunkCount
      };
      addDoc(document);
      showResult(document);
    } catch (error) {
      const message = error.status === 429
        ? (error.message || 'Too many requests. Please wait a few minutes and try again.')
        : (error.message || 'Something went wrong. Please try again.');
      $('#msg').innerHTML = `<div class="err">${esc(message)}</div>`;
      if (error.status === 429) toast(message);
    } finally {
      clearInterval(timer);
      busy(button, false);
    }
  };

  function showResult(document) {
    $('#res').innerHTML = `<div class="card"><div class="row"><h2 class="grow">${esc(document.title)}</h2><span class="tag ${document.source_type}">${document.source_type}</span></div><p class="mute">Saved in ${document.chunks} searchable part${document.chunks === 1 ? '' : 's'}.</p><div class="out" id="txt" lang="${document.language.slice(0, 2)}">${esc(document.text)}</div><p></p>
    <div class="row"><button id="ls"></button><button class="g" id="cp">Copy text</button><a class="btn" href="#ask?doc=${document.id}">${I.ask} Ask about this</a></div></div>`;
    const play = listenBtn($('#ls'), () => document.text, () => document.language);
    currentPlay = play;
    $('#cp').onclick = () => navigator.clipboard.writeText(document.text).then(() => toast('Copied'));
    $('#res').scrollIntoView({ behavior: 'smooth' });
    if (cfg().auto) play();
  }

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    stopReading();
  };
}
