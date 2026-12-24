// The main menu: the slanted buttons, the box with skins, the bars at the top and bottom, and the forest behind it all.
//
// Everything is measured in big pixels, --p in the page's styles, so the menu looks the same on every screen.
(function (root) {
  'use strict';
  const { ONE, FIGHTERS } = root.Sim, { Puppet, Acting, Skins, Forest, Profile, Stage, Entrances } = root;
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
    let P = 0, where = 'home', still = false;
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
      W = canvas.width = Math.ceil(w / P); H = canvas.height = Math.ceil(h / P); canvas.style.width = W * P + 'px'; canvas.style.height = H * P + 'px'; g.imageSmoothingEnabled = false;
    }

    // ---- The big buttons ----
    const hint = (id) => { $('hint').textContent = HINTS[id] || ''; };
    const buttons = list($('buttons'), (b) => hint(b.dataset.go));
    $('buttons').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { b.blur(); game.go(b.dataset.go); } });

    // ---- Skins ----
    const worn = Object.fromEntries(KINDS.map((k) => [k, 0]));
    try { const old = JSON.parse(load('law-skins')) || {}; for (const k of KINDS) if (Profile.owns(k, old[k])) worn[k] = old[k]; } catch (e) { /* nothing saved */ }
    function wear(k, n) { worn[k] = n; save('law-skins', JSON.stringify(worn)); game.worn(k, n); }

    // ---- One fighter after the other: they leap in, show off (js/entrances.js) and leap out again ----
    // Whoever is still locked comes by too, but only as a dark shape that doesn't show anything.
    const LEAP = 26, WAIT = 16, REST = 60, STAND = 80, first = ['victor', 'wiggles', 'evenfall', 'bogwick', 'defeater', 'tribbles', 'narendra', 'fox', 'crow'];
    const line = [...first.filter((k) => KINDS.includes(k)), ...KINDS.filter((k) => !first.includes(k))], canvas = $('show'), g = canvas.getContext('2d');
    let clock = 0, turn = -1, star = null, jolt = 0, W = 0, H = 0, roof = 0;
    const stage = Stage.create(g, {
      get W() { return W; }, top: 0, get end() { return H; }, get roof() { return roof; },
      pool: (s) => ({ left: s.x - 50, across: 100, lean: 0, up: 0 }), jolt(n) { if (!still) jolt = Math.max(jolt, n); }, bump() {},
    });
    function next() {
      turn = (turn + 1) % line.length;
      const kind = line[turn], open = Profile.has(kind), e = open ? Entrances[kind] : null;
      star = { kind, open, e, p: root.Sim.makePlayer(kind, 0, 1), actor: Acting.create(), doll: star ? star.doll : Puppet.create(1), age: 0, t: 0, shift: 0, stay: LEAP + (e ? WAIT + e.len + REST : STAND), x: 0 };
      star.p.aim = 3;
    }
    function act() {
      clock++; jolt = jolt < 0.4 ? 0 : jolt * 0.84;
      if (!star || star.age >= star.stay + LEAP) next();
      const s = star, { p, e } = s, away = Math.max(0, 1 - s.age / LEAP, (s.age - s.stay) / LEAP); // 1: out of sight, 0: in their place
      s.age++; p.ground = away > 0 ? 0 : 1; p.vy = away > 0 ? (s.age < s.stay ? (away > 0.5 ? -3 : 1) : away < 0.5 ? -3 : 1) * ONE : 0;
      s.t = e ? Math.max(0, s.age - LEAP - WAIT) : 0;
      if (e && s.t) Stage.play(s, e);
      s.shift = e && e.shift && s.t ? e.shift(s.t) : 0; s.away = away;
      s.actor.step(p, { phase: 1, players: [p, p], frame: clock });
    }
    function paint() {
      const s = star, { e, open, kind, t } = s, at = $('menuStage').getBoundingClientRect(), look = Stage.colors(kind, worn[kind]), z = innerWidth < 700 ? 1.5 : 1.75;
      const mid = Math.round((at.left + at.width / 2) / P), feet = Math.round(at.bottom / P) - 12, leaving = s.age > s.stay, far = W - mid + 60 * z;
      roof = Math.ceil(document.querySelector('#home>.bar').getBoundingClientRect().bottom / P);
      s.x = mid;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
      if (jolt) g.translate(Math.round(Math.sin(clock * 2.1) * jolt), Math.round(Math.cos(clock * 1.7) * jolt * 0.6));
      // Their light, and a trampled bit of grass
      const lit = 1 - s.away, sun = g.createRadialGradient(mid, feet - 30, 4, mid, feet - 30, 70);
      sun.addColorStop(0, look.light); sun.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = (open ? 0.4 : 0.12) * lit; g.fillStyle = sun; g.fillRect(mid - 70, feet - 100, 140, 100); g.globalAlpha = 1;
      const show = (draw) => { if (e && e[draw] && t) e[draw](T, t, t); };
      const q = s.actor.pose(s.p, 1), dir = leaving ? 1 : -1; // they look at the buttons, and turn around to go
      s.doll.zoom = z; s.p.face = 1; s.solved = s.doll.draw(kind, q.v, dir, q.front, worn[kind]); s.skin = worn[kind];
      const T = stage.tools(s, mid, feet, z, dir, look, s.solved);
      g.save(); g.beginPath(); g.rect(0, 0, W, feet); g.clip(); if (leaving) g.translate(0, Math.round(130 * s.away)); show('under'); g.restore(); // a moon comes up from behind the grass, and goes down again when they leave
      // The hill they stand on: nearly flat on top, then steeper and steeper until it is behind the bottom bar
      const top = (x) => feet - 3 + Math.round(8 * (Math.abs(x) / 60) ** 4 + Math.sin(x * 0.21) * 1.2) - (Math.abs(x * 7) % 11 === 0 ? 2 : 0);
      for (let x = -mid; x < W - mid; x++) {
        const y = top(x); if (y > H) continue;
        const from = Math.min(y, top(x - 1), top(x + 1)); // the outline stays closed where it is steep
        g.fillStyle = INK; g.fillRect(mid + x, Math.min(y - 1, from + 1), 1, H - y + 2); g.fillStyle = '#6ea862'; g.fillRect(mid + x, y, 1, 4); g.fillStyle = '#34643a'; g.fillRect(mid + x, y + 4, 1, H);
        const deep = y + 16 + Math.round(Math.sin(x * 0.16) * 2 + Math.sin(x * 0.37 + 1) * 1.5); g.fillStyle = '#274d2f'; g.fillRect(mid + x, deep, 1, H);
      }
      // Tufts of grass on its side
      for (let k = 0; k < 40; k++) {
        const x = Math.round(((k * 0.618) % 1) * 150 - 75), y = top(x) + 9 + ((k * 17) % 70);
        g.fillStyle = k % 3 ? '#4c8052' : '#6ea862'; g.fillRect(mid + x, y, 1, 2); g.fillRect(mid + x + 2, y, 1, 2); g.fillRect(mid + x + 1, y + 1, 1, 2);
      }
      if (!leaving) show('behind');
      const x = T.stay(mid + dir * s.shift * z) * (s.away ? 0 : 1) + (s.away ? mid + far * s.away : 0), y = feet - 150 * s.away * (1 - s.away);
      g.globalAlpha = 0.35 * lit; g.fillStyle = INK; for (let k = -2; k <= 2; k++) { const w = Math.round(17 * z * Math.sqrt(1 - (k * k) / 6.5)); g.fillRect(Math.round(x) - w, feet + k, w * 2, 1); } g.globalAlpha = 1;
      if (!(e && e.gone && t && e.gone(t))) {
        if (open) Skins.drawMotes(g, kind, worn[kind], clock, Math.round(x), Math.round(y));
        stage.fighter(g, kind, s.doll, x, y, { glow: look.hot, z, dir, hop: e && e.ball && t ? e.ball(t) : 0 });
      }
      if (!leaving) show('over');
      for (const from of [LEAP, s.stay]) T.ring(0, 0, s.age - from, 34, look.hot, 0.25); // where they land, and push off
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
      canvas.hidden = name !== 'home';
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
