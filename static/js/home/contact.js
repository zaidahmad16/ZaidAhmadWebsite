/* contact.js — the end of the page. Every square comes back and gathers into the email address. Then the copy button
   and the message form, which goes through Web3Forms. */
(function () {
'use strict';

var EMAIL = 'zaidahmad8060@gmail.com', host = document.querySelector('.wall'), stage = null, timer = 0, say = Site.say;
var $ = function (s) { return document.querySelector(s); };

/* ── The address, written in squares ── */
function words() { return host.clientWidth < 620 ? ['zaidahmad8060', '@gmail.com'] : [EMAIL]; }
function tall() { return host.clientWidth < 620 ? 190 : Math.max(150, host.clientWidth * 0.168); }
Site.staged.then(function (first) {
  function build() {
    stage = new Stage(host, first.records, { loose: true }); stage.write(words(), tall());
    stage.on('resize', function () { stage.write(words(), tall()); });
  }
  /* it is only built when it is nearly in view, and only gathers once it is */
  new IntersectionObserver(function (e, o) { if (!e[e.length - 1].isIntersecting) return; o.disconnect(); build(); watch(); }, { rootMargin: '600px 0px' }).observe(host);
  function watch() {
    new IntersectionObserver(function (e, o) {
      if (!e[e.length - 1].isIntersecting) return; o.disconnect();
      if (Site.calm.matches) { stage.show('written'); return; }
      stage.show('block'); timer = setTimeout(function () { stage.show('written'); }, 1250);
    }, { threshold: 0.45 }).observe(host);
  }
}, function () {});

/* ── Copy ── */
function copy(button) {
  var was = button.dataset.label || (button.dataset.label = button.textContent);
  function show(t) { button.textContent = say(t); clearTimeout(button.back); button.back = setTimeout(function () { button.textContent = was; }, 2000); }
  if (!navigator.clipboard) { pickText(); return show('Selected'); }
  navigator.clipboard.writeText(EMAIL).then(function () {
    show('Copied'); if (!stage) return;
    clearTimeout(timer); stage.show('lit'); timer = setTimeout(function () { stage.show('written'); }, 1700);
  }, function () { pickText(); show('Selected'); });
}
function pickText() { var r = document.createRange(), s = getSelection(); r.selectNodeContents($('.mail a')); s.removeAllRanges(); s.addRange(r); }
$('[data-copy]').addEventListener('click', function (e) { copy(e.currentTarget); });
host.addEventListener('click', function () { if (matchMedia('(hover: hover)').matches) copy($('[data-copy]')); });

/* ── The form. Each field says what it needs, and nothing is sent until all three are fine. ── */
var form = $('#contact-form'), status = $('#cf-status'), button = form.querySelector('button'), fields = Array.prototype.slice.call(form.querySelectorAll('.input'));
var NEEDS = { name: 'Add your name.', email: 'Add your email so I can reply.', message: 'Write a message first.' };
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function check(f) {
  var problem = !f.value.trim() ? say(NEEDS[f.name]) : f.validity.typeMismatch ? say('That email doesn\u2019t look right. Check for a typo.') : '';
  $('#' + f.id + '-err').textContent = problem; if (problem) f.setAttribute('aria-invalid', 'true'); else f.removeAttribute('aria-invalid');
  return !problem;
}
function tell(text, bad) { status.textContent = text; status.classList.toggle('is-bad', !!bad); }
fields.forEach(function (f) { f.addEventListener('input', function () { if (f.hasAttribute('aria-invalid')) check(f); }); });

/* The button while the message is on its way. Its squares fall out from the top and the bottom until one row is left, and that
   row fills up. Nobody says how far along it is, so it slows down near the end and only finishes on a reply. Then the
   squares come back, apart from the ones that make a check mark. With less motion the button says it in words. */
var CELL = 6, CHECK = ['......#', '.....#.', '#...#..', '.#.#...', '..#....'];
function noise(i) { var x = Math.sin(i * 57.3 + 12.9) * 43758.5453; return x - Math.floor(x); }
function part(t, from, length) { return Math.max(0, Math.min(1, (t - from) / length)); }
function Sending(b) {
  var text = b.querySelector('span'), said = text.textContent;
  this.end = function (sent) { text.textContent = sent ? say('Sent') : said; return wait(sent ? 2200 : 0).then(function () { text.textContent = said; }); };
  var cv = document.createElement('canvas'), c = cv.getContext('2d'); if (Site.calm.matches || !c) { text.textContent = say('Sending'); return; }

  var W = b.offsetWidth, H = b.offsetHeight, D = Math.min(window.devicePixelRatio || 1, 3);
  var cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL) | 1, mid = (rows - 1) / 2, x0 = Math.round((W - cols * CELL) / 2), y0 = Math.round((H - rows * CELL) / 2);
  var began = performance.now(), ended = 0, reached = 0, good = false, done = null, SENT = 2300;
  cv.className = 'squares'; cv.setAttribute('aria-hidden', 'true'); cv.width = Math.round(W * D); cv.height = Math.round(H * D); b.appendChild(cv); b.classList.add('is-squares');
  function ticked(k, r) { var row = CHECK[r - mid + 2], at = k - Math.floor((cols - 7) / 2); return !!row && row[at] === '#'; }
  function square(k, r, z) { if (z > 0) c.fillRect(x0 + k * CELL + (CELL - z) / 2, y0 + r * CELL + (CELL - z) / 2, z, z); }
  function frame(now) {
    var css = getComputedStyle(b), ink = css.getPropertyValue(b.classList.contains('is-full') ? '--color-accent' : '--color-ink'), t = now - began, e = ended ? now - ended : 0;
    var full = ended ? reached + (1 - reached) * (good ? part(e, 0, 180) : 0) : reached = 0.92 * (1 - Math.exp(-Math.max(0, t - 200) / 1500)), back = good ? 180 : 0;
    c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H);
    for (var r = 0; r < rows; r++) for (var k = 0; k < cols; k++) {
      var far = Math.abs(r - mid), odd = noise(r * cols + k), home = ended ? part(e, back + far * 40 + odd * 60, 110) : 0, tick = good && ticked(k, r), z;
      if (tick) home = part(e, SENT - 240 + (k % 7) * 12, 90);                                // these stay out until the end
      if (far) z = CELL * Math.max(1 - part(t, (mid - far) * 40 + odd * 60, 110), home);
      else {
        z = 4 * (1 - (tick && !home ? part(e, back, 90) : 0)); c.fillStyle = css.getPropertyValue('--color-line'); square(k, r, z);
        z = Math.max(CELL * (1 - part(t, 90 + odd * 120, 110)), z * part(full * cols - k, 0, 1), CELL * home);
      }
      c.fillStyle = ink; square(k, r, z);
    }
    if (ended && e > (good ? SENT : 320)) { cv.remove(); b.classList.remove('is-squares'); done(); } else requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  this.end = function (sent) { good = sent; ended = performance.now(); return new Promise(function (f) { done = f; }); };
}

form.addEventListener('submit', function (e) {
  e.preventDefault();
  var wrong = fields.filter(function (f) { return !check(f); }); if (wrong.length) { tell(''); wrong[0].focus(); return; }
  if (button.dataset.state) return;
  var began = performance.now(), failed = '', squares = new Sending(button);
  tell(''); button.dataset.state = 'sending'; button.setAttribute('aria-disabled', 'true');
  fetch('https://api.web3forms.com/submit', { method: 'POST', body: new FormData(form) }).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (answer) { if (!r.ok || answer.success === false) failed = r.status === 429 ? say('Too many messages went out just now. Try again in a minute, or email me.') : say(answer.message ? 'The form service said no ({why}). Email me instead.' : 'The form service said no. Email me instead.', { why: String(answer.message).replace(/\.$/, '') }); });
  }, function () { failed = navigator.onLine === false ? say('You\u2019re offline. Your message is still here, so try again once you\u2019re back.') : say('That didn\u2019t send. Try again, or email me at {email}.', { email: EMAIL }); })
    .then(function () { return wait(Math.max(0, 700 - (performance.now() - began))); })      // a very quick reply still lets the squares fall
    .then(function () {
      if (failed) tell(failed, true); else { button.dataset.state = 'sent'; tell(say('Sent. I\u2019ll reply to {email}.', { email: form.elements.email.value.trim() })); form.reset(); }
      return squares.end(!failed);
    }).then(function () { delete button.dataset.state; button.removeAttribute('aria-disabled'); });
});
}());
