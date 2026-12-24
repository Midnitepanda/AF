// The main menu: the slanted buttons, the box with skins, the bars at the top and bottom, and the forest behind it all.
//
// Everything is measured in big pixels, --p in the page's styles, so the menu looks the same on every screen.
(function (root) {
  'use strict';
  const { ONE, IN, FIGHTERS, MOVES, moveOf, timing } = root.Sim, { Puppet, Acting, Skins, Forest, Profile } = root;
  const $ = (id) => document.getElementById(id);
  const KINDS = Object.keys(FIGHTERS), INK = '#0e0f0a';
  // id, and what the bottom bar says about it
  const HINTS = {
    campaign: 'Follow the letters from Sunrise Meadow to the Moonlit Castle.',
    local: 'Fight a friend on this computer, fight a bot, or practice alone.',
    online: 'Fight friends on other computers. With three or more, play a tournament.',
    options: 'Change music, sounds, keys, controllers and more.',
    dev: 'Change damage, speed, jump and more, and try it right away.',
    shop: 'Buy skins with the coins you win. Q and E change the fighter, or L and R on a controller.',
    locker: 'All your fighters and skins. Q and E change the fighter, or L and R on a controller.',
    setup: 'Choose the rules, then start. After that you pick the fighters.',
  };
  const TITLES = { home: 'Main menu', campaign: 'Campaign', setup: 'Local', select: 'Choose your fighter', online: 'Online', options: 'Options', shop: 'Shop', locker: 'Locker' };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch (e) { /* not allowed here */ } };
  const load = (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  // A name is only ever shown as text. This keeps it short and on one line.
  const cleanName = (v) => (typeof v === 'string' ? v.replace(/[\p{C}\p{Z}]+/gu, ' ').trim().slice(0, 12).trim() : '');

  // ---- Shapes in big pixels, as pictures for the page's styles ----
  function picture(w, h, color) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = color(x, y); if (v) { g.fillStyle = v; g.fillRect(x, y, 1, 1); } }
    return `url(${c.toDataURL()})`;
  }
  // The slanted bar from Alex's drawing. The edges go up in steps, because they are pixels too.
  function bar(BW, BH, SLANT, { fill, top, low, accent }) {
    return picture(BW, BH, (x, y) => {
      const off = Math.round((SLANT * y) / (BH - 1)), a = SLANT - off, b = BW - 1 - off; // this row goes from a to b
      if (x < a || x > b) return null;
      if (y < 2 || y >= BH - 2 || x < a + 4 || x > b - 4) return INK;
      if (accent && x > BW - SLANT - 1) return x < BW - SLANT + 1 ? INK : accent; // the corner that sticks out
      return y === 2 ? top : y === 3 && (x + y) % 2 && !accent ? top : y >= BH - 4 ? low : fill;
    });
  }
  // A box with two corners cut off
  function box(w, h, cut, { fill, top, low }) {
    return picture(w, h, (x, y) => {
      const d = Math.min(x + (h - 1 - y), w - 1 - x + y) - cut; // how far inside the cut corners
      if (d < 0) return null;
      if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2 || d < 3) return INK;
      return y === 2 || x === 2 && y < h / 2 ? top : y >= h - 4 ? low : fill;
    });
  }

  // A list of slanted buttons: one is always chosen, by pointing at it or with keys.
  function list(nav, chosen) {
    const all = [...nav.querySelectorAll('button')], seen = () => all.filter((b) => !b.hidden);
    let now = all[0];
    function choose(b, focus) {
      if (b !== now && root.Effects) root.Effects.play('menu-move', 0.8);
      now = b;
      for (const q of all) q.classList.toggle('on', q === b);
      chosen(b);
      if (focus) b.focus({ preventScroll: true });
    }
    for (const b of all) {
      b.addEventListener('pointermove', (e) => { if (b !== now && (e.movementX || e.movementY)) choose(b); }); // only a mouse that really moves
      b.addEventListener('focus', () => { if (b !== now) choose(b); });
    }
    return {
      get now() { return now; },
      first() { choose(seen()[0]); },
      again() { choose(now); },
      move(d) { const s = seen(); choose(s[(s.indexOf(now) + d + s.length) % s.length], true); },
      press() { if (now.hidden) choose(seen()[0]); else now.click(); },
    };
  }

  // game: go(name) opens something, back() is Esc, worn(kind, skin) hears about a new skin.
  function create(game) {
    const css = document.documentElement.style, forest = Forest.create($('forest'));
    const HIGH = 126;
    let P = 0, wide = 130, where = 'home', still = false;
    const green = { fill: '#214629', top: '#4c8052', low: '#183520' }, bright = { fill: '#f5f3e6', top: '#ffffff', low: '#d9d5bf', accent: '#df8a2c' };
    css.setProperty('--slab', bar(168, 15, 28, green)); css.setProperty('--slab-on', bar(168, 15, 28, bright));
    css.setProperty('--slim', bar(104, 15, 22, green)); css.setProperty('--slim-on', bar(104, 15, 22, bright));
    const arrow = (color) => picture(7, 9, (x, y) => (x > 6 - Math.abs(y - 4) * 1.5 ? null : color));
    css.setProperty('--arrow', arrow('#f3f1e2')); css.setProperty('--arrow-on', arrow('#df8a2c'));
    css.setProperty('--coin', picture(9, 9, (x, y) => { const d = Math.hypot(x - 4, y - 4); return d > 4.4 ? null : d > 3.3 ? INK : x === 4 && y > 2 && y < 6 ? '#a86c10' : x + y < 6 ? '#fff0a0' : '#f0b83a'; }));
    const purse = () => { $('coins').textContent = Profile.coins; }; Profile.on(purse); purse();

    function size() {
      const w = innerWidth, h = innerHeight, narrow = w < 700;
      P = Math.max(2, Math.floor(narrow ? w / 180 : Math.min(w / 314, h / 168)));
      css.setProperty('--p', P + 'px');
      forest.size(w, h, Math.max(3, P));
      // The crowd gets the room beside the buttons, or the whole width below them
      const c = $('crowd'); wide = Math.max(130, Math.min(200, Math.floor(w / P) - (narrow ? 8 : 16 + 168 + 6))); c.width = wide; c.height = HIGH; c.style.width = wide * P + 'px'; c.style.height = HIGH * P + 'px';
    }

    // ---- The big buttons ----
    const hint = (id) => { $('hint').textContent = HINTS[id] || ''; };
    const buttons = list($('buttons'), (b) => hint(b.dataset.go));
    $('buttons').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { b.blur(); game.go(b.dataset.go); } });

    // ---- Skins ----
    const worn = Object.fromEntries(KINDS.map((k) => [k, 0]));
    try { const old = JSON.parse(load('law-skins')) || {}; for (const k of KINDS) if (Profile.owns(k, old[k])) worn[k] = old[k]; } catch (e) { /* nothing saved */ }
    function wear(k, n) { worn[k] = n; save('law-skins', JSON.stringify(worn)); game.worn(k, n); }

    // ---- Everyone in one big brawl, in the skin they wear. Whoever is still locked is only a dark shape ----
    // From the back to the front: how far across (0 to 1), how high up, which way they look, how far they lean, and how they hang in the air (0: they stand).
    const PLACES = {
      crow: [0.12, 50, 1, -14, 'fall'], tribbles: [0.85, 56, -1, 16, 'fall'], bogwick: [0.37, 30, 1, 20, 'rise'], fox: [0.64, 60, -1, -18, 'rise'], wiggles: [0.75, 27, -1, 12, 'rise'],
      evenfall: [0.35, 54, 1, 10, 'glide'], narendra: [0.15, 6, 1, 0, 0], defeater: [0.85, 3, -1, 0, 0], victor: [0.5, 0, 1, 0, 0],
    };
    const ids = (...names) => names.map((name) => MOVES.findIndex((m) => m && m.id === name));
    const HITS = { ground: ids('light1', 'light2', 'light3', 'side', 'up', 'heavyside'), air: ids('air', 'airside', 'airup', 'airdown', 'airheavy') };
    const boulder = new Image(); boulder.src = 'assets/boulder.png';
    const crowd = [...Object.keys(PLACES).filter((k) => KINDS.includes(k)), ...KINDS.filter((k) => !PLACES[k])].map((kind, n) => {
      const [across, up, dir, lean, air] = PLACES[kind] || [0.5, 40, 1, 0, 'fall'], p = root.Sim.makePlayer(kind, 0, dir);
      if (air) { p.ground = 0; p.vy = air === 'rise' ? -3 * ONE : ONE; if (air === 'glide') p.prev = IN.JUMP; }
      return { kind, n, across, up, dir, lean, air, p, doll: Puppet.create(1.1), actor: Acting.create(), hop: 0, rest: 50 + n * 31, drawn: false };
    });
    const HOP = 22;
    let clock = 0;
    function act() {
      clock++;
      for (const f of crowd) {
        const { p, actor, kind, n } = f;
        if (p.move) { const t = timing(kind, moveOf(kind, p.move), 100); if (++p.time >= t.start + t.on + t.end) { p.move = 0; p.time = 0; } }
        if (f.hop) f.hop--;
        // Every second or three each of them swings at somebody, or hops
        else if (!p.move && --f.rest <= 0) {
          const dice = (clock * 7 + n * 13) % 10, list = f.air ? HITS.air : HITS.ground; f.rest = 70 + dice * 14;
          if (dice < 7) { p.move = list[(clock + n) % list.length]; p.time = 0; } else if (!f.air) f.hop = HOP;
        }
        if (!f.air) { p.ground = f.hop ? 0 : 1; p.vy = f.hop > HOP / 2 ? -3 * ONE : ONE; }
        actor.step(p, { phase: 1, players: [p, p], frame: clock + n * 17 });
      }
    }
    // Where somebody is right now: they drift and jostle a little around their place
    function spot(f) {
      const u = f.hop / HOP, sway = clock / (34 + f.n * 3) + f.n * 2.1;
      return [Math.round(26 + (wide - 52) * f.across + Math.sin(sway) * (f.air ? 3 : 1.5)), Math.round(HIGH - 9 - f.up - (f.air ? Math.sin(sway * 1.7) * 4 : 36 * u * (1 - u)))];
    }
    function paint() {
      const g = $('crowd').getContext('2d'), base = HIGH - 9;
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, wide, HIGH);
      // A trampled bit of grass under them
      const half = (wide >> 1) - 1;
      for (let x = -half; x <= half; x++) {
        const y = base - 5 + Math.round(8 * (Math.abs(x) / half) ** 4 + Math.sin(x * 0.21) * 1.2) - ((x * 7) % 11 === 0 ? 2 : 0), at = (wide >> 1) + x;
        if (y >= HIGH - 2) continue;
        g.fillStyle = INK; g.fillRect(at, y - 1, 1, HIGH - y); g.fillStyle = '#6ea862'; g.fillRect(at, y, 1, 4); g.fillStyle = '#34643a'; g.fillRect(at, y + 4, 1, Math.max(0, HIGH - 2 - y - 4));
      }
      // Dust they kick up
      for (let k = 0; k < 9; k++) {
        const u = ((clock + k * 13) % 80) / 80, x = Math.round(wide * (0.12 + 0.095 * k) + Math.sin(k * 5) * 6 + u * 6 * (k % 2 ? 1 : -1)), r = Math.round(3 + u * 5);
        g.globalAlpha = 0.5 * (1 - u); g.fillStyle = '#d8d3a8';
        for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); g.fillRect(x - w, base - 3 - Math.round(u * 12) + y, w * 2, 1); }
      }
      g.globalAlpha = 1;
      for (const f of crowd) {
        const { kind, doll, n, dir } = f, open = Profile.has(kind), [x, y] = spot(f), left = x - Puppet.OX, top = y - Puppet.OY + 1;
        // A third of them get a new picture each time, which is plenty
        if (!f.drawn || clock % 3 === n % 3) { const { v, front } = f.actor.pose(f.p, 1); v[Puppet.rigs[kind].slot.turn] += f.lean + (f.air ? Math.sin(clock / 41 + n) * 5 : 0); doll.draw(kind, v, dir, front, worn[kind]); f.drawn = true; }
        if (!f.air) { g.globalAlpha = 0.35; g.fillStyle = INK; for (let k = -2; k <= 2; k++) { const w = Math.round(19 * Math.sqrt(1 - (k * k) / 6.5)); g.fillRect(x - w, base - f.up + k, w * 2, 1); } g.globalAlpha = 1; }
        if (open) Skins.drawMotes(g, kind, worn[kind], clock, x, y);
        else { Puppet.shade(doll, '#4d6b57'); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(doll.canvas, left + a, top + b); Puppet.shade(doll); } // a thin light edge, so that dark shapes in front of each other stay apart
        if (kind === 'defeater' && boulder.complete && boulder.naturalWidth) g.drawImage(boulder, x - dir * 24 - 9, base - f.up - 18, 19, 19);
        g.drawImage(doll.canvas, left, top);
        if (doll.glows && open) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6; g.drawImage(doll.glow, left, top); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
      }
    }

    // ---- Name ----
    const field = $('name'); field.value = cleanName(load('law-name'));
    field.addEventListener('change', () => { field.value = cleanName(field.value); save('law-name', field.value); });
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter') field.blur(); });

    // ---- Screens ----
    function show(name) {
      where = name;
      $('home').hidden = !name; $('arena').hidden = !!name;
      if (!name) return;
      $('where').textContent = TITLES[name];
      for (const id of ['mainMenu', 'campaign', 'setup', 'select', 'online', 'options', 'wares']) $(id).hidden = id !== ({ home: 'mainMenu', shop: 'wares', locker: 'wares' }[name] || name);
      $('toHome').hidden = name === 'home'; hint(name);
      if (name === 'home') buttons.again();
      scrollTo(0, 0); size();
    }
    // What the big buttons do with keys, and with a controller
    const DOES = {
      up: () => buttons.move(-1), down: () => buttons.move(1), yes: () => buttons.press(),
    };
    const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Enter: 'yes' };
    addEventListener('keydown', (e) => {
      if (!where || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input')) return;
      if (e.code === 'Escape' && where !== 'home') { game.back(); return; }
      if (where !== 'home') return;
      if (!KEYS[e.code] || (e.code === 'Enter' && e.target.closest('button'))) return;
      e.preventDefault(); DOES[KEYS[e.code]]();
    });
    addEventListener('resize', size);
    size(); buttons.first();

    let owed = 0, last = 0, time = 0;
    return {
      HINTS, show, worn, wear, cleanName, save, load, hint(text) { $('hint').textContent = text; },
      press(what) { if (DOES[what]) DOES[what](); },
      get where() { return where; },
      get name() { return cleanName(field.value); },
      set still(on) { still = on; },
      // Once per picture while the menu is open
      frame(now) {
        const past = Math.min(100, now - last); last = now;
        if (!still) time += past / 1000;
        forest.draw(time);
        if (where !== 'home') return;
        owed += past;
        while (owed >= 1000 / 60) { owed -= 1000 / 60; act(); }
        paint();
      },
    };
  }
  root.Menu = { create, list, cleanName };
})(self);
