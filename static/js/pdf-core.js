/* pdf-core.js — shared PDF.js rendering engine (static/vendor/pdfjs): draws a PDF as sheets with
   a selectable text layer and the PDF's own links, at whatever CSS width the caller wants, sharp
   on high-DPI screens. Used by resume-intro.js (the resume's own animated viewer) and
   pdf-viewer.js (the plain in-page viewer for project report PDFs), so the two don't duplicate
   this. Markup/CSS classes (ri-sheet, ri-canvas, ri-links, ri-link) are shared with them too. */
(function () {
  'use strict';

  // Resolved against this script's own URL, not the page's: pages under /projects/ need
  // "../static/vendor/pdfjs/…" while index.html at the root needs "static/vendor/pdfjs/…", and
  // this file is shared by both.
  var SCRIPT_DIR = (document.currentScript ? document.currentScript.src : 'pdf-core.js').replace(/[^/]*$/, '');
  var PDFJS = new URL('../vendor/pdfjs/pdf.min.js', SCRIPT_DIR).href;
  var PDFJS_WORKER = new URL('../vendor/pdfjs/pdf.worker.min.js', SCRIPT_DIR).href;
  function abs(u) { return new URL(u, document.baseURI).href; }

  var pdfLibPromise = null;
  function loadPdfLib() {
    if (!pdfLibPromise) {
      pdfLibPromise = import(PDFJS).then(function (lib) {
        lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
        return lib;
      });
    }
    return pdfLibPromise;
  }

  function el(tag, cls, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }

  // One renderer per open PDF. `zoom` is 1 at 100%; render() redraws every page at the current
  // zoom into `pages`, replacing its contents once every page is ready (so there's no partial
  // flash of pages at the wrong size while later ones are still loading).
  function createRenderer(url) {
    var pdfLib = null, pdfDoc = null, renderToken = 0, lastWidth = 0;
    var zoom = 1, renderedZoom = 1;

    function loadDoc() {
      if (pdfDoc) return Promise.resolve(pdfDoc);
      return loadPdfLib().then(function (lib) {
        pdfLib = lib;
        return lib.getDocument({ url: abs(url), isEvalSupported: false }).promise;
      }).then(function (doc) { pdfDoc = doc; return doc; });
    }

    function render(pages) {
      var token = ++renderToken;
      return loadDoc().then(function (doc) {
        if (token !== renderToken || !pages.isConnected) return false;
        var avail = pages.clientWidth - (pages.clientWidth < 600 ? 24 : 64);
        var cssW = Math.max(280, Math.min(860, avail)) * zoom;
        var drawnZoom = zoom;
        lastWidth = pages.clientWidth;
        var dpr = Math.min((window.devicePixelRatio || 1) * Math.max(1, Math.min(zoom, 1.5)), 4);
        var frag = document.createDocumentFragment(), jobs = [];
        for (var n = 1; n <= doc.numPages; n++) jobs.push(doc.getPage(n));
        return Promise.all(jobs).then(function (list) {
          return list.reduce(function (chain, page, i) {
            return chain.then(function () {
              if (token !== renderToken) return;
              var base = page.getViewport({ scale: 1 }), scale = cssW / base.width;
              var vp = page.getViewport({ scale: scale });
              var sheet = el('div', 'ri-sheet', frag);
              sheet.style.width = vp.width + 'px'; sheet.style.height = vp.height + 'px';
              sheet.style.setProperty('--total-scale-factor', scale);
              sheet.setAttribute('aria-label', 'Page ' + (i + 1));
              var canvas = el('canvas', 'ri-canvas', sheet);
              canvas.width = Math.floor(vp.width * dpr); canvas.height = Math.floor(vp.height * dpr);
              canvas.style.width = vp.width + 'px'; canvas.style.height = vp.height + 'px';
              var text = el('div', 'textLayer', sheet);
              var links = el('div', 'ri-links', sheet);
              var done = page.render({ canvas: canvas, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null }).promise;
              var tl = new pdfLib.TextLayer({ textContentSource: page.streamTextContent(), container: text, viewport: vp }).render().catch(function () {});
              var an = page.getAnnotations().then(function (anns) {
                anns.forEach(function (a) {
                  if (a.subtype !== 'Link' || !a.url) return;
                  // PDF space -> page pixels through the viewport's transform (works across PDF.js versions)
                  var m = vp.transform, q = a.rect;
                  var r = [m[0] * q[0] + m[2] * q[1] + m[4], m[1] * q[0] + m[3] * q[1] + m[5],
                           m[0] * q[2] + m[2] * q[3] + m[4], m[1] * q[2] + m[3] * q[3] + m[5]];
                  var x = Math.min(r[0], r[2]), y = Math.min(r[1], r[3]);
                  var link = el('a', 'ri-link', links);
                  link.href = a.url; link.target = '_blank'; link.rel = 'noopener';
                  link.setAttribute('aria-label', a.url.replace(/^mailto:/, ''));
                  link.style.left = x + 'px'; link.style.top = y + 'px';
                  link.style.width = Math.abs(r[2] - r[0]) + 'px'; link.style.height = Math.abs(r[3] - r[1]) + 'px';
                });
              }).catch(function (err) { if (window.console) console.warn('[pdf-core] links:', err); });
              return Promise.all([done, tl, an]);
            });
          }, Promise.resolve());
        }).then(function () {
          if (token !== renderToken || !pages.isConnected) return false;
          var sl = pages.scrollLeft, st = pages.scrollTop;   // the zoomed preview already sits where the new pages land
          // first draw: the text fades in on the same white sheet the skeleton was, instead of popping
          if (pages.querySelector('.ri-sheet--loading')) {
            frag.querySelectorAll('.ri-canvas').forEach(function (c) { c.classList.add('ri-canvas--handoff'); });
          }
          pages.innerHTML = '';
          pages.appendChild(frag);
          pages.scrollLeft = sl; pages.scrollTop = st;
          renderedZoom = drawnZoom;
          return true;
        });
      });
    }

    return {
      url: url,
      render: render,
      getZoom: function () { return zoom; },
      setZoom: function (z) { zoom = z; },
      getRenderedZoom: function () { return renderedZoom; },
      getLastWidth: function () { return lastWidth; },
    };
  }

  window.PDFViewerCore = { createRenderer: createRenderer, loadPdfLib: loadPdfLib, abs: abs };
})();
