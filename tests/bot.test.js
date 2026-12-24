const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../js/sim.js');
const Maps = require('../js/maps.js');
const Bot = require('../js/bot.js');
const KINDS = Object.keys(Sim.FIGHTERS);

// Chance, but the same every time
function dice(seed) { return () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) / (1 << 23); }; }
function match(kinds, levels, map, seed, wins = 1) {
  const random = dice(seed), s = Sim.create(kinds, { rules: { map, wins }, seed }), bots = levels.map((level, me) => Bot.create({ level, me, random }));
  let steps = 0, quiet = 0, longest = 0;
  while (s.phase !== 3 && steps++ < 30000) {
    const events = Sim.step(s, bots.map((b) => b.press(s)));
    quiet = s.phase !== 1 || events.some((e) => ['hit', 'break', 'fell'].includes(e.type)) ? 0 : quiet + 1;
    longest = Math.max(longest, quiet);
  }
  return { s, longest };
}

test('bots know when to use every special and super', () => {
  for (const kind of KINDS) for (const name of [...Sim.SLOTS[kind].flat(), Sim.SUPERS[kind]]) assert.ok(Bot.USE[name], `${name} of ${kind}`);
});
for (const [map, m] of Maps.LIST.entries()) test(`${m.name}: bots of every level finish their matches with every fighter, and never stand around`, () => {
  KINDS.forEach((kind, n) => Bot.LEVELS.forEach((_, level) => {
    const { s, longest } = match([kind, KINDS[(n + map + 1) % KINDS.length]], [level, level], map, 100 * map + 10 * n + level);
    assert.strictEqual(s.phase, 3, `${kind}, level ${level}: no end`);
    assert.ok(longest < 60 * 30, `${kind}, level ${level}: ${longest} steps without a hit`);
  }));
});
test('a higher level wins nearly always', () => {
  for (const [low, high] of [[0, 1], [1, 2]]) {
    let won = 0;
    for (let n = 0; n < 21; n++) won += match([KINDS[n % 7], KINDS[(n * 3 + 1) % 7]], [low, high], n % 4, n + 1).s.winner;
    assert.ok(won >= 16, `level ${high} won ${won} of 21`);
  }
});
test('a bot takes cards between rounds, skips the intro only after you, and waits while the game is paused', () => {
  const { s } = match(['victor', 'evenfall'], [1, 1], 0, 3, 3);
  assert.ok(s.cards.every((list) => list.length));
  const t = Sim.create(['victor', 'evenfall'], { seed: 1 }), bot = Bot.create({ level: 2, random: dice(1) });
  for (let i = 0; i < 40; i++) assert.strictEqual(bot.press(t), 0);
  t.skip[0] = 1;
  assert.ok([0, 1].some((n) => { t.timer = 100 + n; return bot.press(t) === Sim.IN.LIGHT; }));
  t.phase = 1; t.paused = 1;
  assert.strictEqual(bot.press(t), 0);
});
test('the same dice give the same fight', () => {
  const play = () => JSON.stringify(match(['bogwick', 'narendra'], [2, 1], 2, 9).s);
  assert.strictEqual(play(), play());
});
