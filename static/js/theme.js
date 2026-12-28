/* theme.js — runs in <head>, before anything is drawn, so a dark page never flashes white on the way in.
   "charts" on <html> means the page may lay itself out around moving charts. It isn't there in a browser that won't draw
   any, and comes off again if they can't load. */
(function () {
  'use strict';
  var root = document.documentElement, saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) { /* storage is off, so light it is */ }
  if (saved === 'dark') root.setAttribute('data-theme', 'dark');
  root.classList.add('js');
  try { if (document.createElement('canvas').getContext('2d')) root.classList.add('charts'); } catch (e) { /* the words are all still here */ }
}());
