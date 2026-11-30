(() => {
  'use strict';

  window.createTheoryPracticeStorage = (paperNumber, status) => {
    const key = `igcse0610-paper${paperNumber}-v1`;
    let memory = {};
    let storageAvailable = true;

    function isRecord(value) {
      return value !== null && typeof value === 'object' && !Array.isArray(value);
    }

    function reportFailure() {
      storageAvailable = false;
      status.textContent = 'This browser could not save practice data. Your changes are available for this visit.';
    }

    function load() {
      if (storageAvailable) {
        let raw;
        try {
          raw = localStorage.getItem(key);
        } catch (_) {
          reportFailure();
          return memory;
        }
        try {
          const record = JSON.parse(raw ?? '{}');
          if (!isRecord(record)) throw new TypeError('Invalid saved practice data');
          memory = record;
        } catch (_) {
          status.textContent = 'Saved practice data could not be read. You can continue practising.';
        }
      }
      return memory;
    }

    function change(update) {
      update(load());
      if (!storageAvailable) return;
      try {
        localStorage.setItem(key, JSON.stringify(memory));
        status.textContent = 'Progress and annotations are saved in this browser.';
      } catch (_) {
        reportFailure();
      }
    }

    return {
      key,
      load,
      savePart(paperId, partId, state) {
        change(record => {
          if (!isRecord(record[paperId])) record[paperId] = {};
          record[paperId][partId] = state;
        });
      },
      saveView(view) {
        change(record => { record._view = view; });
      },
      reset() {
        try {
          localStorage.removeItem(key);
          memory = {};
          storageAvailable = true;
          return true;
        } catch (_) {
          reportFailure();
          return false;
        }
      },
    };
  };
})();
