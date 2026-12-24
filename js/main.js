// Keyboard, controllers, menus and the 60-steps-a-second loop.
(function () {
  'use strict';
  const { IN, FIGHTERS, ONE } = Sim, { CARDS, TIERS, LUCK, RULES } = Cards, { SKINS } = Skins;
  // What the practice dummy presses. `to` is the direction of player 1.
  const DUMMY = {
    stand: { name: 'Stands still', press: () => 0 },
    block: { name: 'Blocks', press: (s, to) => IN.BLOCK | to },
    jump: { name: 'Jumps', press: (s) => (s.frame % 70 < 14 ? IN.JUMP : 0) },
    attack: {
      name: 'Attacks',
      // One attack a second, a different one each time.
      press(s, to, gap) {
        if (gap > 46) return to;
        const n = Math.floor(s.frame / 60) % 8;
        return s.frame % 60 ? 0 : (n % 4 === 3 ? IN.HEAVY : IN.LIGHT) | [0, to, IN.DOWN | to, 0, IN.JUMP | to, 0, to, to][n];
      },
    },
    special: {
      name: 'Uses specials',
      press(s, to) {
        const n = Math.floor(s.frame / 95), at = s.frame % 95;
        if (at === 0) return n % 8 === 7 ? IN.SPECIAL | IN.HEAVY | to : IN.SPECIAL | [to, IN.DOWN | to, IN.JUMP | to, IN.BLOCK, 0][n % 5];
        return at === 1 || at > 40 ? 0 : n % 5 === 4 && at < 30 ? IN.SPECIAL : 0;
      },
    },
    keys: { name: "Player 2's keys", press: null },
  };
  // How to use each special, in the order of Sim.SLOTS, then the super.
  const HOW = {
    victor: [
      'leaves a clone that copies your lights and heavies. Press again to swap places with it, at most twice a second',
      'dash through them; the cuts open a moment later. Press again to go back, up to 3 times',
      'spin upward and drag them with you',
      'let them hit you: a log takes the hit and you strike from behind. In the air: a belly dive that cracks the ground',
      'throw 3 tagged knives that stick to anything. Press again to blow them up',
      'vanish and cut from every side, then drop from the sky',
    ],
    evenfall: [
      'hold it to fly the orb yourself with the arrows, let go to blow it up. It takes a mine it touches along, and that goes off too if the orb hits',
      '5 feathers stop in the air, then all dart at them. Each one that flies through a mine becomes two',
      'a tornado that lifts you and traps them, and throws your mines up into the air',
      'a mine that launches whoever touches it, up to 3, on the ground or in the air. It also goes off when they hit it',
      'warp to the mine nearest them. It blows up, and so does the spot you left. With no mine, blink the way you hold',
      'night falls: every mine goes off and moonbeams hunt them while you keep fighting',
    ],
    defeater: [
      'tap to throw, hold to grow it. At full size it burns. With no ball, makes a new one',
      'ride the ball over them. Press again to kick it ahead, or jump to leave it rolling. With no ball, a horn rush',
      'horn launcher that tosses the ball up, so it lands on them later',
      'rock spikes burst out on both sides. In the air: crash down on the ball',
      'soak up hits, then blast all of it back',
      'a giant ball flattens the whole field',
    ],
    narendra: [
      'tap for a quick bolt. Hold to aim up or down; fully charged it pierces and pins them to the wall. 1 silk',
      'reel them in, or pull yourself to a wall or web. It goes through your webs: pull someone through one and it wraps them up',
      'spin up on a thread. Press again to drill back down',
      'a sticky web, on the ground or in the air. Slam or pull them into it and it wraps them up. It also gives you your jumps back. 1 silk',
      'a small ballista that shoots by itself. 2 silk',
      'a beam across the whole field that pins them to the wall',
    ],
    wiggles: [
      'throw your shield; hold up or down to aim. Tap again and it flies back, bringing them along. Hold instead and you leap to it, sword first. As a wolf: a pounce',
      'sprint on all fours. Press the other way to skid around, up to 2 times, or jump to leap off into a bite. In the air: the bite',
      'spin upward behind your sword. Do it near your shield to kick off it: you go up, it goes down on them',
      'dig under and steer with left and right. Press special to burst out. In the air: dive nose first into the floor',
      'a howl that pushes them away and breaks shots and traps. Your shield rings along with it, wherever it is',
      'the full moon turns you into a wolf for 6 seconds: faster, stronger, and your specials come back twice as fast',
    ],
    bogwick: [
      'your tongue. Hold up or down to aim. Tap to pull them to you, hold to fly at them feet first. Hold it on a platform or lily pad and you swing: let go to fly off. It also eats shots and traps',
      'slide on your belly and leave slime behind: whoever runs on it slips. Jump to leap out of it. In the air: a dive that turns into the slide',
      'jump up, puff up and drop. Hold to get bigger. Land on a lily pad and you go back up, for an even bigger one',
      'a lily pad to bounce on, or to swing from. It sinks under your enemy, unless you knock them onto it: then they bounce too. In the air it opens under your feet',
      'open wide and swallow a shot or a trap. Press again to spit it back, bigger. Hold it with nothing to eat and you get a mouthful of water to spit',
      'the arena floods for 6 seconds. You swim (hold jump to go up) and your specials come back twice as fast, everyone else wades',
    ],
    tribbles: [
      'puts something in the air: a vase, a cactus, a fishbowl, then an anvil, always in that order. Press again and a giant paw knocks it at them. Press a direction right after to aim it',
      'hold and steer the red dot of a laser pointer. Let go and he pounces on it, claws first',
      'a cucumber! Straight up with all his fur on end. Nothing hits him at first',
      'hold to nap, which heals a little. Let go and a dream floats after them: whoever it catches sleeps until you hit them',
      'puts down a cardboard box. With two of them, press again next to one: in here, out there, claws first. Shots that fly into one come out of the other, at your enemy',
      'he wakes up. His eight other lives run them over, then a huge paw drops from the sky',
    ],
    fox: [
      'change masks and throw the old one, which comes back. No mask is quick. The Oni is slower and hits harder, and its heavies shrug off hits. With the Ghost, every hit lands again a moment later. All your specials change with the mask',
      'no mask: a dash with your fans, press again for two more. Oni: a charge that sticks them to a wall. Ghost: walk right through them, and they feel it later',
      'no mask: a flip with all three tails. Oni: rips them out of the ground. Ghost: vanish and float up, then strike',
      'no mask: three foxfires that circle you and then fly at them. Oni: a stomp that sets the floor on fire. Ghost: sink away and come up behind them',
      'pickpocket: takes up to a third of their energy bar and makes their specials take longer',
      'all three of you at once, then a bonfire',
    ],
    crow: [
      'send a letter; hold up or down to aim. It sticks to them, opens after 2 seconds and repeats the last hit you landed. Press again to open it early, for less',
      'burst into crows and fly where you hold, right through them',
      'two crows carry you. Hold to stay up and steer, let go to come down feet first',
      'mark a spot. A little over a second later a giant quill lands there',
      'postpone: hits don’t hurt now, but you have 4 seconds to land one of your own. Then they pay for it, otherwise you do',
      'the sky fills with letters, and then the last one arrives',
    ],
  };
  // The settings before a match: [name, what it's called, [value, label] for each choice].
  // One with pictures shows them on its buttons: [value, label, picture].
  const SETTINGS = [
    ['map', 'Map', [...Maps.LIST.map((m, n) => [n, m.name, m.picture]), [Maps.RANDOM, 'Random', 'random']]],
    ['wins', 'Rounds to win', [1, 2, 3, 5, 7].map((n) => [n, n])],
    ['cards', 'Cards after each round', [0, 1, 2, 3].map((n) => [n, n])],
    ['choice', 'Cards to choose from', [2, 3, 4].map((n) => [n, n])],
    ['start', 'Cards before round 1', [0, 1, 2, 3].map((n) => [n, n])],
    ['loserOnly', 'Who gets cards', [[0, 'Both players'], [1, 'Only the loser']]],
    ['luck', 'Card luck', LUCK.map((l, n) => [n, l.name])],
    ['health', 'Health', [[50, 'Half'], [100, 'Normal'], [150, 'More'], [200, 'Double']]],
  ];
  const held = new Set();
  const tapped = new Set(); // so a very quick tap between two steps still counts
  const kinds = ['victor', 'evenfall'], second = {}; // second: the skins of player 2, for each fighter
  const rules = Object.assign({}, RULES), trying = [[], []], clicks = [0, 0];
  const pads = Pad.create(), cursor = Pad.cursor(), padHeld = [0, 0], padTapped = [0, 0]; // what the controllers of both players hold, and what they just pressed
  let seat = [-1, -1], chose = false; // the controller of each player in a fight on one computer, by the browser's number. chose: someone chose it by hand
  let state, prev, view, mode = 'alone', foe = -1, bot = null, dummy = 'stand', playing = false, shown = ''; // mode: alone, two (on one computer), bot, dev, online, or show for the showcase (js/showcase.js). foe: who you fight on this computer, a friend (-1) or a level of js/bot.js. bot: the one that plays right now
  let fight = null, online = null, select = null, worn = null, stuck = 0, peek = false; // online: the fight, the room, what both wear and are called, and for how many steps your friend has been silent. peek: the menu is open while you watch, which stops nobody
  const $ = (id) => document.getElementById(id), practice = () => mode !== 'two' && mode !== 'bot', lone = () => !!fight || mode !== 'two', watching = () => !!fight && fight.me < 0;

  // lone: only one person plays here, so all keys and controllers are theirs
  let quest = null, journey = null; // quest: the campaign level being played, see js/campaign.js. It counts as a fight against a bot
  const botName = () => (quest ? quest.name : `${Bot.LEVELS[Math.max(0, foe)].name} bot`);
  // map: stay on this one. Otherwise a random map is a new one every time.
  function reset(map = rules.map) {
    if (fight) return;
    if (mode === 'show') { state = showcase.scene(); prev = structuredClone(state); bot = null; if (view) view.clear(); dress(); return; }
    state = quest ? quest.create() : Sim.create(kinds, { practice: practice(), rules: practice() ? { map } : { ...rules, map }, seed: Math.floor(Math.random() * 2 ** 31), cards: practice() ? trying : undefined, dev: mode === 'dev' ? dev.numbers : undefined }); prev = structuredClone(state);
    bot = mode !== 'bot' ? null : quest ? quest.brain() : Bot.create({ level: foe });
    if (view) view.clear();
    dress();
  }
  // The same, but a paused fight stays paused: for changes you make in the pause menu.
  function renew() {
    const was = state.paused;
    reset(state.rules.map); state.paused = was;
    if (view) view.tick(state);
  }
  function inputs() {
    if (mode === 'show') return showcase.inputs();
    const r = [0, 0];
    for (const k of [...held, ...tapped]) if (options.keys[k]) r[options.keys[k][0]] |= options.keys[k][1];
    tapped.clear();
    for (const i of [0, 1]) { r[i] |= clicks[i] | padHeld[i] | padTapped[i]; clicks[i] = padTapped[i] = 0; }
    if (fight) return [r[0] | r[1], 0]; // online, both halves of the keyboard are yours
    if (bot) return [r[0] | r[1], bot.press(state)];
    if (practice() && DUMMY[dummy].press) {
      const [a, b] = state.players, away = (a.x - b.x) / ONE;
      r[1] = DUMMY[dummy].press(state, away < 0 ? IN.LEFT : IN.RIGHT, Math.abs(away));
    }
    return r;
  }
  // Skins: player 1 wears what you chose in the menu. When both would look the same, player 2 gets one of the two that everyone has.
  function coats([a, b] = kinds) {
    const one = menu.worn[a], two = second[b] || 0;
    return [one, a === b && one === two ? (one ? 0 : 1) : two];
  }
  // The button that skips the intro: yours online, both players' on one computer
  function skipping() { if (view) view.show.skip = watching() ? '' : lone() ? keyOf(0, 'light') : [0, 1].map((i) => keyOf(i, 'light')).join(' and '); }
  function dress() { skipping(); if (view && !fight) view.wear(coats(mode === 'show' ? state.players.map((p) => p.kind) : kinds), [menu.name, mode === 'bot' && !quest ? botName() : '']); }
  function wardrobe() {
    document.querySelectorAll('.coat').forEach((box) => {
      const i = Number(box.dataset.player); box.replaceChildren();
      choices(box, SKINS[kinds[i]].map((k, n) => [n, k.name, k.look.base]).filter(([n]) => Profile.owns(kinds[i], n)), coats()[i], (n) => { if (i) second[kinds[1]] = n; else menu.wear(kinds[0], n); wardrobe(); dress(); });
    });
  }
  // What the keys are called, for player i
  const hands = [null, null]; // the kind of controller a player used last, or null for the keyboard
  const keyOf = (i, id) => (hands[i] ? options.sign('pad', id, hands[i]) : options.sign(i, id));
  function keyText(i) {
    const some = (does, ...ids) => { const span = document.createElement('span'); span.append(...ids.map((id) => { const b = document.createElement('b'); b.textContent = keyOf(i, id); return b; }), does); return span; };
    $('keys' + (i + 1)).replaceChildren(some('run', 'left', 'right'), some(options.values.upJump ? 'up, and jump' : 'up', 'up'), some('jump', 'jump'), some('down', 'down'), some('roll', 'roll'), some('light', 'light'), some('heavy', 'heavy'), some('block', 'block'), some('special', 'special'), some('pause', 'pause'),
      ...(i && !hands[i] ? [some('Number pad: 1, 2, 3, 5, and 0 to roll')] : []));
  }
  function help(i, kind = kinds[i], right = mode === 'bot' ? 0 : i) {
    const special = keyOf(right, 'special'), fwd = `${keyOf(right, 'left')} or ${keyOf(right, 'right')}`, [up, down, block, heavy] = ['up', 'down', 'block', 'heavy'].map((id) => keyOf(right, id));
    const keys = [special, `${fwd} + ${special}`, `${up} + ${special}`, `${down} + ${special}`, `${block} + ${special}`, `${heavy} + ${special}`];
    const names = [...Sim.SLOTS[kind].map(([ground, air]) => (ground === air ? Sim.SPECIALS[ground].name : `${Sim.SPECIALS[ground].name} / ${Sim.SPECIALS[air].name}`)), `Super: ${Sim.SPECIALS[Sim.SUPERS[kind]].name}`];
    $('how' + i).replaceChildren(...names.map((name, k) => {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'), key = document.createElement('b');
      key.textContent = keys[k]; dt.append(key, ` ${name}`); dd.textContent = HOW[kind][k][0].toUpperCase() + HOW[kind][k].slice(1) + '.';
      row.append(dt, dd);
      return row;
    }));
  }
  const make = (tag, text, name) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (name) e.className = name; return e; };
  function press(buttons, on) { buttons.forEach((b) => b.setAttribute('aria-pressed', b === on)); }
  function choices(box, list, first, pick) {
    for (const [id, label, color] of list) {
      const b = make('button', label);
      b.type = 'button'; b.setAttribute('aria-pressed', id === first);
      if (color) b.style.setProperty('--c', color);
      b.addEventListener('click', () => { press([...box.children], b); b.blur(); pick(id); });
      box.append(b);
    }
  }
  function picture(id) {
    const from = Icons.icon(id), c = make('canvas');
    c.width = from.width; c.height = from.height; c.getContext('2d').drawImage(from, 0, 0);
    return c;
  }
  // ---- Before the match ----
  function settings(id = 'rules', changed = () => {}) {
    $(id).replaceChildren(...SETTINGS.map(([id, label, list]) => {
      const row = make('div'), box = make('div', undefined, 'pick2');
      if (id === 'map') { row.className = 'wide'; box.className = 'pick2 maps'; }
      choices(box, id === 'map' ? list.map(([v, label]) => [v, label]) : list, rules[id], (v) => { rules[id] = v; remember(); changed(); });
      if (id === 'map') [...box.children].forEach((b, n) => { const img = make('img'); img.src = `assets/${list[n][2]}-small.jpg`; img.alt = ''; img.width = 376; img.height = 180; b.prepend(img); });
      row.append(make('h3', label), box);
      return row;
    }));
  }
  // Keeps your settings for next time, where the browser allows it.
  function remember() { try { localStorage.setItem('law-rules', JSON.stringify(rules)); } catch (e) { /* not allowed here */ } }
  try {
    const old = JSON.parse(localStorage.getItem('law-rules')) || {};
    for (const [id, , list] of SETTINGS) if (list.some(([v]) => v === old[id])) rules[id] = old[id];
  } catch (e) { /* nothing saved */ }
  // Who you fight on this computer: a friend or a bot
  function opponents() {
    const box = $('foe');
    box.replaceChildren();
    choices(box, [[-1, 'A friend'], ...Bot.LEVELS.map((l, n) => [n, `${l.name} bot`])], foe, (n) => { foe = n; menu.save('law-foe', n); drawSeats(); });
  }
  // Which screen is open: 'home', 'setup', 'select', 'online', 'options', 'shop', 'locker', or '' for the arena.
  function screen(name) {
    cursor.close(); menu.show(name); options.stop();
    if (name) { playing = false; held.clear(); }
  }
  function labels() {
    $('showPanel').hidden = $('showTold').hidden = mode !== 'show'; $('hold').hidden = mode === 'show';
    const far = mode === 'online', alone = practice() && !far, both = far ? state.players.map((p) => p.kind) : kinds, mine = far ? Math.max(0, fight.me) : 0, name = (i) => worn[1][i] || `Player ${i + 1}`;
    $('toPractice').hidden = $('toWatch').hidden = !alone; $('reset').hidden = far;
    $('back').firstChild.data = watching() ? 'Leave' : far ? 'Leave match' : quest ? 'World map' : 'Main menu';
    $('keys2').hidden = mode !== 'two' && !(alone && dummy === 'keys');
    $('who1').textContent = `${watching() ? name(0) : far || bot ? 'You' : 'Player 1'}: ${FIGHTERS[both[mine]].name}`;
    $('who2').textContent = `${far ? name(1 - mine) : alone ? 'Dummy' : bot ? botName() : 'Player 2'}: ${FIGHTERS[both[1 - mine]].name}`;
    devPanel(mode === 'dev');
  }
  // The dev menu sits next to the arena. While it's hidden, the arena has the whole window.
  function devPanel(on) { $('devPanel').hidden = !on; $('devShow').hidden = on || mode !== 'dev'; }
  // Real full screen, if the options say so and the browser allows it. It only works right after a click or a key.
  let later = false; // it didn't, because a controller started the fight: try again at the next key or click
  function full(on) {
    const page = document.documentElement, keys = navigator.keyboard;
    later = false;
    if (!document.fullscreenEnabled || on === !!document.fullscreenElement) return;
    if (!on) document.exitFullscreen().catch(() => {});
    else page.requestFullscreen({ navigationUI: 'hide' }).then(() => keys && keys.lock && keys.lock(['Escape'])).catch(() => { later = playing; }); // so Esc can pause. Holding it still leaves full screen
  }
  const battle = (on) => { if (options.values.full === 1 || (on && options.values.full)) full(on); };
  for (const type of ['keydown', 'pointerup']) addEventListener(type, (e) => { if (later && playing && e.code !== 'Escape') battle(true); }, true);
  function start(how) {
    mode = how; playing = true;
    screen(''); $('over').hidden = true; wardrobe();
    if (how === 'dev') dev.open();
    reset(); labels(); battle(true);
  }

  // The showcase. It comes from the Local screen, practice or dev mode, and goes back there.
  let cameFrom = '';
  function watch(from) {
    cameFrom = from; mode = 'show'; playing = true;
    dev.close(); screen(''); $('over').hidden = true;
    showcase.open(kinds[0]); labels(); battle(true);
  }
  function unwatch() { if (cameFrom === 'setup') { playing = false; if (options.values.full === 1) full(false); go('local'); } else start(cameFrom); }

  // The fighter screen, before a fight on this computer: one player for practice, or two
  function choose(how) {
    mode = how; screen('select'); seats();
    const all = Object.keys(FIGHTERS).filter(Profile.has), both = how === 'bot' ? [kinds[0], all[Math.floor(Math.random() * all.length)]] : kinds; // a bot starts as someone random, and you can change that
    select.open({ names: how === 'two' ? ['Player 1', 'Player 2'] : how === 'bot' ? [menu.name || 'You', botName()] : ['Player 1'], kinds: both, solo: how === 'bot', back: () => screen('setup'), done(picked) { picked.forEach((id, i) => setFighter(i, id)); start(how); } });
  }
  // ---- The campaign ----
  function embark(n) {
    quest = null; mode = 'bot';
    const next = Campaign.play(journey.save, n);
    setFighter(0, journey.save.kind); setFighter(1, next.boss ? next.level.or : next.kind);
    quest = next;
    quest.name = quest.boss ? 'Boss' : 'Enemy';
    start('bot');
  }
  function toMap() { quest = null; playing = false; $('over').hidden = true; journey.back(); }
  function questOver() {
    const more = quest.next(state);
    if (more) { // the second enemy walks in
      kinds[1] = quest.kind; help(1); wardrobe();
      state = more; prev = structuredClone(state); bot = quest.brain(); view.clear(); dress(); labels();
      return;
    }
    const won = state.winner === 0, text = won ? journey.won(quest.n) : journey.lost(quest.n);
    over(won ? `${quest.level.name}: won!` : 'You were knocked out');
    $('again').textContent = won ? 'Continue' : 'Try again'; $('settings').textContent = 'World map'; $('settings').hidden = won;
    $('overText').textContent = text; $('overText').hidden = !text; ending.first();
  }
  // Keys in the campaign's screens
  const WAY = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'yes', Space: 'yes' };
  addEventListener('keydown', (e) => {
    if (menu.where !== 'campaign' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input')) return;
    const what = WAY[e.code] || (options.keys[e.code] && options.keys[e.code][1] === IN.LIGHT ? 'yes' : '');
    if (!what || (what === 'yes' && (e.repeat || e.target.closest('button')))) return;
    e.preventDefault(); e.stopImmediatePropagation(); journey.press(what); // the screen this opens must not hear the same key
  });
  // Online, everyone chooses on their own computer. Choosing also means you're ready.
  function pick(kind, foe) {
    screen('select');
    select.open({ names: [menu.name || 'You'], kinds: [kind], foe, back() { online.ready(false); screen('online'); }, done([id]) { battle(true); online.choose(id); }, freed: () => online.ready(false) });
  }

  // ---- Pausing. The fight itself knows who paused (js/sim.js), and this shows the menu for it. ----
  let stopped = 0, pausedAt = 0, leftAt = -1000; // leftAt: when the browser left full screen by itself
  function pressPause(i = 0) {
    if (mode === 'show') { unwatch(); return; }
    if (watching() || peek || (fight && stuck >= 40)) { peek = !peek && !state.paused; return; } // while your friend is silent the fight can't pause, but you can still leave
    clicks[i] |= Sim.PAUSE; pausedAt = performance.now(); if (!fight) state.pausing[i] = 0;
  }
  function pauses() {
    if (state.paused) peek = false;
    const who = !playing ? 0 : peek ? 3 : state.paused; // 3: only you, while the fight goes on
    if (view) view.show.bars = who || mode === 'show' ? 0 : 1; // the showcase has its own words there
    $('hold').style.visibility = playing && state.phase === 5 ? 'hidden' : ''; // the words of the intro are there. The key still pauses
    if (who === stopped) return;
    stopped = who; held.clear();
    if (!who) { pause.hide(); if (playing) battle(true); return; }
    const mine = !fight || peek || who - 1 === fight.me;
    pause.show(peek ? (watching() ? 'The fight goes on' : 'Waiting for your friend') : fight ? (mine ? 'You paused' : `${worn[1][who - 1] || 'Your friend'} paused`) : lone() ? '' : `Player ${who} paused`, mine);
  }
  // ---- Controllers ----
  // Which player a controller belongs to, or -1. Alone or online, every controller is yours.
  const playerOf = (p) => (fight || mode === 'bot' ? 0 : practice() ? (dummy === 'keys' && pads.list.indexOf(p) === 1 ? 1 : 0) : seat.indexOf(p.index));
  // One controller goes to player 2, so the other can use the keyboard. Two go to one player each.
  function seats() {
    const all = pads.list.map((p) => p.index), gone = (i) => !all.includes(seat[i]);
    if (playing && mode === 'two') { // in the middle of a match nobody trades places
      for (const n of all) if (!seat.includes(n)) { const i = gone(1) ? 1 : gone(0) ? 0 : -1; if (i >= 0) seat[i] = n; }
    } else {
      if (seat.some((n) => n >= 0 && !all.includes(n))) chose = false;
      if (!chose) seat = all.length > 1 ? [all[0], all[1]] : [-1, all.length ? all[0] : -1];
    }
    drawSeats();
  }
  function drawSeats() {
    for (const i of [0, 1]) {
      const box = $('seat' + i), list = [[-1, 'Keyboard'], ...pads.list.map((p, n) => [p.index, pads.list.length > 1 ? `Controller ${n + 1}` : 'Controller'])];
      box.replaceChildren(); choices(box, list, pads.list.some((p) => p.index === seat[i]) ? seat[i] : -1, (n) => { if (n >= 0 && seat[1 - i] === n) seat[1 - i] = seat[i]; seat[i] = n; chose = true; drawSeats(); });
    }
    $('seatHint').hidden = pads.list.length > 0 || foe >= 0;
    document.querySelectorAll('.with').forEach((el) => { el.hidden = !pads.list.length || foe >= 0; }); // without a controller there's nothing to choose, and against a bot everything is yours
  }
  let noteEnd = 0;
  function note(text) { $('note').textContent = text; $('note').hidden = false; clearTimeout(noteEnd); noteEnd = setTimeout(() => { $('note').hidden = true; }, 3500); }
  function plugged(came, went) {
    const lost = playing && mode !== 'show' && !state.paused && went.length ? went.map((p) => (lone() ? (pads.list.length ? -1 : 0) : seat.indexOf(p.index))).find((i) => i >= 0 && hands[i]) : undefined;
    seats();
    if (lost !== undefined) pressPause(lost); // like taking your hands off: the fight waits for you
    const p = came[came.length - 1], i = p && mode === 'two' && playing ? seat.indexOf(p.index) : -1;
    if (went.length) note('Controller disconnected'); else if (p) note(i >= 0 ? `Controller connected: player ${i + 1}` : 'Controller connected');
  }
  // The keys on screen are the ones you're using: keyboard or controller.
  function using(i, kind) {
    if (hands[i] === kind) return;
    hands[i] = kind;
    if (kind) options.shape = kind;
    signs();
  }
  function signs() {
    if (fight) { const me = Math.max(0, fight.me); about(state.players[me].kind, state.players[1 - me].kind); } else for (const i of [0, 1]) help(i);
    for (const i of [0, 1]) keyText(i);
    apply(); skipping(); showcase.signs(); shown = ''; if (pause.open) pause.hint();
    if (select && menu.where === 'select') select.tell();
  }
  // Once per picture: what the controllers do, in the fight or in a menu
  function control(now) {
    padHeld.fill(0);
    for (const p of pads.poll(now, plugged)) {
      const i = playerOf(p), fresh = [...p.fresh];
      if (fresh.length && i >= 0) using(i, p.kind);
      if (options.asking) { const b = fresh[0]; if (b !== undefined) options.press(b); pads.hush(p); continue; }
      if (mode === 'show' && !menu.where) { for (const what of p.menu) if (mode === 'show' && !menu.where) showcase.press(what); pads.hush(p); continue; }
      if (menu.where || !playing || state.paused || peek) { steer(p, i); pads.hush(p); continue; }
      if (i < 0) continue;
      if (fresh.some((b) => options.buttons[b] === Sim.PAUSE)) { pads.hush(p); pressPause(i); continue; }
      const only = (list) => pads.bits(p, options.buttons, list) & ~Sim.PAUSE;
      padHeld[i] |= only(p.down); padTapped[i] |= only(p.fresh);
      if (state.phase === 4 && p.fresh.has(p.yes)) padTapped[i] |= IN.LIGHT; // the button that says yes in a menu takes a card too
      if (state.phase === 4 && fresh.includes(1 - p.yes)) { // and the one that says no skips. Not right away, so mashing specials at the end of a round can't do it
        const q = state.pick[fight ? fight.me : i];
        if (q.left && !q.asking && q.age > 40) padTapped[i] |= 1 << (Sim.PICK_BIT + q.offers.length);
      }
    }
  }
  function steer(p, i) {
    const bits = { up: IN.JUMP, down: IN.DOWN, left: IN.LEFT, right: IN.RIGHT, yes: IN.LIGHT };
    for (const what of p.menu) {
      const way = ['up', 'down', 'left', 'right'].includes(what);
      if (menu.where === 'campaign') { journey.press(what); if (menu.where !== 'campaign') break; continue; }
      if (menu.where === 'select') { if (i >= 0) select.press(i, what); if (menu.where !== 'select') break; continue; }
      if (menu.where && menu.where !== 'home' && !cursor.at) { cursor.open($('home')); if (way || what === 'yes') continue; } // a link or the mouse opened this screen: first show where you are
      if (menu.where === 'home') menu.press(what === 'start' ? 'yes' : what);
      else if (shop.here && (what === 'before' || what === 'after')) shop.turn(what === 'before' ? -1 : 1);
      else if (menu.where) {
        const go = $({ setup: 'go', online: 'ready' }[menu.where] || 'toHome');
        if (way) cursor.move(what); else if (what === 'yes') cursor.press(); else if (what === 'no') home(); else if (what === 'start' && go.id !== 'toHome' && go.getClientRects().length) go.click();
      } else if (!playing) {
        if (resting()) break;
        if (what === 'up' || what === 'down') ending.move(what === 'up' ? -1 : 1); else if (what === 'yes' || what === 'start') ending.press();
      } else if (pause.open && (lone() || i === state.paused - 1)) {
        if (what === 'start') pressPause(lone() ? 0 : i); else if (what === 'no') pause.back(); else if (bits[what]) pause.key(bits[what]);
      } else continue;
      if (menu.where && menu.where !== 'home') cursor.open($('home'));
      if (menu.where || !playing || !(state.paused || peek)) break; // that opened something else
    }
  }
  // The cards both of you have now, for the pause menu
  function holding() {
    $('mine').replaceChildren(...[0, 1].map((n) => {
      const i = fight && fight.me === 1 ? 1 - n : n, box = make('div'), dl = make('dl', undefined, 'list');
      dl.append(...state.cards[i].map(([id, count, k]) => cardRow(CARDS[id], count, k)));
      box.append(make('h3', `Cards of ${FIGHTERS[state.players[i].kind].name}`), state.cards[i].length ? dl : make('p', 'None yet.'));
      return box;
    }));
  }
  // The end of a match. Keys do nothing for a second, so still hitting attack doesn't choose something.
  let endedAt = 0;
  const resting = () => performance.now() - endedAt < 1000;
  function over(title) {
    endedAt = performance.now(); playing = false; held.clear(); $('cards').hidden = $('wait').hidden = true;
    $('overTitle').textContent = title; $('over').hidden = false; $('overText').hidden = true;
    $('again').textContent = 'Rematch'; $('settings').textContent = fight ? 'Back to room' : 'Settings'; $('settings').hidden = false;
    ending.first(); Effects.play('victory'); $('overCoins').hidden = true;
  }
  // Coins for the fight that just ended. Practice, dev mode and a friend on the same computer pay nothing.
  function pay(what) { const { coins } = Profile.earn(what); $('overCoins').textContent = `+${coins} coins`; $('overCoins').hidden = !coins; }
  function home() {
    if (fight) stop();
    quest = null;
    online.leave(); dev.close();
    help(0); help(1); $('how1').hidden = $('who2').hidden = false;
    screen('home');
    if (options.values.full === 1) full(false);
  }
  // Esc and the Back button: from the fighter screen to where you came from, from everywhere else to the main menu
  function leave() { if (menu.where === 'select') select.back(); else if (menu.where === 'campaign') journey.press('no'); else home(); }
  // One of the buttons in the main menu, or 'home' to go back
  function go(name) {
    if (options.values.full === 2) full(true);
    if (name === 'home') home();
    else if (name === 'campaign') journey.open();
    else if (name === 'local') { mode = 'two'; settings(); wardrobe(); screen('setup'); }
    else if (name === 'online') { settings('onRules', online.rules); screen('online'); online.open(); }
    else if (name === 'options') { $('options').append($('optAll')); screen('options'); options.draw(); }
    else if (name === 'dev') start('dev');
    else if (name === 'shop' || name === 'locker') { screen(name); shop.open(name); }
  }

  // ---- Playing online (js/online.js has the rooms, js/rollback.js keeps both fights the same) ----
  function begin(match, both, looks, names) {
    fight = match; stuck = 0; mode = 'online'; playing = true; shown = '';
    held.clear(); tapped.clear(); clicks.fill(0); peek = false;
    screen(''); $('over').hidden = $('wait').hidden = true;
    worn = [looks, names];
    const mine = Math.max(0, fight.me); about(both[mine], both[1 - mine]);
    if (view) { view.clear(); view.you = fight.me; view.wear(looks, names); skipping(); }
    [prev, state] = fight.pictures;
    labels(); battle(true);
  }
  // Your fighter's moves, and your friend's
  function about(mine, theirs) {
    help(0, mine, 0); if (theirs) help(1, theirs, 0);
    $('how1').hidden = $('who2').hidden = !theirs;
  }
  function stop() { // back to the room
    fight = null; playing = peek = false; shown = ''; mode = 'two';
    if (view) view.you = -1;
    $('cards').hidden = $('wait').hidden = $('over').hidden = true;
    reset(); screen('online');
    if (options.values.full === 1) full(false);
  }
  // One step online. Your friend's keys may arrive late, so what you see can still change a little.
  function step() {
    const { events, moved } = fight.tick(inputs()[0]);
    online.post();
    [prev, state] = fight.pictures;
    view.react(events, state); Effects.react(events, state);
    if (moved && !state.paused && !state.back) { view.tick(state); Effects.tick(state); }
    stuck = moved ? 0 : stuck + 1;
    if (moved && peek && !watching()) peek = false; // your friend is back
    $('wait').hidden = stuck < 40;
    if (fight.sure.phase !== 3) return;
    state = prev = fight.sure;
    over(`${FIGHTERS[state.players[state.winner].kind].name} wins the match!`);
    if (!watching()) pay({ from: 'online', won: state.winner === fight.me });
    online.over(); ending.first(); // which buttons there are depends on the room
  }
  // After a match: who already wants another one?
  function waiting(mine, theirs) {
    if (!fight) return;
    const won = state.winner === fight.me;
    $('again').textContent = mine ? 'Waiting' : 'Rematch';
    $('overText').textContent = mine ? 'Waiting for your friend...' : theirs ? 'Your friend wants a rematch.' : won ? 'You won!' : 'Your friend won.';
    $('overText').hidden = false;
  }

  // ---- Choosing cards between rounds ----
  function dealt() {
    const on = playing && state.phase === 4, now = on ? JSON.stringify(state.pick.map((q) => [q.left, q.at, q.offers, q.asking, q.skipped])) : '';
    if (now === shown) return;
    shown = now; $('cards').hidden = !on;
    if (!on) return;
    state.pick.forEach((q, i) => {
      const me = fight ? fight.me : bot ? 0 : -1, called = fight ? worn[1][i] : bot ? botName() : '', side = $('cards').children[i], kind = state.players[i].kind, title = make('h2', FIGHTERS[kind].name + (i === me ? ' (you)' : called ? ` (${called})` : '')), color = Skins.look(kind, (fight ? worn[0] : coats())[i]).light;
      title.style.color = color;
      const far = me >= 0 ? i !== me : !!fight, keys = lone() ? 0 : i; // your friend or the bot chooses their own cards
      const why = q.lucky ? 'You skipped last time: better cards' : !state.round ? 'Before round 1' : state.winner < 0 ? 'Double knockout: better luck for both' : state.winner === i ? 'Won the round' : 'Lost the round: better luck';
      if (!q.left) { side.replaceChildren(title, make('p', why), make('div', q.skipped ? 'Skipped. Better cards next time!' : q.total ? 'Ready!' : 'No card this time', 'done')); return; }
      const asking = q.asking && CARDS[q.asking], hand = make('div', undefined, 'hand');
      const list = asking ? asking.choices.map((c) => [q.asking, c.name, c.text]) : q.offers.map((id) => [id, CARDS[id].name, CARDS[id].text]);
      list.forEach(([id, name, text], n) => {
        const c = CARDS[id], b = make('button', undefined, `card t${c.tier}${n === q.at ? ' on' : ''}`), have = Cards.count(state.cards[i], id);
        b.type = 'button';
        b.append(picture(id), make('strong', name), make('small', asking ? 'Put it in your mines' : TIERS[c.tier] + (have ? `, you have ${have}` : '')), make('span', text));
        if (far) b.disabled = true; else b.addEventListener('click', () => { clicks[keys] = 1 << (Sim.PICK_BIT + n); });
        hand.append(b);
      });
      const skip = make('button', (hands[keys] && !far ? `${Pad.answers(hands[keys])[1]} to skip` : 'Skip') + ': no commons next time, and at least one rare', 'skip' + (q.at === list.length ? ' on' : ''));
      skip.type = 'button'; skip.hidden = !!asking;
      if (far) skip.disabled = true; else skip.addEventListener('click', () => { clicks[keys] = 1 << (Sim.PICK_BIT + list.length); });
      const [back, on, light, heavy] = ['left', 'right', 'light', 'heavy'].map((id) => keyOf(keys, id)), take = hands[keys] ? Pad.answers(hands[keys])[0] : `${light} or ${heavy}`;
      side.replaceChildren(title, make('p', asking ? 'Which spell goes in your mines?' : why + (q.left > 1 ? `. ${q.left} cards to pick` : '')), hand, skip, make('p', far ? `${called || 'Your friend'} is choosing.` : `${back} ${on} to look, ${take} to take`));
    });
  }

  // ---- Cards to try in practice, and the list of all of them ----
  function tryouts(i) {
    const box = document.querySelector(`.try[data-player="${i}"]`), grid = make('div', undefined, 'grid'), about = make('p', i ? 'The dummy can have cards too.' : 'Click a card to try it. Click again for more of the same.');
    trying[i] = trying[i].filter(([id]) => !CARDS[id].kind || CARDS[id].kind === kinds[i]);
    for (const c of Object.values(CARDS).filter((q) => !q.kind || q.kind === kinds[i])) {
      const b = make('button', undefined, `t${c.tier}`);
      const tell = () => { const h = trying[i].find((q) => q[0] === c.id); about.textContent = `${c.name}: ${c.text}.` + (h && c.choices ? ` Now: ${c.choices[h[2] - 1].name}.` : ''); };
      const mark = () => { const h = trying[i].find((q) => q[0] === c.id); if (h) b.dataset.n = c.choices ? h[2] : h[1]; else delete b.dataset.n; };
      b.type = 'button'; b.setAttribute('aria-label', c.name); b.append(picture(c.id)); mark();
      b.addEventListener('mouseenter', tell); b.addEventListener('focus', tell);
      b.addEventListener('click', () => {
        const h = trying[i].find((q) => q[0] === c.id), k = c.choices ? 2 : 1;
        if (!h) trying[i].push([c.id, 1, c.choices ? 1 : 0]); else if (h[k] < (c.choices ? c.choices.length : c.most)) h[k]++; else trying[i].splice(trying[i].indexOf(h), 1);
        mark(); tell(); b.blur(); if (practice() && playing) renew();
      });
      grid.append(b);
    }
    box.replaceChildren(make('h3', 'Try cards'), grid, about);
  }
  function cardRow(c, count = 0, k = 0) {
    const d = make('div', undefined, `t${c.tier}`), kinds = c.choices ? `: ${k ? c.choices[k - 1].name.toLowerCase() : c.choices.map((q) => q.name.toLowerCase()).join(', ')}` : '';
    d.append(picture(c.id), make('dt', c.name + (count > 1 ? ` ×${count}` : count ? '' : ` (${TIERS[c.tier].toLowerCase()})`)), make('dd', `${c.text}${kinds}.`));
    return d;
  }
  function catalog() {
    const all = Object.values(CARDS);
    $('list').append(...all.filter((c) => !c.kind).map((c) => cardRow(c)));
    for (const [kind, f] of Object.entries(FIGHTERS)) { const dl = make('dl', undefined, 'list'); dl.append(...all.filter((c) => c.kind === kind).map((c) => cardRow(c))); $('own').append(make('h3', `Only for ${f.name}`), dl); }
  }

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || menu.where || e.target.closest('input:not([type=range])')) return;
    const key = options.keys[e.code];
    if (mode === 'show') {
      const what = { KeyQ: 'before', KeyE: 'after', Escape: 'no' }[e.code] || WAY[e.code];
      if (!what || (e.repeat && !['up', 'down'].includes(what)) || (what === 'yes' && e.target.closest('button')) || (what === 'no' && performance.now() - leftAt < 400)) return;
      e.preventDefault(); e.stopImmediatePropagation(); using(0, null); showcase.press(what); // the screen this opens must not hear the same key
      return;
    }
    if (!playing) { // the end of a match
      if ($('over').hidden || resting()) return;
      if (key && key[1] & (IN.JUMP | IN.UP)) ending.move(-1); else if (key && key[1] === IN.DOWN) ending.move(1);
      else if (key && key[1] === IN.LIGHT && !e.repeat) ending.press(); else return;
      e.preventDefault(); return;
    }
    if (key) using(fight || mode === 'bot' || (practice() && dummy !== 'keys') ? 0 : key[0], null);
    if (key && key[1] === Sim.PAUSE && !e.repeat) { e.preventDefault(); if (performance.now() - leftAt > 400) pressPause(lone() ? 0 : key[0]); return; }
    if (pause.open) { // whoever paused moves through the menu. Online, everyone has their own
      if (e.code === 'Enter') { if (!e.target.closest('button')) { e.preventDefault(); pause.key(IN.LIGHT); } return; }
      if (!key || !(lone() || key[0] === state.paused - 1)) return;
      if (e.repeat && !(key[1] & (IN.JUMP | IN.UP | IN.DOWN))) return;
      e.preventDefault(); pause.key(key[1]);
      return;
    }
    if (e.code === 'Enter' && !e.repeat && !fight && practice() && !e.target.closest('button')) return reset();
    if (!key) return;
    if (e.target.closest('button')) e.target.blur();
    e.preventDefault(); held.add(e.code); if (!e.repeat) tapped.add(e.code);
  });
  // The browser left full screen, with Esc for example: that pauses too.
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && playing && !state.paused && !peek && performance.now() - pausedAt > 400) { pressPause(); leftAt = pausedAt; } });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => { held.clear(); pads.list.forEach(pads.hush); });

  const menu = Menu.create({ go, back: leave, worn() { if (options) { wardrobe(); dress(); } } });
  const options = Options.create({
    make, choices, save: menu.save, load: menu.load,
    changed() {
      apply();
      signs();
      if (menu.where === 'options' && options.values.full !== 1) full(options.values.full === 2);
    },
  });
  const shop = Shop.create({ menu, make, cursor, play: Effects.play });
  const ending = Menu.list($('overList'), () => {});
  const pause = Pause.create({
    cursor,
    answers() { const i = mode === 'two' && state.paused ? state.paused - 1 : 0; return hands[i] ? Pad.answers(hands[i]) : [keyOf(i, 'light'), keyOf(i, 'heavy')]; },
    go(name) { if (name === 'on') pressPause(fight ? 0 : state.paused - 1); else if (name === 'watch') watch(mode); else if (name === 'again') { reset(); battle(true); } else if (watching()) $('watchStop').click(); else if (quest) toMap(); else home(); },
    watching,
    page(name) { if (name === 'cards') holding(); else if (name === 'options') { $('pauseOptions').append($('optAll')); options.draw(); } },
  });
  function apply() { $('holdKey').textContent = keyOf(0, 'pause'); menu.still = !options.values.moving; Sound.volume(options.values.sounds, options.values.music); if (view) { view.show.shake = options.values.shake; view.show.light = options.values.light; } }
  function setFighter(i, id) {
    kinds[i] = id; help(i); tryouts(i); wardrobe();
    if (playing) { renew(); labels(); } else reset();
    document.querySelectorAll(`.pick[data-player="${i}"]:not(.coat)`).forEach((box) => press([...box.children], box.children[Object.keys(FIGHTERS).filter(Profile.has).indexOf(id)]));
  }
  const dev = Dev.create({
    make, choices, kinds, reset: renew, state: () => state, fighter: setFighter,
    retune() { if (state.dev) Sim.retune(state); },
    boxes(on) { if (view) view.show.boxes = on ? 1 : 0; },
    give(i, c) {
      const had = c && trying[i].find((q) => q[0] === c.id);
      if (!c) trying[i] = []; else if (!had) trying[i].push([c.id, 1, c.choices ? 1 : 0]); else if (had[1] < c.most) had[1]++;
      tryouts(i); renew();
    },
  });
  // The fighters you can practice with: again when one is unlocked
  function roster() {
    document.querySelectorAll('.pick[data-player]:not(.coat)').forEach((box) => {
      const i = Number(box.dataset.player); box.replaceChildren();
      for (const id of Object.keys(FIGHTERS)) choices(box, Profile.has(id) ? [[id, FIGHTERS[id].name, SKINS[id][0].look.base]] : [], kinds[i], (v) => setFighter(i, v));
    });
  }
  const showcase = Showcase.create({
    make, name: (what) => keyOf(0, what), play: Effects.play, start: () => reset(), back: unwatch,
    answers: () => (hands[0] ? [...Pad.answers(hands[0]), Pad.NAMES[hands[0]][9]] : ['Enter', 'Esc', '']), turns: () => (hands[0] ? Pad.NAMES[hands[0]].slice(4, 6) : ['Q', 'E']),
    practice(kind) { const how = cameFrom === 'dev' ? 'dev' : 'alone'; mode = how; playing = false; setFighter(0, kind); start(how); },
  });
  roster(); Profile.on(() => { roster(); wardrobe(); });
  for (const i of [0, 1]) { help(i); keyText(i); tryouts(i); }
  foe = Bot.LEVELS[menu.load('law-foe')] ? Number(menu.load('law-foe')) : -1; opponents();
  apply(); settings(); catalog(); wardrobe(); drawSeats();
  select = Select.create({
    menu, coat: (i, both) => (i ? coats(both)[1] : menu.worn[both[0]]), wear(i, kind, n) { if (i) second[kind] = n; else menu.wear(kind, n); },
    get keys() { return options.keys; }, answer: (i, n) => (hands[i] ? Pad.answers(hands[i])[n] : keyOf(i, ['light', 'heavy'][n])), using: (i) => using(i, null), still: () => !options.values.moving, play: Effects.play,
  });
  journey = Journey.create({
    menu, make, picture, home, keys: () => (hands[0] ? `${Pad.answers(hands[0])[0]} to go on, ${Pad.answers(hands[0])[1]} to skip` : 'Enter to go on, Esc to skip'), show: () => screen('campaign'), fight: embark, still: () => !options.values.moving,
    choose(kind, done) { mode = 'alone'; screen('select'); select.open({ names: [menu.name || 'You'], kinds: [kind], back: () => done(''), done: ([id]) => done(id) }); },
  });
  online = Online.create({
    SETTINGS, rules, begin, stop, waiting, about, pick, cleanName: menu.cleanName,
    skin: (kind) => menu.worn[kind], full: () => battle(true), get name() { return menu.name; },
    // Something changed in the room while you choose. foe: null when there's nobody to fight any more
    picking(foe, ready) { if (menu.where !== 'select') return; if (foe) select.update(foe, ready); else screen('online'); },
  });
  choices($('dummy'), Object.entries(DUMMY).map(([id, d]) => [id, d.name]), dummy, (id) => { dummy = id; labels(); });
  const click = (id, does) => $(id).addEventListener('click', (e) => { e.currentTarget.blur(); does(e.currentTarget); });
  click('go', () => choose(foe < 0 ? 'two' : 'bot'));
  click('alone', () => choose('alone')); click('watch', () => watch('setup'));
  click('again', (b) => { if (quest && b.textContent === 'Continue') { quest = null; journey.after(); } else if (fight) { battle(true); online.ready(b.textContent === 'Rematch'); } else start(mode); });
  click('settings', () => { if (quest) toMap(); else if (fight) { stop(); online.open(); } else go('local'); });
  click('leave', home); click('toHome', leave);
  click('normal', () => { Object.assign(rules, RULES); remember(); settings(); });
  click('hold', () => pressPause());
  click('devHide', () => devPanel(false)); click('devShow', () => devPanel(true)); click('devNormal', () => dev.normal());

  reset();
  Render.loadAll().then((art) => {
    view = Render.create($('game'), art); apply(); dress();
    const STEP = 1000 / 60;
    let last = performance.now(), owed = 0, fit = true;
    new ResizeObserver(() => { fit = true; }).observe($('stage'));
    if (fight) { view.you = fight.me; view.wear(...worn); }
    function frame(now) {
      requestAnimationFrame(frame); // first, so one mistake below can't freeze the game
      owed = Math.min(owed + now - last, 100); last = now;
      control(now);
      if (menu.where === 'select') Music.play('select', select.set ? 0.45 : 1); // quieter once everyone here has chosen
      else Music.play(menu.where || !playing ? 'menu' : 'fight', playing && (state.paused || peek || mode === 'show') ? 0.35 : 1);
      if (fit) { fit = false; view.size($('stage').clientWidth, $('stage').clientHeight); }
      if (menu.where) { menu.frame(now); if (menu.where === 'select') select.frame(now); if (shop.here) shop.frame(now); if (menu.where === 'campaign') journey.frame(now); if (!fight) { owed = 0; return; } }
      const fast = mode === 'dev' ? dev.pace : mode === 'show' ? showcase.pace : 1; // 0: paused
      if (!fast) owed = dev.take() || state.paused || clicks[0] ? STEP : 0; // pausing still works then
      const pace = STEP * (fight ? fight.pace() : 1) / (fast || 1);
      while (owed >= pace) {
        owed -= pace;
        if (!playing) continue;
        if (fight) { step(); continue; }
        if (quest) quest.step(state);
        if (mode === 'show' && showcase.over) { showcase.again(); reset(); }
        prev = structuredClone(state);
        const events = Sim.step(state, inputs());
        if (state.round !== prev.round) prev = structuredClone(state);
        if (state.paused || state.back) continue;
        view.react(events, state); view.tick(state); if (mode !== 'show' || showcase.loud) { Effects.react(events, state); Effects.tick(state); }
        if (state.phase === 3 && quest) { questOver(); continue; }
        if (state.phase === 3) {
          over(`${FIGHTERS[state.players[state.winner].kind].name} wins the match!`);
          if (bot) { pay({ from: 'bot', level: foe, won: !state.winner }); $('overText').textContent = state.winner ? `The ${botName().toLowerCase()} won.` : `You beat the ${botName().toLowerCase()}!`; $('overText').hidden = false; }
        }
      }
      pauses(); dealt();
      view.draw(prev, state, playing && !stuck && !state.paused ? owed / pace : 1);
    }
    requestAnimationFrame(frame);
  }).catch(() => { $('hint').textContent = 'The pictures did not load. Refresh to try again.'; });
  screen('home');
  if (online.asked) { settings('onRules', online.rules); screen('online'); online.start(); }
  window.game = { get state() { return state; }, get online() { return online.debug; }, get view() { return view; }, get select() { return select; }, menu, dev, pause, showcase }; // for tests
})();
