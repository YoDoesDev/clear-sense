const icon = data => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${data}</svg>`;

export const I = {
  home: icon('<path d="M3 11l9-8 9 8M5 10v10h14V10"/>'),
  read: icon('<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>'),
  hear: icon('<path d="M6 8a6 6 0 0112 0c0 5-3 5-3 9a3 3 0 01-6 0"/><path d="M9 8a3 3 0 016 0"/>'),
  ask: icon('<path d="M21 12a8 8 0 01-11.6 7.1L3 21l1.9-6.4A8 8 0 1121 12z"/>'),
  lib: icon('<path d="M4 4h5v16H4zM11 4h5v16h-5zM18 5l3 .8-3.6 14.2-3-.8"/>'),
  gear: icon('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'),
  play: icon('<path d="M6 4l14 8-14 8z"/>'),
  stop: icon('<rect x="5" y="5" width="14" height="14" rx="2"/>'),
  mic: icon('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v4"/>')
};
