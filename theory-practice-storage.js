(() => {
  'use strict';

  window.createTheoryPracticeStorage = (paperNumber, status, papers = []) => {
    const legacyKey = `igcse0610-paper${paperNumber}-v1`;
    const key = window.StudentProgress?.storageKey(legacyKey) ?? legacyKey;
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

    function migrateQuestionFlags(record) {
      for (const { id: paperId, questions } of papers) {
        if (!record._questionMarkers?.[paperId]) continue;
        for (const { number, parts } of questions) {
          if (getMarker(record, paperId, number)?.flagged !== true || !parts.length) continue;
          if (!isRecord(record[paperId])) record[paperId] = {};
          const paperProgress = record[paperId];
          for (const { id: partId } of parts) {
            const previous = paperProgress[partId];
            if (typeof previous?.flagged === 'boolean') continue;
            paperProgress[partId] = { ...(isRecord(previous) ? previous : {}), flagged: true };
          }
          updateMarker(record, paperId, number, { flagged: false });
        }
      }
      return record;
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
        if (isRecord(record)) return migrateQuestionFlags(record);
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
        const updateFields = Object.keys(update);
        if (invalidate && !updateFields.length && !Number.isInteger(previous?.score)) continue;
        if (!isRecord(record[paperId])) record[paperId] = {};
        const part = { ...(isRecord(previous) ? previous : {}), ...update };
        if (invalidate) part.score = null;
        if (omitUnmarked && part.score === null && (invalidate || update.score === null)) delete part.score;
        if (Object.hasOwn(update, 'flagged') && part.flagged !== true) delete part.flagged;
        if (Object.keys(part).length) {
          record[paperId][partId] = part;
        } else {
          delete record[paperId][partId];
          if (!Object.keys(record[paperId]).length) delete record[paperId];
        }
        const flagOnly = updateFields.length === 1 && updateFields[0] === 'flagged';
        if (!flagOnly && question && getMarker(record, paperId, question.number)?.skipped === true &&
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
      const scoreBefore = memory[paperId]?.[partId]?.score ?? null;
      pendingParts.set(id, {
        paperId, partId, question,
        update: { ...previous?.update, ...update },
        invalidate: invalidate || (!Object.hasOwn(update, 'score') && previous?.invalidate === true),
      });
      const saved = flush();
      const scoreAfter = saved[paperId]?.[partId]?.score ?? null;
      if (window.StudentProgress && scoreAfter !== scoreBefore &&
          (invalidate || Object.hasOwn(update, 'score'))) {
        const part = question?.parts.find(item => item.id === partId);
        const paperCode = papers.find(paper => paper.id === paperId)?.code;
        if (part && !part.withdrawn && paperCode) {
          window.StudentProgress.record({
            paper: paperNumber,
            action: scoreAfter === null ? 'mark-cleared' : 'self-marked',
            reference: `${paperCode} Q${part.label}`,
            earned: scoreAfter,
            possible: part.marks,
            completed: scoreAfter === null ? 0 : 1,
            total: 1,
          });
        }
      }
      return saved;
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
          flagged: marker?.flagged === true || question.parts.some(part => memory[paperId]?.[part.id]?.flagged === true),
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
