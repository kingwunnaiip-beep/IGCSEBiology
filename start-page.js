(() => {
  'use strict';

  const paper2 = document.documentElement.dataset.practiceView === 'paper2';
  const home = document.getElementById('practice-home');
  const practice = document.getElementById('paper2-practice');
  const error = document.getElementById('practice-start-error');
  if (paper2) {
    home.remove();
    document.title = 'IGCSE Biology 0610 Paper 2 Practice';
    practice.replaceWith(practice.content);
  } else {
    practice.remove();
  }

  const scripts = [
    'student-progress-config.js?v=1',
    'student-progress-catalog.js?v=1',
    'student-progress.js?v=7',
  ];
  if (paper2) scripts.push(
    'local-route-files.js?v=audit-repair-20261203',
    'exam-source-links.js?v=audit-repair-20261203',
    'annotation-ui.js?v=responsive-controls-20261204',
    'annotation.js?v=student-progress-v1',
    'practice-review.js?v=audit-repair-20261203',
    'practice-font-settings.js?v=1',
    'theory-panel.js?v=font-settings-v1',
    'question-search.js?v=audit-repair-20261203',
    'practice-filters.js?v=1',
    'theory-part-flag.js?v=responsive-controls-20261204',
    'paper2-feedback.js?v=quiz-1354',
    'script.js?v=student-progress-v1',
    'practice-navigation.js?v=start-page-v1',
  );
  else scripts.push(
    'home-progress-topics.js?v=1',
    'home-progress-model.js?v=1',
    'home-activity-charts.js?v=1',
    'home-progress.js?v=2',
  );
  for (const src of scripts) {
    const script = document.createElement('script');
    script.src = src;
    script.async = false;
    script.addEventListener('error', () => { error.hidden = false; });
    document.head.append(script);
  }
})();
