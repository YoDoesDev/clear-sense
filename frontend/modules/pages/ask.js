import { $, esc } from '../core/dom.js';
import { api } from '../core/api.js';
import { cfg, docs, langOpts } from '../core/storage.js';
import { busy, cleanOcrText } from '../core/format.js';
import { I } from '../components/icons.js';
import { head } from '../components/page-header.js';
import { orb, toast, orbLive } from '../components/ui.js';
import { SR, tts, listenBtn } from '../services/speech.js';

/**
 * Render grounded note Q&A, including optional document/source-type scopes,
 * browser voice input, native-script speech, and source excerpts.
 */
export function renderAsk(element, query) {
  const saved = docs();
  const docTitleById = new Map(saved.map(d => [d.id, d.title]));
  const preselected = query.get('doc');
  const answers = [];
  let microphoneRecognition;
  let microphoneOn = false;

  element.innerHTML = head('Ask your notes', 'Answers come only from what you have saved. Spoken in native script, shown in Hinglish and English.') + `<div class="hero">${orb()}<p class="mute">Press <kbd>M</kbd> to ask by voice.</p></div>
  <div class="card glass"><div class="row"><div class="grow"><label for="sc" style="margin-top:0">Ask about</label><select id="sc"><option value="">Everything I saved</option><option value="type:document">All documents</option><option value="type:image">All photos</option><option value="type:transcript">All conversations</option>${saved.map(document => `<option value="doc:${document.id}" ${document.id === preselected ? 'selected' : ''}>${esc(document.title)}</option>`).join('')}</select></div>
  <div><label for="lg" style="margin-top:0">Answer language</label><select id="lg">${langOpts(cfg().lang)}</select></div></div>
  <label for="q">Your question</label><div class="row"><input class="grow" type="text" id="q" placeholder="e.g. What is the due date? / अंतिम तारीख क्या है?">${SR ? `<button class="g" id="mic" aria-label="Speak your question">${I.mic}</button>` : ''}<button id="ask">${I.ask} Ask</button></div>
  <p></p><div class="row">${['Summarize this in simple words', 'What are the important dates and amounts?', 'What do I need to do next?'].map(text => `<button class="g sg">${text}</button>`).join('')}</div></div><div id="out"></div>`;

  const questionInput = $('#q');

  const formatSourceLabel = source => {
    if (source.title) return source.title;
    if (source.document_id && docTitleById.get(source.document_id)) {
      return docTitleById.get(source.document_id);
    }
    if (typeof source.chunk_index === 'number') {
      return `Excerpt #${source.chunk_index + 1}`;
    }
    return source.source_type || 'Saved note';
  };

  const render = () => {
    $('#out').innerHTML = answers.map((answer, index) => `<div class="card ans"><p class="q">${esc(answer.q)}</p><p class="speak" lang="${answer.lang.slice(0, 2)}" style="white-space:pre-line">${esc(answer.answer)}</p><div class="row"><button class="pl" data-i="${index}"></button><button class="g cp" data-i="${index}">Copy</button></div>${answer.sources?.length ? `<details style="margin-top:.8rem"><summary>Sources (${answer.sources.length})</summary>${answer.sources.map(source => `<div class="src"><strong>${esc(formatSourceLabel(source))}</strong><p class="mute">${esc(cleanOcrText(source.content || source.text || ''))}</p></div>`).join('')}</details>` : ''}</div>`).join('');

    element.querySelectorAll('.pl').forEach(button => {
      const answer = answers[+button.dataset.i];
      listenBtn(button, () => answer.speakText || answer.answer, () => answer.lang);
    });
    element.querySelectorAll('.cp').forEach(button => {
      button.onclick = () => navigator.clipboard.writeText(answers[+button.dataset.i].answer).then(() => toast('Copied'));
    });
  };

  const ask = async () => {
    const question = questionInput.value.trim();
    if (!question) return toast('Type or speak a question');
    const scope = $('#sc').value;
    const language = $('#lg').value;
    const body = {
      question,
      language,
      documentId: scope.startsWith('doc:') ? scope.slice(4) : null,
      sourceType: scope.startsWith('type:') ? scope.slice(5) : null
    };
    const button = $('#ask');
    busy(button, true, 'Thinking…');
    try {
      const response = await api('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const speakText = cleanOcrText(response.speak || response.display || response.answer || response.response || '');
      const displayParts = [response.display, response.display_roman]
        .map(part => cleanOcrText(part || ''))
        .filter((part, idx, arr) => part && arr.indexOf(part) === idx);
      const displayText = displayParts.length
        ? displayParts.join('\n')
        : cleanOcrText(response.answer || response.response || 'No answer returned.');

      answers.unshift({
        q: question,
        answer: displayText,
        speakText: speakText || displayText,
        lang: language,
        sources: Array.isArray(response.sources) ? response.sources : (response.citations || [])
      });
      render();
      questionInput.value = '';
      if (cfg().auto && (speakText || displayText)) tts.speak(speakText || displayText, language);
    } catch (error) {
      const message = error.status === 429
        ? (error.message || 'Too many requests. Please wait a few minutes and try again.')
        : (error.message || 'Something went wrong. Please try again.');
      toast(message);
    } finally {
      busy(button, false);
    }
  };

  const toggleMic = () => {
    if (!SR || !$('#mic')) return;
    if (microphoneOn) {
      microphoneRecognition?.stop();
      return;
    }
    microphoneRecognition = new SR();
    microphoneRecognition.lang = $('#lg').value;
    microphoneRecognition.interimResults = false;
    microphoneOn = true;
    orbLive(true);
    $('#mic').classList.add('rec');
    microphoneRecognition.onresult = event => {
      questionInput.value = event.results[0][0].transcript;
      ask();
    };
    microphoneRecognition.onend = () => {
      microphoneOn = false;
      orbLive(false);
      $('#mic')?.classList.remove('rec');
    };
    microphoneRecognition.onerror = () => {
      microphoneOn = false;
      orbLive(false);
      $('#mic')?.classList.remove('rec');
      toast('Could not hear you');
    };
    microphoneRecognition.start();
  };

  $('#ask').onclick = ask;
  questionInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') ask();
  });
  element.querySelectorAll('.sg').forEach(button => button.onclick = () => {
    questionInput.value = button.textContent;
    ask();
  });
  if ($('#mic')) $('#mic').onclick = toggleMic;

  const onKeyDown = event => {
    const target = event.target;
    const isTyping =
      target instanceof HTMLElement &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    if (isTyping || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    if (event.key.toLowerCase() === 'm') {
      event.preventDefault();
      toggleMic();
    }
  };

  window.addEventListener('keydown', onKeyDown);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    microphoneOn = false;
    orbLive(false);
    microphoneRecognition?.abort();
  };
}
