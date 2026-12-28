/* pokemon-battle.js — the last battle of Pokémon Black and White, against N in the throne room of his castle. By day you
   have Reshiram, at night Zekrom. `pokemon` in the terminal and "Battle N" in the search start it.
   pb/engine.js has the rules, pb/stage.js the hall and everything that moves in it, and pb/audio.js the sound. This file has
   what lies over the hall, which is the boxes with HP, the messages and the menu. */
(function () {
'use strict';

var D = PB.data, E = PB.engine, A = PB.audio, say = Site.say, NS = 'http://www.w3.org/2000/svg';
var run = null, ui = {}, before = null, seen = {}, sharp = { res: 1, n: 0, sum: 0 };      // seen has the hints that somebody read already
var COLOR = { fire: ['#d94f1e', '#fff'], electric: ['#f0be2a', '#1a1400'], dragon: ['#5b45d6', '#fff'], psychic: ['#cf3b74', '#fff'], normal: ['#76776f', '#fff'], potion: ['#1c8a4b', '#fff'], ball: ['#c9302c', '#fff'], atk: ['#d94f1e', '#fff'], spa: ['#5b45d6', '#fff'], spe: ['#2173c4', '#fff'], crit: ['#cf3b74', '#fff'] };

/* ── The drawings on the buttons, 12 pixels wide ── */
var GLYPH = {
  fire: ['.....#......', '.....##.....', '....###.....', '....####..#.', '.#..#####.#.', '.##.#######.', '.##########.', '.####.#####.', '.###...####.', '.###....###.', '..###..###..', '...######...'],
  electric: ['......####..', '.....####...', '....####....', '...####.....', '..########..', '......###...', '.....###....', '....###.....', '...###......', '..###.......', '..##........', '..#.........'],
  dragon: ['#.........#.', '##..###..##.', '.##.###.##..', '.#########..', '..#.###.#...', '..#######...', '...#####.##.', '...#####..##', '....###...##', '..#.###.###.', '..#######...', '....###.....'],
  psychic: ['...######...', '..##....##..', '.##......##.', '##..####..##', '#..##..##..#', '#..#.##.#..#', '#..#.##.##.#', '#..##....#.#', '##..######.#', '.##......##.', '..##....##..', '...######...'],
  normal: ['...######...', '..########..', '.###....###.', '###......###', '##........##', '##........##', '##........##', '##........##', '###......###', '.###....###.', '..########..', '...######...'],
  potion: ['....#####...', '...######.#.', '...######...', '....##....#.', '...####.....', '..######....', '.########...', '.###..###...', '.##....##...', '.###..###...', '.########...', '..######....'],
  atk: ['.........###', '........####', '.......####.', '......####..', '.#...####...', '.##.####....', '..#####.....', '..####......', '.######.....', '###..##.....', '##..........', '............'],
  spa: ['.....##.....', '.....##.....', '....####....', '....####....', '..########..', '############', '############', '..########..', '....####....', '....####....', '.....##.....', '.....##.....'],
  spe: ['............', '.##...##....', '.###..###...', '..###..###..', '...###..###.', '....###..###', '....###..###', '...###..###.', '..###..###..', '.###..###...', '.##...##....', '............'],
  crit: ['.....##.....', '...######...', '..##.##.##..', '.##......##.', '.#........#.', '###..##..###', '###..##..###', '.#........#.', '.##......##.', '..##.##.##..', '...######...', '.....##.....'],
  ball: ['...######...', '..########..', '.##########.', '############', '####....####', '.....##.....', '#....##....#', '##........##', '##........##', '.##......##.', '..##....##..', '...######...'],
  sound: ['............', '.....#...#..', '....##....#.', '...###.#..#.', '.#####..#..#', '.#####..#..#', '.#####..#..#', '.#####..#..#', '...###.#..#.', '....##....#.', '.....#...#..', '............'],
  mute: ['............', '.....#......', '....##......', '...###.#...#', '.#####..#.#.', '.#####...#..', '.#####...#..', '.#####..#.#.', '...###.#...#', '....##......', '.....#......', '............'],
  close: ['............', '.##......##.', '.###....###.', '..###..###..', '...######...', '....####....', '....####....', '...######...', '..###..###..', '.###....###.', '.##......##.', '............']
};
function glyph(name, into) {
  var s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'), d = '';
  GLYPH[name].forEach(function (row, y) { row.replace(/#+/g, function (dots, x) { d += 'M' + x + ' ' + y + 'h' + dots.length + 'v1h-' + dots.length + 'z'; }); });
  s.setAttribute('viewBox', '0 0 12 12'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('shape-rendering', 'crispEdges'); p.setAttribute('d', d); s.appendChild(p); into.appendChild(s);
}
function el(tag, cls, into, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (into) into.appendChild(e); return e; }
function button(cls, into, text, press, key) { var b = el('button', cls, into, text); b.type = 'button'; if (key) b.setAttribute('aria-keyshortcuts', key); b.addEventListener('click', press); return b; }
function block(kind, into) { var b = el('span', 'pb-type', into); b.style.background = COLOR[kind][0]; b.style.color = COLOR[kind][1]; glyph(kind, b); }

/* ── Who and what, in words ── */
function name(side) { return run.b[side].mon.name; }
function who(side) { return side === 'opp' ? say('N’s {name}', { name: name('opp') }) : name('player'); }
function move(id) { return say(D.MOVES[id].name); }
function list(words) { return words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' ' + say('and') + ' ' + words[words.length - 1]; }
function mine(cat) { return run.b.player.mon.moves.filter(function (m) { return D.MOVES[m.id].cat === cat; }).map(function (m) { return move(m.id); }); }
/* a message of the rules has a side or a move in its gaps, and here they get their names */
function named(put) {
  var out = {}, k, v; for (k in put) { v = put[k]; if (v === undefined) continue; if (k === 'who') { out.who = who(v); out.name = name(v); } else out[k] = k === 'name' ? name(v) : k === 'move' || k === 'after' ? move(v) : k === 'item' ? say(D.ITEMS[v].name) : Site.num(v); }
  return out;
}
/* what a message means, for somebody who has never seen it. Each of these is only there the first time */
var TIP = {
  super: function () { return say('Dragon moves do double damage to dragons.'); },
  fire: function (p) { return say('{name} only takes half the damage from fire.', p); },
  electric: function (p) { return say('{name} only takes half the damage from electricity.', p); },
  crit: function () { return say('A lucky hit that does double damage.'); },
  par: function () { return say('It’s slower now, and one time in four it loses its turn.'); },
  recharge: function () { return say('An attack that strong costs the next turn.'); },
  flinch: function () { return say('Some attacks scare a dragon out of its turn.'); },
  boost: function (p) { return say('It came right after {after}, so it’s twice as strong.', p); },
  reflect: function () { return wall('physical'); }, lightscreen: function () { return wall('special'); },
  pumped: function () { return say('Critical hits do double damage, and now they come more often.'); }
};
function wall(cat) { var m = mine(cat), p = { moves: list(m) }; return m.length > 1 ? say('For 5 turns, {moves} do half the damage.', p) : say('For 5 turns, {moves} does half the damage.', p); }
function about(id) {
  var i = D.ITEMS[id], m = i.about ? null : mine(i.stat === 'atk' ? 'physical' : 'special'); if (!m) return say(i.about, { name: name('player') });
  return m.length > 1 ? say('{moves} do 50% more damage.', { moves: list(m) }) : say('{moves} does 50% more damage.', { moves: list(m) });
}

/* ── The window ── */
function box(side) {
  var me = side === 'player', m = run.b[side].mon, b = el('div', 'pb-box is-out ' + (me ? 'pb-me' : 'pb-foe'), ui.win), top = el('div', 'pb-who', b), hp, u = { box: b, max: m.maxHP };
  el('span', 'pb-name', top, say(me ? 'Your {name}' : 'N’s {name}', { name: m.name })); u.level = el('span', 'pb-lv', top, say('Lv. {n}', { n: m.level }));
  hp = el('div', 'pb-hp', b); el('span', 'pb-lv', hp, say('HP')); u.bar = el('span', 'pb-bar', hp); u.fill = el('i', '', u.bar);
  u.bar.setAttribute('role', 'meter'); u.bar.setAttribute('aria-valuemin', 0); u.bar.setAttribute('aria-valuemax', 100); u.bar.setAttribute('aria-label', say('HP of {name}', { name: who(side) }));
  u.short = el('span', 'pb-num' + (me ? ' pb-tiny' : ''), hp); if (me) { u.long = el('p', 'pb-num pb-count', b); u.exp = el('i', '', el('div', 'pb-exp', b)); } else u.state = el('p', 'pb-state', b);
  ui[side] = u; bar(side, m.hp); if (me) exp(share(m.exp, m.level));
}
function bar(side, hp) {
  var u = ui[side], v = hp / u.max, n = Math.round(hp); u.fill.style.transform = 'scaleX(' + v + ')'; u.fill.className = v <= 0.2 ? 'low' : v <= 0.5 ? 'half' : '';
  u.bar.setAttribute('aria-valuenow', Math.ceil(v * 100)); u.short.textContent = u.long ? n : Site.pct(Math.ceil(v * 100)); if (u.long) u.long.textContent = n + ' / ' + u.max;
}
function share(points, level) { var a = E.expAt(level); return (points - a) / (E.expAt(level + 1) - a); }
function exp(v) { ui.player.exp.style.transform = 'scaleX(' + Math.max(0, Math.min(1, v)) + ')'; }
/* what's wrong with N's dragon and what it hides behind */
function condition() {
  var o = run.b.opp, s = o.mon.status === 'par' ? [say('Paralysed')] : [];
  [['reflect', 'reflect'], ['lightscreen', 'light-screen']].forEach(function (w) { var n = o.screens[w[0]]; if (n) s.push(Site.many(n, '{wall}, 1 more turn', '{wall}, {n} more turns', { wall: move(w[1]) })); });
  ui.opp.state.textContent = s.join('. ');
}
function build() {
  ui.hall = el('canvas', 'pb-hall', ui.win); box('opp'); box('player');
  ui.say = el('div', 'pb-say', ui.win); ui.text = el('p', 'pb-text', ui.say); ui.hint = el('p', 'pb-hint', ui.say); ui.hint.id = 'pb-hint';
  ui.acts = el('div', 'pb-acts', ui.win); ui.list = el('div', 'pb-list', ui.acts); ui.side = el('div', 'pb-side', ui.acts);
  var t = el('div', 'pb-tools', ui.win); ui.skip = button('pb-tool pb-skip', t, say('Skip'), skip); ui.skip.hidden = true;
  ui.sound = button('pb-tool', t, null, sound, 'm'); ui.sound.setAttribute('aria-label', say('Sound')); paintSound(); ui.close = button('pb-tool', t, null, close, 'Escape'); ui.close.setAttribute('aria-label', say('Close the battle')); glyph('close', ui.close);
  ui.live = el('p', 'pb-live', ui.win); ui.live.setAttribute('role', 'status'); hall();
}
function hall() { ui.hall.setAttribute('aria-hidden', 'true'); ui.hall.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (run && ui.hall === e.target && !run.flat) plain(run).then(function () { fit(true); }).catch(broken); }); }
function sound() { A.mute(!A.muted()); paintSound(); A.play('pick'); }
function paintSound() { ui.sound.textContent = ''; glyph(A.muted() ? 'mute' : 'sound', ui.sound); ui.sound.setAttribute('aria-pressed', !A.muted()); }

/* ── Saying something. The menu gets out of the way, and it goes on by itself ── */
function state(s) {
  if (run.state === s) return; run.state = ui.win.dataset.state = s; ui.win.classList.toggle('at-once', !Site.moves());
  if (s === 'say' && ui.acts.contains(document.activeElement)) ui.win.focus({ preventScroll: true }); ui.acts.inert = s === 'say'; if (run.st) room();
}
function tell(text, tip) { state('say'); run.fast = false; ui.text.textContent = text; ui.hint.textContent = tip || ''; ui.win.classList.toggle('has-tip', !!tip); ui.live.textContent = text + (tip ? ' ' + tip : ''); }
function read(text, tip) { return run.st.wait(0.5 + text.length * 0.026 + (tip ? 0.4 + tip.length * 0.042 : 0)); }

/* ── The menu ── */
function ask(text, small, more) { ui.text.textContent = text; ui.hint.textContent = run.hint = small; if (more) el('span', 'pb-more', ui.hint, ' ' + more); ui.live.textContent = text + ' ' + ui.hint.textContent; }
/* the sentence about a button is there while it's pointed at, or reached with the keyboard */
function explain(b, text) {
  function show(s) { if (run && run.state !== 'say') ui.hint.textContent = s; } function back() { if (run) show(run.hint); }
  b.setAttribute('aria-describedby', 'pb-hint'); b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') show(text); }); b.addEventListener('pointerleave', back);
  b.addEventListener('focus', function () { if (b.matches(':focus-visible')) show(text); }); b.addEventListener('blur', back);
}
function choice(kind, title, small, right, press, key) {
  var b = button('pb-move', ui.list, null, function () { A.play('pick'); press(); }, String(key)), t; block(kind, b); t = el('span', 'pb-words', b); el('b', '', t, title); el('small', '', t, small); if (right) el('span', 'pb-pp', b, right); return b;
}
function clear(view) { ui.win.classList.remove('has-tip'); ui.list.textContent = ui.side.textContent = ''; ui.list.className = 'pb-list pb-' + view; }
function menu(view, from) {
  var b = run.b, m = b.player.mon, all = E.allOutOfPP(m), to; view = view || 'moves'; if (run.state === 'say') run.since = performance.now(); state(view); clear(view); run.fled = false;
  if (view === 'moves') {
    ask(say('What will {name} do?', { name: m.name }), all ? say('No PP left, so {name} can only struggle.', { name: m.name }) : say(run.touch ? 'Tap a move.' : 'Pick a move, or press 1 to 4.'));
    if (all) choice('normal', move('struggle'), say('It hurts {name} too', { name: m.name }), '', function () { turn({ type: 'move', slot: 'struggle' }); }, 1);
    else m.moves.forEach(function (v, i) {
      var d = D.MOVES[v.id], l = v.pp ? E.label(b, v.id) : 'No PP left', c = choice(d.type, move(v.id), say(l), say('PP {n}', { n: v.pp + '/' + v.maxPP }), function () { run.slot = i; turn({ type: 'move', slot: i }); }, i + 1);
      c.disabled = !v.pp; if (l === 'Super effective') c.classList.add('is-good'); explain(c, say(d.about) + (E.halved(b, v.id) ? ' ' + say('{wall} takes half of the damage away.', { wall: move(d.cat === 'physical' ? 'reflect' : 'light-screen') }) : ''));
    });
  } else if (view === 'bag') {
    ask(say('Which item?'), say('Using one takes your turn.'));
    Object.keys(D.ITEMS).forEach(function (id, i) {
      var d = D.ITEMS[id], n = b.bag[id], fine = E.itemUsable(b, id), c = choice(d.icon, say(d.name), say(!n ? 'None left' : fine ? d.short : 'HP is full'), '×' + n, function () { turn({ type: 'item', id: id }); }, i + 1); c.disabled = !fine; explain(c, about(id));
    });
  } else stats();
  [['bag', 'Bag', 'b'], ['mon', 'Pokémon', 'p']].forEach(function (s) { var on = view === s[0]; button('pb-act', ui.side, say(on ? 'Back' : s[1]), function () { A.play(on ? 'back' : 'pick'); menu(on ? 'moves' : s[0], s[0]); }, s[2]).dataset.act = s[0]; });
  button('pb-act', ui.side, say('Run'), flee, 'r').dataset.act = 'run';
  // the keyboard goes on where it was
  to = Site.moves() || run.touch ? null : from ? (view === 'moves' ? null : ui.list.querySelector('button:enabled')) || ui.side.querySelector('[data-act="' + from + '"]') : run.by === 'Enter' ? ui.list.children[run.slot] : null;
  (to && !to.disabled ? to : ui.win).focus({ preventScroll: true }); if (m.hp / m.maxHP <= 0.2 && !from) A.alarm();
}
/* your dragon next to N's. Every bar has the same scale, and a mark where his is */
function stats() {
  var me = run.b.player.mon, o = run.b.opp.mon, keys = Object.keys(D.STATS), n = me.nature, top = 0;
  function now(m, k) { return k === 'hp' ? m.maxHP : Math.floor(m.stats[k] * (m.stages[k] > 0 ? (2 + m.stages[k]) / 2 : 1)); }
  keys.forEach(function (k) { top = Math.max(top, now(me, k), now(o, k)); });
  ask(say('Your {name}', { name: me.name }), say('The marks show N’s {name}.', { name: o.name }), n[1] ? say('Its nature is {nature}, so 10% more {up} and 10% less {down}.', { nature: say(n[0]), up: say(D.STATS[n[1]]), down: say(D.STATS[n[2]]) }) : say('Its nature is {nature}, which changes nothing.', { nature: say(n[0]) }));
  keys.forEach(function (k) { var r = el('div', 'pb-stat', ui.list), b; el('span', '', r, say(D.STATS[k])); el('b', '', r, now(me, k)); b = el('div', 'pb-line', r); el('i', '', b).style.transform = 'scaleX(' + now(me, k) / top + ')'; el('u', '', b).style.left = now(o, k) / top * 100 + '%'; });
}
/* in the game nobody runs from this one. Here you may, if you insist */
function flee() { if (run.fled) return close(); run.fled = true; A.play('no'); ask(say('There’s no running from this battle!'), say(run.touch ? 'Tap Run again to leave anyway.' : 'Press Run again to leave anyway.')); }

/* ── A turn, one thing after the other ── */
function tween(s, draw) { var st = run.st, t = st.now(); run.tweens.push(function () { var k = Math.min(1, (st.now() - t) / s); draw(k); return k < 1; }); return st.wait(s); }
function drain(e) { return tween(0.3 + 0.8 * Math.abs(e.to - e.from) / ui[e.side].max, function (k) { bar(e.side, e.from + (e.to - e.from) * k); }); }
function away(on) { ui.win.classList.toggle('is-busy', on); }
async function turn(action) {
  var b = run.b, st = run.st, all, i, e, text, tip, next, a, tail = null; if (run.state === 'say') return; A.calm(); all = E.runTurn(b, action);
  for (i = 0; i < all.length; i++) {
    e = all[i]; next = all[i + 1] && all[i + 1].t === 'pp' ? all[i + 2] : all[i + 1]; next = next ? next.t : '';
    if (tail && (e.t === 'msg' || e.t === 'faint')) { await tail; tail = null; }
    if (e.t === 'msg') {
      text = say(e.text, named(e.put)); tip = e.tip === 'thief' ? say('Don’t be a thief!') : e.tip && !seen[e.tip] ? TIP[e.tip](named(e.put)) : ''; if (e.tip) seen[e.tip] = true;
      tell(text, tip); await (next === 'move' && !tip || next === 'item' ? st.wait(0.45) : read(text, tip));
    } else if (e.t === 'move') {
      if (D.MOVES[e.move].cat === 'status') { await st.attack(e.move, e.side, {}).done; continue; }
      away(true); await st.wait(0.1); a = st.attack(e.move, e.side, { s: e.boost ? 1.4 : e.crit ? 1.2 : 1, wall: e.wall }); tail = a.done; await a.hit; A.play('hit', e.eff); await st.wait(0.75); away(false); await st.wait(0.2);
    } else if (e.t === 'hp') { if (e.heal) { A.play('heal'); st.heal(e.side); await st.wait(0.35); } await drain(e); }
    else if (e.t === 'miss') await st.dodge(e.side);
    else if (e.t === 'flinch') st.wince(e.side);
    else if (e.t === 'status' || e.t === 'statusAnim') { condition(); if (e.status) { A.play('stun'); await st.stun(e.side); } }
    else if (e.t === 'screen') condition();
    else if (e.t === 'stat') { A.play('rise'); await st.rise(e.side, e.stat); }
    else if (e.t === 'ball') { tell(say('You threw a Poké Ball!')); await st.wait(0.3); A.play('throw'); tail = st.steal(); await st.wait(0.5); A.play('block'); await st.wait(0.7); tail = null; }
    else if (e.t === 'faint') { if (e.side === 'opp') A.fade(1.6); A.cry(b[e.side].mon.key, true); A.play('faint'); ui[e.side].box.classList.add('is-out'); await st.faint(e.side); }
    else if (e.t === 'exp') { run.st.cut('all', 0.6); await gain(e); }
  }
  if (tail) await tail; condition(); if (b.over) finish(); else menu();
}
/* the blue line fills up, and starts again when there's a new level */
async function gain(e) {
  var l, v = share(e.from, e.fromLevel), z, me = run.b.player.mon; A.play('exp');
  function fill(a, b) { return tween(0.95 * Math.max(0.3, b - a), function (k) { exp(a + (b - a) * k); }); }
  for (l = e.fromLevel; l <= e.toLevel; l++) { z = l === e.toLevel ? share(e.to, l) : 1; await fill(v, z); v = 0; if (l < e.toLevel) { exp(0); ui.player.level.textContent = say('Lv. {n}', { n: l + 1 }); ui.player.max = me.maxHP; bar('player', me.hp); A.play('level'); } }
}
function finish() {
  var b = run.b, won = b.result === 'win', night = run.night, o = b.opp.mon; away(true); run.st.bow(won); A.fade(1.2); A.play(won ? 'won' : 'lost'); run.since = performance.now(); state('end'); clear('end');
  ask(say(won ? 'You beat N!' : 'N won this time.'), won ? Site.many(b.turn, 'In one turn, with {hp} HP left.', 'In {n} turns, with {hp} HP left.', { hp: b.player.mon.hp }) : say('His {name} had {hp} of its HP left.', { name: o.name, hp: Site.pct(Math.ceil(o.hp / o.maxHP * 100)) }));
  button('pb-act', ui.list, say('Battle again'), function () { fight(night); }, '1'); button('pb-act', ui.list, say('Play as {name}', { name: o.name }), function () { fight(!night); }, '2'); button('pb-act', ui.list, say('Close'), close, '3');
  (Site.moves() || run.touch ? ui.win : ui.list.firstChild).focus({ preventScroll: true });
}

/* ── The opening ── */
var KIND = { zekrom: 'It’s an electric dragon.', reshiram: 'It’s a fire dragon.' };
function opening() {
  var t = run.st.intro(), foe = run.b.opp.mon, me = run.b.player.mon; tell(say('N wants to battle!'), say(run.night ? 'The last battle of Pokémon White' : 'The last battle of Pokémon Black')); run.intro = true; ui.skip.hidden = false;
  function out(m, side, text, at, opens, cries) { at.then(function () { tell(say(text, { name: m.name }), say(KIND[m.key])); A.play('throw'); }); opens.then(function () { A.play('open'); }); cries.then(function () { A.cry(m.key); show(side); }); }
  out(foe, 'opp', 'N sent out {name}!', t.foe, t.foeOut, t.foeCry); out(me, 'player', 'Go, {name}!', t.me, t.meOut, t.meCry); t.done.then(ready);
}
function show(side) { ui[side].box.classList.remove('is-out'); }
function skip() { if (!run || !run.intro) return; run.by = ''; run.st.skip(); ready(); }
function ready() { run.intro = false; if (ui.skip === document.activeElement) ui.win.focus({ preventScroll: true }); ui.skip.hidden = true; show('opp'); show('player'); menu(); }

/* ── The picture ── */
function fit(now) {
  if (!run || !run.st) return; var w = ui.hall.clientWidth, h = ui.hall.clientHeight; if (!w || !h) return;
  run.st.size(w, h, Math.min(window.devicePixelRatio || 1, run.flat ? 1.5 : 2, Math.sqrt(2.1e6 / (w * h))) * sharp.res); room(now); if (run.raf) run.st.draw();          // a canvas with a new size is empty until it's drawn
}
/* the dragons have to be where nothing lies over the hall. N's stands at almost three quarters of its height, and over your box */
function room(now) {
  var s = getComputedStyle(ui.say), low = run.state === 'say' ? parseFloat(s.getPropertyValue('--fall')) * parseFloat(s.getPropertyValue('--x')) : 0;
  run.st.space({ l: 0, t: 0, r: ui.hall.clientWidth, b: Math.min(ui.hall.clientHeight, ui.say.offsetTop + low + 4, run.state === 'end' ? 1e9 : ui.player.box.offsetTop / 0.735) }, now);
}
function frame(now) {
  run.raf = requestAnimationFrame(frame); var gap = now - run.last; if (gap < 12) return; run.last = now;
  run.st.step(Math.min(0.05, gap / 1000) * (run.fast ? 4 : 1)); run.tweens = run.tweens.filter(function (f) { return f(); }); run.st.draw(); pace(gap);
}
/* a computer that can't keep up gets a smaller picture. When that doesn't help, it gets the sharp one back, and keeps it in the next battle too */
function pace(gap) {
  var q = sharp, mean; if (q.done || gap > 250) return; q.sum += gap; if (++q.n < 45) return; mean = q.sum / q.n; q.sum = q.n = 0;
  if (q.was && mean > q.was * 0.9) { q.res = q.old; q.done = true; fit(true); return; }
  q.was = 0; if (mean > 24 && q.res > 0.45) { q.was = mean; q.old = q.res; q.res *= 0.75; fit(true); }
}
/* without a graphics chip, or when it gives up in the middle, the same fight goes on in front of a still picture */
function plain(r) { var c = el('canvas', 'pb-hall'); ui.hall.replaceWith(c); ui.hall = c; hall(); r.flat = true; return r.st ? r.st.plain(c) : scene(r); }
function scene(r) {
  r.st = PB.stage.create(ui.hall, { night: r.night, calm: Site.calm.matches, me: r.b.player.mon.key, opp: r.b.opp.mon.key, path: Site.root + 'static/images/pb/', sound: A.play, flat: r.flat }); if (!r.st) return r.flat ? Promise.reject(new Error('canvas')) : plain(r);
  return r.st.ready().catch(function (e) { if (!e.chip || r.flat) throw e; return plain(r); });
}
function broken() {
  if (!run) return; var night = run.night; cancelAnimationFrame(run.raf); state('end'); clear('end'); ui.hall.hidden = true; ask(say('The castle didn’t load.'), say('Check your connection and try again.'));
  button('pb-act', ui.list, say('Try again'), function () { fight(night); }, '1'); button('pb-act', ui.list, say('Close'), close, '2');
}

/* ── From start to end ── */
function fight(night) {
  var r, me = night ? 'zekrom' : 'reshiram', opp = night ? 'reshiram' : 'zekrom'; if (run) leave(run);
  r = run = { night: night, b: E.createBattle(me, opp), st: null, state: '', flat: false, touch: matchMedia('(pointer: coarse)').matches, tweens: [], last: 0, since: 0, slot: 0, by: '', hint: '', fast: false, intro: false };
  ui.win.textContent = ''; ui.win.className = 'pb'; ui.win.dataset.theme = night ? 'dark' : 'light'; build(); tell(say('N wants to battle!')); ui.win.focus({ preventScroll: true });
  A.begin(); A.fetchCry(me); A.fetchCry(opp); setTimeout(function () { if (run === r && !r.raf && r.state === 'say') ui.hint.textContent = say('Opening the castle…'); }, 700);
  Promise.all([scene(r), document.fonts ? Promise.race([document.fonts.load('28px "Jersey 10"'), new Promise(function (go) { setTimeout(go, 1500); })]) : 0]).then(function () {
    if (run !== r) return; fit(true); r.last = performance.now(); r.raf = requestAnimationFrame(frame); opening();
  }).catch(function () { if (run === r) broken(); });
}
function leave(r) { cancelAnimationFrame(r.raf); if (r.st) r.st.free(); A.stop(); }
function start() {
  if (run) return; before = document.activeElement; ui.win = el('div', 'pb', document.body); ui.win.tabIndex = -1; ui.win.setAttribute('role', 'dialog'); ui.win.setAttribute('aria-modal', 'true'); ui.win.setAttribute('aria-label', say('Pokémon battle against N'));
  Site.lock('pokemon', true); document.addEventListener('keydown', onKey, true); document.addEventListener('keyup', onUp, true); document.addEventListener('visibilitychange', onAway); ui.win.addEventListener('pointerdown', onDown); ui.watch = new ResizeObserver(function () { fit(true); }); ui.watch.observe(ui.win);
  fight(document.documentElement.getAttribute('data-theme') === 'dark');
}
function close() {
  if (!run) return; leave(run); run = null; ui.watch.disconnect(); document.removeEventListener('keydown', onKey, true); document.removeEventListener('keyup', onUp, true); document.removeEventListener('visibilitychange', onAway); ui.win.remove(); ui = {};
  Site.lock('pokemon', false); if (before && before.isConnected) before.focus({ preventScroll: true }); before = null;
}
function onAway() { A.sleep(document.hidden); if (run) run.last = performance.now(); }

/* ── Keys and clicks ── */
function onUp(e) { e.stopPropagation(); if (e.key === ' ') e.preventDefault(); }              // some browsers press a button when the space bar comes up
function onDown(e) { A.nudge(); run.by = ''; if (e.target.closest('button')) return; if (run.intro) skip(); else if (run.state === 'say') run.fast = true; }
function buttons() { return Array.prototype.filter.call(ui.win.querySelectorAll('button:enabled'), function (b) { return !b.hidden && !b.closest('[inert]'); }); }
function onKey(e) {
  A.nudge(); e.stopPropagation(); if (e.ctrlKey || e.metaKey || e.altKey) return;
  var k = e.key, low = k.toLowerCase(), on = document.activeElement, all = buttons(), i = all.indexOf(on), from = Math.max(0, all.indexOf(ui.list.querySelector('button:enabled'))), n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code || ''), side = { b: 'bag', p: 'mon', r: 'run' }[low], c = null;
  if (k === 'Tab') { e.preventDefault(); c = all[i < 0 ? (e.shiftKey ? all.length - 1 : from) : (i + (e.shiftKey ? -1 : 1) + all.length) % all.length]; if (c) c.focus({ preventScroll: true }); }
  else if (k === 'Escape') { e.preventDefault(); if (run.state === 'bag' || run.state === 'mon') { A.play('back'); menu('moves', run.state); } else close(); }
  else if (low === 'm') { if (!e.repeat) sound(); }
  else if (/^Arrow/.test(k)) { e.preventDefault(); c = run.state === 'say' ? null : i < 0 ? all[from] : nearest(on, all, k); if (c) c.focus({ preventScroll: true }); }
  else if (k === 'Enter' || k === ' ') {
    e.preventDefault(); if (e.repeat) return;
    if (i < 0) { if (run.intro) skip(); else if (run.state === 'say') run.fast = true; }
    else if (performance.now() - run.since > 350) { run.by = 'Enter'; on.click(); }       // not when it was still meant for the last message
  }
  else if (!e.repeat && run.state !== 'say') {
    c = n ? ui.list.querySelectorAll('button')[n[1] - 1] : side ? ui.side.querySelector('[data-act="' + side + '"]') : null; if (!c) return; e.preventDefault(); run.by = k; if (c.disabled) A.play('no'); else c.click();
  }
}
/* the closest button that way, and one straight ahead before one off to the side */
function nearest(from, all, key) {
  var a = from.getBoundingClientRect(), x = a.left + a.width / 2, y = a.top + a.height / 2, up = key === 'ArrowUp' || key === 'ArrowDown', s = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1, best = null, least = 1e9;
  all.forEach(function (b) { var r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - x, dy = r.top + r.height / 2 - y, go = (up ? dy : dx) * s, d = go + Math.abs(up ? dx : dy) * 2.5; if (b !== from && go > 4 && d < least) { least = d; best = b; } });
  return best;
}

window.startPokemonBattle = start;
}());
