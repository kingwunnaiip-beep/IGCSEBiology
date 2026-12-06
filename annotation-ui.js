(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const POSITION_KEY = 'igcse0610-page-annotation-position-v1';
  const drawings = {
    cursor: '<path d="M5 3 19 14l-7 1-3 7Z"/>',
    pan: '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
    select: '<path d="M8 4H4v4M16 4h4v4M4 16v4h4M20 16v4h-4"/><path d="M9 9h6v6H9Z" stroke-dasharray="2 2"/>',
    text: '<path d="M4 5h16M12 5v15M8 20h8M4 5v3M20 5v3"/>',
    pen: '<path d="m4 16-1 5 5-1L20 8a2.8 2.8 0 0 0-4-4Z"/><path d="m14 6 4 4M4 16l4 4"/>',
    highlighter: '<path d="m5 12 8-9 7 7-9 8-4-1Z"/><path d="m7 17-3 4h7l1-3M11 5l7 7"/>',
    line: '<path d="M4 20 20 4"/>',
    arrow: '<path d="M4 20 20 4M9 4h11v11"/>',
    rectangle: '<rect x="4" y="5" width="16" height="14" rx="1"/>',
    ellipse: '<ellipse cx="12" cy="12" rx="9" ry="7"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    eraser: '<path d="m3 14 10-10a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-8 9H9Z"/><path d="m8 9 10 9M13 21h8"/>',
    laser: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 1v2M12 21v2M1 12h2M21 12h2"/>',
    colour: '<circle cx="12" cy="12" r="8" class="pac-current-colour"/>',
    width: '<path d="M5 6h14M5 12h14M5 19h14"/><path d="M5 12h14" stroke-width="3"/><path d="M5 19h14" stroke-width="5"/>',
    undo: '<path d="m8 4-5 5 5 5M3 9h10a7 7 0 0 1 0 14"/>',
    redo: '<path d="m16 4 5 5-5 5M21 9H11a7 7 0 0 0 0 14"/>',
    clear: '<path d="M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7M14 10v7"/>',
    download: '<path d="M12 3v13m-5-5 5 5 5-5M4 18v3h16v-3"/>',
    collapse: '<path d="m5 15 7-7 7 7"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    move: '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
    launch: '<path d="m5 15-1 6 6-1L21 9l-6-6Z"/><path d="m13 5 6 6M5 15l5 5M3 3h5M3 3v5"/>'
  };
  const tools = [
    ['cursor', 'Cursor'], ['pan', 'Pan page'], ['select', 'Select annotations'],
    ['text', 'Text'], ['pen', 'Pen'], ['highlighter', 'Highlighter'],
    ['line', 'Line'], ['arrow', 'Arrow'], ['rectangle', 'Rectangle'],
    ['ellipse', 'Ellipse'], ['check', 'Check mark'], ['laser', 'Laser pointer'], ['eraser', 'Eraser']
  ];
  function icon(name) {
    const node = document.createElementNS(NS, 'svg');
    node.setAttribute('viewBox', '0 0 24 24');
    node.setAttribute('aria-hidden', 'true');
    node.setAttribute('focusable', 'false');
    node.innerHTML = drawings[name] || drawings.pen;
    return node;
  }
  function create(callback) {
    if (typeof callback !== 'function') throw new TypeError('Annotation toolbar requires an action callback.');
    const root = document.createElement('div');
    root.id = 'page-annotation-ui';
    root.className = 'pac-ui';
    root.setAttribute('data-annotation-ui', 'true');
    const state = {open: false, tool: 'pen', color: '#ef4444', width: 3, canUndo: false, canRedo: false, hasMarks: false};
    const landscape = window.matchMedia('(orientation: landscape)');
    const launcher = document.createElement('button');
    launcher.type = 'button'; launcher.className = 'pac-launcher';
    launcher.title = 'Annotate page — drag to move';
    launcher.setAttribute('aria-label', 'Annotate page');
    launcher.setAttribute('aria-expanded', 'false');
    launcher.setAttribute('aria-controls', 'page-annotation-toolbar');
    launcher.append(icon('launch'));
    const panel = document.createElement('div');
    panel.id = 'page-annotation-toolbar'; panel.className = 'pac-toolbar'; panel.hidden = true;
    panel.setAttribute('role', 'toolbar'); panel.setAttribute('aria-label', 'Page annotation tools');
    const buttons = {};
    function button(action, title, name, value) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'pac-button'; b.title = title; b.setAttribute('aria-label', title);
      b.dataset.action = action;
      if (value !== undefined) b.dataset.tool = value;
      b.append(icon(name));
      b.addEventListener('click', e => { e.stopPropagation(); callback(action, value); });
      return b;
    }
    const handle = document.createElement('button');
    handle.type = 'button'; handle.className = 'pac-button pac-drag-handle';
    handle.title = 'Move annotation toolbar — drag or use arrow keys';
    handle.setAttribute('aria-label', 'Move annotation toolbar');
    handle.append(icon('move')); panel.append(handle);
    const scroll = document.createElement('div'); scroll.className = 'pac-tool-scroll'; panel.append(scroll);
    tools.forEach(([name, label]) => {
      const b = button('tool', label, name, name); b.setAttribute('aria-pressed', 'false'); buttons[name] = b; scroll.append(b);
    });
    const colour = document.createElement('label');
    colour.className = 'pac-colour pac-button'; colour.title = 'Annotation colour'; colour.append(icon('colour'));
    const colourInput = document.createElement('input');
    colourInput.type = 'color'; colourInput.value = state.color; colourInput.setAttribute('aria-label', 'Annotation colour');
    colourInput.addEventListener('input', () => callback('color', colourInput.value));
    colourInput.addEventListener('change', () => callback('color', colourInput.value));
    colour.append(colourInput); scroll.append(colour);
    const widthButton = document.createElement('button');
    widthButton.type = 'button'; widthButton.className = 'pac-button'; widthButton.title = 'Stroke width';
    widthButton.setAttribute('aria-label', 'Stroke width'); widthButton.setAttribute('aria-expanded', 'false');
    widthButton.setAttribute('aria-controls', 'page-annotation-width-control'); widthButton.append(icon('width'));
    const widthControl = document.createElement('div'); widthControl.id = 'page-annotation-width-control';
    widthControl.className = 'pac-width-control'; widthControl.hidden = true;
    const widthInput = document.createElement('input'); widthInput.type = 'range'; widthInput.min = '1'; widthInput.max = '16'; widthInput.step = '1';
    widthInput.value = String(state.width); widthInput.setAttribute('aria-label', 'Annotation stroke width');
    widthInput.addEventListener('input', () => callback('width', Number(widthInput.value)));
    widthControl.append(widthInput); scroll.append(widthButton, widthControl);
    widthButton.addEventListener('click', e => {
      e.stopPropagation(); widthControl.hidden = !widthControl.hidden;
      widthButton.setAttribute('aria-expanded', String(!widthControl.hidden));
      widthButton.classList.toggle('is-active', !widthControl.hidden);
      clamp();
      if (!widthControl.hidden) {
        widthInput.focus({preventScroll: true});
        reveal(widthControl);
      }
    });
    const undo = button('undo', 'Undo', 'undo'), redo = button('redo', 'Redo', 'redo');
    const clear = button('clear', 'Clear annotations', 'clear'), download = button('download', 'Download annotations', 'download');
    clear.classList.add('pac-clear'); scroll.append(undo, redo, clear, download);
    const footer = document.createElement('div'); footer.className = 'pac-footer';
    const collapse = button('collapse', 'Collapse annotation tools', 'collapse');
    const close = button('close', 'Close annotation mode', 'close'); close.classList.add('pac-close'); footer.append(collapse, close); panel.append(footer);
    const announcement = document.createElement('span'); announcement.className = 'pac-sr-only'; announcement.setAttribute('role', 'status');
    root.append(launcher, panel, announcement);
    let x, y, position;
    try {
      const old = JSON.parse(localStorage.getItem(POSITION_KEY) || 'null');
      if (old && Number.isFinite(old.x) && Number.isFinite(old.y)) position = old;
    } catch (_) { /* A blocked storage API leaves this visit functional. */ }
    function clamp(target = position) {
      const width = root.offsetWidth || 48, height = root.offsetHeight || 48;
      const requestedX = target?.x ?? window.innerWidth - 68;
      const requestedY = target?.y ?? Math.min(110, window.innerHeight - 60);
      x = Math.max(8, Math.min(requestedX, window.innerWidth - width - 8));
      y = Math.max(8, Math.min(requestedY, window.innerHeight - height - 8));
      root.style.left = `${Math.round(x)}px`; root.style.top = `${Math.round(y)}px`;
    }
    function persistPosition() {
      position = {x, y};
      try { localStorage.setItem(POSITION_KEY, JSON.stringify(position)); } catch (_) {}
    }
    function reveal(control) {
      control.scrollIntoView({block: 'nearest', inline: 'nearest'});
    }
    function focusControl(control) {
      control.focus({preventScroll: true});
      reveal(control);
    }
    function syncViewport() {
      const orientation = landscape.matches ? 'horizontal' : 'vertical';
      const changed = panel.getAttribute('aria-orientation') !== orientation;
      panel.setAttribute('aria-orientation', orientation);
      widthInput.setAttribute('aria-orientation', orientation);
      clamp();
      if (changed && panel.contains(document.activeElement)) reveal(document.activeElement);
    }
    let drag = null, suppressLauncherClick = false;
    function startDrag(e) {
      if (e.button !== 0 || e.isPrimary === false) return;
      e.stopPropagation();
      drag = {id: e.pointerId, startX: e.clientX, startY: e.clientY, x, y, moved: false, target: e.currentTarget};
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    function moveDrag(e) {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.startX, dy = e.clientY - drag.startY;
      if (Math.hypot(dx, dy) > 5) drag.moved = true;
      if (!drag.moved) return;
      e.preventDefault(); e.stopPropagation();
      root.classList.add('is-dragging'); clamp({x: drag.x + dx, y: drag.y + dy});
    }
    function stopDrag(e) {
      if (!drag || drag.id !== e.pointerId) return;
      const old = drag; drag = null; root.classList.remove('is-dragging');
      if (old.target.hasPointerCapture(old.id)) old.target.releasePointerCapture(old.id);
      if (old.moved) {
        e.preventDefault(); e.stopPropagation(); persistPosition();
        if (old.target === launcher) { suppressLauncherClick = true; setTimeout(() => { suppressLauncherClick = false; }, 0); }
      }
    }
    for (const item of [launcher, handle]) {
      item.addEventListener('pointerdown', startDrag); item.addEventListener('pointermove', moveDrag);
      item.addEventListener('pointerup', stopDrag); item.addEventListener('pointercancel', stopDrag); item.addEventListener('lostpointercapture', stopDrag);
      item.addEventListener('keydown', e => {
        if (!e.key.startsWith('Arrow')) return;
        e.preventDefault(); e.stopPropagation(); const step = e.shiftKey ? 40 : 12;
        if (e.key === 'ArrowLeft') x -= step; if (e.key === 'ArrowRight') x += step;
        if (e.key === 'ArrowUp') y -= step; if (e.key === 'ArrowDown') y += step;
        clamp({x, y}); persistPosition();
      });
    }
    launcher.addEventListener('click', e => {
      e.stopPropagation();
      if (suppressLauncherClick) return;
      callback('open');
      if (e.detail === 0 && state.open) focusControl(buttons[state.tool] || buttons.pen);
    });
    // The drag handle is intentionally not a drawing command.
    handle.addEventListener('click', e => e.stopPropagation());
    root.addEventListener('pointerdown', e => e.stopPropagation());
    root.addEventListener('wheel', e => e.stopPropagation(), {passive: true});
    scroll.addEventListener('wheel', e => {
      if (!landscape.matches || e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || scroll.scrollWidth <= scroll.clientWidth) return;
      let distance = e.deltaY;
      if (e.deltaMode === WheelEvent.DOM_DELTA_LINE) distance *= 44;
      if (e.deltaMode === WheelEvent.DOM_DELTA_PAGE) distance *= scroll.clientWidth;
      e.preventDefault();
      scroll.scrollLeft += distance;
    }, {passive: false});
    root.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); callback('close'); return; }
      if (!state.open || e.target === handle || !e.target.matches('button.pac-button, input[type="color"]')) return;
      const previous = landscape.matches ? 'ArrowLeft' : 'ArrowUp';
      const following = landscape.matches ? 'ArrowRight' : 'ArrowDown';
      if (![previous, following, 'Home', 'End'].includes(e.key)) return;
      const choices = [...panel.querySelectorAll('button:not(:disabled), input[type="color"]')].filter(control => control !== handle);
      const i = choices.indexOf(e.target); if (i < 0) return;
      e.preventDefault(); e.stopPropagation();
      const next = e.key === 'Home' ? choices[0] : e.key === 'End' ? choices.at(-1) : choices[(i + (e.key === following ? 1 : choices.length - 1)) % choices.length];
      focusControl(next);
    });
    function setState(next) {
      const wasOpen = state.open; Object.assign(state, next || {}); state.open = Boolean(state.open);
      launcher.hidden = state.open; panel.hidden = !state.open; root.classList.toggle('is-open', state.open);
      launcher.setAttribute('aria-expanded', String(state.open));
      Object.entries(buttons).forEach(([tool, b]) => { const active = state.tool === tool; b.classList.toggle('is-active', active); b.setAttribute('aria-pressed', String(active)); });
      colourInput.value = /^#[0-9a-f]{6}$/i.test(state.color) ? state.color : '#ef4444'; root.style.setProperty('--pac-ink', colourInput.value);
      widthInput.value = String(Math.max(1, Math.min(16, Number(state.width) || 3)));
      widthInput.setAttribute('aria-valuetext', `${widthInput.value} pixels`);
      widthButton.title = `Stroke width: ${widthInput.value} pixels`;
      undo.disabled = !state.canUndo; redo.disabled = !state.canRedo; clear.disabled = !state.hasMarks; download.disabled = !state.hasMarks;
      if (!state.open) { widthControl.hidden = true; widthButton.setAttribute('aria-expanded', 'false'); widthButton.classList.remove('is-active'); }
      clamp();
      if (wasOpen && !state.open && root.isConnected) launcher.focus({preventScroll: true});
    }
    window.addEventListener('resize', syncViewport, {passive: true});
    setState(state);
    syncViewport();
    requestAnimationFrame(() => clamp());
    return {element: root, setState, destroy() { window.removeEventListener('resize', syncViewport); root.remove(); }};
  }
  window.PageAnnotationToolbar = Object.freeze({create});
})();
