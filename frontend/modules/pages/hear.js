import { $, esc } from '../core/dom.js';
import { api } from '../core/api.js';
import { addDoc, cfg, langOpts } from '../core/storage.js';
import { busy } from '../core/format.js';
import { I } from '../components/icons.js';
import { head } from '../components/page-header.js';
import { orb, toast, orbLive } from '../components/ui.js';
import { SR, attachInputDiagnostics } from '../services/speech.js';

export function renderHear(element) {
  let recorder;
  let mediaRecorder;
  let chunks = [];
  let active = false;
  let finals = [];
  let interim = '';

  element.innerHTML = head('Hear it for me', 'Live captions from your microphone. Stop when done, then save the transcript to ask questions later.') + `<div class="hero">${orb()}<p class="mute">The orb glows while Clear Sense is listening.</p></div>
  <div class="card glass"><div class="row"><div><label for="lg" style="margin-top:0">Spoken language</label><select id="lg">${langOpts(cfg().lang)}</select></div>
  <div><label for="sz" style="margin-top:0">Caption size</label><input id="sz" type="range" min="0.8" max="2.2" step="0.1" value="1"></div></div>
  <p></p><div class="row"><button id="st" class="big">${I.mic} Start captions</button><span id="nsr" class="mute"></span></div></div>
  <div class="caps glass" id="caps" aria-live="polite" lang="hi"><p class="i">Captions will appear here…</p></div>
  <div class="grid2"><div class="card"><h2>Type to reply</h2><p class="mute">Show large text to the person you are talking with.</p><div class="row"><input class="grow" type="text" id="rp" placeholder="Type a message…"><button id="rs">Show</button></div><p></p>
    <div class="chips">${['Please speak slowly', 'Could you repeat that?', 'Please write it down', 'Thank you!'].map(text => `<button class="g qp">${text}</button>`).join('')}</div><div class="say glass" id="say" hidden></div></div>
  <div class="card"><h2>Sound-word alert</h2><p class="mute">Screen flashes and phone vibrates when this word is heard (e.g. your name).</p><input type="text" id="kw" placeholder="e.g. Rahul"><p></p><span class="tag" id="kws">Alert off</span></div></div>
  <div class="card" id="save" hidden><h2>Save this conversation</h2>
    <label for="ti">Title</label><input type="text" id="ti" placeholder="e.g. Doctor visit, 19 Dec">
    <label for="su">Summary (optional)</label><textarea id="su" style="min-height:70px"></textarea>
    <label for="ai">Action items (optional, one per line)</label><textarea id="ai" style="min-height:70px"></textarea><p></p>
    <div class="row"><button id="sv">Save to Clear Sense</button><button class="g" id="dl">Download .txt</button><button class="g" id="cl">Clear</button></div><div id="msg"></div></div>`;

  const captions = $('#caps');
  const reply = $('#rp');
  const transcript = () => finals.join('\n');

  attachInputDiagnostics(reply, 'rp');
  const show = text => {
    const box = $('#say');
    box.hidden = false;
    box.textContent = text;
  };
  $('#rs').onclick = () => reply.value.trim() && show(reply.value.trim());
  reply.addEventListener('keydown', event => {
    if (event.key === 'Enter') $('#rs').click();
  });
  element.querySelectorAll('.qp').forEach(button => button.onclick = () => show(button.textContent));
  $('#kw').oninput = event => {
    $('#kws').textContent = event.target.value.trim()
      ? 'Listening for “' + event.target.value.trim() + '”'
      : 'Alert off';
  };

  let lastHit = 0;
  const triggerAlert = matchedKeyword => {
    lastHit = Date.now();
    document.body.classList.remove('flash');
    void document.body.offsetWidth;
    document.body.classList.add('flash');

    const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
    if (canVibrate) {
      try {
        navigator.vibrate([200, 100, 200]);
      } catch {}
    }

    toast(
      canVibrate
        ? `Heard “${matchedKeyword}”`
        : `Heard “${matchedKeyword}” (vibration unavailable on this device)`
    );
    setTimeout(() => document.body.classList.remove('flash'), 2800);
  };

  const check = text => {
    const rawKeyword = $('#kw').value.trim();
    const keyword = rawKeyword.toLowerCase();
    if (!keyword || !text) return;
    if (text.toLowerCase().includes(keyword) && Date.now() - lastHit > 4000) {
      triggerAlert(rawKeyword);
    }
  };

  if (!SR) $('#nsr').textContent = 'Live captions are not supported in this browser — recording mode will be used (needs server transcription).';
  $('#sz').oninput = event => captions.style.setProperty('--cs', event.target.value);

  const paint = () => {
    captions.innerHTML = finals.map(text => `<p>${esc(text)}</p>`).join('')
      + (interim ? `<p class="i">${esc(interim)}</p>` : '')
      || '<p class="i">Listening…</p>';
    captions.scrollTop = captions.scrollHeight;
    $('#save').hidden = !finals.length || active;
  };

  const stop = () => {
    orbLive(false);
    active = false;
    recorder && recorder.stop();
    mediaRecorder && mediaRecorder.state !== 'inactive' && mediaRecorder.stop();
    $('#st').innerHTML = I.mic + ' Start captions';
    $('#st').classList.remove('rec');
    paint();
  };

  $('#st').onclick = async () => {
    if (active) return stop();
    const language = $('#lg').value;
    captions.lang = language.slice(0, 2);
    active = true;
    orbLive(true);
    $('#st').innerHTML = I.stop + ' Stop';
    $('#st').classList.add('rec');
    $('#save').hidden = true;
    paint();

    if (SR) {
      recorder = new SR();
      recorder.lang = language;
      recorder.continuous = true;
      recorder.interimResults = true;
      recorder.onresult = event => {
        interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const text = event.results[i][0].transcript;
          event.results[i].isFinal ? finals.push(text.trim()) : interim += text;
          check(text);
        }
        paint();
      };
      recorder.onend = () => {
        if (active) try { recorder.start(); } catch {}
      };
      recorder.onerror = event => {
        if (event.error === 'not-allowed') {
          toast('Microphone permission is blocked');
          stop();
        }
      };
      recorder.start();
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(stream);
        chunks = [];
        mediaRecorder.ondataavailable = event => chunks.push(event.data);
        mediaRecorder.onstop = async () => {
          stream.getTracks().forEach(track => track.stop());
          const formData = new FormData();
          formData.append('audio', new Blob(chunks, { type: mediaRecorder.mimeType }), 'recording.webm');
          formData.append('language', language);
          try {
            const result = await api('/api/transcribe', { method: 'POST', body: formData });
            if (result.transcript) finals.push(result.transcript);
            else toast('Server transcription is not enabled yet');
          } catch (error) {
            toast(error.message);
          }
          paint();
        };
        mediaRecorder.start();
      } catch {
        toast('Microphone permission is blocked');
        stop();
      }
    }
  };

  $('#cl').onclick = () => {
    finals = [];
    interim = '';
    paint();
  };
  $('#dl').onclick = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([transcript()], { type: 'text/plain' }));
    link.download = ($('#ti').value || 'transcript') + '.txt';
    link.click();
  };
  $('#sv').onclick = async () => {
    const title = $('#ti').value.trim();
    if (!title) return toast('Give it a title first');
    const actionItems = $('#ai').value.split('\n').map(text => text.trim()).filter(Boolean);
    const summary = $('#su').value.trim() || null;
    const language = $('#lg').value;
    const button = $('#sv');
    busy(button, true, 'Saving…');
    try {
      const result = await api('/api/save-transcript', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, transcript: transcript(), language, summary, action_items: actionItems })
      });
      addDoc({
        id: result.document.id,
        title,
        source_type: 'transcript',
        language,
        created_at: result.document.created_at,
        text: transcript(),
        summary,
        action_items: actionItems,
        chunks: result.chunkCount
      });
      $('#msg').innerHTML = `<p>Saved ✔ <a href="#ask?doc=${result.document.id}">Ask about this conversation →</a></p>`;
    } catch (error) {
      $('#msg').innerHTML = `<div class="err">${esc(error.message)}</div>`;
    } finally {
      busy(button, false);
    }
  };

  return () => {
    active = false;
    recorder && recorder.abort();
    mediaRecorder && mediaRecorder.state !== 'inactive' && mediaRecorder.stop();
  };
}