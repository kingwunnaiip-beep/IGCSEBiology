(() => {
  'use strict';

  const toggle = document.getElementById('theory-panel-toggle');
  const panel = document.getElementById('theory-side-panel');
  const questionNav = document.getElementById('theory-question-nav');

  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    const label = open ? 'Hide side panel' : 'Show side panel';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
  }

  function closeOnEscape(event) {
    if (event.key !== 'Escape' || event.defaultPrevented || panel.hidden) return;
    event.stopPropagation();
    setOpen(false);
    toggle.focus({ preventScroll: true });
  }

  toggle.addEventListener('click', () => {
    const opening = panel.hidden;
    setOpen(opening);
    (opening ? panel : toggle).focus({ preventScroll: true });
  });
  toggle.addEventListener('keydown', closeOnEscape);
  panel.addEventListener('keydown', closeOnEscape);
  questionNav.addEventListener('click', event => {
    if (event.target.closest('button')) setOpen(false);
  });
})();
