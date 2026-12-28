/* viz/lender.js — ask the loan model about a borrower. It only needs two answers, so there are two questions, the chance it
   gives, and every past loan that looked the same as one square each. Fills <div data-lender></div>. */
(function () {
'use strict';

var host = document.querySelector('[data-lender]'), say = Site.say; if (!host) return;
var LENGTHS = ['Up to 12 months', '13 to 15', '16 to 24', '25 to 30', 'Over 30 months'], ACCOUNTS = ['Overdrawn', 'Under 200 marks', '200 marks or more', 'No account here'];
var CUTOFF = 0.2;                                                         // where the project's demo.py says no, the cheapest spot for the bank
var length = 4, account = 0, loans = null, most = 0, canvas, risk, verdict, past;

function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function ask(question, answers, first, pick) {
  answers = answers.map(function (a) { return say(a); });
  var set = el('fieldset'), row = el('div', 'pills'), pill, all = answers.map(function (a, k) {
    var b = el('button', '', a); b.type = 'button'; b.setAttribute('aria-pressed', String(k === first)); row.appendChild(b);
    b.addEventListener('click', function () { all.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); }); pill(b); pick(k); tell(); }); return b;
  });
  set.append(el('legend', '', say(question)), row); host.appendChild(set);
  pill = Site.glide(row, function (b) { return [0, 0, b.width, b.height]; }, 5, answers); pill(all[first]);
}

function tell() {
  if (!loans) return;
  var chance = loans.answers[account][length], like = [];
  for (var i = 0; i < loans.n; i++) if (loans.account[i] === account && loans.length[i] === length) like.push(loans.bad[i]);
  like.sort(function (a, b) { return b - a; }); var bad = like.filter(Boolean).length;
  risk.textContent = say('A {risk} chance it isn\u2019t paid back', { risk: Site.pct(Math.round(chance * 100)) });
  verdict.textContent = say(chance >= CUTOFF ? 'The model says no. It turns down any loan at 20% or more, which came out cheapest for the bank.' : 'The model says yes. It only turns down loans at 20% or more, which came out cheapest for the bank.');
  past.innerHTML = Site.many(bad, 'Of the 1,000 past loans, <b>{all}</b> looked like this one, and <b>{n}</b> of them was never paid back.', 'Of the 1,000 past loans, <b>{all}</b> looked like this one, and <b>{n}</b> of them were never paid back.', { all: like.length });
  draw(like);
}
/* one size of square for every answer, small enough for the most common kind of loan, so a bigger group takes more room */
function draw(like) {
  var W = canvas.clientWidth, H = canvas.clientHeight, d = Math.min(devicePixelRatio || 1, 3), c = canvas.getContext('2d'), css = getComputedStyle(document.documentElement), size = 26, across;
  if (!W) return; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); c.scale(d, d);
  for (; size > 6; size--) { across = Math.floor((W + 3) / (size + 3)); if (Math.ceil(most / across) * (size + 3) <= H + 3) break; }
  like.forEach(function (b, k) { c.fillStyle = css.getPropertyValue(b ? '--color-accent' : '--color-line').trim(); c.fillRect((k % across) * (size + 3), Math.floor(k / across) * (size + 3), size, size); });
}

ask('How long is the loan?', LENGTHS, length, function (k) { length = k; });
ask('What\u2019s in their account at this bank?', ACCOUNTS, account, function (k) { account = k; });
var out = el('div', 'lender-out'); out.setAttribute('role', 'status');
risk = el('p', 'lender-risk'); verdict = el('p'); past = el('p'); canvas = el('canvas', 'lender-past'); canvas.setAttribute('aria-hidden', 'true');
out.append(risk, verdict, past); host.append(out, canvas);

Records.load(['loans']).then(function (R) {
  var many = {}; loans = R.loans;
  for (var i = 0; i < loans.n; i++) { var k = loans.account[i] + '-' + loans.length[i]; most = Math.max(most, many[k] = (many[k] || 0) + 1); }
  tell();
}, function (e) { console.warn(e); risk.textContent = say('The loans didn\u2019t load, so the model can\u2019t answer. Try again in a moment.'); });
new ResizeObserver(tell).observe(host);
new MutationObserver(tell).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}());
