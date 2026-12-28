/* pb/moves.js — what every attack looks like. t is the seconds since it started, `hit` is when it lands and `dur` when it's
   over. me and foe are the spots two dragons stand on, s is how hard it hits, and g is the pencil case from pb/show.js.
   `cue` says which sound plays when. No attack lights up the whole hall more than once. */
(function (root) {
'use strict';
var S = root.PB.show, out = S.ease.out, inn = S.ease.inn, io = S.ease.io, cl = S.ease.cl, rnd = S.rnd, mix = S.mix, add = S.add, FIRE = S.FIRE, VOLT = S.VOLT;
var BREATH = [[2.5, 2.0, 4.4], [1.1, 0.68, 3.4], [0.48, 0.3, 2.3]], MIND = [[3.6, 1.9, 3.8], [2.5, 0.75, 2.5], [1.3, 0.38, 2.3]], GOLD = [[4.4, 3.4, 1.5], [3.7, 2.1, 0.42], [2.4, 1.0, 0.15]], STEEL = [[4, 4.2, 4.8], [2.2, 2.8, 4], [1.1, 1.6, 2.6]];

// the one who attacks moves in. k is 0 at home and 1 right in front of the other
function go(g, me, foe, k, hop) { var d = S.one([me[0] - foe[0], 0, me[2] - foe[2]]), p = mix(me, add(foe, S.times(d, 1.5)), k); p[1] += hop || 0; g.home = p; return p; }
function body(p, y, front) { return [p[0], p[1] + y, p[2] + (front || 0)]; }
function round(p, a, r, y) { return [p[0] + Math.cos(a) * r, y, p[2] + Math.sin(a) * r * 0.8]; }

var FX = {
  // a ball of fire gathers high over the dragon and comes down on the other one
  'fusion-flare': { dur: 2.75, hit: 1.4, up: 1, cue: [[0, 'gather'], [0.98, 'fall'], [1.4, 'fire']], draw: function (t, g, me, foe, s) {
    var top = [me[0] + 0.15, me[1] + 4.55, me[2] - 0.5], aim = [foe[0] - 0.1, foe[1] + 1.35, foe[2] + 0.35], T = 1.4, i, u, p, a;
    if (t < T) {
      var grow = out(t / 0.9), fly = inn((t - 1.0) / 0.4), at = mix(top, aim, fly), R = (0.25 + 1.25 * grow) * s; at[1] += Math.sin(fly * Math.PI) * 0.7;
      g.orb(0, at, R * 1.25, R * 1.25, cl(t / 0.12), 3);
      for (i = 0; i < 110 && t < 1; i++) { u = (t - rnd(i, 1) * 0.75) / 0.42; if (u < 0 || u > 1) continue; a = rnd(i, 2) * 6.283 + u * 2.2; var d = (1 - u * u) * (2.4 + rnd(i, 3) * 2.2); g.bit([top[0] + Math.cos(a) * d, top[1] + (rnd(i, 4) - 0.5) * 2.4 * (1 - u) - (1 - u) * 0.8, top[2] + Math.sin(a) * d * 0.7], 0.05 + 0.06 * rnd(i, 5), FIRE[i % 4], cl(u * 4)); }
      for (i = 0; i < 90 && fly > 0; i++) { u = cl(fly - rnd(i, 6) * 0.28); p = mix(top, aim, u); p[1] += Math.sin(u * Math.PI) * 0.7; var o = (fly - u) * 4.2; g.bit([p[0] + (rnd(i, 7) - 0.5) * (0.5 + o), p[1] + (rnd(i, 8) - 0.5) * (0.6 + o), p[2] + (rnd(i, 9) - 0.5) * 0.8], 0.14 * (1 - o * 0.6), FIRE[i % 4], 1 - o * 0.8); }
      g.light(at, 12.5, [6.2 * grow * s, 2.2 * grow * s, 0.45 * grow * s]); g.dim = 0.66 * grow; g.shake = 0.018 * grow;
    } else {
      var v = t - T, fade = 1 - cl((v - 0.55) / 0.75), pop = Math.exp(-v * 7);
      g.flash = [0.12 * pop, 0.05 * pop, 0.01 * pop]; g.dim = 0.74 * (1 - cl((v - 0.2) / 1.05)); g.shake = 0.15 * Math.exp(-v * 3.6) * s;
      g.orb(0, [aim[0], aim[1] + 0.35 + v * 0.7, aim[2] - 0.95], (1.3 + 2.1 * out(v / 0.45)) * s, (1.2 + 2.0 * out(v / 0.45)) * s, 0.92 * cl(1.12 - v / 0.66), 8); g.orb(0, [aim[0] - 0.5, aim[1] - 0.2, aim[2] + 0.5], 1.5 * s, 1.35 * s, cl(1 - v / 0.13), 4);
      for (i = 0; i < 7; i++) { var w = v - 0.05 - i * 0.055; if (w < 0) continue; a = i / 7 * 6.283 + 0.4; var rr = 1.75 + 0.3 * (i % 2), hh = (2.0 + 1.3 * rnd(i, 11)) * s * out(w / 0.22) * (1 - 0.35 * cl((w - 0.5) / 0.6)); g.orb(1, [foe[0] + Math.cos(a) * rr, foe[1] + hh * 0.95, foe[2] + Math.sin(a) * rr * 0.75], 0.72 * s, hh, 0.9 * cl(1.2 - (w - 0.35) / 0.55), i * 3.7, { stand: true }); }
      g.ring([foe[0], 0.05, foe[2]], 5.6 * out(v / 0.6), 0.07 * (1 - cl(v / 0.6)), FIRE[2], 0.6 * (1 - cl(v / 0.6)));
      for (i = 0; i < 230; i++) { a = rnd(i, 12) * 6.283; u = v / (0.55 + rnd(i, 14) * 0.8); if (u > 1) continue; var ru = out(u) * (1.4 + rnd(i, 13) * 5.2) * 0.6, chip = i % 5 === 0; p = [aim[0] + Math.cos(a) * ru, aim[1] * 0.7 + (chip ? 3.6 * v - 6.5 * v * v : 0) + rnd(i, 15) * 3.4 * out(u), aim[2] + Math.sin(a) * ru * 0.8]; if (p[1] < 0.05) p[1] = 0.05; g.bit(p, chip ? 0.10 + 0.07 * rnd(i, 16) : (0.06 + 0.09 * rnd(i, 16)) * (1 - u * 0.6), chip ? g.stone(i) : FIRE[i % 4], chip ? 1 : 1 - u * u, chip ? 1 : 0); }
      g.light([aim[0], aim[1] + 0.6, aim[2] + 1.2], 12, [5.2 * fade * s, 1.75 * fade * s, 0.32 * fade * s]); g.wave = { at: aim, r: 0.62 * out(v / 0.7), k: 0.028 * (1 - cl(v / 0.6)) };
      g.tint = [0.16, 0.035, 0.01, 0.82 * Math.exp(-Math.pow(v / 0.42, 3))];
    }
  } },

  // lightning runs over the dragon, and then one bolt comes in from the sky
  'fusion-bolt': { dur: 2.5, hit: 1.25, cue: [[0, 'spark'], [0.5, 'spark'], [1.25, 'electric']], draw: function (t, g, me, foe, s) {
    var mid = [me[0], me[1] + 1.55, me[2] + 0.15], aim = [foe[0], foe[1] + 1.3, foe[2] + 0.2], T = 1.25, i, u, a, sd = Math.floor(t * 5);
    if (t < T) {
      var grow = out(t / 0.85), r;
      g.orb(2, [mid[0], mid[1], mid[2] - 0.75], 2.15 * (0.55 + 0.45 * grow), 2.0 * (0.55 + 0.45 * grow), 0.55 * grow, 2);
      for (i = 0; i < 6; i++) { a = rnd(i, sd) * 6.283; r = 1.7 + rnd(i, sd + 9) * 1.4; g.bolt([mid[0] + Math.cos(a) * 0.8, mid[1] + (rnd(i, sd + 3) - 0.2) * 1.4, mid[2] + 0.3], [me[0] + Math.cos(a) * r, 0.04, me[2] + Math.sin(a) * r * 0.7], 6, 0.34, 0.045, VOLT[1], grow, sd * 11 + i); }
      for (i = 0; i < 90; i++) { u = (t - rnd(i, 21) * 0.95) / 0.35; if (u < 0 || u > 1) continue; a = rnd(i, 22) * 6.283; var d = 0.6 + out(u) * 2.3; g.bit([mid[0] + Math.cos(a) * d, mid[1] + (rnd(i, 23) - 0.4) * 2.8 + u * 0.6, mid[2] + Math.sin(a) * d * 0.5], 0.05 + 0.05 * rnd(i, 24), VOLT[i % 3], 1 - u); }
      g.light([mid[0] + 0.4, mid[1] + 0.8, mid[2] - 0.6], 12, [0.3 * grow * s, 0.95 * grow * s, 2.9 * grow * s]); g.dim = 0.8 * grow; g.shake = 0.014 * grow; go(g, me, foe, inn((t - 0.95) / 0.3) * 0.16, inn((t - 0.95) / 0.3) * 0.27);
    } else {
      var v = t - T, fade = 1 - cl((v - 0.25) / 0.7), pop = Math.exp(-v * 8), sky = [aim[0] - 1.5, 13, aim[2] - 1.5], sk = 200, on = 1 - cl((v - 0.3) / 0.22);
      go(g, me, foe, 0.16 * (1 - out(v / 0.3)), 0.27 * (1 - out(v / 0.3)));
      g.flash = [0.015 * pop, 0.035 * pop, 0.09 * pop]; g.skyFlash = pop; g.dim = 0.82 * (1 - cl((v - 0.15) / 0.95)); g.shake = 0.17 * Math.exp(-v * 3.8) * s;
      g.bolt(sky, [aim[0], 0.05, aim[2]], 15, 0.16, 0.12 * s, VOLT[0], on, sk); g.bolt(sky, [aim[0], 0.05, aim[2]], 15, 0.16, 0.26 * s, VOLT[2], 0.55 * on, sk);
      for (i = 0; i < 6; i++) { var y = 2.5 + rnd(i, sk) * 7, from = mix([aim[0], 0, aim[2]], sky, y / 13); g.bolt(from, [from[0] + (rnd(i, sk + 4) - 0.5) * 7, Math.max(0.1, y - 1.5 - rnd(i, sk + 5) * 3.2), from[2] + (rnd(i, sk + 6) - 0.5) * 3], 7, 0.2, 0.032, VOLT[1], on, sk * 3 + i); }
      for (i = 0; i < 11; i++) { a = i / 11 * 6.283 + 0.3; var rr = (2.2 + 2.2 * rnd(i, 31)) * out(v / 0.25); g.bolt([aim[0] + Math.cos(a) * 0.4, 0.06, aim[2] + Math.sin(a) * 0.3], [aim[0] + Math.cos(a) * rr, 0.05, aim[2] + Math.sin(a) * rr], 7, 0.17, 0.045 * (1 - cl(v / 0.8)), VOLT[1], 1 - cl((v - 0.3) / 0.45), sk * 5 + i); }
      g.orb(2, [aim[0], aim[1], aim[2] - 0.6], 2.2 * s, 2.0 * s, 0.42 * (1 - cl((v - 0.35) / 0.5)), 5); g.ring([foe[0], 0.05, foe[2]], 6 * out(v / 0.55), 0.06 * (1 - cl(v / 0.55)), VOLT[2], 0.6 * (1 - cl(v / 0.55)));
      for (i = 0; i < 210; i++) { a = rnd(i, 41) * 6.283; u = v / (0.4 + rnd(i, 43) * 0.75); if (u > 1) continue; var chip = i % 5 === 0, ru = (1.5 + rnd(i, 42) * 5.5) * v * (1 - 0.35 * u), yy = 0.5 + (2.2 + rnd(i, 44) * 5.2) * v - 8.5 * v * v; if (yy < 0.05) yy = 0.05 + Math.abs(Math.sin(v * 17 + i)) * 0.22 * (1 - u); g.bit([aim[0] + Math.cos(a) * ru, yy, aim[2] + Math.sin(a) * ru * 0.8], chip ? 0.09 + 0.07 * rnd(i, 45) : 0.05 + 0.055 * rnd(i, 45), chip ? g.stone(i) : VOLT[i % 3], chip ? 1 : 1 - u * u, chip ? 1 : 0); }
      g.light([aim[0], aim[1] + 1.2, aim[2] + 1.3], 11.5, [0.35 * fade * s, 1.15 * fade * s, 3.5 * fade * s]); g.light([aim[0] - 0.8, 8, aim[2] - 0.5], 11, [0.2 * on, 0.6 * on, 1.6 * on]); g.wave = { at: aim, r: 0.62 * out(v / 0.65), k: 0.026 * (1 - cl(v / 0.55)) };
      g.tint = [0.02, 0.05, 0.22, 0.8 * Math.exp(-Math.pow(v / 0.36, 3))];
    }
  } },

  // it breathes in, and out comes a stream of violet fire
  'dragon-breath': { dur: 2.3, hit: 0.95, cue: [[0, 'gather'], [0.5, 'dragon']], draw: function (t, g, me, foe, s) {
    var m = g.mouth, aim = body(foe, 1.35, 0.3), age = t < 0.5 ? 0 : t < 0.95 ? (t - 0.5) / 0.45 : t < 1.4 ? 1 : 1 + (t - 1.4) / 0.42, on = cl((t - 0.5) / 0.15) * (1 - cl((t - 1.45) / 0.45)), v = t - 0.95, i, u, p, a;
    g.gather(m, t, 0.55, 46, 1.5, BREATH, 81); g.orb(5, m, 0.2 + 0.26 * out(t / 0.45), 0.2 + 0.26 * out(t / 0.45), cl(t / 0.1) * (1 - cl((t - 1.35) / 0.2)), 3);
    if (age > 0 && age < 2) { g.beam(8, m, mix(m, aim, 1.1), 1.2 * s, 1, age, 5); g.beam(8, m, mix(m, aim, 0.96), 0.72 * s, 0.7, age, 9); }
    for (i = 0; i < 130; i++) { u = (t - 0.5 - rnd(i, 82) * 0.9) / (0.42 + 0.2 * rnd(i, 83)); if (u < 0 || u > 1) continue; p = mix(m, aim, u * 1.05); a = rnd(i, 84) * 6.283; var w = u * (0.3 + 0.9 * rnd(i, 85)); g.bit([p[0] + Math.cos(a) * w * 0.7, p[1] + Math.sin(a) * w, p[2] + Math.cos(a + 2) * w * 0.5], 0.05 + 0.07 * rnd(i, 86), BREATH[i % 3], 1 - u * 0.7); }
    if (v > 0) {
      for (i = 0; i < 5; i++) { u = v - i * 0.07; a = i * 1.3 + 0.4; g.orb(5, [aim[0] + Math.cos(a) * 0.75, aim[1] - 0.35 + 0.5 * (i % 3) + u * 0.5, aim[2] + Math.sin(a) * 0.5 - 0.2], (0.5 + 0.75 * out(u / 0.4)) * s, (0.5 + 0.8 * out(u / 0.4)) * s, 0.85 * cl(u / 0.08) * (1 - cl((u - 0.45) / 0.45)), i * 2.3 + 1); }
      g.burst(aim, v, 130, { life: 1.1, speed: 3.4, up: 3.6, fall: 2.4, seed: 90, c: BREATH, size: 0.06, chips: 9 }); g.shake = 0.075 * s * Math.exp(-v * 2.2) * cl((1.3 - v) / 0.4); g.wave = { at: aim, r: 0.45 * out(v / 0.6), k: 0.014 * (1 - cl(v / 0.5)) };
    }
    g.dim = 0.62 * cl(t / 0.4) * (1 - cl((t - 1.55) / 0.6)); p = mix(m, aim, cl((t - 0.5) / 0.45)); g.light([p[0], p[1] + 0.3, p[2] + 1], 9.5, S.times([0.75, 0.46, 2.3], s * Math.max(on, 0.35 * cl(t / 0.3) * (1 - cl((t - 1.6) / 0.5)))));
    g.tint = v > 0 ? [0.13, 0.07, 0.5, 0.34 * (1 - cl((v - 0.5) / 0.55))] : null;
  } },

  // in, three claws, and back
  'slash': { dur: 1.5, hit: 0.6, cue: [[0.12, 'fall'], [0.44, 'slash']], draw: function (t, g, me, foe, s) {
    var k = t < 0.6 ? io((t - 0.05) / 0.42) : 1 - io((t - 0.86) / 0.42), v = t - 0.46, aim = add(foe, [-0.2, 1.35, 0.55]), i, u;
    go(g, me, foe, k * 0.62, Math.sin(Math.PI * cl((t - 0.05) / 0.42)) * 0.3);
    if (v > 0) {
      g.orb(9, aim, 1.55 * s, 1.5 * s, 1 - cl((v - 0.42) / 0.2), 0, { age: v / 0.62, hue: [1.5, 2.5, 4.6] }); g.star([aim[0], aim[1], aim[2] - 0.2], 1.5 * s, (v - 0.1) / 0.36, [1.6, 2.2, 3.6], 2);
      for (i = 0; i < 80; i++) { u = (v - 0.05 - 0.16 * rnd(i, 101)) / 0.36; if (u < 0 || u > 1) continue; var q = rnd(i, 102) * 2 - 1; g.bit([aim[0] - q * 0.75 - out(u) * (0.5 + 1.8 * rnd(i, 103)), aim[1] - q * 1.1 - out(u) * (0.2 + 1.4 * rnd(i, 104)) + 0.4, aim[2] + (rnd(i, 105) - 0.4) * 0.8], 0.04 + 0.05 * rnd(i, 106), STEEL[i % 3], 1 - u); }
      g.light([aim[0], aim[1] + 0.4, aim[2] + 0.8], 7, S.times([2.3, 2.6, 3.2], s * Math.exp(-Math.max(0, v - 0.1) * 6) * cl(v / 0.08))); g.shake = 0.1 * s * Math.exp(-Math.max(0, v - 0.14) * 7) * cl(v / 0.1); g.wave = { at: aim, r: 0.34 * out((v - 0.14) / 0.4), k: 0.013 * (1 - cl((v - 0.14) / 0.35)) * cl(v / 0.14) };
    }
    g.dim = 0.3 * cl(t / 0.25) * (1 - cl((t - 0.9) / 0.4));
  } },

  // its eyes light up, rings of thought run over, and the other one is squeezed and let go. Loose stones float meanwhile
  'extrasensory': { dur: 2.4, hit: 1.3, cue: [[0.05, 'psychic'], [0.75, 'psychic']], draw: function (t, g, me, foe, s) {
    var e = g.eyes, aim = body(foe, 1.35, 0.35), k = out(t / 0.45) * (1 - cl((t - 1.85) / 0.5)), hold = cl((t - 0.75) / 0.35) * (1 - cl((t - 1.3) / 0.3)), v = t - 1.3, i, u, a, p, r, lit = cl(t / 0.15) * (1 - cl((t - 1.25) / 0.25));
    g.bit([e[0], e[1], e[2] + 0.1], 0.13, MIND[0], lit); [[1, 0], [0, 1]].forEach(function (d) { var L = 0.42 * lit * (0.8 + 0.2 * Math.sin(t * 31)); g.line([e[0] - d[0] * L, e[1] - d[1] * L * 0.6, e[2] + 0.1], e, 0, 0.03, MIND[1], lit); g.line(e, [e[0] + d[0] * L, e[1] + d[1] * L * 0.6, e[2] + 0.1], 0.03, 0, MIND[1], lit); });
    for (i = 0; i < 3; i++) { u = (t - 0.12 - i * 0.32) / 0.6; if (u > 0 && u < 1) { p = mix(e, aim, io(u)); r = 0.28 + 0.95 * u; g.orb(6, p, r, r, 0.6 * Math.sin(Math.PI * Math.min(1, u * 1.25 + 0.1)), i, { hue: [3.2, 1.1, 3.4] }); } }
    for (i = 0; i < 2; i++) { u = (t - 0.8 - i * 0.3) / 0.5; if (u > 0 && u < 1) { r = 2.3 - 1.75 * out(u); g.orb(6, aim, r, r, 0.6 * u, i, { hue: [2.4, 0.8, 3.4] }); } }
    if (v > 0) { for (i = 0; i < 2; i++) { u = (v - i * 0.3) / 0.6; if (u > 0 && u < 1) { r = (0.5 + 2.4 * out(u)) * s; g.orb(6, aim, r, r, 1 - u, i, { hue: [3.8, 1.5, 3.6] }); } } g.star(aim, 1.5 * s, v / 0.5, [3.2, 0.9, 3.2], 1.4); g.burst(aim, v, 90, { life: 0.9, speed: 4, up: 3, fall: 2, seed: 120, c: MIND, size: 0.05 }); g.shake = 0.09 * s * Math.exp(-v * 4.5); }
    for (i = 0; i < 42; i++) {
      a = i * 2.4; r = 0.9 + 1.7 * rnd(i, 131); var rise = io((t - 0.35 - 0.3 * rnd(i, 132)) / 0.7) * (0.5 + 2.1 * rnd(i, 133)), y = 0.05 + rise + 0.06 * Math.sin(t * 5 + i) * rise; if (t < 0.35) continue;
      if (v > 0) { r += out(v / 0.7) * (1 + 2.4 * rnd(i, 134)); y = Math.max(0.05, y + 1.2 * v - 7 * v * v); } g.bit(round(foe, a + t * 0.25, r, y), 0.09 + 0.08 * rnd(i, 135), g.stone(i), 1 - cl((v - 0.75) / 0.3), 1);
    }
    g.bend = [1 - 0.17 * hold + 0.04 * hold * Math.sin(t * 13) + (v > 0 ? 0.2 * Math.exp(-v * 7) * Math.cos(v * 24) : 0), 1 + 0.12 * hold - (v > 0 ? 0.12 * Math.exp(-v * 7) * Math.cos(v * 24) : 0)];
    g.wave = v > 0 ? { at: aim, r: 0.5 * out(v / 0.6), k: 0.026 * (1 - cl(v / 0.5)) } : { at: aim, r: 0.36 - 0.24 * cl((t - 0.7) / 0.6), k: 0.012 * hold };
    g.dim = 0.62 * k; g.light([aim[0], aim[1] + 0.3, aim[2] + 1.1], 9, S.times([2.5, 0.75, 2.7], s * Math.max(hold, v > 0 ? Math.exp(-v * 3) : 0))); g.light([e[0], e[1], e[2] + 0.6], 5, S.times([1.6, 0.5, 1.7], lit)); g.tint = [0.55, 0.09, 0.5, 0.07 * Math.max(hold, v > 0 ? 1 - cl(v / 0.5) : 0)];
  } },

  // all its thoughts in its forehead, and then the forehead
  'zen-headbutt': { dur: 2.0, hit: 0.98, cue: [[0.05, 'psychic'], [0.68, 'fall'], [0.98, 'thud']], draw: function (t, g, me, foe, s) {
    var u = cl((t - 0.68) / 0.3), v = t - 0.98, back = io((v - 0.3) / 0.45), p = go(g, me, foe, v < 0 ? inn(u) * 1.0 - 0.06 * Math.sin(Math.PI * cl((t - 0.4) / 0.4)) : 1 - back, v < 0 ? Math.sin(u * Math.PI * 0.5) * 0.5 : 0.5 * (1 - out(v / 0.3)) + Math.sin(back * Math.PI) * 0.35);
    var head = [p[0] + g.eyes[0] - me[0], p[1] + g.eyes[1] - me[1] + 0.12, p[2] + g.eyes[2] - me[2] + 0.12], aim = body(foe, 1.55, 0.4), i, r, w, lit = cl(t / 0.2) * (1 - cl(v / 0.12));
    g.gather(head, t, 0.7, 60, 1.7, MIND, 140);
    for (i = 0; i < 2; i++) { w = (t - 0.05 - i * 0.3) / 0.42; if (w > 0 && w < 1) { r = 1.25 - 1.02 * out(w); g.orb(6, head, r, r, 0.85 * w, i, { hue: [3.2, 1.3, 3.8] }); } }
    g.orb(5, head, 0.44, 0.44, 0.9 * lit * cl((t - 0.35) / 0.25), 4); g.orb(6, head, 0.36, 0.36, lit * cl((t - 0.45) / 0.2), 4, { hue: [2.8, 1.1, 3.1] });
    for (i = 0; i < 40 && u > 0 && v < 0.2; i++) { w = u - rnd(i, 143) * 0.5; if (w < 0) continue; r = mix(me, foe, inn(w)); g.bit([r[0] + g.eyes[0] - me[0] + (rnd(i, 144) - 0.5) * 0.7, r[1] + 2.2 + (rnd(i, 145) - 0.5) * 0.7, r[2] + 0.2], 0.09 * (1 - (u - w)), MIND[i % 3], 1 - (u - w) * 1.6); }
    if (v > 0) {
      g.star(aim, 2.7 * s, v / 0.42, [2.9, 0.8, 3.1], 0.3); for (i = 0; i < 2; i++) { w = (v - i * 0.09) / 0.45; if (w > 0 && w < 1) g.orb(6, aim, (0.5 + 2.5 * out(w)) * s, (0.5 + 2.5 * out(w)) * s, 1 - w, i, { hue: [3.4, 1.4, 3.8] }); }
      g.burst(aim, v, 120, { life: 0.8, speed: 5, up: 3.4, fall: 3, seed: 150, c: MIND, size: 0.055, chips: 6 }); g.puff([foe[0] - 0.6, 0.35, foe[2] + 0.8], 0.9, v / 0.8, 3, 0.2); g.puff([foe[0] + 0.9, 0.3, foe[2] + 0.5], 0.75, v / 0.7, 8, 0.2);
      g.flash = S.times([0.05, 0.02, 0.055], Math.exp(-v * 9)); g.shake = 0.16 * s * Math.exp(-v * 5); g.wave = { at: aim, r: 0.5 * out(v / 0.5), k: 0.024 * (1 - cl(v / 0.45)) }; g.tint = [0.6, 0.12, 0.6, 0.6 * Math.exp(-Math.pow(v / 0.25, 2))];
    }
    g.dim = 0.5 * cl(t / 0.35) * (1 - cl((v - 0.25) / 0.6)); g.light([head[0], head[1], head[2] + 0.9], 8, S.times([2.1, 0.8, 2.5], s * Math.max(lit * cl(t / 0.5), v > 0 ? Math.exp(-v * 5) * 1.5 : 0)));
  } },

  // it charges for a second and then burns straight through the hall
  'hyper-beam': { dur: 3.3, hit: 1.5, cue: [[0, 'gather'], [0.55, 'gather'], [1.2, 'beam']], draw: function (t, g, me, foe, s) {
    var m = g.mouth, aim = body(foe, 1.35, 0.3), end = mix(m, aim, 1.06), age = t < 1.2 ? 0 : t < 1.5 ? (t - 1.2) / 0.3 : t < 2.3 ? 1 : 1 + (t - 2.3) / 0.3, grow = out(t / 1.0), on = cl((t - 1.2) / 0.1) * (1 - cl((t - 2.3) / 0.3)), v = t - 1.5, i, u, p, a, big;
    if (t < 1.2) { g.gather(m, t, 1.15, 110, 2.6, GOLD, 160); for (i = 0; i < 7; i++) { a = i * 0.9 + t * 0.7; u = (t * 2.2 + i * 0.37) % 1; p = [m[0] + Math.cos(a) * (2.4 * (1 - u) + 0.3), m[1] + Math.sin(a) * (1.9 * (1 - u) + 0.25), m[2]]; g.line(p, mix(p, m, 0.3), 0, 0.035, GOLD[1], cl(t / 0.3) * Math.sin(u * Math.PI)); } }
    g.orb(0, m, 0.16 + 0.55 * grow, 0.16 + 0.55 * grow, cl(t / 0.1) * (1 - cl((t - 2.3) / 0.25)), 6); g.orb(6, m, 0.95 - 0.5 * ((t * 2.4) % 1), 0.95 - 0.5 * ((t * 2.4) % 1), t < 1.2 ? 0.5 * cl(t / 0.4) : 0, 2, { hue: [4, 1.7, 0.6] });
    if (age > 0 && age < 2) { g.beam(7, m, end, (0.72 + 0.04 * Math.sin(t * 15)) * s, 1, age, 3); g.orb(0, m, 0.75, 0.75, on, 9); go(g, me, foe, -0.045 * on, 0); }
    if (v > 0) {
      big = (1.15 + 0.1 * Math.sin(t * 11)) * s * (1 - 0.4 * cl((v - 0.8) / 0.4)); u = 1 - cl((v - 0.75) / 0.4); g.orb(0, [aim[0], aim[1], aim[2] + 0.4], big * 1.2, big * 1.15, 0.85 * u, 12); g.orb(0, [aim[0] + 0.3, aim[1] + 0.5, aim[2] - 0.7], big * 1.9, big * 1.7, 0.7 * u, 15);
      for (i = 0; i < 210; i++) { var st = rnd(i, 171) * 0.8; u = (v - st) / (0.35 + 0.45 * rnd(i, 172)); if (u < 0 || u > 1) continue; a = rnd(i, 173) * 6.283; var d = out(u) * (1.2 + 3.4 * rnd(i, 174)), chip = i % 6 === 0; g.bit([aim[0] + Math.cos(a) * d, Math.max(0.05, aim[1] + Math.sin(a * 1.7) * d * 0.7 + (chip ? 2 * u - 4 * u * u : 0.6 * u)), aim[2] + Math.sin(a) * d * 0.6 + 0.4], chip ? 0.12 : 0.05 + 0.08 * rnd(i, 175), chip ? g.stone(i) : GOLD[i % 3], chip ? 1 : 1 - u * u, chip ? 1 : 0); }
      g.ring([foe[0], 0.05, foe[2]], 5 * out(v / 0.6), 0.07 * (1 - cl(v / 0.6)), GOLD[1], 0.6 * (1 - cl(v / 0.6))); for (i = 0; i < 6; i++) g.puff([foe[0] - 1.6 + i * 0.62, 0.45 + 0.35 * (i % 2) + v * 0.35, foe[2] + 0.5 - 0.3 * (i % 3)], 0.85 + 0.2 * (i % 2), (v - 0.6 - i * 0.05) / 1.1, i * 1.9, 0.15);
      g.flash = S.times([0.10, 0.06, 0.02], Math.exp(-v * 6)); g.wave = { at: aim, r: 0.6 * out(v / 0.7), k: 0.026 * (1 - cl(v / 0.6)) }; g.tint = [0.75, 0.24, 0.05, 0.24 * (1 - cl((v - 0.7) / 0.4))]; g.knock = 0.16 * (1 - cl((v - 0.75) / 0.4));
    }
    g.shake = 0.02 * grow * (1 - on) * cl((1.2 - t) * 9) + 0.115 * s * on * (v > 0 ? 1 : 0.4); g.dim = 0.8 * grow * (1 - cl((t - 2.35) / 0.8)); p = on ? mix(m, aim, 0.75) : m; g.light([p[0], p[1] + 0.4, p[2] + 1], 13, S.times([3.4, 1.5, 0.45], s * Math.max(0.55 * grow * (1 - cl((t - 2.3) / 0.6)), on))); if (on) g.light([m[0], m[1], m[2] + 0.7], 7, S.times([2.4, 1.1, 0.4], on));
  } },

  // everything it has, at a run
  'giga-impact': { dur: 3.0, hit: 1.5, cue: [[0, 'gather'], [0.5, 'charge'], [1.1, 'fall'], [1.5, 'boom']], draw: function (t, g, me, foe, s) {
    var u = cl((t - 1.12) / 0.38), v = t - 1.5, back = io((v - 0.6) / 0.5), k = cl(t / 0.9), p = go(g, me, foe, v < 0 ? inn(u) - 0.09 * io((t - 0.6) / 0.4) * (1 - u) : 1 - back, v < 0 ? 0.55 * u : 0.55 * (1 - out(v / 0.35)) + Math.sin(back * Math.PI) * 0.4), mid = body(p, 1.35, 0.2), aim = body(foe, 1.35, 0.45), run = v < 0 ? u : 0, i, a, r, w, q;
    var lit = k * (1 - cl(v / 0.2));
    for (i = 0; i < 130 && lit; i++) { w = (t * 1.5 + rnd(i, 180)) % 1; a = w * 9 + i % 3 * 2.094; r = 1.75 - 0.9 * w; g.bit([p[0] + Math.cos(a) * r, p[1] + 0.1 + w * 2.9, p[2] + Math.sin(a) * r * 0.75], 0.05 + 0.07 * rnd(i, 181), (i % 3 ? GOLD : MIND)[i % 2 + 1], lit * Math.sin(w * Math.PI)); }
    g.orb(5, [mid[0], mid[1] + 0.1, mid[2] - 0.7], 1.9 * (0.6 + 0.4 * k), 1.8 * (0.6 + 0.4 * k), 0.5 * lit, 2); for (i = 0; i < 3; i++) { w = (t * 1.3 + i / 3) % 1; if (t < 1.1) g.ring([me[0], 0.05, me[2]], 3.4 * (1 - w) + 0.6, 0.05 * w, GOLD[1], 0.55 * k * w); }
    if (run) { a = S.one([foe[0] - me[0], 0, foe[2] - me[2]]); g.orb(0, add(mid, S.times(a, 0.75)), 1.15 * run, 1.35 * run, 0.75 * run, 4); for (i = 0; i < 22; i++) { q = [p[0] + (rnd(i, 183) - 0.5) * 2.1, 0.3 + p[1] + rnd(i, 184) * 2.6, p[2] + (rnd(i, 185) - 0.3)]; g.line(add(q, S.times(a, -(1 + 2.6 * rnd(i, 186)) * run)), q, 0, 0.035, GOLD[i % 2], 0.8 * run); } }
    if (v > 0) {
      g.star(aim, 3.5 * s, v / 0.46, [3.8, 1.9, 0.3], 0.8); g.star([aim[0], aim[1], aim[2] - 0.5], 4.4 * s, (v - 0.04) / 0.42, [3.4, 1.2, 0.2], 2.1); r = out(v / 0.3) * 3.4;
      for (i = 0; i < 9; i++) { a = i / 9 * 6.283 + 0.2; g.bolt([foe[0] + Math.cos(a) * 0.3, 0.06, foe[2] + Math.sin(a) * 0.3], [foe[0] + Math.cos(a) * r * (0.7 + 0.5 * rnd(i, 190)), 0.05, foe[2] + Math.sin(a) * r * 0.9], 6, 0.2, 0.05 * (1 - cl(v / 1.1)), GOLD[1], 1 - cl((v - 0.5) / 0.6), 700 + i); }
      g.ring([foe[0], 0.05, foe[2]], 6.6 * out(v / 0.55), 0.1 * (1 - cl(v / 0.55)), GOLD[1], 0.7 * (1 - cl(v / 0.55))); g.burst(body(foe, 0.6, 0.3), v, 230, { life: 1.2, speed: 6.2, up: 5.4, fall: 5, seed: 191, c: GOLD, size: 0.055, chips: 2 });
      for (i = 0; i < 9; i++) { a = i / 9 * 6.283; r = 0.7 + 2.1 * out(v / 0.9); g.puff([foe[0] + Math.cos(a) * r, 0.45 + 0.25 * (i % 3) + 0.4 * v, foe[2] + Math.sin(a) * r * 0.75], 0.9 + 0.3 * (i % 2), (v - 0.04) / 1.35, i * 1.7 + 2, 0.15); }
      g.flash = S.times([0.07, 0.05, 0.02], Math.exp(-v * 6.5)); g.shake = 0.24 * s * Math.exp(-v * 3.4); g.wave = { at: aim, r: 0.7 * out(v / 0.7), k: 0.034 * (1 - cl(v / 0.6)) }; g.tint = [0.9, 0.55, 0.2, 0.7 * Math.exp(-Math.pow(v / 0.3, 2))]; g.knock = 0.3 * Math.exp(-v * 4);
    }
    g.self = [1.1, 0.7, 0.25, 0.06 * (v < 0 ? k * k : 1 - cl(v / 0.3))]; g.dim = 0.72 * k * (1 - cl((v - 0.35) / 0.8)); if (v < 0) g.shake = 0.02 * k; g.light(v < 0 ? [mid[0], mid[1], mid[2] + 1] : [aim[0], aim[1] + 0.4, aim[2] + 1.2], 12, S.times([3.6, 2.2, 0.8], s * (v < 0 ? 0.75 * k : 0.85 * Math.exp(-v * 2.4))));
  } },

  // a wall of light between the two. Blue stops claws and foreheads, gold stops fire and thoughts
  'reflect': { dur: 1.7, hit: 0.75, wall: 4, cue: [[0.05, 'screen']], draw: wall },
  'light-screen': { dur: 1.7, hit: 0.75, wall: 3, cue: [[0.05, 'screen']], draw: wall },

  // when no other move is left
  'struggle': { dur: 1.4, hit: 0.55, cue: [[0.2, 'fall'], [0.55, 'thud']], draw: function (t, g, me, foe, s) {
    var v = t - 0.55, aim = body(foe, 1.3, 0.5); go(g, me, foe, v < 0 ? inn(t / 0.55) * 0.9 : 0.9 * (1 - io((v - 0.2) / 0.45)), Math.sin(cl(t / 0.55) * Math.PI) * 0.4);
    if (v > 0) { g.star(aim, 1.7 * s, v / 0.45, [2.4, 2.4, 2.6], 1); g.burst(aim, v, 60, { life: 0.7, speed: 4, up: 2.6, fall: 3, seed: 200, c: STEEL, chips: 4 }); g.puff([foe[0], 0.35, foe[2] + 0.8], 0.95, v / 0.75, 5, 0); g.shake = 0.11 * Math.exp(-v * 6); g.light([aim[0], aim[1], aim[2] + 0.8], 7, S.times([2, 2, 2.2], Math.exp(-v * 7))); }
  } }
};

function wall(t, g, me, foe) {
  var gold = this.wall === 3, c = gold ? GOLD : VOLT, d = S.one([foe[0] - me[0], 0, foe[2] - me[2]]), a = cl(t / 0.16) * (1 - cl((t - 1.25) / 0.4)), i, w = 1.7 * out(t / 0.4), at = [me[0] + d[0] * 1.45, me[1] + 1.55, me[2] + d[2] * 1.45], side = [d[2], 0, -d[0]];
  if (side[0] < 0) side = S.times(side, -1); side = S.one(add(S.times(side, 0.6), S.times(g.cam.right, 0.4))); g.orb(this.wall, at, w, 1.6, 0.95 * a, 1, { right: side, up: [0, 1, 0] });
  var y = at[1] - 1.6 + 3.2 * cl((t - 0.3) / 0.55), L = add(at, S.times(side, -w)), R = add(at, S.times(side, w)); if (t > 0.3 && t < 0.85) g.line([L[0], y, L[2]], [R[0], y, R[2]], 0.045, 0.045, c[0], a);
  for (i = 0; i < 60; i++) { var u = (t - 0.1 - rnd(i, 210) * 0.8) / 0.45; if (u < 0 || u > 1) continue; var q = add(at, S.times(side, (rnd(i, 211) * 2 - 1) * w)); g.bit([q[0], at[1] - 1.6 + rnd(i, 212) * 3.2 + u * 0.4, q[2] + 0.05], 0.04 + 0.06 * rnd(i, 213), c[i % 3], Math.sin(u * Math.PI)); }
  g.light([at[0], at[1], at[2] + 0.8], 8, S.times(gold ? [2.3, 1.6, 0.5] : [0.45, 1.3, 3], a)); g.dim = 0.42 * a;
}
// the same wall for a moment, when it takes half of a hit
function block(t, g, me, foe, kind) { if (t < 0 || t > 0.6) return; var d = S.one([me[0] - foe[0], 0, me[2] - foe[2]]), a = 1 - t / 0.6; g.orb(kind === 'reflect' ? 4 : 3, [foe[0] + d[0] * 1.2, foe[1] + 1.5, foe[2] + d[2] * 1.2], 1.5, 1.5, 0.8 * a, 3, { stand: true }); }

root.PB.moves = { FX: FX, block: block, MIND: MIND, GOLD: GOLD, BREATH: BREATH };
})(window);
