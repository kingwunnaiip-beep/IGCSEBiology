(() => {
  'use strict';

  window.createPracticeFilter = function (element, { allLabel, onChange }) {
    const summary = element.querySelector('summary');
    const status = element.querySelector('.practice-filter-selection');
    const allButton = element.querySelector('.practice-filter-all');
    const optionsPanel = element.querySelector('.practice-filter-options');
    const rows = new Map();
    const headings = new Map();
    let selected = new Set();

    allButton.addEventListener('click', () => {
      if (selected.size) onChange([]);
    });

    optionsPanel.addEventListener('change', event => {
      const checkbox = event.target;
      if (!checkbox.matches('input[type="checkbox"]')) return;
      const updated = new Set(selected);
      if (checkbox.checked) updated.add(checkbox.value);
      else updated.delete(checkbox.value);
      onChange([...updated]);
    });

    element.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !element.open) return;
      event.preventDefault();
      event.stopPropagation();
      element.open = false;
      summary.focus();
    });

    function newOption(value) {
      const row = document.createElement('label');
      row.className = 'practice-filter-option';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = value;
      const label = document.createElement('span');
      row.append(checkbox, label);
      return { row, checkbox, label };
    }

    return {
      render(options, selection, allCount) {
        selected = new Set(selection);
        const available = new Set(options.map(option => option.value));
        const groups = new Set(options.map(option => option.group).filter(Boolean));
        for (const [value, entry] of rows) {
          if (available.has(value)) continue;
          entry.row.remove();
          rows.delete(value);
        }
        for (const [group, heading] of headings) {
          if (groups.has(group)) continue;
          heading.remove();
          headings.delete(group);
        }
        let index = 0;
        function place(node) {
          const current = optionsPanel.children[index++];
          if (current !== node) optionsPanel.insertBefore(node, current || null);
        }
        for (const option of options) {
          if (groups.delete(option.group)) {
            let heading = headings.get(option.group);
            if (!heading) {
              heading = document.createElement('p');
              heading.className = 'practice-filter-year';
              heading.textContent = option.group;
              headings.set(option.group, heading);
            }
            place(heading);
          }
          const entry = rows.get(option.value) || newOption(option.value);
          rows.set(option.value, entry);
          if (entry.label.textContent !== option.label) entry.label.textContent = option.label;
          entry.checkbox.checked = selected.has(option.value);
          entry.checkbox.disabled = Boolean(option.disabled && !entry.checkbox.checked);
          place(entry.row);
        }

        const allText = typeof allCount === 'number' ? `${allLabel} (${allCount})` : allLabel;
        allButton.textContent = allText;
        const single = selected.size === 1 ? options.find(option => selected.has(option.value)) : null;
        status.textContent = single?.label || (selected.size ? `${selected.size} selected` : allText);
      },
    };
  };
})();
