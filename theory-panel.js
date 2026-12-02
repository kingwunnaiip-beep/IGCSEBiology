(() => {
  'use strict';

  const positionKey = 'igcse0610-side-panel-position-v1';
  const gutter = 8;

  window.createPracticePanel = ({ toggle, panel, onChange }) => {
    const badge = document.querySelector('.teacher-badge');
    const header = document.createElement('div');
    header.className = 'theory-panel-header';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'theory-panel-close';
    close.setAttribute('aria-label', 'Close side panel');
    close.setAttribute('aria-controls', panel.id);
    close.textContent = '×';
    header.append(close);
    panel.prepend(header);
    toggle.title = 'Show side panel. Drag or use the arrow keys to move.';

    let position;
    let drag;
    let suppressClick = false;
    let opening;

    try {
      const saved = JSON.parse(localStorage.getItem(positionKey));
      if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) position = saved;
    } catch (_) { /* The button remains movable when storage is unavailable. */ }

    function positionLauncher({ x, y }) {
      const { width, height } = toggle.getBoundingClientRect();
      const bottom = Math.min(window.innerHeight, badge?.getBoundingClientRect().top ?? window.innerHeight);
      const maxX = Math.max(gutter, document.documentElement.clientWidth - width - gutter);
      const maxY = Math.max(gutter, bottom - height - gutter);
      const next = {
        x: Math.max(gutter, Math.min(x, maxX)),
        y: Math.max(gutter, Math.min(y, maxY)),
      };
      Object.assign(toggle.style, { left: `${next.x}px`, top: `${next.y}px`, right: 'auto', bottom: 'auto' });
      return next;
    }

    function savePosition() {
      try { localStorage.setItem(positionKey, JSON.stringify(position)); }
      catch (_) { /* Keep the position for this page. */ }
    }

    function setOpen(open) {
      if (!open) opening?.cancel();
      panel.hidden = !open;
      toggle.hidden = open;
      toggle.setAttribute('aria-expanded', String(open));
      if (!open && position) positionLauncher(position);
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
    }

    toggle.addEventListener('click', event => {
      if (suppressClick && event.detail !== 0) {
        suppressClick = false;
        return;
      }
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

    toggle.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary) return;
      suppressClick = false;
      const { left, top } = toggle.getBoundingClientRect();
      drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, left, top, moved: false };
      toggle.setPointerCapture(event.pointerId);
    });

    toggle.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true;
      toggle.classList.add('is-dragging');
      position = positionLauncher({ x: drag.left + dx, y: drag.top + dy });
    });

    function finishDrag(event) {
      if (drag?.id !== event.pointerId) return;
      suppressClick = drag.moved;
      drag = undefined;
      toggle.classList.remove('is-dragging');
      if (suppressClick) savePosition();
    }

    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      toggle.addEventListener(type, finishDrag);
    }

    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    toggle.addEventListener('keydown', event => {
      const direction = directions[event.key];
      if (!direction) return;
      event.preventDefault();
      const { left, top } = toggle.getBoundingClientRect();
      const step = event.shiftKey ? 48 : 16;
      position = positionLauncher({ x: left + direction[0] * step, y: top + direction[1] * step });
      savePosition();
    });

    window.addEventListener('resize', () => {
      if (position && !toggle.hidden) positionLauncher(position);
    });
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
