(() => {
  'use strict';

  const section = document.getElementById('home-progress');
  if (!section) return;

  const controls = section.querySelector('#home-progress-controls');
  const groups = [...section.querySelectorAll('[data-progress-group]')];
  const mode = section.querySelector('#home-progress-mode');
  const search = section.querySelector('#home-progress-search');
  const results = section.querySelector('#home-progress-results');
  const overview = section.querySelector('#home-progress-overview');
  const empty = section.querySelector('#home-progress-empty');
  const status = section.querySelector('#home-progress-status');
  const more = section.querySelector('#home-progress-more');
  const pageSize = 20;
  const formatNumber = new Intl.NumberFormat();
  const formatPercent = new Intl.NumberFormat(undefined, {style: 'percent', maximumFractionDigits: 1});
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const progressNumberObserver = !reduceMotion && 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        progressNumberObserver.unobserve(entry.target);
        for (const counter of entry.target.querySelectorAll('[data-count-target]')) {
          const target = Number(counter.dataset.countTarget);
          const format = counter.dataset.countFormat === 'percent'
            ? value => formatPercent.format(value)
            : value => formatNumber.format(Math.round(value));
          const startedAt = performance.now();
          const duration = 1100;
          counter.textContent = format(0);
          const update = now => {
            const progress = Math.min(1, (now - startedAt) / duration);
            counter.textContent = format(target * (1 - (1 - progress) ** 3));
            if (progress < 1) requestAnimationFrame(update);
          };
          requestAnimationFrame(update);
        }
      }
    }, {threshold: .2})
    : null;
  let view = 'chapter';
  let count = pageSize;
  let snapshot;
  let refreshFrame = 0;

  function element(tag, className, value) {
    const node = document.createElement(tag);
    node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function progressItem(tag, className, title, completed, total, detail) {
    const item = element(tag, className);
    const name = element('span', 'home-progress-name', title);
    if (detail) name.append(element('small', 'home-progress-detail', detail));
    const amount = element('span', 'home-progress-count');
    amount.setAttribute('aria-label',
      `${formatNumber.format(completed)} of ${formatNumber.format(total)} completed`);
    const completedCounter = element('span', 'home-progress-counter', formatNumber.format(completed));
    completedCounter.dataset.countTarget = String(completed);
    completedCounter.setAttribute('aria-hidden', 'true');
    amount.append(completedCounter, document.createTextNode(` of ${formatNumber.format(total)} completed`));
    const progress = element('progress', 'home-progress-track');
    progress.value = completed;
    progress.max = total;
    progress.setAttribute('aria-label', `${title} completion`);
    const fraction = completed < total ? Math.min(completed / total, .999) : 1;
    const percentage = element('span', 'home-progress-percent');
    percentage.setAttribute('aria-label', formatPercent.format(fraction));
    const percentageCounter = element('span', 'home-progress-counter', formatPercent.format(fraction));
    percentageCounter.dataset.countTarget = String(fraction);
    percentageCounter.dataset.countFormat = 'percent';
    percentageCounter.setAttribute('aria-hidden', 'true');
    percentage.append(percentageCounter);
    item.append(name, amount, progress, percentage);
    progressNumberObserver?.observe(item);
    return item;
  }

  function chapterRows() {
    const papers = mode.value === 'all' ? [2, 4, 6] : [Number(mode.value)];
    return snapshot.chapters.map(chapter => {
      let completed = 0, total = 0;
      for (const paper of papers) {
        completed += chapter.byPaper[paper].completed;
        total += chapter.byPaper[paper].total;
      }
      return {key: String(chapter.id), title: chapter.title, detail: `Chapter ${chapter.id}`, completed, total};
    }).filter(row => row.total);
  }

  function paperRows() {
    return snapshot.papers.filter(row => mode.value === 'all' || row.paper === Number(mode.value))
      .map(row => ({...row, key: `${row.paper}:${row.code || 'standalone'}`, detail: `Paper ${row.paper}`}));
  }

  function searchKey(value) {
    return value.trim().toLowerCase().replace(/\b(f\/m|m\/j|o\/n)\b/g, session => session.replace('/', ''));
  }

  function render() {
    if (!snapshot) return;
    const term = searchKey(search.value);
    const items = (view === 'chapter' ? chapterRows() : paperRows())
      .filter(row => searchKey(`${row.detail} ${row.title}`).includes(term));
    const displayed = items.slice(0, count);
    results.replaceChildren(...displayed.map(row => {
      const item = progressItem('li', 'home-progress-row', row.title, row.completed, row.total, row.detail);
      item.dataset.progressKey = row.key;
      return item;
    }));
    results.hidden = !displayed.length;
    empty.hidden = Boolean(displayed.length);
    if (!displayed.length) empty.textContent = 'No results match the filters.';
    more.hidden = displayed.length >= items.length;
    status.textContent = `Showing ${displayed.length} of ${items.length} ${view === 'chapter' ? 'chapters' : 'papers'}.`;
  }

  function refresh() {
    const saved = window.StudentProgress?.savedResults();
    if (!saved) return;
    const catalog = window.StudentProgressCatalog;
    const topics = window.HomeProgressTopics;
    if (!catalog || !topics || !window.buildHomeProgress) {
      empty.textContent = 'Progress could not load. Check that the quiz folder contains the latest update.';
      return;
    }
    snapshot = window.buildHomeProgress(catalog, topics, saved.history);
    overview.replaceChildren(...snapshot.overview.filter(row => row.total).map(row => {
      const item = progressItem('div', 'home-progress-summary', `Paper ${row.paper}`, row.completed, row.total);
      item.dataset.paper = String(row.paper);
      return item;
    }));
    overview.hidden = false;
    controls.hidden = false;
    window.renderHomeActivity?.(snapshot, saved.activity);
    render();
  }

  function resetPage() {
    count = pageSize;
    render();
  }

  function queueRefresh() {
    if (refreshFrame) return;
    refreshFrame = requestAnimationFrame(() => {
      refreshFrame = 0;
      refresh();
    });
  }

  for (const button of groups) {
    button.addEventListener('click', () => {
      if (button.dataset.progressGroup === view) return;
      view = button.dataset.progressGroup;
      for (const candidate of groups) candidate.setAttribute('aria-pressed', String(candidate === button));
      search.value = '';
      resetPage();
    });
  }
  mode.addEventListener('change', resetPage);
  search.addEventListener('input', resetPage);
  more.addEventListener('click', () => {
    const firstNew = count;
    count += pageSize;
    render();
    const row = results.children[firstNew];
    if (row) {
      row.tabIndex = -1;
      row.focus();
    }
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) refresh();
  });
  window.addEventListener('storage', event => {
    if (event.key === null || /^igcse0610-paper[246]-v1(?::student:|$)/.test(event.key)
      || event.key.startsWith('igcse0610-practice-activity-v1:')) queueRefresh();
  });
  document.addEventListener('student-progress-activity', queueRefresh);
  refresh();
})();
