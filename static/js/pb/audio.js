/* pb/audio.js — what you hear. The music and the two cries are files. Everything else is made here from noise and a few
   tones, with a short echo behind it because the hall is made of stone. */
(function (root) {
'use strict';
var ac = null, dry = null, wet = null, music = null, loud = 0.24, blocked = false, asleep = false, cries = {}, beeps = 0, quiet = false, PATH = Site.root + 'static/audio/';
try { quiet = localStorage.getItem('battleMute') === '1'; } catch (e) { /* with sound then */ }

function context() {
  if (ac) { if (ac.state === 'suspended' && !asleep) ac.resume(); return ac; }
  var AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null; ac = new AC();
  // everything goes through one that keeps the loud moments down, so a blast doesn't crackle
  var even = ac.createDynamicsCompressor(); even.threshold.value = -16; even.ratio.value = 6; even.attack.value = 0.003; even.release.value = 0.2; even.connect(ac.destination);
  var n = Math.floor(ac.sampleRate * 1.4), echo = ac.createBuffer(2, n, ac.sampleRate), hall = ac.createConvolver(), c, i, d;
  for (c = 0; c < 2; c++) for (d = echo.getChannelData(c), i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2);
  dry = ac.createGain(); dry.gain.value = 0.95; dry.connect(even); wet = ac.createGain(); wet.gain.value = 0.24; wet.connect(hall); hall.connect(even); hall.buffer = echo;
  return ac;
}
// how loud a sound is over its time. `swell` is the part of it in which it still grows
function shape(g, t, dur, vol, swell) { var up = Math.max(0.004, dur * (swell || 0)); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + up); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
function send(node, near) { node.connect(dry); if (!near) node.connect(wet); }
/* a tone from one pitch to another. m may have at (when), swell, soft (cuts off what's above that pitch) and near (no echo) */
function tone(type, a, b, dur, vol, m) {
  m = m || {}; var c = context(), t = c.currentTime + (m.at || 0), o = c.createOscillator(), g = c.createGain(), f; o.type = type; o.frequency.setValueAtTime(a, t); if (b !== a) o.frequency.exponentialRampToValueAtTime(b, t + dur);
  shape(g, t, dur, vol, m.swell); if (m.soft) { f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = m.soft; o.connect(f); f.connect(g); } else o.connect(g);
  send(g, m.near); o.start(t); o.stop(t + dur + 0.02);
}
/* noise through a filter that moves from one pitch to another */
var white = null;
function hiss(filter, a, b, dur, vol, m) {
  m = m || {}; var c = context(), t = c.currentTime + (m.at || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), i, d;
  if (!white || white.sampleRate !== c.sampleRate) { white = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); d = white.getChannelData(0); for (i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  s.buffer = white; s.loop = true; f.type = filter; f.Q.value = m.q || 0.8; f.frequency.setValueAtTime(a, t); if (b !== a) f.frequency.exponentialRampToValueAtTime(b, t + dur);
  shape(g, t, dur, vol, m.swell); s.connect(f); f.connect(g); send(g, m.near); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
function some(n, f) { for (var i = 0; i < n; i++) f(i, Math.random()); }

var SOUND = {
  // the menu, short and dry
  pick: function () { tone('square', 1320, 1320, 0.055, 0.1, { near: 1 }); tone('square', 1760, 1760, 0.08, 0.09, { at: 0.045, near: 1 }); },
  back: function () { tone('square', 990, 640, 0.1, 0.1, { near: 1 }); },
  no: function () { tone('square', 220, 220, 0.11, 0.1, { near: 1 }); tone('square', 185, 185, 0.14, 0.1, { at: 0.11, near: 1 }); },
  // before a blow
  gather: function () { hiss('bandpass', 260, 2600, 0.95, 0.34, { q: 1.6, swell: 0.75 }); tone('sine', 105, 320, 0.95, 0.2, { swell: 0.7 }); some(9, function (i, r) { tone('sine', 1500 + r * 1900, 1700 + r * 2100, 0.1, 0.022, { at: 0.12 + i * 0.085 }); }); },
  charge: function () { tone('sawtooth', 66, 400, 0.62, 0.2, { swell: 0.7, soft: 1500 }); hiss('lowpass', 380, 3600, 0.62, 0.42, { swell: 0.75 }); },
  fall: function () { tone('sine', 1500, 230, 0.42, 0.09, { swell: 0.3 }); hiss('bandpass', 2000, 320, 0.44, 0.48, { q: 1.3, swell: 0.55 }); },
  spark: function () { some(8, function (i, r) { hiss('highpass', 2600 + r * 3200, 2600, 0.05, 0.3, { at: i * 0.055 + r * 0.02 }); tone('square', 2600 - r * 900, 700, 0.045, 0.028, { at: i * 0.06, soft: 5000 }); }); },
  // the blows
  fire: function (big) { tone('sine', 150, 32, big ? 1.1 : 0.8, 0.8); hiss('lowpass', 3400, 160, 1.6, big ? 1.1 : 0.85); hiss('bandpass', 420, 900, 1.3, 0.3, { at: 0.12, swell: 0.3 }); some(18, function (i, r) { hiss('highpass', 2200, 2200, 0.03, 0.14, { at: 0.15 + r * 1.25 }); }); },
  electric: function (big) { hiss('highpass', 1500, 1500, 0.1, 0.8); hiss('bandpass', 5200, 700, 0.55, 0.65, { q: 0.7 }); hiss('lowpass', 900, 55, big ? 2.1 : 1.6, 1.1, { at: 0.05 }); tone('sine', 120, 26, 1.0, 0.7, { at: 0.02 }); some(9, function (i, r) { tone('sawtooth', 1700 + r * 1500, 190, 0.07, 0.05, { at: 0.06 + i * 0.075, soft: 5200 }); }); },
  dragon: function () { hiss('bandpass', 420, 1500, 1.25, 0.62, { q: 0.7, swell: 0.18 }); tone('sawtooth', 98, 62, 1.15, 0.24, { swell: 0.1, soft: 900 }); tone('sawtooth', 101, 60, 1.15, 0.22, { swell: 0.1, soft: 900 }); tone('sine', 880, 290, 0.8, 0.04, { swell: 0.2 }); },
  slash: function () { some(3, function (i) { hiss('bandpass', 6000 - i * 700, 1300, 0.13, 0.62, { at: i * 0.085, q: 1.2, swell: 0.2 }); }); tone('triangle', 2600, 1900, 0.3, 0.035, { at: 0.17 }); },
  psychic: function () { tone('sine', 310, 1240, 0.72, 0.13, { swell: 0.3 }); tone('sine', 317, 1275, 0.72, 0.12, { swell: 0.3 }); tone('triangle', 1650, 520, 0.5, 0.045, { at: 0.26, swell: 0.2 }); },
  beam: function () { hiss('bandpass', 800, 1800, 1.7, 0.62, { q: 0.6, swell: 0.06 }); tone('sawtooth', 142, 94, 1.6, 0.22, { swell: 0.04, soft: 1800 }); tone('square', 71, 47, 1.6, 0.22, { swell: 0.04, soft: 700 }); tone('sine', 2300, 1500, 1.4, 0.025, { swell: 0.05 }); },
  boom: function () { tone('sine', 150, 23, 1.3, 0.95); hiss('lowpass', 4600, 85, 1.8, 1.25); some(14, function (i, r) { hiss('bandpass', 600 + r * 1700, 500, 0.06, 0.22, { at: 0.25 + r * 1.0, q: 2 }); }); },
  thud: function () { tone('sine', 175, 40, 0.3, 0.85); hiss('lowpass', 2000, 180, 0.2, 0.7); },
  screen: function () { [880, 1320, 1760, 2637].forEach(function (f, i) { tone('sine', f, f, 1.1, 0.05, { at: i * 0.055 }); }); hiss('highpass', 5200, 8000, 0.5, 0.07, { swell: 0.4 }); },
  // how much it hurt. Two is super effective, a half is not very
  hit: function (eff) {
    if (eff > 1) { tone('sine', 190, 34, 0.42, 1); hiss('lowpass', 4200, 160, 0.36, 1.1); tone('square', 210, 45, 0.22, 0.16, { soft: 1600 }); hiss('highpass', 3000, 2000, 0.07, 0.35); }
    else if (eff < 1) { tone('sine', 230, 110, 0.14, 0.5); hiss('bandpass', 1500, 700, 0.14, 0.6, { q: 1.2 }); }
    else { tone('sine', 185, 48, 0.3, 0.95); hiss('lowpass', 3000, 220, 0.24, 1.1); }
  },
  block: function () { tone('square', 430, 170, 0.09, 0.12, { soft: 3000 }); hiss('highpass', 2400, 2400, 0.07, 0.4); },
  // the rest
  throw: function () { hiss('bandpass', 900, 2800, 0.4, 0.3, { q: 1.5, swell: 0.4 }); },
  open: function () { hiss('highpass', 2200, 6500, 0.3, 0.34); tone('triangle', 860, 2600, 0.13, 0.14); tone('sine', 2500, 480, 0.45, 0.09, { at: 0.07 }); some(8, function (i, r) { tone('sine', 1900 + r * 2300, 1700, 0.16, 0.025, { at: 0.1 + i * 0.05 }); }); },
  faint: function () { tone('square', 540, 66, 0.65, 0.12, { soft: 1700 }); tone('sine', 120, 38, 0.35, 0.7, { at: 0.42 }); tone('sine', 1900, 260, 0.6, 0.06, { at: 0.55 }); },
  stun: function () { some(6, function (i, r) { hiss('highpass', 3200, 2600, 0.05, 0.26, { at: i * 0.07 + r * 0.02 }); }); },
  heal: function () { [659, 880, 1109, 1319, 1760].forEach(function (f, i) { tone('triangle', f, f, 0.28, 0.17, { at: i * 0.075 }); }); },
  rise: function () { [523, 659, 831, 1047].forEach(function (f, i) { tone('square', f, f * 1.12, 0.13, 0.1, { at: i * 0.075, soft: 3200 }); }); },
  exp: function () { tone('sine', 620, 1500, 0.95, 0.07, { swell: 0.5, near: 1 }); },
  level: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone('square', f, f, i === 3 ? 0.5 : 0.15, 0.08, { at: i * 0.115, soft: 4200 }); tone('triangle', f / 2, f / 2, i === 3 ? 0.42 : 0.13, 0.09, { at: i * 0.115 }); }); },
  won: function () { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone('square', f, f, i === 6 ? 0.9 : 0.16, 0.075, { at: i * 0.125, soft: 3600 }); tone('triangle', f / 2, f / 2, i === 6 ? 0.9 : 0.16, 0.14, { at: i * 0.125 }); }); },
  lost: function () { [440, 392, 349, 262].forEach(function (f, i) { tone('triangle', f, f, i === 3 ? 1.1 : 0.28, 0.18, { at: i * 0.22 }); }); }
};
function play(name, how) { if (quiet || asleep || !SOUND[name]) return; try { if (context()) SOUND[name](how); } catch (e) { /* no sound then */ } }

// ── the cries. The one of a dragon that faints is slower and so deeper, as in the game ──
function fetchCry(key) { if (cries[key] || !root.fetch) return; cries[key] = fetch(PATH + key + '.mp3').then(function (r) { return r.arrayBuffer(); }).then(function (b) { return new Promise(function (done, fail) { if (!context()) return fail(); ac.decodeAudioData(b, done, fail); }); }); cries[key].catch(function () { cries[key] = null; }); }
function cry(key, slow) {
  if (quiet || !cries[key]) return;
  cries[key].then(function (b) { if (quiet || asleep || !context()) return; var s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = slow ? 0.74 : 1; g.gain.value = 0.42; s.connect(g); send(g); s.start(); }).catch(function () { /* no cry then */ });
}

// ── the music. A browser may refuse to start it before the first click, so nudge() tries again on every one ──
function go() { blocked = false; if (!music || quiet || asleep) return; var p = music.play(); if (p) p.catch(function () { blocked = true; }); }
function begin() { if (!music) { music = new Audio(); music.loop = true; music.preload = 'none'; music.src = PATH + 'battle-music.mp3'; } music.volume = loud; music.currentTime = 0; go(); }
function nudge() { if (blocked) go(); if (ac && ac.state === 'suspended' && !asleep) ac.resume(); }
function fade(s) { var m = music, t0 = performance.now(); if (!m || m.paused) return; music = null; (function step() { var k = Math.min(1, (performance.now() - t0) / 1000 / s); m.volume = loud * (1 - k); if (k < 1 && !m.paused) setTimeout(step, 40); else m.pause(); })(); }

// ── two notes, four times, when your dragon has little left. After that you know ──
function alarm() { if (beeps) return; var n = 0; beeps = setInterval(function () { if (n++ > 3) return calm(); play2(); }, 560); play2(); }
function play2() { if (quiet || asleep) return; try { tone('square', 1568, 1568, 0.07, 0.04, { near: 1 }); tone('square', 1175, 1175, 0.07, 0.04, { at: 0.1, near: 1 }); } catch (e) { /* no sound then */ } }
function calm() { clearInterval(beeps); beeps = 0; }

function mute(on) { quiet = on; try { localStorage.setItem('battleMute', on ? '1' : '0'); } catch (e) { /* not kept for next time */ } if (on) { calm(); if (music) music.pause(); if (dry) dry.gain.value = wet.gain.value = 0; } else { if (dry) { dry.gain.value = 0.95; wet.gain.value = 0.24; } go(); } }
function sleep(on) { asleep = on; if (on) { calm(); if (music) music.pause(); if (ac) ac.suspend(); } else { if (ac) ac.resume(); go(); } }      // when somebody looks at another tab
function stop() { calm(); if (music) music.pause(); music = null; blocked = false; asleep = false; cries = {}; if (ac) ac.close(); ac = dry = wet = null; }

root.PB.audio = { play: play, fetchCry: fetchCry, cry: cry, begin: begin, nudge: nudge, fade: fade, alarm: alarm, calm: calm, mute: mute, muted: function () { return quiet; }, sleep: sleep, stop: stop, names: Object.keys(SOUND) };
})(window);
