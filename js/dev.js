// Dev mode: change the numbers of a fight while it's going on, with sliders or typed commands.
// It only works on one computer. Online fights always use the normal numbers.
(function (root) {
  'use strict';
  const { FIGHTERS } = root.Sim, { CARDS } = root.Cards;
  // id, name, what it does. All of them are percentages of normal.
  const NUMBERS = [
    ['damage', 'Damage'], ['speed', 'Speed'], ['jump', 'Jump height'], ['gravity', 'Gravity'], ['knockback', 'Knockback'],
    ['attack', 'Attack speed'], ['health', 'Health'], ['cooldown', 'Special rest'], ['energy', 'Energy gain'],
  ];
  const SWITCHES = [['safe', "Can't get hurt"], ['ready', 'Specials ready'], ['full', 'Energy full']];
  const LOW = 10, HIGH = 500, JUMPS = 9;
  const fresh = () => ({ ...Object.fromEntries(NUMBERS.map(([id]) => [id, 100])), extra: 0, safe: 0, ready: 0, full: 0 });
  const HELP = `${NUMBERS.map(([id]) => id).join(', ')}: a percentage, such as "damage 200". jumps: extra jumps, such as "jumps 3". `
    + 'safe, ready, full: on or off. hurt 100, heal. fighter owl. give thunder drop, cards off. game 50 slows everything down. pause, step, boxes, reset. Add p1, p2 or both at the end to say who.';

  // game: make, choices, state(), kinds, fighter(i, kind), give(i, card or null), reset(), retune(), and boxes(on)
  function create(game) {
    const $ = (id) => document.getElementById(id), { make } = game, numbers = [fresh(), fresh()];
    let pace = 100, paused = false, steps = 0, boxes = false, rows = [];

    function set(i, id, v) { numbers[i][id] = id === 'extra' ? Math.max(0, Math.min(JUMPS, v)) : Math.max(LOW, Math.min(HIGH, v)); game.retune(); tell(); return numbers[i][id]; }
    function tell() { for (const f of rows) f(); }
    function slider(i, id, name, low, high, step, sign) {
      const box = make('label', undefined, 'slide'), input = make('input'), out = make('output');
      Object.assign(input, { type: 'range', min: low, max: high, step }); input.setAttribute('aria-label', `${name}, player ${i + 1}`);
      input.addEventListener('input', () => set(i, id, Number(input.value)));
      input.addEventListener('change', () => input.blur()); // so the arrow keys move the fighter again
      rows.push(() => { input.value = numbers[i][id]; out.textContent = numbers[i][id] + sign; box.classList.toggle('new', numbers[i][id] !== (id === 'extra' ? 0 : 100)); });
      box.append(input, out);
      return box;
    }
    function flip(text, get, turn) {
      const b = make('button', text); b.type = 'button';
      b.addEventListener('click', () => { b.blur(); turn(!get()); tell(); });
      rows.push(() => b.setAttribute('aria-pressed', !!get()));
      return b;
    }
    function draw() {
      rows = [];
      const grid = [make('span'), make('h3', 'Player 1'), make('h3', 'Player 2')];
      for (const [id, name] of NUMBERS) grid.push(make('span', name), slider(0, id, name, LOW, 300, 10, '%'), slider(1, id, name, LOW, 300, 10, '%'));
      grid.push(make('span', 'Extra jumps'), slider(0, 'extra', 'Extra jumps', 0, JUMPS, 1, ''), slider(1, 'extra', 'Extra jumps', 0, JUMPS, 1, ''));
      for (const [id, name] of SWITCHES) {
        grid.push(make('span', name));
        for (const i of [0, 1]) { const b = flip('', () => numbers[i][id], (on) => { numbers[i][id] = on ? 1 : 0; }); b.setAttribute('aria-label', `${name}, player ${i + 1}`); rows.push(() => { b.textContent = numbers[i][id] ? 'On' : 'Off'; }); grid.push(b); }
      }
      $('devGrid').replaceChildren(...grid);
      const speeds = [25, 50, 100, 200].map((n) => flip(n === 100 ? 'Normal speed' : `${n}% speed`, () => pace === n, () => { pace = n; }));
      const one = make('button', 'One step'); one.type = 'button'; one.addEventListener('click', () => { one.blur(); paused = true; steps++; tell(); });
      const back = make('button', 'Everything back to normal'); back.type = 'button'; back.addEventListener('click', () => { back.blur(); say(run('reset')); });
      $('devTools').replaceChildren(...speeds, flip('Pause', () => paused, (on) => { paused = on; }), one, flip('Show hit boxes', () => boxes, (on) => { boxes = on; game.boxes(on); }), back);
      tell();
    }

    // ---- Commands ----
    const say = (text) => { $('devSaid').textContent = text; };
    const find = (list, text) => list.find(([, name]) => name.toLowerCase() === text) || list.find(([id, name]) => text.length > 2 && (id === text || name.toLowerCase().includes(text)));
    const NICK = { panda: 'victor', owl: 'evenfall', beetle: 'defeater', dung: 'defeater', spider: 'narendra', dog: 'wiggles' };
    function run(line) {
      let words = line.toLowerCase().trim().split(/\s+/), who = [0];
      const last = words[words.length - 1];
      if (words.length > 1 && /^(p?[12]|both)$/.test(last) && (last.startsWith('p') || last === 'both')) { words.pop(); who = last === 'both' ? [0, 1] : [Number(last[1]) - 1]; }
      const [verb, ...rest] = words, text = rest.join(' '), n = Math.round(Number(rest[0] && rest[0].replace('%', ''))), good = rest.length > 0 && Number.isFinite(n), s = game.state();
      const whose = who.length > 1 ? 'both players' : `player ${who[0] + 1}`, off = text === 'off';
      const number = NUMBERS.find(([id]) => id === verb);
      if (number) { if (!good) return `Add a percentage, such as "${verb} 150".`; let v = n; for (const i of who) v = set(i, verb, n); return `${number[1]} is now ${v}% for ${whose}.`; }
      if (verb === 'jumps') { if (!good) return 'Add a number, such as "jumps 3".'; let v = n; for (const i of who) v = set(i, 'extra', n); return `${v} extra jumps for ${whose}.`; }
      const swap = SWITCHES.find(([id]) => id === verb);
      if (swap) { for (const i of who) numbers[i][verb] = off ? 0 : 1; tell(); return `${swap[1]}: ${off ? 'off' : 'on'} for ${whose}.`; }
      switch (verb) {
        case 'hurt': if (!good) return 'Add a number, such as "hurt 100".'; for (const i of who) { const p = s.players[i]; p.health = Math.max(1, p.health - Math.max(0, n)); p.calm = -240; } return `${whose[0].toUpperCase() + whose.slice(1)} lost ${Math.max(0, n)} health.`;
        case 'heal': for (const i of who) s.players[i].health = s.players[i].maxHealth; return 'Healed.';
        case 'fighter': {
          const kind = NICK[text] || (find(Object.entries(FIGHTERS).map(([id, f]) => [id, f.name]), text) || [])[0];
          if (!kind) return `Fighters: ${Object.values(FIGHTERS).map((f) => f.name).join(', ')}.`;
          for (const i of who) game.fighter(i, kind); return `Now ${FIGHTERS[kind].name} for ${whose}.`;
        }
        case 'give': {
          const found = find(Object.entries(CARDS).map(([id, c]) => [id, c.name]), text), c = found && CARDS[found[0]];
          if (!c) return 'No card is called that. The full list is further down the page.';
          for (const i of who) if (c.kind && c.kind !== game.kinds[i]) return `${c.name} is only for ${FIGHTERS[c.kind].name}.`;
          for (const i of who) game.give(i, c); return `${c.name} for ${whose}.`;
        }
        case 'cards': for (const i of who) game.give(i, null); return `No more cards for ${whose}.`;
        case 'game': if (!good) return 'Add a percentage, such as "game 50".'; pace = Math.max(5, Math.min(400, n)); tell(); return `The game runs at ${pace}%.`;
        case 'pause': paused = !paused; tell(); return paused ? 'Paused. "step" moves one step at a time.' : 'Going again.';
        case 'step': paused = true; steps += good ? Math.max(1, Math.min(600, n)) : 1; tell(); return 'One step.';
        case 'boxes': boxes = !off && !boxes; game.boxes(boxes); tell(); return boxes ? 'Bodies are blue, attacks are red, things are orange.' : 'Hit boxes are hidden.';
        case 'reset': numbers.forEach((d) => Object.assign(d, fresh())); pace = 100; paused = false; steps = 0; boxes = false; game.boxes(false); game.give(0, null); game.give(1, null); game.reset(); tell(); return 'Everything is back to normal.';
        case 'help': return HELP;
        default: return `I don't know "${verb}". Type help for the list.`;
      }
    }
    $('devForm').addEventListener('submit', (e) => { e.preventDefault(); const line = $('devLine').value; if (!line.trim()) return; say(run(line)); $('devLine').value = ''; });
    return {
      numbers, draw, run,
      // How long a step takes, as a share of normal. 0 while paused.
      get pace() { return paused ? 0 : pace / 100; },
      take() { if (!steps) return false; steps--; return true; }, // a single step while paused
      open() { say('Type a command, or use the sliders. "help" lists them all.'); draw(); },
      close() { boxes = false; paused = false; steps = 0; game.boxes(false); },
    };
  }
  root.Dev = { create };
})(self);
