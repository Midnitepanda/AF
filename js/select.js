// The fighter screen, between pressing start and the fight. Fighters stand still and gray until someone points at them:
// then they light up, pop out of their frame and show off their power (js/entrances.js).
//
// Everything is drawn on one small picture, in the same big pixels as the menu. The browser makes it bigger.
(function (root) {
  'use strict';
  const { FIGHTERS, IN, makePlayer } = root.Sim, { Puppet, Acting, Skins, Entrances, Profile, Stage } = root, { colors } = Stage;
  const $ = (id) => document.getElementById(id);
  const KINDS = Object.keys(FIGHTERS), INK = '#0e0f0a', SEAT = ['#df8a2c', '#5fb4f0'], SLANT = 14, PLATE = 13, REST = 170;
  // SEAT: the color of each player. PLATE: the dark part with the name. REST: steps between two shows

  // game: menu, coat(i, kinds) says which skin player i wears, wear(i, kind, n), keys, answer(i, n): what player i presses for yes (0) or no (1), using(i), still(), play(sound, loud, pitch)
  function create(game) {
    const canvas = $('roster'), g = canvas.getContext('2d'), { menu } = game;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const TOP = 120, LOW = 40; // room to draw above and below the frames, so nothing is cut off flat
    let roof = 0; // the highest row you can see, right below the bar with the title
    let P = 4, columns = 6, pad = 8, from = 0, W = 0, H = 0, high = 0, wide = 0, clock = 0, jolt = 0, seats = [], plan = null, soon = 0, last = 0, owed = 0;
    // One frame for each fighter. k: how far it popped out, 0 to about 1. v: how fast.
    const frames = KINDS.map((kind) => ({ kind, k: 0, v: 0, wide: 0, x: 0, y: 0, shake: 0, skin: 0, doll: Puppet.create(1), still: null, stood: null }));

    // ---- What the entrances draw with: see js/stage.js ----
    const { poly, tools, fighter } = Stage.create(g, {
      get W() { return W; }, top: -TOP, get end() { return H + LOW; }, get roof() { return roof; },
      pool: ({ box: f }) => ({ left: f.x - 5 * f.k, across: f.wide + 10 * f.k - 2, lean: SLANT / high, up: PLATE }), // across the frame
      jolt(n) { if (!game.still()) jolt = Math.max(jolt, n); },
      // The gray fighters there get a shove
      bump(x, n, s) { if (together()) return; const f = frames.find((q) => q.k < 0.2 && q.y === frames[s.at].y && x > q.x && x < q.x + q.wide); if (f && f.shake < n) f.shake = n; },
    });

    // ---- Where everything is ----
    function size() {
      P = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--p'), 10) || 4;
      const across = document.documentElement.clientWidth, narrow = across < 700;
      columns = narrow ? 3 : KINDS.length; pad = narrow ? 4 : 8;
      const rows = Math.ceil(KINDS.length / columns), room = Math.floor(innerHeight / P) - 21 - 15 - (narrow ? 40 : 12) - 24;
      W = Math.ceil(across / P);
      high = Math.max(62, Math.min(narrow ? 78 : 116, Math.floor(room / rows) - 21)); wide = Math.min(66, Math.floor((W - 12 - SLANT) / columns));
      H = rows * (high + 21);
      canvas.width = W; canvas.height = TOP + H + LOW; canvas.style.width = W * P + 'px'; canvas.style.height = (TOP + H + LOW) * P + 'px'; canvas.style.left = -pad * P + 'px'; canvas.style.top = -TOP * P + 'px';
      $('fighters').style.height = H * P + 'px'; g.imageSmoothingEnabled = false;
      const bar = document.querySelector('#home>.bar'); roof = Math.max(-TOP, Math.ceil((bar.offsetHeight - scrollY - $('select').getBoundingClientRect().top) / P));
      from = Math.round((W - columns * wide - SLANT) / 2);
      frames.forEach((f, n) => {
        f.face = n % columns === columns - 1 ? -1 : 1; // the last one looks back at the others
        f.y = (Math.floor(n / columns) + 1) * (high + 21) - 4; f.stood = null;
      });
      spread(1);
    }
    const together = () => seats.length > 1 && seats[0].at === seats[1].at;
    // Gives every frame its width. When both players are in one frame it opens up, and the others in its row make room. part: how much of the way to go now
    function spread(part) {
      const both = together() ? seats[0].at : -1, row = Math.floor(both / columns), double = columns < 6 ? 1.4 : 1.8; // how much wider it gets
      let moved = part === 1, x = from;
      frames.forEach((f, n) => {
        const to = wide * (n === both ? double : both >= 0 && Math.floor(n / columns) === row ? (columns - double) / (columns - 1) : 1), next = Math.abs(to - f.wide) < 0.2 ? to : f.wide + (to - f.wide) * part;
        if (n % columns === 0) x = from;
        if (next !== f.wide) moved = true;
        f.wide = next; f.x = x; x += next;
      });
      if (!moved) return;
      for (const f of frames) {
        const b = f.button.style, w = f.wide;
        b.left = (f.x - pad) * P + 'px'; b.top = (f.y - high) * P + 'px'; b.width = (w + SLANT) * P + 'px'; b.height = high * P + 'px';
        b.clipPath = `polygon(${(100 * SLANT) / (w + SLANT)}% 0,100% 0,${(100 * w) / (w + SLANT)}% 100%,0 100%)`;
        f.name.style.left = (f.x - pad + 1 + w / 2) * P + 'px'; f.name.style.top = (f.y - PLATE + 3) * P + 'px';
        f.name.style.transform = `translateX(-50%) scaleX(${Math.min(1, ((w - 3) * P) / (f.name.offsetWidth || 1))})`; // long names stay on their own plate
      }
      seats.forEach(place);
    }
    // The little flag of player i, over the frame
    function place(s, i) {
      const f = frames[s.at], tag = tags[i].style;
      tag.left = (f.x + SLANT + f.wide * (together() ? (i ? 0.75 : 0.25) : 0.5) - pad) * P + 'px'; tag.top = (f.y - high - 17) * P + 'px';
    }

    // ---- Who points at whom ----
    const kinds = () => seats.map((s) => s.kind);
    function show(s) { // from the start of their entrance
      s.kind = frames[s.at].kind; s.p = makePlayer(s.kind, 0, 1); s.p.aim = 3; s.actor = Acting.create(); s.t = 0; s.all = 0; s.shift = 0; s.solved = null;
      s.doll = s.doll || Puppet.create(1);
    }
    function dress() { seats.forEach((s, i) => { s.skin = game.coat(i, kinds()); frames[s.at].skin = s.skin; }); tell(); }
    function point(i, n) {
      const s = seats[i];
      if (!s || s.locked || n === s.at) return;
      s.at = n; show(s); dress(); game.play('menu-move', 0.9); game.play('pop', 0.8);
    }
    function skin(i, d) {
      const s = seats[i], list = Skins.SKINS[s.kind];
      if (s.locked) return;
      const other = seats.length > 1 && seats[1 - i].kind === s.kind ? seats[1 - i].skin : -1;
      let n = s.skin;
      do n = (n + d + list.length) % list.length; while (n !== s.skin && (!Profile.owns(s.kind, n) || (i && n === other)));
      game.wear(i, s.kind, n); s.white = 8; dress(); game.play('menu-move', 0.9);
    }
    function lock(i) {
      const s = seats[i];
      if (!s || s.locked) return;
      if (!Profile.has(s.kind)) { s.white = 4; game.play('menu-move', 0.9, 0.7); return; }
      s.locked = true; s.since = 0; s.white = 14; s.p.move = 0; jolt = game.still() ? 0 : 5; game.play('chosen', 0.9);
      for (const [sound, loud, pitch] of (Entrances[s.kind] || {}).chosen || []) game.play(sound, loud, pitch);
      tell();
      if (!seats.every((q) => q.locked)) return;
      if (plan.foe) plan.done(kinds()); else soon = 60; // a moment to look cool
    }
    function free(i) {
      const s = seats[i];
      if (!s || !s.locked) return false;
      s.locked = false; soon = 0; show(s); tell(); if (plan.freed) plan.freed();
      return true;
    }
    // The mouse belongs to whoever hasn't chosen yet
    const turn = () => seats.findIndex((s) => !s.locked);
    const one = () => seats.length < 2 || !!plan.solo; // solo: one person chooses for both, one after the other
    const make = (tag, text, name) => { const e = document.createElement(tag); if (text) e.textContent = text; if (name) e.className = name; return e; };
    frames.forEach((f, n) => {
      const b = f.button = make('button'); f.name = make('span', FIGHTERS[f.kind].name, 'called');
      b.type = 'button'; b.setAttribute('aria-label', FIGHTERS[f.kind].name); f.name.setAttribute('aria-hidden', 'true');
      b.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) point(turn(), n); });
      b.addEventListener('focus', () => { if (b.matches(':focus-visible')) point(turn(), n); });
      b.addEventListener('click', () => { const i = turn(); b.blur(); if (i < 0) return; if (seats[i].at === n) lock(i); else point(i, n); }); // a finger can't hover: the first tap shows, the second chooses
      $('fighters').append(b, f.name);
    });
    const tags = [0, 1].map((i) => { const t = make('span', '', 'tag'); t.style.setProperty('--c', SEAT[i]); $('fighters').append(t); return t; });
    document.querySelectorAll('#select [data-seat]').forEach((card) => card.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { b.blur(); skin(Number(card.dataset.seat), Number(b.dataset.d)); })));

    // Everything in words: names, flags, and the two boxes at the bottom
    function tell() {
      if (!plan) return;
      frames.forEach((f, n) => { const on = seats.some((s) => s.at === n); f.name.classList.toggle('on', on); f.name.style.color = on ? colors(f.kind, f.skin).hot : ''; });
      tags.forEach((t, i) => { const s = seats[i]; t.hidden = !s || (seats.length < 2 && !s.locked); if (s) { t.textContent = s.locked ? 'Ready!' : plan.solo ? ['You', 'Bot'][i] : `P${i + 1}`; t.classList.toggle('set', s.locked); place(s, i); } });
      document.querySelectorAll('#select [data-seat]').forEach((card, i) => {
        const s = seats[i], foe = i && plan.foe, [who, skins, does] = card.children;
        card.hidden = !s && !foe; card.style.setProperty('--c', SEAT[i]); card.classList.toggle('set', s ? s.locked : !!foe && foe.ready);
        who.textContent = foe ? foe.name : plan.names[i]; skins.hidden = !s;
        if (s) skins.querySelector('span').textContent = Profile.has(s.kind) ? Skins.SKINS[s.kind][s.skin].name : '???';
        does.textContent = s && !Profile.has(s.kind) ? 'Locked' : foe ? (foe.ready ? 'Ready!' : 'Choosing...') : !s ? '' : s.locked ? 'Ready!' : plan.solo && i !== turn() ? 'Next' : `Press ${game.answer(plan.solo ? 0 : i, 0)}`;
      });
      const waits = plan.foe && seats[0].locked, shut = seats.find((s) => !Profile.has(s.kind));
      frames.forEach((f) => { f.name.textContent = Profile.has(f.kind) ? FIGHTERS[f.kind].name : 'Locked'; });
      $('hint').textContent = shut ? 'This fighter is locked.' : waits ? (plan.foe.ready ? 'Here we go...' : `Waiting for ${plan.foe.name}. ${game.answer(0, 1)} to choose again.`) : (plan.solo && seats[0].locked ? 'Now choose who you fight. ' : '') + 'Left and right: fighter. Up and down: skin.';
    }

    // ---- Keys and controllers ----
    function press(i, what) {
      if (plan.solo) i = Math.max(0, turn()); else if (seats.length < 2) i = 0;
      const s = seats[i];
      if (!s) return;
      const across = innerWidth < 700 ? 3 : KINDS.length;
      if (what === 'left' || what === 'right') point(i, (s.at + (what === 'left' ? -1 : 1) + KINDS.length) % KINDS.length);
      else if (what === 'up' || what === 'down') skin(i, what === 'up' ? -1 : 1);
      else if (what === 'before' || what === 'after') point(i, (s.at + (what === 'before' ? -1 : 1) * (across < 6 ? 3 : 1) + KINDS.length) % KINDS.length);
      else if (what === 'yes' || what === 'start') lock(i);
      else if (what === 'no' && !free(i) && !(plan.solo && free(0))) plan.back();
    }
    const DOES = { [IN.LEFT]: 'left', [IN.RIGHT]: 'right', [IN.JUMP]: 'up', [IN.UP]: 'up', [IN.DOWN]: 'down', [IN.LIGHT]: 'yes', [IN.HEAVY]: 'no' };
    addEventListener('keydown', (e) => {
      if (menu.where !== 'select' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input') || e.code === 'Escape') return;
      const sure = e.code === 'Enter' || e.code === 'Space', key = game.keys[e.code];
      if (sure && e.target.closest('button')) return; // the browser presses that one
      const i = sure ? 0 : key ? key[0] : -1, what = sure ? 'yes' : key && DOES[key[1]];
      if (!what) return;
      e.preventDefault();
      if (e.repeat && (what === 'yes' || what === 'no')) return;
      if (what === 'no' && !seats[one() ? 0 : i].locked) return; // on the keyboard only Esc and Back leave this screen
      game.using(one() ? 0 : i); press(i, what);
    });
    addEventListener('resize', () => { if (menu.where === 'select') size(); });

    // ---- One step, and one picture ----
    function step() {
      clock++; jolt *= 0.84; if (jolt < 0.4) jolt = 0;
      frames.forEach((f, n) => {
        const to = seats.some((s) => s.at === n) ? 1 : 0;
        if (game.still()) f.k += (to - f.k) * 0.5; else { f.v = (f.v + (to - f.k) * (to ? 0.2 : 0.12)) * (to ? 0.74 : 0.6); f.k = Math.max(0, f.k + f.v); }
        if (!to && f.k < 0.01) f.k = f.v = 0;
        f.shake = f.shake < 0.3 ? 0 : f.shake * 0.82;
      });
      spread(game.still() ? 1 : 0.25);
      for (const s of seats) {
        const e = Profile.has(s.kind) && Entrances[s.kind] || { len: 1, moves: [] }, p = s.p; // no show from someone who is locked
        if (s.white > 0) s.white--;
        s.all++; s.t++;
        if (s.locked) { s.since++; s.t = 1e6; p.move = p.bare = p.caught = 0; } else {
          if (s.t > e.len + REST && !together()) s.t = 0; // side by side, one show each is enough
          for (const [at, sound, loud, pitch] of e.sounds || []) if (s.t === at && s.all < e.len + 20) game.play(sound, loud, pitch); // the shows after the first one are silent
          Stage.play(s, e);
        }
        s.shift = e.shift ? e.shift(s.t) : 0;
        s.actor.step(p, s.locked ? { phase: 2, players: [p, { health: 0 }] } : { phase: 1, players: [p, p], frame: clock });
      }
      if (soon && !--soon) { const done = plan.done; plan.done = () => {}; done(kinds()); }
    }
    // The slanted frame of a fighter as rows, for filling and for clipping
    function rows(f, inset) {
      const k = f.k, x = f.x - 5 * k + inset, across = f.wide + 10 * k - 2 * inset + 1, h = Math.round(high + 7 * k), bottom = Math.round(f.y + 3 * k), list = [];
      for (let y = inset; y < h - inset; y++) list.push([Math.round(x + (SLANT * y) / high), bottom - 1 - y, Math.round(across)]);
      return list;
    }
    function drawFrame(f, n) {
      const here = seats.filter((s) => s.at === n);
      if (here.length < 2) { drawBox(f, here); return; }
      // Both players: everyone has their own half, and stays inside it
      const more = 5 * f.k, half = f.wide / 2 - more;
      here.forEach((s) => drawBox({ ...f, wide: half, x: f.x + (seats.indexOf(s) ? f.wide / 2 + more : 0), skin: s.skin, half: seats.indexOf(s) ? -1 : 1 }, [s]));
      const y = Math.round(f.y + 3 * f.k); g.fillStyle = INK; g.fillRect(Math.round(f.x + f.wide / 2) - 8, y - 11, 18, 8); // one name under the two of them
    }
    // One frame, or one half of it. here: who is pointing at it
    function drawBox(f, here) {
      const lit = Math.min(1, f.k), look = colors(f.kind, f.skin), jig = f.shake ? Math.round(Math.sin(clock * 2.3) * f.shake) : 0;
      const top = f.y - high - 7 * f.k, floor = Math.round(f.y + 3 * f.k - PLATE - 1), face = f.face, cx = f.x + f.wide / 2 + (SLANT * (PLATE + 18)) / high + jig;
      g.save(); g.translate(jig, 0);
      g.fillStyle = INK; for (const [x, y, w] of rows(f, 0)) g.fillRect(x, y, w, 1);
      const edge = here.length ? (here.some((s) => s.locked) && clock % 10 < 5 ? '#ffffff' : seats.length > 1 ? SEAT[seats.indexOf(here[0])] : look.light) : '#4a4d45';
      g.fillStyle = edge; for (const [x, y, w] of rows(f, 2)) g.fillRect(x, y, w, 1);
      const inner = rows(f, 3), window_ = new Path2D(); for (const [x, y, w] of inner) window_.rect(x, y, w, 1);
      const fill = (stops) => { const q = g.createLinearGradient(0, top, 0, f.y); stops.forEach((c, i) => q.addColorStop(i / (stops.length - 1), c)); g.fillStyle = q; g.fill(window_); };
      fill(['#2b2f2a', '#454a42', '#30342e']);
      g.clip(window_);
      if (lit > 0) {
        g.globalAlpha = lit; fill([look.night, look.dark, look.base]); g.globalAlpha = 1;
        const my = floor - 26;
        for (let k = 0; k < 10; k++) { const a = clock * (game.still() ? 0 : 0.006) + (k * Math.PI) / 5; poly([[cx, my], [cx + Math.cos(a) * 110, my + Math.sin(a) * 110], [cx + Math.cos(a + 0.26) * 110, my + Math.sin(a + 0.26) * 110]], look.light, 0.16 * lit); }
        const q = g.createRadialGradient(cx, my, 2, cx, my, 44); q.addColorStop(0, look.light); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.55 * lit; g.fillStyle = q; g.fillRect(cx - 50, my - 50, 100, 100); g.globalAlpha = 1;
      }
      g.fillStyle = lit > 0.5 ? look.dark : '#23261f'; g.fillRect(f.x - 10, floor + 1, f.wide + 40, 2);
      g.fillStyle = '#0e0f0a'; g.fillRect(f.x - 10, floor + 3, f.wide + 40, 20);
      const z0 = Math.min(1.25, wide / 46, (high - PLATE) / 56), z1 = Math.min(1.75, z0 * 1.5);
      if (!here.length) {
        // Still and gray. While it shrinks back, the color drains out of it
        const z = z0 + (z1 - z0) * f.k;
        if (f.k > 0) f.stood = null;
        if (!f.stood) { if (!f.pose) { const a = Acting.create(), p = makePlayer(f.kind, 0, 1); for (let n = 0; n < 30; n++) a.step(p, { phase: 1, players: [p, p], frame: n }); f.pose = a.pose(p, 1); } f.doll.zoom = z; f.doll.draw(f.kind, f.pose.v, face, f.pose.front, f.skin); }
        if (f.k > 0) { g.restore(); g.save(); g.translate(jig, 0); }
        if (f.stood) g.drawImage(f.stood, Math.round(cx - jig) - 100, floor - 100); else {
          const c = f.still || (f.still = document.createElement('canvas')); c.width = 200; c.height = 140;
          fighter(c.getContext('2d'), f.kind, f.doll, 100, 100, { gray: 1 - lit, z, dir: face });
          g.drawImage(c, Math.round(cx - jig) - 100, floor - 100);
          if (!f.k) f.stood = c;
        }
        g.restore(); return;
      }
      // Lit, with their entrance behind and in front of them
      const z = f.half ? z0 * (0.85 + 0.2 * f.k) : z0 + (z1 - z0) * f.k, over = [], feet = floor - Math.round(5 * lit); // a little higher, so their feet don't cover the name
      here.forEach((s) => {
        // Whoever stands at the edge of the window comes in a little, so an arm or a tail that swings back isn't cut off
        const side = 26 * z, dir = f.half || face, x = f.half ? cx - jig : clamp(cx - jig, side, W - side), open = Profile.has(s.kind), e = open && Entrances[s.kind], q = s.actor.pose(s.p, 1);
        s.doll.zoom = z; s.p.face = 1; s.box = f; s.half = f.half;
        s.solved = s.doll.draw(s.kind, q.v, dir, q.front, s.skin);
        const T = tools(s, x, feet, z, dir, colors(s.kind, s.skin), s.solved);
        if (e && e.under) e.under(T, s.t, s.all);
        over.push(() => {
          const away = e && e.gone && e.gone(s.t), pop = s.locked ? Math.max(0, 1 - s.since / 12) * 4 : 0;
          if (e && e.behind) e.behind(T, s.t, s.all);
          if (!away && open) Skins.drawMotes(g, s.kind, s.skin, clock, T.stay(x + dir * s.shift * z), feet - pop);
          if (!away) fighter(g, s.kind, s.doll, T.stay(x + dir * s.shift * z), feet - pop, { white: Math.max(s.white > 0 ? Math.min(1, s.white / 8) : 0, s.all < 9 ? 1 - s.all / 9 : 0), glow: T.look.hot, z, dir, hop: e && e.ball ? e.ball(s.t) : 0 });
          if (e) e.over(T, s.t, s.all);
          // Sparks, and a burst when they're chosen
          for (let k = 0; k < 8; k++) { const u = (clock * 0.011 + k * 0.37) % 1; g.globalAlpha = (1 - u) * lit; g.fillStyle = k % 2 ? T.look.hot : T.look.light; g.fillRect(Math.round(x + ((k * 23) % 56) - 28 + Math.sin(clock * 0.04 + k) * 3), Math.round(floor - u * (high - 8)), 1 + (k % 2), 1 + (k % 2)); } g.globalAlpha = 1;
          if (s.locked) { T.ring(0, -20, s.since, 60, '#ffffff'); T.ring(0, -20, s.since - 5, 74, T.look.light); }
        });
      });
      if (!f.half) g.restore(); // out of the frame
      over.forEach((draw) => draw());
      if (f.half) g.restore();
    }
    function picture() {
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, TOP + H + LOW); g.translate(0, TOP);
      if (jolt) g.translate(Math.round(Math.sin(clock * 2.1) * jolt), Math.round(Math.cos(clock * 1.7) * jolt * 0.6));
      frames.map((f, n) => [f, n, seats.some((s) => s.at === n) ? 2 + f.k : f.k]).sort((a, b) => a[2] - b[2]).forEach(([f, n]) => drawFrame(f, n));
    }

    return {
      // names: who chooses here, one or two. foe: { name, ready } when someone else chooses on their own computer. solo: one person chooses both, themselves first.
      // done(kinds) when everyone here has chosen, back() to leave, freed() when someone changes their mind.
      open(options) {
        plan = options; soon = 0; jolt = 0;
        frames.forEach((f) => { f.k = f.v = f.shake = 0; f.skin = menu.worn[f.kind]; });
        seats = plan.names.map((_, i) => { const s = { at: Math.max(0, KINDS.indexOf(plan.kinds[i])), locked: false, white: 0 }; show(s); return s; });
        size(); dress(); last = performance.now(); owed = 0;
      },
      // Online: what the room says now. foe: as in open, locked: whether you're still ready
      update(foe, locked) { if (!plan) return; plan.foe = foe; if (seats[0].locked && !locked) { seats[0].locked = false; show(seats[0]); } tell(); },
      frame(now) { owed += Math.min(100, now - last); last = now; while (owed >= 1000 / 60 && menu.where === 'select') { owed -= 1000 / 60; step(); } if (menu.where === 'select') picture(); },
      press, tell,
      back() { plan.back(); },
      get set() { return seats.length > 0 && seats.every((s) => s.locked); },
      get seats() { return seats; }, get room() { return { TOP, LOW, roof, W, H, P }; }, // for tests
    };
  }
  root.Select = { create };
})(self);
