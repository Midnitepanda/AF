// Keyboard, menus and the 60-steps-a-second loop.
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
      'leaves a clone that copies your lights and heavies. Press again to swap places with it',
      'dash through them; the cuts open a moment later. Press again to go back, up to 3 times',
      'spin upward and drag them with you',
      'let them hit you: a log takes the hit and you strike from behind. In the air: a belly dive that cracks the ground',
      'throw 3 tagged knives that stick to anything. Press again to blow them up',
      'vanish and cut from every side, then drop from the sky',
    ],
    evenfall: [
      'hold it to fly the orb yourself with the arrows, let go to blow it up',
      '5 feathers stop in the air, then all dart at them',
      'a tornado that lifts you and traps them',
      'a mine that launches whoever touches it, up to 3, on the ground or in the air',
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
      'reel them in, or pull yourself to a wall or web',
      'spin up on a thread. Press again to drill back down',
      'a sticky web, on the ground or in the air. Slam them into it and it wraps them up. It also gives you your jumps back. 1 silk',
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
  };
  // The settings before a match: [name, what it's called, [value, label] for each choice].
  const SETTINGS = [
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
  let state, prev, view, mode = 'alone', dummy = 'stand', playing = false, shown = ''; // mode: alone, two (on one keyboard), dev or online
  let fight = null, online = null, worn = null, stuck = 0; // online: the fight, the room, what both wear and are called, and for how many steps your friend has been silent
  const $ = (id) => document.getElementById(id), practice = () => mode !== 'two';

  function reset() {
    if (fight) return;
    state = Sim.create(kinds, { practice: practice(), rules: practice() ? {} : rules, seed: Math.floor(Math.random() * 2 ** 31), cards: practice() ? trying : undefined, dev: mode === 'dev' ? dev.numbers : undefined }); prev = structuredClone(state);
    if (view) view.clear();
    dress();
  }
  function inputs() {
    const r = [0, 0];
    for (const k of [...held, ...tapped]) if (options.keys[k]) r[options.keys[k][0]] |= options.keys[k][1];
    tapped.clear();
    clicks.forEach((bits, i) => { r[i] |= bits; clicks[i] = 0; });
    if (fight) return [r[0] | r[1], 0]; // online, both halves of the keyboard are yours
    if (practice() && DUMMY[dummy].press) {
      const [a, b] = state.players, away = (a.x - b.x) / ONE;
      r[1] = DUMMY[dummy].press(state, away < 0 ? IN.LEFT : IN.RIGHT, Math.abs(away));
    }
    return r;
  }
  // Skins: player 1 wears what you chose in the menu. When both would look the same, player 2 gets the next one.
  function coats() {
    const [a, b] = kinds, one = menu.worn[a], two = second[b] || 0;
    return [one, a === b && one === two ? (two + 1) % SKINS[b].length : two];
  }
  function dress() { if (view && !fight) view.wear(coats(), [menu.name, '']); }
  function wardrobe() {
    document.querySelectorAll('.coat').forEach((box) => {
      const i = Number(box.dataset.player); box.replaceChildren();
      choices(box, SKINS[kinds[i]].map((k, n) => [n, k.name, k.look.base]), coats()[i], (n) => { if (i) second[kinds[1]] = n; else menu.wear(kinds[0], n); wardrobe(); dress(); });
    });
  }
  // What the keys are called, for player i
  const keyOf = (i, id) => options.sign(i, id);
  function keyText(i) {
    const k = (id) => { const b = document.createElement('b'); b.textContent = keyOf(i, id); return b; }, br = document.createElement('br');
    $('keys' + (i + 1)).replaceChildren(k('left'), ' ', k('right'), ' run, ', k('jump'), ' jump, ', k('down'), ' down, ', k('roll'), ' roll', br, k('light'), ' light, ', k('heavy'), ' heavy, ', k('block'), ' block, ', k('special'), ' special', i ? ' (or number pad 1, 2, 3, 5 and 0 to roll)' : '');
  }
  function help(i, kind = kinds[i], right = i) {
    const special = keyOf(right, 'special'), fwd = `${keyOf(right, 'left')} or ${keyOf(right, 'right')}`, [up, down, block, heavy] = ['jump', 'down', 'block', 'heavy'].map((id) => keyOf(right, id));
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
      choices(box, list, rules[id], (v) => { rules[id] = v; remember(); changed(); });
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
  // Which screen is open: 'home', 'setup', 'online', 'options', 'bye', or '' for the arena.
  function screen(name) {
    menu.show(name); options.stop();
    if (name) { playing = false; held.clear(); }
  }
  function labels() {
    const far = mode === 'online', alone = practice() && !far;
    $('dummy').hidden = !alone; $('keys2').hidden = mode !== 'two' && !(alone && dummy === 'keys');
    $('who1').textContent = far ? 'You' : 'Player 1';
    $('who2').textContent = far ? 'Your friend' : alone ? 'Training dummy' : 'Player 2';
    $('reset').hidden = far; $('back').textContent = far ? 'Leave the match' : 'Main menu';
    $('devPanel').hidden = mode !== 'dev'; $('arena').classList.toggle('dev', mode === 'dev');
    $('arena').classList.toggle('choosing', far);
    document.querySelectorAll('.try').forEach((box) => { box.hidden = !alone; });
  }
  function start(how) {
    mode = how; playing = true;
    screen(''); $('over').hidden = true; labels(); wardrobe();
    if (how === 'dev') dev.open();
    reset();
  }
  // The end of a match
  function over(title) {
    playing = false; held.clear(); $('cards').hidden = $('wait').hidden = true;
    $('overTitle').textContent = title; $('over').hidden = false; $('overText').hidden = true;
    $('again').textContent = 'Rematch'; $('settings').textContent = fight ? 'Back to the room' : 'Match settings';
  }
  function home() {
    if (fight) stop();
    online.leave(); dev.close();
    help(0); help(1); $('how1').hidden = $('who2').hidden = false;
    screen('home');
  }
  // One of the five buttons in the main menu, or 'home' to go back
  function go(name) {
    if (name === 'home') home();
    else if (name === 'local') { mode = 'two'; settings(); wardrobe(); screen('setup'); }
    else if (name === 'online') { settings('onRules', online.rules); screen('online'); online.open(); }
    else if (name === 'options') { screen('options'); options.draw(); }
    else if (name === 'dev') start('dev');
    else { screen('bye'); window.close(); } // a browser only closes windows that a page opened, so there is a goodbye too
  }

  // ---- Playing online (js/online.js has the rooms, js/rollback.js keeps both fights the same) ----
  function begin(match, both, looks, names) {
    fight = match; stuck = 0; mode = 'online'; playing = true; shown = '';
    held.clear(); tapped.clear(); clicks.fill(0);
    screen(''); $('over').hidden = $('wait').hidden = true; labels();
    worn = [looks, names];
    about(both[fight.me], both[1 - fight.me]);
    if (view) { view.clear(); view.you = fight.me; view.wear(looks, names); }
    [prev, state] = fight.pictures;
  }
  // Your fighter's moves, and your friend's
  function about(mine, theirs) {
    help(0, mine, 0); if (theirs) help(1, theirs, 0);
    $('how1').hidden = $('who2').hidden = !theirs;
  }
  function stop() { // back to the room
    fight = null; playing = false; shown = ''; mode = 'two';
    if (view) view.you = -1;
    $('cards').hidden = $('wait').hidden = $('over').hidden = true;
    reset(); screen('online');
  }
  // One step online. Your friend's keys may arrive late, so what you see can still change a little.
  function step() {
    const { events, moved } = fight.tick(inputs()[0]);
    online.post();
    [prev, state] = fight.pictures;
    view.react(events, state);
    if (moved) view.tick(state);
    stuck = moved ? 0 : stuck + 1;
    $('wait').hidden = stuck < 40;
    if (fight.sure.phase !== 3) return;
    state = prev = fight.sure;
    over(`${FIGHTERS[state.players[state.winner].kind].name} wins the match!`);
    online.over();
  }
  // After a match: who already wants another one?
  function waiting(mine, theirs) {
    if (!fight) return;
    const won = state.winner === fight.me;
    $('again').textContent = mine ? 'Waiting for your friend...' : 'Rematch';
    $('overText').textContent = theirs && !mine ? 'Your friend wants a rematch.' : won ? 'You won!' : 'Your friend won.';
    $('overText').hidden = false;
  }

  // ---- Choosing cards between rounds ----
  function dealt() {
    const on = playing && state.phase === 4, now = on ? JSON.stringify(state.pick.map((q) => [q.left, q.at, q.offers, q.asking, q.skipped])) : '';
    if (now === shown) return;
    shown = now; $('cards').hidden = !on;
    if (!on) return;
    state.pick.forEach((q, i) => {
      const side = $('cards').children[i], kind = state.players[i].kind, title = make('h2', FIGHTERS[kind].name + (fight && i === fight.me ? ' (you)' : fight && worn[1][i] ? ` (${worn[1][i]})` : '')), color = Skins.look(kind, (fight ? worn[0] : coats())[i]).light;
      title.style.color = color;
      const far = fight && i !== fight.me, keys = fight ? 0 : i; // your friend chooses their own cards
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
      const skip = make('button', 'Skip: no commons next time, and at least one rare', 'skip' + (q.at === list.length ? ' on' : ''));
      skip.type = 'button'; skip.hidden = !!asking;
      if (far) skip.disabled = true; else skip.addEventListener('click', () => { clicks[keys] = 1 << (Sim.PICK_BIT + list.length); });
      const [back, on, take, also] = ['left', 'right', 'light', 'heavy'].map((id) => keyOf(keys, id));
      side.replaceChildren(title, make('p', asking ? 'Which spell goes in your mines?' : why + (q.left > 1 ? `. ${q.left} cards to pick` : '')), hand, skip, make('p', far ? 'Your friend is choosing.' : `${back} ${on} to look, ${take} or ${also} to take`));
    });
  }

  // ---- Cards to try in practice, and the list of all of them ----
  function tryouts(i) {
    const box = document.querySelector(`.try[data-player="${i}"]`), grid = make('div', undefined, 'grid'), about = make('p', i ? 'Give the dummy cards too.' : 'Click a card to try it. Click again for more of the same.');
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
        mark(); tell(); b.blur(); if (practice() && playing) reset();
      });
      grid.append(b);
    }
    box.replaceChildren(make('h3', 'Try cards'), grid, about);
  }
  function catalog() {
    const row = (c) => { const d = make('div', undefined, `t${c.tier}`); d.append(picture(c.id), make('dt', `${c.name} (${TIERS[c.tier].toLowerCase()})`), make('dd', c.text + (c.choices ? `: ${c.choices.map((q) => q.name.toLowerCase()).join(', ')}` : ''))); return d; };
    const all = Object.values(CARDS);
    $('list').append(...all.filter((c) => !c.kind).map(row));
    for (const [kind, f] of Object.entries(FIGHTERS)) { const dl = make('dl', undefined, 'list'); dl.append(...all.filter((c) => c.kind === kind).map(row)); $('own').append(make('h3', `Only for ${f.name}`), dl); }
  }

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !playing || e.target.closest('#devForm')) return;
    if (e.code === 'Escape' && !fight) return home();
    if (e.code === 'Enter' && !e.repeat && !fight && !e.target.closest('button')) return reset();
    if (!options.keys[e.code]) return;
    if (e.target.closest('button')) e.target.blur();
    e.preventDefault(); held.add(e.code); if (!e.repeat) tapped.add(e.code);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());

  const menu = Menu.create({ go, worn() { if (options) { wardrobe(); dress(); } } });
  const options = Options.create({
    make, choices, save: menu.save, load: menu.load,
    changed() { apply(); for (const i of [0, 1]) { help(i); keyText(i); } },
  });
  function apply() { menu.still = !options.values.moving; if (view) { view.show.shake = options.values.shake; view.show.light = options.values.light; } }
  function setFighter(i, id) {
    kinds[i] = id; help(i); tryouts(i); wardrobe(); reset();
    document.querySelectorAll(`.pick[data-player="${i}"]`).forEach((box) => press([...box.children], box.children[Object.keys(FIGHTERS).indexOf(id)]));
  }
  const dev = Dev.create({
    make, choices, kinds, reset, state: () => state, fighter: setFighter,
    retune() { if (state.dev) Sim.retune(state); },
    boxes(on) { if (view) view.show.boxes = on ? 1 : 0; },
    give(i, c) {
      const had = c && trying[i].find((q) => q[0] === c.id);
      if (!c) trying[i] = []; else if (!had) trying[i].push([c.id, 1, c.choices ? 1 : 0]); else if (had[1] < c.most) had[1]++;
      tryouts(i); reset();
    },
  });
  document.querySelectorAll('.pick[data-player]').forEach((box) => {
    const i = Number(box.dataset.player);
    choices(box, Object.keys(FIGHTERS).map((id) => [id, FIGHTERS[id].name, SKINS[id][0].look.base]), kinds[i], (id) => setFighter(i, id));
  });
  for (const i of [0, 1]) { help(i); keyText(i); tryouts(i); }
  apply(); settings(); catalog(); wardrobe();
  online = Online.create({
    SETTINGS, rules, choices, begin, stop, waiting, about, cleanName: menu.cleanName,
    skin: (kind) => menu.worn[kind], wear: menu.wear, get name() { return menu.name; },
    FIGHTER_LIST: Object.keys(FIGHTERS).map((id) => [id, FIGHTERS[id].name, SKINS[id][0].look.base]),
  });
  choices($('dummy'), Object.entries(DUMMY).map(([id, d]) => [id, d.name]), dummy, (id) => { dummy = id; labels(); });
  const click = (id, does) => $(id).addEventListener('click', (e) => { e.currentTarget.blur(); does(e.currentTarget); });
  click('go', () => start('two'));
  click('alone', () => start('alone'));
  click('again', (b) => { if (fight) online.ready(b.textContent === 'Rematch'); else start('two'); });
  click('settings', () => { if (fight) { stop(); online.open(); } else go('local'); });
  click('leave', home); click('toHome', home); click('back', home); click('stay', home);
  click('normal', () => { Object.assign(rules, RULES); remember(); settings(); });
  click('reset', () => { if (playing) reset(); });

  reset();
  Render.loadAll().then((art) => {
    view = Render.create($('game'), art); apply(); dress();
    const STEP = 1000 / 60;
    let last = performance.now(), owed = 0;
    if (fight) { view.you = fight.me; view.wear(...worn); }
    function frame(now) {
      owed = Math.min(owed + now - last, 100); last = now;
      if (menu.where) { menu.frame(now); if (!fight) { owed = 0; requestAnimationFrame(frame); return; } }
      const fast = mode === 'dev' ? dev.pace : 1; // 0: paused
      if (!fast) owed = dev.take() ? STEP : 0;
      const pace = STEP * (fight ? fight.pace() : 1) / (fast || 1);
      while (owed >= pace) {
        owed -= pace;
        if (!playing) continue;
        if (fight) { step(); continue; }
        prev = structuredClone(state);
        const events = Sim.step(state, inputs());
        if (state.round !== prev.round) prev = structuredClone(state);
        view.react(events, state); view.tick(state);
        if (state.phase === 3) over(`${FIGHTERS[state.players[state.winner].kind].name} wins the match!`);
      }
      dealt();
      view.draw(prev, state, playing && !stuck ? owed / pace : 1);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }).catch(() => { $('hint').textContent = 'The pictures did not load. Refresh to try again.'; });
  screen('home');
  if (online.asked) { settings('onRules', online.rules); screen('online'); online.start(); }
  window.game = { get state() { return state; }, get online() { return online.debug; }, get view() { return view; }, menu, dev }; // for tests
})();
