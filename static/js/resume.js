/* resume.js — Resume plays the Hollow Purple scene first (Jujutsu Kaisen, season 2 episode 4, the English dub). Squares of
   the clip's own sky spread from the button until they cover the page, two glass marbles fly into it, and the clip takes
   over on the same picture (hollow-purple-fx.js). It ends in white, the white shrinks to a sheet of paper, and squares
   land on it as the words. Skip and Esc go straight to the resume. It plays once a visit, and after that the resume just
   opens, with a button to see the scene again. With reduced motion or data saving on it never plays by itself. */
(function () {
'use strict';

var PDF = Site.root + 'static/docs/ZaidAhmadResume.pdf', CLIP = Site.root + 'static/video/hollow-purple.mp4', PICTURES = ['hp-sky', 'hp-marbles'].map(function (n) { return Site.root + 'static/images/' + n + '.webp'; });
var MEET = 3.2, LEAD = 1.8, CUT = 7.4, OVER = 12.05, MOST = 17691;        // seconds into the clip: its sky, how long before that it starts, the cut to purple, and the white. And how many squares may land.
var viewer = null, at = 'off', fx = null, clip = null, pictures = null, lost = false, win, video, tools, white, time, last, held, still, begun;

function quiet() { var c = navigator.connection; return Site.calm.matches || !!(c && c.saveData); }
function kept(store, name, value) { try { if (value === undefined) return store().getItem(name); store().setItem(name, value); } catch (e) { return null; } }
function visit() { return sessionStorage; }
function always() { return localStorage; }
function make(parent, tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; parent.appendChild(e); return e; }
function wait(ms) { return new Promise(function (done) { setTimeout(done, ms); }); }
function part(v, a, b) { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); }
function go(scene) { win.dataset.scene = scene; }

/* The host doesn't send files in parts, and Safari needs that to stream a video. So the clip is fetched whole, starting when
   somebody points at Resume, and played from memory if it's here in time. */
function fetchClip() {
  return clip || (clip = fetch(CLIP).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) { return clip.url = URL.createObjectURL(b); }).catch(function () { clip = null; }));
}
function fetchPictures() {
  return pictures || (pictures = Promise.all(PICTURES.map(function (src) {
    return new Promise(function (done, fail) { var i = new Image(); i.onload = function () { done(i); }; i.onerror = function () { pictures = null; fail(new Error(src)); }; i.src = src; });
  })));
}

/* ── Where the clip is. It fills the screen, and on a tall one it's a block across the middle. ── */
function box() { var W = innerWidth, H = innerHeight, h = W < H ? Math.min(H, W * 1.125) : H; return [0, (H - h) / 2, W, h]; }
function view(left) { var b = box(), k = part(left, 0.1, LEAD * 0.8); return [0, b[1] * (1 - k), b[2], b[3] + (innerHeight - b[3]) * k]; }     // black closes in from above and below while the marbles arrive
function place() {                                                        // where it doesn't all fit, it moves over to the face just before the clip cuts to it
  var b = box(), f = Math.min(1, b[2] / b[3] / (16 / 9)), x = Math.max(f / 2, Math.min(1 - f / 2, 0.5 + 0.13 * part(video.currentTime, CUT - 0.7, CUT)));
  video.style.top = b[1] + 'px'; video.style.height = b[3] + 'px'; video.style.objectPosition = (f < 1 ? (x - f / 2) / (1 - f) * 100 : 50) + '% 50%';
}

/* ── 1. The page turns into the sky ── */
function start(by) {
  at = 'sky'; go('page'); lost = false; time = MEET - LEAD; last = held = still = begun = 0;
  video = make(win, 'video', 'viewer-clip'); video.playsInline = true; video.preload = 'auto'; video.setAttribute('aria-hidden', 'true'); video.muted = kept(always, 'mute') === '1'; video.volume = 0; video.src = clip && clip.url || CLIP;
  video.addEventListener('loadedmetadata', function () { if (video && video.currentTime < time) video.currentTime = time; });
  video.addEventListener('error', function () {                           // it can't stream, so it waits for the whole file. If that doesn't play either, there's no clip.
    if (!video || !video.getAttribute('src')) return;
    if (video.src === (clip && clip.url)) { lost = true; return; }
    fetchClip().then(function (url) { if (!url) lost = true; else if (video) { video.src = url; sound(); } });
  });
  tools = make(win, 'div', 'viewer-tools'); var mute = make(tools, 'button', '', Site.say(video.muted ? 'Unmute' : 'Mute')), skip = make(tools, 'button', '', Site.say('Skip to the resume')); mute.type = skip.type = 'button';
  mute.addEventListener('click', function () { video.muted = !video.muted; mute.textContent = Site.say(video.muted ? 'Unmute' : 'Mute'); kept(always, 'mute', video.muted ? '1' : '0'); });
  skip.addEventListener('click', leave);
  var r = by && by.getBoundingClientRect(), from = r && r.width ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 2];
  if (!win.open) viewer.open();
  skip.focus({ preventScroll: true }); sound(); place(); requestAnimationFrame(look);
  Promise.race([fetchPictures(), wait(1500).then(function () { throw new Error('The sky took too long.'); })]).then(function (p) {
    if (at !== 'sky') return;
    fx = HollowPurpleFX.play({ into: win, sky: p[0], marbles: p[1], from: from, lead: LEAD, clock: clock, view: view, full: function () { go('clip'); }, done: function () { fx = null; if (at === 'sky') at = 'clip'; } });
  }).catch(function (e) {                                                 // without WebGL or the pictures the clip fades in over the page, from its own sky on
    if (at !== 'sky') return;
    console.warn(e); at = 'clip'; if (video.currentTime < MEET) video.currentTime = time = MEET; go('clip'); video.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease-out' });
  });
}
function sound() {                                                        // asked for inside the click, or the browser won't allow it. Then it plays without.
  var p = video.play(); if (p) p.catch(function (e) { if (video && e.name === 'NotAllowedError') { video.muted = true; video.play().catch(function () { lost = true; }); } });
}
/* How long until the clip gets to its sky. Some browsers only move a video's time on with each of its frames, so this carries on in between. */
function clock() {
  var now = performance.now(), d = last ? Math.min(0.1, (now - last) / 1000) : 0, t = video ? video.currentTime : 0; last = now;
  if (!video || video.paused || video.seeking || video.readyState < 3 || t < MEET - LEAD) return MEET - time;
  still = t === held ? still + d : 0; held = t; if (still < 0.12) time += d;
  time = Math.abs(t - time) > 0.2 ? t : time + (t - time) * Math.min(1, d * 6); return MEET - time;
}

/* ── 2. The clip ── */
function look(now) {
  if (at !== 'sky' && at !== 'clip') return;
  if (!begun) begun = now;
  var t = video.currentTime, on = t > MEET - LEAD + 0.02 && !video.paused; if (on && video.volume < 1) video.volume = Math.min(1, Math.max(0, (t - MEET + LEAD) / 0.9));
  if (t !== look.t) { look.t = t; look.since = now; }
  if (lost || video.ended || t >= OVER || now - Math.max(look.since || 0, begun) > 6000) { end(); return; }        // it's over, or it never came, or it got stuck
  place(); requestAnimationFrame(look);
}
function stop() { if (fx) { fx.stop(); fx = null; } if (tools) { tools.remove(); tools = null; } if (video) { video.pause(); video.removeAttribute('src'); video.load(); video.remove(); video = null; } }
function leave() {                                                        // skipped: whatever is on the screen fades off the resume
  if (at !== 'sky' && at !== 'clip') return;
  opened(); video.pause(); tools.remove(); tools = null; var gone = [video, win.querySelector('.viewer-fx')].filter(Boolean); delete win.dataset.scene;
  gone.forEach(function (e) { e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' }); }); setTimeout(stop, 220);
}
function opened() {
  at = 'open'; kept(visit, 'scene', '1'); viewer.desk.focus({ preventScroll: true });
  if (!win.querySelector('.viewer-again')) again();
}
function again() {
  var b = make(win.querySelector('.viewer-bar'), 'button', 'btn btn--plain viewer-again', Site.say('Play the scene')); b.type = 'button'; win.querySelector('.viewer-tab').before(b);
  b.addEventListener('click', function () { if (at === 'open') start(b); });
}

/* ── 3. White, and the resume out of it ── */
function end() {
  at = 'white'; tools.remove(); tools = null; white = make(win, 'div', 'viewer-white'); white.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-in-out' });
  wait(320).then(function () { stop(); return Promise.race([viewer && viewer.first, wait(1600)]); }).then(function (page) { if (at === 'white') land(page); });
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
  at = 'land'; go('land');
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
    delete win.dataset.scene; white.remove(); if (canvas) canvas.remove(); opened();
  });
}

function closed() { at = 'off'; viewer = null; stop(); }
window.openResume = function (by) {
  if (viewer) return;
  viewer = new Viewer({ url: PDF, title: Site.say('Resume'), closed: closed }); win = viewer.win;
  win.addEventListener('keydown', function (e) {
    if (at !== 'sky' && at !== 'clip') return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); leave(); }
    if (e.key === 'm' && !e.ctrlKey && !e.metaKey) tools.firstChild.click();
  }, true);
  if (!quiet() && !kept(visit, 'scene')) { start(by); return; }
  at = 'open'; viewer.open(); if (!quiet()) again();
};
if (!quiet()) { fetchClip(); fetchPictures().catch(function () {}); }
}());
