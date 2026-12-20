import { $ } from '../core/dom.js';

export const orb = () => '<div class="orb" id="orb" aria-hidden="true"></div>';

export const orbLive = on => $('#orb')?.classList.toggle('live', on);

let toastTimer;

export const toast = message => {
  const element = $('#toast');
  if (!element) return;
  element.textContent = message;
  element.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.style.display = 'none', 3800);
};
