(() => {
  'use strict';

  let dialog;
  let trigger;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(label, onClick, className) {
    const control = element('button', label, className);
    control.type = 'button';
    control.addEventListener('click', onClick);
    return control;
  }

  function closeAndRun(action) {
    dialog.close();
    action();
  }

  function reviewGroup({ title, items }, open) {
    const section = element('details', undefined, 'practice-review-group');
    const heading = element('summary', `${title} (${items.length})`);
    section.append(heading);

    function renderItems() {
      const list = element('ul', undefined, 'practice-review-items');
      for (const item of items) {
        const row = element('li');
        const action = button(undefined, () => closeAndRun(item.onSelect), 'practice-review-item');
        action.append(element('strong', item.label));
        if (item.detail) action.append(' ', element('span', item.detail));
        row.append(action);
        list.append(row);
      }
      section.append(list);
    }

    if (open) {
      section.open = true;
      renderItems();
    } else {
      section.addEventListener('toggle', () => {
        if (section.open && section.lastElementChild === heading) renderItems();
      });
    }
    return section;
  }

  function createDialog() {
    const node = element('dialog', undefined, 'practice-review');
    node.id = 'practice-review';
    node.setAttribute('aria-labelledby', 'practice-review-title');
    node.setAttribute('aria-describedby', 'practice-review-scope');
    // The modal owns the keyboard while open, including Escape.
    node.addEventListener('keydown', event => event.stopPropagation());
    node.addEventListener('close', () => {
      // Browsers normally restore focus. A completed answer may disable the trigger.
      if (node.open || (document.activeElement !== document.body && !node.contains(document.activeElement))) return;
      const target = trigger?.isConnected && trigger !== document.body &&
        !trigger.matches(':disabled') && trigger.getClientRects().length
        ? trigger
        : (document.querySelector('.theory-panel:not([hidden]) .theory-panel-close, .theory-panel-toggle:not([hidden])') ||
          document.getElementById('practice-finish'));
      target?.focus({ preventScroll: true });
    });
    document.body.append(node);
    return node;
  }

  window.showPracticeReview = ({ scope, stats, groups, successMessage, restart, refresh = false }) => {
    dialog ??= createDialog();
    const wasOpen = dialog.open;
    if (wasOpen && !refresh) return;
    const focusedText = wasOpen && dialog.contains(document.activeElement)
      ? document.activeElement.textContent
      : null;
    if (!wasOpen) trigger = document.activeElement;

    const header = element('header', undefined, 'practice-review-header');
    const heading = element('h2', 'Session review');
    heading.id = 'practice-review-title';
    heading.tabIndex = -1;
    const description = element('p', scope);
    description.id = 'practice-review-scope';
    header.append(heading, description);

    const content = element('div', undefined, 'practice-review-content');
    const scores = element('dl', undefined, 'practice-review-stats');
    for (const stat of stats) {
      const entry = element('div');
      entry.append(element('dt', stat.label), element('dd', stat.value));
      scores.append(entry);
    }
    content.append(scores);
    const nonemptyGroups = groups.filter(group => group.items.length);
    nonemptyGroups.forEach((group, index) => {
      content.append(reviewGroup(group, index === 0 && group.items.length <= 8));
    });
    if (!nonemptyGroups.length && successMessage) {
      content.append(element('p', successMessage, 'practice-review-success'));
    }

    const actions = element('footer', undefined, 'practice-review-actions');
    if (restart) {
      actions.append(button(restart.label, () => closeAndRun(restart.onSelect), 'practice-review-restart'));
    }
    actions.append(button('Back to practice', () => dialog.close()));
    dialog.replaceChildren(header, content, actions);
    if (!wasOpen) dialog.showModal();
    const matchingButton = focusedText && [...dialog.querySelectorAll('button')]
      .find(button => button.textContent === focusedText);
    (matchingButton || heading).focus({preventScroll: true});
  };

  window.showTheoryPracticeReview = ({ scope, parts, completeOnly = false }) => {
    if (!parts.length) return;
    const unmarked = parts.filter(part => part.score === null);
    if (completeOnly && unmarked.length) return;

    const marked = parts.filter(part => part.score !== null);
    const totalMarks = parts.reduce((total, part) => total + part.marks, 0);
    const assessedMarks = marked.reduce((total, part) => total + part.marks, 0);
    const earnedMarks = marked.reduce((total, part) => total + part.score, 0);
    const needsReview = marked.filter(part => part.score < part.marks);
    const markLabel = marks => marks === 1 ? 'mark' : 'marks';

    window.showPracticeReview({
      scope,
      stats: [
        { label: 'Marks earned', value: earnedMarks },
        { label: 'Marks assessed', value: assessedMarks },
        { label: 'Marks available', value: totalMarks },
        { label: 'Parts marked', value: `${marked.length} / ${parts.length}` },
        { label: 'Unmarked', value: unmarked.length },
      ],
      groups: [
        { title: 'Parts to review', items: needsReview.map(part => ({
          ...part, detail: `${part.score} / ${part.marks} ${markLabel(part.marks)}`,
        })) },
        { title: 'Unmarked parts', items: unmarked.map(part => ({
          ...part, detail: `${part.marks} ${markLabel(part.marks)} available`,
        })) },
      ],
      successMessage: 'You earned full marks on every part.',
    });
  };
})();
