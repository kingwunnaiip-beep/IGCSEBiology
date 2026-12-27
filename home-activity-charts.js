(() => {
  'use strict';

  const section = document.getElementById('home-activity-charts');
  if (!section) return;
  const range = section.querySelector('#home-activity-range');
  const plot = section.querySelector('#home-activity-daily');
  const table = section.querySelector('#home-activity-days');
  const empty = section.querySelector('#home-activity-empty');
  const total = section.querySelector('#home-activity-total');
  const chapters = section.querySelector('#home-activity-chapters');
  const noChapters = section.querySelector('#home-activity-chapters-empty');
  const papers = [2, 4, 6];
  const dateLabel = new Intl.DateTimeFormat(undefined, {month: 'short', day: 'numeric'});
  const countLabel = new Intl.NumberFormat();
  const percentLabel = new Intl.NumberFormat(undefined, {style: 'percent', maximumFractionDigits: 1});
  let activity = [];

  function make(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function dayKey(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }

  function daysInRange(amount, today) {
    const days = new Map();
    for (let offset = amount - 1; offset >= 0; offset--) {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      days.set(dayKey(date), {date, counts: [0, 0, 0], total: 0});
    }
    for (const event of activity) {
      const index = papers.indexOf(event.paper);
      if (index < 0 || event.recovered || event.action !== (index === 0 ? 'checked' : 'self-marked')) continue;
      const time = new Date(event.at);
      if (!Number.isFinite(time.getTime())) continue;
      const day = days.get(dayKey(time));
      if (!day) continue;
      day.counts[index]++;
      day.total++;
    }
    return [...days.values()];
  }

  function renderDaily() {
    const days = daysInRange(range.value === '30' ? 30 : 7, new Date());
    const peak = Math.max(0, ...days.map(day => day.total));
    const recorded = days.reduce((sum, day) => sum + day.total, 0);
    const activeDays = days.filter(day => day.total > 0).length;
    empty.hidden = peak > 0;
    total.hidden = !recorded;
    total.textContent = `${countLabel.format(recorded)} ${recorded === 1 ? 'result' : 'results'} recorded · ${countLabel.format(activeDays)} active ${activeDays === 1 ? 'day' : 'days'}`;
    plot.parentElement.hidden = peak === 0;
    const details = table.closest('details');
    if (details) details.hidden = peak === 0;
    plot.replaceChildren();
    table.replaceChildren();
    if (!peak) return;

    plot.append(...days.map((day, index) => {
      const label = dateLabel.format(day.date);
      const column = make('div', 'activity-day');
      column.style.setProperty('--day-index', String(index));
      column.dataset.day = dayKey(day.date);
      column.title = `${label} · ${countLabel.format(day.total)} results`;
      const bars = make('div', 'activity-day-bars');
      papers.forEach((paper, paperIndex) => {
        const bar = make('span', 'activity-bar');
        bar.dataset.paper = String(paper);
        bar.style.setProperty('--height', `${day.counts[paperIndex] * 100 / peak}%`);
        bars.append(bar);
      });
      const showLabel = days.length === 7 || index % 5 === 0 || index === days.length - 1;
      column.append(bars, make('span', 'activity-day-label', showLabel ? day.date.getDate() : ''));
      return column;
    }));
    table.append(...days.map(day => {
      const row = make('tr');
      const heading = make('th', '', dateLabel.format(day.date));
      heading.scope = 'row';
      row.append(heading, ...[...day.counts, day.total].map(value => make('td', '', countLabel.format(value))));
      return row;
    }));
  }

  function renderChapters(progress) {
    const ranked = progress.chapters.map(chapter => {
      const scores = papers.map(paper => chapter.byPaper[paper]);
      return {
        id: chapter.id, title: chapter.title,
        completed: scores.reduce((sum, score) => sum + score.completed, 0),
        total: scores.reduce((sum, score) => sum + score.total, 0),
      };
    }).filter(chapter => chapter.completed > 0 && chapter.total > 0)
      .sort((first, second) => second.completed - first.completed || first.id - second.id)
      .slice(0, 5);
    chapters.replaceChildren(...ranked.map(chapter => {
      const item = make('li', 'activity-chapter');
      item.dataset.chapter = String(chapter.id);
      const name = make('span', 'activity-chapter-label', chapter.title);
      const count = make('span', 'activity-chapter-count',
        `${countLabel.format(chapter.completed)} of ${countLabel.format(chapter.total)}`);
      const progress = make('progress', 'activity-chapter-track');
      progress.value = chapter.completed;
      progress.max = chapter.total;
      progress.setAttribute('aria-label', `${chapter.title} completion`);
      const fraction = chapter.completed === chapter.total ? 1 : Math.min(.999, chapter.completed / chapter.total);
      item.append(name, count, progress, make('span', 'activity-chapter-percent', percentLabel.format(fraction)));
      return item;
    }));
    chapters.hidden = !ranked.length;
    noChapters.hidden = Boolean(ranked.length);
  }

  window.renderHomeActivity = (progress, datedResults) => {
    activity = Array.isArray(datedResults) ? datedResults : [];
    section.hidden = false;
    renderDaily();
    renderChapters(progress);
  };
  range.addEventListener('change', renderDaily);
})();
