/* pdf-viewer.js — opens report PDFs in a page-level viewer (PDF.js, via the shared engine in
   pdf-core.js) instead of letting the browser navigate straight to the .pdf file. That direct
   navigation is what some browsers force into a download no matter what target/rel the link
   carries — Firefox, for one, remembers a per-type action for "application/pdf" (Settings →
   General → Applications) and once that's set to "Save File", every PDF link downloads. Rendering
   the PDF ourselves sidesteps the setting entirely, the same way the resume link already does
   (resume-intro.js) — just without that link's animated intro.
   Links opt in with class="pdf-view-link"; ctrl/cmd/shift/middle-click (or no-JS) still goes
   straight to the file, same as any other link. */
(function () {
  'use strict';

  var ov = null, view = null, pages = null, zoomLabel = null;
  var renderer = null, resizeTimer = null, zoomTimer = null, stage = 'off';
  var cleanupDrag = null;
  var ZOOM_MIN = 0.5, ZOOM_MAX = 3;

  function el(tag, cls, parent, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  function open(url, title, shortTitle) {
    if (stage !== 'off') teardown();
    stage = 'open';
    renderer = window.PDFViewerCore.createRenderer(url);

    ov = el('div', 'ri-overlay', document.body);
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', title);
    document.documentElement.classList.add('ri-open');
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onResize);

    view = el('div', 'ri-view', ov);
    var bar = el('div', 'ri-bar', view);
    var titleEl = el('span', 'ri-title', bar, title);
    titleEl.setAttribute('data-mobile-label', shortTitle || title);
    var zg = el('div', 'ri-zoom', bar);
    var zOut = el('button', 'ri-zbtn', zg, '−'); zOut.type = 'button'; zOut.setAttribute('aria-label', 'Zoom out');
    zoomLabel = el('button', 'ri-zlabel', zg, '100%'); zoomLabel.type = 'button'; zoomLabel.setAttribute('aria-label', 'Reset zoom');
    var zIn = el('button', 'ri-zbtn', zg, '+'); zIn.type = 'button'; zIn.setAttribute('aria-label', 'Zoom in');
    zOut.addEventListener('click', function () { setZoom(renderer.getZoom() / 1.2); });
    zIn.addEventListener('click', function () { setZoom(renderer.getZoom() * 1.2); });
    zoomLabel.addEventListener('click', function () { setZoom(1); });
    var dl = el('a', 'ri-btn ri-btn--primary', bar, 'Download ↓');
    dl.href = url; dl.setAttribute('download', (shortTitle || title || 'document').replace(/[\\/:*?"<>|]/g, '') + '.pdf');
    var tab = el('a', 'ri-btn ri-btn--wide', bar, 'Open ↗');
    tab.href = url; tab.target = '_blank'; tab.rel = 'noopener';
    var close = el('button', 'ri-btn ri-close', bar, 'Close ×');
    close.type = 'button';
    close.addEventListener('click', teardown);

    pages = el('div', 'ri-pages', view);
    pages.setAttribute('tabindex', '0');
    // the mouse wheel scrolls; drag the page to move around it too
    pages.addEventListener('wheel', function (e) {
      // plain wheel scrolls the page normally; ctrl+wheel (and trackpad pinch, which the
      // browser reports as ctrl+wheel) zooms around the cursor
      if (pages.classList.contains('ri-pages--fallback') || !e.ctrlKey) return;
      e.preventDefault();
      var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      setZoom(renderer.getZoom() * Math.exp(-dy * 0.0022), e.clientX, e.clientY);
    }, { passive: false });
    var drag = null;
    function onDragMove(e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      drag.moved = true;
      pages.classList.add('ri-pages--dragging');
      pages.scrollLeft = drag.sl - dx; pages.scrollTop = drag.st - dy;
      e.preventDefault();
    }
    function onDragUp() { drag = null; if (pages) pages.classList.remove('ri-pages--dragging'); }
    pages.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || e.pointerType !== 'mouse' || (e.target.closest && e.target.closest('.ri-link'))) return;
      drag = { x: e.clientX, y: e.clientY, sl: pages.scrollLeft, st: pages.scrollTop, moved: false };
      e.preventDefault();   // no text selection fighting the drag
      try { pages.setPointerCapture(e.pointerId); } catch (err) {}
    });
    window.addEventListener('pointermove', onDragMove);
    window.addEventListener('pointerup', onDragUp);
    cleanupDrag = function () {
      window.removeEventListener('pointermove', onDragMove);
      window.removeEventListener('pointerup', onDragUp);
    };

    el('div', 'ri-sheet ri-sheet--loading', pages);
    renderPdf(pages);

    requestAnimationFrame(function () {
      if (!ov) return;
      ov.classList.add('ri-in');
      view.classList.add('ri-view--in');
      close.focus({ preventScroll: true });
    });
  }

  function renderPdf(p) {
    renderer.render(p).catch(function () {
      // PDF.js couldn't load: fall back to the browser's own viewer
      if (!p.isConnected) return;
      p.innerHTML = '';
      p.classList.add('ri-pages--fallback');
      var frame = el('iframe', 'ri-frame', p);
      frame.title = 'Document';
      frame.src = renderer.url;
    });
  }

  function setZoom(z, cx, cy) {
    z = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
    var curZoom = renderer.getZoom();
    if (!pages || Math.abs(z - curZoom) < 0.001) return;
    var r = pages.getBoundingClientRect();
    if (cx == null) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
    var ox = cx - r.left, oy = cy - r.top;
    var px = pages.scrollLeft + ox, py = pages.scrollTop + oy, k = z / curZoom;
    renderer.setZoom(z);
    if (zoomLabel) zoomLabel.textContent = Math.round(z * 100) + '%';
    var renderedZoom = renderer.getRenderedZoom();
    Array.prototype.forEach.call(pages.querySelectorAll('.ri-sheet'), function (s) { s.style.zoom = z / renderedZoom; });
    pages.scrollLeft = px * k - ox;
    pages.scrollTop = py * k - oy;
    clearTimeout(zoomTimer);
    zoomTimer = setTimeout(function () { renderPdf(pages); }, 220);
  }

  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (pages && !pages.classList.contains('ri-pages--fallback') && Math.abs(pages.clientWidth - renderer.getLastWidth()) > 40) {
        renderPdf(pages);
      }
    }, 200);
  }

  function onKey(e) {
    if (e.key !== 'Escape') return;
    e.preventDefault(); e.stopImmediatePropagation();
    teardown();
  }

  function teardown() {
    if (stage === 'off') return;
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onResize);
    if (cleanupDrag) { cleanupDrag(); cleanupDrag = null; }
    document.documentElement.classList.remove('ri-open');
    if (ov) ov.remove();
    ov = null; view = null; pages = null; zoomLabel = null; renderer = null; stage = 'off';
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.pdf-view-link');
    if (!a) return;
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    open(a.getAttribute('href'), a.getAttribute('data-pdf-title') || a.textContent.trim(), a.getAttribute('data-pdf-short'));
  });
})();
