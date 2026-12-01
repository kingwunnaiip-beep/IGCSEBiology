(() => {
  'use strict';

  window.createPracticePanel = ({ toggle, panel, questionNav, onChange }) => {
    function setOpen(open) {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      const label = open ? 'Hide side panel' : 'Show side panel';
      toggle.setAttribute('aria-label', label);
      toggle.title = label;
    }

    function changeOpen(open) {
      setOpen(open);
      onChange?.();
    }

    function closeOnEscape(event) {
      if (event.key !== 'Escape' || event.defaultPrevented || panel.hidden) return;
      event.stopPropagation();
      changeOpen(false);
      toggle.focus({ preventScroll: true });
    }

    toggle.addEventListener('click', () => {
      const opening = panel.hidden;
      changeOpen(opening);
      (opening ? panel : toggle).focus({ preventScroll: true });
    });
    toggle.addEventListener('keydown', closeOnEscape);
    panel.addEventListener('keydown', closeOnEscape);
    questionNav.addEventListener('click', event => {
      if (!panel.hidden && event.target.closest('button')) changeOpen(false);
    });
    return { setOpen };
  };

  const panel = document.getElementById('theory-side-panel');
  if (panel) {
    window.createPracticePanel({
      panel,
      toggle: document.getElementById('theory-panel-toggle'),
      questionNav: document.getElementById('theory-question-nav'),
    });
  }
})();
