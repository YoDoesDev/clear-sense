export function bindVoiceShortcuts({ onSpeakQuestion, onListen, onStop }) {
  const onKeyDown = event => {
    // Ignore shortcuts when typing into inputs, textareas, selects, or editable elements
    const target = event.target;
    const isTypingField =
      target instanceof HTMLElement &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    if (isTypingField || event.metaKey || event.ctrlKey || event.altKey || event.repeat) {
      return;
    }

    switch (event.key.toLowerCase()) {
      case 'm':
        event.preventDefault();
        onSpeakQuestion?.();
        break;
      case 'l':
        event.preventDefault();
        onListen?.();
        break;
      case 's':
        event.preventDefault();
        onStop?.();
        break;
    }
  };

  window.addEventListener('keydown', onKeyDown);

  // Return cleanup so route/view teardown removes the listener cleanly
  return () => {
    window.removeEventListener('keydown', onKeyDown);
  };
}