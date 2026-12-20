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
  let statusMessage = '';

  element.innerHTML =
    head(
      'Hear it for me',
      'Live captions from your microphone. Stop when done, then save the transcript to ask questions later.'
    ) +
    `<div class="hero">${orb()}<p class="mute" id="orb-hint">The orb glows while Clear Sense is listening.</p></div>
  <div class="card glass"><div class="row"><div><label for="lg" style="margin-top:0">Spoken language</label><select id="lg">${langOpts(cfg().lang)}</select></div>
  <div><label for="sz" style="margin-top:0">Caption size</label><input id="sz" type="range" min="0.8" max="2.2" step="0.1" value="1"></div></div>
  <p></p><div class="row"><button id="st" class="big">${I.mic} Start captions</button><span id="nsr" class="mute"></span></div>
  <p class="mute" id="hear-status" role="status" aria-live="polite" hidden></p></div>
  <div class="caps glass" id="caps" aria-live="polite" lang="hi"><p class="i">Captions will appear here…</p></div>
  <div class="grid2"><div class="card"><h2>Type to reply</h2><p class="mute">Show large text to the person you are talking with.</p><div class="row"><input class="grow" type="text" id="rp" placeholder="Type a message…"><button id="rs">Show</button></div><p></p>
    <div class="chips">${['Please speak slowly', 'Could you repeat that?', 'Please write it down', 'Thank you!'].map(text => `<button class="g qp">${text}</button>`).join('')}</div><div class="say glass" id="say" hidden></div></div></div>
  <div class="card" id="save" hidden><h2>Save this conversation</h2>
    <label for="ti">Title</label><input type="text" id="ti" placeholder="e.g. Doctor visit, 19 Dec">
    <label for="su">Summary (optional)</label><textarea id="su" style="min-height:70px"></textarea>
    <label for="ai">Action items (optional, one per line)</label><textarea id="ai" style="min-height:70px"></textarea><p></p>
    <div class="row"><button id="sv">Save to Clear Sense</button><button class="g" id="dl">Download .txt</button><button class="g" id="cl">Clear</button></div><div id="msg"></div></div>`;

  const captions = $('#caps');
  const reply = $('#rp');
  const statusEl = $('#hear-status');
  const transcript = () => finals.join('\n');

  const setStatus = message => {
    statusMessage = message || '';
    statusEl.hidden = !statusMessage;
    statusEl.textContent = statusMessage;
  };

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
  element.querySelectorAll('.qp').forEach(button => (button.onclick = () => show(button.textContent)));

  if (!SR) {
    $('#nsr').textContent =
      'Live captions are not supported in this browser — recording mode will be used and sent for transcription when you stop.';
  }
  $('#sz').oninput = event => captions.style.setProperty('--cs', event.target.value);

  const paint = () => {
    const emptyText = statusMessage
      ? statusMessage
      : active
        ? 'Listening…'
        : 'Captions will appear here…';

    captions.innerHTML =
      finals.map(text => `<p>${esc(text)}</p>`).join('') +
      (interim ? `<p class="i">${esc(interim)}</p>` : '') ||
      `<p class="i">${esc(emptyText)}</p>`;
    captions.scrollTop = captions.scrollHeight;
    $('#save').hidden = !finals.length || active;
  };

  const stop = (options = {}) => {
    const { abortRecorder = false, keepStatus = false } = options;
    active = false;
    orbLive(false);
    interim = '';
    if (!keepStatus) setStatus('');

    if (recorder) {
      const currentRecorder = recorder;
      recorder = null;
      currentRecorder.onresult = null;
      currentRecorder.onend = null;
      currentRecorder.onerror = null;
      try {
        abortRecorder ? currentRecorder.abort() : currentRecorder.stop();
      } catch {}
    }

    if (mediaRecorder) {
      const currentMedia = mediaRecorder;
      mediaRecorder = null;
      try {
        if (currentMedia.state !== 'inactive') currentMedia.stop();
      } catch {}
    }

    $('#st').innerHTML = I.mic + ' Start captions';
    $('#st').classList.remove('rec');
    $('#st').disabled = false;
    paint();
  };

  const handleMicBlocked = () => {
    const msg =
      'Microphone permission is blocked. Allow mic access in your browser settings and try Start captions again.';
    setStatus(msg);
    toast('Microphone permission is blocked');
    stop({ abortRecorder: true, keepStatus: true });
  };

  $('#st').onclick = async () => {
    if (active) return stop();

    const language = $('#lg').value;
    captions.lang = language.slice(0, 2);
    interim = '';
    setStatus('');
    active = true;
    orbLive(true);
    $('#st').innerHTML = I.stop + ' Stop';
    $('#st').classList.add('rec');
    paint();

    if (SR) {
      try {
        const srInstance = new SR();
        recorder = srInstance;
        srInstance.lang = language;
        srInstance.continuous = true;
        srInstance.interimResults = true;

        srInstance.onresult = event => {
          if (!active || recorder !== srInstance) return;
          interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const text = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              const cleaned = text.trim();
              if (cleaned) finals.push(cleaned);
            } else {
              interim += text;
            }
          }
          paint();
        };

        srInstance.onend = () => {
          if (active && recorder === srInstance) {
            try {
              srInstance.start();
            } catch {
              stop({ keepStatus: true });
            }
          }
        };

        srInstance.onerror = event => {
          if (recorder !== srInstance) return;
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            handleMicBlocked();
            return;
          }
          if (event.error === 'audio-capture') {
            setStatus('No microphone was detected on this device.');
            toast('No microphone detected');
            stop({ abortRecorder: true, keepStatus: true });
            return;
          }
          if (event.error !== 'no-speech' && event.error !== 'aborted') {
            setStatus(`Speech recognition issue (${event.error}). Try again or use typed replies.`);
            toast('Caption error occurred');
            stop({ abortRecorder: true, keepStatus: true });
          }
        };

        srInstance.start();
      } catch (err) {
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          handleMicBlocked();
        } else {
          setStatus('Could not start live captions in this browser.');
          toast('Could not start captions');
          stop({ abortRecorder: true, keepStatus: true });
        }
      }
    } else {
      try {
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
          setStatus('Audio recording is not supported in this browser.');
          toast('Recording unavailable');
          stop({ keepStatus: true });
          return;
        }

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!active) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        const mrInstance = new MediaRecorder(stream);
        mediaRecorder = mrInstance;
        chunks = [];

        mrInstance.ondataavailable = event => {
          if (event.data && event.data.size > 0) chunks.push(event.data);
        };

        mrInstance.onstop = async () => {
          stream.getTracks().forEach(track => track.stop());
          if (!chunks.length) {
            setStatus('');
            paint();
            return;
          }

          setStatus('Transcribing audio…');
          $('#st').disabled = true;
          paint();

          const mimeType = mrInstance.mimeType || 'audio/webm';
          const formData = new FormData();
          formData.append('audio', new Blob(chunks, { type: mimeType }), 'recording.webm');
          formData.append('language', language);
          chunks = [];

          try {
            const result = await api('/api/transcribe', { method: 'POST', body: formData });
            if (result?.transcript) {
              finals.push(result.transcript.trim());
              setStatus('');
            } else {
              setStatus('Server transcription is not enabled yet.');
              toast('Server transcription is not enabled yet');
            }
          } catch (error) {
            setStatus(error.message || 'Transcription failed.');
            toast(error.message || 'Transcription failed');
          } finally {
            $('#st').disabled = false;
            paint();
          }
        };

        mrInstance.start();
      } catch (err) {
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          handleMicBlocked();
        } else {
          setStatus('Microphone unavailable or blocked.');
          toast('Microphone unavailable');
          stop({ keepStatus: true });
        }
      }
    }
  };

  $('#cl').onclick = () => {
    finals = [];
    interim = '';
    setStatus('');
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
    const actionItems = $('#ai').value
      .split('\n')
      .map(text => text.trim())
      .filter(Boolean);
    const summary = $('#su').value.trim() || null;
    const language = $('#lg').value;
    const button = $('#sv');
    busy(button, true, 'Saving…');
    try {
      const result = await api('/api/save-transcript', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          transcript: transcript(),
          language,
          summary,
          action_items: actionItems
        })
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
    stop({ abortRecorder: true });
  };
}