// On-screen QWERTY keyboard for the word games.
const ROWS = ['qwertyuiop', 'asdfghjkl', '+zxcvbnm-'];

// onKey gets a letter, 'Enter' or 'Backspace', from taps or a real keyboard.
// `also` lists other keys to pass on.
export function buildKeyboard(el, onKey, { backLabel = 'Delete', also = [] } = {}) {
  ROWS.forEach((letters, r) => {
    const row = document.createElement('div');
    row.className = `krow${r === 1 ? ' mid' : ''}`;
    for (const ch of letters) {
      const key = document.createElement('button');
      key.className = 'key';
      key.dataset.key = { '+': 'Enter', '-': 'Backspace' }[ch] ?? ch;
      key.textContent = { '+': 'Enter', '-': '⌫' }[ch] ?? ch;
      if (ch === '+' || ch === '-') key.classList.add('wide');
      if (ch === '-') key.setAttribute('aria-label', backLabel);
      row.append(key);
    }
    el.append(row);
  });
  el.addEventListener('click', (e) => {
    const key = e.target.closest('.key');
    if (key) onKey(key.dataset.key);
  });
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    // Enter on a focused button presses that button, as usual.
    if (key === 'Enter' && document.activeElement?.closest('button, a')) return;
    if (!['Enter', 'Backspace', ...also].includes(key) && !/^[a-z]$/.test(key)) return;
    e.preventDefault();
    onKey(key);
  });
}
