// Keyboard, menus and the 60-steps-a-second loop.
(function () {
  'use strict';
  const { IN, FIGHTERS, ONE } = Sim, { CARDS, TIERS, LUCK, RULES } = Cards;
  const KEYS = {
    KeyA: [0, IN.LEFT], KeyD: [0, IN.RIGHT], KeyS: [0, IN.DOWN], KeyW: [0, IN.JUMP], Space: [0, IN.JUMP],
    KeyF: [0, IN.ROLL], KeyG: [0, IN.LIGHT], KeyH: [0, IN.HEAVY], KeyR: [0, IN.BLOCK], KeyT: [0, IN.SPECIAL],
    ArrowLeft: [1, IN.LEFT], ArrowRight: [1, IN.RIGHT], ArrowDown: [1, IN.DOWN], ArrowUp: [1, IN.JUMP],
    Slash: [1, IN.ROLL], Period: [1, IN.LIGHT], Comma: [1, IN.HEAVY], KeyM: [1, IN.BLOCK], KeyL: [1, IN.SPECIAL],
    Numpad0: [1, IN.ROLL], Numpad1: [1, IN.LIGHT], Numpad2: [1, IN.HEAVY], Numpad3: [1, IN.BLOCK], Numpad5: [1, IN.SPECIAL],
  };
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
  const kinds = ['victor', 'evenfall'];
  const rules = Object.assign({}, RULES), trying = [[], []], clicks = [0, 0];
  let state, prev, view, practice = true, dummy = 'stand', playing = false, shown = '';
  let fight = null, online = null, stuck = 0; // online: the fight, the room, and for how many steps your friend has been silent
  const $ = (id) => document.getElementById(id);

  function reset() {
    if (fight) return;
    state = Sim.create(kinds, { practice, rules: practice ? {} : rules, seed: Math.floor(Math.random() * 2 ** 31), cards: practice ? trying : undefined }); prev = structuredClone(state);
    if (view) view.clear();
  }
  function inputs() {
    const r = [0, 0];
    for (const k of [...held, ...tapped]) r[KEYS[k][0]] |= KEYS[k][1];
    tapped.clear();
    clicks.forEach((bits, i) => { r[i] |= bits; clicks[i] = 0; });
    if (fight) return [r[0] | r[1], 0]; // online, both halves of the keyboard are yours
    if (practice) {
      const [a, b] = state.players, away = (a.x - b.x) / ONE;
      r[1] = DUMMY[dummy].press(state, away < 0 ? IN.LEFT : IN.RIGHT, Math.abs(away));
    }
    return r;
  }
  function help(i, kind = kinds[i], right = i) {
    const [special, fwd, up, down, block, heavy] = right ? ['L', '← or →', '↑', '↓', 'M', ','] : ['T', 'A or D', 'W', 'S', 'R', 'H'];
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
  // Which screen is open: 'setup', 'online', or '' for the arena.
  function screen(name) {
    for (const id of ['setup', 'online']) $(id).hidden = id !== name;
    document.querySelector('.stage').hidden = !!name;
    document.querySelector('main').classList.toggle('choosing', !!name || !!fight);
    if (name) { playing = false; held.clear(); if (!fight) { labels(name === 'online' ? 'online' : 'two'); $('back').textContent = 'Change mode'; } }
  }
  // mode: alone, two (on one keyboard) or online
  function labels(mode) {
    const alone = mode === 'alone', far = mode === 'online';
    $('dummy').hidden = !alone; $('keys2').hidden = mode !== 'two';
    $('who1').textContent = far ? 'You' : 'Player 1';
    $('who2').textContent = far ? 'Your friend' : alone ? 'Training dummy' : 'Player 2';
    $('reset').hidden = far; $('back').textContent = far ? 'Leave the match' : 'Change mode';
    document.querySelectorAll('.try').forEach((box) => { box.hidden = !alone; });
  }
  function start(alone) {
    screen('');
    practice = alone; playing = true;
    $('menu').hidden = true; labels(alone ? 'alone' : 'two');
    reset();
  }
  function menu(title, over) {
    screen('');
    playing = false; held.clear(); $('cards').hidden = $('wait').hidden = true;
    $('menuTitle').textContent = title; $('menu').hidden = false; $('menuText').hidden = true;
    $('again').hidden = !over; $('again').textContent = 'Rematch';
    $('versus').textContent = fight ? 'Back to the room' : over ? 'Match settings' : 'Two players';
    $('alone').hidden = $('far').hidden = !!fight;
  }

  // ---- Playing online (js/online.js has the rooms, js/rollback.js keeps both fights the same) ----
  function begin(match, both) {
    fight = match; stuck = 0; practice = false; playing = true; shown = '';
    held.clear(); tapped.clear(); clicks.fill(0);
    screen(''); $('menu').hidden = $('wait').hidden = true; labels('online');
    about(both[fight.me], both[1 - fight.me]);
    if (view) { view.clear(); view.you = fight.me; }
    [prev, state] = fight.pictures;
  }
  // While you choose online: your fighter's moves, and your friend's
  function about(mine, theirs) {
    help(0, mine, 0); if (theirs) help(1, theirs, 0);
    $('how1').hidden = $('who2').hidden = !theirs;
  }
  function stop() { // back to the room
    fight = null; playing = false; shown = '';
    if (view) view.you = -1;
    $('cards').hidden = $('wait').hidden = true;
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
    menu(`${FIGHTERS[state.players[state.winner].kind].name} wins the match!`, true);
    online.over();
  }
  // After a match: who already wants another one?
  function waiting(mine, theirs) {
    if (!fight) return;
    const won = state.winner === fight.me;
    $('again').textContent = mine ? 'Waiting for your friend...' : 'Rematch';
    $('menuText').textContent = theirs && !mine ? 'Your friend wants a rematch.' : won ? 'You won!' : 'Your friend won.';
    $('menuText').hidden = false;
  }

  // ---- Choosing cards between rounds ----
  function dealt() {
    const on = playing && state.phase === 4, now = on ? JSON.stringify(state.pick.map((q) => [q.left, q.at, q.offers, q.asking])) : '';
    if (now === shown) return;
    shown = now; $('cards').hidden = !on;
    if (!on) return;
    state.pick.forEach((q, i) => {
      const side = $('cards').children[i], kind = state.players[i].kind, title = make('h2', FIGHTERS[kind].name + (fight && i === fight.me ? ' (you)' : '')), color = Render.LOOK[kind].light;
      title.style.color = color;
      const far = fight && i !== fight.me, keys = fight ? 0 : i; // your friend chooses their own cards
      const why = !state.round ? 'Before round 1' : state.winner < 0 ? 'Double knockout: better luck for both' : state.winner === i ? 'Won the round' : 'Lost the round: better luck';
      if (!q.left) { side.replaceChildren(title, make('p', why), make('div', q.total ? 'Ready!' : 'No card this time', 'done')); return; }
      const asking = q.asking && CARDS[q.asking], hand = make('div', undefined, 'hand');
      const list = asking ? asking.choices.map((c) => [q.asking, c.name, c.text]) : q.offers.map((id) => [id, CARDS[id].name, CARDS[id].text]);
      list.forEach(([id, name, text], n) => {
        const c = CARDS[id], b = make('button', undefined, `card t${c.tier}${n === q.at ? ' on' : ''}`), have = Cards.count(state.cards[i], id);
        b.type = 'button';
        b.append(picture(id), make('strong', name), make('small', asking ? 'Put it in your mines' : TIERS[c.tier] + (have ? `, you have ${have}` : '')), make('span', text));
        if (far) b.disabled = true; else b.addEventListener('click', () => { clicks[keys] = 1 << (Sim.PICK_BIT + n); });
        hand.append(b);
      });
      side.replaceChildren(title, make('p', asking ? 'Which spell goes in your mines?' : why + (q.left > 1 ? `. ${q.left} cards to pick` : '')), hand, make('p', far ? 'Your friend is choosing.' : keys ? '← → to look, period or comma to take' : 'A D to look, G or H to take'));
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
        mark(); tell(); b.blur(); if (practice && playing) reset();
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
    if (e.ctrlKey || e.metaKey || e.altKey || !playing) return;
    if (e.code === 'Enter' && !e.repeat && !fight && !e.target.closest('button')) return reset();
    if (!KEYS[e.code]) return;
    if (e.target.closest('button')) e.target.blur();
    e.preventDefault(); held.add(e.code); if (!e.repeat) tapped.add(e.code);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());

  document.querySelectorAll('.pick[data-player]').forEach((box) => {
    const i = Number(box.dataset.player), ids = Object.keys(FIGHTERS);
    choices(box, ids.map((id) => [id, FIGHTERS[id].name, Render.LOOK[id].base]), kinds[i], (id) => {
      kinds[i] = id; help(i); tryouts(i); reset();
      document.querySelectorAll(`.pick[data-player="${i}"]`).forEach((other) => press([...other.children], other.children[ids.indexOf(id)]));
    });
  });
  for (const i of [0, 1]) { help(i); tryouts(i); }
  settings(); catalog();
  online = Online.create({
    SETTINGS, rules, choices, begin, stop, waiting, about,
    FIGHTER_LIST: Object.keys(FIGHTERS).map((id) => [id, FIGHTERS[id].name, Render.LOOK[id].base]),
  });
  choices($('dummy'), Object.entries(DUMMY).map(([id, d]) => [id, d.name]), dummy, (id) => { dummy = id; });
  $('alone').addEventListener('click', (e) => { e.currentTarget.blur(); start(true); });
  $('versus').addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (fight) { stop(); online.open(); } else { settings(); screen('setup'); }
  });
  $('far').addEventListener('click', (e) => { e.currentTarget.blur(); settings('onRules', online.rules); screen('online'); online.open(); });
  $('go').addEventListener('click', (e) => { e.currentTarget.blur(); start(false); });
  $('again').addEventListener('click', (e) => { e.currentTarget.blur(); if (fight) online.ready(e.currentTarget.textContent === 'Rematch'); else start(false); });
  $('normal').addEventListener('click', (e) => { e.currentTarget.blur(); Object.assign(rules, RULES); remember(); settings(); });
  $('back').addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (fight) stop();
    online.leave(); help(0); help(1); $('how1').hidden = $('who2').hidden = false; labels('two'); menu('Law of the Wild');
  });
  $('reset').addEventListener('click', (e) => { e.currentTarget.blur(); if (playing) reset(); });

  reset();
  Render.loadAll().then((art) => {
    view = Render.create($('game'), art);
    const STEP = 1000 / 60;
    let last = performance.now(), owed = 0;
    if (fight) view.you = fight.me;
    function frame(now) {
      owed = Math.min(owed + now - last, 100); last = now;
      const pace = STEP * (fight ? fight.pace() : 1);
      while (owed >= pace) {
        owed -= pace;
        if (!playing) continue;
        if (fight) { step(); continue; }
        prev = structuredClone(state);
        const events = Sim.step(state, inputs());
        if (state.round !== prev.round) prev = structuredClone(state);
        view.react(events, state); view.tick(state);
        if (state.phase === 3) menu(`${FIGHTERS[state.players[state.winner].kind].name} wins the match!`, true);
      }
      dealt();
      view.draw(prev, state, playing && !stuck ? owed / pace : 1);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }).catch(() => { $('menuTitle').textContent = 'The pictures did not load. Refresh to try again.'; });
  if (online.asked) { settings('onRules', online.rules); screen('online'); online.start(); }
  window.game = { get state() { return state; }, get online() { return online.debug; } }; // for tests
})();
