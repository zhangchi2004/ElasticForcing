'use strict';
(() => {
  const button = document.getElementById('copy-bibtex');
  const code = document.getElementById('bibtex');
  const status = document.getElementById('copy-status');
  if (!button || !code || !status) return;
  button.addEventListener('click', async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(code.textContent);
      status.textContent = 'BibTeX copied.';
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(code);
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'BibTeX selected. Press Ctrl+C or Command+C to copy.';
    }
  });
})();
