import { $ } from '../core/dom.js';
import { esc } from '../core/dom.js';
import { api } from '../core/api.js';
import { cfg, docs, langOpts } from '../core/storage.js';
import { busy, cleanOcrText } from '../core/format.js';
import { I } from '../components/icons.js';
import { head } from '../components/page-header.js';
import { orb, toast, orbLive } from '../components/ui.js';
import { SR, tts, listenBtn } from '../services/speech.js';

export function renderAsk(element, query) {
  const saved = docs();
  const preselected = query.get('doc');
  const answers = [];

  element.innerHTML = head('Ask your notes', 'Answers come only from what you have saved. Spoken in native script, shown in Hinglish and English.') + `<div class="hero">${orb()}<p class="mute">Press <kbd>M</kbd> to ask by voice.</p></div>
  <div class="card glass"><div class="row"><div class="grow"><label for="sc" style="margin-top:0">Ask about</label><select id="sc"><option value="">Everything I saved</option><option value="type:document">All documents</option><option value="type:image">All photos</option><option value="type:transcript">All conversations</option>${saved.map(document => `<option value="doc:${document.id}" ${document.id === preselected ? 'selected' : ''}>${esc(document.title)}</option>`).join('')}</select></div>
  <div><label for="lg" style="margin-top:0">Answer language</label><select id="lg">${langOpts(cfg().lang)}</select></div></div>
  <label for="q">Your question</label><div class="row"><input class="grow" type="text" id="q" placeholder="e.g. What is the due date? / अंतिम तारीख क्या है?">${SR ? `<button class="g" id="mic" aria-label="Speak your question">${I.mic}</button>` : ''}<button id="ask">${I.ask} Ask</button></div>
  <p></p><div class="row">${['Summarize this in simple words', 'What are the important dates and amounts?', 'What do I need to do next?'].map(text => `<button class="g sg">${text}</button>`).join('')}</div></div><div id="out"></div>`;

  const questionInput = $('#q');

  const render = () => {
    $('#out').innerHTML = answers.map((answer, index) => `<div class="card ans"><p class="q">${esc(answer.q)}</p><p class="speak" lang="${answer.lang.slice(0, 2)}">${esc(answer.answer)}</p><div class="row"><button class="pl" data-i="${index}"></button><button class="g cp" data-i="${index}">Copy</button></div>${answer.sources?.length ? `<details style="margin-top:.8rem"><summary>Sources (${answer.sources.length})</summary>${answer.sources.map(source => `<div class="src"><strong>${esc(source.title || source.source_type || 'Source')}</strong><p class="mute">${esc(cleanOcrText(source.content || source.text || ''))}</p></div>`).join('')}</details>` : ''}</div>`).join('');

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
      const displayText = cleanOcrText(
        response.display
        || [response.speak, response.display_roman].filter(Boolean).join('\n')
        || response.speak
        || response.answer
        || response.response
        || 'No answer returned.'
      );
      answers.unshift({
        q: question,
        answer: displayText,
        speakText: speakText || displayText,
        lang: language,
        sources: response.sources || response.citations || []
      });
      render();
      questionInput.value = '';
      if (cfg().auto && (speakText || displayText)) tts.speak(speakText || displayText, language);
    } catch (error) {
      toast(error.message);
    } finally {
      busy(button, false);
    }
  };

  $('#ask').onclick = ask;
  questionInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') ask();
  });
  element.querySelectorAll('.sg').forEach(button => button.onclick = () => {
    questionInput.value = button.textContent;
    ask();
  });

  if (SR && $('#mic')) {
    let microphoneRecognition;
    let microphoneOn = false;
    $('#mic').onclick = () => {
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
  }
}