// The upgrade cards: what they are called, who can get them, and how they are drawn from the deck.
//
// tier 0 common and 1 uncommon are for everyone. tier 2 rare and 3 legendary belong to one fighter (kind).
// most: how many times one player can take it. stats(p, n): number changes for a player holding n of it.
// Cards without stats do something in the fight. Look for c_ and the card's id in sim.js and specials.js.
// choices: picking the card asks one more question, and the answer is kept as p.c_id, from 1.
// Whole numbers only, and no Math.random(): the match carries its own seed, so both sides of an online game see the same cards.
(function (root) {
  'use strict';
  const part = (v, percent) => Math.trunc((v * percent) / 100);

  const CARDS = {
    // ---------------------------------------------------------------- Common
    hide: { name: 'Thick Hide', tier: 0, most: 5, text: '8% more health', stats(p, n) { p.maxHealth = part(p.maxHealth, 100 + 8 * n); } },
    claws: { name: 'Sharp Claws', tier: 0, most: 5, text: 'Everything you do hurts 8% more', stats(p, n) { p.power = part(p.power, 100 + 8 * n); } },
    feet: { name: 'Swift Paws', tier: 0, most: 4, text: 'Run and dash 10% faster', stats(p, n) { p.run = part(p.run, 100 + 10 * n); p.dashSpeed = part(p.dashSpeed, 100 + 10 * n); } },
    strikes: { name: 'Quick Strikes', tier: 0, most: 3, text: 'Light and heavy attacks are 10% faster', stats(p, n) { p.quick -= 10 * n; } },
    reach: { name: 'Long Reach', tier: 0, most: 3, text: 'Light and heavy attacks reach further', stats(p, n) { p.reach += 5 * n; } },
    heart: { name: 'Wild Heart', tier: 0, most: 3, text: 'Energy fills 25% faster', stats(p, n) { p.charm += 25 * n; } },
    stone: { name: 'Stone Guard', tier: 0, most: 2, text: 'Your block holds against one more heavy', stats(p, n) { p.guardMax += n; } },

    // ---------------------------------------------------------------- Uncommon
    breath: { name: 'Deep Breath', tier: 1, most: 2, text: 'Specials come back 20% sooner', stats(p, n) { p.rests -= 20 * n; } },
    cloud: { name: 'Cloud Step', tier: 1, most: 2, text: 'One more jump and one more dash in the air', stats(p, n) { p.jumps += n; p.airDashes += n; } },
    ember: { name: 'Ember Paw', tier: 1, most: 1, text: 'The second light hit in a string sets them on fire' },
    frost: { name: 'Frost Roll', tier: 1, most: 1, text: 'Rolling leaves an ice copy of you. Whoever hits it is slowed for 2 seconds' },
    thunder: { name: 'Thunder Drop', tier: 1, most: 1, text: 'A heavy hit on someone in the air calls down lightning' },
    echo: { name: 'Echo Charm', tier: 1, most: 1, text: 'A ghost of you repeats your heavy hits and string enders' },
    bell: { name: 'Cursed Bell', tier: 1, most: 1, text: '30% more damage, but you can’t block or parry', stats(p) { p.power = part(p.power, 130); } },
    thorns: { name: 'Thorn Coat', tier: 1, most: 1, text: 'Whoever hits your block pricks themselves on thorns' },
    bramble: { name: 'Bramble Dash', tier: 1, most: 1, text: 'Dashing on the ground leaves brambles that sting and slow' },
    stomp: { name: 'Boulder Drop', tier: 1, most: 1, text: 'Landing from a fast fall shakes the ground and pops them up' },
    mirror: { name: 'Mirror Fur', tier: 1, most: 1, text: 'A parry sends a crescent of light back at them' },
    leech: { name: 'Hungry Bite', tier: 1, most: 1, text: 'Every throw bites off some health and gives it to you' },

    // ---------------------------------------------------------------- Victor
    water: { name: 'Endless Water', tier: 2, kind: 'victor', most: 1, text: 'Countering a hit makes Still water ready again right away' },
    belly: { name: 'Belly Bounce', tier: 2, kind: 'victor', most: 1, text: 'Meteor belly bounces you off them and is ready again, up to 3 times' },
    grove: { name: 'Bamboo Grove', tier: 2, kind: 'victor', most: 1, text: 'Bamboo cyclone plants bamboo that launches whoever walks into it' },
    doll: { name: 'Trick Clone', tier: 2, kind: 'victor', most: 1, text: 'Your Shadow clone blows up on whoever breaks it' },
    shade: { name: 'Shadow Panda', tier: 3, kind: 'victor', most: 1, text: 'Every roll leaves a shadow that repeats your last hit' },
    lastlog: { name: 'Just a Log', tier: 3, kind: 'victor', most: 1, text: 'Once a round, the hit that would knock you out hits a log. You’re behind them with a little health left' },
    blade: { name: 'Shadow Blade', tier: 3, kind: 'victor', most: 1, text: 'A fully charged heavy sends a crescent of shadow across the arena' },

    // ---------------------------------------------------------------- Evenfall
    store: { name: 'Stored Spell', tier: 2, kind: 'evenfall', most: 1, text: 'Put a spell in your mines. It comes out when they blow up, unless your enemy hit them', choices: [
      { name: 'Updraft', text: 'A tornado rises out of the mine' },
      { name: 'Razor feathers', text: 'Five feathers fly out and hunt them' },
      { name: 'Moonbeam', text: 'A beam of moonlight falls on the mine' },
    ] },
    wire: { name: 'Tripwire', tier: 2, kind: 'evenfall', most: 1, text: 'A line of light joins your mines and hurts whoever crosses it. It goes out half the time' },
    molt: { name: 'Falling Feathers', tier: 2, kind: 'evenfall', most: 1, text: 'Sharp feathers rain down while you glide' },
    swoop: { name: 'Razor Swoop', tier: 2, kind: 'evenfall', most: 1, text: 'Your dash in the air goes right through them and cuts' },
    dark: { name: 'Pitch Black', tier: 3, kind: 'evenfall', most: 1, text: 'Night falls, your mines turn invisible, and you can have 5' },
    trip: { name: 'Round Trip', tier: 3, kind: 'evenfall', most: 1, text: 'Warping to a mine plants a new one where you were, and warp comes back twice as fast' },
    twins: { name: 'Twin Moons', tier: 3, kind: 'evenfall', most: 1, text: 'Moon orb brings a second moon that flies the other way. You steer both' },

    // ---------------------------------------------------------------- Dung Defeater
    magnet: { name: 'Magnet Dung', tier: 2, kind: 'defeater', most: 1, text: 'A lost ball rolls back to you by itself' },
    snow: { name: 'Snowball', tier: 2, kind: 'defeater', most: 1, text: 'Your ball grows as you run' },
    flight: { name: 'Hidden Wings', tier: 2, kind: 'defeater', most: 1, text: 'Hold jump in the air to fly for a moment' },
    bloom: { name: 'Fertilizer', tier: 2, kind: 'defeater', most: 1, text: 'Hitting them with your ball grows a flower. Walk over it to heal' },
    rolled: { name: 'Rolled Up', tier: 3, kind: 'defeater', most: 1, text: 'Dung roller sticks them inside the ball. Roll them around, or throw it with them in it' },
    comet: { name: 'Dung Meteor', tier: 3, kind: 'defeater', most: 1, text: 'A full-size ball flies up and drops on them from the sky' },
    fault: { name: 'Fault Line', tier: 3, kind: 'defeater', most: 1, text: 'Quake splits the ground all the way to both walls' },

    // ---------------------------------------------------------------- Narendra
    climb: { name: 'Wall Crawler', tier: 2, kind: 'narendra', most: 1, text: 'Climb walls, hang from them and shoot from there. Hold toward the wall, then up or down' },
    sticky: { name: 'Sticky Bolts', tier: 2, kind: 'narendra', most: 1, text: 'A bolt that hits a wall turns into a small web' },
    brood: { name: 'Little Ones', tier: 2, kind: 'narendra', most: 1, text: 'Three baby spiders come out of every web that breaks or fades' },
    venom: { name: 'Venom Tip', tier: 2, kind: 'narendra', most: 1, text: 'A fully charged Ballista shot poisons them. They lose health and get slower' },
    loom: { name: 'Royal Loom', tier: 3, kind: 'narendra', most: 1, text: 'Your webs pull enemies in, sting them and last longer' },
    back: { name: 'Royal Guard', tier: 3, kind: 'narendra', most: 1, text: 'The Ballista nest rides on your back. It falls off after two hits on you' },
    puppet: { name: 'Marionette', tier: 3, kind: 'narendra', most: 1, text: 'Silk line ties them to you for 5 seconds. They can’t get far until they hit you' },

    // ---------------------------------------------------------------- Mr. Wiggles
    good: { name: 'Good Boy', tier: 2, kind: 'wiggles', most: 1, text: 'Catching your shield after it hit them heals you' },
    rubber: { name: 'Rubber Shield', tier: 2, kind: 'wiggles', most: 1, text: 'Fetch keeps flying and bounces off three walls, floors or ceilings' },
    wet: { name: 'Wet Dog', tier: 2, kind: 'wiggles', most: 1, text: 'Shake dry really does it: water flies everywhere' },
    hole: { name: 'Holes in the Yard', tier: 2, kind: 'wiggles', most: 1, text: 'Dig leaves a hole where you went in. Whoever steps in it is stuck' },
    pup: { name: 'Little Brother', tier: 3, kind: 'wiggles', most: 1, text: 'A ghost puppy follows you, nips at them and brings your shield back when it’s knocked down. One hit sends him away for a while' },
    pack: { name: 'Call of the Pack', tier: 3, kind: 'wiggles', most: 1, text: 'Howl calls two ghost wolves that run across the arena' },
    last: { name: 'Last Howl', tier: 3, kind: 'wiggles', most: 1, text: 'Once a round, when you’re almost out of health, you turn into the wolf for free' },

    // ---------------------------------------------------------------- Bogwick
    snack: { name: 'Midnight Snack', tier: 2, kind: 'bogwick', most: 1, text: 'A fly buzzes around the arena. Eat it with your tongue, or just walk into it, to get health back' },
    ooze: { name: 'Swamp Feet', tier: 2, kind: 'bogwick', most: 1, text: 'Rolling and landing on the ground leave slime too' },
    snap: { name: 'Snapping Lily', tier: 2, kind: 'bogwick', most: 1, text: 'Your lily pads have teeth. They bite whoever comes close' },
    toxin: { name: 'Do Not Lick', tier: 2, kind: 'bogwick', most: 1, text: 'Your skin is poison: whoever hits you up close is poisoned for 2 seconds' },
    feast: { name: 'Three Courses', tier: 3, kind: 'bogwick', most: 1, text: 'Whatever you spit comes out as three' },
    high: { name: 'High Tide', tier: 3, kind: 'bogwick', most: 1, text: 'Cannonball sends a wave out to both sides' },
    tads: { name: 'Tadpoles', tier: 3, kind: 'bogwick', most: 1, text: 'Two tadpoles swim around you. Each stops one shot or bites once, and a new one hatches after a while' },

    // ---------------------------------------------------------------- Tribbles
    shelf: { name: 'Top Shelf', tier: 2, kind: 'tribbles', most: 1, text: 'Knock it off puts up two things at once, and one swat sends them both' },
    fluff: { name: 'Extra Fluffy', tier: 2, kind: 'tribbles', most: 1, text: 'You can stay in the air twice as long, and bouncing on someone with your cushion fills it up again' },
    hotdot: { name: 'Hot Dot', tier: 2, kind: 'tribbles', most: 1, text: 'The red dot of your Laser pointer burns whoever it touches' },
    sweet: { name: 'Sweet Dreams', tier: 2, kind: 'tribbles', most: 1, text: 'They sleep longer in your dream bubble, and you heal while they do' },
    strays: { name: 'Stray Cats', tier: 3, kind: 'tribbles', most: 1, text: 'When a giant paw hits, one of your other lives runs over them too' },
    moving: { name: 'Moving Day', tier: 3, kind: 'tribbles', most: 1, text: 'When you burst out of a box, a giant paw springs out of both of them' },
    awake: { name: 'Wide Awake', tier: 3, kind: 'tribbles', most: 1, text: 'Below a third of your health you wake up: your specials come back twice as fast' },

    // ---------------------------------------------------------------- Saffron
    pockets: { name: 'Deep Pockets', tier: 2, kind: 'fox', most: 1, text: 'Pickpocket takes some health too' },
    kindling: { name: 'Kindling', tier: 2, kind: 'fox', most: 1, text: 'Foxfire lights five flames instead of three' },
    quickchange: { name: 'Quick Change', tier: 2, kind: 'fox', most: 1, text: 'Change masks twice as often, and nothing can hit you for a moment when you do' },
    sleight: { name: 'Sleight of Paw', tier: 2, kind: 'fox', most: 1, text: 'You throw two masks instead of one' },
    twofaced: { name: 'Two-Faced', tier: 3, kind: 'fox', most: 1, text: 'Hits in the Oni mask land again a moment later, like the Ghost’s' },
    ninetails: { name: 'Nine Tails', tier: 3, kind: 'fox', most: 1, text: 'Every heavy hit lights a flame that flies at them' },
    encore: { name: 'Encore', tier: 3, kind: 'fox', most: 1, text: 'Hitting someone with a thrown mask makes your other specials ready again' },

    // ---------------------------------------------------------------- Omen
    express: { name: 'Express Mail', tier: 2, kind: 'crow', most: 1, text: 'Your letters open twice as soon' },
    straggler: { name: 'Straggler', tier: 2, kind: 'crow', most: 1, text: 'One bird stays behind after Murder of crows and flies at them' },
    interest: { name: 'Interest', tier: 2, kind: 'crow', most: 1, text: 'When they pay your bill, they pay more than you owed' },
    chainmail: { name: 'Chain Letter', tier: 2, kind: 'crow', most: 1, text: 'When a letter opens there is another one inside' },
    booked: { name: 'Double Booked', tier: 3, kind: 'crow', most: 1, text: 'Appointment marks two places at once' },
    flock: { name: 'Bad Company', tier: 3, kind: 'crow', most: 1, text: 'Every heavy hit calls a crow that flies at them' },
    forgiven: { name: 'Lost in the Mail', tier: 3, kind: 'crow', most: 1, text: 'You never have to pay the bill for Postpone yourself' },
  };
  for (const [id, c] of Object.entries(CARDS)) c.id = id;
  const LIST = Object.keys(CARDS);
  const TIERS = ['Common', 'Uncommon', 'Rare', 'Legendary'];
  // Out of 100, for each tier: [whoever won the round, whoever lost it, whoever skipped a card before].
  // After a skip there are no commons, and at least one card is rare or legendary.
  const LUCK = [
    { name: 'Normal', odds: [[60, 28, 10, 2], [45, 30, 19, 6], [0, 45, 37, 18]] },
    { name: 'Lucky', odds: [[35, 33, 23, 9], [25, 30, 30, 15], [0, 30, 42, 28]] },
    { name: 'Only rare and legendary', odds: [[0, 0, 72, 28], [0, 0, 60, 40], [0, 0, 40, 60]] },
  ];
  // What you can set before a match. The first number of each is the normal one.
  const RULES = { wins: 3, cards: 1, choice: 3, loserOnly: 0, start: 0, luck: 0, health: 100, map: 0 };

  function random(s, n) {
    s.seed = (Math.imul(s.seed, 1103515245) + 12345) & 0x7fffffff;
    return (s.seed >> 8) % n;
  }
  // held is a list of [id, how many, choice].
  const count = (held, id) => { const h = held.find((q) => q[0] === id); return h ? h[1] : 0; };
  // Cards to choose from, all different.
  function offer(s, i, lost, lucky) {
    const kind = s.players[i].kind, odds = LUCK[s.rules.luck].odds[lucky ? 2 : lost ? 1 : 0], out = [];
    const free = (tier) => LIST.filter((id) => { const c = CARDS[id]; return c.tier === tier && (!c.kind || c.kind === kind) && count(s.cards[i], id) < c.most && !out.includes(id); });
    while (out.length < s.rules.choice) {
      let roll = random(s, 100), tier = 0;
      while (tier < 3 && roll >= odds[tier]) roll -= odds[tier++];
      if (lucky && !out.length) tier = Math.max(tier, 2);
      // If that tier is used up, take the nearest one that isn't.
      const from = [tier, tier - 1, tier + 1, tier - 2, tier + 2, tier - 3, tier + 3].map(free).find((list) => list.length);
      if (!from) break;
      out.push(from[random(s, from.length)]);
    }
    return out;
  }
  function add(held, id, choice) {
    const h = held.find((q) => q[0] === id);
    if (h) h[1]++; else held.push([id, 1, choice | 0]);
  }
  // Gives a new player everything their cards do.
  function equip(p, held) {
    for (const [id, n, choice] of held) {
      const c = CARDS[id];
      p['c_' + id] = choice || n;
      if (c.stats) c.stats(p, n);
    }
  }

  const api = { CARDS, LIST, TIERS, LUCK, RULES, offer, add, count, equip };
  if (typeof module !== 'undefined') module.exports = api; else root.Cards = api;
})(typeof self !== 'undefined' ? self : this);
