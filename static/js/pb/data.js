/* pb/data.js — the two dragons, their moves and what's in the bag, as they are in Pokémon Black and White.
   Stats and moves: PokeAPI. What N's dragon knows at level 52: Serebii's page on N's Castle. */
(function (root) {
'use strict';

var SPECIES = {
  reshiram: { name: 'Reshiram', types: ['dragon', 'fire'], base: { hp: 100, atk: 120, def: 100, spa: 150, spd: 120, spe: 90 }, baseExp: 306 },
  zekrom: { name: 'Zekrom', types: ['dragon', 'electric'], base: { hp: 100, atk: 150, def: 120, spa: 120, spd: 100, spe: 90 }, baseExp: 306 }
};

// `about` is what somebody who never played reads when they point at a move of theirs
var MOVES = {
  'fusion-flare':  { name: 'Fusion Flare',  type: 'fire',     cat: 'special',  pow: 100, acc: 100, pp: 5,  effect: 'fusion', partner: 'fusion-bolt', about: 'A giant ball of fire. Right after Fusion Bolt it’s twice as strong.' },
  'fusion-bolt':   { name: 'Fusion Bolt',   type: 'electric', cat: 'physical', pow: 100, acc: 100, pp: 5,  effect: 'fusion', partner: 'fusion-flare', about: 'A bolt out of the sky. Right after Fusion Flare it’s twice as strong.' },
  'dragon-breath': { name: 'Dragon Breath', type: 'dragon',   cat: 'special',  pow: 60,  acc: 100, pp: 20, effect: 'para30', about: 'A stream of violet fire. It can paralyse.' },
  'slash':         { name: 'Slash',         type: 'normal',   cat: 'physical', pow: 70,  acc: 100, pp: 20, crit: 1, about: 'Three sharp claws. They often land a critical hit.' },
  'extrasensory':  { name: 'Extrasensory',  type: 'psychic',  cat: 'special',  pow: 80,  acc: 100, pp: 20, effect: 'flinch10', about: 'An attack with the mind. N’s dragon can lose its turn.' },
  'zen-headbutt':  { name: 'Zen Headbutt',  type: 'psychic',  cat: 'physical', pow: 80,  acc: 90,  pp: 15, effect: 'flinch20', about: 'Head first. It can miss, and N’s dragon can lose its turn.' },
  'hyper-beam':    { name: 'Hyper Beam',    type: 'normal',   cat: 'special',  pow: 150, acc: 90,  pp: 5,  effect: 'recharge' },
  'giga-impact':   { name: 'Giga Impact',   type: 'normal',   cat: 'physical', pow: 150, acc: 90,  pp: 5,  effect: 'recharge' },
  'reflect':       { name: 'Reflect',       type: 'psychic',  cat: 'status',   pow: 0,   acc: 0,   pp: 20, effect: 'reflect' },
  'light-screen':  { name: 'Light Screen',  type: 'psychic',  cat: 'status',   pow: 0,   acc: 0,   pp: 30, effect: 'lightscreen' },
  'struggle':      { name: 'Struggle',      type: 'typeless', cat: 'physical', pow: 50,  acc: 0,   pp: 1,  effect: 'struggle' }
};

// yours is the one caught at N's Castle at level 50, with the last four moves it learned by itself
var SETS = {
  player: { reshiram: ['fusion-flare', 'dragon-breath', 'slash', 'extrasensory'], zekrom: ['fusion-bolt', 'dragon-breath', 'slash', 'zen-headbutt'] },
  n: { reshiram: ['fusion-flare', 'extrasensory', 'hyper-beam', 'reflect'], zekrom: ['fusion-bolt', 'zen-headbutt', 'giga-impact', 'light-screen'] }
};

// only what these six types of moves can need against a dragon of fire and a dragon of electricity
var TYPE_CHART = { dragon: { dragon: 2 }, fire: { dragon: 0.5, fire: 0.5 }, electric: { dragon: 0.5, electric: 0.5 }, psychic: {}, normal: {}, typeless: {} };

// a nature makes one stat a tenth better and another a tenth worse
var NATURES = [
  ['Hardy'], ['Lonely', 'atk', 'def'], ['Brave', 'atk', 'spe'], ['Adamant', 'atk', 'spa'], ['Naughty', 'atk', 'spd'],
  ['Bold', 'def', 'atk'], ['Docile'], ['Relaxed', 'def', 'spe'], ['Impish', 'def', 'spa'], ['Lax', 'def', 'spd'],
  ['Timid', 'spe', 'atk'], ['Hasty', 'spe', 'def'], ['Serious'], ['Jolly', 'spe', 'spa'], ['Naive', 'spe', 'spd'],
  ['Modest', 'spa', 'atk'], ['Mild', 'spa', 'def'], ['Quiet', 'spa', 'spe'], ['Bashful'], ['Rash', 'spa', 'spd'],
  ['Calm', 'spd', 'atk'], ['Gentle', 'spd', 'def'], ['Sassy', 'spd', 'spe'], ['Careful', 'spd', 'spa'], ['Quirky']
];

var ITEMS = {
  'hyper-potion': { name: 'Hyper Potion', count: 3, kind: 'heal', icon: 'potion', amount: 200, short: '200 HP back', about: 'Gives {name} up to 200 HP back, so all of it.' },
  'x-attack':     { name: 'X Attack',     count: 1, kind: 'stat', icon: 'atk', stat: 'atk', short: 'More Attack' },
  'x-special':    { name: 'X Special',    count: 1, kind: 'stat', icon: 'spa', stat: 'spa', short: 'More Special Attack' },
  'x-speed':      { name: 'X Speed',      count: 1, kind: 'stat', icon: 'spe', stat: 'spe', short: 'More Speed', about: 'Makes {name} fast enough to attack first.' },
  'dire-hit':     { name: 'Dire Hit',     count: 1, kind: 'crit', icon: 'crit', short: 'More critical hits', about: 'A critical hit does double damage. With this they come more often.' },
  'poke-ball':    { name: 'Poké Ball',    count: 5, kind: 'ball', icon: 'ball', short: 'Catches Pokémon', about: 'It only works on wild Pokémon, but you can try.' }
};

root.PB = root.PB || {};
root.PB.data = {
  SPECIES: SPECIES, MOVES: MOVES, SETS: SETS, TYPE_CHART: TYPE_CHART, NATURES: NATURES, ITEMS: ITEMS,
  STATS: { hp: 'HP', atk: 'Attack', def: 'Defence', spa: 'Special Attack', spd: 'Special Defence', spe: 'Speed' },
  N_LEVEL: 52, PLAYER_LEVEL: 50,
  N_IV: 30      // assumed. The game doesn't show it, and N's is near the most there is, 31
};
})(typeof window !== 'undefined' ? window : globalThis);
