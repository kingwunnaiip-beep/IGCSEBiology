(() => {
  'use strict';

  window.createTheoryPracticeStorage = (paperNumber, status) => {
    const key = `igcse0610-paper${paperNumber}-v1`;
    const pendingParts = new Map();
    const pendingMarkers = new Map();
    const savedMessage = 'Progress and annotations are saved in this browser.';
    let memory = {};
    let hadSavedRecord = false;
    let pendingView;
    let annotationError = '';
    let practiceError = '';
    let retry;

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

    function updateStatus() {
      const message = [practiceError, annotationError].filter(Boolean).join(' ') || savedMessage;
      if (status.textContent !== message) status.textContent = message;
    }

    function read() {
      const raw = localStorage.getItem(key);
      if (raw === null && hadSavedRecord) forgetPending();
      hadSavedRecord = raw !== null;
      try {
        const record = JSON.parse(raw ?? '{}');
        if (isRecord(record)) return record;
      } catch (_) { /* A new change can replace malformed saved data. */ }
      practiceError = 'Saved practice data could not be read. You can continue practising.';
      updateStatus();
      return {};
    }

    function applyPending(record, omitUnmarked = false) {
      for (const {paperId, number, update} of pendingMarkers.values()) {
        updateMarker(record, paperId, number, update);
      }
      for (const {paperId, partId, update, question, invalidate} of pendingParts.values()) {
        const previous = record[paperId]?.[partId];
        if (invalidate && !Object.keys(update).length && !Number.isInteger(previous?.score)) continue;
        if (!isRecord(record[paperId])) record[paperId] = {};
        const part = { ...(isRecord(previous) ? previous : {}), ...update };
        if (invalidate) part.score = null;
        if (omitUnmarked && part.score === null && (invalidate || update.score === null)) delete part.score;
        record[paperId][partId] = part;
        if (question && getMarker(record, paperId, question.number)?.skipped === true &&
            marksStatus(record[paperId], question) !== 'unfinished') {
          updateMarker(record, paperId, question.number, { skipped: false });
        }
      }
      if (pendingView) record._view = pendingView;
      return record;
    }

    function reportFailure() {
      practiceError = 'This browser could not save practice data. Changes are available in this tab and will retry automatically.';
      updateStatus();
    }

    function load() {
      try {
        memory = applyPending(read());
      } catch (_) {
        memory = applyPending(memory);
        reportFailure();
      }
      return memory;
    }

    function discardPending() {
      pendingParts.clear();
      pendingMarkers.clear();
      pendingView = undefined;
      clearTimeout(retry);
    }

    function forgetPending() {
      discardPending();
      hadSavedRecord = false;
      practiceError = '';
      memory = {};
      updateStatus();
    }

    function flush() {
      if (!pendingView && !pendingParts.size && !pendingMarkers.size) return load();
      try {
        const record = read();
        if (!pendingView && !pendingParts.size && !pendingMarkers.size) {
          memory = record;
          return memory;
        }
        memory = applyPending(record);
        try {
          localStorage.setItem(key, JSON.stringify(memory));
        } catch (error) {
          const clearingScore = [...pendingParts.values()].some(({invalidate, update}) => invalidate || update.score === null);
          if (error.name !== 'QuotaExceededError' || !clearingScore) throw error;
          // An omitted score and null are both unmarked. Omitting it can free space.
          const compact = applyPending(read(), true);
          localStorage.setItem(key, JSON.stringify(compact));
          memory = compact;
        }
        hadSavedRecord = true;
        discardPending();
        practiceError = '';
        updateStatus();
      } catch (_) {
        memory = applyPending(memory);
        reportFailure();
        clearTimeout(retry);
        retry = setTimeout(flush, 2000);
      }
      return memory;
    }

    function patchPart(paperId, partId, update, question, invalidate = false) {
      const id = JSON.stringify([paperId, partId]);
      const previous = pendingParts.get(id);
      pendingParts.set(id, {
        paperId, partId, question,
        update: { ...previous?.update, ...update },
        invalidate: invalidate || (!Object.hasOwn(update, 'score') && previous?.invalidate === true),
      });
      return flush();
    }

    return {
      key,
      load,
      savePart: patchPart,
      invalidateScore(paperId, partId, question) {
        const record = load();
        if (!Number.isInteger(record[paperId]?.[partId]?.score)) return record;
        return patchPart(paperId, partId, {}, question, true);
      },
      setAnnotationError(message) {
        annotationError = message;
        updateStatus();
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
        const id = JSON.stringify([paperId, number]);
        pendingMarkers.set(id, {paperId, number, update: {...pendingMarkers.get(id)?.update, ...update}});
        return flush();
      },
      saveView(view) {
        pendingView = view;
        return flush();
      },
      forgetPending,
      reset() {
        try {
          localStorage.removeItem(key);
          forgetPending();
          return true;
        } catch (_) {
          reportFailure();
          return false;
        }
      },
    };
  };
})();
