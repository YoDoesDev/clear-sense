import { $ } from '../core/dom.js';
import { esc } from '../core/dom.js';
import { docs, getMode, setMode } from '../core/storage.js';
import { fmt } from '../core/format.js';
import { I } from '../components/icons.js';
import { orb } from '../components/ui.js';

export function renderHome(element) {
  const recent = docs();
  const mode = getMode();
  element.innerHTML = `<section class="hero">${orb()}<div><h1>Clear Sense</h1><p class="mute lead">An assistant that reads the world aloud for people who cannot see, and writes it down for people who cannot hear.</p>
    ${mode ? `<a class="btn" href="#${mode === 'blind' ? 'read' : 'hear'}">Continue in ${mode === 'blind' ? 'Mode 1 · Listen' : 'Mode 2 · Caption'}</a>` : ''}</div></section>
  <h2 class="sec">Choose your mode</h2>
  <div class="grid2">
    <button class="mode r card" id="m1" aria-label="Mode 1, for people who cannot see. Text to voice.">${I.read}<h2>Mode 1 · Listen</h2><p>For people who are blind or have low vision. Photograph a page and hear it read aloud, then ask questions by voice.</p><span class="tag image">Text → Voice</span></button>
    <button class="mode h card" id="m2" aria-label="Mode 2, for people who cannot hear. Voice to text.">${I.hear}<h2>Mode 2 · Caption</h2><p>For people who are deaf or hard of hearing. Live captions, quick replies, sound-word alerts and saved transcripts.</p><span class="tag transcript">Voice → Text</span></button>
  </div>
  <h2 class="sec">How it works</h2>
  <div class="steps">
    <div class="card glass"><span class="n">1</span><h3>Capture</h3><p class="mute">Snap a notice, upload a PDF, or switch on live captions.</p></div>
    <div class="card glass"><span class="n">2</span><h3>Understand</h3><p class="mute">Text is extracted and saved so it can be searched by meaning.</p></div>
    <div class="card glass"><span class="n">3</span><h3>Ask</h3><p class="mute">Ask in Hindi, Marathi or English and get the answer spoken back.</p></div>
  </div>
  <div class="card"><div class="row"><h2 class="grow">Recent</h2>${recent.length ? '<a class="btn g sm" href="#library">View all</a>' : ''}</div>${recent.length ? recent.slice(0, 3).map(document => `<p><span class="tag ${document.source_type}">${document.source_type}</span> <strong>${esc(document.title)}</strong> <span class="mute">· ${fmt(document.created_at)}</span></p>`).join('') : '<p class="mute">Nothing saved yet — pick a mode above to begin.</p>'}</div>
  <footer class="foot">Clear Sense · Hindi · मराठी · English · Built for accessibility first</footer>`;

  $('#m1').onclick = () => {
    setMode('blind');
    location.hash = '#read';
  };
  $('#m2').onclick = () => {
    setMode('deaf');
    location.hash = '#hear';
  };
}
