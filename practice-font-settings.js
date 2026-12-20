(() => {
  'use strict';

  const storageKey = 'igcse0610-typography-v1';
  const roleGroups = [
    {
      "label": "Page and questions",
      "roles": [
        {
          "id": "brand",
          "label": "Site name",
          "selector": ".topbar .brand > span"
        },
        {
          "id": "badge",
          "label": "Teacher badge",
          "selector": ".teacher-badge > span:not(.teacher-badge-dot)"
        },
        {
          "id": "title",
          "label": "Question title",
          "selector": "#question-title, #theory-title"
        },
        {
          "id": "question-number",
          "label": "Question number and progress",
          "selector": "#question-count, #theory-progress"
        },
        {
          "id": "question-chapter",
          "label": "Chapter names on the question",
          "selector": "#question-chapter"
        },
        {
          "id": "paper-details",
          "label": "Past-paper details",
          "selector": "#paper-session, #theory-paper-detail"
        },
        {
          "id": "body",
          "label": "Question body text",
          "selector": "#question-context :is(p, li, blockquote, dt, dd, pre), #question-context:not(:has(*)), #theory-question > p, .theory-part > p:not(.theory-source-note, .theory-withdrawal)"
        },
        {
          "id": "context-headings",
          "label": "Headings in question material",
          "selector": "#question-context :is(h1, h2, h3, h4, h5, h6)"
        },
        {
          "id": "part-headings",
          "label": "Part numbers and marks",
          "selector": ".theory-part > h3"
        },
        {
          "id": "question-prompts",
          "label": "Part prompts",
          "selector": ".theory-part > p:not(.theory-source-note, .theory-withdrawal)"
        },
        {
          "id": "question-notices",
          "label": "Question notices",
          "selector": ".theory-withdrawal, .question-search-empty :is(h2, p)"
        }
      ]
    },
    {
      "label": "Answer text and feedback",
      "roles": [
        {
          "id": "options",
          "label": "Answer choices",
          "selector": ".answer-text, .theory-choice > span, .practice80-choice > span, .answer-selection-table tbody td"
        },
        {
          "id": "answer-labels",
          "label": "Answer and working labels",
          "selector": ".theory-answer-heading > span, .theory-previous-answer > summary, .theory-marking label"
        },
        {
          "id": "answer-entry",
          "label": "Typed answers",
          "selector": ".theory-typed-answer textarea, .theory-previous-answer pre, .theory-previous-answer p"
        },
        {
          "id": "answer-hints",
          "label": "Hints and answer status",
          "selector": "#selection-hint, .answer-status, .practice80-result"
        },
        {
          "id": "feedback-title",
          "label": "Correct and incorrect messages",
          "selector": ".feedback-title, #answer-cue-label"
        },
        {
          "id": "feedback-answer",
          "label": "Answer summary",
          "selector": ".feedback-answer-line, .practice80-score"
        },
        {
          "id": "explanation-headings",
          "label": "Explanation headings",
          "selector": ".feedback :is(h2, h3, h4, h5, h6)"
        },
        {
          "id": "explanations",
          "label": "Explanation text",
          "selector": ".feedback p:not(.feedback-answer-line), .feedback li, .feedback :is(dt, dd, blockquote, pre)"
        },
        {
          "id": "marking-headings",
          "label": "Mark scheme headings",
          "selector": ".theory-marking :is(h4, h5, h6)"
        },
        {
          "id": "marking",
          "label": "Mark scheme points",
          "selector": ".theory-marking li"
        },
        {
          "id": "marking-guidance",
          "label": "Mark scheme guidance",
          "selector": ".theory-marking p"
        },
        {
          "id": "annotation-notes",
          "label": "Annotation notes",
          "selector": "#page-annotation-surface text, #page-annotation-surface tspan, .pa-text-editor textarea"
        }
      ]
    },
    {
      "label": "Figures, tables and links",
      "roles": [
        {
          "id": "captions",
          "label": "Figure captions",
          "selector": ".quiz figcaption, .theory-main figcaption"
        },
        {
          "id": "figure-controls",
          "label": "Figure and detail labels",
          "selector": "#question-context summary, #feedback summary, .theory-main details:not(.theory-previous-answer) > summary"
        },
        {
          "id": "diagram-labels",
          "label": "Inline diagram lettering",
          "selector": ".quiz svg text, .quiz svg tspan, .theory-main svg text, .theory-main svg tspan"
        },
        {
          "id": "table-headings",
          "label": "Table headings",
          "selector": ".quiz th, .theory-main th"
        },
        {
          "id": "table-values",
          "label": "Table cells",
          "selector": ".quiz td:not(.answer-selection-table tbody td), .theory-main td"
        },
        {
          "id": "table-captions",
          "label": "Table captions and keys",
          "selector": ".quiz caption, .theory-main caption, .table-key"
        },
        {
          "id": "links",
          "label": "Text links",
          "selector": ".quiz a[href], .theory-main a[href], .theory-panel a[href], .practice-review a[href]"
        },
        {
          "id": "figure-links",
          "label": "Figure links",
          "selector": ".quiz figcaption a[href], .theory-main figcaption a[href]"
        },
        {
          "id": "source-links",
          "label": "Past-paper and mark-scheme links",
          "selector": "#paper-code, #paper-mark-scheme, .theory-reference-links a, .theory-source-note a, .theory-main a[href*=\".pdf\"], .quiz a[href*=\".pdf\"]"
        }
      ]
    },
    {
      "label": "Buttons, menus and drawer",
      "roles": [
        {
          "id": "buttons",
          "label": "Button text",
          "selector": "button:not(.theory-panel-toggle, .theory-panel-close, .theory-panel-drag, .theory-panel-resize, .theory-part-flag, #page-annotation-ui *, .pa-text-editor *)"
        },
        {
          "id": "option-letters",
          "label": "Answer option letters",
          "selector": ".answer .letter, .answer-table-choice"
        },
        {
          "id": "inputs",
          "label": "Text fields",
          "selector": "input:is([type=\"text\"], [type=\"search\"], [type=\"number\"], :not([type])), textarea:not(.theory-typed-answer textarea, .pa-text-editor textarea)"
        },
        {
          "id": "menus",
          "label": "Dropdown menus",
          "selector": "select"
        },
        {
          "id": "practice-menu",
          "label": "Practice paper menu",
          "selector": "#practice-section"
        },
        {
          "id": "score-menu",
          "label": "Mark entry menu",
          "selector": ".theory-score"
        },
        {
          "id": "drawer-labels",
          "label": "Drawer field labels",
          "selector": ".question-search > label, label[for=\"theory-question-type\"], .practice-filter-title"
        },
        {
          "id": "drawer-filter-values",
          "label": "Selected filter labels",
          "selector": ".practice-filter-selection"
        },
        {
          "id": "drawer-options",
          "label": "Filter choices",
          "selector": ".practice-filter-option > span, .practice-filter-all"
        },
        {
          "id": "drawer-buttons",
          "label": "Drawer action buttons",
          "selector": "#clear-question-search, .text-size-controls button, .practice-session-controls button, .theory-panel .sound-toggle, .theory-panel .practice-reset-progress, .theory-panel > .practice-finish"
        },
        {
          "id": "drawer-notes",
          "label": "Drawer instructions and status",
          "selector": ".theory-panel p:not(.theory-nav-paper, .practice-filter-year, .theory-score-total), .text-size-controls output"
        },
        {
          "id": "drawer-totals",
          "label": "Drawer progress and totals",
          "selector": ".theory-panel .theory-score-total"
        },
        {
          "id": "navigator-headings",
          "label": "Navigator paper and year labels",
          "selector": ".theory-nav-paper, .practice-filter-year"
        },
        {
          "id": "navigator-numbers",
          "label": "Navigator question numbers",
          "selector": "#question-nav-list .question-nav-number, #theory-question-nav > button"
        }
      ]
    },
    {
      "label": "Session review",
      "roles": [
        {
          "id": "review-title",
          "label": "Review title",
          "selector": "#practice-review-title"
        },
        {
          "id": "review-description",
          "label": "Review summary text",
          "selector": "#practice-review-scope, .practice-review-success"
        },
        {
          "id": "review-labels",
          "label": "Review score labels",
          "selector": ".practice-review-stats dt"
        },
        {
          "id": "review-values",
          "label": "Review score values",
          "selector": ".practice-review-stats dd"
        },
        {
          "id": "review-headings",
          "label": "Review group headings",
          "selector": ".practice-review-group > summary"
        },
        {
          "id": "review-questions",
          "label": "Review question labels",
          "selector": ".practice-review-item > strong"
        },
        {
          "id": "review-details",
          "label": "Review question details",
          "selector": ".practice-review-item > span"
        },
        {
          "id": "review-buttons",
          "label": "Review action buttons",
          "selector": ".practice-review-actions button"
        }
      ]
    }
  ];
  const roleIds = new Set(roleGroups.flatMap(group => group.roles.map(role => role.id)));
  const familyChoices = {
    'System UI': 'system-ui, sans-serif',
    'Arial': 'Arial, sans-serif',
    'Verdana': 'Verdana, sans-serif',
    'Trebuchet MS': '"Trebuchet MS", sans-serif',
    'Georgia': 'Georgia, serif',
    'Times New Roman': '"Times New Roman", serif',
    'Palatino': 'Palatino, "Palatino Linotype", serif',
    'Courier New': '"Courier New", monospace',
    'Monospace': 'ui-monospace, Menlo, Consolas, monospace',
  };
  const weights = new Set(['300', '400', '500', '600', '700', '800', '900']);
  const fontStyles = new Set(['normal', 'italic']);
  const sectionName = location.pathname.endsWith('/paper4.html') ? 'paper4'
    : location.pathname.endsWith('/paper6.html') ? 'paper6' : 'paper2';
  const changingQuestionText = [
    '#question-title', '#question-count', '#question-chapter', '#question-paper',
    '#question-context', '#question-legend', '#answer-options', '#feedback',
    '#theory-title', '#theory-progress', '#theory-paper-detail', '#theory-question',
    '#theory-links', '#practice-review',
  ].join(', ');
  const excludedText = [
    '#practice-font-settings', '.practice-font-settings-toggle', '.visually-hidden',
    '.theory-panel-close', '.theory-panel-drag', '.theory-panel-resize',
    '#page-annotation-surface', '#page-annotation-ui',
    '[hidden]', 'option', 'svg title', 'svg desc', 'script', 'style', 'template',
  ].join(', ');
  const controlText = 'button, a, select, textarea, summary, input:not([type=checkbox],[type=radio],[type=hidden])';

  function sanitize(format) {
    const result = {};
    if (typeof format?.family === 'string' && /^[\p{L}\p{M}\p{N} ._&'-]{1,64}$/u.test(format.family.trim())) {
      result.family = format.family.trim();
    }
    if (Number.isInteger(format?.size) && format.size >= 10 && format.size <= 72) result.size = format.size;
    if (weights.has(format?.weight)) result.weight = format.weight;
    if (fontStyles.has(format?.style)) result.style = format.style;
    return result;
  }

  function readPreferences() {
    const roles = new Map(), elements = new Map();
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      for (const [key, entry] of Object.entries(saved?.roles ?? {})) {
        const format = sanitize(entry);
        if (roleIds.has(key) && Object.keys(format).length) roles.set(key, format);
      }
      for (const [key, entry] of Object.entries(saved?.elements ?? {})) {
        const format = sanitize(entry);
        if (Object.keys(format).length) elements.set(key, format);
      }
    } catch (_) {
      // Empty or unavailable storage has the default typography.
    }
    return {roles, elements};
  }

  function declarations(format) {
    const rules = [];
    if (format.family) {
      const family = Object.hasOwn(familyChoices, format.family) ? familyChoices[format.family]
        : `"${format.family}", sans-serif`;
      rules.push(`font-family:${family}!important`);
    }
    if (format.size) rules.push(`font-size:${format.size}px!important`);
    if (format.weight) rules.push(`font-weight:${format.weight}!important`);
    if (format.style) rules.push(`font-style:${format.style}!important`);
    return rules.join(';');
  }

  function questionIdentity() {
    if (sectionName !== 'paper2') return document.getElementById('theory-question')?.dataset.fontQuestion ?? '';
    const number = document.getElementById('question-count')?.textContent.match(/Question\s+(\d+)/i)?.[1];
    const source = document.getElementById('paper-code')?.textContent.trim();
    return number ? `${source || 'quiz'} · ${number}` : '';
  }

  function anchorSelector(element) {
    if (element.id && document.getElementById(element.id) === element) return '#' + CSS.escape(element.id);
    if (element.hasAttribute('data-part')) return `#theory-question [data-part="${CSS.escape(element.dataset.part)}"]`;
    if (element.hasAttribute('data-question-index')) {
      return `#question-nav-list [data-question-index="${CSS.escape(element.dataset.questionIndex)}"]`;
    }
    if (element.hasAttribute('data-font-question')) {
      return `#theory-question-nav [data-font-question="${CSS.escape(element.dataset.fontQuestion)}"]`;
    }
    if (element.matches('.practice-filter-option')) {
      const filter = element.closest('details[id]');
      const input = element.querySelector('input[value]');
      if (filter && input) {
        return `#${CSS.escape(filter.id)} .practice-filter-option:has(input[value="${CSS.escape(input.value)}"])`;
      }
    }
    return '';
  }

  function textSelector(element) {
    const path = [];
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      const selector = anchorSelector(node);
      if (selector) {
        path.unshift(selector);
        return path.join(' > ');
      }
      let position = 1;
      for (let sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
        if (sibling.localName === node.localName) position++;
      }
      path.unshift(`${CSS.escape(node.localName)}:nth-of-type(${position})`);
    }
    return ['body', ...path].join(' > ');
  }

  function labelText(element) {
    if (element.matches('input, textarea, select')) {
      return element.getAttribute('aria-label') || element.labels?.[0]?.textContent
        || element.getAttribute('placeholder') || '';
    }
    const direct = Array.from(element.childNodes)
      .filter(child => child.nodeType === Node.TEXT_NODE)
      .map(child => child.textContent)
      .join(' ').trim();
    return direct || (element.matches(controlText) ? element.textContent.trim() : '');
  }

  function readableLabel(element) {
    return labelText(element).replace(/\s+/g, ' ').trim();
  }

  function elementKey(element, question) {
    const stable = anchorSelector(element);
    const locator = stable || textSelector(element);
    const context = element.closest(changingQuestionText) ? question : '';
    const label = stable || element.matches('input, textarea, select') ? '' : readableLabel(element).slice(0, 150);
    return JSON.stringify([sectionName, context, locator, label]);
  }

  function displayed(element) {
    if (!element.getClientRects().length || element.checkVisibility?.({visibilityProperty: true}) === false) return false;
    for (let disclosure = element.parentElement?.closest('details:not([open])'); disclosure;
         disclosure = disclosure.parentElement?.closest('details:not([open])')) {
      if (!disclosure.querySelector(':scope > summary')?.contains(element)) return false;
    }
    return true;
  }

  function elementGroup(element) {
    if (element.closest('#theory-question-nav, #question-nav-list')) return 'Question navigator';
    if (element.closest('.theory-panel')) return 'Side panel';
    if (element.closest('.topbar, .teacher-badge')) return 'Header and badge';
    if (element.closest('#feedback, .theory-marking')) return 'Explanations and mark schemes';
    if (element.closest('#practice-review')) return 'Session review';
    return 'Question and answers';
  }

  window.mountPracticeFontSettings = (panel, header) => {
    const gear = document.createElement('button');
    gear.type = 'button';
    gear.className = 'practice-font-settings-toggle';
    gear.setAttribute('aria-label', 'Font settings');
    gear.title = 'Font settings';
    gear.setAttribute('aria-controls', 'practice-font-settings');
    gear.setAttribute('aria-expanded', 'false');
    gear.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M10 2h4l.6 2.7 2 .8L19 4l2.8 2.8-1.5 2.4.8 2 2.9.8v3.8l-2.8.7-.8 2 1.5 2.4-2.8 2.8-2.4-1.5-2 .8L14 26h-4l-.7-2.8-2-.8L5 24l-2.8-2.8 1.5-2.4-.8-2L0 16v-4l2.9-.8.8-2L2.2 6.8 5 4l2.4 1.5 2-.8Z" transform="translate(2 .3) scale(.83)"/><circle cx="12" cy="12" r="3.2"/></svg>';
    header.classList.add('has-font-settings');
    header.append(gear);

    const settings = document.createElement('section');
    settings.id = 'practice-font-settings';
    settings.className = 'practice-font-settings';
    settings.hidden = true;
    settings.setAttribute('aria-labelledby', 'practice-font-heading');
    settings.innerHTML = `
      <div class="practice-font-heading">
        <h2 id="practice-font-heading">Font settings</h2>
        <button type="button" class="practice-font-done">Done</button>
      </div>
      <div class="practice-font-fields">
        <div class="practice-font-field practice-font-wide">
          <label for="practice-font-target">Text to change</label>
          <select id="practice-font-target"></select>
        </div>
        <div class="practice-font-individual practice-font-wide" hidden>
          <div class="practice-font-field">
            <label for="practice-font-find">Find text</label>
            <input type="search" id="practice-font-find" maxlength="80" placeholder="Words on this page">
          </div>
          <div class="practice-font-field">
            <label for="practice-font-element">Specific text</label>
            <select id="practice-font-element"></select>
          </div>
        </div>
        <div class="practice-font-field practice-font-wide">
          <label for="practice-font-family">Font family</label>
          <input id="practice-font-family" list="practice-font-families" maxlength="64" placeholder="Default" autocomplete="off" spellcheck="false">
          <datalist id="practice-font-families"></datalist>
        </div>
        <div class="practice-font-field">
          <label for="practice-font-size">Size (px)</label>
          <input id="practice-font-size" type="number" inputmode="numeric" min="10" max="72" step="1" placeholder="Default">
        </div>
        <div class="practice-font-field">
          <label for="practice-font-weight">Weight</label>
          <select id="practice-font-weight">
            <option value="">Default</option><option value="300">Light</option>
            <option value="400">Regular</option><option value="500">Medium</option>
            <option value="600">Semibold</option><option value="700">Bold</option>
            <option value="800">Extra bold</option><option value="900">Black</option>
          </select>
        </div>
        <div class="practice-font-field practice-font-wide">
          <label for="practice-font-style">Style</label>
          <select id="practice-font-style">
            <option value="">Default</option><option value="normal">Upright</option><option value="italic">Italic</option>
          </select>
        </div>
      </div>
      <div class="practice-font-actions">
        <button type="button" data-font-reset="selected">Reset selected</button>
        <button type="button" data-font-reset="all">Reset all</button>
      </div>
      <p class="practice-font-status" role="status"></p>
    `;
    header.after(settings);

    const target = settings.querySelector('#practice-font-target');
    const finder = settings.querySelector('#practice-font-find');
    const specific = settings.querySelector('#practice-font-element');
    const individual = settings.querySelector('.practice-font-individual');
    const status = settings.querySelector('.practice-font-status');
    const resetSelected = settings.querySelector('[data-font-reset="selected"]');
    const resetAll = settings.querySelector('[data-font-reset="all"]');
    const fields = Object.fromEntries(['family', 'size', 'weight', 'style'].map(name => [
      name, settings.querySelector(`#practice-font-${name}`),
    ]));
    settings.querySelector('#practice-font-families').append(...Object.keys(familyChoices).map(name => new Option(name, name)));
    for (const group of roleGroups) {
      const options = document.createElement('optgroup');
      options.label = group.label;
      options.append(...group.roles.map(role => new Option(role.label, role.id)));
      target.append(options);
    }
    target.append(new Option('Individual text', 'individual'));
    target.value = 'title';

    const customStyle = document.createElement('style');
    customStyle.id = 'practice-font-appearance';
    document.head.append(customStyle);
    let preferences = readPreferences();
    let unsaved = false;
    let decorated = new Set();
    let choices = new Map();
    let highlight;
    let nextFrame;

    function selectedPreference() {
      const single = target.value === 'individual';
      return {
        map: single ? preferences.elements : preferences.roles,
        key: single ? choices.get(specific.value)?.key : target.value,
      };
    }

    function applyTypography() {
      const rules = [];
      for (const group of roleGroups) {
        for (const role of group.roles) {
          const format = preferences.roles.get(role.id);
          if (format) {
            rules.push(`:where(${role.selector}):not(:where(#practice-font-settings,#practice-font-settings *, .practice-font-settings-toggle)){ ${declarations(format)} }`);
          }
        }
      }
      const currentQuestion = questionIdentity();
      const current = new Set();
      for (const [key, format] of preferences.elements) {
        let identity;
        try { identity = JSON.parse(key); } catch (_) { continue; }
        if (!Array.isArray(identity) || identity.length !== 4) continue;
        const [paper, question, locator, label] = identity;
        if (paper !== sectionName || (question && question !== currentQuestion) || typeof locator !== 'string') continue;
        let element;
        try { element = document.querySelector(locator); } catch (_) { continue; }
        if (!element || element.closest('#practice-font-settings, .practice-font-settings-toggle')
          || (label && readableLabel(element).slice(0, 150) !== label)) continue;
        const id = String(rules.length);
        element.setAttribute('data-practice-font-element', id);
        current.add(element);
        rules.push(`[data-practice-font-element="${id}"]{ ${declarations(format)} }`);
      }
      for (const element of decorated) {
        if (!current.has(element)) element.removeAttribute('data-practice-font-element');
      }
      decorated = current;
      const css = rules.join('\n');
      if (customStyle.textContent !== css) {
        customStyle.textContent = css;
        document.dispatchEvent(new Event('practice-typography-change'));
      }
    }

    function updateHighlight() {
      const element = !settings.hidden && !individual.hidden ? choices.get(specific.value)?.element : null;
      if (highlight === element) return;
      highlight?.classList.remove('practice-font-preview-target');
      element?.classList.add('practice-font-preview-target');
      highlight = element;
    }

    function reflectSelection(preserveEditing = false) {
      const {map, key} = selectedPreference();
      const selected = map.get(key) ?? {};
      for (const [name, input] of Object.entries(fields)) {
        input.disabled = !key;
        if (preserveEditing !== true || !key || document.activeElement !== input) {
          input.value = selected[name] ?? '';
          input.setCustomValidity('');
        }
      }
      resetSelected.disabled = !key || !map.has(key);
      resetAll.disabled = !preferences.roles.size && !preferences.elements.size;
      updateHighlight();
    }

    function buildChoices() {
      const query = finder.value.toLocaleLowerCase().trim();
      const groups = new Map();
      const previous = choices.get(specific.value)?.key;
      const question = questionIdentity();
      choices = new Map();
      for (const element of document.body.querySelectorAll('*')) {
        if (element.closest(excludedText)) continue;
        const text = readableLabel(element);
        const context = element.closest('#theory-question-nav, #question-nav-list') ? element.getAttribute('aria-label') : '';
        const name = context || text;
        const closedReview = element.closest('#practice-review:not([open])');
        if (!name || !name.toLocaleLowerCase().includes(query) || (!closedReview && !displayed(element))) continue;
        const groupName = elementGroup(element);
        if (!groups.has(groupName)) {
          const optionGroup = document.createElement('optgroup');
          optionGroup.label = groupName;
          groups.set(groupName, optionGroup);
        }
        const key = elementKey(element, question);
        const token = String(choices.size + 1);
        choices.set(token, {key, element});
        const textLabel = name.length > 104 ? name.slice(0, 101) + '…' : name;
        groups.get(groupName).append(new Option(textLabel, token));
      }
      const placeholder = new Option(choices.size ? 'Choose text on this page' : 'No matching text', '');
      specific.replaceChildren(placeholder, ...groups.values());
      specific.disabled = choices.size === 0;
      const current = [...choices].find(([, item]) => item.key === previous);
      specific.value = current?.[0] ?? '';
      reflectSelection(Boolean(current));
    }

    function loadStoredPreferences() {
      if (!unsaved) preferences = readPreferences();
    }

    function commitPreference() {
      applyTypography();
      const saved = {roles: Object.fromEntries(preferences.roles), elements: Object.fromEntries(preferences.elements)};
      try {
        localStorage.setItem(storageKey, JSON.stringify(saved));
        unsaved = false;
        status.textContent = 'Saved in this browser.';
      } catch (_) {
        unsaved = true;
        status.textContent = 'Could not save these settings. Changes are active on this page.';
      }
      const {map, key} = selectedPreference();
      resetSelected.disabled = !key || !map.has(key);
      resetAll.disabled = !preferences.roles.size && !preferences.elements.size;
    }

    function updateField(name, input) {
      loadStoredPreferences();
      const {map, key} = selectedPreference();
      if (!key) return;
      const value = input.value.trim();
      const format = {...map.get(key)};
      if (value) format[name] = name === 'size' ? Number(value) : value;
      else delete format[name];
      const valid = sanitize(format);
      input.setCustomValidity(value && !Object.hasOwn(valid, name)
        ? name === 'size' ? 'Enter a whole number from 10 to 72.' : 'Enter a font name.' : '');
      if (!input.validity.valid) {
        status.textContent = input.validationMessage;
        return;
      }
      if (Object.keys(valid).length) map.set(key, valid);
      else map.delete(key);
      commitPreference();
    }

    function setOpen(open) {
      settings.hidden = !open;
      gear.setAttribute('aria-expanded', String(open));
      if (open) {
        panel.scrollTop = 0;
        if (!individual.hidden) buildChoices();
        else reflectSelection();
        target.focus({preventScroll: true});
      } else {
        updateHighlight();
        if (!panel.hidden) gear.focus({preventScroll: true});
      }
      document.dispatchEvent(new Event('practice-typography-change'));
    }

    gear.addEventListener('click', () => setOpen(settings.hidden));
    settings.querySelector('.practice-font-done').addEventListener('click', () => setOpen(false));
    settings.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    });
    target.addEventListener('change', () => {
      individual.hidden = target.value !== 'individual';
      status.textContent = '';
      if (individual.hidden) reflectSelection();
      else buildChoices();
    });
    finder.addEventListener('input', buildChoices);
    specific.addEventListener('change', reflectSelection);
    for (const [name, input] of Object.entries(fields)) {
      input.addEventListener(name === 'size' ? 'input' : 'change', () => updateField(name, input));
    }
    resetSelected.addEventListener('click', () => {
      loadStoredPreferences();
      const {map, key} = selectedPreference();
      if (!key) return;
      map.delete(key);
      commitPreference();
      reflectSelection();
    });
    resetAll.addEventListener('click', () => {
      preferences.roles.clear();
      preferences.elements.clear();
      commitPreference();
      reflectSelection();
    });
    window.addEventListener('storage', event => {
      if (event.key !== storageKey && event.key !== null) return;
      loadStoredPreferences();
      applyTypography();
      if (!settings.hidden) reflectSelection(true);
    });

    const relevant = '.page, .teacher-badge, #practice-review';
    const ignore = '#practice-font-settings, #page-annotation-surface, #page-annotation-ui, .pa-text-editor';
    const observer = new MutationObserver(records => {
      if (panel.hidden && !settings.hidden) setOpen(false);
      if (!preferences.elements.size && (settings.hidden || individual.hidden)) return;
      if (!records.some(record => {
        const element = record.target.nodeType === Node.ELEMENT_NODE ? record.target : record.target.parentElement;
        if (element?.closest(ignore)) return false;
        if (element?.closest(relevant)) return true;
        return Array.from(record.addedNodes).some(node => node.nodeType === Node.ELEMENT_NODE && node.matches(relevant));
      })) return;
      if (nextFrame !== undefined) return;
      nextFrame = requestAnimationFrame(() => {
        nextFrame = undefined;
        applyTypography();
        if (!settings.hidden && !individual.hidden && document.activeElement !== specific) buildChoices();
      });
    });
    observer.observe(document.body, {childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['open', 'hidden']});
    window.addEventListener('pageshow', () => {
      loadStoredPreferences();
      applyTypography();
      if (!settings.hidden) reflectSelection();
    });
    applyTypography();
  };
})();
