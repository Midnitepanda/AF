// The campaign: its 20 levels, its story, and how far you are. The screens for it are in js/journey.js.
//
// A level is a normal fight against the computer: one round, on the chapter's map, with the cards you hold. Its twist changes
// the fight from outside, once per step (TWISTS), so the rules in sim.js stay the same. That only works on one computer, never online.
// kind: the enemy. If you play that fighter yourself, or it isn't in the game yet, `or` takes its place.
// level: a place in Bot.LEVELS. health: the enemy's, in percent. cards: what the enemy holds. then: a second enemy, right after the first.
// boss: an id in js/boss.js. Without that file, the bot named in `kind` stands in.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', get = (name, file) => (node ? require(file) : root[name]);
  const Sim = get('Sim', './sim.js'), Cards = get('Cards', './cards.js'), Bot = get('Bot', './bot.js');
  const { FIGHTERS } = Sim;

  const CHAPTERS = [
    { name: 'Sunrise Meadow', map: 0, frees: ['wiggles'] },
    { name: 'Sunken Swamp', map: 1, frees: ['bogwick'] },
    { name: 'Amber Treetops', map: 2, frees: ['tribbles', 'fox'] },
    { name: 'Moonlit Castle', map: 3, frees: ['crow'] },
  ];
  const LEVELS = [
    { name: 'First steps', kind: 'defeater', or: 'evenfall', level: 0, health: 60 },
    { name: 'Night feathers', kind: 'evenfall', or: 'narendra', level: 0, health: 80 },
    { name: 'One after another', kind: 'narendra', or: 'defeater', level: 0, health: 55, then: { kind: 'victor', or: 'evenfall', level: 0, health: 60 } },
    { name: 'The gate in the hedge', kind: 'victor', or: 'defeater', level: 1, health: 80 },
    { name: 'The good knight', boss: 'wiggles', kind: 'wiggles', or: 'wiggles', level: 1, health: 130 },

    { name: 'Wet feet', kind: 'defeater', or: 'narendra', level: 1, health: 85 },
    { name: 'High water', kind: 'evenfall', or: 'victor', level: 1, health: 85, twist: 'flood' },
    { name: 'Rising tide', kind: 'narendra', or: 'evenfall', level: 1, health: 95, twist: 'tide' },
    { name: 'Two in the reeds', kind: 'victor', or: 'defeater', level: 1, health: 65, then: { kind: 'wiggles', or: 'narendra', level: 1, health: 70 } },
    { name: 'The mage of the mire', boss: 'bogwick', kind: 'bogwick', or: 'bogwick', level: 1, health: 145 },

    { name: 'Falling leaves', kind: 'wiggles', or: 'victor', level: 1, health: 105, cards: [['claws', 1, 0]] },
    { name: 'Strong wind', kind: 'evenfall', or: 'bogwick', level: 1, health: 105, cards: [['cloud', 1, 0]], twist: 'wind' },
    { name: 'Deep roots', kind: 'defeater', or: 'wiggles', level: 1, health: 90, cards: [['stone', 1, 0]], twist: 'roots' },
    { name: 'The thief', kind: 'fox', or: 'narendra', level: 2, health: 95, cards: [['feet', 2, 0]] },
    { name: 'The cat who slept too long', boss: 'tribbles', kind: 'tribbles', or: 'tribbles', level: 2, health: 135 },

    { name: 'Cold halls', kind: 'bogwick', or: 'wiggles', level: 2, health: 95, cards: [['hide', 1, 0], ['claws', 1, 0]] },
    { name: 'The loose chain', kind: 'narendra', or: 'tribbles', level: 2, health: 100, cards: [['breath', 1, 0]], twist: 'chain' },
    { name: 'The hungry dark', kind: 'victor', or: 'evenfall', level: 2, health: 90, cards: [['claws', 1, 0]], twist: 'dark' },
    { name: 'The messenger', kind: 'crow', or: 'evenfall', level: 2, health: 110, cards: [['cloud', 1, 0], ['strikes', 1, 0]] },
    { name: 'The Law of the Wild', boss: 'hollow', kind: 'defeater', or: 'defeater', level: 2, health: 160, cards: [['claws', 2, 0]] },
  ];
  LEVELS.forEach((l, n) => { l.id = `${Math.floor(n / 5) + 1}-${(n % 5) + 1}`; l.chapter = Math.floor(n / 5); });

  // text: what the world map says. begin(s, map): once, before the fight. step(s, map): before every step of the fight itself.
  const TWISTS = {
    flood: { text: 'The water is already high.', begin(s, map) { s.tide = map.water.low + map.water.rise; } },
    tide: { text: 'The water comes and goes twice as fast.', step(s) { s.tide++; } },
    wind: {
      text: 'Gusts of wind push whoever is in the air.',
      step(s) { const t = s.frame % 420; if (t < 300) return; const to = Math.floor(s.frame / 420) % 2 ? 1 : -1; for (const p of s.players) if (!p.ground && !p.stun) p.vx += to * 26; },
    },
    roots: { text: 'The roots heal your enemy, a little at a time.', step(s) { const q = s.players[1]; if (s.frame % 24 === 0 && q.health > 0 && !q.stun) q.health = Math.min(q.maxHealth, q.health + 2); } },
    chain: { text: 'One strong hit is enough to drop the chandelier.', step(s, map) { if (!s.lamp.act && s.lamp.hurt < map.lamp.hits - 1) s.lamp.hurt = map.lamp.hits - 1; } },
    dark: { text: 'The dark eats your health, but never the last bit.', step(s) { const p = s.players[0]; if (s.frame % 20 === 0 && p.health > p.maxHealth / 10) p.health--; } },
  };

  // ---- The story ----
  // Each line is [who, what they say]. who: 'you', a fighter, 'hollow', 'letter' for one of Omen's letters, or '' for the storyteller.
  // place: which map is behind them. free: the fighter in it is themselves again.
  const SCENES = {
    start: { place: 0, lines: [
      ['', 'The wild runs on magic. It is in the grass, in the water, in every paw and feather. This morning, some of it is missing.'],
      ['', 'A black feather falls at your feet. A letter is tied to it.'],
      ['letter', 'To whoever still stands. Something is drinking the wild dry, and its fighters are turning, one by one. Start at the hedge in the meadow. The knight there needs you. Signed, a friend.'],
      ['you', 'A friend, huh? Fine. Let’s go see a knight.'],
    ] },
    '1-5': { place: 0, lines: [
      ['wiggles', 'HALT. None... shall... pass. The King... said... stay.'],
      ['you', 'Your eyes are glowing. And there are twigs growing out of your helmet.'],
      ['wiggles', 'Stay. Good boy. STAY.'],
    ] },
    '1-5 won': { place: 0, free: 1, lines: [
      ['wiggles', 'Oh! Hello! Did I bite you? I am so sorry if I bit you.'],
      ['wiggles', 'There was a voice, cold as a winter bowl. It called itself the King. It took my bark, and then it took the rest of me.'],
      ['letter', 'Well fought. I watched every move you made. Go down to the swamp next. The frog mage is losing himself. Hurry. Signed, a friend.'],
      ['wiggles', 'What nice handwriting! Your friend must be very tall.'],
    ] },
    '2-5': { place: 1, lines: [
      ['bogwick', 'The water rises. The King is thirsty. The water rises.'],
      ['you', 'Bogwick! You always say the swamp belongs to nobody.'],
      ['bogwick', 'The swamp... belongs... to HIM.'],
    ] },
    '2-5 won': { place: 1, free: 1, lines: [
      ['bogwick', 'Bleh. My mouth tastes of moonlight and old bones. Never lick a king.'],
      ['you', 'So there really is a king?'],
      ['bogwick', 'There was, before my grandmother’s grandmother was a tadpole. A stag. He wrote the first law: take only what you need. Then he was gone, and everyone forgot his name.'],
      ['letter', 'You are quicker than I thought. I have written it all down. The treetops are next. Mind the fox, he lies. Signed, a friend.'],
      ['bogwick', 'Hm. Written down for whom?'],
    ] },
    '3-4': { place: 2, lines: [
      ['fox', 'Ah, the famous one! I had something to tell you. Something about letters. It was... it was...'],
      ['fox', 'Gone. He took it. He takes everything. Give me YOURS.'],
    ] },
    '3-4 won': { place: 2, free: 1, lines: [
      ['fox', 'Ow. All right. I stole a spark of magic back from the castle, and he caught me by the tail. Worth it.'],
      ['fox', 'Now I remember! Ask yourself this: how does your friend always know who falls next?'],
    ] },
    '3-5': { place: 2, lines: [
      ['tribbles', 'Shhh. The King promised me a nap that never ends.'],
      ['you', 'That is not a nap, Tribbles.'],
      ['tribbles', 'Then I will put YOU to sleep first.'],
    ] },
    '3-5 won': { place: 2, free: 1, lines: [
      ['tribbles', 'I was having the worst dream. I was awake in it.'],
      ['letter', 'Three freed. Every strike you know, every step, every habit, is on my pages. He has read them all. Come to the castle.'],
      ['fox', 'There it is. No “friend” this time.'],
      ['crow', 'No. My name is Omen, and I carry the King’s messages. I led you to each of them so he could watch you fight.'],
      ['crow', 'He knows you now. I am... sorry. It is what a messenger does.'],
      ['you', 'Then take him a message from me. I’m coming.'],
    ] },
    '4-4': { place: 3, lines: [
      ['crow', 'You came anyway. I had written that you would not.'],
      ['you', 'You could just step aside.'],
      ['crow', 'He gave me my voice when I had none. I owe him this one fight. Do not hold back. I will know.'],
    ] },
    '4-4 won': { place: 3, free: 1, lines: [
      ['crow', 'So. That move was not in my notes.'],
      ['crow', 'He was good, once. He guarded all of us. Then he saw his first gray hair and learned to be afraid.'],
      ['crow', 'He holds the magic in a cage inside his chest. It is the only thing left in there. Break it. And this time, I really am a friend.'],
    ] },
    '4-5': { place: 3, lines: [
      ['hollow', 'I wrote the Law of the Wild. Take only what you need.'],
      ['hollow', 'I need to live. So I need everything.'],
      ['you', 'Everyone out there needs it too.'],
      ['hollow', 'Everyone out there will be forgotten. I refuse. Come, little one. I know how you fight.'],
    ] },
    '4-5 won': { place: 0, free: 1, lines: [
      ['', 'The cage breaks. The magic pours out of the castle, over the treetops, through the swamp, and home to the meadow.'],
      ['', 'Where the King stood there is only a deer, small and brown. It looks at its own legs as if they were new.'],
      ['crow', 'He does not remember. The throne, the fear, any of it. Shall I write it down?'],
      ['you', 'No. Let him have the morning.'],
      ['', 'The deer walks into the tall grass. It takes one mouthful, which is all it needs.'],
      ['', 'THE END. Thank you for playing the Law of the Wild.'],
    ] },
  };

  // ---- How far you are ----
  // won: how many levels, always in order. held: your cards of this chapter. offers: cards you still have to choose from. seed: which cards come up.
  const fresh = () => ({ won: 0, kind: 'victor', held: [], offers: null, seed: 1 + Math.floor(Math.random() * 1e9), met: 0 });
  function restore(text) {
    const s = fresh(); let old = null;
    try { old = JSON.parse(text); } catch (e) { /* nothing useful saved */ }
    if (!old || typeof old !== 'object') return s;
    const known = (id) => typeof id === 'string' && Object.hasOwn(Cards.CARDS, id);
    if (Number.isInteger(old.won) && old.won >= 0 && old.won <= LEVELS.length) s.won = old.won;
    if (Object.hasOwn(FIGHTERS, old.kind)) s.kind = old.kind;
    if (Array.isArray(old.held)) s.held = old.held.filter((h) => Array.isArray(h) && known(h[0]) && h[1] > 0 && h[1] <= Cards.CARDS[h[0]].most).map(([id, n, k]) => [id, n | 0, k | 0]);
    if (Array.isArray(old.offers) && old.offers.length && old.offers.every(known)) s.offers = old.offers;
    if (Number.isInteger(old.seed)) s.seed = old.seed;
    s.met = old.met ? 1 : 0;
    return s;
  }
  const chapterOf = (s) => Math.min(CHAPTERS.length - 1, Math.floor(s.won / 5));
  // The cards that count in level n: only in the chapter you're in, and only those your fighter can use
  const cardsFor = (s, n) => (s.won < LEVELS.length && LEVELS[n].chapter === chapterOf(s) ? s.held.filter(([id]) => !Cards.CARDS[id].kind || Cards.CARDS[id].kind === s.kind) : []);
  // You won level n. Returns who is free now. Only a level you hadn't won before gives a card.
  function win(s, n) {
    if (n !== s.won) return [];
    s.won++;
    if (n % 5 === 4) { s.held = []; s.offers = null; return CHAPTERS[LEVELS[n].chapter].frees; }
    const deck = { seed: s.seed, players: [{ kind: s.kind }], cards: [s.held], rules: { luck: 0, choice: 3 } };
    s.offers = Cards.offer(deck, 0, true, false); s.seed = deck.seed;
    return [];
  }
  function take(s, id, choice) { if (!s.offers || !s.offers.includes(id)) return; Cards.add(s.held, id, choice); s.offers = null; }

  // ---- A fight ----
  const real = (e, mine) => (Object.hasOwn(FIGHTERS, e.kind) && (e.kind !== mine || e.boss) ? e.kind : e.or);
  // Level n for this fighter. create() makes the first fight, next(state) the one after it, if there is one.
  function play(s, n) {
    const L = LEVELS[n], map = CHAPTERS[L.chapter].map, Maps = get('Maps', './maps.js').LIST[map], twist = TWISTS[L.twist], held = cardsFor(s, n), all = L.then ? [L, L.then] : [L];
    const boss = L.boss && root.Boss && root.Boss.LIST.some((b) => b.id === L.boss) ? L.boss : '';
    let at = 0;
    const kindAt = () => (boss ? root.Boss.kind(boss) : real(all[at], s.kind));
    function create(health) {
      const e = all[at], rules = { wins: 1, cards: 0, start: 0, loserOnly: 0, health: 100, map }, seed = Math.floor(Math.random() * 2 ** 31);
      const state = Sim.create([s.kind, kindAt()], { seed, cards: [held, boss ? [] : e.cards || []], rules: boss ? { ...rules, ...root.Boss.rules(boss), map } : rules });
      const [p, q] = state.players;
      if (!boss) q.maxHealth = q.health = Math.trunc((q.maxHealth * e.health) / 100);
      if (health) p.health = Math.min(p.maxHealth, health);
      if (twist && twist.begin) twist.begin(state, Maps);
      return state;
    }
    return {
      n, level: L, boss,
      get kind() { return kindAt(); }, get many() { return all.length; }, get at() { return at; },
      create() { at = 0; return create(0); },
      brain: () => (boss ? (root.Boss.brain ? root.Boss.brain(boss) : { press: () => 0 }) : Bot.create({ level: all[at].level })),
      // The next enemy, or null. You keep your health and get a fifth of it back.
      next(state) { if (state.winner !== 0 || at + 1 >= all.length) return null; at++; const p = state.players[0]; return create(p.health + Math.trunc(p.maxHealth / 5)); },
      step(state) { if (twist && twist.step && state.phase === 1 && !state.paused && !state.back) twist.step(state, Maps); },
    };
  }
  // What the world map says about level n
  function about(s, n, nameOf) {
    const L = LEVELS[n], names = [L, L.then].filter(Boolean).map((e) => (L.boss ? nameOf(L.boss) : FIGHTERS[real(e, s.kind)].name));
    return `Beat ${names.join(', then ')}.${L.twist ? ' ' + TWISTS[L.twist].text : L.then ? ' You keep the health you have left.' : L.boss ? ' The boss of this land.' : ''}`;
  }

  const api = { CHAPTERS, LEVELS, TWISTS, SCENES, fresh, restore, chapterOf, cardsFor, win, take, play, about };
  if (node) module.exports = api; else root.Campaign = api;
})(typeof self !== 'undefined' ? self : this);
