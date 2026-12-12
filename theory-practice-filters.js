(() => {
  'use strict';

  window.createTheoryPracticeFilters = ({paperMenu, chapterMenu, papers, chapters, allPapers, onChange}) => {
    const paperById = new Map(papers.map(paper => [paper.id, paper]));
    const chapterById = new Map(chapters.map(chapter => [String(chapter.id), chapter]));
    const paperOptions = papers.map(paper => ({
      value: paper.id,
      label: `${paper.code} · ${paper.session}`,
      group: paper.session.match(/\b20\d{2}\b/)?.[0],
    }));
    let paperIds = [];
    let chapterIds = [];
    let activePaper = allPapers;
    let selectedChapterNumbers = new Set();

    const paperPicker = window.createPracticeFilter(paperMenu, {
      allLabel: 'All past papers',
      onChange(selected) {
        paperIds = selected;
        selectPapers();
        render();
        onChange();
      },
    });
    const chapterPicker = window.createPracticeFilter(chapterMenu, {
      allLabel: 'All chapters',
      onChange(selected) {
        selectChapters(selected);
        renderChapterMenu();
        onChange();
      },
    });

    function selectPapers() {
      if (!paperIds.length) {
        activePaper = allPapers;
        return;
      }
      if (paperIds.length === 1) {
        activePaper = paperById.get(paperIds[0]);
        return;
      }
      const selected = new Set(paperIds);
      const included = papers.filter(paper => selected.has(paper.id));
      activePaper = {
        id: 'all',
        questions: included.flatMap(paper => paper.questions),
        totalMarks: included.reduce((sum, paper) => sum + paper.totalMarks, 0),
      };
    }

    function selectChapters(selected) {
      chapterIds = selected;
      selectedChapterNumbers = new Set(selected.map(id => chapterById.get(id).id));
    }

    function renderChapterMenu() {
      const counts = new Map();
      for (const question of activePaper.questions) {
        for (const id of question.chapterIds || []) counts.set(id, (counts.get(id) || 0) + 1);
      }
      const options = chapters.map(({id, title}) => {
        const count = counts.get(id) || 0;
        return {value: String(id), label: `${id}. ${title} (${count})`, disabled: !count};
      });
      chapterPicker.render(options, chapterIds, activePaper.questions.length);
    }

    function render() {
      paperPicker.render(paperOptions, paperIds, papers.length);
      renderChapterMenu();
    }

    function restoreChoices(values, legacy, available) {
      const selected = Array.isArray(values) ? values : [legacy];
      return [...new Set(selected.filter(id => available.has(id)))];
    }

    return {
      restore(view = {}) {
        const legacyPaper = view.paperId === 'all' || paperById.has(view.paperId) ? view.paperId : papers[0]?.id;
        paperIds = restoreChoices(view.paperIds, legacyPaper, paperById);
        selectPapers();
        selectChapters(restoreChoices(view.chapterIds, view.chapterId, chapterById));
        render();
      },
      matchesChapter(question) {
        return !selectedChapterNumbers.size || question.chapterIds?.some(id => selectedChapterNumbers.has(id));
      },
      get paper() { return activePaper; },
      get paperIds() { return [...paperIds]; },
      get chapterIds() { return [...chapterIds]; },
      get selectedPaperCount() { return paperIds.length || papers.length; },
      get paperLabel() {
        if (!paperIds.length) return 'All past papers';
        return paperIds.length === 1 ? activePaper.code : `${paperIds.length} selected papers`;
      },
      get chapterLabel() {
        if (!chapterIds.length) return 'All chapters';
        return chapterIds.length === 1 ? chapterById.get(chapterIds[0]).title : `${chapterIds.length} selected chapters`;
      },
    };
  };
})();
