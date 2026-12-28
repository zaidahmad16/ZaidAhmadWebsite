/* viewer.js — PDFs open on top of the page: the resume, and the reports on the project pages. PDF.js draws every page as a
   white sheet, with text that can be selected and links that work. (A plain link to a PDF only downloads it in a browser
   that is set to save PDFs.) resume.js puts the Hollow Purple scene in front of this same viewer.
     var v = new Viewer({ url, title, closed });  v.open();  v.close();
     v.win is the dialog, v.desk what the sheets lie on, v.first a promise for the canvas of page one (null without PDF.js) */
(function () {
'use strict';

var VENDOR = Site.root + 'static/vendor/pdfjs/', WIDEST = 860, MIN = 0.5, MAX = 4, lib = null, say = Site.say;

function make(parent, tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (parent) parent.appendChild(e); return e; }
function pdfjs() {
  return lib || (lib = import(VENDOR + 'pdf.min.js').then(function (l) { l.GlobalWorkerOptions.workerSrc = VENDOR + 'pdf.worker.min.js'; return l; }, function (e) { lib = null; throw e; }));
}

function Viewer(o) {
  var v = this, url = new URL(o.url, location.href).href, pages = [], zoom = 1, turn = 0, timer = 0, over = false, kit, doc, watch;
  var win = v.win = make(document.body, 'dialog', 'viewer'), bar = make(win, 'div', 'viewer-bar'), tools, percent;
  win.setAttribute('aria-label', o.title); make(bar, 'b', '', o.title);

  /* ── The bar ── */
  tools = make(bar, 'div', 'viewer-zoom'); tools.setAttribute('role', 'group'); tools.setAttribute('aria-label', say('Zoom'));
  function tool(text, label, act) { var b = make(tools, 'button', '', text); b.type = 'button'; b.setAttribute('aria-label', say(label)); b.addEventListener('click', act); return b; }
  tool('\u2212', 'Zoom out', function () { setZoom(zoom / 1.2); });
  percent = tool(Site.pct(100), 'Back to 100%', function () { setZoom(1); });
  tool('+', 'Zoom in', function () { setZoom(zoom * 1.2); });
  var tab = make(bar, 'a', 'btn btn--plain viewer-tab', say('Open in a tab')), save = make(bar, 'a', 'btn btn--plain', say('Download')), shut = make(bar, 'button', 'btn', say('Close'));
  tab.href = save.href = url; tab.target = '_blank'; tab.rel = 'noopener'; save.download = url.split('/').pop(); shut.type = 'button';
  shut.addEventListener('click', function () { v.close(); });

  /* ── The sheets ── */
  var desk = v.desk = make(win, 'div', 'viewer-desk'); desk.tabIndex = 0; desk.setAttribute('role', 'region'); desk.setAttribute('aria-label', say('{title}, pages', o));
  var empty = make(desk, 'div', 'sheet'); empty.style.cssText = 'width:min(' + WIDEST + 'px,100%);aspect-ratio:8.5/11';

  function size() {
    var room = desk.clientWidth - (desk.clientWidth < 600 ? 24 : 64), wide = Math.max(280, Math.min(WIDEST, room)) * zoom;
    pages.forEach(function (p) { p.scale = wide / p.w; p.sheet.style.width = wide + 'px'; p.sheet.style.height = p.h * p.scale + 'px'; p.sheet.style.setProperty('--total-scale-factor', p.scale); });
    clearTimeout(timer); timer = setTimeout(draw, 140);                   // the old picture is stretched until the new one is drawn
  }
  /* Pages near the one being read are drawn, closest first. Ones far away give their memory back. */
  function draw() {
    var mine = ++turn, H = desk.clientHeight, mid = desk.scrollTop + H / 2;
    function off(p) { return Math.max(0, Math.abs(p.sheet.offsetTop + p.sheet.offsetHeight / 2 - mid) - p.sheet.offsetHeight / 2 - H / 2); }
    pages.forEach(function (p) { if (p.canvas && off(p) > H * 5) { p.canvas.width = 0; p.canvas.remove(); p.canvas = null; p.drawn = 0; } });
    return pages.filter(function (p) { return p.drawn !== p.scale && off(p) < H * 1.5; }).sort(function (a, b) { return off(a) - off(b); }).reduce(function (before, p) {
      return before.then(function () { if (mine === turn && !over) return paint(p); });
    }, Promise.resolve());
  }
  function paint(p) {
    var small = innerWidth < 700, scale = p.scale, k = Math.min((window.devicePixelRatio || 1) * (small ? 1.6 : 1), Math.sqrt(16e6 / (p.w * p.h)) / scale), canvas = document.createElement('canvas');   // sharper on a phone, where people pinch to read
    canvas.width = Math.floor(p.w * scale * k); canvas.height = Math.floor(p.h * scale * k);
    if (!p.text) dress(p);
    return p.page.render({ canvas: canvas, viewport: p.page.getViewport({ scale: scale * k }) }).promise.then(function () {
      if (over) return;
      if (p.canvas) p.canvas.replaceWith(canvas); else p.sheet.prepend(canvas);
      p.canvas = canvas; p.drawn = scale; if (p === pages[0]) found(canvas);
    });
  }
  /* The text on top of the picture, and the PDF's own links. Both follow the sheet's size by themselves. */
  function dress(p) {
    p.text = make(p.sheet, 'div', 'textLayer');
    new kit.TextLayer({ textContentSource: p.page.streamTextContent(), container: p.text, viewport: p.page.getViewport({ scale: p.scale }) }).render().catch(function () {});
    p.page.getAnnotations().then(function (list) {
      list.forEach(function (a) {
        if (a.subtype !== 'Link' || !a.url && !a.dest) return;
        var m = p.page.getViewport({ scale: 1 }).transform, q = a.rect, l = make(p.sheet, 'a', 'sheet-link');
        var r = [m[0] * q[0] + m[2] * q[1] + m[4], m[1] * q[0] + m[3] * q[1] + m[5], m[0] * q[2] + m[2] * q[3] + m[4], m[1] * q[2] + m[3] * q[3] + m[5]], x = Math.min(r[0], r[2]), y = Math.min(r[1], r[3]);
        l.style.cssText = 'left:' + x / p.w * 100 + '%;top:' + y / p.h * 100 + '%;width:' + Math.abs(r[2] - r[0]) / p.w * 100 + '%;height:' + Math.abs(r[3] - r[1]) / p.h * 100 + '%';
        if (a.url) { l.href = a.url; l.target = '_blank'; l.rel = 'noopener'; l.setAttribute('aria-label', a.url.replace(/^mailto:/, '')); return; }
        l.href = '#'; l.setAttribute('aria-label', say('Go to that part'));
        l.addEventListener('click', function (e) {
          e.preventDefault();
          Promise.resolve(typeof a.dest === 'string' ? doc.getDestination(a.dest) : a.dest).then(function (d) { return doc.getPageIndex(d[0]); }).then(function (n) { desk.scrollTo({ top: pages[n].sheet.offsetTop - 20 }); }).catch(function () {});
        });
      });
    }).catch(function (e) { console.warn(e); });
  }

  /* ── Moving around ── */
  function setZoom(z, x, y) {                                             // the point under the pointer stays where it is
    z = Math.max(MIN, Math.min(MAX, z)); if (Math.abs(z - 1) < 0.02) z = 1; if (z === zoom || !pages.length) return;
    var d = desk.getBoundingClientRect(), sheet, b; if (x === undefined) { x = d.left + d.width / 2; y = d.top + d.height / 2; }
    sheet = pages.reduce(function (m, p) { var r = p.sheet.getBoundingClientRect(), far = Math.max(r.top - y, y - r.bottom); return !m || far < m[0] ? [far, p.sheet, r] : m; }, null); b = sheet[2];
    var fx = (x - b.left) / b.width, fy = (y - b.top) / b.height;
    zoom = z; percent.textContent = Site.pct(Math.round(z * 100)); size();
    b = sheet[1].getBoundingClientRect(); desk.scrollLeft += b.left + fx * b.width - x; desk.scrollTop += b.top + fy * b.height - y;
  }
  desk.addEventListener('wheel', function (e) {                           // Ctrl and the wheel, or a pinch on a trackpad
    if (!e.ctrlKey) return;
    e.preventDefault(); setZoom(zoom * Math.exp(-(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY) * 0.0022), e.clientX, e.clientY);
  }, { passive: false });
  desk.addEventListener('scroll', function () { clearTimeout(timer); timer = setTimeout(draw, 90); }, { passive: true });
  var held = null;                                                        // dragging moves the paper, except on words, which get selected
  desk.addEventListener('pointerdown', function (e) {
    if (e.button || e.pointerType !== 'mouse' || e.target.closest('a, .textLayer span') || e.clientX > desk.getBoundingClientRect().left + desk.clientWidth) return;
    e.preventDefault(); getSelection().removeAllRanges(); desk.focus({ preventScroll: true });
    held = { x: e.clientX + desk.scrollLeft, y: e.clientY + desk.scrollTop }; desk.setPointerCapture(e.pointerId); desk.classList.add('is-held');
  });
  desk.addEventListener('pointermove', function (e) { if (held) { desk.scrollLeft = held.x - e.clientX; desk.scrollTop = held.y - e.clientY; } });
  ['pointerup', 'pointercancel'].forEach(function (n) { desk.addEventListener(n, function () { held = null; desk.classList.remove('is-held'); }); });
  win.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { e.preventDefault(); v.close(); }
    if ((e.ctrlKey || e.metaKey) && /^[-=+0]$/.test(e.key)) { e.preventDefault(); setZoom(e.key === '0' ? 1 : e.key === '-' ? zoom / 1.2 : zoom * 1.2); }
  });
  win.addEventListener('cancel', function (e) { e.preventDefault(); v.close(); });

  /* ── Opening and closing ── */
  var found; v.first = new Promise(function (done) { found = done; });
  pdfjs().then(function (l) {
    kit = l; return l.getDocument({ url: url, isEvalSupported: false }).promise;
  }).then(function (d) {
    doc = d; var list = []; for (var n = 1; n <= d.numPages; n++) list.push(d.getPage(n));
    return Promise.all(list);
  }).then(function (list) {
    if (over) return;
    empty.remove();
    pages = list.map(function (page, n) { var b = page.getViewport({ scale: 1 }), s = make(desk, 'div', 'sheet'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', 'Page ' + (n + 1)); return { page: page, w: b.width, h: b.height, sheet: s, drawn: 0 }; });
    size(); clearTimeout(timer); watch = new ResizeObserver(size); watch.observe(desk); return draw();
  }).catch(function (e) {                                                 // the browser's own viewer, then
    if (over) return;
    console.warn(e); pages = []; desk.textContent = ''; desk.classList.add('viewer-desk--plain'); make(desk, 'iframe').src = url; desk.lastChild.title = o.title; found(null);
  });

  v.open = function () { win.showModal(); Site.lock('viewer', true); desk.focus({ preventScroll: true }); };
  v.close = function () {
    if (over) return;
    over = true; win.classList.add('is-closing');
    setTimeout(function () { if (win.open) win.close(); else end(); }, Site.calm.matches ? 0 : 110);
  };
  function end() {
    if (!win.isConnected) return;
    over = true; clearTimeout(timer); if (watch) watch.disconnect(); win.remove(); Site.lock('viewer', false); if (o.closed) o.closed(); if (doc) doc.loadingTask.destroy();
  }
  win.addEventListener('close', end);
}

window.Viewer = Viewer;
window.openPdf = function (link) { new Viewer({ url: link.href, title: link.dataset.pdfTitle || link.textContent.trim() }).open(); };
}());
