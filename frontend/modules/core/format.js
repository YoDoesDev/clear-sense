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

const SUBSCRIPT_MAP = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉'
};

const toSubscripts = digits => String(digits).replace(/\d/g, d => SUBSCRIPT_MAP[d] ?? d);

export function cleanOcrText(raw) {
  let text = String(raw ?? '');
  // Strip $$...$$ and $...$ math delimiters
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, '$1').replace(/\$([^$\n]+?)\$/g, '$1');
  // Unwrap common LaTeX text/chemistry macros like \text{PbCl}, \mathrm{...}, \ce{...}
  text = text.replace(/\\(?:text|mathrm|mathbf|mathit|ce)\{([^{}]*)\}/g, '$1');
  // Convert subscripts like _2 or _{2} into readable subscript digits (e.g. PbCl₂)
  text = text.replace(/_\{?([0-9]+)\}?/g, (_, digits) => toSubscripts(digits));
  // Remove leftover simple LaTeX commands and stray braces
  text = text.replace(/\\([a-zA-Z]+)/g, '$1').replace(/[{}]/g, '');
  return text.trim();
}