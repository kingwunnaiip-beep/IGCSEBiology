(() => {
  'use strict';

  const classes = ['Moonstone', 'Diamond', 'Jade', 'Ruby', 'Peridot', 'Sapphire', 'Spinel'];
  const otherClass = 'other';
  const profilePrefix = 'igcse0610-student-v1:';
  const activeKey = 'igcse0610-active-student-v1';
  const queuePrefix = 'igcse0610-progress-event-v1:';
  const recoveryPrefix = 'igcse0610-recovered-progress-v1:';
  const activityPrefix = 'igcse0610-practice-activity-v1:';
  const activityRetention = 60 * 24 * 60 * 60 * 1000;
  const maxActivityRecords = 5000;
  const recoveredAt = '1970-01-01T00:00:00.000Z';
  const ackType = 'igcse0610-progress-ack';
  const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const googleOrigin = /^https:\/\/(?:script\.google\.com|(?:[a-z0-9-]+-)?script\.googleusercontent\.com)$/i;
  const actions = ['checked', 'self-marked', 'mark-cleared', 'finished'];
  const configuredUrl = String(window.STUDENT_PROGRESS_CONFIG?.endpoint ?? '').trim();
  const endpoint = /^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+\/s|macros\/s)\/[A-Za-z0-9_-]+\/exec\/?$/.test(configuredUrl)
    ? configuredUrl : '';

  function read(key, store = 'localStorage') {
    try {
      return JSON.parse(window[store].getItem(key));
    } catch (_) {
      return null;
    }
  }

  function write(key, value, store = 'localStorage') {
    try {
      window[store].setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function id() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
  }

  function nameFrom(value) {
    return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').normalize('NFC') : '';
  }

  function validName(name) {
    return Boolean(name && name.length <= 80 && !/[\u0000-\u001f\u007f]/u.test(name));
  }

  function classFrom(value) {
    if (typeof value !== 'string' || /[\u0000-\u001f\u007f-\u009f]/u.test(value)) return '';
    const name = nameFrom(value);
    if (!name || Array.from(name).length > 50) return '';
    return classes.find(preset => preset.toLowerCase() === name.toLowerCase()) ?? name;
  }

  function sameStudent(first, second) {
    return nameFrom(first.name).toLowerCase() === nameFrom(second.name).toLowerCase()
      && classFrom(first.studentClass).toLowerCase() === classFrom(second.studentClass).toLowerCase();
  }

  function profiles() {
    const result = new Map();
    for (const store of ['sessionStorage', 'localStorage']) {
      try {
        for (const key of Object.keys(window[store])) {
          if (!key.startsWith(profilePrefix)) continue;
          const profile = read(key, store);
          if (typeof profile?.id !== 'string' || !uuidPattern.test(profile.id) || key !== profilePrefix + profile.id
            || !validName(profile.name)) continue;
          const studentClass = classFrom(profile.studentClass);
          if (!studentClass) continue;
          result.set(profile.id, {
            id: profile.id, name: nameFrom(profile.name), studentClass, useExisting: profile.useExisting === true,
            recoverLegacy: profile.recoverLegacy === true,
          });
        }
      } catch (_) {}
    }
    return [...result.values()];
  }

  const activeId = read(activeKey, 'sessionStorage') ?? read(activeKey);
  const student = profiles().find(profile => profile.id === activeId);
  function storageKey(base) {
    return student?.useExisting ? base : `${base}:student:${student?.id ?? 'pending'}`;
  }

  function hasEarlierPractice() {
    for (const paper of [2, 4, 6]) {
      if (read(`igcse0610-paper${paper}-v1`) || read(`igcse0610-paper${paper}-annotations-v1`)) return true;
    }
    return false;
  }

  const inMemory = new Map();
  const activityMemory = new Map();
  const recentFinishes = new Map();
  let timer, flight, retryDelay = 3000, lastStatus = '', recoveryWaiting = false, recoveryBlocked = false;
  let activityWrites = 0;
  let status, syncButton;

  function progressFields(value) {
    return [2, 4, 6].includes(value?.paper) && actions.includes(value.action)
      && typeof value.reference === 'string' && Array.from(value.reference).length <= 90
      && [value.possible, value.completed, value.total].every(number => Number.isInteger(number) && number >= 0 && number <= 100000)
      && value.completed <= value.total
      && (value.action === 'mark-cleared' ? value.earned === null
        : Number.isInteger(value.earned) && value.earned >= 0 && value.earned <= value.possible);
  }

  function pending() {
    const items = new Map(inMemory);
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(queuePrefix)) continue;
        const event = read(key);
        if (!event || key !== queuePrefix + event.id || !uuidPattern.test(event.id)
          || typeof event.at !== 'string' || !Number.isFinite(Date.parse(event.at)) || !validName(event.name)
          || !classFrom(event.studentClass)
          || !progressFields(event)) continue;
        items.set(event.id, event);
      }
    } catch (_) {
      // Progress that could not be stored can still be sent while this page is open.
    }
    return [...items.values()];
  }

  function activityRecord(event) {
    const time = Date.parse(event.at);
    if (event.recovered === true || event.at === recoveredAt || !uuidPattern.test(event.id)
      || !Number.isFinite(time) || time < Date.now() - activityRetention || !progressFields(event)) return null;
    const {id, paper, action, reference, earned, possible, completed, total} = event;
    return {id, at: new Date(time).toISOString(), paper, action, reference, earned, possible, completed, total};
  }

  function profileActivityPrefix(profile) {
    return `${activityPrefix}${profile.id}:`;
  }

  function activityKey(profile, activity) {
    return `${profileActivityPrefix(profile)}${activity.at}:${activity.id}`;
  }

  function pruneActivity() {
    const cutoff = new Date(Date.now() - activityRetention).toISOString();
    const timestamp = key => key.slice(key.indexOf(':', activityPrefix.length) + 1, key.lastIndexOf(':'));
    try {
      const keys = Object.keys(localStorage).filter(key => key.startsWith(activityPrefix));
      keys.sort((first, second) => timestamp(second).localeCompare(timestamp(first)));
      for (const [index, key] of keys.entries()) {
        if (index >= maxActivityRecords || timestamp(key) < cutoff) localStorage.removeItem(key);
      }
    } catch (_) {}
    for (const [key, activity] of activityMemory) {
      if (activity.at < cutoff) activityMemory.delete(key);
    }
    activityWrites = 0;
  }

  function rememberActivity(event, owner) {
    const activity = activityRecord(event);
    if (!activity || !owner) return true;
    const key = activityKey(owner, activity);
    if (read(key)) {
      activityMemory.delete(key);
      return true;
    }
    const {paper, action, reference, earned, possible, completed, total} = activity;
    // Date, ID and profile are in the key. Never copy names, answers or other browser data.
    if (write(key, [paper, actions.indexOf(action), earned, possible, completed, total, reference])) {
      activityMemory.delete(key);
      if (++activityWrites >= 50) pruneActivity();
      return true;
    }
    activityMemory.set(key, activity);
    return false;
  }

  function activityOwner(event, owners) {
    const matches = owners.filter(owner => sameStudent(event, owner));
    return matches.length === 1 ? matches[0] : undefined;
  }

  function profileActivity(owner) {
    const prefix = profileActivityPrefix(owner);
    const results = new Map();
    for (const [key, activity] of activityMemory) {
      if (key.startsWith(prefix) && activityRecord(activity)) results.set(activity.id, activity);
    }
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(prefix)) continue;
        const value = read(key);
        if (!Array.isArray(value)) continue;
        const divide = key.lastIndexOf(':');
        const [paper, actionIndex, earned, possible, completed, total, reference] = value;
        const activity = activityRecord({
          id: key.slice(divide + 1), at: key.slice(prefix.length, divide),
          paper, action: actions[actionIndex], earned, possible, completed, total, reference,
        });
        if (activity) results.set(activity.id, activity);
      }
    } catch (_) {}
    return [...results.values()].sort((first, second) => first.at.localeCompare(second.at));
  }

  function recoveryRecord(paper, row, saved, owner) {
    let reference, possible, earned;
    if (paper === 2) {
      const [questionId, itemReference, correct, optionCount] = row;
      const answer = saved.answers?.[questionId];
      if (answer?.checked !== true || typeof answer.selected !== 'string' ||
        !/^[A-Z]$/.test(answer.selected) || answer.selected.charCodeAt(0) - 65 >= (optionCount ?? 4)) return null;
      reference = itemReference;
      possible = 1;
      earned = Number(answer.selected === correct);
    } else {
      const [paperId, partId, itemReference, marks] = row;
      earned = saved[paperId]?.[partId]?.score;
      if (!Number.isInteger(earned) || earned < 0 || earned > marks) return null;
      reference = itemReference;
      possible = marks;
    }
    return {
      id: id(), at: recoveredAt, recovered: true, name: owner.name, studentClass: owner.studentClass,
      paper, action: paper === 2 ? 'checked' : 'self-marked',
      reference, earned, possible, completed: 1, total: 1,
    };
  }

  function recoverSavedProgress(queued) {
    const catalog = window.StudentProgressCatalog;
    if (!catalog) return;
    const owners = profiles();
    const legacyOwner = owners.find(owner => owner.useExisting) ?? owners.find(owner => owner.recoverLegacy);
    recoveryWaiting = false;
    recoveryBlocked = false;
    let slots = Math.max(0, 40 - queued.filter(event => event.recovered === true).length);
    for (const owner of owners) {
      const stores = owner.id === legacyOwner?.id ? ['profile', 'legacy'] : ['profile'];
      for (const [store, paper] of stores.flatMap(store => [2, 4, 6].map(paper => [store, paper]))) {
        const base = `igcse0610-paper${paper}-v1`;
        const source = store === 'legacy' ? base : `${base}:student:${owner.id}`;
        const progress = read(source);
        const marker = `${recoveryPrefix}${owner.id}:${paper}:${store}`;
        const rows = catalog[paper];
        const savedCursor = read(marker);
        if (!progress || !Array.isArray(rows) || savedCursor === true) continue;
        const pendingReferences = new Set(queued.filter(event =>
          event.paper === paper && event.action !== 'finished' && sameStudent(event, owner)
        ).map(event => event.reference));
        const start = Number.isInteger(savedCursor) && savedCursor >= 0 ? savedCursor : 0;
        for (let index = start; index < rows.length; index++) {
          const event = recoveryRecord(paper, rows[index], progress, owner);
          if (!event || pendingReferences.has(event.reference) || !progressFields(event)) continue;
          if (!slots || !write(queuePrefix + event.id, event)) {
            recoveryWaiting = true;
            recoveryBlocked = slots > 0;
            write(marker, index);
            return;
          }
          queued.push(event);
          pendingReferences.add(event.reference);
          slots--;
        }
        if (!write(marker, true)) {
          recoveryWaiting = true;
          recoveryBlocked = true;
          return;
        }
      }
    }
  }

  function record(value) {
    if (!student || typeof value?.reference !== 'string') return;
    const {paper, action, earned, possible, completed, total} = value;
    const reference = Array.from(value.reference.trim()).slice(0, 90).join('');
    const score = {paper, action, reference, earned, possible, completed, total};
    if (!progressFields(score)) return;
    if (action === 'finished') {
      const signature = JSON.stringify(score);
      const prior = recentFinishes.get(paper);
      const now = Date.now();
      if (prior?.signature === signature && now - prior.at < 5000) return;
      recentFinishes.set(paper, {signature, at: now});
    } else {
      recentFinishes.delete(paper);
    }
    const event = {
      id: id(),
      at: new Date().toISOString(),
      name: student.name,
      studentClass: student.studentClass,
      ...score,
    };
    if (!write(queuePrefix + event.id, event)) inMemory.set(event.id, event);
    rememberActivity(event, student);
    document.dispatchEvent(new Event('student-progress-activity'));
    updateStatus();
    schedule(350);
  }

  function updateStatus() {
    if (!status) return;
    const waiting = pending().filter(event => sameStudent(event, student)).length;
    const waitingText = waiting === 1 ? '1 update waiting.' : `${waiting} updates waiting.`;
    const message = inMemory.size || (recoveryBlocked && !waiting) ? 'Browser storage is full or unavailable. Keep this page open until your progress syncs.'
      : activityMemory.size ? 'Some chart activity could not be saved in this browser.'
      : !endpoint ? `Google Sheets is not connected.${waiting ? ' ' + waitingText : ''}`
      : flight && waiting ? 'Sending progress…'
      : waiting && !navigator.onLine ? `Offline. ${waitingText}`
      : waiting && lastStatus === 'retry' ? `Sync unavailable. ${waitingText}`
      : waiting ? waitingText
      : lastStatus === 'sent' ? 'Progress sent to Google Sheets.' : 'Progress sync is ready.';
    if (status.textContent !== message) status.textContent = message;
    syncButton.hidden = !endpoint || !waiting;
    syncButton.disabled = Boolean(flight);
  }

  function schedule(delay) {
    if (!student || !endpoint || !navigator.onLine || flight) return;
    clearTimeout(timer);
    timer = setTimeout(send, delay);
  }

  function cameFromFrame(source, frame) {
    for (let ancestor = source; ancestor && ancestor !== window;) {
      if (ancestor === frame.contentWindow) return true;
      const parent = ancestor.parent;
      if (ancestor === parent) break;
      ancestor = parent;
    }
    return false;
  }

  function send() {
    if (flight || !navigator.onLine) return;
    const queued = pending();
    if (recoveryWaiting) recoverSavedProgress(queued);
    const batch = queued.sort((first, second) => Number(first.recovered === true) - Number(second.recovered === true)
      || first.at.localeCompare(second.at)).slice(0, 20);
    if (!batch.length) return;
    const requestId = id();
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.name = `student-progress-${requestId}`;
    frame.title = 'Google Sheets progress sync';
    const form = document.createElement('form');
    form.hidden = true;
    form.method = 'POST';
    form.action = endpoint;
    form.target = frame.name;
    for (const [name, value] of Object.entries({requestId, payload: JSON.stringify(batch)})) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value;
      form.append(input);
    }
    const started = setTimeout(() => finish(false), 15000);
    function finish(accepted) {
      clearTimeout(started);
      window.removeEventListener('message', acknowledge);
      frame.remove();
      form.remove();
      flight = null;
      if (accepted) {
        const owners = profiles();
        for (const event of batch) {
          const owner = activityOwner(event, owners);
          const saved = rememberActivity(event, owner);
          inMemory.delete(event.id);
          try { localStorage.removeItem(queuePrefix + event.id); } catch (_) {}
          if (!saved) rememberActivity(event, owner);
        }
        lastStatus = 'sent';
        retryDelay = 3000;
        if (pending().length || recoveryWaiting) schedule(300);
      } else {
        lastStatus = 'retry';
        schedule(retryDelay);
        retryDelay = Math.min(60000, retryDelay * 2);
      }
      updateStatus();
    }
    function acknowledge(event) {
      if (event.data?.type !== ackType || event.data.requestId !== requestId
        || typeof event.data.accepted !== 'boolean' || !googleOrigin.test(event.origin)
        || !cameFromFrame(event.source, frame)) return;
      finish(event.data.accepted);
    }
    flight = requestId;
    window.addEventListener('message', acknowledge);
    document.body.append(frame, form);
    form.submit();
    updateStatus();
  }

  function savedResults() {
    if (!student) return null;
    const history = {};
    for (const paper of [2, 4, 6]) {
      const base = `igcse0610-paper${paper}-v1`;
      const keys = new Set([storageKey(base)]);
      if (student.recoverLegacy) keys.add(base);
      history[paper] = Array.from(keys, key => read(key)).filter(Boolean);
    }
    return {history, activity: profileActivity(student)};
  }

  window.StudentProgress = {storageKey, record, savedResults};

  function mount() {
    const home = document.getElementById('home-student-progress');
    const dialog = document.createElement('dialog');
    dialog.id = 'student-progress-dialog';
    dialog.className = 'student-progress-dialog';
    dialog.setAttribute('aria-labelledby', 'student-progress-title');
    dialog.innerHTML = `
      <form class="student-progress-form">
        <h2 id="student-progress-title">Student details</h2>
        <div class="student-progress-fields">
          <label for="student-progress-name">Name</label>
          <input id="student-progress-name" name="studentName" type="text" autocomplete="off" maxlength="80" required autofocus>
          <label for="student-progress-class">Class</label>
          <select id="student-progress-class" name="studentClass" required>
            <option value="">Select your class</option>
          </select>
          <label for="student-progress-other-class" hidden>
            Class name
            <input id="student-progress-other-class" name="otherClass" type="text" autocomplete="off">
          </label>
        </div>
        <label id="student-progress-legacy-label" hidden>
          <input type="checkbox" id="student-progress-legacy">
          Include this browser’s earlier practice in this student’s progress sync
        </label>
        <p class="student-progress-privacy">Your name, class and saved scores sync to your teacher’s Google Sheet when connected.</p>
        <p class="student-progress-error" role="alert" hidden></p>
        <div class="student-progress-actions">
          <button id="student-progress-cancel" type="button" hidden>Cancel</button>
          <button id="student-progress-continue" type="submit">Start practice</button>
        </div>
      </form>`;
    const form = dialog.querySelector('form');
    const nameInput = dialog.querySelector('#student-progress-name');
    const classInput = dialog.querySelector('#student-progress-class');
    const otherInput = dialog.querySelector('#student-progress-other-class');
    const legacyInput = dialog.querySelector('#student-progress-legacy');
    const legacyLabel = dialog.querySelector('#student-progress-legacy-label');
    const cancel = dialog.querySelector('#student-progress-cancel');
    const error = dialog.querySelector('.student-progress-error');
    classInput.append(...classes.map(value => new Option(value, value)), new Option('Other', otherClass));

    function updateOtherClass() {
      const selected = classInput.value === otherClass;
      otherInput.parentElement.hidden = !selected;
      otherInput.disabled = !selected;
      otherInput.required = selected;
      otherInput.setCustomValidity('');
    }

    dialog.addEventListener('cancel', event => { if (!student && !home) event.preventDefault(); });
    cancel.addEventListener('click', () => dialog.close());
    nameInput.addEventListener('input', () => nameInput.setCustomValidity(''));
    classInput.addEventListener('change', updateOtherClass);
    otherInput.addEventListener('input', () => otherInput.setCustomValidity(''));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const name = nameFrom(nameInput.value);
      const isOther = classInput.value === otherClass;
      const studentClass = classFrom(isOther ? otherInput.value : classInput.value);
      if (!validName(name)) {
        nameInput.setCustomValidity('Enter your name.');
        nameInput.reportValidity();
        return;
      }
      if (!studentClass) {
        if (isOther) {
          otherInput.setCustomValidity('Enter a class name of up to 50 characters.');
          otherInput.reportValidity();
        }
        return;
      }
      const known = profiles();
      const identity = {name, studentClass};
      const activeMatch = student && sameStudent(student, identity);
      const claimLegacy = !legacyLabel.hidden && legacyInput.checked
        && !known.some(item => item.useExisting || item.recoverLegacy);
      if (activeMatch && !claimLegacy) {
        dialog.close();
        return;
      }
      const profile = (activeMatch ? student : known.filter(item => sameStudent(item, identity))
        .sort((first, second) => first.id.localeCompare(second.id))[0]) ?? {
          id: id(),
          ...identity,
          useExisting: claimLegacy && !known.length,
        };
      if (claimLegacy && !profile.useExisting) profile.recoverLegacy = true;
      const stored = write(profilePrefix + profile.id, profile);
      const storedForTab = write(profilePrefix + profile.id, profile, 'sessionStorage');
      const activeInTab = write(activeKey, profile.id, 'sessionStorage');
      const activeInBrowser = write(activeKey, profile.id);
      if ((stored || storedForTab) && (activeInTab || activeInBrowser)) location.reload();
      else {
        error.hidden = false;
        error.textContent = 'This browser could not save your student profile. Allow site storage and try again.';
      }
    });
    document.body.append(dialog);

    function openProfile() {
      form.reset();
      nameInput.setCustomValidity('');
      updateOtherClass();
      error.hidden = true;
      cancel.hidden = !student && !home;
      legacyLabel.hidden = profiles().some(item => item.useExisting || item.recoverLegacy) || !hasEarlierPractice();
      dialog.showModal();
    }

    const panelHost = home ?? document.getElementById('practice-finish')?.closest('aside');
    if (panelHost && student) {
      const panel = document.createElement('section');
      panel.className = 'student-progress-panel';
      panel.setAttribute('aria-label', 'Student progress');
      panel.innerHTML = `
        <div class="student-progress-profile"><strong></strong><span></span></div>
        <div class="student-progress-actions">
          <button id="student-progress-switch" type="button">Switch student</button>
          <button id="student-progress-sync" type="button" hidden>Retry sync</button>
        </div>
        <p id="student-progress-status" role="status"></p>`;
      panel.querySelector('strong').textContent = student.name;
      panel.querySelector('.student-progress-profile span').textContent = student.studentClass;
      panel.querySelector('#student-progress-switch').addEventListener('click', openProfile);
      syncButton = panel.querySelector('#student-progress-sync');
      status = panel.querySelector('#student-progress-status');
      syncButton.addEventListener('click', () => schedule(0));
      panelHost.prepend(panel);
      updateStatus();
    } else if (home) {
      const setup = document.createElement('button');
      setup.type = 'button';
      setup.className = 'home-profile-button';
      setup.textContent = 'Student profile';
      setup.setAttribute('aria-haspopup', 'dialog');
      setup.addEventListener('click', openProfile);
      home.append(setup);
    } else if (!student) {
      openProfile();
    }
  }

  window.addEventListener('online', () => {
    schedule(0);
    updateStatus();
  });
  window.addEventListener('offline', updateStatus);
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    if ((read(activeKey, 'sessionStorage') ?? read(activeKey)) !== activeId) {
      location.reload();
      return;
    }
    updateStatus();
    schedule(0);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) schedule(0);
  });
  window.addEventListener('storage', event => {
    if (event.key?.startsWith(queuePrefix)) {
      updateStatus();
      if (event.newValue) schedule(700);
    }
  });
  const queued = pending();
  const owners = profiles();
  pruneActivity();
  for (const event of queued) rememberActivity(event, activityOwner(event, owners));
  recoverSavedProgress(queued);
  mount();
  schedule(500);
})();
