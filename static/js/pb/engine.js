/* pb/engine.js — the rules of a battle in Pokémon Black and White. It knows nothing about the page. Every turn gives back
   a list of what happened, and pokemon-battle.js shows it in that order. A message is a phrase with names in it, such as
   {who} for a side and {move} for a move, so that it can be put into French when it's shown. */
(function (root) {
'use strict';

var D = root.PB.data;
var MOVES = D.MOVES;

// ── Maths ────────────────────────────────────────────────────────────────
function pokeRound(x) { return (x % 1 > 0.5) ? Math.ceil(x) : Math.floor(x); }
function stageMult(n) { return n >= 0 ? (2 + n) / 2 : 2 / (2 - n); }
var CRIT_RATE = [1 / 16, 1 / 8, 1 / 4, 1 / 3, 1 / 2];

function expAt(level) { return Math.floor(5 * Math.pow(level, 3) / 4); } // Slow growth

function calcStats(base, level, ivs, nature) {
  var s = { hp: Math.floor((2 * base.hp + ivs.hp) * level / 100) + level + 10 };
  ['atk', 'def', 'spa', 'spd', 'spe'].forEach(function (k) {
    var v = Math.floor((2 * base[k] + ivs[k]) * level / 100) + 5;
    if (nature[1] === k) v = Math.floor(v * 1.1);
    if (nature[2] === k) v = Math.floor(v * 0.9);
    s[k] = v;
  });
  return s;
}

function typeEff(moveType, defTypes) {
  var row = D.TYPE_CHART[moveType] || {}, m = 1;
  defTypes.forEach(function (t) { if (row[t] !== undefined) m *= row[t]; });
  return m;
}

// ── Setup ────────────────────────────────────────────────────────────────
function makeMon(key, level, moveIds, ivs, nature) {
  var sp = D.SPECIES[key];
  var stats = calcStats(sp.base, level, ivs, nature);
  return {
    key: key, species: sp, name: sp.name, level: level, types: sp.types.slice(),
    ivs: ivs, nature: nature, stats: stats,
    hp: stats.hp, maxHP: stats.hp, status: null,
    stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, crit: 0 },
    moves: moveIds.map(function (id) { return { id: id, pp: MOVES[id].pp, maxPP: MOVES[id].pp }; }),
    recharge: false, flinch: false,
    exp: Math.floor(expAt(level) + 0.55 * (expAt(level + 1) - expAt(level))),      // it has fought before
  };
}

function createBattle(playerKey, oppKey, rng) {
  rng = rng || Math.random;
  var ivs = {};
  ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].forEach(function (k) { ivs[k] = Math.floor(rng() * 32); });
  var nature = D.NATURES[Math.floor(rng() * 25)];
  var nIV = { hp: D.N_IV, atk: D.N_IV, def: D.N_IV, spa: D.N_IV, spd: D.N_IV, spe: D.N_IV };
  var bag = {};
  Object.keys(D.ITEMS).forEach(function (k) { bag[k] = D.ITEMS[k].count; });
  return {
    rng: rng, turn: 0, over: false, result: null,
    player: { mon: makeMon(playerKey, D.PLAYER_LEVEL, D.SETS.player[playerKey], ivs, nature), screens: { reflect: 0, lightscreen: 0 } },
    opp:    { mon: makeMon(oppKey, D.N_LEVEL, D.SETS.n[oppKey], nIV, D.NATURES[0]), screens: { reflect: 0, lightscreen: 0 } },
    bag: bag,
  };
}

function other(side) { return side === 'player' ? 'opp' : 'player'; }
// `tip` is the name of a line that explains the message to somebody who sees it for the first time
function msg(text, put, tip) { return { t: 'msg', text: text, put: put || {}, tip: tip }; }

// ── Damage ───────────────────────────────────────────────────────────────
// In the order of the games: base, critical ×2, random 85 to 100, same type ×1.5, type, wall
function damage(b, atkSide, move, power, opts) {
  opts = opts || {};
  var a = b[atkSide].mon, dSide = other(atkSide), d = b[dSide].mon;
  var phys = move.cat === 'physical';
  var aKey = phys ? 'atk' : 'spa', dKey = phys ? 'def' : 'spd';
  var crit = !!opts.crit;
  var aStage = a.stages[aKey], dStage = d.stages[dKey];
  if (crit) { aStage = Math.max(0, aStage); dStage = Math.min(0, dStage); }
  var A = Math.floor(a.stats[aKey] * stageMult(aStage));
  var Dd = Math.floor(d.stats[dKey] * stageMult(dStage));
  var dmg = Math.floor(Math.floor(Math.floor(2 * a.level / 5 + 2) * power * A / Dd) / 50) + 2;
  if (crit) dmg = dmg * 2;
  var roll = opts.roll != null ? opts.roll : 85 + Math.floor(b.rng() * 16);
  dmg = Math.floor(dmg * roll / 100);
  if (a.types.indexOf(move.type) !== -1) dmg = pokeRound(dmg * 1.5);
  var eff = typeEff(move.type, d.types);
  dmg = Math.floor(dmg * eff);
  var screen = b[dSide].screens[phys ? 'reflect' : 'lightscreen'];
  var wall = screen > 0 && !crit;
  if (wall) dmg = pokeRound(dmg * 0.5);
  if (eff > 0) dmg = Math.max(1, dmg);
  return { dmg: dmg, eff: eff, crit: crit, wall: wall ? (phys ? 'reflect' : 'lightscreen') : null };
}

function effSpeed(mon) {
  var s = Math.floor(mon.stats.spe * stageMult(mon.stages.spe));
  if (mon.status === 'par') s = Math.floor(s / 4);
  return s;
}

// ── Actions ──────────────────────────────────────────────────────────────
function useMove(b, side, slot, turnLog, ev) {
  var me = b[side].mon, foeSide = other(side), foe = b[foeSide].mon;

  if (me.recharge) {
    me.recharge = false;
    ev.push(msg('{who} must recharge!', { who: side }, 'recharge'));
    return;
  }
  if (me.flinch) {
    me.flinch = false;
    ev.push({ t: 'flinch', side: side }, msg('{who} flinched and couldn’t move!', { who: side }, 'flinch'));
    return;
  }
  if (me.status === 'par' && b.rng() < 0.25) {
    ev.push({ t: 'statusAnim', side: side, status: 'par' });
    ev.push(msg('{who} is paralysed! It can’t move!', { who: side }));
    return;
  }

  var id, mslot = null;
  if (slot === 'struggle') id = 'struggle';
  else { mslot = me.moves[slot]; id = mslot.id; mslot.pp = Math.max(0, mslot.pp - 1); }
  var move = MOVES[id];
  var boost = move.effect === 'fusion' && turnLog.length > 0 && turnLog[turnLog.length - 1] === move.partner;
  ev.push(msg('{who} used {move}!', { who: side, move: id, after: move.partner }, boost ? 'boost' : null));
  if (mslot) ev.push({ t: 'pp', side: side, slot: slot, pp: mslot.pp });

  // Status moves
  if (move.cat === 'status') {
    var key = move.effect, scr = b[side].screens;
    if (scr[key] > 0) { ev.push(msg('But it failed!')); turnLog.push(id); return; }
    scr[key] = 5;
    ev.push({ t: 'move', side: side, move: id });
    ev.push({ t: 'screen', side: side, kind: key, on: true });
    ev.push(msg(key === 'reflect' ? 'Reflect raised {name}’s Defence!' : 'Light Screen raised {name}’s Special Defence!', { who: side }, key));
    turnLog.push(id);
    return;
  }

  // Accuracy (no accuracy or evasion stages exist in this battle)
  if (move.acc && b.rng() * 100 >= move.acc) {
    ev.push({ t: 'miss', side: foeSide }, msg('{who} missed!', { who: side }));
    turnLog.push(id);
    return;
  }

  var power = move.pow;
  if (boost) power *= 2;

  var stage = Math.min(4, me.stages.crit + (move.crit || 0));
  var crit = b.rng() < CRIT_RATE[stage];
  var r = damage(b, side, move, power, { crit: crit });
  var from = foe.hp;
  foe.hp = Math.max(0, foe.hp - r.dmg);

  ev.push({ t: 'move', side: side, move: id, boost: boost, eff: r.eff, crit: r.crit, wall: r.wall });
  ev.push({ t: 'hp', side: foeSide, from: from, to: foe.hp });
  if (r.crit) ev.push(msg('A critical hit!', {}, 'crit'));
  if (r.eff > 1) ev.push(msg('It’s super effective!', {}, 'super'));
  else if (r.eff < 1 && r.eff > 0) ev.push(msg('It’s not very effective…', { name: foeSide }, move.type));
  turnLog.push(id);

  if (move.effect === 'recharge') me.recharge = true;
  if (move.effect === 'struggle') {
    var recoil = Math.max(1, Math.floor(me.maxHP / 4)), mf = me.hp;
    me.hp = Math.max(0, me.hp - recoil);
    ev.push({ t: 'hp', side: side, from: mf, to: me.hp });
    ev.push(msg('{who} is hurt by the recoil!', { who: side }));
  }

  if (foe.hp > 0) {
    if (move.effect === 'para30' && !foe.status && b.rng() < 0.3) {
      foe.status = 'par';
      ev.push({ t: 'status', side: foeSide, status: 'par' });
      ev.push(msg('{who} is paralysed! It may be unable to move!', { who: foeSide }, 'par'));
    }
    var fl = move.effect === 'flinch10' ? 0.1 : move.effect === 'flinch20' ? 0.2 : 0;
    if (fl && b.rng() < fl) foe.flinch = true;
  }
}

function useItem(b, id, ev) {
  var it = D.ITEMS[id], me = b.player.mon;
  b.bag[id] = Math.max(0, b.bag[id] - 1);
  if (it.kind === 'ball') {
    ev.push({ t: 'ball' });
    ev.push(msg('N blocked the Poké Ball!', {}, 'thief'));
    return;
  }
  ev.push(msg('You used {item}!', { item: id }));
  ev.push({ t: 'item', id: id });
  if (it.kind === 'heal') {
    var from = me.hp;
    me.hp = Math.min(me.maxHP, me.hp + it.amount);
    ev.push({ t: 'hp', side: 'player', from: from, to: me.hp, heal: true });
    ev.push(msg('{name} got its HP back!', { name: 'player' }));
  } else if (it.kind === 'stat') {
    me.stages[it.stat] = Math.min(6, me.stages[it.stat] + 1);
    ev.push({ t: 'stat', side: 'player', stat: it.stat, up: true });
    ev.push(msg({ atk: '{name}’s Attack rose!', spa: '{name}’s Special Attack rose!', spe: '{name}’s Speed rose!' }[it.stat], { name: 'player' }));
  } else if (it.kind === 'crit') {
    me.stages.crit = Math.min(4, me.stages.crit + 2);
    ev.push({ t: 'stat', side: 'player', stat: 'crit', up: true });
    ev.push(msg('{name} is getting pumped!', { name: 'player' }, 'pumped'));
  }
}

// Which items would do nothing right now (the game refuses them without spending a turn).
function itemUsable(b, id) {
  var it = D.ITEMS[id], me = b.player.mon;
  if (!b.bag[id]) return false;
  if (it.kind === 'heal') return me.hp < me.maxHP;
  if (it.kind === 'stat') return me.stages[it.stat] < 6;
  if (it.kind === 'crit') return me.stages.crit < 2;
  return true;      // a ball can always be thrown. N blocks it
}

// ── N's AI ───────────────────────────────────────────────────────────────
function aiChoose(b) {
  var me = b.opp.mon, foe = b.player.mon;
  if (me.recharge) return 0;
  var usable = me.moves.map(function (m, i) { return m.pp > 0 ? i : -1; }).filter(function (i) { return i >= 0; });
  if (!usable.length) return 'struggle';

  // Expected damage per move, at an average roll and no crit
  var scored = usable.map(function (i) {
    var mv = MOVES[me.moves[i].id], score;
    if (mv.cat === 'status') {
      var up = b.opp.screens[mv.effect] > 0;
      // Put the screen up early if it blocks the side your moves hit hardest
      var guards = mv.effect === 'reflect' ? 'physical' : 'special';
      var foeUses = foe.moves.filter(function (m) { return MOVES[m.id].cat === guards && m.pp > 0; }).length;
      score = (up || me.hp < me.maxHP * 0.4 || foeUses < 2) ? -1 : 55 + b.rng() * 30;
      return { i: i, score: score };
    }
    var r = damage(b, 'opp', mv, mv.pow, { roll: 92 });
    var expected = r.dmg * (mv.acc || 100) / 100;
    score = expected / foe.hp * 100;
    if (mv.effect === 'recharge' && r.dmg < foe.hp) score *= 0.35; // Hyper Beam / Giga Impact only to finish
    if (r.dmg >= foe.hp) score += 100;
    return { i: i, score: score * (0.85 + b.rng() * 0.3) };
  });
  scored.sort(function (x, y) { return y.score - x.score; });
  return scored[0].i;
}

// ── Turn ─────────────────────────────────────────────────────────────────
// action: { type: 'move', slot } | { type: 'item', id }
function runTurn(b, action) {
  var ev = [], log = [];
  if (b.over) return ev;
  b.turn++;
  var pm = b.player.mon, om = b.opp.mon;

  var pAct = action;
  if (pm.recharge) pAct = { type: 'move', slot: 0 };
  var oSlot = aiChoose(b);

  // Items go before moves; between moves, faster first, ties random.
  var order;
  if (pAct.type === 'item') order = ['player', 'opp'];
  else {
    var ps = effSpeed(pm), os = effSpeed(om);
    order = ps > os || (ps === os && b.rng() < 0.5) ? ['player', 'opp'] : ['opp', 'player'];
  }

  for (var k = 0; k < order.length; k++) {
    var side = order[k];
    if (b[side].mon.hp <= 0) continue;
    if (side === 'player') {
      if (pAct.type === 'item') useItem(b, pAct.id, ev);
      else useMove(b, 'player', pAct.slot, log, ev);
    } else useMove(b, 'opp', oSlot, log, ev);
    if (checkFaint(b, ev)) return ev;
  }

  // End of turn: flinch never carries over; screens count down.
  pm.flinch = false; om.flinch = false;
  ['player', 'opp'].forEach(function (s) {
    ['reflect', 'lightscreen'].forEach(function (kind) {
      var sc = b[s].screens;
      if (sc[kind] > 0 && --sc[kind] === 0) {
        ev.push({ t: 'screen', side: s, kind: kind, on: false }, msg('{move} wore off!', { move: kind === 'reflect' ? 'reflect' : 'light-screen' }));
      }
    });
  });
  return ev;
}

function checkFaint(b, ev) {
  var pm = b.player.mon, om = b.opp.mon;
  if (om.hp <= 0) {
    ev.push({ t: 'faint', side: 'opp' });
    ev.push(msg('{who} fainted!', { who: 'opp' }));
    b.over = true; b.result = 'win';
    if (pm.hp <= 0) { ev.push({ t: 'faint', side: 'player' }); return true; }
    var gain = expGain(om, pm), from = pm.exp, fromLv = pm.level;
    pm.exp += gain;
    while (pm.level < 100 && pm.exp >= expAt(pm.level + 1)) pm.level++;
    ev.push(msg('{name} gained {n} experience points!', { name: 'player', n: gain }));
    ev.push({ t: 'exp', from: from, to: pm.exp, fromLevel: fromLv, toLevel: pm.level });
    if (pm.level > fromLv) {
      pm.stats = calcStats(pm.species.base, pm.level, pm.ivs, pm.nature);
      pm.hp += pm.stats.hp - pm.maxHP; pm.maxHP = pm.stats.hp;
      ev.push(msg('{name} grew to level {n}!', { name: 'player', n: pm.level }));
    }
    return true;
  }
  if (pm.hp <= 0) {
    ev.push({ t: 'faint', side: 'player' });
    ev.push(msg('{who} fainted!', { who: 'player' }));
    b.over = true; b.result = 'lose';
    return true;
  }
  return false;
}

// Gen 5 scaled formula: trainer battle ×1.5, levels weigh in.
function expGain(fainted, winner) {
  var a = 1.5, base = fainted.species.baseExp, L = fainted.level, Lp = winner.level;
  var v = (a * base * L / 5) * Math.pow(2 * L + 10, 2.5) / Math.pow(L + Lp + 10, 2.5);
  return Math.floor(v) + 1;
}

// what a move of yours does to N's dragon, in words, and whether a wall takes half of it away
function halved(b, id) { return b.opp.screens[MOVES[id].cat === 'physical' ? 'reflect' : 'lightscreen'] > 0; }
function label(b, id) {
  var e = typeEff(MOVES[id].type, b.opp.mon.types);
  return e > 1 ? 'Super effective' : e < 1 ? 'Not very effective' : halved(b, id) ? 'Half damage' : 'Normal damage';
}

function allOutOfPP(mon) { return mon.moves.every(function (m) { return m.pp <= 0; }); }

root.PB.engine = {
  createBattle: createBattle, runTurn: runTurn, itemUsable: itemUsable, allOutOfPP: allOutOfPP,
  calcStats: calcStats, damage: damage, typeEff: typeEff, expAt: expAt, expGain: expGain,
  aiChoose: aiChoose, halved: halved, label: label,
};
})(typeof window !== 'undefined' ? window : globalThis);
