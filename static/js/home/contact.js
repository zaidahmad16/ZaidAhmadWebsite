/* contact.js — the end of the page. Every square comes back and gathers into the email address. Then the copy button
   and the message form, which goes through Web3Forms. */
(function () {
'use strict';

var EMAIL = 'zaidahmad8060@gmail.com', host = document.querySelector('.wall'), stage = null, timer = 0;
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
  function say(t) { button.textContent = t; clearTimeout(button.back); button.back = setTimeout(function () { button.textContent = was; }, 2000); }
  if (!navigator.clipboard) { pickText(); return say('Selected'); }
  navigator.clipboard.writeText(EMAIL).then(function () {
    say('Copied'); if (!stage) return;
    clearTimeout(timer); stage.show('lit'); timer = setTimeout(function () { stage.show('written'); }, 1700);
  }, function () { pickText(); say('Selected'); });
}
function pickText() { var r = document.createRange(), s = getSelection(); r.selectNodeContents($('.mail a')); s.removeAllRanges(); s.addRange(r); }
$('[data-copy]').addEventListener('click', function (e) { copy(e.currentTarget); });
host.addEventListener('click', function () { if (matchMedia('(hover: hover)').matches) copy($('[data-copy]')); });

/* ── The form. Each field says what it needs, and nothing is sent until all three are fine. ── */
var form = $('#contact-form'), status = $('#cf-status'), button = form.querySelector('button'), fields = Array.prototype.slice.call(form.querySelectorAll('.input'));
var NEEDS = { name: 'Add your name.', email: 'Add your email so I can reply.', message: 'Write a message first.' };
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function check(f) {
  var problem = !f.value.trim() ? NEEDS[f.name] : f.validity.typeMismatch ? 'That email doesn\u2019t look right. Check for a typo.' : '';
  $('#' + f.id + '-err').textContent = problem; if (problem) f.setAttribute('aria-invalid', 'true'); else f.removeAttribute('aria-invalid');
  return !problem;
}
function tell(text, bad) { status.textContent = text; status.classList.toggle('is-bad', !!bad); }
fields.forEach(function (f) { f.addEventListener('input', function () { if (f.hasAttribute('aria-invalid')) check(f); }); });

form.addEventListener('submit', function (e) {
  e.preventDefault();
  var wrong = fields.filter(function (f) { return !check(f); }); if (wrong.length) { tell(''); wrong[0].focus(); return; }
  if (button.dataset.state) return;
  var began = performance.now(), failed = '';
  tell(''); button.dataset.state = 'sending'; button.setAttribute('aria-disabled', 'true');
  fetch('https://api.web3forms.com/submit', { method: 'POST', body: new FormData(form) }).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (answer) { if (!r.ok || answer.success === false) failed = r.status === 429 ? 'Too many messages went out just now. Try again in a minute, or email me.' : 'The form service said no' + (answer.message ? ' (' + answer.message.replace(/\.$/, '') + ')' : '') + '. Email me instead.'; });
  }, function () { failed = navigator.onLine === false ? 'You\u2019re offline. Your message is still here, so try again once you\u2019re back.' : 'That didn\u2019t send. Try again, or email me at ' + EMAIL + '.'; })
    .then(function () { return wait(Math.max(0, 520 - (performance.now() - began))); })      // a very quick reply still lets the bar finish
    .then(function () {
      if (failed) { tell(failed, true); return null; }
      button.dataset.state = 'sent'; tell('Sent. I\u2019ll reply to ' + form.elements.email.value.trim() + '.'); form.reset();
      return wait(2200);
    }).then(function () { delete button.dataset.state; button.removeAttribute('aria-disabled'); });
});
}());
