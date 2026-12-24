// Every fighter's list in js/moves.js: is every move in it, and does each example show what it says?
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../js/sim.js');
const Attacks = require('../js/attacks.js');
const Boss = require('../js/boss.js');
const Moves = require('../js/moves.js');

// Runs an example. Gives the ids of the moves our fighter made, and whether the other one was hit.
function play(kind, demo) {
  const s = Moves.scene(kind, demo), ids = new Set();
  let hit = false;
  for (let t = Moves.START; t <= demo.len; t++) {
    const events = Sim.step(s, Moves.press(demo, t)), [a, b] = s.players;
    if (a.move) ids.add(Sim.MOVES[a.move].id);
    if (b.health < b.maxHealth || events.some((e) => ['hit', 'break', 'throw', 'trapped'].includes(e.type) && e.player === 0)) hit = true;
  }
  return { ids, hit };
}
const all = Object.entries(Moves.LISTS).flatMap(([kind, list]) => list.flatMap(([title, moves]) => moves.map(([keys, name, , demo]) => ({ kind, title, keys, name, ...play(kind, demo) }))));
module.exports = all;

test('every fighter has a list with every light, heavy and special', () => {
  assert.deepEqual(Object.keys(Moves.LISTS).sort(), Object.keys(Sim.FIGHTERS).filter((k) => !Boss.LIST.some((b) => b.kind === k)).sort());
  for (const kind of Object.keys(Moves.LISTS)) {
    const seen = new Set(all.filter((m) => m.kind === kind).flatMap((m) => [...m.ids])), own = [...Attacks.LIST.filter(Boolean).map((m) => m.id), ...Sim.SLOTS[kind].flat(), Sim.SUPERS[kind]];
    assert.deepEqual(own.filter((id) => !seen.has(id)), [], `${kind} never shows these`);
  }
});

test('follow-ups and changed specials are shown too', () => {
  const seen = new Set(all.flatMap((m) => [...m.ids])), bosses = Object.keys(Boss.build({ px: (v) => v, div: (a, b) => Math.trunc(a / b), clamp: Math.max, ONE: 256, MAP: Sim.MAP, FIGHTERS: Sim.FIGHTERS }).SPECIALS);
  assert.deepEqual(Object.keys(Sim.SPECIALS).filter((id) => !bosses.includes(id) && !seen.has(id)), []);
});

test('the attacks in the examples land', () => {
  assert.deepEqual(all.filter((m) => m.title.startsWith('Attacks') && !m.hit).map((m) => `${m.kind}: ${m.name}`), []);
});
