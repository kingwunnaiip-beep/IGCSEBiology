(() => {
  'use strict';

  window.createTheoryAnswerSheet = (part, savedAnswer, onInkChange, onTextChange) => {
    const area = document.createDocumentFragment();
    const heading = document.createElement('div');
    heading.className = 'theory-answer-heading';

    const label = document.createElement('span');
    label.textContent = part.options ? 'Your working or notes' : 'Your answer';

    const write = document.createElement('button');
    write.type = 'button';
    write.textContent = 'Write on sheet';
    write.setAttribute('aria-label', `Write on sheet for ${part.label}`);
    write.addEventListener('click', () => window.PageAnnotations?.startWriting?.());
    heading.append(label, write);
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
      const typed = document.createElement('details');
      typed.className = 'theory-typed-answer';
      const summary = document.createElement('summary');
      summary.textContent = 'Type an answer';
      const editor = document.createElement('textarea');
      editor.setAttribute('aria-label', `Typed answer for ${part.label}`);
      editor.rows = 3;
      editor.value = savedAnswer;
      editor.addEventListener('input', () => onTextChange(editor.value));
      typed.append(summary, editor);
      area.append(typed);
    }
    return area;
  };
})();
