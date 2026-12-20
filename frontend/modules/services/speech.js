import { cfg } from '../core/storage.js';
import { I } from '../components/icons.js';
import { orbLive } from '../components/ui.js';

export const hasTTS = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export const SR = typeof window !== 'undefined'
  ? (window.SpeechRecognition || window.webkitSpeechRecognition)
  : null;

export const tts = {
  id: 0,
  // Split text into sentences so that pauses and longer utterances are
  // predictable across browser speech engines.
  speak(text, lang, done) {
    this.stop();
    const me = ++this.id;
    const parts = (String(text || '').match(/[^.!?।\n]+[.!?।]*/g) || [String(text || '')]);
    let i = 0;
    const next = () => {
      if (me !== this.id) return;
      if (i >= parts.length || !hasTTS()) return done && done();
      const utterance = new SpeechSynthesisUtterance(parts[i++]);
      utterance.lang = lang;
      utterance.rate = cfg().rate;
      utterance.onend = next;
      utterance.onerror = () => me === this.id && done && done();
      window.speechSynthesis.speak(utterance);
    };
    next();
  },
  stop() {
    this.id++;
    if (hasTTS()) window.speechSynthesis.cancel();
  }
};

export function listenBtn(button, getText, getLang) {
  let on = false;
  const set = value => {
    on = value;
    button.innerHTML = on ? I.stop + ' Stop' : I.play + ' Listen';
    button.setAttribute('aria-pressed', on);
    orbLive(on);
  };
  set(false);
  button.onclick = () => {
    if (on) {
      tts.stop();
      set(false);
    } else {
      set(true);
      tts.speak(getText(), getLang(), () => set(false));
    }
  };
  return () => {
    set(true);
    tts.speak(getText(), getLang(), () => set(false));
  };
}

export function attachInputDiagnostics(input, label) {
  if (!input || input.dataset.csDiag) return;
  input.dataset.csDiag = '1';
  ['keydown', 'beforeinput', 'input'].forEach(eventName => {
    input.addEventListener(eventName, event => {
      if (eventName === 'keydown' && (event.metaKey || event.ctrlKey || event.altKey)) return;
      console.debug(`[ClearSense ${label}] ${eventName}`, {
        key: event.key,
        inputType: event.inputType,
        data: event.data,
        isTrusted: event.isTrusted,
        defaultPrevented: event.defaultPrevented,
        activeId: document.activeElement?.id || null,
        value: input.value
      });
    });
  });
}
