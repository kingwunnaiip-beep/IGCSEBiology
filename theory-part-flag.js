(() => {
  'use strict';

  window.createTheoryPartFlag = (label, flagged, onToggle) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'theory-part-flag';
    button.setAttribute('aria-label', `Flag part ${label}`);
    button.setAttribute('aria-pressed', String(flagged));
    button.title = `Flag part ${label}`;
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m12 3 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    button.addEventListener('click', onToggle);
    return button;
  };
})();
