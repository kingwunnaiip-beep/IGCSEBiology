(() => {
  'use strict';
  function makeFigure(fig) {
    if (!fig || fig.dataset.annotationReady === 'true') return;
    const image = fig.querySelector('img');
    if (!image) return;
    const anchor = image.closest('a');
    if (!anchor) return;
    fig.dataset.annotationReady = 'true';
    const stage = document.createElement('div');
    stage.className = 'annotation-stage';
    const canvas = document.createElement('canvas');
    canvas.className = 'annotation-canvas';
    canvas.setAttribute('aria-label', 'Drawing layer');
    canvas.setAttribute('role', 'img');
    const toolbar = document.createElement('div');
    toolbar.className = 'annotation-toolbar';
    toolbar.setAttribute('role', 'group');
    toolbar.setAttribute('aria-label', 'Image annotation tools');
    const draw = document.createElement('button');
    draw.type = 'button'; draw.className = 'annotation-draw'; draw.textContent = 'Draw';
    draw.setAttribute('aria-pressed', 'false');
    const undo = document.createElement('button');
    undo.type = 'button'; undo.className = 'annotation-undo'; undo.textContent = 'Undo'; undo.disabled = true;
    const clear = document.createElement('button');
    clear.type = 'button'; clear.className = 'annotation-clear'; clear.textContent = 'Clear'; clear.disabled = true;
    const status = document.createElement('span');
    status.className = 'annotation-status'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    status.textContent = 'Use Draw to mark this image';
    toolbar.append(draw, undo, clear, status);
    anchor.parentNode.insertBefore(stage, anchor);
    stage.append(anchor, canvas);
    fig.insertBefore(toolbar, fig.querySelector('figcaption'));
    const ctx = canvas.getContext('2d');
    let active = false, drawing = false, strokes = [], current = null, resizeObserver;
    function sizeCanvas() {
      const r = image.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const ratio = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
      canvas.width = Math.round(r.width * ratio); canvas.height = Math.round(r.height * ratio);
      canvas.style.width = `${r.width}px`; canvas.style.height = `${r.height}px`;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      redraw();
    }
    function redraw() {
      const r = image.getBoundingClientRect(); if (!r.width || !r.height) return;
      ctx.clearRect(0, 0, r.width, r.height); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#c8342f'; ctx.lineWidth = Math.max(2, Math.min(5, r.width / 180));
      for (const stroke of strokes) { if (stroke.length < 2) continue; ctx.beginPath(); stroke.forEach((p, i) => { const x = p.x * r.width, y = p.y * r.height; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke(); }
    }
    function point(e) { const r = image.getBoundingClientRect(); return {x: Math.max(0, Math.min(1, (e.clientX-r.left)/r.width)), y: Math.max(0, Math.min(1, (e.clientY-r.top)/r.height))}; }
    function update() { undo.disabled = strokes.length === 0; clear.disabled = strokes.length === 0; }
    draw.addEventListener('click', () => { active = !active; draw.classList.toggle('is-active', active); draw.setAttribute('aria-pressed', String(active)); canvas.classList.toggle('is-active', active); status.textContent = active ? 'Drawing enabled; drag over the image' : 'Drawing paused'; });
    undo.addEventListener('click', () => { strokes.pop(); redraw(); update(); status.textContent = 'Last annotation removed'; });
    clear.addEventListener('click', () => { strokes = []; redraw(); update(); status.textContent = 'Annotations cleared'; });
    canvas.addEventListener('pointerdown', e => { if (!active) return; e.preventDefault(); canvas.setPointerCapture(e.pointerId); drawing = true; current = [point(e)]; strokes.push(current); redraw(); update(); });
    canvas.addEventListener('pointermove', e => { if (!drawing) return; e.preventDefault(); current.push(point(e)); redraw(); });
    function finish(e) { if (!drawing) return; drawing = false; try { canvas.releasePointerCapture(e.pointerId); } catch (_) {} }
    canvas.addEventListener('pointerup', finish); canvas.addEventListener('pointercancel', finish); canvas.addEventListener('pointerleave', e => { if (drawing && !canvas.hasPointerCapture(e.pointerId)) finish(e); });
    image.addEventListener('load', sizeCanvas, {once: true});
    if (window.ResizeObserver) { resizeObserver = new ResizeObserver(sizeCanvas); resizeObserver.observe(image); } else window.addEventListener('resize', sizeCanvas);
    sizeCanvas();
  }
  function annotate(root) { (root || document).querySelectorAll('figure.explanation-photo, figure.theory-original').forEach(makeFigure); }
  window.annotateImagePanels = annotate;
  window.annotateImageFigure = makeFigure;
  document.addEventListener('DOMContentLoaded', () => annotate(document));
})();
