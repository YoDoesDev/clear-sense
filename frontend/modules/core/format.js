export const fmt = value => new Date(value).toLocaleDateString(
  undefined,
  { day: 'numeric', month: 'short', year: 'numeric' }
);

export const busy = (button, on, text) => {
  button.disabled = on;
  if (on) {
    button.dataset.t = button.innerHTML;
    button.innerHTML = '<span class="sp"></span> ' + text;
  } else if (button.dataset.t) {
    button.innerHTML = button.dataset.t;
  }
};
