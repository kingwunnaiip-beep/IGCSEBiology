(() => {
  'use strict';
  // Older question renderers may call these hooks. Whole-page annotation needs no image wrappers.
  window.annotateImagePanels = () => {};
  window.annotateImageFigure = () => {};
  function start() {
    if (window.PageAnnotations || !window.PageAnnotationToolbar) return;
    const choiceAreas='#answer-options label.answer,#question-context tr[data-answer-choice],#question-context [data-answer-choice],label.theory-choice,label.practice80-choice';
    const shapeTools = new Set(['line', 'arrow', 'rectangle', 'ellipse']);
    const choiceWritingTools = new Set(['pen', 'highlighter', ...shapeTools, 'check', 'eraser', 'laser']);
    const markTools = new Set(['text', 'pen', 'highlighter', ...shapeTools, 'check']);
    const validTools = new Set([...markTools, 'cursor', 'pan', 'select', 'eraser', 'laser']);
    const NS='http://www.w3.org/2000/svg', contexts=new Map();
    const page = location.pathname.split('/').pop() || 'index.html';
    const questionCount = document.querySelector('#question-count');
    const section = questionCount ? 'paper2' : page === 'paper6.html' ? 'paper6' : 'paper4';
    const legacyStorageKey = `igcse0610-${section}-annotations-v1`;
    const storageKey = window.StudentProgress?.storageKey(legacyStorageKey) ?? legacyStorageKey;
    const defaults = {tool: 'pen', color: '#ef4444', width: 3};
    const cursorTips = {
      pen: [3, 21], highlighter: [4, 21], line: [4, 20], arrow: [4, 20],
      rectangle: [4, 5], ellipse: [3, 5], text: [12, 5, 'text'],
    };
    const cursorImages = new Map();
    const pendingInk = new Map();
    let pendingSettings = {};
    let {tool, color, width} = defaults;
    let knownStorage;
    let storageMessage = '', retry;
    let database, fallback, fallbackWork, fallbackReady = false, refreshRequested = false;
    let restoreRequested = false, resetting = false, storageChannel;
    let open=false,selected=null,gesture=null,frame=0,busy=false,editor=null,laser=[],annotationPointer=null,blockedClick=null,pendingChoice=null;
    const surface=document.createElementNS(NS,'svg');surface.id='page-annotation-surface';surface.setAttribute('aria-label','Whole-page annotation layer');surface.setAttribute('role','img');surface.setAttribute('data-page-annotation','true');
    const hitArea = node('path', {'data-annotation-hit-area': 'true', fill: 'transparent'});
    hitArea.style.pointerEvents = 'fill';
    const artwork = node('g');
    surface.append(hitArea, artwork);
    const touchCursor = document.createElement('div');
    touchCursor.className = 'pa-touch-cursor';
    touchCursor.hidden = true;
    touchCursor.setAttribute('aria-hidden', 'true');
    const live=document.createElement('span');live.className='pa-sr-only';live.setAttribute('role','status');live.setAttribute('aria-live','polite');
    document.body.append(surface,touchCursor,live);
    const ui=window.PageAnnotationToolbar.create(action);document.body.append(ui.element);
    function contextKey() {
      if (document.querySelector('#question-search-empty:not([hidden]), #theory-navigation[hidden]')) {
        return `${questionCount ? 'paper2' : page}:no-question`;
      }
      if(questionCount)return 'paper2:'+((questionCount.textContent.match(/Question\s+(\d+)/i)||[])[1]||'1');
      const title=document.querySelector('#theory-title')?.textContent||'', detail=document.querySelector('#theory-paper-detail')?.textContent||'';
      return page+':'+((detail.match(/0610\/\d{2}\/(?:F\/M|M\/J|O\/N)\/\d{2}/)||[])[0]||'paper')+':'+((title.match(/Question\s+(\d+)/i)||[])[1]||'1');
    }
    let key=contextKey();
    function newContext(marks = []) {
      return {marks, history: [JSON.stringify(marks)], index: 0};
    }
    function state(){if(!contexts.has(key))contexts.set(key,newContext());return contexts.get(key);}
    function validColor(value) {
      return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
    }
    function validWidth(value) {
      return Number.isFinite(value) && value >= 1 && value <= 16;
    }
    function positiveNumber(value) {
      return Number.isFinite(value) && value > 0;
    }
    function newMarkId() {
      const [upper, lower] = crypto.getRandomValues(new Uint32Array(2));
      return 'pa-' + ((upper * 256 + (lower & 255)) % 1e12);
    }
    function validMark(mark) {
      if (!mark || typeof mark.id !== 'string' || !/^pa-\d{1,12}$/.test(mark.id) ||
          !markTools.has(mark.tool) || !validColor(mark.color) || !validWidth(mark.width)) return false;
      const {anchor, points} = mark;
      if (!anchor || (anchor.selector !== null && typeof anchor.selector !== 'string') ||
          !positiveNumber(anchor.baseW) || !positiveNumber(anchor.baseH)) return false;
      if (!Array.isArray(points) || points.length < (shapeTools.has(mark.tool) ? 2 : 1) ||
          !points.every(point => point && Number.isFinite(point.x) && Number.isFinite(point.y))) return false;
      if (mark.tool === 'text') return typeof mark.text === 'string' && positiveNumber(mark.fontSize);
      if (mark.tool === 'check') return positiveNumber(mark.size);
      return true;
    }
    function reportStorage(message) {
      if (message === storageMessage) return;
      storageMessage = message;
      document.dispatchEvent(new CustomEvent('practice-annotation-storage', {detail: message}));
      if (message) announce(message);
    }
    function readSaved(raw) {
      try {
        const saved = JSON.parse(raw);
        if (saved && typeof saved === 'object' && !Array.isArray(saved)) return saved;
      } catch (_) {
        reportStorage('Saved annotations could not be read in this browser.');
      }
      return {};
    }
    function restoreSaved(saved) {
      selected = annotationPointer = blockedClick = null;
      laser = [];
      tool = validTools.has(saved?.tool) ? saved.tool : defaults.tool;
      color = validColor(saved?.color) ? saved.color : defaults.color;
      width = validWidth(saved?.width) ? saved.width : defaults.width;
      const notes = saved?.notes ?? {};
      for (const context of new Set([...contexts.keys(), ...Object.keys(notes)])) {
        if (!context.startsWith(`${questionCount ? 'paper2' : page}:`)) continue;
        const marks = Array.isArray(notes[context]) ? notes[context] : [];
        const ids = new Set();
        const valid = marks.filter(mark => {
          if (!validMark(mark) || ids.has(mark.id)) return false;
          ids.add(mark.id);
          return true;
        });
        const previous = contexts.get(context);
        if (!valid.length) contexts.delete(context);
        else if (!previous || previous.history[previous.index] !== JSON.stringify(valid)) contexts.set(context, newContext(valid));
      }
      sync();
      schedule();
    }
    function refreshSaved() {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw === knownStorage) return;
        if (fallback === undefined && raw === null) discardPending();
        else if (fallback === undefined && hasPending()) {
          save();
          return;
        }
        knownStorage = raw;
        reportStorage('');
        restoreRequested = true;
        resumeStorage();
      } catch (_) {
        reportStorage('Saved annotations could not be read in this browser.');
      }
    }
    function hasPending() {
      return pendingInk.size || Object.keys(pendingSettings).length;
    }
    function discardPending() {
      pendingInk.clear();
      pendingSettings = {};
      clearTimeout(retry);
    }
    function queueInk(previous, current) {
      const base = pendingInk.get(key)?.base ?? previous;
      if (base === current) pendingInk.delete(key);
      else pendingInk.set(key, {base, current});
      save();
    }
    function mergeInk(latest, {base, current}) {
      const before = new Map(JSON.parse(base).map(mark => [mark.id, mark]));
      const after = new Map(JSON.parse(current).map(mark => [mark.id, mark]));
      const merged = new Map(latest.map(mark => [mark.id, mark]));
      for (const id of before.keys()) {
        if (!after.has(id)) merged.delete(id);
      }
      for (const [id, mark] of after) {
        if (!before.has(id) || (merged.has(id) && JSON.stringify(mark) !== JSON.stringify(before.get(id)))) {
          merged.set(id, mark);
        }
      }
      return [...merged.values()];
    }
    function combineRecord(saved, settings, ink, changes = []) {
      const notes = {...saved.notes};
      for (const [context, pending] of ink) {
        const previous = Array.isArray(notes[context]) ? notes[context].filter(validMark) : [];
        const current = mergeInk(previous, pending);
        if (current.length) notes[context] = current;
        else delete notes[context];
        changes.push({previous, current});
      }
      return {...defaults, ...saved, ...settings, notes};
    }
    function visibleRecord(saved, overlay) {
      return overlay === undefined ? saved : combineRecord(saved, overlay.settings, overlay.ink);
    }
    function openDatabase() {
      if (!database) {
        database = new Promise((resolve, reject) => {
          const request = indexedDB.open('igcse0610-annotation-backup', 1);
          request.onupgradeneeded = () => request.result.createObjectStore('sections');
          request.onsuccess = () => {
            request.result.onversionchange = () => {
              request.result.close();
              database = undefined;
            };
            resolve(request.result);
          };
          request.onerror = () => reject(request.error || new Error('Annotations database unavailable'));
          request.onblocked = () => reject(new Error('Annotations database is blocked'));
        }).catch(error => { database = undefined; throw error; });
      }
      return database;
    }
    async function backupTransaction(update) {
      const db = await openDatabase();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('sections', update ? 'readwrite' : 'readonly');
        const store = tx.objectStore('sections'), request = store.get(storageKey);
        let record;
        request.onsuccess = () => {
          try {
            record = update ? update(request.result) : request.result;
            if (update) {
              if (record === undefined) store.delete(storageKey);
              else store.put(record, storageKey);
            }
          } catch (error) {
            tx.abort();
            reject(error);
          }
        };
        tx.oncomplete = () => resolve(record);
        tx.onabort = tx.onerror = () => reject(tx.error || new Error('Annotations database transaction failed'));
      });
    }
    function refreshFallback() {
      if (fallbackWork || gesture || editor || resetting) {
        refreshRequested = true;
        return;
      }
      refreshRequested = false;
      fallbackWork = backupTransaction().then(overlay => {
        if (JSON.stringify(overlay) !== JSON.stringify(fallback)) {
          fallback = overlay;
          restoreRequested = true;
        }
      }).catch(() => {
        // Keep local storage usable when IndexedDB is unavailable.
      }).finally(() => {
        fallbackReady = true;
        fallbackWork = null;
        if (hasPending()) save();
        resumeStorage();
      });
    }
    function initializeStorage() {
      refreshSaved();
      try {
        storageChannel = new BroadcastChannel(storageKey);
        storageChannel.onmessage = refreshFallback;
      } catch (_) {
        // A refresh on page resume still works without BroadcastChannel.
      }
      refreshFallback();
    }
    function resumeStorage() {
      if (gesture || editor || resetting || fallbackWork) return;
      if (refreshRequested) {
        refreshFallback();
        return;
      }
      if (restoreRequested && !hasPending()) {
        restoreRequested = false;
        restoreSaved(visibleRecord(readSaved(knownStorage ?? null), fallback));
      }
    }
    function makeOverlay(saved, record) {
      const ink = [];
      const notes = saved.notes || {};
      for (const context of new Set([...Object.keys(notes), ...Object.keys(record.notes)])) {
        const oldMarks = Array.isArray(notes[context]) ? notes[context].filter(validMark) : [];
        const base = JSON.stringify(oldMarks), current = JSON.stringify(record.notes[context] || []);
        if (base !== current) ink.push([context, {base, current}]);
      }
      const settings = {};
      for (const name of Object.keys(defaults)) {
        if (record[name] !== (saved[name] ?? defaults[name])) settings[name] = record[name];
      }
      return {ink, settings};
    }
    function saveFallback() {
      // Take only this batch. Ink added while the transaction runs stays queued.
      const ink = new Map(pendingInk), settings = pendingSettings, changes = [];
      discardPending();
      fallbackWork = backupTransaction(overlay => {
        let raw = knownStorage;
        try { raw = localStorage.getItem(storageKey); } catch (_) {}
        const saved = readSaved(raw ?? null);
        if (raw !== knownStorage || JSON.stringify(overlay) !== JSON.stringify(fallback)) restoreRequested = true;
        knownStorage = raw;
        return makeOverlay(saved, combineRecord(visibleRecord(saved, overlay), settings, ink, changes));
      }).then(overlay => {
        fallback = overlay;
        storageChannel?.postMessage('updated');
        reportStorage('');
        for (const {previous, current} of changes) notifySheetChanges(previous, current);
        return true;
      }).catch(() => {
        for (const [context, prior] of ink) {
          const current = pendingInk.get(context)?.current ?? prior.current;
          if (prior.base === current) pendingInk.delete(context);
          else pendingInk.set(context, {base: prior.base, current});
        }
        pendingSettings = {...settings, ...pendingSettings};
        reportStorage('Annotations could not be saved in this browser. Changes are available in this tab and will retry automatically.');
        clearTimeout(retry);
        retry = setTimeout(save, 2000);
        return false;
      }).then(saved => {
        fallbackWork = null;
        if (saved && hasPending()) save();
        resumeStorage();
      });
    }
    function save() {
      if (!fallbackReady || fallbackWork || resetting) return;
      if (!hasPending()) {
        clearTimeout(retry);
        reportStorage('');
        return;
      }
      if (fallback !== undefined) {
        saveFallback();
        return;
      }
      const savedInkChanges = [];
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw === null && knownStorage) {
          // An external reset also discards changes awaiting a retry.
          discardPending();
          knownStorage = null;
          restoreRequested = true;
          resumeStorage();
          reportStorage('');
          return;
        }
        const record = combineRecord(readSaved(raw), pendingSettings, pendingInk, savedInkChanges);
        const next = JSON.stringify(record);
        localStorage.setItem(storageKey, next);
        const changedElsewhere = raw !== knownStorage;
        knownStorage = next;
        discardPending();
        if (changedElsewhere || restoreRequested) {
          restoreRequested = true;
          resumeStorage();
        }
        reportStorage('');
      } catch (_) {
        saveFallback();
        return;
      }
      for (const {previous, current} of savedInkChanges) notifySheetChanges(previous, current);
    }
    async function clearSaved() {
      resetting = true;
      finishGesture('discard');
      cancelText();
      await fallbackWork;
      let storageCleared = true, backupCleared = true;
      try {
        localStorage.removeItem(storageKey);
        knownStorage = null;
      } catch (_) {
        storageCleared = false;
      }
      try {
        await backupTransaction(() => undefined);
        fallback = undefined;
        storageChannel?.postMessage('updated');
      } catch (_) {
        backupCleared = fallback === undefined;
      }
      if (storageCleared && backupCleared) {
        finishGesture('discard');
        cancelText();
        discardPending();
        restoreRequested = false;
        contexts.clear();
        restoreSaved({});
        resetting = false;
        reportStorage('');
        return true;
      }
      resetting = false;
      reportStorage('Saved annotations could not be cleared in this browser.');
      return false;
    }
    function clone(value){return JSON.parse(JSON.stringify(value));}
    function announce(message){live.textContent=message;}
    function toolImage(name) {
      if (cursorImages.has(name)) return cursorImages.get(name);
      const icon = ui.element.querySelector(`button[data-tool="${name}"] svg`);
      if (!icon) return '';
      const svg = node('svg', {viewBox: '0 0 24 24', width: 24, height: 24});
      const outline = node('g', {
        fill: 'none', stroke: '#fff', 'stroke-width': 4,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      });
      outline.append(...[...icon.children].map(child => child.cloneNode(true)));
      const foreground = outline.cloneNode(true);
      foreground.setAttribute('stroke', '#173b31');
      foreground.setAttribute('stroke-width', '1.75');
      svg.append(outline, foreground);
      const image = `url("data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}")`;
      cursorImages.set(name, image);
      return image;
    }
    function activeCursor() {
      if (!open || tool === 'cursor') return 'auto';
      if (tool === 'pan') return gesture?.type === 'pan' ? 'grabbing' : 'grab';
      const [x, y, fallback = 'crosshair'] = cursorTips[tool] || [12, 12];
      const image = toolImage(tool);
      return image ? `${image} ${x} ${y}, ${fallback}` : fallback;
    }
    function positionTouchCursor({x, y}) {
      touchCursor.style.left = `${Math.max(4, Math.min(x + 14, innerWidth - 28))}px`;
      touchCursor.style.top = `${Math.max(4, Math.min(y - 34, innerHeight - 28))}px`;
    }
    function showTouchCursor(event, pos) {
      if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
      const image = toolImage(tool);
      if (!image) return;
      touchCursor.style.backgroundImage = image;
      positionTouchCursor(pos);
      touchCursor.hidden = false;
      surface.classList.add('pa-touch-active');
    }
    function hideTouchCursor() {
      if (touchCursor.hidden) return;
      touchCursor.hidden = true;
      surface.classList.remove('pa-touch-active');
    }
    function sync(){document.body.toggleAttribute('data-pa-choice-writing',open&&(choiceWritingTools.has(tool)||tool==='select'));const s=state();ui.setState({open,tool,color,width,canUndo:s.index>0,canRedo:s.index<s.history.length-1,hasMarks:s.marks.length>0});surface.style.pointerEvents='none';surface.style.cursor=activeCursor();}
    function answerSheetSelector(anchor) {
      const saved = anchor.selector;
      if (saved?.startsWith('#answer-')) return saved;
      if (!saved?.startsWith('#theory-question ') || !saved.includes(' img[src=')) return null;
      // Earlier builds could anchor printed graph ink by image source.
      let target;
      try { target = document.querySelector(saved); } catch (_) { return null; }
      return target?.matches('[data-annotation-sheet][id]') ? selector(target) : null;
    }
    function notifySheetChanges(previous, current) {
      if (questionCount) return;
      const sheets = new Map();
      for (const [phase, marks] of [['previous', previous], ['current', current]]) {
        for (const mark of marks) {
          const selector = answerSheetSelector(mark.anchor);
          if (!selector) continue;
          if (!sheets.has(selector)) sheets.set(selector, {previous: [], current: []});
          sheets.get(selector)[phase].push(mark);
        }
      }
      for (const [selector, ink] of sheets) {
        if (JSON.stringify(ink.previous) !== JSON.stringify(ink.current)) {
          const sheet = document.getElementById(selector.slice(1));
          if (sheet?.hasAttribute('data-annotation-sheet')) {
            sheet.dispatchEvent(new Event('practice-answer-ink-change', {bubbles: true}));
          } else {
            document.dispatchEvent(new CustomEvent('practice-offscreen-ink-saved', {detail: selector}));
          }
        }
      }
    }
    function commit() {
      const s = state(), previous = s.history[s.index], current = JSON.stringify(s.marks);
      if (current !== previous) {
        s.history = s.history.slice(0, s.index + 1);
        s.history.push(current);
        s.index++;
        queueInk(previous, current);
      }
      sync();
      schedule();
    }
    function history(delta) {
      finishGesture('interrupted');
      cancelText();
      const s = state(), next = s.index + delta;
      if (next < 0 || next >= s.history.length) return;
      const previous = s.history[s.index], current = s.history[next];
      s.index = next;
      s.marks = JSON.parse(current);
      selected = null;
      queueInk(previous, current);
      sync();
      schedule();
      announce(delta < 0 ? 'Annotation undone' : 'Annotation redone');
    }
    function node(tag,attrs={},text){const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(text!==undefined)el.textContent=text;return el;}
    function selector(el) {
      if (el === document.body || el === document.documentElement) return null;
      const bits = [];
      while (el && el !== document.body) {
        const partId = el.getAttribute('data-part');
        if (el.id || partId) {
          bits.unshift(el.id ? `#${CSS.escape(el.id)}` : `#theory-question [data-part="${CSS.escape(partId)}"]`);
          break;
        }
        const tag = el.localName;
        let index = 1;
        for (let sibling = el.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
          if (sibling.localName === tag) index++;
        }
        bits.unshift(`${tag}:nth-of-type(${index})`);
        el = el.parentElement;
      }
      return bits.join(' > ');
    }
    function anchorSelector(el) {
      if (el.matches('[data-annotation-sheet][id]')) return selector(el);
      const source = el instanceof HTMLImageElement && el.getAttribute('src');
      const scope = source && el.closest('[data-part], #question-context, #feedback, #theory-question');
      if (scope && source.length <= 256) {
        const image = `img[src="${CSS.escape(source)}"]`;
        if (scope.querySelectorAll(image).length === 1) return `${selector(scope)} ${image}`;
      }
      return selector(el);
    }
    function underneath(x,y){return document.elementsFromPoint(x,y).find(el=>!el.closest('#page-annotation-surface,#page-annotation-ui,.pa-text-editor,.pa-sr-only'))||document.body;}
    function anchorAt(x, y) {
      const hit = underneath(x, y);
      const el = hit.closest('[data-annotation-sheet][id]') ||
        hit.closest('img,svg,textarea,select,td,th,li,p,h1,h2,h3,h4,label,button,a,span') || hit;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || el === document.body || el === document.documentElement) return {selector: null, baseW: 1, baseH: 1};
      return {selector: anchorSelector(el), baseW: r.width, baseH: r.height};
    }
    function visibleAtAnchor(el) {
      if (el.checkVisibility?.({visibilityProperty: true, contentVisibilityAuto: true}) === false) return false;
      for (let closed = el.parentElement?.closest('details:not([open])'); closed; closed = closed.parentElement?.closest('details:not([open])')) {
        if (!closed.querySelector(':scope > summary')?.contains(el)) return false;
      }
      return true;
    }
    function geometry(anchor) {
      if (!anchor.selector) return {x: -scrollX, y: -scrollY, w: 1, h: 1, el: document.documentElement};
      let el;
      try { el = document.querySelector(anchor.selector); } catch (_) { return null; }
      if (!el?.getClientRects().length || !visibleAtAnchor(el)) return null;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return {x: rect.left, y: rect.top, w: rect.width, h: rect.height, el};
    }
    function point(x,y,a){const g=geometry(a);return g?{x:(x-g.x)/g.w,y:(y-g.y)/g.h}:{x:x+scrollX,y:y+scrollY};}
    function project(p,g){return {x:g.x+p.x*g.w,y:g.y+p.y*g.h};}
    function clipFor(el){let c={x:0,y:0,right:innerWidth,bottom:innerHeight};for(let p=el?.parentElement;p&&p!==document.body;p=p.parentElement){const st=getComputedStyle(p),r=p.getBoundingClientRect();if(/auto|scroll|hidden|clip/.test(st.overflowX)){c.x=Math.max(c.x,r.left+p.clientLeft);c.right=Math.min(c.right,r.left+p.clientLeft+p.clientWidth);}if(/auto|scroll|hidden|clip/.test(st.overflowY)){c.y=Math.max(c.y,r.top+p.clientTop);c.bottom=Math.min(c.bottom,r.top+p.clientTop+p.clientHeight);}}return c;}
    // Leave real controls in the browser's native hit-test path. The transparent
    // drawing path fills only the gaps, so touch gestures start on touch-action:none.
    function controlRects(){
      const controls=document.querySelectorAll('button,input,select,textarea,label,summary,a[href],area[href],[contenteditable]:not([contenteditable="false"]),[role="button"],[role="radio"],[role="checkbox"],[role="switch"],[role="tab"],[role="link"],[role="slider"],[role="combobox"],tr[data-answer-choice]'),rects=[];
      for(const el of controls){
        if(el.closest('#page-annotation-ui,.pa-text-editor,[inert]'))continue;
        // Source figures remain drawable; their separate full-size text links work normally.
        if(el.matches('a[href]')&&el.querySelector('img,svg,picture')&&![...el.childNodes].some(n=>n.nodeType===3?n.textContent.trim():n.nodeType===1&&!n.matches('img,svg,picture')&&n.textContent.trim()))continue;
        // Reject offscreen navigator items before measuring ancestor styles.
        const boxes=[...el.getClientRects()].filter(r=>r.width&&r.height&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight);if(!boxes.length)continue;
        const style=getComputedStyle(el);if(style.visibility==='hidden'||style.visibility==='collapse'||style.pointerEvents==='none'||!visibleAtAnchor(el))continue;
        const visible=clipFor(el);
        for(const r of boxes){
          const x=Math.max(0,visible.x,r.left),y=Math.max(0,visible.y,r.top),right=Math.min(innerWidth,visible.right,r.right),bottom=Math.min(innerHeight,visible.bottom,r.bottom);
          if(right>x&&bottom>y)rects.push({x,y,right,bottom});
        }
      }return rects;
    }
    function drawingHitPath(){
      if(!open||tool==='cursor')return '';
      const holes=controlRects(),ys=[...new Set([0,innerHeight,...holes.flatMap(r=>[r.y,r.bottom])])].sort((a,b)=>a-b),parts=[];
      // Sweep horizontal bands and union control intervals. Overlapping labels,
      // inputs and table rows must stay holes rather than cancelling each other.
      for(let i=1;i<ys.length;i++){
        const y=ys[i-1],bottom=ys[i],intervals=holes.filter(r=>r.y<bottom&&r.bottom>y).sort((a,b)=>a.x-b.x);let x=0;
        for(const r of intervals){if(r.x>x)parts.push(`M${x} ${y}H${r.x}V${bottom}H${x}Z`);x=Math.max(x,r.right);}
        if(x<innerWidth)parts.push(`M${x} ${y}H${innerWidth}V${bottom}H${x}Z`);
      }
      return parts.join('');
    }
    let rendered=new Map();
    function markNode(m,g){const ps=m.points.map(p=>project(p,g)),a=ps[0],b=ps[1]||a;const attrs={stroke:m.color,'stroke-width':m.width,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'};let n;
      if(m.tool==='pen'||m.tool==='highlighter'){
        attrs['stroke-width']=m.tool==='highlighter'?m.width*5:m.width;attrs.opacity=m.tool==='highlighter'?'.3':'1';
        n=ps.length===1?node('circle',{cx:a.x,cy:a.y,r:Number(attrs['stroke-width'])/2,fill:m.color,opacity:attrs.opacity,stroke:'none'}):node('path',{...attrs,d:ps.map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(' ')});
      }else if(m.tool==='rectangle')n=node('rect',{...attrs,x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(b.x-a.x),height:Math.abs(b.y-a.y)});
      else if(m.tool==='ellipse')n=node('ellipse',{...attrs,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2,rx:Math.abs(b.x-a.x)/2,ry:Math.abs(b.y-a.y)/2});
      else if(m.tool==='line'||m.tool==='arrow'){
        n=node('g');n.append(node('path',{...attrs,d:`M${a.x} ${a.y} L${b.x} ${b.y}`}));
        if(m.tool==='arrow'){const t=Math.atan2(b.y-a.y,b.x-a.x),len=Math.max(10,m.width*4);n.append(node('path',{...attrs,d:`M${b.x-len*Math.cos(t-.45)} ${b.y-len*Math.sin(t-.45)} L${b.x} ${b.y} L${b.x-len*Math.cos(t+.45)} ${b.y-len*Math.sin(t+.45)}`}));}
      }else if(m.tool==='check'){const size=m.size||36;n=node('path',{...attrs,d:`M${a.x-size*.45} ${a.y} L${a.x-size*.1} ${a.y+size*.3} L${a.x+size*.5} ${a.y-size*.45}`});}
      else if(m.tool==='text'){n=node('text',{x:a.x,y:a.y,fill:m.color,stroke:'none','font-family':'Arial, sans-serif','font-size':m.fontSize||20,'dominant-baseline':'hanging'});m.text.split('\n').forEach((line,i)=>n.append(node('tspan',{x:a.x,dy:i?'1.25em':'0'},line||' ')));}
      return n;
    }
    function schedule(){if(!frame)frame=requestAnimationFrame(render);}
    function render(){
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      const {innerWidth: viewWidth, innerHeight: viewHeight} = window;
      surface.style.width = `${viewWidth}px`;
      surface.style.height = `${viewHeight}px`;
      surface.setAttribute('viewBox', `0 0 ${viewWidth} ${viewHeight}`);
      hitArea.setAttribute('d', drawingHitPath());
      const defs = node('defs'), nodes = [defs];
      rendered = new Map();
      state().marks.forEach((m,i)=>{const g=geometry(m.anchor);if(!g)return;const c=clipFor(g.el);if(c.right<=c.x||c.bottom<=c.y)return;const clipid='pa-clip-'+i,cl=node('clipPath',{id:clipid});cl.append(node('rect',{x:c.x,y:c.y,width:c.right-c.x,height:c.bottom-c.y}));defs.append(cl);const group=node('g',{'data-mark-id':m.id,'data-tool':m.tool,'clip-path':`url(#${clipid})`}),art=markNode(m,g);if(!art)return;group.append(art);nodes.push(group);rendered.set(m.id,{group,g,clip:c,mark:m});});
      const now=performance.now();laser=laser.filter(p=>now-p.time<1000);if(laser.length){nodes.push(node('path',{d:laser.map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(' '),stroke:color,'stroke-width':5,fill:'none','stroke-linecap':'round',opacity:Math.max(.08,1-(now-laser.at(-1).time)/1000),class:'pa-laser'}));schedule();}
      artwork.replaceChildren(...nodes);
      for(const item of rendered.values()){const b=item.group.getBBox();item.box={x:b.x,y:b.y,w:Math.max(b.width,2),h:Math.max(b.height,2)};}
      const box=rendered.get(selected)?.box;if(open&&tool==='select'&&box){const sel=node('g',{'data-selection':'true',stroke:'#3488e6',fill:'none','stroke-width':1.5});sel.append(node('rect',{x:box.x-4,y:box.y-4,width:box.w+8,height:box.h+8,'stroke-dasharray':'5 3'}));for(const [x,y] of [[box.x,box.y],[box.x+box.w,box.y],[box.x,box.y+box.h],[box.x+box.w,box.y+box.h]])sel.append(node('rect',{x:x-4,y:y-4,width:8,height:8,fill:'white'}));artwork.append(sel);}
    }
    function distance(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);}
    function hit(x,y,tolerance=8){const p={x,y};for(const m of [...state().marks].reverse()){const v=rendered.get(m.id);if(!v)continue;const b=v.box,c=v.clip;if(x<c.x||x>c.right||y<c.y||y>c.bottom||x<b.x-tolerance||x>b.x+b.w+tolerance||y<b.y-tolerance||y>b.y+b.h+tolerance)continue;
        if(m.tool==='text'||m.tool==='check')return m;
        const ps=m.points.map(p=>project(p,v.g));let segments=[];
        if(m.tool==='rectangle'){const a=ps[0],z=ps[1];segments=[a,{x:z.x,y:a.y},z,{x:a.x,y:z.y},a];}
        else if(m.tool==='ellipse'){const a=ps[0],z=ps[1],cx=(a.x+z.x)/2,cy=(a.y+z.y)/2,rx=Math.abs(z.x-a.x)/2,ry=Math.abs(z.y-a.y)/2;for(let i=0;i<=40;i++){let t=i*Math.PI/20;segments.push({x:cx+rx*Math.cos(t),y:cy+ry*Math.sin(t)});}}
        else segments=ps;
        const radius=tolerance+(m.tool==='highlighter'?m.width*2.5:m.width/2);if(segments.length===1&&Math.hypot(x-segments[0].x,y-segments[0].y)<=radius)return m;
        for(let i=1;i<segments.length;i++)if(distance(p,segments[i-1],segments[i])<=radius)return m;
      }return null;}
    function removeAt(x,y){const m=hit(x,y,8+width*2);if(m){state().marks=state().marks.filter(v=>v.id!==m.id);if(selected===m.id)selected=null;schedule();}}
    function selectionHandleAt(x,y){
      const current=rendered.get(selected);let handle=null;
      if(current){const b=current.box;[[b.x,b.y],[b.x+b.w,b.y],[b.x,b.y+b.h],[b.x+b.w,b.y+b.h]].forEach((p,i)=>{if(Math.hypot(x-p[0],y-p[1])<10)handle=i;});}
      return handle;
    }
    function scrollTarget(el){for(let p=el;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p);if((/auto|scroll/.test(s.overflowY)&&p.scrollHeight>p.clientHeight+1)||(/auto|scroll/.test(s.overflowX)&&p.scrollWidth>p.clientWidth+1))return p;}return window;}
    function beginGesture(e,pos={x:e.clientX,y:e.clientY},button=e.button){if(!open||tool==='cursor'||button!==0||e.isPrimary===false||gesture)return;annotationPointer={id:e.pointerId};e.preventDefault();cancelText();render();const before=JSON.stringify(state().marks);
      if(tool==='text'){openText(anchorAt(pos.x,pos.y),pos);return;}
      if(tool==='pan'){gesture={id:e.pointerId,type:'pan',last:pos,target:scrollTarget(underneath(pos.x,pos.y))};surface.style.cursor='grabbing';}
      else if(tool==='laser'){gesture={id:e.pointerId,type:'laser'};laser.push({...pos,time:performance.now()});schedule();}
      else if(tool==='eraser'){gesture={id:e.pointerId,type:'erase',before};removeAt(pos.x,pos.y);}
      else if(tool==='select'){
        const current=rendered.get(selected),handle=selectionHandleAt(pos.x,pos.y);
        const m=handle!==null?current.mark:hit(pos.x,pos.y);selected=m?.id||null;
        if(m)gesture={id:e.pointerId,type:handle!==null?'resize':'move',before,start:pos,mark:m,original:clone(m),box:rendered.get(m.id).box,handle};schedule();
      }else{const anchor=anchorAt(pos.x,pos.y),m={id:newMarkId(),tool,color,width,anchor,points:[point(pos.x,pos.y,anchor)]};if(shapeTools.has(tool))m.points.push({...m.points[0]});if(tool==='check')m.size=36;state().marks.push(m);gesture={id:e.pointerId,type:'draw',before,mark:m,start:pos};selected=null;schedule();}
      if (gesture) {
        try { surface.setPointerCapture(e.pointerId); } catch (_) { /* A document listener still ends the gesture. */ }
        showTouchCursor(e, {x: e.clientX, y: e.clientY});
      }
    }
    surface.addEventListener('pointerdown',e=>beginGesture(e));
    function moveGesture(e){if(!gesture||gesture.id!==e.pointerId)return;e.preventDefault();const p={x:e.clientX,y:e.clientY},g=gesture;
      if (!touchCursor.hidden) positionTouchCursor(p);
      if(g.type==='pan'){g.target.scrollBy(g.last.x-p.x,g.last.y-p.y);g.last=p;schedule();}
      else if(g.type==='laser'){laser.push({...p,time:performance.now()});schedule();}
      else if(g.type==='erase')removeAt(p.x,p.y);
      else if (g.type === 'draw') {
        const m = g.mark, geo = geometry(m.anchor);
        if (!geo) return;
        const pt = {x: (p.x - geo.x) / geo.w, y: (p.y - geo.y) / geo.h};
        if (m.tool === 'pen' || m.tool === 'highlighter') {
          const last = project(m.points.at(-1), geo);
          if (Math.hypot(last.x - p.x, last.y - p.y) > .4) m.points.push(pt);
        } else if (m.tool === 'check') {
          const distance = Math.hypot(p.x - g.start.x, p.y - g.start.y);
          if (distance > 3) m.size = Math.max(24, distance);
        } else m.points[1] = pt;
        schedule();
      }
      else if(g.type==='move'){const geo=geometry(g.mark.anchor);if(!geo)return;g.mark.points=g.original.points.map(q=>({x:q.x+(p.x-g.start.x)/geo.w,y:q.y+(p.y-g.start.y)/geo.h}));schedule();}
      else if(g.type==='resize'){const b=g.box,opposite=[[b.x+b.w,b.y+b.h],[b.x,b.y+b.h],[b.x+b.w,b.y],[b.x,b.y]][g.handle],nb={x:Math.min(p.x,opposite[0]),y:Math.min(p.y,opposite[1]),w:Math.max(8,Math.abs(p.x-opposite[0])),h:Math.max(8,Math.abs(p.y-opposite[1]))},geo=geometry(g.mark.anchor);if(!geo)return;g.mark.points=g.original.points.map(q=>{const qp=project(q,geo);return point(nb.x+(qp.x-b.x)*nb.w/b.w,nb.y+(qp.y-b.y)*nb.h/b.h,g.mark.anchor);});if(g.mark.tool==='text')g.mark.fontSize=Math.max(8,Math.min(120,g.original.fontSize*nb.h/b.h));if(g.mark.tool==='check')g.mark.size=g.original.size*nb.w/b.w;schedule();}
    }
    surface.addEventListener('pointermove',moveGesture);
    function finishGesture(mode = 'complete') {
      pendingChoice = null;
      hideTouchCursor();
      const g = gesture;
      if (!g) return;
      gesture = null;
      if (surface.hasPointerCapture(g.id)) surface.releasePointerCapture(g.id);
      let keep = mode === 'complete' || (mode === 'interrupted' && g.type === 'draw');
      if (keep && g.type === 'draw' && shapeTools.has(g.mark.tool)) {
        const m = g.mark, [a, b] = m.points;
        const length = Math.hypot((b.x - a.x) * m.anchor.baseW, (b.y - a.y) * m.anchor.baseH);
        if (length < 3) {
          if (mode === 'interrupted') keep = false;
          else m.points[1] = {x: a.x + 60 / m.anchor.baseW, y: a.y + (m.tool === 'line' || m.tool === 'arrow' ? 0 : 40 / m.anchor.baseH)};
        }
      }
      if (g.before && !keep) state().marks = JSON.parse(g.before);
      if (g.before && keep) commit();
      else { sync(); schedule(); }
      queueMicrotask(resumeStorage);
    }
    function endPointer(e, interrupted = false) {
      if (annotationPointer?.id === e.pointerId) {
        blockedClick = {id: e.pointerId, x: e.clientX, y: e.clientY, time: performance.now()};
        annotationPointer = null;
      }
      if (gesture?.id !== e.pointerId) return;
      if (!interrupted && gesture.type === 'draw') moveGesture(e);
      finishGesture(interrupted ? 'interrupted' : 'complete');
    }
    surface.addEventListener('lostpointercapture', e => {
      if (e.target === surface && gesture?.id === e.pointerId) finishGesture('interrupted');
    });
    // Capture keeps an annotation-owned stroke off controls throughout its drag.
    // Also discard its compatibility click, without swallowing the next deliberate
    // pointer press or keyboard/programmatic clicks (e.g. the explanation Next button).
    document.addEventListener('pointerdown',e=>{
      blockedClick=null;pendingChoice=null;
      if(!open||(!choiceWritingTools.has(tool)&&tool!=='select')||e.button!==0||e.isPrimary===false||gesture)return;
      if(e.target.closest('#page-annotation-ui,.pa-text-editor,textarea,select,[contenteditable]'))return;
      const choice=e.target.closest(choiceAreas);if(!choice)return;
      if(tool==='select'){
        render();
        if(hit(e.clientX,e.clientY)||selectionHandleAt(e.clientX,e.clientY)!==null){beginGesture(e);e.stopPropagation();}
        return;
      }
      pendingChoice={id:e.pointerId,button:e.button,start:{x:e.clientX,y:e.clientY}};
    },true);
    document.addEventListener('pointermove',e=>{
      if (gesture?.id === e.pointerId && !surface.contains(e.target) && !surface.hasPointerCapture(e.pointerId)) moveGesture(e);
      if(!pendingChoice||pendingChoice.id!==e.pointerId)return;
      const {start,button}=pendingChoice;
      if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<=5)return;
      // A tap keeps its native answer action. Once a drag begins, capture on the
      // stable SVG root and draw from the original press, not the threshold point.
      pendingChoice=null;beginGesture(e,start,button);moveGesture(e);e.stopPropagation();
    },{capture:true,passive:false});
    for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{
      endPointer(e, type === 'pointercancel');
      if(pendingChoice?.id===e.pointerId)pendingChoice=null;
    },true);
    document.addEventListener('dragstart',e=>{if(pendingChoice)e.preventDefault();},true);
    document.addEventListener('click',e=>{
      if(!blockedClick||!e.detail||performance.now()-blockedClick.time>1000)return;
      if(e.pointerId!==undefined&&e.pointerId!==blockedClick.id)return;
      if(Math.hypot(e.clientX-blockedClick.x,e.clientY-blockedClick.y)>8)return;
      e.preventDefault();e.stopImmediatePropagation();blockedClick=null;
    },true);
    surface.addEventListener('wheel',e=>{if(!open||tool==='cursor')return;e.preventDefault();scrollTarget(underneath(e.clientX,e.clientY)).scrollBy(e.deltaX,e.deltaY);schedule();},{passive:false});
    surface.addEventListener('dblclick',e=>{if(tool!=='select')return;const m=hit(e.clientX,e.clientY);if(m?.tool==='text')openText(m.anchor,{x:e.clientX,y:e.clientY},m);});
    function cancelText(){if(editor){editor.remove();editor=null;queueMicrotask(resumeStorage);}}
    function openText(anchor,pos,existing){cancelText();const origin=point(pos.x,pos.y,anchor);const root=document.createElement('div');root.className='pa-text-editor';root.setAttribute('data-annotation-editor','true');root.style.left=Math.max(8,Math.min(pos.x,innerWidth-240))+'px';root.style.top=Math.max(8,Math.min(pos.y,innerHeight-145))+'px';const input=document.createElement('textarea');input.setAttribute('aria-label','Annotation text');input.placeholder='Type a note';input.value=existing?.text||'';input.style.color=color;const save=document.createElement('button'),cancel=document.createElement('button');save.type=cancel.type='button';save.textContent='✓';save.title='Save text';save.setAttribute('aria-label','Save annotation text');cancel.textContent='×';cancel.title='Cancel text';cancel.setAttribute('aria-label','Cancel annotation text');root.append(input,save,cancel);document.body.append(root);editor=root;
      function accept(){const text=input.value.trim();if(text){if(existing)existing.text=text;else state().marks.push({id:newMarkId(),tool:'text',color,width,anchor,points:[origin],fontSize:Math.max(16,width*5+8),text});commit();}cancelText();}
      save.addEventListener('click',accept);cancel.addEventListener('click',cancelText);input.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();accept();}else if(e.key==='Escape'){e.preventDefault();cancelText();}});requestAnimationFrame(()=>input.focus());
    }
    let capturePromise;
    function captureLibrary(){if(window.html2canvas)return Promise.resolve(window.html2canvas);if(!capturePromise)capturePromise=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='vendor/html2canvas.min.js';s.onload=()=>resolve(window.html2canvas);s.onerror=()=>reject(new Error('Unable to load the bundled PNG exporter.'));document.head.append(s);});return capturePromise;}
    async function download(){if(busy||!state().marks.length)return;finishGesture();cancelText();busy=true;announce('Preparing annotated page image');const prior=selected;selected=null;render();
      // Freeze the ink before the DOM exporter temporarily measures/scrolls its cloned document.
      const view={w:innerWidth,h:innerHeight,x:scrollX,y:scrollY},ink=surface.cloneNode(true);ink.removeAttribute('id');ink.setAttribute('xmlns',NS);ink.setAttribute('style','');ink.setAttribute('width',view.w);ink.setAttribute('height',view.h);for(const transient of ink.querySelectorAll('[data-annotation-hit-area], .pa-laser'))transient.remove();const frozenInk=new XMLSerializer().serializeToString(ink);
      try{await document.fonts.ready;const capture=await captureLibrary();const scale=Math.min(2,window.devicePixelRatio||1);const canvas=await capture(document.body,{scale,width:view.w,height:view.h,x:view.x,y:view.y,scrollX:view.x,scrollY:view.y,windowWidth:view.w,windowHeight:view.h,useCORS:true,backgroundColor:getComputedStyle(document.body).backgroundColor||'#f4f6ef',ignoreElements:el=>el.id==='page-annotation-ui'||el.id==='page-annotation-surface'||el.classList?.contains('pa-text-editor')||el.classList?.contains('pa-sr-only'),logging:false});
        // Composite captured viewport ink over the text and scientific images.
        const url=URL.createObjectURL(new Blob([frozenInk],{type:'image/svg+xml'}));const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url;});const composite=canvas.getContext('2d');composite.save();composite.setTransform(1,0,0,1,0,0);composite.drawImage(image,0,0,canvas.width,canvas.height);composite.restore();URL.revokeObjectURL(url);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('PNG export failed');const href=URL.createObjectURL(blob),link=document.createElement('a');link.href=href;link.download='biology-'+key.replace(/[^a-z0-9-]/gi,'-')+'-annotated.png';link.click();setTimeout(()=>URL.revokeObjectURL(href),10000);announce('Annotated page view downloaded');
      }catch(e){announce('Could not export this view: '+(e.message||'try again'));}finally{busy=false;selected=prior;schedule();}}
    function action(type, value) {
      const previousTool = tool, previousColor = color, previousWidth = width;
      if (type === 'open') { open = true; if (tool === 'cursor') tool = defaults.tool; }
      else if (type === 'write') { finishGesture(); cancelText(); open = true; tool = 'pen'; selected = null; }
      else if (type === 'close' || type === 'collapse') { finishGesture(); cancelText(); open = false; }
      else if (type === 'tool' && validTools.has(value)) { finishGesture(); cancelText(); tool = value; selected = null; }
      else if (type === 'color' && validColor(value)) color = value;
      else if (type === 'width') width = Math.max(1, Math.min(16, Number(value) || defaults.width));
      else if (type === 'undo') { history(-1); return; }
      else if (type === 'redo') { history(1); return; }
      else if (type === 'clear') { finishGesture(); cancelText(); state().marks = []; selected = null; commit(); announce('Annotations cleared'); return; }
      else if (type === 'download') { download(); return; }
      if (tool !== previousTool) pendingSettings.tool = tool;
      if (color !== previousColor) pendingSettings.color = color;
      if (width !== previousWidth) pendingSettings.width = width;
      if (hasPending()) save();
      sync();
      schedule();
    }
    document.addEventListener('keydown',e=>{if(!open||e.target.closest('input,textarea,[contenteditable="true"]'))return;const modifier=e.ctrlKey||e.metaKey;if(modifier&&e.key.toLowerCase()==='z'){e.preventDefault();history(e.shiftKey?1:-1);}else if(modifier&&e.key.toLowerCase()==='y'){e.preventDefault();history(1);}else if((e.key==='Delete'||e.key==='Backspace')&&selected){e.preventDefault();state().marks=state().marks.filter(m=>m.id!==selected);selected=null;commit();}else if(e.key==='Escape'){e.preventDefault();if(selected){selected=null;schedule();}else action('collapse');}});
    document.addEventListener('scroll',schedule,true);window.addEventListener('resize',schedule,{passive:true});
    document.addEventListener('practice-typography-change', schedule);
    document.addEventListener('load', event => { if (event.target instanceof HTMLImageElement) schedule(); }, true);
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule);
    new ResizeObserver(schedule).observe(document.body);
    new MutationObserver(records=>{if(records.every(r=>surface.contains(r.target)||ui.element.contains(r.target)||r.target===live||r.target===touchCursor||r.target.closest?.('.pa-text-editor')))return;const next=contextKey();if(next!==key){finishGesture('interrupted');cancelText();key=next;selected=null;laser=[];sync();}schedule();}).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden','open']});
    function saveInterruptedInk() {
      finishGesture('interrupted');
      if (hasPending()) save();
    }
    window.addEventListener('blur', saveInterruptedInk);
    window.addEventListener('pagehide', saveInterruptedInk);
    document.addEventListener('visibilitychange', () => { if (document.hidden) saveInterruptedInk(); });
    window.addEventListener('storage', event => {
      try { if (event.storageArea !== localStorage) return; } catch (_) { return; }
      if (event.key === storageKey || event.key === null) refreshSaved();
      else if (hasPending()) save();
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) { refreshSaved(); refreshFallback(); }
    });
    window.PageAnnotations=Object.freeze({clearSaved,startWriting:()=>action('write'),getState:()=>Object.freeze({open,tool,color,width,context:key,count:state().marks.length,canUndo:state().index>0,canRedo:state().index<state().history.length-1,selected,busy,markTypes:state().marks.map(m=>m.tool)})});
    initializeStorage();
    sync();
    schedule();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
