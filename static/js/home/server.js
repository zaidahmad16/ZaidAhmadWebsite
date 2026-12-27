/* server.js — who can reach what on the media server. Squares are requests, and the wall drops the ones it should. */
(function () {
'use strict';

var box = document.querySelector('.gate'), canvas = box.querySelector('canvas'), c = canvas.getContext('2d'), tabs = box.querySelector('.tabs'), say = box.querySelector('figcaption');
var DOORS = ['WireGuard', 'Jellyfin', 'Request site', 'Media programs', 'Command line', 'Remote desktop'];
var SENDERS = [
  { name: 'A stranger on the internet', open: [0], say: 'One encrypted door answers. Everything else is dropped without a reply.' },
  { name: 'My phone, through the VPN', open: [1, 2, 3], say: 'Once I\u2019m through that door, I can watch and ask for things.' },
  { name: 'Inside the house', open: [1, 2, 3, 4, 5], say: 'Only a computer in the house can change anything.' }
];
var who = SENDERS[0], sent = [], W, H, D, colour = {}, last = 0, next = 0, raf = 0, seen = false;

function readColours() { var css = getComputedStyle(document.documentElement); ['ink', 'ink-2', 'ink-3', 'rule', 'accent'].forEach(function (k) { colour[k] = css.getPropertyValue('--color-' + k).trim(); }); }
function size() { W = canvas.clientWidth; H = canvas.clientHeight; D = Math.min(window.devicePixelRatio || 1, 2); canvas.width = Math.round(W * D); canvas.height = Math.round(H * D); }
function opens(k) { return who.open.indexOf(k) >= 0; }
function rowOf(k) { return 26 + (H - 52) * k / (DOORS.length - 1); }
function wall() { return Math.round(W * (W < 520 ? 0.42 : 0.52)); }
function names() { return W - (W < 520 ? 122 : 142); }                     // where the list on the right starts

function draw() {
  var x = wall(), end = names(), top = 0;
  c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); c.textBaseline = 'middle'; c.font = '500 ' + (W < 520 ? 14 : 15) + 'px Inter, system-ui, sans-serif';
  DOORS.forEach(function (name, k) {
    var y = Math.round(rowOf(k)), on = opens(k);
    c.fillStyle = colour.rule; c.fillRect(0, y, on ? end - 14 : x - 5, 1);
    c.fillStyle = colour[on ? 'ink' : 'ink-3']; c.fillText(name, end, y + 0.5);
  });
  c.fillStyle = colour['ink-2'];
  DOORS.forEach(function (_, k) { if (!opens(k)) return; var y = Math.round(rowOf(k)); c.fillRect(x - 4, top, 8, y - 13 - top); top = y + 13; });
  c.fillRect(x - 4, top, 8, H - top);
  sent.forEach(function (p) { c.globalAlpha = Math.max(0, p.alpha); c.fillStyle = colour[opens(p.door) ? 'accent' : 'ink-3']; c.fillRect(Math.round(p.x) - 4, Math.round(p.y) - 4, 8, 8); });
  c.globalAlpha = 1;
}
function tick(now) {
  raf = 0;
  var dt = Math.min(0.05, (now - last) / 1000 || 0), x = wall(); last = now; next -= dt;
  if (next <= 0) { next = 0.13; var door = Math.floor(Math.random() * DOORS.length); sent.push({ door: door, x: -8, y: rowOf(door), speed: 210 + Math.random() * 90, drop: 0, alpha: 1 }); }
  sent = sent.filter(function (p) {
    if (p.hit) { p.drop += 900 * dt; p.x -= 26 * dt; p.y += p.drop * dt; p.alpha -= dt * 1.5; return p.alpha > 0 && p.y < H + 10; }
    p.x += p.speed * dt;
    if (!opens(p.door) && p.x > x - 9) { p.x = x - 9; p.hit = true; p.drop = -90; }
    if (p.x > names() - 24) p.alpha -= dt * 7;
    return p.alpha > 0;
  });
  draw(); if (seen && !document.hidden) raf = requestAnimationFrame(tick);
}
/* without motion, a still of the same thing: some got through and the rest are stuck at the wall */
function still() {
  sent = []; DOORS.forEach(function (_, k) { [0, 1, 2].forEach(function (n) { sent.push({ door: k, x: opens(k) ? wall() + (names() - 14 - wall()) * (n + 1) / 4 : wall() - 9 - n * 13, y: rowOf(k), alpha: 1 }); }); }); draw();
}
function go() { if (Site.calm.matches) still(); else if (!raf && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } }
function pick(sender) {
  who = sender; sent = sent.filter(function (p) { return p.x < wall() - 20 && !p.hit; });
  Array.prototype.forEach.call(tabs.children, function (b, k) { b.setAttribute('aria-pressed', String(SENDERS[k] === sender)); });
  say.textContent = sender.say; if (Site.calm.matches) still(); else draw();
}

SENDERS.forEach(function (s) { var b = document.createElement('button'); b.type = 'button'; b.textContent = s.name; b.addEventListener('click', function () { pick(s); }); tabs.appendChild(b); });
readColours(); size(); pick(who);
new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; go(); }).observe(canvas);
new ResizeObserver(function () { size(); if (Site.calm.matches) still(); else draw(); }).observe(canvas);
new MutationObserver(function () { readColours(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
document.addEventListener('visibilitychange', go); Site.calm.addEventListener('change', go);

/* the smaller builds next to it run only while they are on screen */
var models = new IntersectionObserver(function (list) { list.forEach(function (e) { var m = Models.mount(e.target); if (m) m.set(e.isIntersecting); }); }, { rootMargin: '80px' });
Array.prototype.forEach.call(document.querySelectorAll('.trio .model'), function (m) { models.observe(m); });
}());
