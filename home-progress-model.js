(() => {
  'use strict';

  const practicePapers = [2, 4, 6];
  const sessionOrder = { 'F/M': 1, 'M/J': 2, 'O/N': 3 };

  function emptyProgress() {
    return { completed: 0, total: 0 };
  }

  function addItem(progress, completed) {
    progress.total++;
    if (completed) progress.completed++;
  }

  function isCompleted(paper, item, stores) {
    if (paper === 2) {
      const [questionId] = item;
      return stores.some(store => {
        const answer = store?.answers?.[questionId];
        return answer?.checked === true && typeof answer.selected === 'string' && /^[A-D]$/.test(answer.selected);
      });
    }
    const [sourceId, partId, , maxMark] = item;
    return stores.some(store => {
      const score = store?.[sourceId]?.[partId]?.score;
      return Number.isInteger(score) && score >= 0 && score <= maxMark;
    });
  }

  function paperDateKey(code) {
    const date = /^\d{4}\/(\d{2})\/(F\/M|M\/J|O\/N)\/(\d{2})$/.exec(code);
    if (!date) return 0;
    const [, variant, session, year] = date;
    return Number(year) * 1000 + sessionOrder[session] * 100 + Number(variant);
  }

  function buildHomeProgress(catalog, topics, history = {}) {
    const chapters = new Map(topics.chapters.map(({ id, title }) => [id, {
      id,
      title,
      byPaper: Object.fromEntries(practicePapers.map(paper => [paper, emptyProgress()])),
    }]));
    const overview = [];
    const papers = [];

    for (const paper of practicePapers) {
      const summary = { paper, ...emptyProgress() };
      const pastPapers = new Map();
      const saved = history[paper];
      const stores = Array.isArray(saved) ? saved : [saved];
      const tagsByReference = new Map(topics.byPaper[paper].map(([reference, code, tags]) => [reference, { code, tags }]));
      for (const item of catalog[paper]) {
        const reference = paper === 2 ? item[1] : item[2];
        const completed = isCompleted(paper, item, stores);
        addItem(summary, completed);

        const details = tagsByReference.get(reference);
        if (!details) continue;
        const { code, tags } = details;
        if (!pastPapers.has(code)) {
          pastPapers.set(code, { paper, code, title: code || 'Standalone questions', ...emptyProgress() });
        }
        addItem(pastPapers.get(code), completed);

        for (const id of new Set(tags)) {
          const chapter = chapters.get(id);
          if (chapter) addItem(chapter.byPaper[paper], completed);
        }
      }

      overview.push(summary);
      papers.push(...Array.from(pastPapers.values()).sort((left, right) =>
        paperDateKey(right.code) - paperDateKey(left.code) || right.code.localeCompare(left.code)));
    }

    return { overview, chapters: Array.from(chapters.values()).sort((left, right) => left.id - right.id), papers };
  }

  window.buildHomeProgress = buildHomeProgress;
})();
