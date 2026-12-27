/* resume.js — Resume plays the Hollow Purple scene first (Jujutsu Kaisen, season 2 episode 4, the English dub). The squares on
   the page spiral into Blue and Red (hollow-purple-fx.js), the two open onto the clip, the clip ends in white, the white
   shrinks to a sheet of paper, and squares land on it as the words. A click, Esc or Skip goes straight to the white.
   With reduced motion or data saving on, the resume just opens. */
(function () {
'use strict';

var PDF = Site.root + 'static/docs/ZaidAhmadResume.pdf', CLIP = Site.root + 'static/video/hollow-purple.mp4', STILL = Site.root + 'static/images/hp-sky.jpg';
var SHOT = 3.2, PULL = 3.9, MOST = 17691;                                 // when the clip shows the sky, when the build-up has covered the screen, and how many squares may land
var viewer = null, at = 'off', from = null, fx = null, clip = null, still = null, lost = false, win, video, skip, white;

function quiet() { var c = navigator.connection; return Site.calm.matches || !!(c && c.saveData); }
function make(parent, tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; parent.appendChild(e); return e; }
function wait(ms) { return new Promise(function (done) { setTimeout(done, ms); }); }
function go(scene) { at = scene; win.dataset.scene = scene; }

/* The host doesn't send files in parts, and Safari needs that to stream a video. So the clip is fetched whole, starting when
   somebody points at Resume, and played from memory if it's here in time. */
function fetchClip() {
  return clip || (clip = fetch(CLIP).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) { return clip.url = URL.createObjectURL(b); }).catch(function () { clip = null; }));
}
function fetchStill() {
  return still || (still = new Promise(function (done, fail) { var i = new Image(); i.onload = function () { done(i); }; i.onerror = function () { still = null; fail(new Error(STILL)); }; i.src = STILL; }));
}

/* The squares on show right now, if a good part of the screen is made of them */
function source() {
  var best = null, most = innerWidth * innerHeight * 0.06;
  document.querySelectorAll('.stage').forEach(function (host) {
    var r = host.getBoundingClientRect(), seen = (Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) * r.width, f = host.stage && host.stage.scene() && host.stage.field;
    if (f && f.buffer && seen > most) { most = seen; best = { stage: host.stage, host: host, canvas: f.canvas, squares: { n: f.n, buffer: f.buffer, left: r.left, top: r.top } }; }
  });
  return best;
}

/* ── 1. The squares go into Blue and Red ── */
function play() {                                                         // with sound, or without where the browser says no
  var p = video && video.play();
  if (p) p.catch(function (e) { if (video && e.name === 'NotAllowedError') { video.muted = true; video.play().catch(end); } });
}
function pull() {
  var begun = false, last = -1, since = 0, first = video.play();
  if (first) first.then(function () { if (at === 'pull' && !begun) { video.pause(); video.currentTime = 0; } }, function () {});   // sound is only allowed inside the click, so it starts there and then holds
  Promise.race([fetchStill(), wait(2500).then(function () { throw new Error('The sky took too long.'); })]).then(function (sky) {
    if (at !== 'pull') return;
    begun = true; video.currentTime = 0; play();
    fx = HollowPurpleFX.play({
      into: win, squares: from && from.squares, sky: sky, video: video, wide: getComputedStyle(video).objectFit === 'cover', shot: SHOT, duration: PULL, done: watch,
      first: function () { if (from) { from.canvas.style.visibility = 'hidden'; from.host.classList.add('is-gone'); } },     // its labels fade, now that nothing stands above them
      /* the clip's own time, so both get to the sky together. The build-up carries on by itself if the clip stalls. */
      clock: function () { var now = performance.now(), t = video ? video.currentTime : 0; if (t !== last) { last = t; since = now; } return last + Math.max(0, now - since - 1000) / 1000; }
    });
  }).catch(function (e) { if (at !== 'pull') return; console.warn(e); begun = true; video.currentTime = SHOT; play(); watch(); });
}

/* ── 2. The clip, shown once it's at its own sky ── */
function watch() {
  if (at !== 'pull') return;
  at = 'clip'; var shown = false, last = -1, stuck = 0;
  (function look() {
    if (at !== 'clip') return;
    var t = video.currentTime; stuck = t === last ? stuck + 1 : 0; last = t;
    if (!shown && t >= SHOT && !video.seeking && video.readyState > 2) { shown = true; go('clip'); setTimeout(stopPull, 400); }
    if (lost || video.ended || video.duration - t <= 0.2 || stuck > 35) { end(); return; }           // it's over, or it never came, or it got stuck
    setTimeout(look, 80);
  }());
}
function stopPull() { if (fx) { fx.stop(); fx = null; } }
function stopClip() { if (video) { video.pause(); video.removeAttribute('src'); video.load(); video.remove(); video = null; } }

/* ── 3. White, and the resume out of it ── */
function end() {
  if (at !== 'pull' && at !== 'clip') return;
  at = 'white'; skip.remove(); white = make(win, 'div', 'viewer-white'); white.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
  wait(200).then(function () { stopPull(); stopClip(); return Promise.race([viewer && viewer.first, wait(1600)]); }).then(function (page) { if (at === 'white') land(page); });
}
/* The dark spots of the page, on the finest grid that has no more of them than there are squares */
function spots(page, box) {
  var ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), deep = Math.min(box.height, innerHeight - box.top), p, cols, rows, px, l;
  for (p = 2; p < 9; p += 0.5) {
    cols = ctx.canvas.width = Math.floor(box.width / p); rows = ctx.canvas.height = Math.floor(deep / p); ctx.imageSmoothingQuality = 'high'; l = [];
    ctx.drawImage(page, 0, 0, page.width, page.height * rows * p / box.height, 0, 0, cols, rows); px = ctx.getImageData(0, 0, cols, rows).data;
    for (var i = 0; i < cols * rows; i++) if (px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2] < 650) l.push([box.left + i % cols * p, box.top + Math.floor(i / cols) * p, [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]]);
    if (l.length <= MOST) break;
  }
  l.size = p; return l;
}
function land(page) {
  go('land');
  var box = win.querySelector('.sheet, iframe').getBoundingClientRect(), W = win.clientWidth, H = win.clientHeight, canvas = null, l = page ? spots(page, box) : [];
  white.animate([{ clipPath: 'inset(0px)' }, { clipPath: 'inset(' + [box.top, W - box.right, H - box.bottom, box.left].map(function (v) { return Math.max(0, v) + 'px'; }).join(' ') + ')' }], { duration: 600, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
  if (l.length) {
    canvas = make(win, 'canvas', 'viewer-squares'); var f = new Field(canvas, l.length), x = box.left + box.width / 2, y = (box.top + Math.min(H, box.bottom)) / 2, reach = Math.hypot(box.width, H) / 2;
    f.size(W, H, Math.min(window.devicePixelRatio || 1, 2));
    l.forEach(function (s, i) {
      var a = Math.random() * 6.2832, r = Math.random() * 26; f.put(i, s[0], s[1], l.size, s[2]);
      f.x[i] = x + Math.cos(a) * r; f.y[i] = y + Math.sin(a) * r; f.s[i] = 3; f.c.set([128, 74, 246, 0], i * 4);         // purple, until they're there
    });
    f.go(900, function (i) { return Math.random() * 160 + Math.hypot(l[i][0] - x, l[i][1] - y) / reach * 260; }, true);
  }
  wait(canvas ? 1330 : 600).then(function () { if (at === 'land') win.dataset.scene = 'landed'; return wait(260); }).then(function () {      // squares first, then the sharp page over them
    if (at !== 'land') return;
    at = 'open'; delete win.dataset.scene; white.remove(); if (canvas) canvas.remove(); viewer.desk.focus({ preventScroll: true });
  });
}

function closed() {
  at = 'off'; viewer = null; stopPull(); stopClip();
  if (from) { from.canvas.style.visibility = ''; from.host.classList.remove('is-gone'); from.stage.again(); from = null; }
}
window.openResume = function () {
  if (viewer) return;
  viewer = new Viewer({ url: PDF, title: 'Resume', closed: closed }); win = viewer.win;
  if (quiet()) { at = 'open'; viewer.open(); return; }
  go('pull'); lost = false; from = source(); if (from) from.stage.point(-1);
  video = make(win, 'video', 'viewer-clip'); video.playsInline = true; video.preload = 'auto'; video.src = clip && clip.url || CLIP;
  video.addEventListener('error', function () {                           // it can't stream, so it waits for the whole file
    if (!video || !video.getAttribute('src') || video.src === (clip && clip.url)) return;
    var t = video.currentTime; fetchClip().then(function (url) { if (!url) lost = true; else if (video) { video.src = url; video.currentTime = t; play(); } });
  });
  skip = make(win, 'button', 'viewer-skip', 'Skip'); skip.type = 'button';
  win.addEventListener('click', end);
  win.addEventListener('keydown', function (e) { if (e.key === 'Escape' && (at === 'pull' || at === 'clip')) { e.preventDefault(); e.stopImmediatePropagation(); end(); } }, true);
  viewer.open(); skip.focus({ preventScroll: true }); pull();
};
if (!quiet()) { fetchClip(); fetchStill().catch(function () {}); }
}());
