// Fight and menu sounds: which one plays when, how loud, and from which side.
//
// The sounds in assets/sounds are made by tools/make-sounds.py. This file only listens to the fight, so it
// can use Math.random() and never changes what happens in it. To give a move its own sound, look for its name below.
(function (root) {
  'use strict';
  const { ONE, MOVES, moveOf, timing } = root.Sim, { ID } = root.Attacks, { Sound } = root;

  // Every sound, and how many versions of it there are. A different one each time, so nothing sounds like a machine.
  const HAVE = Object.fromEntries(('hit-light:5 hit-heavy:5 hit-small:4 cut:4 cut-heavy:3 crack:4 spike:1 swing:5 swing-heavy:4 swing-blade:4 block:4 block-heavy:3 parry:2 guard-break:1 armor:2 counter:1 absorb:2 throw:1 slam:2 bounce:2 ko:1 root:1 jump:3 land:4 flap:3 kick-off:2 roll:3 dash:3 dash-magic:2 dive:1 skid:2 crater:2 crater-big:1 rock:3 dig:3 crumble:3 ball-roll:1 world:1 cast:3 cast-big:1 smoke:3 stance:1 charged:1 boom:3 boom-big:1 boom-magic:2 shock:1 beam:2 royal:1 night:1 tornado:1 thunder:2 burn:3 ice:2 heal:1 wild:1 super:1 thread:2 web:2 cocoon:1 struggle:4 free:1 bolt:3 spear:1 build:1 snap:1 feathers:3 knives:2 spin:1 drill:1 shield-throw:2 clang:3 catch:2 whistle:1 growl:3 howl:1 transform:1 bell:1 calm:1 fight:1 victory:1 card:3 menu-move:3 menu-press:2 pop:3 chosen:1 staff:4 tongue:3 tongue-stick:3 slurp:2 croak:3 croak-big:1 squelch:3 splash:3 splash-big:2 plop:3 boing:2 sprout:1 gulp:2 spit:2 munch:2 wave:1 not-yet:2 meow:3 meow-big:1 purr:1 hiss:1 paw:3 bap:4 glass:3 cardboard:3 dream:2').split(' ').map((q) => { const [name, n] = q.split(':'); return [name, Number(n)]; }));

  // What a fighter hits with. Someone new gets a body like everyone else's until they're added here.
  // own: attacks that sound different from the rest, [what you hear when they hit, what you hear in the air], as [sound, how loud, pitch].
  // pitch: bigger animals sound lower. edge: what you hear on top of the punch. swing: what their attacks sound like in the air.
  const TONGUE = [['tongue-stick', 0.9], ['tongue', 0.9]], KICK = [['tongue-stick', 0.5, 0.8], null];
  const BOG = { side: TONGUE, throw: TONGUE, light3: [['splash', 0.7, 1.3], null], heavyup: [['splash', 0.6], ['splash', 0.8, 1.1]], down: KICK, heavyside: KICK, airside: KICK, airback: KICK, airdown: KICK, airheavyside: KICK, airheavyup: KICK, big: KICK };
  // Tribbles: soft little paws, and a dreamed-up one that weighs as much as a sofa
  const PAW = [['paw', 0.9], ['paw', 0.45, 1.35]], BAP = [['bap', 0.9], null], TAIL = [['bap', 0.8, 0.8], ['feathers', 0.4, 1.2]];
  const CAT = { light1: BAP, light2: BAP, light3: BAP, up: BAP, air: TAIL, airup: BAP, airside: BAP, airback: [['bap', 1, 0.8], ['hiss', 0.35, 1.2]], airdown: [['bounce', 0.7, 1.2], null], side: TAIL, down: TAIL, heavy: PAW, heavyside: PAW, heavyup: PAW, heavydown: PAW, airheavy: TAIL, airheavyside: PAW, airheavyup: PAW, airheavydown: PAW, big: [['bounce', 0.9], ['dash-magic', 0.6]], throw: [['hiss', 0.7, 1.1], null] };
  const BODY = {
    victor: { pitch: 0.92, edge: 'cut', swing: 'swing-blade' },
    evenfall: { pitch: 1.12, edge: 'cut', swing: 'feathers' },
    defeater: { pitch: 0.85, edge: 'crack' },
    narendra: { pitch: 1.06, edge: 'crack' },
    wiggles: { pitch: 1, edge: 'cut', swing: 'swing-blade' },
    bogwick: { pitch: 1.05, edge: 'staff', own: BOG },
    tribbles: { pitch: 1.1, own: CAT },
    fox: { pitch: 1.08, edge: 'cut', swing: 'swing-blade' },
    crow: { pitch: 0.98, edge: 'cut', swing: 'swing-blade' },
  };
  const bodyOf = (kind) => BODY[kind] || { pitch: 1 };

  // Things that happen: [sound, how loud, pitch], or a few of those together. e is what happened, s is the fight.
  const HAPPENS = {
    jump: () => ['jump', 0.6], land: () => ['land', 0.7], airjump: () => ['flap', 0.8], wall: () => ['kick-off', 0.8],
    roll: () => ['roll', 0.8], dash: () => ['dash', 0.8], dodge: () => ['swing', 0.6, 1.2],
    block: (e) => (e.multi ? ['block', 0.5, 1.1] : e.heavy ? ['block-heavy', 0.95] : ['block', 0.8]),
    parry: () => ['parry', 1], break: () => ['guard-break', 1], counter: () => ['counter', 1], absorb: () => ['absorb', 0.9],
    armor: () => ['armor', 0.9], charged: () => ['charged', 0.8], saved: () => [['snap', 0.9], ['smoke', 0.8]],
    throw: () => ['throw', 1], root: () => ['root', 1], splat: () => ['slam', 1], bounce: () => ['bounce', 0.9], prick: () => ['hit-small', 0.7, 1.2],
    chill: () => ['ice', 0.8], heal: () => ['heal', 0.9], burn: () => ['burn', 0.8],
    trapped: () => [['crumble', 1], ['web', 0.6, 0.8]], tumble: () => ['bounce', 0.5, 1.1],
    cocoon: () => ['cocoon', 1], mash: () => ['struggle', 0.8], free: () => ['free', 1],
    wild: () => ['wild', 1], super: () => ['super', 1], calm: () => ['calm', 0.9],
    cooling: () => ['not-yet', 0.7], empty: () => ['not-yet', 0.7],
    crumble: (e) => (e.thing === 'ice' ? ['ice', 0.9] : e.thing === 'web' || e.thing === 'hook' ? ['free', 0.6, 1.2] : e.thing === 'nest' ? ['snap', 0.8] : e.thing === 'shield' ? ['clang', 0.9] : e.thing === 'dung' ? ['crumble', 1] : e.thing === 'pad' ? ['squelch', 0.7] : e.thing === 'fly' || e.thing === 'tad' ? ['plop', 0.8, 1.2] : e.thing === 'box' ? ['cardboard', 1] : e.thing === 'junk' ? null : e.thing === 'dream' ? ['plop', 1, 1.3] : e.thing === 'glob' ? null : ['crumble', 0.6, 1.3]),
    knock: () => [['hit-heavy', 0.7], ['crumble', 0.5]], pickup: () => ['dig', 0.7],
    fell: () => [['feathers', 1, 0.8], ['boing', 0.7, 0.8]], wade: () => ['splash', 0.5, 1.2], // what maps do
    rattle: (e) => ['clang', 0.6 + e.n * 0.1, 0.7 + e.n * 0.1], snapped: () => ['snap', 1], crashed: () => [['crater-big', 1], ['glass', 1, 0.8]],
    ko: () => ['ko', 1], fight: () => ['fight', 0.9], card: () => ['card', 1], skip: () => ['card', 0.6, 0.85],
  };
  // What specials do (c.fx in js/specials.js and js/wiggles.js)
  const FX = {
    smoke: () => ['smoke', 0.9], dash: () => ['dash-magic', 0.9], dust: () => ['dash', 0.8, 0.85], stance: () => ['stance', 0.9],
    slash: (e) => (e.big ? ['cut-heavy', 1] : [['cut', 0.9], ['swing-blade', 0.6]]),
    crater: (e) => (e.big ? ['crater-big', 1] : ['crater', 0.9]), stomp: () => ['crater', 0.8, 1.1], geyser: () => [['rock', 1], ['crater', 0.6]], rock: () => ['rock', 0.8],
    cast: (e) => { const id = MOVES[e.move] && MOVES[e.move].id; return CAST[id] ? CAST[id](e) : e.big ? ['cast-big', 1] : ['cast', 0.9]; },
    feathers: () => [['feathers', 1], ['cast', 0.5]], grow: () => ['dig', 1, 0.85], kick: (e) => (e.big ? null : [['hit-heavy', 0.8], ['swing-heavy', 0.7]]),
    shock: () => ['shock', 1], thread: () => ['thread', 1], heal: () => ['heal', 0.9], snap: () => ['snap', 1], thunder: () => ['thunder', 0.9], charged: () => ['charged', 0.9],
    throw: () => ['shield-throw', 1], whistle: () => ['whistle', 0.7], catch: () => ['catch', 1], clang: () => ['clang', 0.9], skid: () => ['skid', 0.9],
    kickoff: () => [['clang', 1, 1.1], ['jump', 0.8]], scoop: () => ['dig', 0.8], under: () => ['dig', 1, 0.8], burst: () => ['crater', 1, 1.05],
    howl: () => ['howl', 1], bell: () => ['bell', 0.9], transform: () => ['transform', 1],
    lick: () => ['tongue', 1], stick: () => ['tongue-stick', 1], slurp: () => ['slurp', 1], spring: () => [['croak', 0.7], ['jump', 1]], letgo: () => ['swing-heavy', 0.7, 1.2],
    splat: () => ['squelch', 1], slip: () => ['squelch', 0.9, 1.2], puffed: () => ['croak', 1, 0.75], splash: (e) => (e.big > 24 ? ['splash-big', 1] : [['splash', 1], ['crater', 0.4]]), wet: (e) => (e.big ? ['splash-big', 0.8, 1.15] : ['splash', 0.8]),
    sprout: () => ['sprout', 1], boing: () => ['boing', 1], plop: () => ['plop', 1], gulp: (e) => (e.big ? [['slurp', 0.6], ['gulp', 1]] : ['gulp', 0.8, 1.1]), spit: (e) => (e.big ? [['spit', 1, 0.8], ['splash', 0.7]] : ['spit', 0.9]),
    flood: () => [['croak-big', 1], ['wave', 1]], yum: () => ['munch', 0.8, 1.15], chomp: () => ['munch', 1, 0.85], pop: () => ['plop', 1, 1.3], toxin: () => [['burn', 1], ['squelch', 0.5]],
  };
  const LANDS = [['glass', 1], [['crack', 0.9], ['bap', 0.7]], [['glass', 0.8, 0.85], ['splash', 1]], [['clang', 1, 0.6], ['crater', 0.9]]]; // vase, cactus, fishbowl, anvil
  Object.assign(FX, {
    poof: () => ['pop', 0.8, 1.2], swat: () => [['paw', 0.9, 1.25], ['swing-heavy', 0.6, 1.1]], smash: (e) => LANDS[e.act | 0], planted: () => ['dig', 0.7, 1.2], singe: () => ['burn', 0.5, 1.3],
    pounce: () => [['meow', 0.6, 1.25], ['dash', 0.9]], missed: () => ['bap', 0.7], spook: () => [['hiss', 1], ['jump', 0.8]], ripe: () => ['charged', 0.6, 1.2],
    woke: () => ['cast', 0.7, 1.4],
    dream: () => ['dream', 0.9], asleep: () => [['dream', 1, 0.8], ['purr', 0.8]], popped: () => ['plop', 0.9, 1.4],
    unfold: () => ['cardboard', 0.9], hop: () => ['cardboard', 0.8, 1.2], surprise: () => [['cardboard', 1, 0.9], ['meow', 0.7, 1.15]], mail: () => ['cardboard', 0.8, 1.35], torn: () => ['cardboard', 0.8, 0.8],
    awake: () => [['meow-big', 1], ['boom-magic', 0.7]], slam: () => [['crater-big', 1], ['paw', 1, 0.7]],
  });
  // Saffron and Omen
  Object.assign(FX, {
    masked: (e) => [['clang', 0.4, 1.5], [e.act === 1 ? 'growl' : e.act === 2 ? 'dream' : 'pop', 0.8, 1.1]], fan: () => [['flap', 1, 1.2], ['swing-blade', 0.6]], stamp: () => ['crater', 0.9, 0.9], vanish: () => ['smoke', 0.7, 1.3], chilled: () => ['ice', 0.5, 1.2],
    late: (e) => [['cut', 0.9, 0.8], ['ice', e.act ? 0.7 : 0.4, 1.2]], lit: () => ['cast', 0.9, 1.1], stole: () => [['catch', 1, 1.2], ['pop', 0.7, 1.4]], masque: () => [['boom-magic', 0.9], ['clang', 0.6, 1.4]], bonfire: () => [['boom-big', 1], ['burn', 1, 0.8]],
    sent: () => ['shield-throw', 0.7, 1.4], delivered: () => ['bap', 0.8, 1.3], opened: () => [['cardboard', 0.8, 1.4], ['cut-heavy', 0.9]], flock: () => [['feathers', 1, 0.85], ['flap', 0.8]], drop: () => ['dive', 0.8], signed: () => ['cast', 0.7, 1.3],
    kept: () => [['spike', 1, 0.9], ['crater', 0.8]], owed: () => ['card', 0.8, 0.9], paid: () => [['bell', 0.8, 1.2], ['cut-heavy', 0.8]], due: () => ['bell', 0.8, 0.8], notice: () => [['night', 1], ['feathers', 1, 0.7]], verdict: () => [['crater-big', 1], ['spike', 1, 0.7]],
  });
  const CAST = {
    ballista: (e) => (e.big ? ['spear', 1] : ['bolt', 1]), web: () => ['web', 1], nest: () => ['build', 1], kunai: () => ['knives', 1],
    feathers: () => [['feathers', 1], ['cast', 0.6]], ball: () => [['swing-heavy', 0.9], ['dig', 0.7]],
  };
  // Things that show up by themselves, at this age: [age, sound, how loud]
  const APPEARS = {
    boom: [1, (o) => (o.big ? 'boom-big' : o.tint ? 'boom-magic' : 'boom'), 1], beam: [17, () => 'beam', 0.9], tornado: [1, () => 'tornado', 0.9], night: [1, () => 'night', 1],
    world: [1, () => 'world', 1], crescent: [1, () => 'dash-magic', 0.7], hook: [1, () => 'thread', 0.8], bark: [1, (o) => (o.big ? null : 'growl'), 0.7], grove: [2, () => 'rock', 0.6], comet: [50, () => 'dive', 1], wave: [1, () => 'splash-big', 0.7], tad: [1, () => 'plop', 0.7], stray: [1, () => 'meow', 0.4], kin: [1, () => 'meow', 0.5], spring: [2, () => 'paw', 0.9],
  };
  // Moments in a special that nothing else tells about: [step, sound, how loud, pitch, in which stage]
  const MOMENTS = {
    nap: [10, 'purr', 0.7],
    cyclone: [5, 'spin', 1], roller: [6, 'ball-roll', 1], drill: [5, 'drill', 0.9], meteor: [8, 'dive', 1], crash: [7, 'dive', 1], nosedive: [8, 'dive', 0.9], lift: [6, 'thread', 0.8],
    royal: [25, 'royal', 1], bite: [2, 'growl', 0.9], pounce: [3, 'growl', 1, 0.85], fang: [4, 'swing-blade', 1, 0.85], hundred: [96, 'dive', 1, 1, 1], cannon: [5, 'dive', 0.9, 1.1, 1], recall: [1, 'swing', 0.5], geyser: [3, 'swing-heavy', 0.8], answer: [4, 'swing-blade', 1, 0.8],
  };

  // ---- Playing ----
  const ready = {}, last = {}, lately = {};
  let asked = false, playing = 0;
  function fetchAll() {
    if (asked || !Sound || !Sound.context) return;
    asked = true;
    for (const [name, n] of Object.entries(HAVE)) { ready[name] = []; for (let k = 1; k <= n; k++) Sound.load(`assets/sounds/${name}-${k}.flac`).then((b) => { if (b) ready[name].push(b); }); }
  }
  // side: -1 is all the way left, 1 all the way right
  function play(name, loud = 1, pitch = 1, side = 0) {
    const list = ready[name], c = Sound && Sound.context;
    if (!list || !list.length || !c || c.state !== 'running' || playing > 28) return;
    const now = c.currentTime;
    if (now - (lately[name] || -1) < 0.04) return; // the same thing twice at once is only louder
    lately[name] = now;
    let n = Math.floor(Math.random() * list.length);
    if (list.length > 1 && n === last[name]) n = (n + 1) % list.length;
    last[name] = n;
    const from = new AudioBufferSourceNode(c, { buffer: list[n], playbackRate: pitch * (0.96 + Math.random() * 0.08) }), gain = new GainNode(c, { gain: loud * (0.9 + Math.random() * 0.1) }), pan = c.createStereoPanner && new StereoPannerNode(c, { pan: Math.max(-1, Math.min(1, side)) });
    from.connect(gain); if (pan) { gain.connect(pan); pan.connect(Sound.effects); } else gain.connect(Sound.effects);
    playing++; from.onended = () => { playing--; from.disconnect(); gain.disconnect(); if (pan) pan.disconnect(); };
    from.start();
  }
  const sideOf = (x) => (x ? (x / ONE - 282) / 282 * 0.55 : 0);
  function all(what, x, pitch = 1) {
    if (!what) return;
    for (const [name, loud, own] of Array.isArray(what[0]) ? what : [what]) play(name, loud, (own || 1) * pitch, sideOf(x));
  }

  // A hit is a punch, plus whatever they were hit with. The longer the combo, the higher it climbs.
  function hit(e, s) {
    const from = s.players[1 - e.player], me = bodyOf(from.kind), m = e.move && MOVES[e.move], climb = 1 + Math.min(e.combo || 0, 12) * 0.012;
    if (e.multi) { play('hit-small', 0.8, climb, sideOf(e.x)); if (me.edge && !e.thing) play(me.edge, 0.4, 1.1, sideOf(e.x)); return; }
    play(e.hard ? 'hit-heavy' : 'hit-light', e.hard ? 1 : 0.9, climb / bodyOf(s.players[e.player].kind).pitch ** 0.5 * me.pitch, sideOf(e.x));
    const own = ownOf(from.kind, m, 0);
    if (own && !e.thing) all(own, e.x); else if (me.edge && !e.thing && !(me.own && m && m.special)) play(me.edge === 'cut' && e.hard ? 'cut-heavy' : me.edge, e.hard ? 0.8 : 0.65, 1, sideOf(e.x));
    if (m && m.push && m.push[1] < 0) play('spike', 0.9, 1, sideOf(e.x));
  }
  // Attacks that have a sound of their own: when 0 it hits, 1 it goes through the air. undefined: like the rest
  const ownOf = (kind, m, when) => { const own = bodyOf(kind).own; return m && own && own[m.id] ? own[m.id][when] : undefined; };
  // Everything that happened in a step, right after render.js has drawn it
  function react(events, s) {
    for (const e of events) {
      if (e.type === 'hit') hit(e, s);
      else if (e.type === 'fx') { if (FX[e.fx]) all(FX[e.fx](e), e.x); }
      else if (HAPPENS[e.type]) all(HAPPENS[e.type](e), e.type === 'ko' ? 0 : e.x, ['jump', 'land', 'roll', 'dash', 'airjump'].includes(e.type) && s.players[e.player] ? bodyOf(s.players[e.player].kind).pitch : 1);
    }
  }

  // Once per step: attacks going through the air, and things that show up.
  const doing = [{}, {}], born = {};
  function tick(s) {
    s.players.forEach((p, i) => {
      const was = doing[i], fresh = p.move !== was.move || p.time < was.time - 8; // a smaller step back is only the online fight correcting itself
      if (fresh) { was.move = p.move; was.done = 0; }
      was.time = p.time;
      const m = p.move && MOVES[p.move];
      if (!m || was.done) return;
      if (m.special) {
        const q = MOMENTS[m.id];
        if (q && p.time >= q[0] && (q[4] === undefined || p.stage === q[4])) { was.done = 1; play(q[1], q[2], q[3] || 1, sideOf(p.x)); }
        return;
      }
      // The air is loudest just before the attack can hit.
      const heavy = !m.light, me = bodyOf(p.kind);
      if (p.time < timing(p.kind, moveOf(p.kind, p.move), p.quick).start - (heavy ? 6 : 4)) return;
      was.done = 1;
      const own = ownOf(p.kind, m, 1);
      if (own) { all(own, p.x); if (!heavy) return; }
      if (p.move === ID.throw) { play('swing', 0.6, 0.85, sideOf(p.x)); return; }
      play(heavy ? 'swing-heavy' : 'swing', heavy ? 1 : 0.9, me.pitch, sideOf(p.x));
      if (me.swing) play(me.swing, heavy ? 0.75 : 0.5, heavy ? 0.85 : 1, sideOf(p.x));
    });
    for (const o of s.things) {
      const q = APPEARS[o.type];
      if (!q || o.age < q[0] || o.age > q[0] + 6) continue;
      const key = o.type + o.maker, at = s.frame - o.age;
      if (Math.abs(at - (born[key] === undefined ? -99 : born[key])) <= 4) continue; // several at once, or the same one again
      born[key] = at;
      const name = q[1](o);
      if (name) play(name, q[2], 1, sideOf(o.x));
    }
  }

  // Menus: every button makes a sound. Cards make their own.
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b && !b.disabled && !b.closest('#cards')) play('menu-press', 0.7); }, true);
  if (document.readyState === 'complete') fetchAll(); else root.addEventListener('load', fetchAll); // after the pictures, so the game itself opens first

  root.Effects = { play, react, tick, HAVE };
})(self);
