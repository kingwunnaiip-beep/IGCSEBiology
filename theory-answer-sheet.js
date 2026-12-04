(() => {
  'use strict';

  window.createTheoryAnswerSheet = (part, savedAnswer, onInkChange, onTextChange) => {
    const area = document.createDocumentFragment();
    const heading = document.createElement('div');
    heading.className = 'theory-answer-heading';

    const label = document.createElement('span');
    label.textContent = part.options ? 'Your working or notes' : 'Your answer';

    const actions = document.createElement('div');
    actions.className = 'theory-answer-actions';
    const write = document.createElement('button');
    write.type = 'button';
    write.textContent = 'Write on sheet';
    write.setAttribute('aria-label', `Write on sheet for ${part.label}`);
    write.addEventListener('click', () => window.PageAnnotations?.startWriting?.());
    actions.append(write);
    heading.append(label, actions);
    area.append(heading);

    if (savedAnswer.trim()) {
      const previous = document.createElement('details');
      previous.className = 'theory-previous-answer';
      const summary = document.createElement('summary');
      summary.textContent = 'Previous typed answer';
      const answer = document.createElement('pre');
      answer.textContent = savedAnswer;
      previous.append(summary, answer);
      area.append(previous);
    }

    const sheet = document.createElement('div');
    sheet.id = 'answer-' + part.id.replace(/[^\w-]/g, '-');
    sheet.className = 'theory-answer-sheet';
    sheet.setAttribute('data-annotation-sheet', '');
    sheet.setAttribute('role', 'region');
    sheet.setAttribute('aria-label', `Lined answer sheet for ${part.label}`);
    sheet.style.setProperty('--answer-line-count', 2 * part.marks);
    sheet.addEventListener('practice-answer-ink-change', onInkChange);
    area.append(sheet);

    if (onTextChange) {
      const typed = document.createElement('div');
      typed.className = 'theory-typed-answer';
      typed.id = `${sheet.id}-typed`;
      typed.hidden = true;
      const editor = document.createElement('textarea');
      editor.setAttribute('aria-label', `Typed answer for ${part.label}`);
      editor.rows = 3;
      editor.value = savedAnswer;
      editor.addEventListener('input', () => onTextChange(editor.value));

      const type = document.createElement('button');
      type.type = 'button';
      type.textContent = 'Type an answer';
      type.setAttribute('aria-label', `Type an answer for ${part.label}`);
      type.setAttribute('aria-controls', typed.id);
      type.setAttribute('aria-expanded', 'false');
      function setEditorOpen(open) {
        typed.hidden = !open;
        type.setAttribute('aria-expanded', String(open));
        if (open) editor.focus();
      }
      type.addEventListener('click', () => setEditorOpen(typed.hidden));
      editor.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || event.isComposing) return;
        event.preventDefault();
        setEditorOpen(false);
        type.focus();
      });
      actions.append(type);
      typed.append(editor);
      area.insertBefore(typed, sheet);
    }
    return area;
  };
})();
