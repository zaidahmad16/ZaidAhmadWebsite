/* pb/stage.js — runs the hall. It keeps the time, moves the camera and knows what everybody is doing. Whatever happens is
   an act with a start and an end, and a picture is worked out from the acts that are on at that moment. Its clock only
   moves when step() is called, so the fight stops with the page and can be hurried along. */
(function (root) {
'use strict';
var PB = root.PB, S = PB.show, FX = PB.moves.FX, E = S.ease, cl = E.cl, io = E.io, out = E.out, inn = E.inn, mix = S.mix, add = S.add, times = S.times, rnd = S.rnd;

// each dragon from the front and from the back. How big one picture is, how many there are, how many a second, how many
// empty rows are under the feet, and where the mouth and the eyes are, in floor tiles from the middle of the feet
var ART = {
  'reshiram-front': { w: 108, h: 84, n: 143, cols: 12, fps: 16.7, feet: 0, mouth: [-0.98, 2.02], eyes: [-0.88, 2.2] },
  'reshiram-back': { w: 101, h: 89, n: 91, cols: 12, fps: 10, feet: 1, mouth: [0.45, 2.22], eyes: [0.32, 2.4] },
  'zekrom-front': { w: 102, h: 91, n: 95, cols: 12, fps: 11.1, feet: 0, mouth: [-0.72, 1.92], eyes: [-0.6, 2.22] },
  'zekrom-back': { w: 107, h: 91, n: 96, cols: 12, fps: 11.1, feet: 0, mouth: [0.45, 2.02], eyes: [0.4, 2.22] },
  n: { w: 80, h: 78, n: 1, cols: 1, fps: 0, feet: 0 }
};
var WHITE = [[6, 6, 6.6], [3, 3.4, 4.4], [1.6, 1.9, 2.8]], GREEN = [[2.6, 6, 3.2], [0.8, 3.6, 1.5], [4.6, 6, 4.4]], RISE = { atk: [4.4, 0.8, 0.25], spa: [1.5, 0.8, 4.6], spe: [0.5, 2.2, 4.8], crit: [4.6, 2.9, 0.6] };

/* o.night, o.calm (less motion), o.me and o.opp (the two dragons), o.path (where the pictures are), o.sound(name),
   o.flat (draw it without a graphics chip) */
function create(canvas, o) {
  var h = (o.flat ? PB.flat : PB.gl).create(canvas, o); if (!h) return null;
  var look = S.LOOK[o.night ? 'night' : 'day'], still = o.calm || o.flat || o.still, t = 0, acts = [], waits = [], cuts = [], W = 1, H = 1, open = { was: null, is: null, since: -9 }, begin = -9;
  var who = { player: { key: o.me, art: o.me + '-back', from: 1e9, gone: 1e9 }, opp: { key: o.opp, art: o.opp + '-front', from: 1e9, gone: 1e9 }, n: { art: 'n', from: 0, gone: 1e9 } };
  function there(s) { return t >= who[s].from && t < who[s].gone; }
  function other(s) { return s === 'player' ? 'opp' : 'player'; }
  // a little colour over a dragon. The dark one takes much less of it before its drawing is gone
  function soft(s, c, a) { return [c[0], c[1], c[2], a * (who[s].key === 'zekrom' ? 0.16 : 1)]; }

  // ── time ──
  function wait(s) { return new Promise(function (r) { waits.push({ at: t + s, go: r }); }); }
  function step(dt) {
    t += dt; acts = acts.filter(function (a) { return a.stay || t < a.start + a.dur; });
    var due = waits.filter(function (w) { return w.at <= t + 1e-6; }).sort(function (a, b) { return a.at - b.at; }); waits = waits.filter(function (w) { return w.at > t + 1e-6; }); due.forEach(function (w) { w.go(); });
  }
  function act(dur, draw, more) { var a = { start: t, dur: dur, draw: draw }; for (var k in more) a[k] = more[k]; acts.push(a); return wait(a.start - t + dur); }

  // ── the camera. A shot is the usual view pulled towards somebody, and a cut glides from what was seen to a new shot ──
  function blend(a, b, k) { return k <= 0 ? a : k >= 1 ? b : { eye: mix(a.eye, b.eye, k), at: mix(a.at, b.at, k), fov: a.fov + (b.fov - a.fov) * k, look: mix(a.look, b.look, k) }; }
  var SHOT = {
    all: function (c) { return c; },
    // from far back, with the hole in the wall and the sky behind it
    hall: function (c) { return { eye: [0.4, 2.3, 15.2], at: [0.1, 4.9, -14], fov: c.fov * 1.32, look: [0, 4, -12] }; },
    n: function (c, p) { var aim = [p.n[0] - 0.15, 1.5, p.n[2]]; return { eye: add(mix(c.eye, aim, 0.5), [-0.3, -0.75, 0]), at: add(aim, [-0.55, 0.05, 0]), fov: c.fov * 0.9, look: aim }; },
    opp: function (c, p) { return side(c, p.opp, false, 0); }, player: function (c, p) { return side(c, p.player, true, 0); },
    above: function (c, p) { return side(c, p.player, true, 1); }, aboveOpp: function (c, p) { return side(c, p.opp, false, 1); }
  };
  // up is for what happens high over somebody's head, where the camera drops and looks up
  function side(c, p, mine, up) {
    var aim = [p[0] + (mine ? 0.8 : -0.15), 1.8, p[2]];
    return { eye: add(mix(c.eye, aim, (mine ? 0.18 : 0.29) * (1 - up * 0.8)), [0, (mine ? -0.5 : -0.65) - up * 1.25, 0]), at: add(mix(c.at, aim, mine ? 0.42 : 0.72), [0, up * (mine ? 1.35 : 1.0), 0]), fov: c.fov * (1 + up * (mine ? 0.3 : 0.06)), look: aim };
  }
  function cut(shot, dur, later) { cuts.push({ at: t + (later || 0), dur: dur, view: SHOT[shot] }); cuts.sort(function (a, b) { return a.at - b.at; }); }
  function seen(c, p) {
    var v = c, last = -1; cuts.forEach(function (q, i) { var k = io((t - q.at) / q.dur); if (k > 0) v = blend(v, q.view(c, p), k); if (k >= 1) last = i; });
    if (last > 0) cuts = cuts.slice(last); return v;
  }

  // ── one picture ──
  function size(w, hgt, res) { W = w; H = hgt; h.size(w * res, hgt * res); }
  function space(s, now) { now = now || o.calm; open.was = now || !open.is ? s : room(); open.is = s; open.since = now ? -9 : t; }
  function room() { var k = out((t - open.since) / 0.45), a = open.was, b = open.is; return { l: a.l + (b.l - a.l) * k, t: a.t + (b.t - a.t) * k, r: a.r + (b.r - a.r) * k, b: a.b + (b.b - a.b) * k }; }
  function draw() {
    var f = S.frame(h.cam, W, H, room(), o.flat), p = { player: f.me, opp: f.opp, n: f.n }, st = {}, k, zoom = 1, c = { eye: h.cam.eye.slice(), at: h.cam.at.slice(), fov: h.cam.fov, look: [p.opp[0], 1.5, p.opp[2]] };
    if (who.n.walk) p.n = mix(p.n, add(p.opp, [0.55, 0, 0.9]), io((t - who.n.walk) / 1.1));
    if (!still) {
      c.eye[0] += Math.sin(t * 0.42) * 0.17; c.eye[1] += Math.sin(t * 0.31 + 1) * 0.05; c = seen(c, p);
      acts.forEach(function (a) { if (a.zoom) zoom *= a.zoom(t - a.start); }); c.fov *= zoom;
    }
    h.cam.eye = c.eye; h.cam.at = c.at; h.cam.fov = c.fov; h.aim();

    var g = new S.Case(h.cam, look), at = { player: p.player.slice(), opp: p.opp.slice(), n: p.n.slice() }, mod = { player: {}, opp: {}, n: {} };
    for (k in look) st[k] = look[k]; st.time = still ? 3 : t;
    if (who.n.walk) mod.n.y = Math.abs(Math.sin((t - who.n.walk) * 11)) * 0.07 * (1 - cl((t - who.n.walk - 0.95) / 0.15));
    S.air(g, o.calm ? 2 : t, ['player', 'opp'].filter(there).map(function (s) { return { key: who[s].key, at: at[s] }; }));
    acts.forEach(function (a) { if (a.draw && t >= a.start) a.draw(t - a.start, g, at, mod); });
    if (g.shake && !still) { [0, 1].forEach(function (i) { var d = g.shake * 0.55 * (Math.sin(t * (23 + i * 5) + i) * 0.7 + Math.sin(t * (13 + i * 3) + 2 + i) * 0.3); h.cam.eye[i] += d; h.cam.at[i] += d; }); h.aim(); }
    if (o.calm) { g.flash = [0, 0, 0]; g.wave = null; g.skyFlash = 0; }
    if (g.dim) { ['key', 'bounce', 'amb', 'beam', 'sky', 'body', 'rim'].forEach(function (n) { st[n] = times(st[n], 1 - g.dim); }); st.rays *= 1 - g.dim; st.skyDim = 1 - g.dim * 0.8; }
    var e = h.cam.eye; st.focus = [Math.hypot(c.look[0] - e[0], c.look[1] - e[1], c.look[2] - e[2]) - 1.5, 4.2]; st.dim = g.dim; st.fade = cl((t - begin) / 0.5);

    st.sprites = ['player', 'opp', 'n'].filter(function (s) { return there(s) && who[s].sheet; }).map(function (s) {
      var q = who[s], a = ART[q.art], m = mod[s], z = m.scale == null ? 1 : m.scale, u = s === 'player' ? (o.night ? 1.5 : 1) : s === 'opp' ? (o.night ? 1 : 1.35) : 1;
      return { sheet: q.sheet, cell: a, frame: o.calm ? 0 : t * a.fps, at: [at[s][0] + (m.x || 0), at[s][1] + (m.y || 0) - a.feet / 32, at[s][2] + (m.z || 0)], ground: 0, gain: u, tint: m.tint, alpha: m.alpha, wide: z * (m.wide || 1), tall: z * (m.tall || 1) };
    });
    st.orbs = g.orbs; st.lines = new Float32Array(g.l); st.bits = new Float32Array(g.b); st.lights = g.lights; st.flash = g.flash; st.wave = g.wave; st.skyFlash = g.skyFlash; h.draw(st);
  }
  function part(s, at, n) { var a = ART[who[s].art][n], r = h.cam.right; return [at[s][0] + r[0] * a[0], at[s][1] + a[1], at[s][2] + r[2] * a[0]]; }

  // ── the attacks ──
  function attack(name, from, how) {
    var f = FX[name], to = other(from), s = how.s || 1;
    act(f.dur, function (v, g, at, mod) {
      var a = at[from].slice(), b = at[to].slice(), m = mod[to], w = v - f.hit; g.home = g.self = g.tint = g.bend = null; g.knock = 0; g.mouth = part(from, at, 'mouth'); g.eyes = part(from, at, 'eyes');
      f.draw(v, g, a, b, s);
      if (g.home) { mod[from].x = g.home[0] - a[0]; mod[from].y = g.home[1] - a[1]; mod[from].z = g.home[2] - a[2]; }
      if (g.self) mod[from].tint = g.self; if (g.tint) m.tint = name === 'dragon-breath' ? soft(to, g.tint, g.tint[3]) : g.tint; if (g.bend) { m.wide = g.bend[0]; m.tall = g.bend[1]; }
      if (w > 0 && !f.wall) { var d = S.one([b[0] - a[0], 0, b[2] - a[2]]), k = g.knock + 0.2 * Math.exp(-w * 6); m.x = d[0] * k + (w < 0.6 ? Math.sin(w * 24) * 0.05 * (1 - w / 0.6) : 0); m.z = d[2] * k; }
      if (how.wall && !f.wall) PB.moves.block(w, g, a, b, how.wall);
    }, { zoom: f.wall ? null : function (v) { return v > f.hit ? 1 - 0.055 * Math.exp(-(v - f.hit) * 5) : 1; } });
    (f.cue || []).forEach(function (q) { wait(q[0]).then(function () { o.sound(q[1], s > 1); }); });
    // to the one who attacks, over with the attack, and back
    cut(f.up ? (from === 'player' ? 'above' : 'aboveOpp') : from, 0.8); if (!f.wall) cut(to, 0.42, f.hit - 0.4); cut('all', 0.7, f.wall ? f.dur - 0.6 : Math.max(f.hit + 0.6, f.dur - 1.15));
    return { hit: wait(f.hit), done: wait(f.dur) };
  }

  // ── the smaller things. A ball flies in and opens, and what was in it takes its shape out of white light ──
  function send(s, later) {
    var mine = s === 'player', key = who[s].key, own = key === 'reshiram' ? S.FIRE : S.VOLT; who[s].from = t + later + 0.48;
    act(2, function (v, g, at, mod) {
      var a = at[s], hand = mine ? add(a, [-2.4, 0.9, 3.4]) : add(at.n, [-0.5, 1.55, 0.2]), spot = add(a, [0, 1.2, 0.35]), w = v - 0.48, p, k;
      if (w < 0) { k = v / 0.48; p = mix(hand, spot, k); p[1] += Math.sin(k * Math.PI) * 1.1; g.ball(p, v * 3.4); return; }
      if (w < 0.14) g.ball(spot, 0, out(w / 0.14)); mod[s].scale = 0.1 + 0.9 * out(w / 0.42); mod[s].tint = [3.4, 3.4, 3.6, 1 - cl((w - 0.24) / 0.5)];
      g.star(spot, 2, w / 0.45, [2.6, 2.9, 3.6], 1.1); g.burst(spot, w, 120, { life: 1, speed: 4.4, up: 3, fall: 1.6, seed: 220, c: WHITE, size: 0.055 }); g.burst(add(a, [0, 1.4, 0.3]), w - 0.35, 110, { life: 1.1, speed: 3.6, up: 3.4, fall: 1, seed: 230, c: own, size: 0.05 });
      g.ring([a[0], 0.05, a[2]], 3.4 * out(w / 0.5), 0.07 * (1 - cl(w / 0.5)), WHITE[1], 0.7 * (1 - cl(w / 0.5))); g.light([spot[0], spot[1] + 0.4, spot[2] + 0.9], 9, times([2.8, 2.9, 3.2], Math.exp(-w * 4.5))); if (w > 0.35) g.light([a[0], a[1] + 1.5, a[2] + 1.2], 9, times(key === 'reshiram' ? [3.2, 1.1, 0.25] : [0.3, 1, 3], Math.exp(-(w - 0.35) * 3))); g.dim = 0.3 * Math.exp(-w * 2.4) * cl(w / 0.06);
    }, { start: t + later });
  }
  // the whole opening. The hall, N, his dragon and yours. Gives the moments when somebody comes out
  function intro() {
    begin = t; cut('hall', 0.01); cut('n', 1.5, 0.25); cut('opp', 0.6, 1.5); cut('player', 0.75, 3.0); cut('all', 0.9, 3.95); send('opp', 1.45); send('player', 3.05);
    return { foe: wait(1.45), foeOut: wait(1.95), foeCry: wait(2.2), me: wait(3.0), meOut: wait(3.55), meCry: wait(3.8), done: wait(4.75) };
  }
  // straight to the fight, with everybody in place
  function skip() { acts = []; waits = []; cuts = []; begin = -9; who.player.from = who.opp.from = -9; }

  // it gives way, and goes back into its ball as red light
  function faint(s) {
    who[s].gone = t + 1.25; cut(s, 0.5);
    return act(1.35, function (v, g, at, mod) {
      var m = mod[s], k = io(v / 0.45), r = inn((v - 0.55) / 0.7), a = at[s], hand = s === 'player' ? add(a, [-2.6, 0.9, 3.2]) : add(at.n, [-0.5, 1.6, 0.2]), u = cl((v - 0.55) / 0.7), p = mix(add(a, [0, 1.1, 0.1]), hand, r);
      m.tall = (1 - 0.17 * k) * (1 - 0.92 * r); m.wide = (1 + 0.05 * k) * (1 - 0.92 * r); m.x = Math.sin(v * 42) * 0.05 * (1 - k) + (hand[0] - a[0]) * r; m.y = (hand[1] - a[1]) * r; m.z = (hand[2] - a[2]) * r; m.tint = u > 0 ? [1.5, 0.05, 0.05, 0.5 + 0.45 * cl(u * 4)] : [0, 0, 0, 0.5 * k];
      if (u > 0 && u < 1) { g.line(hand, p, 0.03, 0.12, [4, 0.3, 0.2], Math.sin(u * Math.PI)); g.light([p[0], p[1], p[2] + 0.8], 6, times([2, 0.12, 0.1], Math.sin(u * Math.PI))); }
      for (var i = 0; i < 70; i++) { var w = (v - 0.55 - rnd(i, 240) * 0.5) / 0.5; if (w > 0 && w < 1) g.bit([a[0] + (rnd(i, 241) - 0.5) * 2.2, 0.2 + rnd(i, 242) * 2.3 + w * 0.8, a[2] + 0.2], 0.06 * (1 - w * 0.5), [3.4, 0.25, 0.18], 1 - w); }
    });
  }
  function heal(s) {
    return act(1.15, function (v, g, at, mod) {
      var a = at[s], k = Math.sin(cl(v / 1.15) * Math.PI), R = g.cam.right, U = g.cam.up, i, j, u, p;
      for (i = 0; i < 16; i++) { u = (v - rnd(i, 250) * 0.6) / 0.55; if (u < 0 || u > 1) continue; p = [a[0] + (rnd(i, 251) - 0.5) * 2.6, 0.2 + rnd(i, 252) * 1.6 + u * 1.3, a[2] + 0.5]; [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { g.bit([p[0] + (R[0] * d[0] + U[0] * d[1]) * 0.085, p[1] + (R[1] * d[0] + U[1] * d[1]) * 0.085, p[2] + (R[2] * d[0] + U[2] * d[1]) * 0.085], 0.09, GREEN[i % 3], Math.sin(u * Math.PI)); }); }
      for (j = 0; j < 2; j++) { u = (v - j * 0.3) / 0.7; if (u > 0 && u < 1) g.ring([a[0], 0.1 + u * 2.6, a[2]], 1.5 * Math.sin((0.25 + u * 0.6) * Math.PI), 0.035, GREEN[1], Math.sin(u * Math.PI) * 0.8); }
      g.light([a[0], a[1] + 1.4, a[2] + 1.3], 8, times([0.7, 2.4, 1.1], k)); mod[s].tint = soft(s, [0.4, 1.5, 0.7], 0.16 * k);
    });
  }
  function rise(s, stat) {
    var c = RISE[stat]; return act(1.05, function (v, g, at, mod) {
      var a = at[s], k = Math.sin(cl(v / 1.05) * Math.PI); for (var i = 0; i < 30; i++) { var u = (v - rnd(i, 260) * 0.6) / 0.42; if (u < 0 || u > 1) continue; var x = a[0] + (rnd(i, 261) - 0.5) * 2.9, z = a[2] + 0.4 * (rnd(i, 262) * 2 - 0.6), y = 0.1 + u * 2.4, L = 0.35 + 0.5 * rnd(i, 263); g.line([x, y, z], [x, y + L, z], 0.045, 0.005, c, Math.sin(u * Math.PI)); g.bit([x, y + L, z], 0.075, times(c, 1.4), Math.sin(u * Math.PI)); }
      g.ring([a[0], 0.05, a[2]], 1.7, 0.04, c, 0.6 * k); g.light([a[0], a[1] + 1, a[2] + 1.3], 8, times(c, 0.55 * k)); mod[s].tint = soft(s, times(c, 0.3), 0.24 * k);
    });
  }
  // the small sparks of a dragon that is paralysed
  function stun(s) { return act(0.75, function (v, g, at, mod) { var a = at[s], k = 1 - cl((v - 0.45) / 0.3), sd = Math.floor(v * 11); for (var i = 0; i < 7; i++) { var q = rnd(i, sd + 270) * 6.283, p = [a[0] + Math.cos(q) * 1.1, 0.4 + rnd(i, sd + 271) * 2.1, a[2] + 0.45]; g.bolt(p, [p[0] + (rnd(i, sd + 272) - 0.5) * 1.1, p[1] + (rnd(i, sd + 273) - 0.5) * 1.1, p[2]], 6, 0.9, 0.022, [5, 4, 1], k, sd * 7 + i); } g.light([a[0], a[1] + 1.4, a[2] + 1.2], 6, times([1.8, 1.5, 0.3], k)); mod[s].x = Math.sin(v * 55) * 0.035 * k; mod[s].tint = soft(s, [1.2, 1, 0.2], 0.2 * k); }); }
  function dodge(s) { return act(0.6, function (v, g, at, mod) { var k = Math.sin(cl(v / 0.55) * Math.PI); mod[s].x = (s === 'player' ? -0.95 : 0.95) * k; mod[s].y = 0.42 * Math.sin(cl(v / 0.55) * Math.PI * 2 % Math.PI) * k; }); }
  function wince(s) { return act(0.5, function (v, g, at, mod) { mod[s].x = Math.sin(v * 38) * 0.08 * (1 - v / 0.5); mod[s].tall = 1 - 0.06 * Math.sin(v / 0.5 * Math.PI); }); }
  // the ball you throw at somebody else's dragon. N is not having it
  function steal() {
    cut('opp', 0.5); cut('all', 0.6, 1.15);
    return act(1.75, function (v, g, at) {
      var a = at.opp, from = add(at.player, [-1.2, 1.1, 3.2]), hit = add(a, [-0.75, 1.5, 0.7]), u = v / 0.5, w = v - 0.5, p;
      if (w < 0) { p = mix(from, hit, u); p[1] += Math.sin(u * Math.PI) * 1.2; g.ball(p, v * 3); return; }
      g.star(hit, 0.85, w / 0.35, [2.6, 2.6, 3], 0.6); g.burst(hit, w, 26, { life: 0.5, speed: 3, up: 2, fall: 2, seed: 280, c: WHITE, size: 0.045 }); g.light([hit[0], hit[1], hit[2] + 0.6], 5, times([2, 2, 2.3], Math.exp(-w * 8)));
      var y = hit[1] + 2.4 * w - 7 * w * w, r = w - 0.68; if (r > 0) { y = 0.2 + Math.abs(Math.sin(r * 7.5)) * 0.5 * Math.exp(-r * 3.6); } if (v < 1.62 || Math.floor(v * 16) % 2) g.ball([hit[0] - 1.6 * w, Math.max(0.2, y), hit[2] + 1.3 * w], -w * 2.2);
    });
  }
  // N comes forward when it's over
  function bow(won) { if (won) who.n.walk = t; cut(won ? 'n' : 'opp', 1.1); return wait(1.1); }

  var pics = {};
  function load(file) { return pics[file] || (pics[file] = new Promise(function (done, fail) { var i = new Image(); i.onload = function () { done(i); }; i.onerror = function () { delete pics[file]; fail(new Error(file)); }; i.src = o.path + file; })); }
  function pictures() {
    var all = ['player', 'opp', 'n']; return Promise.all([o.flat ? 'hall-' + (o.night ? 'night' : 'day') + '.webp' : 'light.png'].concat(all.map(function (s) { return who[s].art + (s === 'n' ? '.png' : '.webp'); })).map(load)).then(function (r) { h.setLight(r[0]); all.forEach(function (s, i) { who[s].sheet = h.sheet(r[i + 1]); }); });
  }
  function ready() { return Promise.all([pictures(), h.ready().catch(function (e) { e = e || new Error('chip'); e.chip = true; throw e; })]); }
  // the graphics chip gave up. Everything stays as it is, drawn on a plain canvas from now on
  function plain(c) { o.flat = still = true; h = PB.flat.create(c, o); if (!h) return Promise.reject(new Error('canvas')); cuts = []; return pictures(); }
  return { ready: ready, plain: plain, step: step, draw: draw, size: size, space: space, wait: wait, now: function () { return t; }, intro: intro, skip: skip, attack: attack, faint: faint, heal: heal, rise: rise, stun: stun, dodge: dodge, wince: wince, steal: steal, bow: bow, cut: cut, free: function () { h.free(); } };
}
PB.stage = { create: create, ART: ART };
})(window);
