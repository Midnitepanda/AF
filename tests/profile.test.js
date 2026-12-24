// Coins, skins and locked fighters. Run: node --test tests/
const test = require('node:test'), assert = require('node:assert');
const Profile = require('../js/profile.js'), { SKINS } = require('../js/skins.js');
const memory = () => { const all = {}; return { getItem: (k) => (k in all ? all[k] : null), setItem: (k, v) => { all[k] = v; } }; };
const at = (kind, id) => SKINS[kind].findIndex((s) => s.id === id);

test('Fights pay, wins pay more, and it is all still there next time', () => {
  const saved = memory(), p = Profile.create(saved);
  for (const from of [{ from: 'bot', level: 0 }, { from: 'bot', level: 2 }, { from: 'online' }, { from: 'campaign', boss: '' }, { from: 'campaign', boss: 'wiggles' }]) {
    const lost = p.earn({ ...from, won: false }).coins, won = p.earn({ ...from, won: true }).coins;
    assert.ok(lost > 0 && won > lost);
  }
  assert.strictEqual(Profile.create(saved).coins, p.coins);
});
test('A skin costs its price once', () => {
  const p = Profile.create(memory()), n = at('victor', 'blossom');
  assert.strictEqual(p.owns('victor', 0), true); assert.strictEqual(p.owns('victor', n), false);
  assert.strictEqual(p.buy('victor', n), 'coins');
  for (let k = 0; k < 3; k++) p.earn({ from: 'bot', level: 2, won: true });
  assert.strictEqual(p.buy('victor', n), 'yes'); assert.strictEqual(p.coins, 80);
  assert.strictEqual(p.buy('victor', n), 'owned'); assert.strictEqual(p.coins, 80);
});
test('A boss drops its skin once, and only when you win', () => {
  const p = Profile.create(memory()), n = at('bogwick', 'cursed');
  assert.strictEqual(p.buy('bogwick', n), 'boss');
  assert.strictEqual(p.earn({ from: 'campaign', boss: 'bogwick', won: false }).skin, '');
  assert.strictEqual(p.earn({ from: 'campaign', boss: 'bogwick', won: true }).skin, 'Cursed frog');
  assert.strictEqual(p.earn({ from: 'campaign', boss: 'bogwick', won: true }).skin, '');
  assert.strictEqual(p.owns('bogwick', n), true);
});
test('Locked fighters open for good, and broken saves are harmless', () => {
  const saved = memory(), p = Profile.create(saved, true);
  assert.deepStrictEqual(['victor', 'wiggles'].map(p.has), [true, false]);
  assert.strictEqual(p.unlock('wiggles'), true); assert.strictEqual(p.unlock('wiggles'), false);
  assert.strictEqual(Profile.create(saved, true).has('wiggles'), true);
  for (const bad of ['nope', 'null', '[]', '{"coins":-5,"skins":7,"fighters":[1]}']) assert.strictEqual(Profile.create({ getItem: () => bad, setItem() {} }).coins, 0);
});
test('Every skin has its own id and name', () => {
  for (const list of Object.values(SKINS)) for (const key of ['id', 'name']) assert.strictEqual(new Set(list.map((s) => s[key])).size, list.length);
});
