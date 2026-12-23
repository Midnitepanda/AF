// Draws the fight. It only reads the state, so it can never change the result.
//
// Three layers make the look: big pixels (small), glowing big pixels (lit), and a soft blur of the
// glowing ones on top. Anything drawn on `lit` shines by itself.
(function (root) {
  'use strict';
  const { ONE, FIGHTERS, MOVES, moveOf, M, THINGS, MAP, BALL_R, WINS_NEEDED, GUARD, CHARGE, SILK, BALL_MAX, ENERGY, AIM, ballSize, isCharged, isSafe, hitBox, areaOf, timing, within } = root.Sim;
  // base, light and dark are the body colors. magic is what their attacks glow with.
  const LOOK = {
    victor: { base: '#7a32d0', light: '#b678ff', dark: '#431a80', magic: '#a24bff', hot: '#f0c8ff', night: '#1a0636', feet: [29, 40] },
    evenfall: { base: '#2c62d8', light: '#7cb8ff', dark: '#162e78', magic: '#3f8cff', hot: '#d8f2ff', night: '#040a2c', feet: [25, 33] },
    defeater: { base: '#0f6b58', light: '#2fb58c', dark: '#052a26', magic: '#22e08c', hot: '#e2ffb8', night: '#04201c', feet: [17, 42] },
    narendra: { base: '#ab2744', light: '#f0585c', dark: '#4a1030', magic: '#ff4a3a', hot: '#ffe09a', night: '#2c0614', feet: [19, 35] },
  };
  const Z = 4, W = MAP.width, H = MAP.height; // the map picture has 4 screen pixels for each map pixel
  const TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[(Math.random() * list.length) | 0];

  // How each basic attack looks.
  // wind and hit: how the picture leans [rot, forward, up, width, height] before and during the hit. turns: flips.
  // arc: the slash, from one angle to another (0 forward, -1.57 up, 1.57 down). stab: a straight jab at that angle.
  const LOOKS = {
    light1: { wind: [-0.12, -3, 0, 1, 1], hit: [0.16, 7, 0, 1.14, 0.97], stab: 0 },
    light2: { wind: [-0.22, -4, 0, 1, 1], hit: [0.26, 8, 0, 1.16, 0.95], arc: [1.1, -0.6] },
    light3: { wind: [-0.36, -6, 0, 0.95, 1.04], hit: [0.42, 11, 0, 1.2, 0.93], arc: [-1.5, 1.1] },
    side: { wind: [-0.26, -8, 0, 0.88, 1.04], hit: [0.3, 15, 0, 1.34, 0.88], stab: 0 },
    up: { wind: [0.2, 0, 0, 1.1, 0.8], hit: [-0.3, 2, 4, 0.9, 1.24], arc: [0.5, -3.4], tall: 1 },
    down: { wind: [-0.12, -3, 0, 1.1, 0.82], hit: [0.06, 8, 0, 1.3, 0.64], arc: [2.4, -0.3] },
    heavy: { wind: [0.36, -5, 0, 1.08, 0.84], hit: [-0.42, 8, 3, 1, 1.2], arc: [1.7, -1.9], tall: 1, big: 1 },
    heavyside: { wind: [-0.46, -11, 0, 0.9, 1.02], hit: [0.46, 20, 0, 1.4, 0.86], arc: [-1.2, 0.9], stab: 0, big: 1 },
    heavyup: { wind: [0, 0, 0, 1.24, 0.66], hit: [-0.1, 0, 7, 0.84, 1.4], arc: [0.8, -3.9], tall: 1, big: 1 },
    heavydown: { wind: [0, 0, 11, 0.94, 1.12], hit: [0, 0, 0, 1.42, 0.58], arc: [3.6, -0.5], big: 1 },
    air: { wind: [0, 0, 0, 0.9, 0.95], hit: [0, 0, 0, 1.08, 1], turns: 1, arc: [0, 6.2] },
    airside: { wind: [-0.4, -4, 0, 0.94, 1], hit: [0.5, 10, 0, 1.26, 0.92], arc: [-1.4, 0.9] },
    airback: { wind: [0.4, -4, 0, 0.94, 1], hit: [-0.56, 11, 0, 1.28, 0.9], arc: [0.9, -1], stab: 0 },
    airup: { wind: [0.2, 0, 0, 1.05, 0.88], hit: [0, 0, 2, 1, 1.1], turns: -1, arc: [0.3, -3.5], tall: 1 },
    airdown: { wind: [0, 0, 5, 1.12, 0.82], hit: [0, 0, -3, 0.84, 1.28], stab: 1.57 },
    airheavy: { wind: [-0.2, 0, 0, 0.88, 0.92], hit: [0, 0, 0, 1.12, 1.04], turns: 2, arc: [-2.4, 3.9], big: 1 },
    airheavyside: { wind: [-0.8, -8, 2, 0.94, 1], hit: [0.74, 13, 0, 1.32, 0.92], arc: [-2.2, 1.1], big: 1 },
    airheavyup: { wind: [0.3, 0, 0, 1.16, 0.74], hit: [-0.5, 0, 4, 0.9, 1.3], arc: [1, -3.9], tall: 1, big: 1 },
    airheavydown: { wind: [-0.7, 0, 9, 1, 1], hit: [1.4, 0, -4, 1.2, 0.95], arc: [-1.5, 1.9], stab: 1.57, big: 1 },
    big: { wind: [-0.6, -8, 0, 0.95, 1], hit: [0.75, 14, 0, 1.24, 0.94], arc: [-2.4, 1.6], big: 1 },
    throw: { wind: [-0.2, -3, 0, 1, 1], hit: [0.25, 9, 0, 1.15, 0.95], arc: [-0.5, 0.5] },
  };
  function load(src) {
    return new Promise((ok, no) => { const img = new Image(); img.onload = () => ok(img); img.onerror = no; img.src = src; });
  }
  async function loadAll() {
    const names = ['first-map', 'victor', 'evenfall', 'defeater', 'narendra', 'boulder'];
    const list = await Promise.all(names.map((n) => load(`assets/${n}.png`)));
    return Object.fromEntries(names.map((n, i) => [n, list[i]]));
  }

  function create(canvas, art) {
    canvas.width = W * Z; canvas.height = H * Z;
    const out = canvas.getContext('2d');
    const layer = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
    const [small, g] = layer(W, H), [litCanvas, lit] = layer(W, H), [blur, soft] = layer(W >> 2, H >> 2);
    g.imageSmoothingEnabled = lit.imageSmoothingEnabled = false;

    let bits, ghosts, words, sparks, rings, arcs, stabs, lines, flashes, cracks, combo, shown, said, shake, dark, night, cut, cam, white, frame = 0;
    function clear() {
      bits = []; ghosts = []; words = []; sparks = []; rings = []; arcs = []; stabs = []; lines = []; flashes = []; cracks = [];
      combo = [null, null]; shown = [1, 1]; said = [null, null]; white = [0, 0]; shake = 0; dark = 0; night = '#000'; cut = null;
      cam = { x: W / 2, y: H / 2, z: 1, punch: 0 };
    }
    clear();

    // One-color copies of the fighters, for flashes and afterimages
    const tints = new Map();
    function tinted(kind, color) {
      const key = kind + color;
      if (!tints.has(key)) {
        const img = art[kind], [c, t] = layer(img.width, img.height);
        t.drawImage(img, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = color; t.fillRect(0, 0, c.width, c.height);
        tints.set(key, c);
      }
      return tints.get(key);
    }

    // ---- Effects you can add ----
    function burst(x, y, n, colors, o) {
      const q = Object.assign({ speed: 3, life: 22, grav: 0.08, drag: 0.94, glow: 1, size: 2, dir: 0, spread: TAU, angle: 0 }, o);
      for (let i = 0; i < n; i++) {
        const a = q.angle + rnd(-0.5, 0.5) * q.spread, v = q.speed * rnd(0.25, 1);
        bits.push({ x: x + rnd(-2, 2), y: y + rnd(-2, 2), vx: Math.cos(a) * v + q.dir, vy: Math.sin(a) * v, life: q.life * rnd(0.5, 1.1), color: pick(colors), grav: q.grav, drag: q.drag, glow: q.glow, size: q.size });
      }
    }
    const ring = (x, y, from, to, life, color, flat, w) => rings.push({ x, y, from, to, life, max: life, color, flat: flat || 1, w: w || 2 });
    const line = (x, y, angle, len, life, color, w) => lines.push({ x, y, angle, len, life, max: life, color, w: w || 5 });
    const flash = (x, y, r, color, life) => flashes.push({ x, y, r, color, life, max: life });
    const say = (x, y, text, color, size) => words.push({ x, y, text, color, life: 48, size: size || 40 });
    const jolt = (n) => { shake = Math.max(shake, n); };
    const punch = (n) => { cam.punch = Math.max(cam.punch, n); };
    const dirt = ['#7a4a22', '#a8743c', '#4c2d2c', '#5a8a3c'];
    function ghost(p, x, y, color, life, strength, behind) {
      ghosts.push({ behind, kind: p.kind, face: p.face, x, y, color, life, max: life, strength: strength || 0.6, pose: pose(p, 0) });
    }
    function crater(x, y, look, big) {
      const n = big ? 2 : 1;
      jolt(8 + n * 6); punch(0.03 * n);
      ring(x, y, 6, 58 + n * 26, 20, look.hot, 0.28, 3); ring(x, y, 2, 40 + n * 20, 26, look.magic, 0.28, 4);
      flash(x, y - 6, 70 + n * 30, look.magic, 12);
      burst(x, y, 22 * n, dirt, { speed: 5.5, angle: -Math.PI / 2, spread: 2.4, grav: 0.24, glow: 0, size: 3, life: 36 });
      burst(x, y, 18 * n, [look.hot, look.magic], { speed: 6, angle: -Math.PI / 2, spread: 2.8, grav: 0.16, life: 26 });
      const rays = [];
      for (let k = 0; k < 7; k++) { const d = (k - 3) / 3; rays.push([[0, 0], [d * rnd(14, 22) * n, rnd(1, 4)], [d * rnd(28, 46) * n, rnd(2, 9)]]); }
      cracks.push({ x, y, rays, life: 70, max: 70, color: look.magic });
    }
    function explosion(o) {
      const x = o.x / ONE, y = o.y / ONE, look = o.tint ? LOOK.evenfall : o.big ? LOOK.defeater : LOOK.victor, r = o.w;
      const fire = o.tint ? ['#ffffff', '#d8f2ff', '#7cb8ff', '#3f8cff'] : o.big ? ['#ffffff', '#e2ffb8', '#22e08c', '#c98a34'] : ['#ffffff', '#ffe08a', '#ff8a3a', '#c24bff'];
      flash(x, y, r * 3.4, fire[2], 14); flash(x, y, r * 1.6, '#ffffff', 6);
      ring(x, y, 4, r * 1.5, 14, fire[1], 1, 4); ring(x, y, 2, r * 1.15, 20, look.magic, 1, 3);
      burst(x, y, 20 + r, fire, { speed: r / 6, size: 3, life: 26, grav: 0.02, drag: 0.9 });
      burst(x, y, 14, ['#2a2036', '#4a3a55'], { speed: r / 12, size: 4, life: 38, grav: -0.03, glow: 0 });
      if (o.up) for (let k = 0; k < 5; k++) line(x + rnd(-14, 14), y - 20, -Math.PI / 2, rnd(50, 110), 14, fire[1], 4);
      jolt(o.big ? 20 : 7); punch(o.big ? 0.06 : 0.015);
    }

    // ---- What happened this step ----
    function react(events, s) {
      for (const e of events) {
        const x = e.x / ONE, y = e.y / ONE, who = s.players[e.player], look = who ? LOOK[who.kind] : LOOK.victor;
        const by = who ? LOOK[s.players[1 - e.player].kind] : look; // for hits: the attacker's colors
        const puff = (n, dir) => burst(x, y, n, ['#e8f6c8', '#cfe0b0'], { speed: 1.6, glow: 0, grav: 0.02, life: 16, angle: -Math.PI / 2, spread: 2.6, dir: dir || 0 });
        switch (e.type) {
          case 'jump': puff(8); break;
          case 'land': puff(7); break;
          case 'airjump': ring(x, y, 3, 18, 12, look.hot, 0.35); burst(x, y, 6, [look.light], { speed: 1.6, life: 14 }); break;
          case 'wall': burst(x - e.dir * 12, y - 14, 12, ['#ffe0a0', '#ffffff'], { speed: 2.4, dir: e.dir, life: 14 }); break;
          case 'roll': puff(8, -e.dir); break;
          case 'dodge': burst(x, y - 14, 16, ['#a8f0ff'], {}); break;
          case 'block': burst(x, y, e.heavy ? 14 : 7, ['#a8f0ff', '#ffffff'], { speed: 3, dir: e.dir }); ring(x, y, 3, e.heavy ? 26 : 15, 9, '#a8f0ff'); if (e.heavy) jolt(4); break;
          case 'charged': case 'armor': ring(x, y - (e.type === 'charged' ? 14 : 0), 24, 6, 10, '#ffd27a'); burst(x, y - 10, 12, ['#ffd27a', '#ffffff'], {}); if (e.type === 'armor') say(x, y - 24, 'Armor!', '#6fe0b8'); break;
          case 'counter': say(x, y - 30, 'Counter!', '#f0c8ff', 64); ring(x, y, 4, 60, 18, '#ffffff', 1, 3); flash(x, y, 90, '#a24bff', 12); jolt(8); punch(0.05); break;
          case 'absorb': ring(x, y, 34, 8, 12, '#22e08c', 1, 3); burst(x, y, 12, ['#e2ffb8', '#22e08c'], { speed: 2.4 }); break;
          case 'splat': ring(x, y - 14, 4, 44, 14, '#ffffff', 1, 3); burst(x, y - 14, 26, ['#ffffff', '#cfd8e8'], { speed: 4 }); jolt(12); punch(0.03); break;
          case 'bounce': ring(x, y, 4, 40, 14, '#ffffff', 0.3, 3); puff(18); jolt(7); break;
          case 'wild': ring(x, y - 16, 4, 64, 18, look.hot, 1, 4); ring(x, y - 16, 4, 44, 24, look.magic, 1, 3); flash(x, y - 16, 80, look.light, 12); say(x, y - 44, 'Wild cancel!', look.hot, 44); ghost(who, x, y, look.light, 22, 0.9); punch(0.03); break;
          case 'super': cut = { kind: who.kind, side: e.player, name: MOVES[e.move].name, life: 64, max: 64 }; flash(x, y - 16, 120, look.magic, 20); ring(x, y - 16, 70, 4, 18, look.hot, 1, 4); jolt(8); break;
          case 'special': said[e.player] = { name: MOVES[e.move].name, life: 60 }; break;
          case 'empty': if (who.kind === 'narendra') say(x, y - 34, 'Out of silk!', '#ffb0a8'); break;
          case 'crumble': burst(x, y, 22, e.thing === 'dung' ? dirt : [by.light, look.light, '#ffffff'], { speed: 3.2, glow: e.thing === 'dung' ? 0 : 1, size: 3 }); break;
          case 'knock': burst(x, y, 14, ['#ffe9a8', '#ffffff'], { dir: e.dir * 2 }); ring(x, y, 3, 24, 10, '#ffe9a8'); jolt(4); break;
          case 'pickup': burst(x, y, 8, dirt, { speed: 1.6, glow: 0 }); break;
          case 'ko': jolt(22); punch(0.1); flash(x, y, 200, '#ffffff', 16); break;
          case 'break': say(x, y - 28, 'Guard broken!', '#ffd27a', 52); ring(x, y, 4, 50, 16, '#ffd27a', 1, 4); burst(x, y, 26, ['#a8f0ff', '#ffffff'], { speed: 5, size: 3 }); break;
          case 'throw': say(x, y - 28, 'Thrown!', '#ffd27a'); break;
        }
        if (e.type === 'fx') effect(e, x, y, look, s);
        if (e.type === 'hit' && !e.damage) burst(x, y - 14, 18, ['#ff6b4a'], {});
        if (e.damage && e.type !== 'armor') {
          white[e.player] = e.multi ? 2 : 4;
          const way = e.move && MOVES[e.move].push; // which way a basic attack sends them
          const size = e.hard ? 26 : e.multi ? 11 : 16;
          sparks.push({ x: x + rnd(-3, 3), y: y + rnd(-3, 3), life: e.hard ? 10 : 7, size, turn: rnd(0, 1), color: by.hot });
          burst(x, y, e.hard ? 26 : e.multi ? 6 : 12, ['#ffffff', by.hot, by.magic], { speed: e.hard ? 6 : 3.6, dir: e.dir * 1.6, life: 18 });
          if (e.hard) { ring(x, y, 4, 34, 12, by.hot, 1, 3); line(x, y, way ? Math.atan2(-way[1], way[0] * e.dir) : rnd(-0.5, 0.5), 90, 9, '#ffffff', 4); punch(0.018); }
          if (way && way[1] < 0) { say(x, y - 26, 'Spike!', by.hot, 48); for (const d of [-9, 0, 9]) line(x + d, y + 14, Math.PI / 2, 70, 12, d ? by.magic : '#ffffff', 5); jolt(12); }
          flash(x, y, size * 2.6, by.magic, 7);
          jolt(e.hard ? 9 : e.multi ? 2 : 4);
          if (e.combo > 1) combo[1 - e.player] = { n: e.combo, life: 80, pop: 6 };
        }
      }
    }
    function effect(e, x, y, look, s) {
      const me = s.players[e.player], feet = y + FIGHTERS[me.kind].h / 2;
      switch (e.fx) {
        case 'smoke':
          burst(x, y, 26, ['#2a1846', '#4a2a78', '#7a32d0'], { speed: 2.6, glow: 0, size: 5, grav: -0.03, life: 30, drag: 0.88 });
          burst(x, y, 14, [look.hot, look.magic], { speed: 3.4, life: 18 }); ring(x, y, 4, 30, 12, look.light); break;
        case 'dash': line(x + e.dir * 60, y + 2, 0, 190, 14, look.magic, 9); line(x + e.dir * 60, y + 2, 0, 170, 9, '#ffffff', 3); ring(x, y, 4, 26, 10, look.hot, 1.6); jolt(3); break;
        case 'slash': {
          const a = e.big ? -0.7 * e.dir : (e.n * 1.7) % 3.1;
          line(x, y, a, e.big ? 170 : 110, e.big ? 16 : 12, look.magic, e.big ? 14 : 8); line(x, y, a, e.big ? 150 : 95, e.big ? 11 : 8, '#ffffff', e.big ? 5 : 3);
          burst(x, y, e.big ? 20 : 8, ['#ffffff', look.hot, look.magic], { speed: 5, angle: a, spread: 0.5 });
          if (e.shadow) for (const d of [-1, 1]) ghosts.push({ kind: me.kind, face: d, x: x + Math.cos(a) * 46 * d, y: y + 16 + Math.sin(a) * 40 * d, color: look.magic, life: 12, max: 12, strength: 0.7, pose: { rot: 0.4 * d, sx: 1.25, sy: 0.8, up: 0 } });
          jolt(e.big ? 8 : 3); break;
        }
        case 'dust': ring(x, feet, 4, 40, 14, look.hot, 0.3, 3); burst(x, feet, 16, ['#e8f6c8', '#cfe0b0'], { speed: 3, glow: 0, angle: -Math.PI / 2, spread: 3 }); break;
        case 'stance': ring(x, y, 40, 10, 14, look.hot); ring(x, feet, 4, 34, 22, look.light, 0.3); break;
        case 'crater': crater(x, me.ground === 2 || me.ground === 3 ? me.y / ONE : MAP.ground, look, e.big); break;
        case 'cast': burst(x + e.dir * 16, y, e.big ? 26 : 10, [look.hot, look.magic], { speed: e.big ? 6 : 3, angle: e.dir > 0 ? 0 : Math.PI, spread: 1.2 }); ring(x + e.dir * 16, y, 3, e.big ? 34 : 15, 10, look.light); if (e.big) jolt(9); break;
        case 'feathers': burst(x, y, 24, ['#d8f2ff', '#7cb8ff', '#dba066'], { speed: 3.4, size: 3, grav: 0.03, life: 34 }); ring(x, y, 34, 3, 12, look.hot); ring(x, y, 3, 34, 16, look.magic); break;
        case 'grow': burst(x, feet - 6, 18, dirt, { speed: 3, glow: 0, size: 3 }); ring(x, feet - 8, 26, 8, 10, look.hot); jolt(3); break;
        case 'kick': ring(x + e.dir * 18, y, 4, 40, 12, look.hot, 1.4, 3); line(x + e.dir * 50, y, 0, 120, 9, '#ffffff', 5); jolt(e.big ? 16 : 8); break;
        case 'geyser': for (let k = 0; k < 6; k++) line(x + e.dir * rnd(4, 26), y - 18, -Math.PI / 2 + rnd(-0.12, 0.12), rnd(70, 130), rnd(9, 16), pick([look.hot, look.magic, '#ffffff']), rnd(3, 7)); crater(x + e.dir * 12, feet, look); break;
        case 'rock': burst(x, MAP.ground, 9, dirt, { speed: 4, angle: -Math.PI / 2, spread: 1.4, grav: 0.24, glow: 0, size: 3, life: 28 }); burst(x, y, 6, [look.hot, look.magic], { speed: 4, angle: -Math.PI / 2, spread: 1 }); jolt(4); break;
        case 'shock': ring(x, y, 6, 74, 18, look.hot, 1, 5); ring(x, y, 6, 58, 24, look.magic, 1, 4); flash(x, y, 130, look.magic, 14); burst(x, y, 34, [look.hot, look.magic, '#ffffff'], { speed: 7 }); jolt(6 + e.size / 14); punch(0.04); break;
        case 'thread': line(x, y - 80, -Math.PI / 2, 170, 14, '#ffffff', 2); burst(x, y, 10, ['#ffffff'], { speed: 2.4 }); break;
        case 'charged': ring(x, y, 36, 6, 12, look.hot, 1, 3); flash(x, y, 60, look.magic, 10); break;
        case 'rumble': jolt(6); burst(x, MAP.ground, 6, dirt, { speed: 5, angle: -Math.PI / 2, spread: 2, grav: 0.24, glow: 0, size: 3, life: 30 }); break;
      }
    }

    // ---- Things that move on their own, once per step ----
    function tick(s) {
      frame++;
      const age = (list) => list.filter((q) => --q.life > 0);
      words = words.filter((w) => { w.y -= 0.35; return --w.life > 0; });
      // Slashes move with whoever made them.
      for (const a of [...arcs, ...stabs]) { a.x += (a.p.x - a.px) / ONE; a.y += (a.p.y - a.py) / ONE; a.px = a.p.x; a.py = a.p.y; }
      sparks = age(sparks); rings = age(rings); arcs = age(arcs); stabs = age(stabs); lines = age(lines); flashes = age(flashes); cracks = age(cracks); ghosts = age(ghosts);
      if (bits.length > 900) bits.splice(0, bits.length - 900);
      bits = bits.filter((b) => { b.x += b.vx; b.y += b.vy; b.vy += b.grav; b.vx *= b.drag; b.vy *= b.drag; return --b.life > 0; });
      combo = combo.map((c) => { if (c && c.pop) c.pop--; return c && --c.life > 0 ? c : null; });
      said = said.map((c) => (c && --c.life > 0 ? c : null));
      white = white.map((v) => Math.max(0, v - 1));
      if (shake) shake = shake > 1 ? shake * 0.86 : 0;
      cam.punch *= 0.86;
      if (cut && --cut.life <= 0) cut = null;
      shown = shown.map((v, i) => { const h = healthOf(s.players[i]); return v < h ? h : s.players[i].stun ? v : Math.max(h, v - 0.012); });

      // Supers turn the lights down.
      const star = s.players.find((p) => p.move && MOVES[p.move].isSuper), sky = s.things.find((o) => o.type === 'night'), ball = s.things.find((o) => o.type === 'world');
      if (star) night = LOOK[star.kind].night; else if (sky) night = LOOK.evenfall.night;
      const want = sky ? 0.78 : star ? 0.7 : ball ? 0.45 : 0;
      dark += (want - dark) * 0.12;
      const tz = star ? 1.1 : 1, tx = star ? (s.players[0].x + s.players[1].x) / 2 / ONE : W / 2, ty = star ? star.y / ONE - 30 : H / 2;
      cam.z += (tz - cam.z) * 0.1; cam.x += (tx - cam.x) * 0.1; cam.y += (ty - cam.y) * 0.1;

      s.players.forEach((p) => follow(p, s));
      for (const o of s.things) trail(o, s);
    }
    // Each fighter's ongoing effects
    function follow(p, s) {
      const x = p.x / ONE, y = p.y / ONE, f = FIGHTERS[p.kind], c = LOOK[p.kind], m = p.move ? MOVES[p.move] : null, mid = y - f.h / 2;
      const speed = Math.hypot(p.vx, p.vy) / ONE;
      if (p.roll && s.frame % 2 === 0) ghost(p, x, y, c.light, 11, 0.5);
      if (p.energy >= ENERGY && s.frame % 5 === 0) bits.push({ x: x + rnd(-14, 14), y: y - rnd(0, 8), vx: 0, vy: -rnd(0.6, 1.4), life: 26, color: pick([c.hot, c.magic]), grav: 0, drag: 1, glow: 1, size: 2 });
      if (p.stun && p.launched && speed > 3 && s.frame % 2 === 0) burst(x, mid, 2, ['#ffffff', '#cfe0ff'], { speed: 0.6, life: 14, glow: 0 });
      if (!m) return;
      if (!m.special) {
        const t = timing(p.kind, moveOf(p.kind, p.move)), look = LOOKS[m.id];
        if (p.time === t.start) swing(p, p.move, c);
        if ((look.big || look.turns || m.id === 'side') && p.time >= t.start - 2 && p.time < t.start + t.on + 3 && s.frame % 2) ghost(p, x, y, c.magic, look.big ? 12 : 8, look.big ? 0.55 : 0.4, true);
        return;
      }
      if (p.hidden) return;
      if (speed > 6 && s.frame % 2) ghost(p, x, y, c.magic, 12, 0.42);
      switch (m.id) {
        case 'cyclone':
          if (p.time > 5 && p.time < 31) {
            rings.push({ x, y: mid + rnd(-18, 18), from: 14, to: 36, life: 10, max: 10, color: pick([c.hot, c.magic, '#9be86a']), flat: 0.28, w: 3 });
            burst(x + rnd(-24, 24), y + rnd(-34, 0), 2, ['#9be86a', '#4fae4a', c.hot], { speed: 2, size: 3, life: 20 });
            if (s.frame % 3 === 0) ghost(p, x, y, c.magic, 12, 0.6);
          } break;
        case 'meteor': case 'crash': if (!p.stage && p.time > 8) { burst(x, mid - 10, 6, m.id === 'meteor' ? ['#ffffff', c.hot, c.magic, '#ff8a3a'] : ['#e2ffb8', c.magic, '#c98a34'], { speed: 2.4, angle: -Math.PI / 2, spread: 1.1, grav: -0.05, size: 4, life: 20 }); } break;
        case 'still': if (p.time < 26 && p.time % 6 === 0) ring(x, mid, 30, 14, 12, c.light); break;
        case 'moon': case 'feathers': case 'rune': case 'nightfall': if (s.frame % 2) burst(x, mid, 2, [c.hot, c.magic, '#dba066'], { speed: 1.8, life: 22, grav: 0.02 }); break;
        case 'ball': if (p.charge > 8 && s.frame % 3 === 0) burst(x - p.face * 14, y - 4, 3, dirt.concat(c.magic), { speed: 2.4, glow: 0, angle: -Math.PI / 2, spread: 2 }); break;
        case 'roller': if (p.time > 7 && p.time < 48) { burst(x, y, 4, dirt, { speed: 3.4, angle: p.face > 0 ? -2.4 : -0.7, spread: 0.9, glow: 0, grav: 0.2, size: 3 }); burst(x, y - 3, 2, [c.hot, c.magic], { speed: 3 }); jolt(2); } break;
        case 'lift': case 'drill':
          rings.push({ x: x + rnd(-3, 3), y: mid + rnd(-10, 14), from: 20, to: 8, life: 9, max: 9, color: pick(['#ffffff', c.hot, c.magic]), flat: 0.4, w: 3 });
          burst(x, mid, 2, ['#ffffff', c.hot, c.magic], { speed: 3.4, life: 14 }); break;
        case 'ballista': if (p.charge > 8 && s.frame % 2) { const a = rnd(0, TAU), r = 26; bits.push({ x: x + p.face * 10 + Math.cos(a) * r, y: mid + Math.sin(a) * r, vx: -Math.cos(a) * 1.7, vy: -Math.sin(a) * 1.7, life: 14, color: c.hot, grav: 0, drag: 1, glow: 1, size: 2 }); } break;
        case 'royal':
          if (p.time < 27) for (let k = 0; k < 3; k++) { const a = rnd(0, TAU), r = rnd(40, 70); bits.push({ x: x + p.face * 14 + Math.cos(a) * r, y: mid + Math.sin(a) * r, vx: -Math.cos(a) * r / 16, vy: -Math.sin(a) * r / 16, life: 15, color: pick([c.hot, c.magic, '#ffffff']), grav: 0, drag: 1, glow: 1, size: 3 }); }
          else if (p.time < 61) { jolt(7); for (let k = 0; k < 6; k++) bits.push({ x: x + p.face * rnd(14, 420), y: mid + rnd(-18, 18), vx: p.face * rnd(4, 10), vy: rnd(-1, 1), life: 16, color: pick([c.hot, c.magic, '#ffffff']), grav: 0, drag: 0.98, glow: 1, size: 3 }); }
          break;
        case 'hundred': case 'world': if (p.time < 24) burst(x, y, 3, [c.hot, c.magic], { speed: 4, angle: -Math.PI / 2, spread: 1, grav: -0.05 }); break;
      }
    }
    function trail(o, s) {
      const x = o.x / ONE, y = o.y / ONE, c = LOOK[s.players[o.maker].kind];
      const dots = (n, colors, more) => burst(x, y, n, colors, Object.assign({ speed: 1, life: 18, grav: 0.01, dir: 0 }, more));
      switch (o.type) {
        case 'boom': if (o.age === 1) explosion(o); break;
        case 'clone': {
          if (s.frame % 5 === 0) dots(1, ['#4a2a78', c.magic], { speed: 0.8, grav: -0.04 });
          if (!o.act) break;
          const kind = s.players[o.owner].kind;
          if (o.time === timing(kind, moveOf(kind, o.act)).start) swing({ kind, face: o.face, x: o.x, y: o.y + o.h * ONE, move: o.act }, o.act, c);
          break;
        }
        case 'kunai': if (!o.stuck) dots(1, [c.light], { life: 10 }); else if (o.age % 10 === 0) dots(2, ['#ff8a3a'], {}); break;
        case 'moon': dots(3, [c.hot, c.magic, '#ffffff'], { life: 26 }); if (o.age % 8 === 0) ring(x, y, 4, 15, 14, c.magic); break;
        case 'feather': if (Math.abs(o.vx) + Math.abs(o.vy) > 5 * ONE) { dots(2, [c.hot, c.magic], { speed: 0.4, life: 14 }); } break;
        case 'tornado': for (let k = 0; k < 2; k++) bits.push({ x: x + rnd(-16, 16), y: y + rnd(-40, 42), vx: rnd(-2, 2), vy: -rnd(1.4, 3.4), life: 20, color: pick(['#d8f2ff', '#7cb8ff', '#dba066']), grav: 0, drag: 1, glow: 1, size: 2 }); break;
        case 'rune': if (o.age === 30) { ring(x, y, 24, 8, 12, c.hot); } if (s.frame % 14 === 0) dots(1, [c.light], { grav: -0.04 }); break;
        case 'beam': if (o.age === 17) { jolt(8); flash(x, MAP.ground, 80, c.magic, 12); ring(x, MAP.ground, 4, 46, 16, c.hot, 0.3, 3); } if (o.age >= 17 && o.age < 26) { burst(x, MAP.ground - 2, 6, ['#ffffff', c.hot, c.magic], { speed: 5, angle: -Math.PI / 2, spread: 2.4 }); } break;
        case 'dung': if (o.hot && o.size === BALL_MAX) dots(4, ['#ffe08a', '#ff8a3a', '#e2ffb8', '#22e08c'], { size: 4, speed: 1.6, grav: -0.06 }); else if (o.hot) dots(1, dirt, { glow: 0 }); break;
        case 'spear': dots(4, ['#ffffff', c.hot, c.magic], { life: 22 }); if (o.age % 3 === 0) ring(x, y, 3, 18, 12, c.hot, 2.2); break;
        case 'bolt': dots(1, [c.hot, c.magic], { life: 12, speed: 0.5 }); break;
        case 'world': dots(5, dirt.concat('#22e08c'), { speed: 5, size: 4, glow: 0, grav: 0.1 }); break;
      }
    }
    // The slash of a basic attack, covering the area it hits. Everyone's looks different:
    // Victor leaves a second trail, Evenfall cuts with three feathers, the beetle's is thick, Narendra stabs with many legs.
    function swing(p, id, c) {
      const look = LOOKS[MOVES[id].id], a = areaOf(p, id), f = FIGHTERS[p.kind], x = p.x / ONE, feet = p.y / ONE, low = moveOf(p.kind, id).flat;
      const rx = Math.abs((p.face > 0 ? a.x1 : a.x0) - x), y = look.tall ? feet - f.h * 0.5 : low ? feet - 5 : (a.y0 + a.y1) / 2, ry = Math.max(8, look.tall ? y - a.y0 : low ? low * 0.75 : (a.y1 - a.y0) / 2);
      const life = look.big ? 15 : 11, w = look.big ? 15 : 9, base = { x, y, face: p.face, life, max: life, color: c.magic, hot: c.hot, p, px: p.x, py: p.y };
      const cut = (size, width, more) => arcs.push(Object.assign({}, base, { rx: rx * size, ry: ry * size, from: look.arc[0], to: look.arc[1], w: width }, more));
      const stab = (angle, len, width, wait) => stabs.push(Object.assign({}, base, { angle, len, w: width, life: life + (wait || 0), wait: wait || 0 }));
      const down = look.stab > 1, reach = down ? a.y1 - y : rx, wide = look.big ? 13 : 8;
      if (look.arc) {
        if (p.kind === 'evenfall') [1, 0.84, 0.68].forEach((k) => cut(k, w * 0.6, { color: k < 0.8 ? '#dba066' : c.magic }));
        else if (p.kind === 'narendra') {
          cut(1, w * 0.6);
          const [from, to] = look.arc, n = look.big ? 5 : 3;
          for (let k = 0; k < n; k++) { const th = from + ((to - from) * (k + 0.7)) / n; stab(th, Math.hypot(Math.cos(th) * rx, Math.sin(th) * ry), look.big ? 6 : 4, k); }
        } else if (p.kind === 'defeater') cut(1, w * 1.5);
        else { cut(1, w); cut(0.8, w * 0.7, { life: life + 4, max: life + 4, color: c.light }); }
      }
      if (look.stab !== undefined) {
        if (p.kind === 'narendra') [-0.16, 0, 0.16].forEach((d, k) => stab(look.stab + d, reach, 5, k));
        else if (p.kind === 'evenfall') [-0.12, 0.12].forEach((d) => stab(look.stab + d, reach, wide * 0.7));
        else stab(look.stab, reach, p.kind === 'defeater' ? wide * 1.4 : wide);
      }
      if (p.ground && (low || look.big)) burst(x + p.face * rx * 0.6, feet, look.big ? 14 : 8, p.kind === 'defeater' ? dirt : ['#e8f6c8', '#cfe0b0'], { speed: look.big ? 3.4 : 2.2, glow: 0, angle: -Math.PI / 2, spread: 2.2, grav: 0.14, life: 20 });
      if (id === M.HEAVY_DOWN) { crater(x, feet, c); jolt(6); }
      if (id === M.HEAVY_SIDE || id === M.AIRHEAVY_SIDE) ring(x + p.face * rx * 0.8, y, 4, 30, 12, c.hot, 2.2, 3);
    }

    // ---- Drawing the fighters ----
    const healthOf = (p) => p.health / FIGHTERS[p.kind].health;
    // How the picture is turned and stretched right now. rot leans forward, up lifts off the ground.
    function pose(p, t) {
      const f = FIGHTERS[p.kind], q = { rot: 0, sx: 1, sy: 1, up: 0, dx: 0, spin: 0 }, vx = p.vx / ONE, vy = p.vy / ONE, run = Math.abs(vx);
      const flap = p.kind === 'evenfall';
      if (p.roll) { q.spin = ((f.rollFrames - p.roll + t) / f.rollFrames) * TAU * p.rollDir * p.face; q.sx = q.sy = 0.86; return q; }
      if (p.stun) {
        if (p.pinned) { q.rot = -0.3 + rnd(-0.06, 0.06); q.dx = rnd(-1, 1); } else if (p.launched) q.spin = -(frame * 0.22) % TAU; else { q.rot = -0.3; q.sx = 0.95; }
        return q;
      }
      const m = p.move ? MOVES[p.move] : null;
      if (m && !m.special) {
        const k = timing(p.kind, moveOf(p.kind, p.move)), look = LOOKS[m.id], still = [0, 0, 0, 1, 1], after = p.time - k.start - k.on;
        const [from, to, u] = p.time < k.start ? [still, look.wind, Math.min(1, (p.time / k.start) * 1.6)] : after < 0 ? [look.hit, look.hit, 1] : [look.hit, still, (after / k.end) ** 2];
        [q.rot, q.dx, q.up, q.sx, q.sy] = from.map((v, n) => v + (to[n] - v) * u);
        if (look.turns) q.spin = look.turns * TAU * Math.max(0, Math.min(1, (p.time - k.start + 2 + t) / (k.on + 2 + k.end * 0.4)));
        if (p.charge) { q.dx += rnd(-1, 1) * Math.min(1, p.charge / CHARGE); }
        return q;
      }
      if (m) {
        const time = p.time;
        switch (m.id) {
          case 'cut': { const st = p.stage ? 3 : 9; if (time < st) { q.sy = 0.82; q.rot = 0.2; } else if (time < st + 6) { q.sx = 1.5; q.sy = 0.72; q.rot = 0.1; } else { q.sy = 0.88; q.rot = 0.14; } break; }
          case 'cyclone': if (time > 4 && time < 32) { q.sx = Math.cos(time * 0.95); q.sy = 1.1; } break;
          case 'still': q.sy = 0.9; q.sx = 1.05; break;
          case 'answer': q.rot = time < 6 ? -0.6 : 0.8; q.sx = 1.15; break;
          case 'meteor': if (!p.stage) { q.rot = time < 9 ? -time * 0.12 : 1.35; q.sy = 1.1; } else { q.sy = 0.6; q.sx = 1.3; } break;
          case 'crash': if (!p.stage) q.up = ballSize(p.ball) * (p.ball ? 1.3 : 0); else { q.sy = 0.75; q.sx = 1.15; } break;
          case 'hundred': q.rot = time < 11 ? -0.2 : 0.4; if (p.stage === 1) { q.rot = 1.3; q.sy = 1.15; } if (p.stage === 2) { q.sy = 0.6; q.sx = 1.3; } break;
          case 'moon': case 'rune': q.up = Math.sin(frame * 0.14) * 2 + 3; q.sx = 0.95 + Math.sin(frame * 0.3) * 0.12; break;
          case 'feathers': q.rot = time < 8 ? -0.4 : 0.4; q.sx = time < 8 ? 0.7 : 1.25; q.up = 3; break;
          case 'gale': q.sx = Math.cos(time * 0.8); q.sy = 1.12; break;
          case 'warp': q.sx = time < 7 ? 1 - time / 8 : time / 20; q.sy = 1.2; break;
          case 'nightfall': q.up = 4; q.sx = 1.2 + Math.sin(frame * 0.4) * 0.08; q.sy = 1.08; break;
          case 'ball': case 'scoop': q.rot = p.stage && time >= 8 ? 0.4 : 0.12; q.dx = p.charge ? rnd(-1, 1) : 0; break;
          case 'roller': if (time > 7 && time < 50) { q.up = ballSize(p.ball) * 1.7; q.rot = 0.16 + Math.sin(frame * 0.8) * 0.1; } break;
          case 'hornrush': q.rot = time < 8 ? -0.2 : 0.42; q.sx = 1.12; break;
          case 'geyser': q.rot = time < 8 ? 0.45 : -0.75; q.sy = 1.12; break;
          case 'quake': q.rot = time < 14 ? -time * 0.03 : 0.4; q.up = time < 14 ? time * 0.7 : 0; q.sy = time >= 14 && time < 24 ? 0.75 : 1; break;
          case 'shell': q.sy = 0.88; q.sx = 0.94; break;
          case 'world': q.sy = time < 22 ? 1 + time * 0.008 : 0.86; q.rot = time < 22 ? -0.15 : 0.3; break;
          case 'ballista': { const a = AIM[p.aim]; q.rot = Math.atan2(a[1], a[0]) * 0.5 - (p.stage && time < 14 ? 0.25 : 0); break; }
          case 'line': q.rot = p.stage === 2 ? 0.8 : 0.2; q.sx = p.stage === 2 ? 1.2 : 1; break;
          case 'lift': q.sx = time > 4 && time < 27 ? Math.cos(time * 0.9) : 1; q.sy = 1.15; break;
          case 'drill': if (!p.stage) { q.rot = 2.5; q.sx = Math.cos(time * 1.2) * 0.9; q.sy = 1.15; } else q.sy = 0.7; break;
          case 'royal': q.dx = time > 26 && time < 61 ? rnd(-1, 1) : 0; q.rot = time > 26 ? -0.15 : 0.1; break;
        }
        return q;
      }
      if (p.block) { q.rot = -0.12; q.sy = 0.95; return q; }
      if (p.lag) { q.sy = 0.84; q.sx = 1.1; return q; }
      if (!p.ground) {
        q.sy = 1 + Math.min(0.14, Math.abs(vy) * 0.022); q.sx = 1 / q.sy; q.rot = clampNum(vx * p.face * 0.05 + vy * 0.02, -0.3, 0.35);
        if (flap) q.sx *= vy < 0 ? 0.82 + Math.sin(frame * 0.9) * 0.22 : 1.08;
        return q;
      }
      if (run > 0.6) { q.rot = 0.1 * Math.min(1, run / 2); q.up = Math.abs(Math.sin(frame * 0.32)) * 2.4; q.sy = 1 + Math.sin(frame * 0.64) * 0.04; if (flap) q.sx = 0.92 + Math.sin(frame * 0.5) * 0.12; return q; }
      q.sy = 1 + Math.sin(frame * 0.09) * 0.025; if (flap) { q.up = 1 + Math.sin(frame * 0.1); q.sx = 0.94 + Math.sin(frame * 0.1) * 0.05; }
      return q;
    }
    const clampNum = (v, a, b) => Math.max(a, Math.min(b, v));
    function sprite(ctx, img, kind, x, y, face, q) {
      const [ax, ay] = LOOK[kind].feet, h = FIGHTERS[kind].h;
      ctx.save();
      ctx.translate(Math.round(x + q.dx * face), Math.round(y - q.up));
      if (q.spin) { ctx.translate(0, -h / 2); ctx.rotate(q.spin * face); ctx.translate(0, h / 2); }
      if (Math.abs(q.rot) > 0.9) { ctx.translate(0, -h / 2); ctx.rotate(q.rot * face); ctx.translate(0, h / 2); } else if (q.rot) ctx.rotate(q.rot * face);
      ctx.scale(face * (Math.abs(q.sx) < 0.08 ? 0.08 : q.sx), q.sy);
      ctx.drawImage(img, -ax, -ay);
      ctx.restore();
    }
    function rock(ctx, x, y, r, turn) {
      const img = art.boulder, k = (r * 2) / 22;
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(turn); ctx.scale(k, k); ctx.drawImage(img, -img.width / 2, -img.height / 2); ctx.restore();
    }
    function fighter(p, i, x, y, t, s) {
      const f = FIGHTERS[p.kind], c = LOOK[p.kind], q = pose(p, t), m = p.move ? MOVES[p.move] : null, mid = y - f.h / 2;
      if (p.hidden) return;
      if (p.kind === 'defeater' && p.ball) {
        const r = ballSize(p.ball), id = m && m.id;
        if (id === 'roller' && p.time > 7 && p.time < 50) rock(g, x, y - r, r, (x / r) * 1);
        else if (id === 'crash' && !p.stage) rock(g, x, y - r, r, frame * 0.2 * p.face);
        else if (id === 'geyser' && p.time < 8) rock(g, x + p.face * 14, y - r, r, 0);
        else if (!p.roll) rock(g, x - p.face * (f.w / 2 + r * 0.45), y - r, r, x / r);
      }
      // A bright edge in the player's color, so you always know who is who
      if (!p.roll || !isSafe(p)) { g.globalAlpha = 0.9; const e = tinted(p.kind, i ? '#ffd27a' : '#ffffff'); if (p.energy >= ENERGY) for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1]]) sprite(g, e, p.kind, x + dx, y + dy, p.face, q); g.globalAlpha = 1; }
      sprite(g, art[p.kind], p.kind, x, y, p.face, q);
      if (white[i]) sprite(g, tinted(p.kind, '#ffffff'), p.kind, x, y, p.face, q);
      const shine = (color, a) => { lit.globalAlpha = a; sprite(lit, tinted(p.kind, color), p.kind, x, y, p.face, q); lit.globalAlpha = 1; };
      if (isSafe(p)) shine(c.light, 0.45);
      else if (p.mercy % 6 > 2) shine('#ffffff', 0.35);
      if (m && p.charge && !m.special) shine(isCharged(p) ? '#ffd27a' : c.magic, 0.2 + 0.4 * Math.min(1, p.charge / CHARGE));
      if (m && within(m.armor, p.time) && !p.stage) shine('#22e08c', 0.2 + 0.08 * Math.sin(frame));
      if (m && m.isSuper && p.time < 26) shine(c.hot, 0.3 + 0.3 * Math.sin(frame * 0.8));

      if (p.block) {
        // One piece of shield for each heavy it can still take
        const sx = x + p.face * (f.w / 2 + 6), color = p.lag ? '#ffffff' : p.guard === 1 ? '#ff8a5a' : '#6fd0ff';
        for (let k = 0; k < p.guard; k++) {
          const top = y - f.h - 3 + ((f.h + 6) / GUARD) * (GUARD - 1 - k), hh = (f.h + 6) / GUARD - 2, d = p.face * 4;
          poly(lit, [[sx, top], [sx + d, top + 1], [sx + d, top + hh - 1], [sx, top + hh], [sx - d * 0.6, top + hh / 2]], color, 0.85);
        }
      }
      if (!m || !m.special) return;
      if (m.id === 'shell') {
        const on = within(m.absorb, p.time), r = 25 + Math.sin(frame * 0.5), pts = hexagon(x, mid, r, 0.52);
        if (on) { poly(lit, pts, '#0f6b58', 0.5 + Math.min(0.4, p.stored / 300)); outline(lit, pts, '#e2ffb8', 2); outline(lit, hexagon(x, mid, r * 0.62, 0), '#22e08c', 1); }
      }
      if (m.id === 'still' && within(m.counter, p.time)) { outline(lit, hexagon(x, mid, 26, frame * 0.05), c.light, 1); lit.globalAlpha = 0.5; lit.fillStyle = c.hot; lit.fillRect(Math.round(x) - 22, Math.round(mid), 44, 1); lit.globalAlpha = 1; }
      if (m.id === 'ballista' && !p.stage && p.charge > 6) {
        const [ax, ay] = AIM[p.aim], big = p.charge >= 30;
        for (let k = 16; k < 300; k += big ? 5 : 9) { lit.fillStyle = big ? c.hot : c.magic; lit.globalAlpha = Math.max(0, 1 - k / 300); lit.fillRect(Math.round(x + p.face * ax / 256 * k), Math.round(mid - 3 + ay / 256 * k), 3, 1); }
        lit.globalAlpha = 1;
      }
      if (m.id === 'line' && p.stage < 3) {
        const h = s.things.find((o) => o.type === 'hook' && o.maker === i), foe = s.players[1 - i];
        const to = p.stage === 1 ? [foe.x / ONE, foe.y / ONE - 14] : p.stage === 2 ? [p.tx / ONE, p.ty / ONE] : h ? [h.x / ONE, h.y / ONE] : null;
        if (to) strand(x + p.face * 8, mid, to[0], to[1], '#ffffff', 2);
      }
      if (m.id === 'lift' && p.time > 4 && p.time < 26) strand(x, mid - 10, x + p.face * 10, 0, '#ffffff', 1);
      if (m.id === 'royal') {
        const from = x + p.face * 16, dir = p.face, end = dir > 0 ? W : 0;
        if (p.time < 27) { lit.fillStyle = c.magic; lit.globalAlpha = 0.6; lit.fillRect(Math.min(from, end), Math.round(mid), Math.abs(end - from), 1); lit.globalAlpha = 1; ball2(from, mid, p.time * 0.5, c.hot); } else if (p.time < 64) {
          const w = p.time < 57 ? 13 + Math.sin(frame * 1.7) * 3 : Math.max(1, 26 - (p.time - 57) * 4), X = Math.min(from, end), L = Math.abs(end - from);
          for (const [k, color, a] of [[1.5, c.dark, 0.9], [1.15, c.magic, 0.9], [0.62, c.hot, 1], [0.28, '#ffffff', 1]]) { lit.globalAlpha = a; lit.fillStyle = color; lit.fillRect(X, Math.round(mid - w * k), L, Math.round(w * k * 2)); }
          lit.globalAlpha = 1; ball2(from, mid, w * 1.7, c.hot); ball2(from, mid, w * 1.1, '#ffffff');
        }
      }
    }
    // ---- Shapes ----
    function poly(ctx, pts, color, a) { const was = ctx.globalAlpha; ctx.globalAlpha = was * (a === undefined ? 1 : a); ctx.fillStyle = color; ctx.beginPath(); pts.forEach(([u, v], k) => (k ? ctx.lineTo(u, v) : ctx.moveTo(u, v))); ctx.closePath(); ctx.fill(); ctx.globalAlpha = was; }
    function outline(ctx, pts, color, w) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([u, v], k) => (k ? ctx.lineTo(u, v) : ctx.moveTo(u, v))); ctx.closePath(); ctx.stroke(); }
    const hexagon = (x, y, r, a) => Array.from({ length: 6 }, (_, k) => [x + Math.cos(a + (k * TAU) / 6) * r, y + Math.sin(a + (k * TAU) / 6) * r]);
    const ngon = (x, y, r, n, a) => Array.from({ length: n }, (_, k) => [x + Math.cos(a + (k * TAU) / n) * r, y + Math.sin(a + (k * TAU) / n) * r]);
    const ball2 = (x, y, r, color) => poly(lit, ngon(x, y, r, 10, 0), color);
    function strand(x0, y0, x1, y1, color, w) {
      lit.strokeStyle = color; lit.lineWidth = w; lit.beginPath(); lit.moveTo(x0, y0);
      const n = 7; for (let k = 1; k <= n; k++) lit.lineTo(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n + (k < n ? Math.sin(frame * 0.9 + k * 2) * 1.6 : 0));
      lit.stroke();
    }
    function crescent(a) {
      const k = 1 - a.life / a.max, grow = Math.min(1, k * 2.8), fade = 1 - Math.max(0, (k - 0.35) / 0.65), n = 12;
      const tail = a.from + (a.to - a.from) * Math.max(0, (k - 0.3) * 1.2), head = a.from + (a.to - a.from) * grow;
      const edge = (shrink) => {
        const outer = [], inner = [];
        for (let j = 0; j <= n; j++) {
          const u = j / n, th = tail + (head - tail) * u, w = a.w * Math.sin(Math.min(1, u * 1.15) * Math.PI) * fade * shrink;
          outer.push([a.x + a.face * Math.cos(th) * a.rx, a.y + Math.sin(th) * a.ry]);
          inner.unshift([a.x + a.face * Math.cos(th) * Math.max(2, a.rx - w), a.y + Math.sin(th) * Math.max(2, a.ry - w * 0.7)]);
        }
        return outer.concat(inner);
      };
      poly(g, edge(1.25), a.color, 0.92 * fade); poly(g, edge(0.62), a.hot, fade); poly(g, edge(0.28), '#ffffff', fade); poly(lit, edge(1), a.color, 0.42 * fade);
    }
    // A jab: a thin blade that shoots out, then pulls away from its start.
    function drawStab(a) {
      if (a.life > a.max) return;
      const k = 1 - a.life / a.max, tip = a.len * Math.min(1, 0.45 + k * 2.6), tail = a.len * Math.max(0, (k - 0.3) * 1.2), fade = 1 - Math.max(0, (k - 0.4) / 0.6);
      const cx = Math.cos(a.angle) * a.face, cy = Math.sin(a.angle), at = (d, off) => [a.x + cx * d - cy * off, a.y + cy * d + cx * off];
      const blade = (w) => [at(tail, 0), at(tail + (tip - tail) * 0.62, w / 2), at(tip, 0), at(tail + (tip - tail) * 0.62, -w / 2)];
      poly(g, blade(a.w * 1.35), a.color, 0.92 * fade); poly(g, blade(a.w * 0.7), a.hot, fade); poly(g, blade(a.w * 0.3), '#ffffff', fade); poly(lit, blade(a.w), a.color, 0.42 * fade);
    }
    function thing(o, x, y, s) {
      const X = Math.round(x), Y = Math.round(y), me = s.players[o.maker], c = LOOK[me.kind], left = o.life - o.age;
      switch (o.type) {
        case 'clone': {
          const q = pose({ kind: me.kind, face: o.face, vx: 0, vy: 0, ground: 1, move: o.act, time: o.time, roll: 0, stun: 0, lag: 0, block: 0, charge: 0 }, 0), a = left < 90 && frame % 8 < 4 ? 0.35 : 0.9;
          g.globalAlpha = a; sprite(g, tinted(me.kind, '#2a1050'), me.kind, x, y + o.h, o.face, q); g.globalAlpha = 1;
          lit.globalAlpha = 0.3 + 0.12 * Math.sin(frame * 0.2); sprite(lit, tinted(me.kind, c.magic), me.kind, x, y + o.h, o.face, q); lit.globalAlpha = 1; break;
        }
        case 'log': g.save(); g.translate(X, Y); g.rotate(o.age * 0.08); g.fillStyle = '#12132a'; g.fillRect(-7, -15, 14, 30); g.fillStyle = '#7fae4a'; g.fillRect(-6, -14, 12, 28); g.fillStyle = '#b6dc72'; g.fillRect(-6, -14, 4, 28); g.fillStyle = '#4c7a34'; for (const v of [-6, 4]) g.fillRect(-6, v, 12, 2); g.restore(); break;
        case 'kunai': {
          const a = o.stuck ? 0.9 : Math.atan2(o.vy, o.vx), hot = o.stuck && frame % (left < 40 ? 6 : 14) < (left < 40 ? 3 : 5);
          g.save(); g.translate(X, Y); g.rotate(a); poly(g, [[-9, -2], [2, -4], [10, 0], [2, 4], [-9, 2]], '#12132a'); poly(g, [[-2, -2.5], [8, 0], [-2, 2.5]], '#dfe8ff'); g.fillStyle = '#ffe9a8'; g.fillRect(-8, -3, 5, 7); g.fillStyle = '#c23a2a'; g.fillRect(-7, -1, 3, 3); g.restore();
          if (hot) { lit.fillStyle = '#ff6a2a'; lit.fillRect(X - 4, Y - 4, 8, 8); } break;
        }
        case 'moon':
          ball2(x, y, 11 + Math.sin(frame * 0.5), c.magic); ball2(x, y, 8, c.hot);
          poly(g, ngon(x, y, 8, 10, 0), '#d8f2ff'); poly(g, ngon(x + 3, y - 2, 6, 9, 0), '#3f8cff'); outline(lit, ngon(x, y, 15, 4, frame * 0.12), c.light, 1); if (o.steer) outline(lit, ngon(x, y, 19, 4, -frame * 0.09), c.hot, 1); break;
        case 'feather': {
          const foe = s.players[1 - o.maker], still = Math.abs(o.vx) + Math.abs(o.vy) < ONE, a = still ? Math.atan2(foe.y - 14 * ONE - o.y, foe.x - o.x) : Math.atan2(o.vy, o.vx);
          const at = (u, v) => [x + Math.cos(a) * u - Math.sin(a) * v, y + Math.sin(a) * u + Math.cos(a) * v];
          poly(g, [at(-9, 0), at(-2, -4), at(10, 0), at(-2, 4)], '#162e78'); poly(lit, [at(-8, 0), at(-1, -3), at(10, 0), at(-1, 3)], still ? c.light : c.hot); poly(lit, [at(-7, 0), at(8, -0.8), at(8, 0.8)], '#ffffff'); break;
        }
        case 'tornado': {
          const grow = Math.min(1, o.age / 10) * Math.min(1, left / 14);
          for (let k = 0; k < 9; k++) {
            const u = k / 8, r = (6 + u * 16) * grow, yy = y + 42 - u * 84, off = Math.sin(frame * 0.35 + k * 0.8) * 4;
            lit.globalAlpha = 0.85 - u * 0.3; lit.strokeStyle = k % 3 === frame % 3 ? '#ffffff' : k % 2 ? c.light : c.magic; lit.lineWidth = 3;
            lit.beginPath(); lit.ellipse(x + off, yy, r, r * 0.3, 0, frame * 0.5 + k, frame * 0.5 + k + 4.2); lit.stroke();
          }
          lit.globalAlpha = 1; break;
        }
        case 'rune': {
          const on = o.age >= 30, r = on ? 11 : (11 * o.age) / 30, col = on ? c.light : c.dark;
          outline(lit, ngon(x, y, r, 4, frame * 0.04), col, 2); outline(lit, ngon(x, y, r, 4, -frame * 0.04), col, 1);
          if (on) { ball2(x, y, 3 + Math.sin(frame * 0.15), c.hot); lit.fillStyle = c.light; lit.fillRect(X, Y - 6, 1, 12); lit.fillRect(X - 6, Y, 12, 1); } break;
        }
        case 'night': {
          const a = Math.min(1, o.age / 16) * Math.min(1, left / 20); lit.globalAlpha = a;
          ball2(x, y, 40, '#1c3f90'); ball2(x, y, 34, '#8fc4ff'); ball2(x, y, 31, '#e8f6ff'); lit.globalAlpha = a * 0.5;
          for (const [u, v, r] of [[-10, -8, 6], [8, 6, 8], [12, -14, 4]]) poly(g, ngon(x + u, y + v, r, 8, 0), '#7a9cd8');
          lit.globalAlpha = a; outline(lit, ngon(x, y, 48, 8, frame * 0.02), c.light, 1); outline(lit, ngon(x, y, 54, 4, -frame * 0.03), c.magic, 1); lit.globalAlpha = 1; break;
        }
        case 'beam': {
          const w = o.age < 17 ? 1 : Math.max(0, 11 - Math.max(0, o.age - 22) * 1.6);
          if (o.age < 17) { lit.globalAlpha = 0.35 + 0.4 * (frame % 2); lit.fillStyle = c.light; lit.fillRect(X, 30, 1, MAP.ground - 30); outline(lit, [[x - 14, MAP.ground - 1], [x, MAP.ground - 5], [x + 14, MAP.ground - 1], [x, MAP.ground + 3]], c.light, 1); lit.globalAlpha = 1; } else for (const [k, col] of [[1.5, '#1c3f90'], [1, c.magic], [0.66, c.hot], [0.35, '#ffffff']]) { lit.fillStyle = col; lit.fillRect(Math.round(x - w * k), 0, Math.round(w * k * 2), MAP.ground); }
          break;
        }
        case 'dung': rock(g, x, y, o.w, x / o.w); if (o.hot) { lit.globalAlpha = o.size === BALL_MAX ? 0.45 : 0.2; ball2(x, y, o.w + 1, o.size === BALL_MAX ? '#ff7a2a' : '#0f6b58'); lit.globalAlpha = 1; } break;
        case 'world': rock(g, x, y, o.w, x / o.w); outline(lit, ngon(x, y, o.w + 2, 12, x / o.w), c.magic, 2); lit.globalAlpha = 0.18; ball2(x, y, o.w, c.magic); lit.globalAlpha = 1; break;
        case 'pillar': {
          if (o.h < 1) break;
          const base = (o.base || o.y) / ONE, top = base - o.h * 2, lean = o.side * 6;
          poly(g, [[x - 12, base + 1], [x - 7 + lean * 0.5, top + o.h], [x + lean, top - 2], [x + 8 + lean * 0.4, top + o.h * 0.8], [x + 12, base + 1]], '#0c1024');
          poly(g, [[x - 10, base], [x - 5 + lean * 0.5, top + o.h], [x + lean, top + 2], [x + 1, base]], '#8a5a3c'); poly(g, [[x + 1, base], [x + lean, top + 2], [x + 6 + lean * 0.4, top + o.h * 0.9], [x + 10, base]], '#4c2d2c');
          lit.strokeStyle = c.magic; lit.lineWidth = 1; lit.beginPath(); lit.moveTo(x - 3, base); lit.lineTo(x + 2, base - o.h * 0.6); lit.lineTo(x - 1 + lean * 0.5, base - o.h * 1.1); lit.lineTo(x + lean, top + 5); lit.stroke(); break;
        }
        case 'shock': { const r = 10 + o.age * 6; outline(lit, hexagon(x, y, r, 0.52), c.hot, 3); outline(lit, hexagon(x, y, r * 0.75, 0), c.magic, 2); break; }
        case 'bolt': case 'spear': {
          const a = Math.atan2(o.vy, o.vx), n = o.type === 'spear' ? 2 : o.small ? 0.8 : 1, at = (u, v) => [x + (Math.cos(a) * u - Math.sin(a) * v) * n, y + (Math.sin(a) * u + Math.cos(a) * v) * n];
          poly(g, [at(-10, -2), at(6, -2), at(6, 2), at(-10, 2)], '#4a1030'); poly(lit, [at(-22, 0), at(4, -2), at(4, 2)], c.magic); poly(lit, [at(-12, 0), at(4, -1), at(4, 1)], c.hot); poly(g, [at(4, -4), at(12, 0), at(4, 4)], '#ffffff'); poly(lit, [at(4, -4), at(12, 0), at(4, 4)], c.hot, 0.6); break;
        }
        case 'hook': poly(lit, ngon(x, y, 5, 5, frame * 0.4), '#ffffff'); break;
        case 'web': {
          const { w, h } = o, a = left < 90 && o.age % 10 < 5 ? 0.35 : 1, grow = Math.min(1, o.age / 7), sway = Math.sin(frame * 0.08) * 1.5 + (o.held ? rnd(-1.5, 1.5) : 0);
          const rim = [[-w - 3, -h * 0.75], [0, -h - 3], [w + 3, -h * 0.75], [w + 1, 0], [w + 3, h * 0.75], [0, h], [-w - 3, h * 0.75], [-w - 1, 0]].map(([u, v]) => [u * grow, v * grow]);
          lit.globalAlpha = a * 0.8; for (const k of [1, 0.72, 0.46, 0.22]) outline(lit, rim.map(([u, v]) => [x + u * k + sway * (1 - k), y + v * k]), k === 1 ? '#ffffff' : '#ffd8d0', 1);
          lit.beginPath(); for (const [u, v] of rim) { lit.moveTo(x + sway, y); lit.lineTo(x + u, y + v); } lit.strokeStyle = o.held ? c.magic : '#ffffff'; lit.stroke(); lit.globalAlpha = 1; break;
        }
        case 'nest': {
          const soon = o.age % 64, d = o.face, blink = left < 90 && frame % 8 < 4;
          if (blink) break;
          poly(g, [[x - 10, y + 9], [x - 3, y], [x + 3, y], [x + 10, y + 9]], '#0c1024'); poly(g, [[x - 8, y + 8], [x - 2, y + 1], [x + 2, y + 1], [x + 8, y + 8]], '#b87838');
          g.save(); g.translate(X, Y - 3); g.scale(d, 1); g.fillStyle = '#0c1024'; g.fillRect(-10, -3, 22, 6); g.fillStyle = '#6e3a28'; g.fillRect(-9, -2, 20, 4); poly(g, [[4, -10], [8, -6], [8, 6], [4, 10], [5, 0]], '#ffcf6a'); g.restore();
          lit.globalAlpha = soon > 28 && soon < 48 ? (soon - 28) / 20 : 0.15; ball2(x + d * 10, y - 3, 4, c.hot); lit.globalAlpha = 1; break;
        }
      }
    }

    // ---- One picture ----
    function draw(prev, s, t) {
      const mix = (a, b) => (a + (b - a) * t) / ONE;
      for (const ctx of [g, lit]) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H); }
      for (const c of cracks) { lit.strokeStyle = c.color; lit.globalAlpha = Math.min(1, c.life / 40) * 0.9; lit.lineWidth = 1; lit.beginPath(); for (const r of c.rays) { r.forEach(([u, v], k) => (k ? lit.lineTo(c.x + u, c.y + v) : lit.moveTo(c.x + u, c.y + v))); } lit.stroke(); lit.globalAlpha = 1; }
      const at = s.players.map((p, i) => { const q = prev.players[i], jump = Math.abs(p.x - q.x) > 40 * ONE; return jump ? [p.x / ONE, p.y / ONE] : [mix(q.x, p.x), mix(q.y, p.y)]; });
      s.players.forEach((p, i) => {
        if (p.hidden) return;
        // A shadow shows where you'd land on the ground.
        g.fillStyle = 'rgba(8,24,20,.4)';
        const w = Math.max(8, FIGHTERS[p.kind].w + 6 - (MAP.ground - at[i][1]) / 8);
        g.fillRect(Math.round(at[i][0] - w / 2), MAP.ground, Math.round(w), 2);
      });
      for (const q of ghosts) { const on = q.behind ? g : lit; on.globalAlpha = (q.life / q.max) * q.strength; sprite(on, tinted(q.kind, q.color), q.kind, q.x, q.y, q.face, Object.assign({ rot: 0, sx: 1, sy: 1, up: 0, dx: 0, spin: 0 }, q.pose)); }
      lit.globalAlpha = g.globalAlpha = 1;
      const spots = s.things.map((o) => [o, (o.x - o.vx * (1 - t)) / ONE, (o.y - o.vy * (1 - t)) / ONE]), behind = { clone: 1, night: 1, web: 1, rune: 1, nest: 1 };
      for (const [o, x, y] of spots) if (behind[o.type]) thing(o, x, y, s);
      // Whoever is attacking is drawn in front.
      const order = s.players[0].move && !s.players[1].move ? [1, 0] : [0, 1];
      for (const i of order) fighter(s.players[i], i, at[i][0], at[i][1], t, s);
      for (const [o, x, y] of spots) if (!behind[o.type]) thing(o, x, y, s);
      arcs.forEach(crescent); stabs.forEach(drawStab);
      for (const q of rings) { const k = 1 - q.life / q.max, r = q.from + (q.to - q.from) * (1 - (1 - k) * (1 - k)); lit.globalAlpha = 1 - k * k; lit.strokeStyle = q.color; lit.lineWidth = Math.max(1, q.w * (1 - k)); lit.beginPath(); lit.ellipse(q.x, q.y, Math.max(0.5, r), Math.max(0.5, r * q.flat), 0, 0, TAU); lit.stroke(); }
      for (const q of lines) { const k = q.life / q.max, L = (q.len / 2) * (1.1 - k * 0.2), w = (q.w / 2) * k, cx = Math.cos(q.angle), sy = Math.sin(q.angle); poly(lit, [[q.x - cx * L, q.y - sy * L], [q.x - sy * w, q.y + cx * w], [q.x + cx * L, q.y + sy * L], [q.x + sy * w, q.y - cx * w]], q.color, Math.min(1, k * 1.6)); }
      for (const q of sparks) {
        const pts = [], k = q.life / 10;
        for (let j = 0; j < 16; j++) { const a = q.turn + (j * Math.PI) / 8, r = q.size * (j % 2 ? 0.3 : j % 4 ? 0.62 : 1) * (0.6 + 0.4 * k); pts.push([q.x + Math.cos(a) * r, q.y + Math.sin(a) * r]); }
        poly(lit, pts, q.color, Math.min(1, k * 1.6)); poly(g, pts.map(([u, v]) => [q.x + (u - q.x) * 0.6, q.y + (v - q.y) * 0.6]), '#ffffff', Math.min(1, k * 1.6));
      }
      lit.globalAlpha = 1;
      for (const b of bits) { const ctx = b.glow ? lit : g, n = Math.max(1, Math.round(b.size * Math.min(1, b.life / 12))); ctx.fillStyle = b.color; ctx.fillRect(Math.round(b.x - n / 2), Math.round(b.y - n / 2), n, n); }
      if (s.ball.on) { const x = mix(prev.ball.x, s.ball.x), y = mix(prev.ball.y, s.ball.y); poly(g, ngon(x, y, BALL_R, 10, 0), '#ff6b3a'); ball2(x, y, BALL_R - 3, '#ff8a4a'); }

      // Put it together, through a camera that leans in on big moments
      const z = cam.z + cam.punch, vw = W / z, vh = H / z;
      const left = clampNum(cam.x - vw / 2, 0, W - vw) + (Math.random() - 0.5) * shake * 0.5, top = clampNum(cam.y - vh / 2, 0, H - vh) + (Math.random() - 0.5) * shake * 0.5;
      out.setTransform(1, 0, 0, 1, 0, 0); out.globalAlpha = 1; out.globalCompositeOperation = 'source-over';
      out.fillStyle = '#0c1024'; out.fillRect(0, 0, canvas.width, canvas.height);
      out.setTransform(z, 0, 0, z, -left * Z * z, -top * Z * z);
      out.imageSmoothingEnabled = true; out.drawImage(art['first-map'], 0, 0, W * Z, H * Z);
      if (dark > 0.01) { out.globalAlpha = dark; out.fillStyle = night; out.fillRect(-20, -20, W * Z + 40, H * Z + 40); out.globalAlpha = 1; }
      out.imageSmoothingEnabled = false; out.drawImage(small, 0, 0, W * Z, H * Z);
      out.globalCompositeOperation = 'lighter';
      out.drawImage(litCanvas, 0, 0, W * Z, H * Z);
      // The blur of the glowing layer is the soft light.
      soft.globalCompositeOperation = 'copy'; soft.imageSmoothingEnabled = true; soft.drawImage(litCanvas, 0, 0, W >> 2, H >> 2);
      out.imageSmoothingEnabled = true; out.globalAlpha = 0.85; out.drawImage(blur, 0, 0, W * Z, H * Z); out.globalAlpha = 0.4; out.drawImage(blur, -12, -12, W * Z + 24, H * Z + 24); out.globalAlpha = 1;
      for (const q of flashes) glow(q.x, q.y, q.r, q.color, (q.life / q.max) * 0.7);
      out.globalCompositeOperation = 'source-over';
      s.players.forEach((p, i) => {
        if (p.hidden) return;
        const up = Math.max(0, pose(p, t).up);
        text('P' + (i + 1), at[i][0] * Z, (at[i][1] - FIGHTERS[p.kind].h - 14 - up) * Z, 34, i ? '#ffd27a' : '#ffffff');
      });
      for (const w of words) text(w.text, w.x * Z, w.y * Z, w.size, w.color);
      out.setTransform(1, 0, 0, 1, 0, 0);
      if (cut) banner();
      hud(s);
    }
    // The strip that announces a super. The fight keeps going behind it.
    function banner() {
      const k = 1 - cut.life / cut.max, c = LOOK[cut.kind], open = Math.min(1, k * 7) * Math.min(1, (1 - k) * 6), y = 330, h = 210 * open, dir = cut.side ? -1 : 1, img = art[cut.kind];
      if (h < 4) return;
      out.save(); out.beginPath(); out.moveTo(0, y - h / 2 + 40); out.lineTo(canvas.width, y - h / 2 - 40); out.lineTo(canvas.width, y + h / 2 - 40); out.lineTo(0, y + h / 2 + 40); out.closePath(); out.clip();
      out.globalAlpha = 0.88; out.fillStyle = c.dark; out.fillRect(0, 0, canvas.width, canvas.height); out.globalAlpha = 0.55; out.fillStyle = c.magic;
      for (let j = 0; j < 14; j++) out.fillRect(((j * 313 + frame * 46 * dir) % (canvas.width + 500) + canvas.width + 500) % (canvas.width + 500) - 400, y - 130 + ((j * 71) % 260), 380, 6 + (j % 3) * 5);
      out.globalAlpha = 1; out.imageSmoothingEnabled = false;
      const n = 13, px = (cut.side ? canvas.width - 520 : 520) + dir * k * 120;
      out.translate(px, y - 10); out.scale(dir * n, n); out.drawImage(img, -img.width / 2, -{ victor: 10, evenfall: 12, defeater: 17, narendra: 25 }[cut.kind]); out.restore();
      text(cut.name, canvas.width / 2 + dir * 190 - dir * k * 60, y + 36, 120, c.hot);
    }
    function text(t, x, y, size, color, align) {
      out.font = `700 ${size}px "Pixelify Sans", monospace`; out.textAlign = align || 'center';
      out.lineWidth = size / 4; out.lineJoin = 'round'; out.strokeStyle = '#0c1024';
      out.strokeText(t, x, y); out.fillStyle = color; out.fillText(t, x, y);
    }
    function hud(s) {
      const BW = 860, BH = 44, Y = 34, box = (x, y, w, h, color) => { out.fillStyle = color; out.fillRect(x, y, w, h); };
      s.players.forEach((p, i) => {
        const c = LOOK[p.kind], x = i ? canvas.width - 40 - BW : 40, h = healthOf(p), side = i ? 'right' : 'left', edge = i ? x + BW : x;
        const bar = (part, color) => { const w = Math.round(BW * part); box(i ? x : x + BW - w, Y, w, BH, color); };
        box(x - 8, Y - 8, BW + 16, BH + 16, '#0c1024');
        bar(1, '#3a2230'); bar(shown[i], '#fff6d8'); bar(h, h < 0.25 ? '#ff5a4a' : c.light);
        box(x, Y + BH - 12, BW, 12, 'rgba(0,0,0,.18)');
        text(FIGHTERS[p.kind].name, edge, Y + BH + 52, 44, '#ffffff', side);
        if (!s.practice) for (let k = 0; k < WINS_NEEDED; k++) {
          const px = i ? x + k * 44 : x + BW - 32 - k * 44;
          box(px - 5, Y + BH + 17, 42, 42, '#0c1024'); box(px + 1, Y + BH + 23, 30, 30, k < s.wins[i] ? '#ffd27a' : '#40505c');
        }
        // Silk or dung ball size, under the name
        const pips = p.kind === 'narendra' ? [SILK / 2, p.silk / 2, '#ffffff'] : p.kind === 'defeater' ? [BALL_MAX, p.ball, '#c98a4a'] : null;
        if (pips) for (let k = 0; k < pips[0]; k++) {
          const px = i ? x + BW - 46 - k * 54 : x + k * 54, py = Y + BH + 74, fill = clampNum(pips[1] - k, 0, 1);
          box(px, py, 46, 26, '#0c1024'); box(px + 5, py + 5, 36, 16, '#40505c'); box(px + 5, py + 5, 36 * fill, 16, pips[2]);
        }
        // Energy, in three parts, along the bottom
        const full = p.energy >= ENERGY, ew = 200, ey = canvas.height - 62;
        for (let k = 0; k < 3; k++) {
          const px = i ? canvas.width - 40 - ew - k * (ew + 14) : 40 + k * (ew + 14), fill = clampNum((p.energy - k * 100) / 100, 0, 1), w = Math.round((ew - 12) * fill);
          box(px, ey, ew, 32, '#0c1024'); box(px + 6, ey + 6, ew - 12, 20, '#2c3444');
          box(i ? px + ew - 6 - w : px + 6, ey + 6, w, 20, full ? (frame % 20 < 10 ? '#ffffff' : c.hot) : fill >= 1 ? c.light : c.base);
        }
        if (full) text('Super ready', i ? canvas.width - 40 : 40, ey - 14, 36, c.hot, side);
        if (combo[i]) { text(combo[i].n + ' hits', edge, 290, 84 + combo[i].pop * 6, c.hot, side); }
        if (said[i]) { out.globalAlpha = Math.min(1, said[i].life / 14); text(said[i].name, edge, 346, 40, '#ffffff', side); out.globalAlpha = 1; }
      });
      const mid = canvas.width / 2;
      text(s.practice ? 'Practice' : 'Round ' + s.round, mid, 76, 46, '#ffffff');
      if (s.phase === 0) text(s.timer > 30 ? 'Round ' + s.round : 'Fight!', mid, 480, 170, '#ffd27a');
      if (s.phase === 2) text(s.winner < 0 ? 'Double knockout!' : FIGHTERS[s.players[s.winner].kind].name + ' wins the round', mid, 480, 120, '#ffd27a');
    }
    function glow(x, y, r, color, a) {
      const q = out.createRadialGradient(x * Z, y * Z, 0, x * Z, y * Z, r * Z);
      q.addColorStop(0, color); q.addColorStop(1, 'rgba(0,0,0,0)');
      out.globalAlpha = Math.max(0, a); out.fillStyle = q; out.fillRect((x - r) * Z, (y - r) * Z, r * 2 * Z, r * 2 * Z); out.globalAlpha = 1;
    }
    return { draw, react, tick, clear };
  }
  root.Render = { create, loadAll, LOOK };
})(self);
