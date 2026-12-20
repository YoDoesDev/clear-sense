/* Clear Sense frontend — talks to the existing backend only:
   GET / · POST /api/ingest-doc · /api/ask · /api/save-transcript · /api/transcribe */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } [c]));
const LS = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('cs.' + k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem('cs.' + k, JSON.stringify(v))
};
const cfg = () => ({ api: 'https://clear-sense.onrender.com', lang: 'hi-IN', size: 1, auto: false, rate: 1, ...LS.get('cfg', {}) });
const LANGS = [
  ['hi-IN', 'हिन्दी (Hindi)'],
  ['en-IN', 'English'],
  ['mr-IN', 'मराठी (Marathi)']
];
const langOpts = sel => LANGS.map(([v, n]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${n}</option>`).join('');
const ic = d => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  home: ic('<path d="M3 11l9-8 9 8M5 10v10h14V10"/>'),
  read: ic('<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>'),
  hear: ic('<path d="M6 8a6 6 0 0112 0c0 5-3 5-3 9a3 3 0 01-6 0"/><path d="M9 8a3 3 0 016 0"/>'),
  ask: ic('<path d="M21 12a8 8 0 01-11.6 7.1L3 21l1.9-6.4A8 8 0 1121 12z"/>'),
  lib: ic('<path d="M4 4h5v16H4zM11 4h5v16h-5zM18 5l3 .8-3.6 14.2-3-.8"/>'),
  gear: ic('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'),
  play: ic('<path d="M6 4l14 8-14 8z"/>'),
  stop: ic('<rect x="5" y="5" width="14" height="14" rx="2"/>'),
  mic: ic('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v4"/>')
};

/* ---------- mode + helpers ---------- */
const getMode = () => LS.get('mode', null);
const setMode = m => { LS.set('mode', m);
  document.body.dataset.mode = m || ''; };
const orb = () => '<div class="orb" id="orb" aria-hidden="true"></div>';
const orbLive = on => $('#orb')?.classList.toggle('live', on);
let tt;
const toast = m => {
  const t = $('#toast');
  if (!t) return;
  t.textContent = m;
  t.style.display = 'block';
  clearTimeout(tt);
  tt = setTimeout(() => t.style.display = 'none', 3800);
};
async function api(path, opts = {}) {
  let r;
  try { r = await fetch(cfg().api.replace(/\/$/, '') + path, opts); }
  catch { throw new Error('Cannot reach the backend. Is it running at ' + cfg().api + '?'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.status === 'error') throw new Error(j.message || 'Server error ' + r.status);
  return j;
}
const docs = () => LS.get('docs', []);
const addDoc = d => LS.set('docs', [d, ...docs().filter(x => x.id !== d.id)].slice(0, 100));
const delDoc = id => LS.set('docs', docs().filter(x => x.id !== id));
const fmt = s => new Date(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const busy = (btn, on, txt) => {
  btn.disabled = on;
  if (on) { btn.dataset.t = btn.innerHTML;
    btn.innerHTML = '<span class="sp"></span> ' + txt; }
  else if (btn.dataset.t) btn.innerHTML = btn.dataset.t;
};

/* ---------- speech ---------- */
const hasTTS = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
const tts = {
  id: 0,
  speak(text, lang, done) {
    this.stop();
    const me = ++this.id;
    const parts = (String(text || '').match(/[^.!?।\n]+[.!?।]*/g) || [String(text || '')]);
    let i = 0;
    const next = () => {
      if (me !== this.id) return;
      if (i >= parts.length || !hasTTS()) return done && done();
      const u = new SpeechSynthesisUtterance(parts[i++]);
      u.lang = lang;
      u.rate = cfg().rate;
      u.onend = next;
      u.onerror = () => me === this.id && done && done();
      window.speechSynthesis.speak(u);
    };
    next();
  },
  stop() {
    this.id++;
    if (hasTTS()) window.speechSynthesis.cancel();
  }
};

function listenBtn(btn, getText, getLang) {
  let on = false;
  const set = v => { on = v;
    btn.innerHTML = on ? I.stop + ' Stop' : I.play + ' Listen';
    btn.setAttribute('aria-pressed', on);
    orbLive(on); };
  set(false);
  btn.onclick = () => { if (on) { tts.stop();
      set(false); } else { set(true);
      tts.speak(getText(), getLang(), () => set(false)); } };
  return () => { set(true);
    tts.speak(getText(), getLang(), () => set(false)); };
}

/* ---------- input diagnostics ---------- */
function attachInputDiagnostics(input, label) {
  if (!input || input.dataset.csDiag) return;
  input.dataset.csDiag = '1';
  ['keydown', 'beforeinput', 'input'].forEach(ev => {
    input.addEventListener(ev, e => {
      if (ev === 'keydown' && (e.metaKey || e.ctrlKey || e.altKey)) return;
      console.debug(`[ClearSense ${label}] ${ev}`, {
        key: e.key,
        inputType: e.inputType,
        data: e.data,
        isTrusted: e.isTrusted,
        defaultPrevented: e.defaultPrevented,
        activeId: document.activeElement?.id || null,
        value: input.value
      });
    });
  });
}

/* ---------- pages ---------- */
const pages = {};
const head = (t, sub) => {
  const m = getMode();
  return `<div class="top"><div><a class="mbrand" href="#home"><svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#2563EB"/><circle cx="16" cy="16" r="6" fill="#fff"/><path d="M16 8v16M10 12v8M22 12v8" stroke="#2563EB" stroke-width="2" stroke-linecap="round"/></svg>Clear Sense</a>${m ? `<span class="badge">${m === 'blind' ? 'Mode 1 · Listen' : 'Mode 2 · Caption'}</span>` : ''}<h1>${t}</h1><p class="mute">${sub}</p></div><button class="g" id="gear" aria-label="Settings">${I.gear}</button></div>`;
};

pages.home = el => {
  const d = docs(),
    m = getMode();
  el.innerHTML = `<section class="hero">${orb()}<div><h1>Clear Sense</h1><p class="mute lead">An assistant that reads the world aloud for people who cannot see, and writes it down for people who cannot hear.</p>
    ${m ? `<a class="btn" href="#${m === 'blind' ? 'read' : 'hear'}">Continue in ${m === 'blind' ? 'Mode 1 · Listen' : 'Mode 2 · Caption'}</a>` : ''}</div></section>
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
  <div class="card"><div class="row"><h2 class="grow">Recent</h2>${d.length ? '<a class="btn g sm" href="#library">View all</a>' : ''}</div>${d.length ? d.slice(0, 3).map(x => `<p><span class="tag ${x.source_type}">${x.source_type}</span> <strong>${esc(x.title)}</strong> <span class="mute">· ${fmt(x.created_at)}</span></p>`).join('') : '<p class="mute">Nothing saved yet — pick a mode above to begin.</p>'}</div>
  <footer class="foot">Clear Sense · Hindi · मराठी · English · Built for accessibility first</footer>`;
  $('#m1').onclick = () => { setMode('blind');
    location.hash = '#read'; };
  $('#m2').onclick = () => { setMode('deaf');
    location.hash = '#hear'; };
};

pages.read = el => {
  let file = null,
    mode = 'file';
  el.innerHTML = head('Read it for me', 'Upload a photo or PDF (up to 12 MB), or paste text. We extract it, save it, and read it aloud.') + `<div class="hero">${orb()}<p class="mute">Shortcuts: <kbd>M</kbd> speak a question · <kbd>L</kbd> listen · <kbd>S</kbd> stop</p></div>
  <div class="card glass"><div class="tabs" role="tablist"><button role="tab" data-m="file" aria-selected="true">Photo / PDF</button><button role="tab" data-m="text" aria-selected="false">Paste text</button></div>
  <div id="p-file"><div class="drop" id="drop"><p><strong>Drop a file here</strong> or choose one</p>
    <div class="row" style="justify-content:center"><label class="btn" style="margin:0">Choose file<input id="f" type="file" accept="image/*,application/pdf" hidden></label><label class="btn g" style="margin:0">Take photo<input id="cam" type="file" accept="image/*" capture="environment" hidden></label></div><div id="prev"></div></div></div>
  <div id="p-text" hidden><label for="raw">Text</label><textarea id="raw" placeholder="Paste or type text to save and read aloud"></textarea></div>
  <div class="row"><div class="grow"><label for="ti">Title (optional)</label><input type="text" id="ti"></div><div><label for="lg">Language of the document</label><select id="lg">${langOpts(cfg().lang)}</select></div></div>
  <p></p><button id="go" class="big">${I.read} Read it</button><div id="msg"></div></div><div id="res"></div>`;
  const pick = f => {
    if (!f) return;
    if (f.size > 12 * 1024 * 1024) return toast('File is larger than 12 MB');
    file = f;
    $('#prev').innerHTML = f.type.startsWith('image/') ? `<img alt="Selected" src="${URL.createObjectURL(f)}">` : `<p>📄 ${esc(f.name)}</p>`;
  };
  $('#f').onchange = e => pick(e.target.files[0]);
  $('#cam').onchange = e => pick(e.target.files[0]);
  const dr = $('#drop');
  dr.ondragover = e => { e.preventDefault();
    dr.classList.add('over'); };
  dr.ondragleave = () => dr.classList.remove('over');
  dr.ondrop = e => { e.preventDefault();
    dr.classList.remove('over');
    pick(e.dataTransfer.files[0]); };
  el.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
    mode = b.dataset.m;
    el.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b));
    $('#p-file').hidden = mode !== 'file';
    $('#p-text').hidden = mode !== 'text';
  });
  $('#go').onclick = async () => {
    const lang = $('#lg').value,
      title = $('#ti').value.trim();
    let opts;
    if (mode === 'file') {
      if (!file) return toast('Choose a photo or PDF first');
      const fd = new FormData();
      fd.append('file', file);
      fd.append('language', lang);
      if (title) fd.append('title', title);
      opts = { method: 'POST', body: fd };
    } else {
      const rawText = $('#raw').value.trim();
      if (!rawText) return toast('Paste some text first');
      opts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rawText, language: lang, title: title || 'Pasted text' }) };
    }
    const b = $('#go'),
      steps = ['Uploading…', 'Reading the text…', 'Making it searchable…', 'Almost done…'];
    let k = 0;
    busy(b, true, steps[0]);
    const tm = setInterval(() => b.innerHTML = '<span class="sp"></span> ' + steps[Math.min(++k, 3)], 6000);
    $('#msg').innerHTML = '';
    try {
      const r = await api('/api/ingest-doc', opts);
      const doc = { id: r.document.id, title: r.document.title, source_type: r.sourceType, language: lang, created_at: r.document.created_at, text: r.extractedText.slice(0, 60000), chunks: r.chunkCount };
      addDoc(doc);
      showResult(doc);
    } catch (e) { $('#msg').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
    finally { clearInterval(tm);
      busy(b, false); }
  };

  function showResult(d) {
    $('#res').innerHTML = `<div class="card"><div class="row"><h2 class="grow">${esc(d.title)}</h2><span class="tag ${d.source_type}">${d.source_type}</span></div><p class="mute">Saved in ${d.chunks} searchable part${d.chunks === 1 ? '' : 's'}.</p><div class="out" id="txt" lang="${d.language.slice(0, 2)}">${esc(d.text)}</div><p></p>
    <div class="row"><button id="ls"></button><button class="g" id="cp">Copy text</button><a class="btn" href="#ask?doc=${d.id}">${I.ask} Ask about this</a></div></div>`;
    const play = listenBtn($('#ls'), () => d.text, () => d.language);
    $('#cp').onclick = () => navigator.clipboard.writeText(d.text).then(() => toast('Copied'));
    $('#res').scrollIntoView({ behavior: 'smooth' });
    if (cfg().auto) play();
  }
};

pages.hear = el => {
  let rec, mr, chunks = [],
    active = false,
    finals = [],
    interim = '';
  el.innerHTML = head('Hear it for me', 'Live captions from your microphone. Stop when done, then save the transcript to ask questions later.') + `<div class="hero">${orb()}<p class="mute">The orb glows while Clear Sense is listening.</p></div>
  <div class="card glass"><div class="row"><div><label for="lg" style="margin-top:0">Spoken language</label><select id="lg">${langOpts(cfg().lang)}</select></div>
  <div><label for="sz" style="margin-top:0">Caption size</label><input id="sz" type="range" min="0.8" max="2.2" step="0.1" value="1"></div></div>
  <p></p><div class="row"><button id="st" class="big">${I.mic} Start captions</button><span id="nsr" class="mute"></span></div></div>
  <div class="caps glass" id="caps" aria-live="polite" lang="hi"><p class="i">Captions will appear here…</p></div>
  <div class="grid2"><div class="card"><h2>Type to reply</h2><p class="mute">Show large text to the person you are talking with.</p><div class="row"><input class="grow" type="text" id="rp" placeholder="Type a message…"><button id="rs">Show</button></div><p></p>
    <div class="chips">${['Please speak slowly', 'Could you repeat that?', 'Please write it down', 'Thank you!'].map(t => `<button class="g qp">${t}</button>`).join('')}</div><div class="say glass" id="say" hidden></div></div>
  <div class="card"><h2>Sound-word alert</h2><p class="mute">Screen flashes and phone vibrates when this word is heard (e.g. your name).</p><input type="text" id="kw" placeholder="e.g. Rahul"><p></p><span class="tag" id="kws">Alert off</span></div></div>
  <div class="card" id="save" hidden><h2>Save this conversation</h2>
    <label for="ti">Title</label><input type="text" id="ti" placeholder="e.g. Doctor visit, 19 Dec">
    <label for="su">Summary (optional)</label><textarea id="su" style="min-height:70px"></textarea>
    <label for="ai">Action items (optional, one per line)</label><textarea id="ai" style="min-height:70px"></textarea><p></p>
    <div class="row"><button id="sv">Save to Clear Sense</button><button class="g" id="dl">Download .txt</button><button class="g" id="cl">Clear</button></div><div id="msg"></div></div>`;
  const caps = $('#caps'),
    rp = $('#rp'),
    text = () => finals.join('\n');
  attachInputDiagnostics(rp, 'rp');
  const show = t => { const b = $('#say');
    b.hidden = false;
    b.textContent = t; };
  $('#rs').onclick = () => rp.value.trim() && show(rp.value.trim());
  rp.addEventListener('keydown', e => { if (e.key === 'Enter') $('#rs').click(); });
  el.querySelectorAll('.qp').forEach(b => b.onclick = () => show(b.textContent));
  $('#kw').oninput = e => $('#kws').textContent = e.target.value.trim() ? 'Listening for “' + e.target.value.trim() + '”' : 'Alert off';
  let lastHit = 0;
  const check = t => {
    const k = $('#kw').value.trim().toLowerCase();
    if (k && t.toLowerCase().includes(k) && Date.now() - lastHit > 4000) {
      lastHit = Date.now();
      document.body.classList.add('flash');
      navigator.vibrate?.([200, 100, 200]);
      setTimeout(() => document.body.classList.remove('flash'), 2800);
    }
  };
  if (!SR) $('#nsr').textContent = 'Live captions are not supported in this browser — recording mode will be used (needs server transcription).';
  $('#sz').oninput = e => caps.style.setProperty('--cs', e.target.value);
  const paint = () => {
    caps.innerHTML = finals.map(f => `<p>${esc(f)}</p>`).join('') + (interim ? `<p class="i">${esc(interim)}</p>` : '') || '<p class="i">Listening…</p>';
    caps.scrollTop = caps.scrollHeight;
    $('#save').hidden = !finals.length || active;
  };
  const st = $('#st');
  const stop = () => {
    orbLive(false);
    active = false;
    rec && rec.stop();
    mr && mr.state !== 'inactive' && mr.stop();
    st.innerHTML = I.mic + ' Start captions';
    st.classList.remove('rec');
    paint();
  };
  st.onclick = async () => {
    if (active) return stop();
    const lang = $('#lg').value;
    caps.lang = lang.slice(0, 2);
    active = true;
    orbLive(true);
    st.innerHTML = I.stop + ' Stop';
    st.classList.add('rec');
    $('#save').hidden = true;
    paint();
    if (SR) {
      rec = new SR();
      rec.lang = lang;
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = e => {
        interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = e.results[i][0].transcript;
          e.results[i].isFinal ? finals.push(t.trim()) : interim += t;
          check(t);
        }
        paint();
      };
      rec.onend = () => { if (active) try { rec.start(); } catch {} };
      rec.onerror = e => { if (e.error === 'not-allowed') { toast('Microphone permission is blocked');
          stop(); } };
      rec.start();
    } else {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        mr = new MediaRecorder(s);
        chunks = [];
        mr.ondataavailable = e => chunks.push(e.data);
        mr.onstop = async () => {
          s.getTracks().forEach(t => t.stop());
          const fd = new FormData();
          fd.append('audio', new Blob(chunks, { type: mr.mimeType }), 'recording.webm');
          fd.append('language', lang);
          try {
            const r = await api('/api/transcribe', { method: 'POST', body: fd });
            if (r.transcript) finals.push(r.transcript);
            else toast('Server transcription is not enabled yet');
          } catch (e) { toast(e.message); }
          paint();
        };
        mr.start();
      } catch { toast('Microphone permission is blocked');
        stop(); }
    }
  };
  $('#cl').onclick = () => { finals = [];
    interim = '';
    paint(); };
  $('#dl').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text()], { type: 'text/plain' }));
    a.download = ($('#ti').value || 'transcript') + '.txt';
    a.click();
  };
  $('#sv').onclick = async () => {
    const title = $('#ti').value.trim();
    if (!title) return toast('Give it a title first');
    const action_items = $('#ai').value.split('\n').map(s => s.trim()).filter(Boolean),
      summary = $('#su').value.trim() || null,
      language = $('#lg').value,
      b = $('#sv');
    busy(b, true, 'Saving…');
    try {
      const r = await api('/api/save-transcript', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, transcript: text(), language, summary, action_items }) });
      addDoc({ id: r.document.id, title, source_type: 'transcript', language, created_at: r.document.created_at, text: text(), summary, action_items, chunks: r.chunkCount });
      $('#msg').innerHTML = `<p>Saved ✔ <a href="#ask?doc=${r.document.id}">Ask about this conversation →</a></p>`;
    } catch (e) { $('#msg').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
    finally { busy(b, false); }
  };
  return () => { active = false;
    rec && rec.abort();
    mr && mr.state !== 'inactive' && mr.stop(); };
};

pages.ask = (el, q) => {
  const d = docs(),
    pre = q.get('doc'),
    answers = [];
  el.innerHTML = head('Ask your notes', 'Answers come only from what you have saved. Spoken in native script, shown in Hinglish and English.') + `<div class="hero">${orb()}<p class="mute">Press <kbd>M</kbd> to ask by voice.</p></div>
  <div class="card glass"><div class="row"><div class="grow"><label for="sc" style="margin-top:0">Ask about</label><select id="sc"><option value="">Everything I saved</option><option value="type:document">All documents</option><option value="type:image">All photos</option><option value="type:transcript">All conversations</option>${d.map(x => `<option value="doc:${x.id}" ${x.id === pre ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select></div>
  <div><label for="lg" style="margin-top:0">Answer language</label><select id="lg">${langOpts(cfg().lang)}</select></div></div>
  <label for="q">Your question</label><div class="row"><input class="grow" type="text" id="q" placeholder="e.g. What is the due date? / अंतिम तारीख क्या है?">${SR ? `<button class="g" id="mic" aria-label="Speak your question">${I.mic}</button>` : ''}<button id="ask">${I.ask} Ask</button></div>
  <p></p><div class="row">${['Summarize this in simple words', 'What are the important dates and amounts?', 'What do I need to do next?'].map(s => `<button class="g sg">${s}</button>`).join('')}</div></div><div id="out"></div>`;
  const qInput = $('#q');
  attachInputDiagnostics(qInput, 'q');
  const render = () => {
    $('#out').innerHTML = answers.map((a, i) => `<div class="card ans"><p class="q">${esc(a.q)}</p><p class="speak" lang="${a.lang.slice(0, 2)}">${esc(a.answer)}</p><div class="row"><button class="pl" data-i="${i}"></button><button class="g cp" data-i="${i}">Copy</button></div>${a.sources?.length ? `<details style="margin-top:.8rem"><summary>Sources (${a.sources.length})</summary>${a.sources.map(s => `<div class="src"><strong>${esc(s.title || s.source_type || 'Source')}</strong><p class="mute">${esc(s.content || s.text || '')}</p></div>`).join('')}</details>` : ''}</div>`).join('');
    el.querySelectorAll('.pl').forEach(btn => {
      const a = answers[+btn.dataset.i];
      listenBtn(btn, () => a.answer, () => a.lang);
    });
    el.querySelectorAll('.cp').forEach(btn => btn.onclick = () => navigator.clipboard.writeText(answers[+btn.dataset.i].answer).then(() => toast('Copied')));
  };
  const ask = async () => {
    const question = qInput.value.trim();
    if (!question) return toast('Type or speak a question');
    const sc = $('#sc').value,
      language = $('#lg').value;
    const body = { question, language, documentId: sc.startsWith('doc:') ? sc.slice(4) : null, sourceType: sc.startsWith('type:') ? sc.slice(5) : null };
    const b = $('#ask');
    busy(b, true, 'Thinking…');
    try {
      const r = await api('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const answer = r.answer || r.response || 'No answer returned.';
      answers.unshift({ q: question, answer, lang: language, sources: r.sources || r.citations || [] });
      render();
      qInput.value = '';
      if (cfg().auto) tts.speak(answer, language);
    } catch (e) { toast(e.message); }
    finally { busy(b, false); }
  };
  $('#ask').onclick = ask;
  qInput.addEventListener('keydown', e => { if (e.key === 'Enter') ask(); });
  el.querySelectorAll('.sg').forEach(b => b.onclick = () => { qInput.value = b.textContent;
    ask(); });
  if (SR && $('#mic')) {
    let mrec, mon = false;
    $('#mic').onclick = () => {
      if (mon) { mrec?.stop(); return; }
      mrec = new SR();
      mrec.lang = $('#lg').value;
      mrec.interimResults = false;
      mon = true;
      orbLive(true);
      $('#mic').classList.add('rec');
      mrec.onresult = e => { qInput.value = e.results[0][0].transcript;
        ask(); };
      mrec.onend = () => { mon = false;
        orbLive(false);
        $('#mic')?.classList.remove('rec'); };
      mrec.onerror = () => { mon = false;
        orbLive(false);
        $('#mic')?.classList.remove('rec');
        toast('Could not hear you'); };
      mrec.start();
    };
  }
};

pages.library = el => {
  const list = docs();
  el.innerHTML = head('Library', 'Everything saved locally on this device.') + (list.length ? list.map(d => `<div class="card"><div class="row"><h2 class="grow">${esc(d.title)}</h2><span class="tag ${d.source_type}">${d.source_type}</span></div><p class="mute">${fmt(d.created_at)} · ${d.language}</p><div class="out" lang="${(d.language || 'en').slice(0, 2)}">${esc((d.text || '').slice(0, 500))}${(d.text || '').length > 500 ? '…' : ''}</div><p></p><div class="row"><button class="pl" data-id="${d.id}"></button><a class="btn" href="#ask?doc=${d.id}">${I.ask} Ask</a><button class="x dl" data-id="${d.id}">Delete</button></div></div>`).join('') : `<div class="card empty">${orb()}<h2>Nothing saved yet</h2><p class="mute">Read a document or save a transcript to see it here.</p><a class="btn" href="#read">Go to Listen</a></div>`);
  el.querySelectorAll('.pl').forEach(btn => {
    const d = list.find(x => x.id === btn.dataset.id);
    if (d) listenBtn(btn, () => d.text, () => d.language || cfg().lang);
  });
  el.querySelectorAll('.dl').forEach(btn => btn.onclick = () => {
    delDoc(btn.dataset.id);
    toast('Deleted');
    pages.library(el);
  });
};

/* ---------- settings ---------- */
function openSettings() {
  const c = cfg(),
    dlg = $('#settings');
  dlg.innerHTML = `<h2>Settings</h2>
    <label for="s-api">Backend URL</label><input type="text" id="s-api" value="${esc(c.api)}">
    <label for="s-lang">Default language</label><select id="s-lang">${langOpts(c.lang)}</select>
    <label for="s-rate">Speech speed (${c.rate}x)</label><input type="range" id="s-rate" min="0.7" max="1.6" step="0.1" value="${c.rate}">
    <label class="row" style="margin-top:.9rem;cursor:pointer"><input type="checkbox" id="s-auto" ${c.auto ? 'checked' : ''}><span>Read answers aloud automatically</span></label>
    <p></p><div class="row"><button id="s-save">Save</button><button class="g" id="s-close">Cancel</button></div>`;
  $('#s-save').onclick = () => {
    LS.set('cfg', { api: $('#s-api').value.trim() || 'https://clear-sense.onrender.com', lang: $('#s-lang').value, size: 1, auto: $('#s-auto').checked, rate: +$('#s-rate').value });
    dlg.close();
    toast('Settings saved');
    checkBackend();
  };
  $('#s-close').onclick = () => dlg.close();
  dlg.showModal();
}

/* ---------- nav + router ---------- */
const NAV = [
  ['home', 'Home', I.home],
  ['read', 'Listen', I.read],
  ['hear', 'Caption', I.hear],
  ['ask', 'Ask', I.ask],
  ['library', 'Library', I.lib]
];

function drawNav(cur) {
  const nav = $('#nav');
  if (!nav) return;
  nav.innerHTML = `<div class="in"><a class="brand" href="#home"><svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#2563EB"/><circle cx="16" cy="16" r="6" fill="#fff"/><path d="M16 8v16M10 12v8M22 12v8" stroke="#2563EB" stroke-width="2" stroke-linecap="round"/></svg><span>Clear Sense</span></a>
    ${NAV.map(([id, label, icon]) => `<a class="l" href="#${id}" ${cur === id ? 'aria-current="page"' : ''}>${icon}<span>${label}</span></a>`).join('')}
    <div class="pill"><div class="s"><span class="dot" id="bdot"></span><span id="btxt">Checking backend…</span></div></div></div>`;
  checkBackend();
}
async function checkBackend() {
  const dot = $('#bdot'),
    txt = $('#btxt');
  if (!dot || !txt) return;
  try {
    const r = await fetch(cfg().api.replace(/\/$/, '') + '/');
    dot.className = 'dot ' + (r.ok ? 'on' : 'off');
    txt.textContent = r.ok ? 'Backend online' : 'Backend error';
  } catch {
    dot.className = 'dot off';
    txt.textContent = 'Backend offline';
  }
}

let cleanup = null;

function route() {
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  tts.stop();
  const raw = (location.hash || '#home').slice(1);
  const [name, qs] = raw.split('?');
  const key = pages[name] ? name : 'home';
  const main = $('#main');
  setMode(getMode());
  drawNav(key);
  cleanup = pages[key](main, new URLSearchParams(qs || '')) || null;
  const g = $('#gear');
  if (g) g.onclick = openSettings;
  main?.focus();
}

window.addEventListener('hashchange', route);
window.addEventListener('keydown', e => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === 's') tts.stop();
  if (k === 'l') $('#ls')?.click();
  if (k === 'm') $('#mic')?.click();
});
route();