document.addEventListener('DOMContentLoaded', function () {

  // ── Animated theme toggler ──────────────
  var themeBtn = document.getElementById('theme-toggle');

  // Sound (ported from animated-theme-toggler component)
  var _actx = null, _abuf = null, _lastSnd = 0;
  function _audioCtx() {
    if (!_actx) _actx = new (window.AudioContext || window.webkitAudioContext)();
    if (_actx.state === 'suspended') _actx.resume();
    return _actx;
  }
  function _playTick() {
    var now = performance.now();
    if (now - _lastSnd < 80) return;
    _lastSnd = now;
    try {
      var ac  = _audioCtx();
      if (!_abuf || _abuf.sampleRate !== ac.sampleRate) {
        var rate = ac.sampleRate, len = Math.floor(rate * 0.006);
        _abuf = ac.createBuffer(1, len, rate);
        var ch = _abuf.getChannelData(0);
        for (var i = 0; i < len; i++) {
          var t = i / len;
          ch[i] = (Math.sin(2 * Math.PI * 3400 * t) * 0.6 + (Math.random() * 2 - 1) * 0.4) * Math.pow(1 - t, 3);
        }
      }
      var src = ac.createBufferSource(), gain = ac.createGain();
      src.buffer = _abuf; gain.gain.value = 0.08;
      src.connect(gain); gain.connect(ac.destination); src.start();
    } catch(e) {}
  }

  // Update all theme toggle icons
  function _updateIcon(isDark, animate) {
    document.querySelectorAll('.att-svg').forEach(function (svg) {
      var body = svg.querySelector('.att-body');
      var mc   = svg.querySelector('.att-mc');
      var rays = svg.querySelector('.att-rays');
      if (!animate) svg.closest('button').classList.add('att-no-transition');
      if (isDark) {
        svg.style.transform  = 'rotate(270deg)';
        body.setAttribute('r', '9');
        mc.setAttribute('cx', '17');
        mc.setAttribute('cy', '8');
        rays.style.opacity   = '0';
        rays.style.transform = 'scale(0) rotate(-30deg)';
      } else {
        svg.style.transform  = 'rotate(0deg)';
        body.setAttribute('r', '5');
        mc.setAttribute('cx', '33');
        mc.setAttribute('cy', '0');
        rays.style.opacity   = '1';
        rays.style.transform = 'scale(1) rotate(0deg)';
      }
      if (!animate) {
        requestAnimationFrame(function () {
          svg.closest('button').classList.remove('att-no-transition');
        });
      }
    });
  }

  function setTheme(theme, animate) {
    var isDark = theme === 'dark';
    if (isDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    _updateIcon(isDark, animate);
  }

  // Restore saved theme, default to light
  setTheme(localStorage.getItem('theme') === 'dark' ? 'dark' : 'light', false);

  function _toggleTheme() {
    var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    var next = isDark ? 'light' : 'dark';
    setTheme(next, true);
    localStorage.setItem('theme', next);
    _playTick();
  }

  // Flattens as if pressed, stretches on the way back up, settles. The icon keeps its own spin inside.
  var _calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  function _squash(btn) {
    if (_calm.matches || !btn.animate) return;
    btn.animate([
      { transform: 'scale(1, 1)', easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      { transform: 'scale(1.1, 0.8)', offset: 0.28, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
      { transform: 'scale(0.95, 1.07)', offset: 0.62, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
      { transform: 'scale(1, 1)' }
    ], { duration: 380 });
  }

  [themeBtn, document.getElementById('hero-theme-toggle')].forEach(function (btn) {
    if (btn) btn.addEventListener('click', function () { _toggleTheme(); _squash(btn); });
  });


  // ── Scroll reveal ────────────────────────
  var revealObs = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });

  document.querySelectorAll('.reveal, .reveal-stagger').forEach(function (el, i) {
    // Set stagger index on children for reveal-stagger
    if (el.classList.contains('reveal-stagger')) {
      Array.from(el.children).forEach(function (child, j) {
        child.style.setProperty('--i', j);
      });
    }
    revealObs.observe(el);
  });

  // Active nav link via IntersectionObserver
  var sections = document.querySelectorAll('section[id]');
  var navLinks = document.querySelectorAll('.pn-link');

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        navLinks.forEach(function (link) {
          link.classList.toggle('active', link.dataset.s === entry.target.id);
        });
      }
    });
  }, { rootMargin: '-20% 0px -70% 0px', threshold: 0 });

  sections.forEach(function (s) { io.observe(s); });

  // Mobile menu toggle
  var toggle = document.getElementById('mh-toggle');
  var mhNav  = document.getElementById('mh-nav');
  if (toggle && mhNav) {
    toggle.addEventListener('click', function () {
      var open = mhNav.classList.toggle('open');
      var spans = toggle.querySelectorAll('span');
      spans[0].style.transform = open ? 'rotate(45deg) translate(3px, 3.5px)' : '';
      spans[1].style.transform = open ? 'rotate(-45deg) translate(1px, -3px)' : '';
    });
    mhNav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        mhNav.classList.remove('open');
        toggle.querySelectorAll('span').forEach(function (s) { s.style.transform = ''; });
      });
    });
  }

  // ── Scroll progress bar ──────────────────
  var progressBar = document.querySelector('.scroll-progress');
  if (progressBar) {
    window.addEventListener('scroll', function () {
      var scrollTop  = window.pageYOffset || document.documentElement.scrollTop;
      var docHeight  = document.documentElement.scrollHeight - window.innerHeight;
      var pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
      progressBar.style.width = pct + '%';
    }, { passive: true });
  }

  // ── Copy email to clipboard ───────────────
  var emailLink = document.querySelector('.ct-link[href^="mailto:"]');
  if (emailLink && navigator.clipboard) {
    emailLink.addEventListener('click', function (e) {
      e.preventDefault();
      var email = 'zaidahmad8060@gmail.com';
      navigator.clipboard.writeText(email).then(function () {
        var val = emailLink.querySelector('.ct-val');
        if (!val) return;
        var orig = val.textContent;
        val.textContent = 'Copied!';
        val.style.color = 'var(--color-accent)';
        setTimeout(function () {
          val.textContent = orig;
          val.style.color = '';
        }, 1800);
      });
    });
  }

  // Contact form — Web3Forms
  var contactForm = document.getElementById('contact-form');
  var cfStatus    = document.getElementById('cf-status');
  if (contactForm) {
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    // a very fast reply still lets the button finish turning into the bar
    var settle = function (since) { return wait(Math.max(0, 520 - (performance.now() - since))); };

    // Each field says what it needs, under itself. Nothing is sent until all three are fine.
    var cfFields = Array.prototype.slice.call(contactForm.querySelectorAll('.cf-input'));
    var NEEDS = { name: 'Add your name.', email: 'Add your email so I can reply.', message: 'Write a message first.' };
    var check = function (f) {
      var msg = !f.value.trim() ? NEEDS[f.name] : f.validity.typeMismatch ? 'That email doesn\u2019t look right. Check for a typo.' : '';
      document.getElementById(f.id + '-err').textContent = msg;
      if (msg) f.setAttribute('aria-invalid', 'true'); else f.removeAttribute('aria-invalid');
      return !msg;
    };
    cfFields.forEach(function (f) { f.addEventListener('input', function () { if (f.hasAttribute('aria-invalid')) check(f); }); });

    contactForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      var firstBad = null;
      cfFields.forEach(function (f) { if (!check(f) && !firstBad) firstBad = f; });
      if (firstBad) { firstBad.focus(); return; }

      var submitBtn = contactForm.querySelector('button[type="submit"]');
      var started   = performance.now();
      var sent      = false;

      submitBtn.dataset.state = 'sending';
      submitBtn.disabled      = true;
      if (cfStatus) { cfStatus.textContent = ''; cfStatus.style.color = ''; }

      try {
        var formData = new FormData(contactForm);
        var response = await fetch('https://api.web3forms.com/submit', { method: 'POST', body: formData });
        var data     = await response.json();
        await settle(started);

        if (response.ok) {
          sent = true;
          if (cfStatus) {
            cfStatus.textContent = 'Message sent.';
            cfStatus.style.color = 'var(--color-accent)';
            setTimeout(function () { cfStatus.textContent = ''; cfStatus.style.color = ''; }, 5000);
          }
          contactForm.reset();
        } else {
          if (cfStatus) {
            cfStatus.textContent = data.message || 'Something went wrong.';
            cfStatus.style.color = 'var(--color-danger)';
          }
        }
      } catch (err) {
        await settle(started);
        if (cfStatus) {
          cfStatus.textContent = 'Could not send. Email me at zaidahmad8060@gmail.com instead.';
          cfStatus.style.color = 'var(--color-danger)';
        }
      } finally {
        if (sent) {
          submitBtn.dataset.state = 'sent';
          await wait(2200);
        }
        delete submitBtn.dataset.state;
        submitBtn.disabled = false;
      }
    });
  }


});
