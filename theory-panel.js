(() => {
  'use strict';

  const gutter = 8;
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  function readPreference(key) {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch (_) { return null; }
  }

  function savePreference(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch (_) { /* Keep the setting for this page. */ }
  }

  function viewportBounds(badge) {
    return {
      right: document.documentElement.clientWidth - gutter,
      bottom: Math.min(window.innerHeight, badge?.getBoundingClientRect().top ?? window.innerHeight) - gutter,
    };
  }

  function bindDragHandle(handle, { start, update, save }) {
    let drag;
    let suppressClick = false;
    handle.addEventListener('click', event => {
      if (suppressClick && event.detail !== 0) {
        suppressClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);

    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary) return;
      suppressClick = false;
      drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, origin: start(), moved: false };
      handle.setPointerCapture(event.pointerId);
    });

    handle.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true;
      handle.classList.add('is-dragging');
      update(drag.origin, dx, dy);
    });

    function finishDrag(event) {
      if (drag?.id !== event.pointerId) return;
      suppressClick = drag.moved;
      drag = undefined;
      handle.classList.remove('is-dragging');
      if (suppressClick) save();
    }

    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      handle.addEventListener(type, finishDrag);
    }

    handle.addEventListener('keydown', event => {
      const direction = directions[event.key];
      if (!direction) return;
      event.preventDefault();
      const step = event.shiftKey ? 48 : 16;
      update(start(), direction[0] * step, direction[1] * step);
      save();
    });
  }

  function makeMovable({ handle, target, key, badge, beforeMove, afterPlace, fitViewport = false }) {
    const saved = readPreference(key);
    let position = Number.isFinite(saved?.x) && Number.isFinite(saved?.y) ? saved : null;

    function place({ x, y }) {
      const { width, height } = target.getBoundingClientRect();
      const { right, bottom } = viewportBounds(badge);
      const maxX = right - width;
      const minimumHeight = fitViewport ? Math.min(height, 280) : height;
      const maxY = bottom - minimumHeight;
      const next = {
        x: Math.max(gutter, Math.min(x, maxX)),
        y: Math.max(gutter, Math.min(y, maxY)),
      };
      Object.assign(target.style, { left: `${next.x}px`, top: `${next.y}px`, right: 'auto', bottom: 'auto' });
      if (fitViewport) target.style.setProperty('--theory-drawer-available-height', `${Math.max(0, bottom - next.y)}px`);
      afterPlace?.();
      return next;
    }

    function moveTo(point) { position = place(point); }
    function save() { savePreference(key, position); }

    bindDragHandle(handle, {
      start: () => {
        beforeMove?.();
        return target.getBoundingClientRect();
      },
      update: ({ left, top }, dx, dy) => moveTo({ x: left + dx, y: top + dy }),
      save,
    });

    return {
      restore() { if (position && !target.hidden) place(position); },
      moveTo,
      save,
    };
  }

  window.createPracticePanel = ({ toggle, panel, onChange }) => {
    const badge = document.querySelector('.teacher-badge');
    const questionActions = document.getElementById('practice-question-actions');
    const questionActionsHome = document.createComment('Current question actions');
    questionActions?.before(questionActionsHome);
    const header = document.createElement('div');
    header.className = 'theory-panel-header';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'theory-panel-close';
    close.setAttribute('aria-label', 'Close side panel');
    close.setAttribute('aria-controls', panel.id);
    close.textContent = '×';
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'theory-panel-drag';
    handle.setAttribute('aria-label', 'Move side panel');
    handle.title = 'Drag or use the arrow keys to move the side panel.';
    header.append(close, handle);
    panel.prepend(header);
    toggle.title = 'Show side panel. Drag or use the arrow keys to move.';

    const sizeKey = 'igcse0610-open-drawer-size-v1';
    const savedSize = readPreference(sizeKey);
    let preferredSize = Number.isFinite(savedSize?.width) && savedSize.width > 0 &&
      Number.isFinite(savedSize?.height) && savedSize.height > 0 ? savedSize : null;
    const grips = ['left', 'right'].map(corner => {
      const grip = document.createElement('button');
      grip.type = 'button';
      grip.className = `theory-panel-resize theory-panel-resize-${corner}`;
      grip.setAttribute('aria-label', `Resize side panel from lower ${corner}`);
      grip.setAttribute('aria-controls', panel.id);
      grip.title = 'Drag or use the arrow keys to resize the side panel.';
      grip.hidden = true;
      return { corner, grip };
    });
    panel.after(...grips.map(({ grip }) => grip));

    let opening;
    const launcherMovement = makeMovable({ handle: toggle, target: toggle, key: 'igcse0610-side-panel-position-v1', badge });
    const drawerMovement = makeMovable({ handle, target: panel, key: 'igcse0610-open-drawer-position-v1', badge,
      fitViewport: true, beforeMove: () => opening?.cancel(), afterPlace: positionGrips });

    function positionGrips() {
      const visible = !panel.hidden && opening?.playState !== 'running';
      const bounds = visible ? panel.getBoundingClientRect() : null;
      for (const { corner, grip } of grips) {
        grip.hidden = !visible;
        if (bounds) Object.assign(grip.style, { left: `${bounds[corner]}px`, top: `${bounds.bottom}px` });
      }
    }

    function applyPreferredSize() {
      if (!preferredSize) return;
      const { right, bottom } = viewportBounds(badge);
      panel.style.setProperty('--theory-drawer-user-width', `${Math.max(1, Math.min(preferredSize.width, right - gutter))}px`);
      panel.style.setProperty('--theory-drawer-user-height', `${Math.max(1, Math.min(preferredSize.height, bottom - gutter))}px`);
    }

    function restoreDrawer() {
      if (!panel.hidden && opening?.playState !== 'running') {
        applyPreferredSize();
        drawerMovement.restore();
        if (preferredSize) {
          const { left, top } = panel.getBoundingClientRect();
          if (left < gutter || top < gutter) drawerMovement.moveTo({ x: left, y: top });
        }
      }
      positionGrips();
    }

    function clampSize(value, min, max) {
      return Math.max(1, Math.min(min, max), Math.min(value, max));
    }

    for (const { corner, grip } of grips) {
      bindDragHandle(grip, {
        start: () => panel.getBoundingClientRect(),
        update: (origin, dx, dy) => {
          const { right, bottom } = viewportBounds(badge);
          const fromLeft = corner === 'left';
          const maxWidth = fromLeft ? origin.right - gutter : right - origin.left;
          preferredSize = {
            width: clampSize(origin.width + (fromLeft ? -dx : dx), 232, maxWidth),
            height: clampSize(origin.height + dy, 220, bottom - origin.top),
          };
          applyPreferredSize();
          drawerMovement.moveTo({ x: fromLeft ? origin.right - preferredSize.width : origin.left, y: origin.top });
        },
        save: () => {
          drawerMovement.save();
          savePreference(sizeKey, preferredSize);
        },
      });
    }

    function setOpen(open) {
      if (!open) opening?.cancel();
      if (questionActions) {
        if (open) header.append(questionActions);
        else if (questionActions.parentElement === header) questionActionsHome.after(questionActions);
      }
      panel.hidden = !open;
      toggle.hidden = open;
      toggle.setAttribute('aria-expanded', String(open));
      if (!open) launcherMovement.restore();
      restoreDrawer();
    }

    function expandFrom(launcher) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !panel.animate) return;
      const drawer = panel.getBoundingClientRect();
      const dx = launcher.left + launcher.width / 2 - (drawer.left + drawer.width / 2);
      const dy = launcher.top + launcher.height / 2 - (drawer.top + drawer.height / 2);
      const scale = Math.min(launcher.width / drawer.width, launcher.height / drawer.height);
      opening = panel.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: 0 },
        { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
      ], { duration: 240, easing: 'cubic-bezier(.2,.7,.25,1)' });
      positionGrips();
      opening.addEventListener('finish', restoreDrawer, { once: true });
    }

    toggle.addEventListener('click', () => {
      if (!panel.hidden) return;
      const launcher = toggle.getBoundingClientRect();
      setOpen(true);
      expandFrom(launcher);
      close.focus({ preventScroll: true });
      onChange?.();
    });

    close.addEventListener('click', () => {
      setOpen(false);
      toggle.focus({ preventScroll: true });
      onChange?.();
    });

    window.addEventListener('resize', () => {
      opening?.cancel();
      launcherMovement.restore();
      restoreDrawer();
    });
    if (window.ResizeObserver) new ResizeObserver(() => {
      if (opening?.playState !== 'running') restoreDrawer();
    }).observe(panel);
    setOpen(!panel.hidden);
    return { setOpen };
  };

  const panel = document.getElementById('theory-side-panel');
  if (panel) {
    window.createPracticePanel({
      panel,
      toggle: document.getElementById('theory-panel-toggle'),
    });
  }
})();
