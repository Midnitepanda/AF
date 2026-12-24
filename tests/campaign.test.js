// Run with: node tests/campaign.test.js
'use strict';
const assert = require('assert'), Campaign = require('../js/campaign.js'), Sim = require('../js/sim.js'), Bot = require('../js/bot.js'), { CARDS } = require('../js/cards.js');
const { LEVELS, SCENES, TWISTS } = Campaign, WHO = ['', 'you', 'letter', 'hollow', 'fox', 'crow', ...Object.keys(Sim.FIGHTERS)];

assert.strictEqual(LEVELS.length, 20);
LEVELS.forEach((l, n) => {
  assert.strictEqual(!!l.boss, n % 5 === 4, l.id);
  for (const e of [l, l.then].filter(Boolean)) { assert(Sim.FIGHTERS[e.or], `${l.id}: a stand-in that exists`); assert(Bot.LEVELS[e.level], l.id); for (const [id] of e.cards || []) assert(CARDS[id] && !CARDS[id].kind, `${l.id} ${id}`); }
  if (l.twist) assert(TWISTS[l.twist], l.id);
  if (l.boss) assert(SCENES[l.id] && SCENES[l.id + ' won'], `${l.id}: talks before and after`);
});
for (const [id, s] of Object.entries(SCENES)) for (const [who, text] of s.lines) { assert(WHO.includes(who), `${id}: ${who}`); assert(text.length < 230, `${id}: too long to read: ${text}`); }

// Progress: in order, a card after each win but not after a boss, and cards end with the chapter
const s = Campaign.fresh();
for (let n = 0; n < 20; n++) {
  const freed = Campaign.win(s, n);
  assert.strictEqual(s.won, n + 1);
  if (n % 5 === 4) { assert.deepStrictEqual(s.held, []); assert(freed.length); assert.strictEqual(s.offers, null); } else {
    assert.strictEqual(s.offers.length, 3);
    assert.deepStrictEqual(Campaign.restore(JSON.stringify(s)), s, 'saves and comes back');
    Campaign.take(s, s.offers[0], 0); assert.strictEqual(s.offers, null); assert(s.held.length);
  }
}
Campaign.win(s, 3); assert.strictEqual(s.won, 20); assert.strictEqual(s.offers, null, 'no card for playing a level again');
for (const bad of [null, '{', '[]', '{"won":99,"kind":"dragon","held":[["nope",1]],"offers":["x"]}', '{"kind":"toString"}']) { const r = Campaign.restore(bad); assert.strictEqual(r.won, 0); assert.strictEqual(r.kind, 'victor'); assert.deepStrictEqual(r.held, []); }

// Every level can be played to the end, by two bots
LEVELS.forEach((l, n) => {
  const me = Campaign.fresh(); me.won = n;
  const fight = Campaign.play(me, n), mine = Bot.create({ level: 2, me: 0 });
  let state = fight.create(), foe = fight.brain(), steps = 0;
  for (;;) {
    fight.step(state); Sim.step(state, [mine.press(state), foe.press(state)]);
    if (state.phase === 3) { const more = fight.next(state); if (!more) break; assert(more.players[0].health > 0); state = more; foe = fight.brain(); }
    assert(++steps < 60 * 600, `${l.id} never ends`);
  }
  console.log(l.id, l.name, state.winner ? 'lost' : 'won', Math.round(steps / 60) + 's');
});
console.log('campaign: all good');
