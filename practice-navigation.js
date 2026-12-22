(() => {
 'use strict';
 const chooser = document.getElementById('practice-section');
 if (!chooser) return;
 const pages = new Set(['index.html', 'index.html?paper=2', 'paper4.html', 'paper6.html']);
 const selected = chooser.querySelector('option[selected]')?.value;
 function sync() {
  if (pages.has(selected)) chooser.value = selected;
 }
 chooser.addEventListener('change', () => {
  if (pages.has(chooser.value)) window.location.assign(chooser.value);
 });
 window.addEventListener('pageshow', sync);
 sync();
})();
