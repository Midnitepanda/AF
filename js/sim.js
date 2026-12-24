// The rules of the fight, with no drawing and no keyboard code.
//
// For online play, the same inputs must always give the same fight on every
// computer. So everything here uses whole numbers only, never Math.random()
// or the clock. One step is 1/60 of a second.
// Positions and speeds are stored in 1/256 of a map pixel (the map is 564 x 270).
(function (root) {
  'use strict';
  const Specials = typeof module !== 'undefined' ? require('./specials.js') : root.Specials;
  const Attacks = typeof module !== 'undefined' ? require('./attacks.js') : root.Attacks;
  const Maps = typeof module !== 'undefined' ? require('./maps.js') : root.Maps;
  const Cards = typeof module !== 'undefined' ? require('./cards.js') : root.Cards;
  const Boss = typeof module !== 'undefined' ? require('./boss.js') : root.Boss;

  const ONE = 256;
  const div = (a, b) => Math.trunc(a / b);
  const px = (n) => Math.round(n * ONE); // only for the constants below
  const IN = { LEFT: 1, RIGHT: 2, DOWN: 4, JUMP: 8, ROLL: 16, LIGHT: 32, HEAVY: 64, BLOCK: 128, SPECIAL: 256, UP: 1 << 15 }; // UP is up without jumping. JUMP counts as up too
  const PICK_BIT = 9; // clicking card n sets bit PICK_BIT + n, so a click travels like any other button
  const PAUSE = 1 << 14, BACK = 60; // the pause button, and how long everyone gets to be ready again afterwards

  const FIGHTERS = {
    victor: {
      name: 'Victor', speed: 100, power: 118, reach: 3, health: 1220,
      w: 28, h: 35, run: px(2.9), groundAccel: px(0.42), airAccel: px(0.26),
      gravity: px(0.305), jump: px(6.7), airJump: px(6.1), airJumps: 1, maxFall: px(6),
      rollSpeed: px(4.4), rollFrames: 26, rollSafe: 16, rollRest: 10, glide: 0,
      dash: px(6.6), dashFrames: 9,
    },
    evenfall: {
      name: 'Evenfall', speed: 88, power: 88, reach: 6, health: 990,
      w: 18, h: 26, run: px(2.6), groundAccel: px(0.36), airAccel: px(0.3),
      gravity: px(0.26), jump: px(6.3), airJump: px(4.9), airJumps: 3, maxFall: px(5),
      rollSpeed: px(4.2), rollFrames: 20, rollSafe: 11, rollRest: 12, glide: px(0.9),
      dash: px(6.4), dashFrames: 8,
    },
    defeater: {
      name: 'Dung Defeater', speed: 125, power: 116, reach: 3, health: 1200,
      w: 28, h: 32, run: px(2.1), groundAccel: px(0.28), airAccel: px(0.18),
      gravity: px(0.36), jump: px(7.25), airJump: px(6.3), airJumps: 1, maxFall: px(7.5),
      rollSpeed: px(3.1), rollFrames: 32, rollSafe: 21, rollRest: 14, glide: 0,
      dash: px(5.5), dashFrames: 10,
    },
    narendra: {
      name: 'Narendra', speed: 90, power: 122, reach: 5, health: 1190,
      w: 28, h: 20, run: px(3.1), groundAccel: px(0.55), airAccel: px(0.24),
      gravity: px(0.32), jump: px(6.9), airJump: px(6), airJumps: 1, maxFall: px(6.5),
      rollSpeed: px(5.2), rollFrames: 18, rollSafe: 9, rollRest: 10, glide: 0,
      dash: px(7.2), dashFrames: 8,
    },
    wiggles: {
      name: 'Mr. Wiggles', speed: 92, power: 120, reach: 4, health: 1220,
      w: 22, h: 31, run: px(2.75), groundAccel: px(0.44), airAccel: px(0.26),
      gravity: px(0.31), jump: px(6.8), airJump: px(6), airJumps: 1, maxFall: px(6.2),
      rollSpeed: px(4.6), rollFrames: 22, rollSafe: 13, rollRest: 10, glide: 0,
      dash: px(6.8), dashFrames: 9,
    },
    bogwick: {
      name: 'Bogwick', speed: 92, power: 124, reach: 5, health: 1220,
      w: 22, h: 27, run: px(2.6), groundAccel: px(0.4), airAccel: px(0.3),
      gravity: px(0.3), jump: px(7.4), airJump: px(6.2), airJumps: 1, maxFall: px(5.8),
      rollSpeed: px(4.8), rollFrames: 20, rollSafe: 11, rollRest: 11, glide: 0,
      dash: px(6.9), dashFrames: 9,
    },
    // slide: how fast he stops. He floats, so he doesn't, much.
    tribbles: {
      name: 'Tribbles', speed: 88, power: 128, reach: 4, health: 1260,
      w: 26, h: 25, run: px(2.8), groundAccel: px(0.17), airAccel: px(0.2), slide: px(0.09),
      gravity: px(0.2), jump: px(5.7), airJump: px(5), airJumps: 1, maxFall: px(3.6),
      rollSpeed: px(4.5), rollFrames: 24, rollSafe: 14, rollRest: 11, glide: 0,
      dash: px(6.2), dashFrames: 11,
    },
    fox: {
      name: 'Saffron', speed: 88, power: 97, reach: 4, health: 1030,
      w: 22, h: 30, run: px(3.2), groundAccel: px(0.5), airAccel: px(0.3),
      gravity: px(0.29), jump: px(6.9), airJump: px(6.1), airJumps: 1, maxFall: px(5.8),
      rollSpeed: px(5), rollFrames: 20, rollSafe: 12, rollRest: 10, glide: 0,
      dash: px(7.2), dashFrames: 8,
    },
    crow: {
      name: 'Omen', speed: 95, power: 122, reach: 5, health: 1160,
      w: 20, h: 36, run: px(2.5), groundAccel: px(0.4), airAccel: px(0.27),
      gravity: px(0.28), jump: px(6.7), airJump: px(5.8), airJumps: 2, maxFall: px(5.4),
      rollSpeed: px(4.4), rollFrames: 22, rollSafe: 13, rollRest: 11, glide: px(1.7),
      dash: px(6.4), dashFrames: 9,
    },
  };

  // The basic attacks are in attacks.js, and the specials are added after them at the bottom of this file.
  const MOVES = Attacks.LIST.slice(), { ID, PICK, THROWS } = Attacks;
  const M = {
    L1: ID.light1, L2: ID.light2, L3: ID.light3, SIDE: ID.side, UP: ID.up, DOWN: ID.down,
    HEAVY: ID.heavy, HEAVY_SIDE: ID.heavyside, HEAVY_UP: ID.heavyup, HEAVY_DOWN: ID.heavydown,
    AIR: ID.air, AIR_SIDE: ID.airside, AIR_BACK: ID.airback, AIR_UP: ID.airup, AIR_DOWN: ID.airdown,
    AIRHEAVY: ID.airheavy, AIRHEAVY_SIDE: ID.airheavyside, AIRHEAVY_UP: ID.airheavyup, AIRHEAVY_DOWN: ID.airheavydown,
    BIG: ID.big, THROW: ID.throw, SPECIAL: 100, SUPER: 110, // 100 to 104 are the five special slots
  };
  // A move as this fighter does it.
  const moveOf = (kind, id) => Attacks.OF[kind][id] || MOVES[id];
  // Energy fills as you fight. A full bar is three parts: one buys a wild cancel, three buy a super.
  const ENERGY = 300, WILD = 100, HOVER = 170;
  // What makes each fighter's big move (down, forward, heavy) their own.
  const BIG = {
    victor: { name: 'Belly flop', rise: px(5.2) },
    evenfall: { name: 'Night swoop', rise: px(3), fast: 1 },
    defeater: { name: 'Horn charge', armor: 1 },
    narendra: { name: 'Leg lance', reach: 14 },
    wiggles: { name: 'Shield charge', fast: 1 },
    bogwick: { name: 'Leap frog', rise: px(3.6), fast: 1 },
    tribbles: { name: 'Cushion surf', fast: 1, reach: 4 },
    fox: { name: 'Whirling fans', fast: 1 },
    crow: { name: 'Special delivery', reach: 12 },
  };
  Boss.fighters(FIGHTERS, BIG, px);
  // A guard holds until it has blocked this many heavy or big moves. A fully charged heavy breaks it in one.
  const GUARD = 3, GUARD_WAIT = 120, GUARD_REFILL = 60;
  // Hold heavy on the ground to charge it. It's full after CHARGE steps and lets go by itself at CHARGE_MAX.
  const CHARGE = 36, CHARGE_MAX = 80;
  const isCharged = (p) => p.move > 0 && !!MOVES[p.move].charges && p.charge >= CHARGE;
  const READY = 80, KO_TIME = 130;
  // The intro before round 1, and the longer knockout that ends a match. js/showtime.js draws both.
  const INTRO = 330, FINISH = 290;
  // Tap a direction twice within TAP steps to dash. A dash can also cut short an attack that just hit, CHASES times per combo.
  const TAP = 14, DASH_REST = 16, CHASES = 2;
  // Tap block just before a hit lands to parry it. The attacker is stuck for longer than you are.
  const PARRY = 7, PARRY_REST = 30, PARRY_STUCK = 17, PARRY_FREE = 4;
  const BURN = 121, TRAPPED = 180, FLY = 75;
  // Chilled fighters run and dash at SLOW percent. A spike roots you to the ground for ROOT steps.
  const CHILL = 110, SLOW = 55, ROOT = 40;
  // After being held (rooted, wrapped up, stuck to a wall or in a web, asleep, in the dung ball), nothing but a super can hold you again for this long.
  const HOLD_REST = 120, SWAP_REST = 30; // SWAP_REST: between two of Victor's swaps
  // Tripwire is on for WIRE steps, then off for just as long. Marionette's thread lets you get this far away.
  const WIRE = 90, THREAD = px(105);
  const wireOn = (frame) => frame % (WIRE * 2) < WIRE;
  // Later hits in a combo do less damage, so no combo lasts forever.
  const damageScale = (n) => Math.max(20, 100 - (n - 1) * 8);
  // quick: 100 is normal, less is faster.
  const timing = (kind, m, quick) => {
    const speed = div(FIGHTERS[kind].speed * (quick || 100), 100), t = (n) => Math.max(1, div(n * speed + 50, 100));
    return { start: t(m.start), on: m.on, end: t(m.end) };
  };

  // The map of the fight that is being worked out right now. Everything reads its shape from here. See maps.js.
  const MAP = {};
  function useMap(s) {
    const map = Maps.LIST[s.rules.map];
    if (MAP.name !== map.name) Object.assign(MAP, map);
    // Nobody can stand on a chandelier that is coming down.
    if (map.lamp) MAP.platforms = s.lamp.act > 1 ? map.platforms.slice(0, -1) : map.platforms;
  }
  Object.assign(MAP, Maps.LIST[0]);

  const COYOTE = 6, BUFFER = 7, WALL_LOCK = 9;
  const UP_WINDOW = 4; // jump and attack this close together is an up attack from the ground
  const JUST_UP = 1024; // jump was pressed a moment ago, in p.wantIn
  const AIR_LIGHTS = 5; // per jump
  // Slammed into a web, you're wrapped up this long. Every button you press takes MASH off it.
  const COCOON = 200, MASH = 8, MASH_BALL = 7;
  const WALL_PUSH = px(3.7), WALL_JUMP = px(6.2), WALL_SLIDE = px(1.4);
  const FRICTION = px(0.38), FAST_FALL = px(8.5);
  const BALL_R = 9;

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  function toward(v, target, step) {
    return v < target ? Math.min(v + step, target) : Math.max(v - step, target);
  }
  function wallAt(table, y) {
    if (y <= table[0][0]) return table[0][1];
    for (let i = 1; i < table.length; i++) {
      const [y0, x0] = table[i - 1], [y1, x1] = table[i];
      if (y <= y1) return x0 + div((x1 - x0) * (y - y0), y1 - y0);
    }
    return table[table.length - 1][1];
  }
  // Top of the cliff at x, in 1/256 pixels.
  function cliffY(x) {
    const c = MAP.cliffTop;
    if (!c) return -400 * ONE;
    return c.y0 * ONE + div(clamp(x, 0, c.x1 * ONE) * (c.y1 - c.y0), c.x1);
  }

  // held: the cards this player has, as a list of [id, how many, choice]. dev: numbers from dev mode, see tune().
  function makePlayer(kind, x, face, held, rules, dev) {
    const f = FIGHTERS[kind];
    const p = {
      kind, x: x * ONE, y: MAP.ground * ONE, vx: 0, vy: 0, face,
      ground: 1, // 0 air, 1 solid ground, 2 floating platform, 3 cliff top
      // Numbers that cards can change. quick and rests are percentages of normal, lower is better; charm is how fast energy fills.
      maxHealth: div(f.health * (rules ? rules.health : 100), 100), power: f.power, run: f.run, dashSpeed: f.dash, reach: f.reach, jumps: f.airJumps, airDashes: 1, guardMax: GUARD, quick: 100, rests: 100, charm: 100,
      leap: 100, fall: 100, shove: 100, grip: 100, // only dev mode changes these: jump height, gravity, how far hits send, and how fast you get going
      coyote: 0, buffer: 0, airJumps: 0, airRoll: 1,
      roll: 0, rollDir: 0, rest: 0, wall: 0, wallLock: 0, drop: 0, fast: 0, rising: 0,
      tapFor: 0, tapDir: 0, dashWant: 0, dash: 0, dashDir: 0, dashRest: 0, airDash: 0, chased: 0, hitIt: 0,
      parry: 0, parryRest: 0, parried: 0,
      stun: 0, hitWait: 0, dodgeWait: 0, hits: 0, dodges: 0, prev: 0,
      health: 0, move: 0, time: 0, landed: 0, want: 0, wantFor: 0, wantIn: 0, airHits: 0, used: 0, linked: 0, leftY: 0, leftFrom: 0, leftFor: 0,
      block: 0, guard: 0, guardWait: 0, charge: 0, combo: 0, launched: 0, mercy: 0, lag: 0, downFor: 0, motion: 0, motionDir: 0, calm: 0, best: 0,
      cool0: 0, cool1: 0, cool2: 0, cool3: 0, cool4: 0, // steps until each special is ready again
      energy: 0, spare: 0, silk: SILK, ball: 1, hover: HOVER, // what the specials use up
      stage: 0, again: 0, marked: 0, bits: 0, stored: 0, aim: 3, tx: 0, ty: 0, hang: 0, hidden: 0, airUsed: 0, airJumped: 0, upFor: 0, dropY: 0,
      wear: 0, sticky: 0, pinned: 0, bounce: 0, splat: 0, cocoon: 0, // what being hit does
      burn: 0, venom: 0, chill: 0, trapped: 0, tied: 0, rooted: 0, toRoot: 0, wasRooted: 0, holdRest: 0, // more of that
      swapWait: 0,
      bare: 0, caught: 0, wolf: 0, wet: 0, tameQuick: 0, tamePower: 0, tameReach: 0, tameRests: 0, fed: 0, pup: 0, pupRest: 0, howled: 0, // Mr. Wiggles: his shield is out, he just caught it, steps left as a wolf (wet: standing in the swamp's water), and his numbers from before that. fed: the shield hit someone. pup, pupRest: Little Brother is here, or away. howled: Last Howl is used up
      rope: 0, belly: 0, ate: 0, swim: 0, wade: 0, slip: 0, stood: 1, snackRest: 120, tad0: 0, tad1: 0, mask: 0, ownQuick: 0, ownPower: 0, echoed: 0, debt: 0, debtFor: 0, item: 0, drift: 80, drifting: 0, called: 0, // mask to echoed: Saffron, see fox.js. debt, debtFor, echoed: Omen, see crow.js. item to called: Tribbles, see tribbles.js. The rest: Bogwick, see bogwick.js. wade and slip: what his water and slime do to you
      thunderWait: 0, echoWait: 0, frostWait: 0, stompWait: 0, swooped: 0, lastMove: 0, saved: 0, bellies: 0, ran: 0, fly: FLY, flying: 0, molt: 0, cling: 0, // what the cards keep track of
    };
    Cards.equip(p, held || []);
    if (dev) tune(p, dev);
    p.health = p.maxHealth; p.airJumps = p.jumps; p.airDash = p.airDashes; p.guard = p.guardMax;
    return p;
  }
  // Dev mode: every number is a percentage of what the fighter has now. extra: more jumps in the air.
  function tune(p, d) {
    p.maxHealth = Math.max(1, part(p.maxHealth, d.health)); p.power = part(p.power, d.damage);
    p.run = part(p.run, d.speed); p.dashSpeed = part(p.dashSpeed, d.speed); p.grip = d.speed;
    p.leap = d.jump; p.fall = d.gravity; p.shove = d.knockback; p.jumps += d.extra;
    p.quick = Math.max(5, div(p.quick * 100, d.attack)); p.rests = part(p.rests, d.cooldown); p.charm = part(p.charm, d.energy);
  }
  // Gives both players dev mode's new numbers in the middle of a fight.
  function retune(s) {
    s.players.forEach((p, i) => {
      const n = makePlayer(p.kind, 0, 1, s.cards[i], s.rules, s.dev[i]);
      p.health = Math.max(1, div(p.health * n.maxHealth, p.maxHealth));
      for (const k of ['maxHealth', 'power', 'run', 'dashSpeed', 'grip', 'leap', 'fall', 'shove', 'jumps', 'quick', 'rests', 'charm']) p[k] = n[k];
    });
  }
  // options.dev: dev mode's numbers for each player, only for playing on one computer.
  // options.practice: no rounds, and health comes back. options.ball: the practice ball.
  // options.rules: see Cards.RULES. rules.map: see maps.js. options.seed: decides which cards come up. options.cards: cards to start with, for each player.
  function create(kinds, options) {
    const o = options || {}, rules = Object.assign({}, Cards.RULES, o.rules), cards = o.cards ? o.cards.map((list) => list.map((c) => c.slice())) : [[], []];
    const seed = (o.seed | 0) & 0x7fffffff;
    rules.map = Maps.choose(rules.map, seed);
    const s = {
      frame: 0, practice: o.practice ? 1 : 0, rules, cards, seed,
      tide: 0, water: 0, lamp: newLamp(), // what moves on the map: see stepMap
      phase: o.practice ? 1 : 0, // 0 get ready, 1 fight, 2 knocked out, 3 match over, 4 choosing cards, 5 intro
      timer: READY, round: 1, wins: [0, 0], winner: -1, pick: null, lucky: [0, 0], // lucky: skipped a card, so the next ones are better
      players: [], things: [], quiet: 0,
      skip: [0, 0], tapped: [-1, -1], // who wants to skip the intro, and what they held a step ago (-1: everything, so a button still held from the menu doesn't count)
      paused: 0, back: 0, pausing: [0, 0], // paused: 1 or 2 is the player who stopped the fight. pausing: who holds the button
      ball: { on: o.ball ? 1 : 0, x: 280 * ONE, y: 60 * ONE, vx: px(2.3), vy: px(1.7) },
    };
    if (o.dev) s.dev = o.dev;
    if (Boss.of(rules.boss)) { kinds = [kinds[0], Boss.kind(rules.boss)]; s.boss = Boss.fresh(rules.boss, seed); } // see boss.js
    useMap(s);
    s.players = kinds.map((kind, i) => makePlayer(kind, i ? 360 : 200, i ? -1 : 1, cards[i], rules, o.dev && o.dev[i]));
    if (!o.practice && rules.start) { s.round = 0; deal(s, [rules.start, rules.start]); } else if (!o.practice) intro(s);
    return s;
  }
  const within = (range, t) => !!range && t >= range[0] && t <= range[1];
  function isSafe(p) {
    const m = p.move ? MOVES[p.move] : null;
    if (m && m.special && (p.hidden || within(m.safe, p.time) && !p.stage || m.safeStages && p.stage)) return true;
    const f = FIGHTERS[p.kind];
    const done = f.rollFrames - p.roll;
    return p.roll > 0 && done >= 2 && done < 2 + f.rollSafe;
  }

  function stepPlayer(s, i, input, events) {
    const p = s.players[i], foe = s.players[1 - i];
    const f = FIGHTERS[p.kind];
    const say = (type, more) => events.push(Object.assign({ type, player: i, kind: p.kind, x: p.x, y: p.y, dir: p.face }, more));
    const hit = input & ~p.prev, aim = input & IN.UP ? input | IN.JUMP : input; // aim: for everything where jump only means up
    p.prev = input;
    for (const t of ['buffer', 'rest', 'wallLock', 'drop', 'hitWait', 'dodgeWait', 'mercy', 'lag', 'downFor', 'motion', 'wantFor', 'upFor', 'leftFor', 'cool0', 'cool1', 'cool2', 'cool3', 'cool4', 'tapFor', 'dashWant', 'dashRest', 'parry', 'parryRest', 'parried', 'chill', 'thunderWait', 'echoWait', 'frostWait', 'stompWait', 'holdRest', 'swapWait']) if (p[t]) p[t]--;
    if (p.ground) p.coyote = COYOTE; else if (p.coyote) p.coyote--;
    p.hang = 0; p.flying = 0;
    if (tend[p.kind]) tend[p.kind](s, i, say, (type, x, y, more) => addThing(s, i, type, x, y, more));
    if (hit & IN.JUMP) p.buffer = BUFFER;
    if (hit & (IN.JUMP | IN.UP)) p.upFor = 12;
    if (p.cocoon || p.rooted || p.pinned) p.holdRest = HOLD_REST;
    if (hit & (IN.LEFT | IN.RIGHT)) {
      const way = hit & IN.RIGHT ? 1 : -1;
      if (p.tapFor && p.tapDir === way) { p.tapFor = 0; p.dashWant = p.move ? 10 : 5; } else { p.tapFor = TAP; p.tapDir = way; }
    }
    if (!foe.stun) p.chased = 0;
    // A fresh press of block is also a try at a parry.
    if ((hit & IN.BLOCK) && !p.parryRest && !p.stun && !p.move && !p.lag && !p.roll && !p.c_bell) { p.parry = PARRY; p.parryRest = PARRY_REST; }
    if (p.burn && p.health > 0) { p.burn--; if (p.burn % 20 === 0) { p.health = Math.max(1, p.health - 6); say('burn'); } if (!p.burn) p.venom = 0; }
    const dir = (input & IN.RIGHT ? 1 : 0) - (input & IN.LEFT ? 1 : 0);

    readAttack(p, aim, hit, dir);
    // A worn guard comes back once nothing has hit it for a while.
    if (p.guardWait) p.guardWait--;
    else if (p.guard < p.guardMax) { p.guard++; p.guardWait = GUARD_REFILL; }

    // An attack, a jump, a roll or a block cuts a dash short.
    if (p.dash && (p.wantFor || p.buffer || hit & IN.ROLL || input & IN.BLOCK)) p.dash = 0;
    if (p.cling && (p.stun || p.roll || p.dash || p.ground || !p.wall)) { if (!p.wall && !p.stun && !p.ground && p.vy < 0) p.vy = -px(4); p.cling = 0; }
    const busy = p.move || p.lag;

    if (p.cocoon) {
      // Wrapped in silk, or stuck in the dung ball. Mash anything to get out.
      p.cocoon = Math.max(0, p.cocoon - 1 - (hit ? p.trapped ? MASH_BALL : MASH : 0));
      p.vx = 0; p.vy = 0; p.hang = 1; p.buffer = 0; p.wantFor = 0;
      p.stun = p.cocoon ? p.cocoon + 1 : 0;
      if (hit) say('mash');
      if (p.trapped) ride(s, p, foe, 1 - i, say);
      if (!p.cocoon) { if (p.trapped) breakOut(s, p, foe, 1 - i); p.combo = 0; p.wear = 0; p.launched = 0; p.mercy = 24; p.hang = 0; p.vy = -px(3); p.ground = 0; p.coyote = 0; say('free'); }
    } else if (p.stun) {
      p.stun--;
      p.buffer = 0;
      if (p.pinned) { p.pinned--; p.vx = 0; p.vy = 0; p.hang = 1; }
      else if (p.rooted) { p.rooted--; p.vx = 0; }
      else if (p.ground) p.vx = toward(p.vx, 0, FRICTION >> 1);
      else {
        // The longer the combo, the more the player being hit can steer.
        const steer = 3 * Math.min(p.combo, 12);
        const most = Math.max(px(6), Math.abs(p.vx));
        p.vx = clamp(p.vx + dir * steer, -most, most);
        if (input & IN.DOWN) p.vy += steer; else if (aim & IN.JUMP) p.vy -= steer;
      }
      if (!p.stun) { p.combo = 0; p.wear = 0; p.launched = 0; p.bounce = 0; p.splat = 0; p.rooted = 0; p.toRoot = 0; }
    } else if (p.lag) {
      if (p.ground) p.vx = toward(p.vx, 0, FRICTION);
    } else if (p.move) {
      if ((hit & IN.ROLL) && p.energy >= WILD && p.time > 2 && !MOVES[p.move].isSuper) wildCancel(p, say);
      else if (MOVES[p.move].special) stepSpecial(s, i, f, aim, hit, dir, events, say);
      else stepMove(s, i, f, aim, hit, dir, say);
    } else if (p.roll) {
      p.roll--;
      // Full speed first, then slow down over the last third.
      p.vx = p.rollDir * f.rollSpeed;
      if (p.roll * 3 < f.rollFrames) p.vx = div(p.vx * (p.roll * 3 + f.rollFrames), f.rollFrames * 2);
      if (!p.roll) p.rest = f.rollRest;
    } else if (p.dash) {
      p.dash--;
      p.vx = p.dashDir * (p.dash ? slowed(p, p.dashSpeed) : slowed(p, p.run));
      if (!p.ground) { p.vy = 0; p.hang = 1; }
      // A dash stops right in front of the enemy, ready to hit. Only a roll goes through them.
      const g = FIGHTERS[foe.kind], gap = (foe.x - p.x) * p.dashDir, close = ((f.w + g.w) >> 1) * ONE - 4 * ONE;
      const level = !foe.trapped && foe.health > 0 && foe.y > p.y - f.h * ONE && foe.y - g.h * ONE < p.y;
      if (p.c_swoop && !p.ground) { // Razor Swoop: straight through them, once per dash
        if (level && !p.swooped && Math.abs(gap) < close + p.dashSpeed && s.phase === 1 && canHit(foe)) {
          p.swooped = 1;
          land(s, events, { by: i, m: { damage: 42, stun: 30, push: [0.5, 4.6] }, id: 0, thing: 'swoop', face: p.dashDir, src: p, x: foe.x, y: foe.y - ((g.h * ONE) >> 1) });
        }
      } else if (level && gap > 0 && gap < close + p.dashSpeed) { p.vx = p.dashDir * Math.max(0, gap - close); p.dash = 0; }
    } else if (p.wantFor) {
      p.block = 0;
      startMove(s, i, aim, dir, say);
    } else if (p.cling) {
      climb(p, f, input, hit, dir, say);
    } else if ((input & IN.BLOCK) && p.ground && !(hit & IN.ROLL) && !p.c_bell) {
      if (dir) p.face = dir;
      p.block = 1;
      p.vx = toward(p.vx, 0, FRICTION);
      p.buffer = 0;
    } else {
      p.block = 0;
      if (dir && !p.wallLock) p.face = dir;
      const accel = div((p.ground ? f.groundAccel : p.wallLock ? 0 : f.airAccel) * p.grip, 100);
      if (dir) p.vx = toward(p.vx, dir * slowed(p, p.run), accel);
      else p.vx = toward(p.vx, 0, p.ground ? f.slide || FRICTION : f.airAccel >> 2);

      if ((hit & IN.DOWN) && p.ground === 2) { p.drop = 10; p.dropY = p.y; p.ground = 0; p.coyote = 0; }

      if ((hit & IN.ROLL) && !p.rest && (p.ground || p.airRoll)) {
        if (!p.ground) { p.airRoll = 0; p.vy = Math.min(p.vy, 0) >> 1; }
        p.rollDir = dir || p.face;
        p.face = p.rollDir;
        p.roll = f.rollFrames;
        p.rising = 0;
        p.fast = 0;
        say('roll');
        // Cards that leave something behind when you roll
        if (p.c_shade) addThing(s, i, 'echo', p.x, p.y - 17 * ONE, { act: p.lastMove || M.L3, delay: 12, share: 46 });
        if (p.c_frost && !p.frostWait) { p.frostWait = 150; addThing(s, i, 'ice', p.x, p.y - ((f.h * ONE) >> 1), { w: f.w >> 1, h: f.h >> 1 }); }
      } else if (p.dashWant && !p.dashRest && (p.ground || p.airDash)) {
        startDash(s, i, f, say);
      } else if (p.buffer) {
        if (p.coyote) {
          p.leftY = p.y; p.leftFrom = p.ground; p.leftFor = p.ground ? UP_WINDOW + 1 : 0;
          p.vy = -part(f.jump, p.leap); p.ground = 0; p.coyote = 0; p.buffer = 0; p.airJumped = 0; p.rising = 1; p.fast = 0;
          say('jump');
        } else if (p.wall) {
          p.vx = -p.wall * WALL_PUSH; p.vy = -part(WALL_JUMP, p.leap); p.face = -p.wall;
          p.wallLock = WALL_LOCK; p.buffer = 0; p.rising = 1; p.fast = 0; p.airRoll = 1;
          say('wall');
        } else if (p.airJumps) {
          p.airJumps--; p.airJumped = 1; p.vy = -part(f.airJump, p.leap); p.buffer = 0; p.rising = 1; p.fast = 0;
          if (dir) p.vx = dir * slowed(p, p.run);
          say('airjump');
        }
      }
      // Letting go of jump early makes a shorter hop.
      if (p.rising && !(input & IN.JUMP) && p.vy < 0) { p.vy = p.vy >> 1; p.rising = 0; }
      if (p.vy >= 0) p.rising = 0;
      if ((hit & IN.DOWN) && !p.ground && p.vy > -px(1) && !p.drop) p.fast = 1;
      if (p.c_climb && !p.ground && p.wall && dir === p.wall && !p.wallLock && !p.roll && !p.dash) { p.cling = 1; p.fast = 0; p.rising = 0; p.vy = 0; p.hang = 1; p.face = -p.wall; }
      // Snowball: running grows the ball.
      if (p.c_snow && p.ground && p.ball && p.ball < BALL_MAX) {
        p.ran += Math.abs(p.vx);
        if (p.ran > px(160)) { p.ran = 0; p.ball++; events.push({ type: 'fx', fx: 'grow', player: i, kind: p.kind, x: p.x, y: p.y - ((f.h * ONE) >> 1), dir: p.face }); }
      }
    }
    // Still holding on to the wall while attacking from it
    if (p.cling && (busy || p.move)) { if (p.move && (MOVES[p.move].rises || MOVES[p.move].pulls)) p.cling = 0; else { p.vx = p.wall * ONE; p.vy = 0; p.hang = 1; p.face = -p.wall; } }
    // Hidden Wings
    if (p.c_flight && !p.ground && (input & IN.JUMP) && p.fly && p.vy > -px(1.4) && !p.rising && !p.stun && !p.roll && !p.fast && !p.hang) { p.fly--; p.flying = 1; p.hang = 1; p.vy = toward(p.vy, -px(1.3), px(0.7)); }

    // Falling, unless a special is holding you up. Long combos make you fall faster, so they end.
    if (!p.ground && !p.hang) {
      p.vy += part(p.roll ? f.gravity >> 1 : f.gravity, p.fall) + (p.stun ? Math.min(p.wear, 14) * 3 : 0);
      let limit = p.stun ? px(8.5) : p.fast ? FAST_FALL : part(f.maxFall, Math.min(p.fall, 150));
      if (f.glide && (input & IN.JUMP) && !p.fast && !p.roll && !p.stun) {
        limit = f.glide;
        if (p.c_molt && p.vy >= limit && ++p.molt % 24 === 0) addThing(s, i, 'quill', p.x, p.y, {});
      }
      if (p.wall && dir === p.wall && !p.fast && !p.roll && !p.stun) limit = Math.min(limit, WALL_SLIDE);
      if (p.vy > limit) p.vy = limit;
    }

    const stomps = p.c_stomp && p.fast && !p.ground && !p.stompWait;
    move(p, f, say);
    // Boulder Drop
    if (stomps && p.ground && !p.stun) { p.stompWait = 50; addThing(s, i, 'stomp', p.x, p.y - 8 * ONE, {}); }
    // Marionette: the thread pulls back whoever goes too far, and snaps when Narendra is hit.
    if (p.tied) {
      p.tied--;
      const far = p.x - foe.x, over = Math.abs(far) - THREAD;
      if (foe.stun || foe.health <= 0 || p.trapped) p.tied = 0;
      else if (over > 0) { p.x -= (far > 0 ? 1 : -1) * Math.min(over, px(3.4)); if (p.vx * far > 0) p.vx = 0; }
    }
  }
  const part = (v, percent) => div(v * percent, 100);
  // A chilled fighter is slower. Mr. Wiggles is faster without his shield, and faster still as a wolf.
  // In the flood Bogwick swims, and everyone else wades.
  const slowed = (p, v) => part(p.wolf ? part(v, 126) : p.bare ? part(v, 118) : p.swim ? part(v, 130) : v, p.chill ? SLOW : p.wade && !p.swim ? 62 : p.wet && !p.swim ? MAP.water.slow : 100);

  function startDash(s, i, f, say) {
    const p = s.players[i];
    // Bramble Dash
    if (p.c_bramble && p.ground) addThing(s, i, 'bramble', p.x, p.y - 6 * ONE, {});
    p.swooped = 0;
    if (!p.ground) { p.airDash--; p.vy = 0; }
    p.dash = f.dashFrames; p.dashRest = f.dashFrames + DASH_REST; p.dashWant = 0;
    p.dashDir = p.tapDir; p.face = p.tapDir; p.vx = p.dashDir * slowed(p, p.dashSpeed);
    p.block = 0; p.fast = 0; p.rising = 0; p.parry = 0;
    say('dash');
  }
  // Wall Crawler: stuck to a wall until you press away from it. Up and down climb.
  function climb(p, f, input, hit, dir, say) {
    const up = input & (IN.JUMP | IN.UP) ? 1 : 0, down = input & IN.DOWN ? 1 : 0, leap = input & IN.JUMP ? 1 : 0;
    p.hang = 1; p.buffer = 0; p.block = 0; p.face = -p.wall;
    p.airJumps = p.jumps; p.airDash = p.airDashes; p.airRoll = 1; p.airUsed = 0; p.airHits = 0;
    if (hit & IN.ROLL) { p.cling = 0; p.rollDir = p.face; p.roll = f.rollFrames; p.vy = 0; say('roll'); } else if (dir === -p.wall) {
      p.cling = 0; p.vx = dir * WALL_PUSH; p.vy = leap ? -WALL_JUMP : -px(2); p.wallLock = WALL_LOCK; p.rising = leap; say('wall');
    } else { p.vx = p.wall * ONE; p.vy = (down - up) * px(2.3); }
  }
  // Rolled Up: whoever is stuck in the ball goes where it goes.
  const ballOf = (s, i) => s.things.find((o) => o.type === 'dung' && o.maker === i);
  function trap(s, i, events) {
    const p = s.players[i], q = s.players[1 - i];
    Object.assign(q, { trapped: 1, cocoon: TRAPPED, stun: TRAPPED + 1, splat: 0, bounce: 0, pinned: 0, launched: 0, vx: 0, vy: 0, ground: 0, coyote: 0, burn: 0 });
    p.ball = BALL_MAX; p.cool0 = 0;
    events.push({ type: 'trapped', player: 1 - i, x: q.x, y: q.y, dir: p.face });
  }
  function ride(s, p, owner, i, say) {
    const o = ballOf(s, i), v = owner.ball ? owner.vx : o ? o.vx : 0;
    // Getting rolled around hurts.
    if (Math.abs(v) > px(2) && p.cocoon % 8 === 0) { p.health = Math.max(1, p.health - 13); p.calm = 0; say('tumble'); }
    if (owner.ball) { p.x = owner.x - owner.face * ((FIGHTERS[owner.kind].w >> 1) + 6) * ONE; p.y = owner.y; } else if (o) { p.x = o.x; p.y = o.y + o.h * ONE; } else p.cocoon = 0;
    p.x = clamp(p.x, 40 * ONE, 492 * ONE); p.ground = 0;
  }
  function breakOut(s, p, owner, i) {
    const o = ballOf(s, i);
    p.trapped = 0;
    if (owner.ball) owner.ball = 0; else if (o) o.burst = 1;
  }
  // Works out which attack was asked for. It's remembered for a few steps so combos flow.
  function readAttack(p, input, hit, dir) {
    if (hit & IN.DOWN) p.downFor = 16;
    if (dir && p.downFor && (hit & (IN.LEFT | IN.RIGHT))) { p.motion = 12; p.motionDir = dir; }
    let want = 0;
    if ((hit & (IN.HEAVY | IN.SPECIAL)) && (input & IN.HEAVY) && (input & IN.SPECIAL) && p.energy >= ENERGY) want = M.SUPER;
    else if (hit & IN.SPECIAL) want = M.SPECIAL + (input & IN.BLOCK ? 4 : (input & IN.JUMP) && (p.upFor || input & IN.UP || p.ground && !dir && !(input & IN.DOWN)) ? 2 : input & IN.DOWN ? 3 : dir ? 1 : 0);
    else if ((hit & IN.LIGHT) && (input & IN.BLOCK)) want = M.THROW;
    else if (hit & IN.HEAVY) want = p.motion ? M.BIG : M.HEAVY;
    else if (hit & IN.LIGHT) want = M.L1;
    if (want) {
      p.want = want; p.wantFor = 9; p.wantIn = input | (p.upFor ? JUST_UP : 0);
      if (want !== M.BIG) p.downFor = 0; // so a sweep and then a side heavy isn't read as the big move
    }
  }
  const dirOf = (input) => (input & IN.RIGHT ? 1 : 0) - (input & IN.LEFT ? 1 : 0);
  // Turns light or heavy plus the direction held into one attack.
  function pickAttack(p) {
    const held = p.wantIn, dir = dirOf(held), up = held & IN.JUMP, down = held & IN.DOWN;
    let way = 0;
    if (p.ground) way = up && (held & (JUST_UP | IN.UP) || !dir && !down) ? 2 : down ? 3 : dir ? 1 : 0;
    // In the air, a side wins over up, because you hold jump to jump high. Up that doesn't jump always wins. Against the way you're flying is back.
    else way = down ? 3 : held & IN.UP ? 2 : dir ? (p.vx * dir < -ONE ? 4 : 1) : up ? 2 : 0;
    return PICK[(p.ground ? '' : 'air') + (p.want === M.HEAVY ? 'heavy' : 'light')][way];
  }
  // You pressed a direction and an attack together, so take back the jump or the drop that came first.
  function backToFloor(p) {
    if (p.ground || p.want !== M.L1 && p.want !== M.HEAVY && p.want !== M.SPECIAL + 2) return;
    if (p.leftFor && p.wantIn & IN.JUMP) { p.y = p.leftY; p.ground = p.leftFrom; } else if (p.drop && p.wantIn & IN.DOWN) { p.y = p.dropY; p.ground = 2; } else return;
    p.vy = 0; p.drop = 0; p.leftFor = 0; p.coyote = COYOTE;
  }
  function startMove(s, i, input, dir, say) {
    const p = s.players[i];
    let id = p.want;
    if (id >= M.SPECIAL) { startSpecial(s, i, id, input, dir, say); return; }
    backToFloor(p);
    if (id === M.THROW && !p.ground) p.want = id = M.L1;
    const way = dirOf(p.wantIn) || dir;
    if (id === M.BIG) { p.face = p.motionDir; p.motion = 0; } else {
      if (id !== M.THROW) id = pickAttack(p);
      if (way) p.face = way;
    }
    if (MOVES[id].light && MOVES[id].air) {
      if (p.airHits >= AIR_LIGHTS) { p.wantFor = 0; return; }
      p.airHits++;
    }
    p.buffer = 0;
    p.used = 1 << id;
    if (MOVES[id].light && id !== M.L2) p.used |= 1 << M.L1; // after any other light, the next plain one is the second
    begin(p, id);
    say('swing');
  }
  // The attack that comes next in a string, or 0. Each light works once per string, then plain lights carry on.
  function nextAttack(p) {
    const now = MOVES[p.move], want = p.want;
    if (want === M.BIG) return p.ground && p.move !== M.BIG && !now.air ? M.BIG : 0;
    if (want !== M.L1 && want !== M.HEAVY || p.move === M.BIG || p.move === M.THROW) return 0;
    if (!p.ground) {
      const id = pickAttack(p);
      return now.air && now.light && id !== p.move && (want === M.HEAVY || p.airHits < AIR_LIGHTS) ? id : 0;
    }
    if (!now.light || now.air) return 0;
    if (dirOf(p.wantIn) === -p.face && !(p.wantIn & (IN.DOWN | IN.JUMP))) p.wantIn = 0; // holding back doesn't turn you around mid-string
    const id = pickAttack(p);
    if (want === M.HEAVY) return id;
    if (p.move === M.L3) return 0;
    if (id !== M.L1 && !((p.used >> id) & 1)) return id;
    return [M.L1, M.L2, M.L3].find((n) => !((p.used >> n) & 1)) || 0;
  }
  function begin(p, id) {
    p.move = id; p.time = 0; p.charge = 0; p.landed = 0; p.wantFor = 0; p.rising = 0; p.fast = 0;
    p.stage = 0; p.again = 0; p.marked = 0; p.bits = 0; p.hidden = 0; p.block = 0; p.linked = 0; p.hitIt = 0; p.parry = 0; p.dash = 0; p.dashWant = 0;
  }
  function startSpecial(s, i, want, input, dir, say) {
    const p = s.players[i], slot = want - M.SPECIAL;
    p.wantFor = 0;
    // Down + special on a platform stays on it instead of dropping through.
    if (slot === 3 && p.drop && !p.ground) { p.y = p.dropY; p.vy = 0; p.ground = 2; p.drop = 0; p.fast = 0; }
    let name = want === M.SUPER ? SUPERS[p.kind] : SLOTS[p.kind][slot][p.ground ? 0 : 1];
    const c = context(s, i, [], input, 0, dir);
    if (SPECIALS[name].pick) name = SPECIALS[name].pick(c);
    if (!name) { say('empty'); return; }
    const m = SPECIALS[name];
    // Each special rests after use. Follow-ups, like swapping with a clone, are part of the first press.
    const rests = want !== M.SUPER && !m.follow;
    if (rests && p['cool' + slot]) { say('cooling', { slot }); return; }
    if (m.wait) { if (p.swapWait) { say('cooling', { slot }); return; } p.swapWait = m.wait; }
    if (slot === 2) backToFloor(p);
    if (want === M.SUPER) p.energy -= ENERGY;
    else if (!p.ground && !m.free) { // each special once per jump
      if ((p.airUsed >> slot) & 1) return;
      p.airUsed |= 1 << slot;
    }
    if (rests) p['cool' + slot] = div(m.cool * p.rests, 100);
    if (m.rises && p.upFor && p.airJumped) p.airJumps++; // the jump you pressed for this doesn't count
    p.buffer = 0; p.airJumped = 0;
    if (dir) p.face = dir;
    begin(p, M[name]);
    say(m.isSuper ? 'super' : 'special', { move: M[name] });
  }
  // Spend energy to stop any move right now and act again.
  function wildCancel(p, say) {
    p.energy -= WILD; p.move = 0; p.hidden = 0; p.lag = 0; p.vx >>= 1; p.airUsed = 0; p.buffer = 0; p.wantFor = 0; p.block = 0;
    if (!p.ground) { p.vy = Math.min(p.vy, -px(2)); p.airJumps = Math.max(p.airJumps, 1); p.airHits = 0; }
    say('wild');
  }
  function stepSpecial(s, i, f, input, press, dir, events, say) {
    const p = s.players[i], m = MOVES[p.move];
    if (p.wantFor && p.want === M.SUPER && !m.isSuper && (p.landed === 1 || p.time <= 7)) { startMove(s, i, input, dir, say); return; }
    p.time++;
    if (p.ground) p.vx = toward(p.vx, 0, FRICTION);
    else if (dir) p.vx = toward(p.vx, dir * slowed(p, p.run), f.airAccel >> 1);
    m.run(context(s, i, events, input, press, dir));
    if (p.move && MOVES[p.move] === m && p.time >= m.total) { p.move = 0; p.hidden = 0; }
  }
  // Everything a special or a thing may touch. See specials.js.
  function context(s, i, events, input, press, dir) {
    const p = s.players[i], foe = s.players[1 - i], f = FIGHTERS[p.kind];
    return {
      s, i, p, foe, input, press, dir, t: p.time,
      hang() { p.hang = 1; },
      hover() {
        if (p.ground || p.hover <= 0) return;
        p.hover--; p.hang = 1; p.vy = toward(p.vy, 0, px(0.9)); p.vx = toward(p.vx, 0, px(0.2));
      },
      go(name, stage) { begin(p, M[name]); p.stage = stage || 0; },
      end() { p.move = 0; p.hidden = 0; },
      spawn: (type, x, y, more) => addThing(s, i, type, x, y, more || {}),
      dropBall: (vx, vy, hot) => dropBall(s, i, vx, vy, hot),
      hurt(m, face) {
        if (s.phase !== 1 || !canHit(foe)) return null;
        const r = land(s, events, { by: i, m, id: p.move, face, src: p, x: foe.x, y: foe.y - ((FIGHTERS[foe.kind].h * ONE) >> 1) });
        if (r === 'hit' || r === 'break') p.landed = 1;
        return r;
      },
      fx(fx, more) {
        const at = more && more.at ? more.at : p, h = FIGHTERS[at.kind].h * ONE;
        events.push(Object.assign({ type: 'fx', fx, player: i, kind: p.kind, move: p.move, x: at.x, y: at.y - (h >> 1), dir: p.face }, more, { at: undefined }));
      },
    };
  }
  const canHit = (q) => !isSafe(q) && !q.mercy && !q.trapped && q.health > 0;
  function stepMove(s, i, f, input, press, dir, say) {
    const p = s.players[i];
    if (p.wantFor && p.want === M.SUPER && (p.landed === 1 || p.time <= 7)) { startMove(s, i, input, dir, say); return; }
    // A direction pressed a moment after the button still counts.
    if (p.time <= 3 && !p.linked && p.want <= M.HEAVY && press & (IN.LEFT | IN.RIGHT | IN.DOWN | IN.JUMP | IN.UP) && p.move !== M.BIG && p.move !== M.THROW) {
      p.wantIn = input | (press & (IN.JUMP | IN.UP) ? JUST_UP : 0);
      const id = pickAttack(p);
      if (id !== p.move) { p.move = id; p.used |= 1 << id; p.buffer = 0; if (dir) p.face = dir; }
    }
    const m = moveOf(p.kind, p.move), t = timing(p.kind, m, p.quick), big = p.move === M.BIG ? BIG[p.kind] : null;
    if (m.charges && p.time === Math.max(1, t.start - 4) && (input & IN.HEAVY) && p.charge < CHARGE_MAX) {
      p.charge++;
      if (p.charge === CHARGE) say('charged');
    } else p.time++;
    if (p.ground) p.vx = toward(p.vx, 0, FRICTION);
    else if (dir && !big) p.vx = toward(p.vx, dir * slowed(p, p.run), f.airAccel >> 1);
    // Shadow Blade: a full charge sends a crescent ahead.
    if (p.c_blade && m.charges && p.time === t.start && isCharged(p)) addThing(s, i, 'crescent', p.x + p.face * 24 * ONE, p.y - 18 * ONE, { vx: p.face * px(7.5), damage: 58, w: 11, h: 22 });
    if (p.time === Math.max(1, t.start - 3) && m.step) {
      p.vx = p.face * div(px(m.step) * (big && big.fast ? 135 : 100), 100);
      if (big && big.rise) { p.vy = -big.rise; p.ground = 0; p.coyote = 0; }
    }
    // Once a hit lands you can go straight into the next attack.
    if (p.landed === 1 && p.time > t.start) {
      // Any normal hit can lead into a special.
      if (p.wantFor && p.want >= M.SPECIAL && p.move !== M.BIG && p.move !== M.THROW) { startMove(s, i, input, dir, say); return; }
      const go = p.wantFor ? nextAttack(p) : 0;
      if (go) {
        const used = p.used | (1 << go), way = dirOf(p.wantIn);
        if (go === M.BIG) { p.face = p.motionDir; p.motion = 0; } else if (way) p.face = way;
        if (MOVES[go].air && MOVES[go].light) p.airHits++;
        begin(p, go);
        p.used = used; p.linked = 1; p.buffer = 0;
        say('swing'); return;
      }
      // Dash after them. It ends the attack early.
      if (p.dashWant && p.hitIt && p.chased < CHASES && (p.ground || p.airDash) && p.move !== M.BIG && p.move !== M.THROW) {
        p.chased++; p.move = 0; p.airHits = 0; startDash(s, i, f, say); return;
      }
      // Jump after a launcher or an air hit to chase them.
      if (p.buffer && m.chase && (p.ground || p.airJumps)) {
        if (!p.ground) p.airJumps--;
        p.vy = -part(p.ground ? f.jump : f.airJump, p.leap); p.ground = 0; p.coyote = 0; p.buffer = 0; p.rising = 0; p.move = 0; p.airHits = 0;
        p.vx = dir ? dir * (p.run >> 1) : 0;
        say('jump'); return;
      }
    }
    if (p.time >= t.start + t.on + t.end) p.move = 0;
  }
  function addThing(s, owner, type, x, y, more) {
    const d = THINGS[type];
    const old = s.things.filter((o) => o.type === type && o.maker === owner);
    const me = s.players[owner], most = d.most + (type === 'rune' && me.c_dark || type === 'web' && me.c_sticky ? 2 : type === 'moon' && me.c_twins ? 1 : type === 'pillar' && me.c_fault ? 20 : 0);
    if (old.length >= most) s.things.splice(s.things.indexOf(old[0]), 1);
    const o = Object.assign({
      type, owner, maker: owner, x, y, vx: 0, vy: 0, w: d.w, h: d.h, age: 0, life: d.life, face: s.players[owner].face,
      size: 1, damage: 0, hot: 1, wait: 0, held: 0, done: 0, stuck: 0, burst: 0, d1: 0, d2: 0, q1: 0, q2: 0, act: 0, time: 0, zap: 0,
    }, more);
    s.things.push(o);
    return o;
  }
  // The dung ball leaves the beetle. hot: it can hurt someone.
  function dropBall(s, i, vx, vy, hot) {
    const p = s.players[i], r = ballSize(p.ball), f = FIGHTERS[p.kind];
    if (!p.ball) return;
    addThing(s, i, 'dung', p.x + p.face * (f.w >> 1) * ONE, p.y - ((f.h * ONE) >> 1), { vx, vy, hot, size: p.ball, w: r, h: r });
    p.ball = 0;
  }
  const overlaps = (o, b) => (o.x >> 8) + o.w >= b.x0 && (o.x >> 8) - o.w <= b.x1 && (o.y >> 8) + o.h >= b.y0 && (o.y >> 8) - o.h <= b.y1;
  function body(p) {
    const f = FIGHTERS[p.kind], x = p.x >> 8, y = p.y >> 8;
    return { x0: x - (f.w >> 1), x1: x + (f.w >> 1), y0: y - f.h, y1: y };
  }
  const meets = (a, b) => a.x1 >= b.x0 && a.x0 <= b.x1 && a.y1 >= b.y0 && a.y0 <= b.y1;

  function stepThings(s, events, live) {
    const gone = new Set();
    const say = (type, o, player, extra) => events.push(Object.assign({ type, player, x: o.x, y: o.y, dir: o.vx < 0 ? -1 : 1, thing: o.type, size: o.size }, extra));
    // Everything a thing may touch. See specials.js.
    const tools = (o) => {
      const me = s.players[o.owner], foe = s.players[1 - o.owner];
      return {
        s, o, me, foe, live, safe: isSafe,
        over: (p) => overlaps(o, body(p)),
        touches: (box) => meets(box, body(foe)),
        spawn: (type, x, y, more) => addThing(s, o.owner, type, x, y, more || {}),
        // Wraps the enemy up in this web.
        wrap() {
          const time = o.small ? COCOON >> 1 : COCOON;
          Object.assign(foe, { cocoon: time, stun: time + 1, splat: 0, bounce: 0, pinned: 0, toRoot: 0, launched: 0, vx: 0, vy: 0, ground: 0, coyote: 0, x: o.x, y: Math.min(o.y + ((FIGHTERS[foe.kind].h * ONE) >> 1), MAP.ground * ONE) });
          events.push({ type: 'cocoon', player: 1 - o.owner, x: foe.x, y: o.y, dir: foe.face });
        },
        fx: (fx, more) => events.push(Object.assign({ type: 'fx', fx, player: o.owner, kind: me.kind, x: o.x, y: o.y, dir: o.vx < 0 ? -1 : 1, thing: o.type }, more)),
        hurt: (m, dir) => (live && canHit(foe) ? land(s, events, { by: o.owner, m, id: 0, thing: o.type, face: dir, src: o, x: o.x, y: o.y }) : null),
      };
    };
    // Attacks can hit things too.
    if (live) s.players.forEach((p, i) => {
      let cold = 0;
      for (const { box } of areas(p)) for (const o of s.things) {
        if (o.wait || gone.has(o) || !overlaps(o, box)) continue;
        if (o.type === 'dung') {
          if (i !== o.maker && moveOf(p.kind, p.move).breaks) { gone.add(o); say('crumble', o, i); continue; }
          o.owner = i; o.hot = 1; o.wait = 6; o.age = 0;
          o.vx = p.face * px(7); o.vy = -px(1.6);
          say('knock', o, i);
        } else if (o.owner !== i && THINGS[o.type].clash && !o.ride) {
          gone.add(o); say('crumble', o, i);
          if (THINGS[o.type].broken) THINGS[o.type].broken(tools(o));
          if (o.type === 'ice' && !isSafe(p)) cold = 1;
        }
      }
      if (cold) { p.chill = CHILL; events.push({ type: 'chill', player: i, x: p.x, y: p.y, dir: p.face }); }
    });
    for (const o of s.things.slice()) {
      if (gone.has(o)) continue;
      const d = THINGS[o.type], me = s.players[o.owner], foe = s.players[1 - o.owner];
      const face = d.hit && d.hit.out || !o.vx ? (foe.x >= o.x ? 1 : -1) : o.vx > 0 ? 1 : -1;
      const k = tools(o);
      o.age++;
      if (o.wait) o.wait--;
      if (o.type === 'dung') {
        rollBall(s, o);
        carry(s, o, events, live);
        if (o.burst) { gone.add(o); say('crumble', o, o.owner); continue; }
        // The beetle picks his ball back up by touching it, unless someone just hit it at him.
        const maker = s.players[o.maker];
        if (!maker.ball && !maker.stun && !maker.move && o.age > 24 && (!o.hot || o.owner === o.maker) && overlaps(o, body(maker))) { maker.ball = o.size; gone.add(o); say('pickup', o, o.maker); continue; }
      } else if (d.step) d.step(k);
      if (o.life && o.age >= o.life) { gone.add(o); if (d.onEnd) d.onEnd(k); say('fade', o, o.owner); continue; }
      if (!live || !o.hot || o.done || o.wait || !(d.hit || o.type === 'dung')) continue;
      if (d.from && o.age < d.from || d.to && o.age > d.to || !k.over(foe) || !canHit(foe)) continue;
      if (d.trigger) { o.life = o.age; gone.add(o); d.onEnd(k); say('fade', o, o.owner); continue; }
      let m = d.hit;
      if (o.type === 'dung') m = { damage: 22 * (1 + o.size), stun: 30, push: [3, 4], breaks: o.size === BALL_MAX ? 1 : 0, splat: o.size === BALL_MAX ? 1 : 0 };
      else if (o.damage || o.up || o.big) m = Object.assign({}, m, o.damage ? { damage: o.damage } : null, o.up ? { push: [0.5, 7.2], stun: 44 } : null, o.big ? { push: [5, 6.5], breaks: 1, quiet: 1, stun: 50 } : null);
      const r = k.hurt(m, face), hit = r === 'hit' || r === 'break';
      if (d.silk && hit) gainSilk(me, 1);
      if (r === 'parry' && d.clash) { gone.add(o); say('crumble', o, 1 - o.owner); continue; }
      if (d.every) o.wait = d.every; else o.done = 1;
      if (d.onHit) d.onHit(k, r);
      // Fertilizer
      if (o.type === 'dung' && hit && s.players[o.maker].c_bloom && o.owner === o.maker) addThing(s, o.maker, 'flower', o.x, o.y - 6 * ONE, {});
      if (o.type === 'dung') { o.vx = -div(o.vx, 3); o.vy = -px(3); o.hot = 0; o.age = 0; o.done = 0; } else if (!d.keep) gone.add(o);
    }
    s.things = s.things.filter((o) => !gone.has(o));
  }
  function gainSilk(p, n) { if (p.kind === 'narendra') p.silk = Math.min(SILK, p.silk + n); }
  function gainEnergy(p, n) {
    p.spare += n * p.charm;
    p.energy = Math.min(ENERGY, p.energy + div(p.spare, 100)); p.spare %= 100;
  }
  // A thrown ball with someone stuck in it bursts on a wall, after a long fall, or when it stops.
  function carry(s, o, events, live) {
    const q = s.players[1 - o.maker];
    if (!q.trapped || o.age < 2) return;
    const x0 = leftAt(clamp(o.y >> 8, MAP.wallTop, MAP.ground)) + o.w + 1, x1 = wallAt(MAP.rightWall, clamp(o.y >> 8, 0, MAP.ground)) - o.w - 1;
    const wall = o.x <= x0 * ONE || o.x >= x1 * ONE, crash = o.act;
    if (!wall && !crash && o.hot && o.age < 110) return;
    q.trapped = 0; q.cocoon = 0; q.stun = 1; o.burst = 1;
    if (live && (o.hot || wall || crash)) land(s, events, { by: o.maker, m: { damage: 150, stun: 46, push: [wall ? -2.4 : 1.6, 6.4], breaks: 1, any: 1 }, id: 0, thing: 'dung', face: o.vx < 0 ? -1 : 1, src: o, x: o.x, y: o.y });
  }
  function rollBall(s, o) {
    const r = o.h * ONE, from = o.y + r, maker = s.players[o.maker];
    // Magnet Dung: once it's done rolling, it comes back.
    const pull = maker.c_magnet && !maker.ball && o.age > 30 && (!o.hot || o.owner === o.maker && o.age > 70);
    if (pull) { o.hot = 0; o.vx = toward(o.vx, (maker.x > o.x ? 1 : -1) * px(2.6), px(0.3)); }
    o.vy = Math.min(o.vy + px(0.28), px(7));
    o.x += o.vx; o.y += o.vy;
    const y = clamp(o.y >> 8, MAP.wallTop, MAP.ground), lo = wallAt(MAP.leftWall, y) * ONE + r, hi = wallAt(MAP.rightWall, y) * ONE - r;
    if (o.x < lo) { o.x = lo; o.vx = Math.abs(div(o.vx * 3, 5)); }
    if (o.x > hi) { o.x = hi; o.vx = -Math.abs(div(o.vx * 3, 5)); }
    if (o.y - r < MAP.ceiling * ONE) { o.y = MAP.ceiling * ONE + r; o.vy = Math.abs(o.vy); }
    if (o.vy < 0) return;
    const top = platformAt(o.x, 0, from, o.y + r), floor = o.y + r >= groundAt(o.x) ? groundAt(o.x) : top ? top.y * ONE : 0;
    if (!floor) return;
    o.y = floor - r;
    if (floor > MAP.ground * ONE) { o.vy = -px(9); o.vx = (o.x < MAP.width * ONE >> 1 ? 1 : -1) * px(1.6); return; } // the leaves throw it back
    if (o.vy > px(5.5)) o.act = 1; // hit the floor hard
    o.vy = o.vy > px(1.6) ? -div(o.vy, 2) : 0;
    if (pull && maker.y < o.y - 40 * ONE && Math.abs(maker.x - o.x) < 60 * ONE) o.vy = -px(6.6);
    o.vx = toward(o.vx, 0, px(0.05));
    if (Math.abs(o.vx) < px(1.4)) o.hot = 0;
  }

  // Everything a player can hit right now: [{ box, m, k }]. k is which window of a special it is.
  function areas(p) {
    if (!p.move) return [];
    const m = moveOf(p.kind, p.move), x = p.x >> 8, y = p.y >> 8, found = [];
    if (!m.special) { const box = hitBox(p); return box ? [{ box, m, k: -1 }] : []; }
    (m.hits || []).forEach((h, k) => {
      if (h.stage !== undefined && h.stage !== p.stage || !within(h.at, p.time)) return;
      const [back, front, low, high] = h.box;
      found.push({ box: { x0: p.face > 0 ? x + back : x - front, x1: p.face > 0 ? x + front : x - back, y0: y - high, y1: y - low }, m: h, k });
    });
    return found;
  }
  // The area an attack can hit right now, in whole map pixels, or null.
  function hitBox(p) {
    const m = p.move ? moveOf(p.kind, p.move) : null;
    if (!m || !m.box) return null;
    const t = timing(p.kind, m, p.quick);
    if (p.time < t.start || p.time >= t.start + t.on) return null;
    return areaOf(p, p.move);
  }
  function areaOf(p, id) {
    const m = moveOf(p.kind, id), f = FIGHTERS[p.kind], half = f.w >> 1, x = p.x >> 8, y = p.y >> 8;
    const far = half + m.box[1] + (p.reach === undefined ? f.reach : p.reach) + (id === M.BIG ? BIG[p.kind].reach | 0 : 0), near = m.both ? -far : half + m.box[0];
    return {
      x0: p.face > 0 ? x + near : x - far, x1: p.face > 0 ? x + far : x - near,
      y0: y - (m.flat || f.h + m.box[3]), y1: y - m.box[2],
    };
  }
  function throwWay(p) {
    const held = p.prev, dir = dirOf(held);
    return held & (IN.JUMP | IN.UP) ? THROWS.up : held & IN.DOWN ? THROWS.down : dir === -p.face ? THROWS.back : null;
  }
  function strike(s, events) {
    if (MAP.lamp) s.players.forEach((p, i) => ring(s, p, i, events));
    // Look at both players first, so two attacks at the same moment both count.
    const hits = [];
    s.players.forEach((p, i) => {
      const q = s.players[1 - i];
      if (!canHit(q)) return;
      for (const { box, m, k } of areas(p)) {
        if (k < 0 ? p.landed : m.every ? (p.time - m.at[0]) % m.every : (p.bits >> k) & 1) continue;
        if (!meets(box, body(q)) || m.grabs && (!q.ground || q.stun)) continue;
        hits.push({ p, q, i, k, m: m.grabs ? Object.assign({}, m, throwWay(p)) : m, id: p.move, charged: isCharged(p), face: m.out ? (q.x >= p.x ? 1 : -1) : p.face });
      }
    });
    for (const { p, q, i, k, m, id, charged, face } of hits) {
      if (!canHit(q)) continue;
      if (k >= 0 && !m.every) p.bits |= 1 << k;
      p.landed = 1;
      const high = !q.ground;
      const r = land(s, events, { by: i, m, id, charged, face, src: p, x: (q.x + p.x) >> 1, y: q.y - ((FIGHTERS[q.kind].h * ONE) >> 1) });
      const hit = r === 'hit' || r === 'break';
      if (hit) p.hitIt = 1;
      if (hit && k < 0) {
        const heavy = MOVES[id].breaks && id !== M.BIG;
        if (id !== M.THROW && id !== M.BIG) p.lastMove = id;
        if (p.c_echo && !p.echoWait && (heavy || id === M.L3)) { p.echoWait = 60; addThing(s, i, 'echo', p.x, p.y - 17 * ONE, { act: id, delay: 18, share: 34, near: 1 }); }
        if (p.c_thunder && heavy && high && !p.thunderWait) { p.thunderWait = 100; addThing(s, i, 'thunder', q.x, 134 * ONE, {}); }
      }
      if (r === 'hit' && p.c_rolled && id === M.roller && q.health > 0 && !q.holdRest) trap(s, i, events);
      if (r === 'block' && k < 0) p.vx = -face * px(1);
      if (m.hop && r && r !== 'parry') { p.vy = -px(m.hop); p.fast = 0; }
      if (r === 'counter' || r === 'absorb') p.landed = 2; // nothing to follow up on
      if ((r === 'hit' || r === 'break') && !m.multi) gainSilk(p, 2);
    }
  }
  // Someone gets hit, by an attack or by a thing. Says what came of it.
  function land(s, events, { by: i, m, id, thing, charged, face, src, x, y }) {
    const p = s.players[i], q = s.players[1 - i], f = FIGHTERS[p.kind];
    const say = (type, extra) => events.push(Object.assign({ type, player: 1 - i, x, y, dir: face, move: id, thing, multi: m.multi | 0 }, extra));
    const doing = q.move && !m.grabs ? MOVES[q.move] : null;
    if (doing && within(doing.counter, q.time)) {
      say('counter');
      doing.countered(context(s, 1 - i, events, 0, 0, 0));
      return 'counter';
    }
    // A parry: nothing happens to you, and the attacker is left open.
    if (q.parry && !q.stun && !m.grabs) {
      Object.assign(q, { parry: 0, parryRest: 0, parried: 14, lag: PARRY_FREE, mercy: 8, vx: 0, block: 0, dash: 0, wantFor: 0, face: src.x >= q.x ? 1 : -1 });
      if (!thing && !m.quiet && p.move) {
        Object.assign(p, { move: 0, hidden: 0, charge: 0, lag: PARRY_STUCK, wantFor: 0, vx: (p.x < q.x ? -1 : 1) * px(2.4) });
        if (!p.ground) p.vy = -px(2);
      }
      gainEnergy(q, 12);
      if (q.c_mirror) addThing(s, 1 - i, 'crescent', q.x + q.face * 12 * ONE, q.y - ((FIGHTERS[q.kind].h * ONE) >> 1), { vx: q.face * px(6.5) });
      say('parry');
      return 'parry';
    }
    if (doing && within(doing.absorb, q.time)) { q.stored += m.damage; say('absorb'); return 'absorb'; }

    const guarding = q.block && !m.grabs && (m.any || q.face === -face);
    if (guarding && m.breaks) { q.guard = charged || m.quiet ? 0 : q.guard - (q.bare || q.wolf ? 2 : 1); q.guardWait = GUARD_WAIT; }
    const broke = guarding && q.guard <= 0;
    if (guarding && !broke) {
      q.lag = m.breaks ? 13 : 9;
      q.vx = face * px(m.multi ? 0.8 : m.breaks ? 2.6 : 1.8);
      if (!m.quiet) gainEnergy(p, m.multi ? 1 : 4);
      // Thorn Coat
      if (q.c_thorns && !thing && !m.quiet) { p.health = Math.max(1, p.health - (m.breaks ? 26 : m.multi ? 5 : 16)); p.calm = 0; events.push({ type: 'prick', player: i, x: p.x, y: p.y, dir: -face }); }
      say('block', { heavy: m.breaks | 0 });
      return 'block';
    }
    if (broke) { q.guard = q.guardMax; q.guardWait = 0; }

    // A hit that repeats, like a spin, doesn't tire the combo out. Every other hit makes the next one weaker.
    q.combo++;
    if (!m.multi || !q.wear) q.wear++;
    let damage = div(div(m.damage * p.power, 100) * damageScale(q.wear), 100);
    if (charged) damage = div(damage * 3, 2);
    if (broke) damage >>= 1;
    if (s.boss && i === 0) {
      p.best = Math.max(p.best, q.combo + 1);
      if (!m.quiet) gainEnergy(p, 3 + (damage >> 3));
      return dent(s, i, q, damage, say);
    }
    const armored = doing && q.health > 0 && (q.move === M.BIG && BIG[q.kind].armor || within(doing.armor, q.time) && !q.stage || q.mask === 1 && doing.breaks && q.time > 2 || doing.armorHold && q.charge > 0 && !q.stage) && !(m.quiet && m.breaks);
    if (armored) damage >>= 1;
    q.health = Math.max(m.multi && m.quiet || armored || s.dev && s.dev[1 - i].safe ? 1 : 0, q.health - damage);
    q.calm = 0; s.quiet = 0;
    // Just a Log: the blow that would end it hits a log instead.
    if (q.health <= 0 && q.c_lastlog && !q.saved) {
      addThing(s, 1 - i, 'log', q.x, q.y - 14 * ONE, { vy: -px(2) });
      Object.assign(q, { saved: 1, health: div(q.maxHealth, 16), stun: 0, move: 0, roll: 0, combo: 0, wear: 0, launched: 0, pinned: 0, bounce: 0, splat: 0, burn: 0, rooted: 0, toRoot: 0, hidden: 0, charge: 0, mercy: 50, vx: 0, vy: 0, ground: 0, coyote: 0, x: clamp(p.x - p.face * 40 * ONE, (MAP.deck ? 130 : 60) * ONE, (MAP.deck ? 434 : 480) * ONE), y: Math.min(p.y, (MAP.ground - 4) * ONE) });
      q.face = p.x >= q.x ? 1 : -1;
      say('saved');
      return 'counter';
    }
    p.best = Math.max(p.best, q.combo);
    if (!m.quiet) gainEnergy(p, 3 + (damage >> 3));
    gainEnergy(q, damage >> 3);
    if (armored) { q.combo = 0; q.wear = 0; say('armor', { damage }); return 'armor'; }

    // Royal Guard: the nest on her back falls off after two hits on her.
    const nest = !m.multi && s.things.find((o) => o.ride && o.maker === 1 - i);
    if (nest && ++nest.held >= 2) nest.burst = 1;
    // Hungry Bite
    if (m.grabs && p.c_leech) { p.health = Math.min(p.maxHealth, p.health + 45); events.push({ type: 'heal', player: i, x: p.x, y: p.y, dir: p.face }); }
    // A strong hit or a throw knocks the dung ball loose.
    if (q.kind === 'defeater' && q.ball && (m.breaks || m.grabs)) dropBall(s, 1 - i, face * px(1.5), -px(4), 0);
    q.stun = broke ? 42 : Math.max(8, m.stun - Math.max(0, q.wear - 7) * 2);
    q.move = 0; q.roll = 0; q.lag = 0; q.block = 0; q.fast = 0; q.rising = 0; q.wantFor = 0; q.hidden = 0; q.charge = 0; q.airUsed = 0; q.face = -face;
    q.cocoon = 0; q.rooted = 0; q.toRoot = 0; q.dash = 0; q.parry = 0; q.sticky = m.multi | 0; q.pinned = m.pin | 0; q.bounce = m.bounce | 0; q.splat = q.holdRest ? 0 : m.splat | 0;
    if (m.drag) {
      q.vx = src.vx; q.vy = src.ground || thing ? -px(1.4) : src.vy - px(0.3);
    } else if (m.hold) {
      q.vx = face * px(m.push[0]); q.vy = m.push[1] ? -px(m.push[1]) : q.ground ? 0 : -px(1.1);
    } else {
      q.vx = face * px(broke ? 1 : m.push[0]);
      // A spike sends them down. Someone already on the floor pops up instead.
      if (!broke && m.push[1] < 0 && q.ground) { q.vy = -px(5); q.bounce = 0; } else if (!broke && (m.push[1] || !q.ground)) q.vy = -px(m.push[1] || 2.4);
    }
    if (q.combo === 1) q.wasRooted = 0;
    if (m.root && !broke && !q.wasRooted && !q.holdRest && q.health > 0) {
      // Planted in the floor: right now if they stand on it, or as soon as they hit it.
      q.wasRooted = 1; q.bounce = 0; q.vx = 0;
      if (q.ground) { q.vy = 0; plant(q); say('root', { x: q.x, y: q.y }); } else q.toRoot = 1;
    }
    if (p.shove !== 100 && !broke) { q.vx = part(q.vx, p.shove); q.vy = part(q.vy, p.shove); }
    if (!broke && q.vy < 0) { q.ground = 0; q.coyote = 0; q.launched = 1; }
    if (p.c_ember && m.light && p.linked) q.burn = BURN;
    // Do Not Lick
    if (q.c_toxin && !thing && !m.quiet && !p.burn) { p.burn = BURN; p.venom = 1; events.push({ type: 'fx', fx: 'toxin', player: 1 - i, kind: q.kind, x: p.x, y, dir: -face }); }
    if (q.health <= 0) { q.stun = 200; q.pinned = 0; q.bounce = 1; q.vx = face * px(5); q.vy = -px(5); q.ground = 0; q.launched = 1; }
    say(broke ? 'break' : m.grabs ? 'throw' : 'hit', { damage, combo: q.combo, hard: damage > 45 || m.breaks ? 1 : 0 });
    return broke ? 'break' : 'hit';
  }
  function plant(p) { p.rooted = ROOT; p.stun = ROOT; p.toRoot = 0; p.bounce = 0; p.launched = 0; p.vx = 0; }
  // Rounds: get ready, fight until someone drops, choose cards, and again.
  function referee(s, inputs, events) {
    const [a, b] = s.players;
    if (s.practice) {
      for (const p of s.players) if (!p.stun && ++p.calm > 45) { p.health = p.maxHealth; p.saved = 0; }
      // In practice, energy and silk come back when nobody has been hit for a moment.
      if (++s.quiet > 75) for (const p of s.players) { p.energy = ENERGY; p.silk = SILK; }
      return;
    }
    if (s.phase === 1 && (a.health <= 0 || b.health <= 0)) {
      s.phase = 2;
      s.winner = a.health > 0 ? 0 : b.health > 0 ? 1 : -1; // both down: nobody scores
      if (s.winner >= 0) s.wins[s.winner]++;
      s.timer = matchWon(s) ? finish(s) : KO_TIME;
      events.push({ type: 'ko', player: s.winner, x: a.x, y: a.y, dir: 1 });
    } else if (s.phase === 0 || s.phase === 2) {
      if (--s.timer > 0) return;
      if (s.phase === 0) { s.phase = 1; events.push({ type: 'fight', player: 0, x: 0, y: 0, dir: 1 }); }
      else if (matchWon(s)) s.phase = 3;
      else {
        const n = s.rules.cards;
        if (n) deal(s, [0, 1].map((i) => (s.rules.loserOnly && s.winner === i ? 0 : n)));
        else nextRound(s);
      }
    } else if (s.phase === 4) choose(s, inputs, events);
    else if (s.phase === 5) {
      s.players.forEach((p, i) => { const input = inputs[i] | 0; if (input & ~s.tapped[i] & (IN.LIGHT | IN.HEAVY | IN.SPECIAL)) s.skip[i] = 1; s.tapped[i] = input; });
      if (--s.timer <= 0 || (s.skip[0] && s.skip[1])) { s.phase = 0; s.timer = READY; }
    }
  }
  // How long the end of the match takes. A boss goes down slower.
  const finish = (s) => (s.boss && s.winner === 0 ? 66 + Boss.of(s.boss.id).fall : FINISH);
  const matchWon = (s) => s.winner >= 0 && s.wins[s.winner] >= s.rules.wins;
  function intro(s) { s.phase = 5; s.timer = INTRO; s.skip = [0, 0]; s.tapped = [-1, -1]; }
  function nextRound(s) {
    const energy = s.players.map((p) => p.energy);
    s.phase = 0; s.timer = READY; s.pick = null; s.things = [];
    s.round++; s.winner = -1;
    s.tide = 0; s.water = 0; s.lamp = newLamp();
    s.players = s.players.map((p, i) => Object.assign(makePlayer(p.kind, i ? 360 : 200, i ? -1 : 1, s.cards[i], s.rules, s.dev && s.dev[i]), { energy: energy[i] }));
    if (s.round === 1) intro(s);
  }
  // Both players choose at the same time. Before the first round s.round is 0. left: how many cards this player may still take.
  // asking: the card that needs one more choice, such as which spell goes into the mines.
  // better: how many cards they skipped last time, so that many are better now. lucky: this hand is one of those. After the last card comes one more place to stand on: skipping.
  function deal(s, amounts) {
    s.phase = 4;
    s.pick = amounts.map((left, i) => ({ left, total: left, at: 0, age: 0, prev: -1, lost: s.round && s.winner !== i ? 1 : 0, lucky: 0, better: left ? s.lucky[i] : 0, skipped: 0, asking: '', offers: [] }));
    s.pick.forEach((q, i) => { if (q.left) { s.lucky[i] = 0; hand(s, i); } });
  }
  function hand(s, i) {
    const q = s.pick[i];
    q.lucky = q.better ? 1 : 0;
    if (q.lucky) q.better--;
    q.offers = Cards.offer(s, i, q.lost, q.lucky);
  }
  function choose(s, inputs, events) {
    s.pick.forEach((q, i) => {
      if (!q.left) return;
      const input = inputs[i] | 0, hit = input & ~q.prev, size = q.asking ? Cards.CARDS[q.asking].choices.length : q.offers.length ? q.offers.length + 1 : 0;
      q.prev = input; q.age++;
      if (hit & IN.RIGHT) q.at = (q.at + 1) % size;
      if (hit & IN.LEFT) q.at = (q.at + size - 1) % size;
      const click = (hit >> PICK_BIT) & 31;
      let take = q.age > 20 && hit & (IN.LIGHT | IN.HEAVY) ? 1 : 0;
      for (let n = 0; n < size; n++) if ((click >> n) & 1) { q.at = n; take = 1; }
      if (!size) { q.left = 0; return; }
      if (!take) return;
      if (!q.asking && q.at === q.offers.length) { // no card now, better ones next time
        s.lucky[i]++; q.skipped = 1; q.left--; q.at = 0; q.age = 0;
        events.push({ type: 'skip', player: i, x: 0, y: 0, dir: 1 });
        if (q.left) hand(s, i);
        return;
      }
      const id = q.asking || q.offers[q.at];
      if (!q.asking && Cards.CARDS[id].choices) { q.asking = id; q.at = 0; return; }
      Cards.add(s.cards[i], id, q.asking ? q.at + 1 : 0);
      events.push({ type: 'card', player: i, x: 0, y: 0, dir: 1, card: id });
      q.asking = ''; q.left--; q.at = 0; q.age = 0;
      if (q.left) hand(s, i);
    });
    if (s.pick.every((q) => !q.left)) nextRound(s);
  }

  function move(p, f, say) {
    const half = (f.w * ONE) >> 1;
    const oldY = p.y;
    const aboveCliff = !!MAP.cliffTop && oldY <= cliffY(p.x) + 3 * ONE;
    p.x += p.vx;
    if (!p.ground) p.y += p.vy;

    // Walls
    p.wall = 0;
    const feet = p.y >> 8, head = feet - f.h;
    let left = 0;
    if (!aboveCliff) for (const y of [feet, feet - (f.h >> 1), head]) if (y >= MAP.wallTop) left = Math.max(left, wallAt(MAP.leftWall, y));
    const right = Math.min(wallAt(MAP.rightWall, feet), wallAt(MAP.rightWall, head));
    const minX = left * ONE + half, maxX = right * ONE - half;
    const touching = 2 * ONE;
    if (p.x <= minX + touching) {
      if (p.x < minX) { p.x = Math.min(minX, Math.max(p.x, minX - 16 * ONE) + 8 * ONE); bump(p, 1, say); }
      if (left) p.wall = -1;
    } else if (p.x >= maxX - touching) {
      if (p.x > maxX) { p.x = maxX; bump(p, -1, say); }
      p.wall = 1;
    }
    if (p.y < MAP.ceiling * ONE) { p.y = MAP.ceiling * ONE; if (p.vy < 0) p.vy = 0; }

    // Floors
    const was = p.ground;
    let land = 0, floor = 0;
    const firm = !MAP.deck || p.x > MAP.deck.x0 * ONE - (half >> 1) && p.x < MAP.deck.x1 * ONE + (half >> 1);
    const onCliff = aboveCliff && p.x < MAP.cliffTop.x1 * ONE + (half >> 1);
    if (was) {
      if (was === 1) { if (firm) { land = 1; floor = MAP.ground * ONE; } }
      else if (was === 3 && onCliff) { land = 3; floor = cliffY(p.x); }
      else if (was === 2 && platformAt(p.x, half, p.y, p.y)) { land = 2; floor = p.y; }
    } else if (p.vy >= 0) {
      if (p.y >= MAP.ground * ONE && firm && (!MAP.deck || oldY <= MAP.ground * ONE)) { land = 1; floor = MAP.ground * ONE; }
      else if (onCliff && p.y >= cliffY(p.x)) { land = 3; floor = cliffY(p.x); }
      else if (!p.drop) {
        const hit = platformAt(p.x, half, oldY, p.y);
        if (hit) { land = 2; floor = hit.y * ONE; }
      }
    }
    if (land && !was && p.stun && p.toRoot && p.health > 0) {
      p.y = floor; p.vy = 0; p.ground = land; p.airJumps = p.jumps; p.airRoll = 1; p.airDash = p.airDashes; p.airUsed = 0;
      plant(p); say('root');
      return;
    }
    if (land && !was && p.stun && p.bounce) { // off the floor and back into the combo
      p.y = floor; p.vy = -px(5.6); p.bounce = 0;
      say('bounce');
      return;
    }
    p.ground = land;
    if (land) {
      p.y = floor; p.vy = 0; p.fast = 0; p.wall = 0;
      p.airJumps = p.jumps; p.airRoll = 1; p.airDash = p.airDashes; p.bellies = 0; p.fly = FLY; p.cling = 0;
      p.airHits = 0; p.hover = HOVER; p.airUsed = 0; p.airJumped = 0;
      if (!was) {
        say('land');
        if (p.move && MOVES[p.move].air) { p.lag = MOVES[p.move].lag; p.move = 0; }
        // After being knocked down you get a moment to stand up.
        if (p.stun && p.launched && p.sticky && p.health > 0) p.launched = 0; // still caught in a spin or a beam
        else if (p.stun && p.launched && p.health > 0) { p.stun = 0; p.combo = 0; p.wear = 0; p.launched = 0; p.splat = 0; p.pinned = 0; p.lag = 12; p.mercy = 24; p.vx >>= 1; }
      }
    }
  }
  // Where the ground is at x, in 1/256 pixels. Beside the deck it's far down, out of sight.
  const groundAt = (x) => (MAP.deck && (x < MAP.deck.x0 * ONE || x > MAP.deck.x1 * ONE) ? MAP.deck.fall + 20 : MAP.ground) * ONE;
  const leftAt = (y) => (y < MAP.wallTop ? 0 : wallAt(MAP.leftWall, y));
  function platformAt(x, half, from, to) {
    for (const s of MAP.platforms) {
      if (from <= s.y * ONE && to >= s.y * ONE && x > s.x0 * ONE - (half >> 1) && x < s.x1 * ONE + (half >> 1)) return s;
    }
    return null;
  }
  // Someone who was hit bounces off a wall. Everyone else just stops.
  function bump(p, away, say) {
    if (p.vx * away >= 0) return;
    if (p.stun && p.splat) { // stuck to the wall for a moment
      p.splat = 0; p.pinned = 34; p.stun = Math.max(p.stun, 50); p.vx = 0; p.vy = 0;
      say('splat');
      return;
    }
    p.vx = p.stun ? -div(p.vx * 3, 4) : 0;
  }

  // ---- What moves on a map ----
  // act: 0 hangs there, 1 shakes, 2 falls, 3 lies on the floor, 4 goes back up. down: how far it has come. met: who it hit on the way, one bit each.
  const newLamp = () => ({ act: 0, time: 0, hurt: 0, wait: 0, down: 0, vy: 0, met: 0 });
  // Only while you fight: nothing moves before a round starts or after a knockout.
  function stepMap(s, events) {
    if (MAP.water) {
      const was = s.players.map((p) => p.wet);
      s.water = Maps.depth(MAP.water, ++s.tide);
      const top = MAP.ground * ONE - s.water;
      s.players.forEach((p, i) => {
        p.wet = s.water && p.y - 10 * ONE > top ? 1 : 0;
        if (p.wet && !was[i] && p.vy > px(1.5)) events.push({ type: 'wade', player: i, x: p.x, y: top, dir: p.face });
      });
    }
    if (MAP.lamp) stepLamp(s, events);
  }
  function stepLamp(s, events) {
    const L = MAP.lamp, o = s.lamp, say = (type) => events.push({ type, player: 0, x: L.x * ONE, y: L.y * ONE + o.down, dir: 1 });
    if (o.wait) o.wait--;
    if (!o.act) return;
    o.time++;
    if (o.act === 1) { if (o.time > L.shake) { o.act = 2; o.time = 0; o.vy = 0; o.met = 0; say('snapped'); } } else if (o.act === 2) {
      o.vy = Math.min(o.vy + px(0.5), px(10)); o.down += o.vy;
      const most = (MAP.ground - L.bottom - L.y) * ONE, y = L.y + (Math.min(o.down, most) >> 8), box = { x0: L.x - L.half, x1: L.x + L.half, y0: y, y1: y + L.bottom };
      s.players.forEach((q, i) => {
        if (o.met >> i & 1 || !canHit(q) || !meets(box, body(q))) return;
        o.met |= 1 << i;
        const face = q.x < L.x * ONE ? -1 : 1;
        land(s, events, { by: 1 - i, m: { damage: L.damage, stun: 46, push: [2.4, 5.4], any: 1, quiet: 1 }, id: 0, thing: 'lamp', face, src: { x: L.x * ONE, y: y * ONE, vx: 0, vy: 0 }, x: q.x, y: q.y - 16 * ONE });
      });
      if (o.down >= most) { o.down = most; o.act = 3; o.time = 0; say('crashed'); }
    } else if (o.act === 3) { if (o.time > L.lies) { o.act = 4; o.time = 0; } } else {
      o.down = Math.max(0, o.down - px(1.1));
      if (!o.down) Object.assign(o, newLamp());
    }
  }
  // Strong attacks that touch the chandelier. Each swing counts once.
  function ring(s, p, i, events) {
    const L = MAP.lamp, o = s.lamp;
    if (o.act || o.wait) return;
    const box = { x0: L.x - L.half, x1: L.x + L.half, y0: L.y, y1: L.y + L.bottom };
    if (!areas(p).some(({ box: b, m }) => !m.grabs && (m.breaks || m.damage >= 60) && meets(b, box))) return;
    o.wait = 40; o.hurt++;
    if (o.hurt >= L.hits) { o.act = 1; o.time = 0; }
    events.push({ type: 'rattle', player: i, x: clamp(p.x, box.x0 * ONE, box.x1 * ONE), y: (L.y + 6) * ONE, dir: p.face, n: o.hurt });
  }
  // Beside the deck: the leaves throw you back up. It hurts, but it never knocks you out.
  function fallen(p, i, events) {
    const D = MAP.deck;
    if (p.trapped) return;
    const way = p.x < MAP.width * ONE >> 1 ? 1 : -1;
    // Whoever is knocked out drifts back over the branch, so the end of the match can be seen.
    if (p.health <= 0) {
      if (!p.ground && groundAt(p.x - way * 14 * ONE) > MAP.ground * ONE) p.vx = toward(p.vx, way * px(4), px(0.8));
      else if (!p.ground && p.y > (MAP.ground - 80) * ONE) p.vx = toward(p.vx, 0, px(0.5));
      if (p.y >= D.fall * ONE) { p.y = D.fall * ONE; p.vy = -px(8); }
      return;
    }
    if (p.y < D.fall * ONE) return;
    const hurt = p.health > 1 ? 1 : 0;
    Object.assign(p, {
      health: Math.max(1, p.health - D.hurt), y: D.fall * ONE, vy: -D.toss, vx: way * px(1.6), face: way, calm: 0, mercy: 40, rising: 0, fast: 0, buffer: 0,
      stun: 0, combo: 0, wear: 0, launched: 0, bounce: 0, splat: 0, pinned: 0, rooted: 0, toRoot: 0, sticky: 0, move: 0, hidden: 0, charge: 0, stage: 0, lag: 0, roll: 0, dash: 0, block: 0, wantFor: 0,
      airJumps: p.jumps, airRoll: 1, airDash: p.airDashes, airUsed: 0, airHits: 0, cling: 0,
    });
    events.push({ type: 'fell', player: i, x: p.x, y: 262 * ONE, dir: way, damage: hurt * D.hurt });
  }

  // A practice ball to test rolls on. It's for training only.
  function stepBall(s, events) {
    const b = s.ball;
    if (!b.on) return;
    b.x += b.vx; b.y += b.vy;
    if (b.x < 70 * ONE && b.vx < 0 || b.x > 496 * ONE && b.vx > 0) b.vx = -b.vx;
    if (b.y < 45 * ONE && b.vy < 0 || b.y > (MAP.ground - BALL_R) * ONE && b.vy > 0) b.vy = -b.vy;
    s.players.forEach((p, i) => {
      const f = FIGHTERS[p.kind];
      const dx = Math.abs(b.x - p.x) >> 8, dy = Math.abs(b.y - (p.y - ((f.h * ONE) >> 1))) >> 8;
      if (dx > (f.w >> 1) + BALL_R - 2 || dy > (f.h >> 1) + BALL_R - 2) return;
      if (p.mercy) return;
      if (isSafe(p)) {
        if (!p.dodgeWait && !p.hitWait) { p.dodges++; events.push({ type: 'dodge', player: i, x: p.x, y: p.y, dir: p.face }); }
        p.dodgeWait = 30;
      } else if (!p.hitWait && !p.dodgeWait) {
        p.hits++; p.hitWait = 50; p.stun = 20; p.roll = 0; p.move = 0; p.lag = 0; p.block = 0; p.ground = 0; p.coyote = 0; p.fast = 0; p.rising = 0;
        p.vx = (b.vx > 0 ? 1 : -1) * px(4); p.vy = -px(3.6);
        events.push({ type: 'hit', player: i, x: p.x, y: p.y, dir: p.face });
      }
    });
  }

  // Either player can stop the fight. Only whoever stopped it can go on. It travels like any other button, so it works online too.
  function stopped(s, inputs) {
    const tap = s.pausing.map((was, i) => { const on = inputs[i] & PAUSE ? 1 : 0; s.pausing[i] = on; return on && !was; });
    if (s.paused) { if (tap[s.paused - 1]) { s.paused = 0; s.back = s.practice ? 0 : BACK; } return true; }
    if (s.phase !== 3 && (tap[0] || tap[1])) { s.paused = tap[0] ? 1 : 2; s.back = 0; return true; }
    if (s.back) { s.back--; return true; }
    return false;
  }

  function step(s, inputs) {
    const events = [];
    if (stopped(s, inputs)) return events;
    useMap(s);
    s.frame++;
    const live = s.phase === 1;
    if (live) stepMap(s, events);
    s.players.forEach((p, i) => stepPlayer(s, i, s.boss && i ? lead(s, i, events) : live ? inputs[i] | 0 : 0, events));
    if (s.boss && MAP.deck) { const p = s.players[1], half = (FIGHTERS[p.kind].w * ONE) >> 1; p.x = clamp(p.x, MAP.deck.x0 * ONE + half, MAP.deck.x1 * ONE - half); } // too big to fall off
    if (MAP.deck) s.players.forEach((p, i) => fallen(p, i, events));
    if (live) strike(s, events);
    stepThings(s, events, live);
    stepBall(s, events);
    referee(s, inputs, events);
    if (s.dev) s.players.forEach((p, i) => {
      const d = s.dev[i];
      if (d.ready) { for (let k = 0; k < 5; k++) p['cool' + k] = 0; p.silk = SILK; p.swapWait = 0; }
      if (d.full) p.energy = ENERGY;
      if (d.safe) p.health = Math.max(p.health, p.maxHealth);
    });
    return events;
  }

  // The boss's own buttons and attacks. When it gets angrier it drops everything and roars.
  function lead(s, i, events) {
    const p = s.players[i], bits = Boss.think(s, i, { IN, ONE, begin: (q, name) => begin(q, M[name]) });
    if (bits >= 0) return bits;
    p.move = 0; p.stun = 0; s.boss.down = 0; s.boss.poise = Boss.of(s.boss.id).poise; p.lag = 40; p.mercy = 40;
    events.push({ type: 'fx', fx: 'bossRage', player: i, kind: p.kind, x: p.x, y: p.y - ((FIGHTERS[p.kind].h * ONE) >> 1), dir: p.face, n: s.boss.rage });
    return 0;
  }
  // A hit on a boss: it hurts, but only wearing it down stops it. While it staggers, everything hurts more.
  function dent(s, i, q, damage, say) {
    const b = s.boss, open = q.stun > 0;
    if (open) damage = div(damage * 5, 4);
    q.health = Math.max(0, q.health - damage); q.calm = 0; q.wear = 0; q.combo++;
    if (!open) { q.combo = Math.min(q.combo, 40); b.poise -= damage; }
    if (q.health > 0 && !open && b.poise <= 0) { b.poise = Boss.of(b.id).poise; q.stun = Boss.STAGGER; q.move = 0; q.lag = 0; q.vx = 0; q.launched = 0; say('stagger'); }
    if (q.health <= 0) Object.assign(q, { stun: 200, move: 0, vx: 0, vy: 0, launched: 0, bounce: 0 });
    say('hit', { damage, combo: q.combo, hard: damage > 45 ? 1 : 0 });
    return 'hit';
  }

  const floorBetween = (x, from, to) => to >= from && platformAt(x, 0, from, to);
  const { SPECIALS, SLOTS, SUPERS, THINGS, SILK, BALL_MAX, ballSize, AIM, tend } = Specials.build({
    ONE, px, div, clamp, toward, IN, FIGHTERS, MAP, floorBetween,
    groundAt, leftAt, rightAt: (y) => wallAt(MAP.rightWall, y),
    HOLD_REST, SWAP_REST, wireOn, normalBox: (p) => hitBox(p), moveOf, startOf: (kind, id) => timing(kind, moveOf(kind, id)).start, isNormal: (id) => id > 0 && id !== M.THROW && !MOVES[id].special,
  });
  { const made = Boss.build({ ONE, px, div, clamp, MAP, FIGHTERS }); Object.assign(SPECIALS, made.SPECIALS); Object.assign(THINGS, made.THINGS); for (const b of Boss.LIST) { SLOTS[b.kind] = SLOTS[b.soul || 'victor']; SUPERS[b.kind] = SUPERS[b.soul || 'victor']; } }
  for (const name of Object.keys(SPECIALS)) { M[name] = MOVES.length; MOVES.push(Object.assign(SPECIALS[name], { id: name, special: 1 })); }

  const api = { ONE, IN, COCOON, HOLD_REST, SWAP_REST, FIGHTERS, MOVES, moveOf, M, BIG, SPECIALS, SLOTS, SUPERS, THINGS, SILK, BALL_MAX, ENERGY, WILD, AIM, ballSize, MAP, BALL_R, GUARD, INTRO, FINISH, finish, KO_TIME, matchWon, PICK_BIT, PAUSE, BACK, TRAPPED, CHILL, ROOT, WIRE, wireOn, BURN, CHARGE, isCharged, create, useMap, groundAt, makePlayer, retune, step, isSafe, hitBox, areaOf, areas, timing, within };
  if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(typeof self !== 'undefined' ? self : this);
