(() => {
  'use strict';

  window.createTheoryPracticeStorage = (paperNumber, status) => {
    const key = `igcse0610-paper${paperNumber}-v1`;
    let memory = {};
    let storageAvailable = true;

    function isRecord(value) {
      return value !== null && typeof value === 'object' && !Array.isArray(value);
    }

    function getMarker(record, paperId, number) {
      return record._questionMarkers?.[paperId]?.[number];
    }

    function updateMarker(record, paperId, number, update) {
      if (!isRecord(record._questionMarkers)) record._questionMarkers = {};
      const markers = record._questionMarkers;
      if (!isRecord(markers[paperId])) markers[paperId] = {};
      const previous = getMarker(record, paperId, number);
      const marker = { ...(isRecord(previous) ? previous : {}), ...update };
      if (marker.flagged !== true) delete marker.flagged;
      if (marker.skipped !== true) delete marker.skipped;
      if (Object.keys(marker).length) {
        markers[paperId][number] = marker;
      } else {
        delete markers[paperId][number];
        if (!Object.keys(markers[paperId]).length) delete markers[paperId];
        if (!Object.keys(markers).length) delete record._questionMarkers;
      }
    }

    function marksStatus(paperProgress, question) {
      let hasMarkablePart = false;
      let fullMarks = true;
      for (const part of question.parts) {
        if (part.withdrawn) continue;
        hasMarkablePart = true;
        const score = paperProgress?.[part.id]?.score;
        if (!Number.isInteger(score) || score < 0 || score > part.marks) return 'unfinished';
        fullMarks = fullMarks && score === part.marks;
      }
      return hasMarkablePart ? (fullMarks ? 'correct' : 'wrong') : 'unfinished';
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
      savePart(paperId, partId, state, question) {
        change(record => {
          if (!isRecord(record[paperId])) record[paperId] = {};
          record[paperId][partId] = state;
          if (question && getMarker(record, paperId, question.number)?.skipped === true &&
              marksStatus(record[paperId], question) !== 'unfinished') {
            updateMarker(record, paperId, question.number, { skipped: false });
          }
        });
      },
      questionStatus(paperId, question) {
        const marker = getMarker(memory, paperId, question.number);
        const marks = marksStatus(memory[paperId], question);
        return {
          status: marks === 'unfinished' && marker?.skipped === true ? 'skipped' : marks,
          flagged: marker?.flagged === true,
        };
      },
      saveQuestionMarker(paperId, number, update) {
        change(record => updateMarker(record, paperId, number, update));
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
