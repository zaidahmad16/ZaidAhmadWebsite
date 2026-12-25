/* nullion.js — opens Nullion, the daily CS trivia game, over the page. The game runs on its own Worker
   (source in ~/Documents/GitHub/Projects/Segfault) and is framed here full-screen. It was called Segfault first:
   the 'segfault:' message names are kept, and so is the address until nullion.zaidahmad.dev is live.
   Started from the terminal (`sudo apt install nullion`); `?nullion` (or the old `?segfault`) opens it on load. */
(function () {
'use strict';

var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
var ORIGIN = LOCAL ? 'http://' + location.hostname + ':3051' : 'https://segfault.zaidahmad.dev';
var open = null;

function theme() { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }

function startNullion() {
  if (open) return;
  var wrap = document.createElement('div');
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-modal', 'true');
  wrap.setAttribute('aria-label', 'Nullion: the daily CS trivia zoom');
  wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#0d0a24';  // the game is dark-only
  var frame = document.createElement('iframe');
  frame.src = ORIGIN + '/?embed=1&theme=' + theme();
  frame.title = 'Nullion';
  frame.setAttribute('allow', 'clipboard-write; fullscreen');
  frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;display:block';
  wrap.appendChild(frame);
  document.body.appendChild(wrap);
  var lastFocus = document.activeElement;
  var prevOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden';
  // keep the game's theme in step with the site's toggle
  var obs = new MutationObserver(function () {
    if (frame.contentWindow) frame.contentWindow.postMessage({ type: 'segfault:theme', theme: theme() }, ORIGIN);
  });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  function onMessage(e) {
    if (e.origin !== ORIGIN || !e.data) return;
    if (e.data.type === 'segfault:close') close();
    if (e.data.type === 'segfault:ready') frame.focus();
  }
  function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); close(); } }  // Esc while the page (not the game) has focus
  function close() {
    if (!open) return;
    window.removeEventListener('message', onMessage);
    document.removeEventListener('keydown', onKey, true);
    obs.disconnect();
    wrap.remove();
    document.documentElement.style.overflow = prevOverflow;
    open = null;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  window.addEventListener('message', onMessage);
  document.addEventListener('keydown', onKey, true);
  open = { close: close };
  frame.focus();
}

window.startNullion = startNullion;
window.Nullion = { open: startNullion, close: function () { if (open) open.close(); }, running: function () { return !!open; } };
// ?nullion opens it once; drop the param so a refresh (or a later #anchor) doesn't reopen the game
if (/[?&](nullion|segfault)\b/.test(location.search)) {
  var params = new URLSearchParams(location.search);
  params.delete('nullion');
  params.delete('segfault');
  var q = params.toString();
  history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash);
  window.addEventListener('load', startNullion);
}
})();
