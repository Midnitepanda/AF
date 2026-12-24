// What Tribbles dreams up: the giant paws, the things he knocks off, bubbles, boxes, and his other eight lives. render.js calls these.
// Each function gives back 1 when it took care of something, so render.js doesn't look any further.
(function (root) {
  'use strict';
  const { Skins } = root, { ONE, MAP, MOVES } = root.Sim, { DRIFT, isAwake } = root.Tribbles, TAU = Math.PI * 2, INK = '#0c0a18';

  function create(T) {
    const { g, lit, burst, ring, line, flash, say, jolt, punch, poly, outline, ngon, crater, rnd, pick, skinOf, add, now } = T;
    const look = (i) => Skins.look('tribbles', skinOf(i));
    const paint = (i, hex, part = 'cush') => Skins.color('tribbles', skinOf(i), part, hex);
    const ease = (u) => 1 - (1 - Math.max(0, Math.min(1, u))) ** 3;
    // Points given around (0, 0), turned and moved into place
    const put = (x, y, a, k, pts, flip = 1) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([u, v]) => { v *= flip; return [x + (u * c - v * s) * k, y + (u * s + v * c) * k]; }); };
    const star = (x, y, r, color) => poly(lit, [[x - r, y], [x - r * 0.2, y - r * 0.2], [x, y - r], [x + r * 0.2, y - r * 0.2], [x + r, y], [x + r * 0.2, y + r * 0.2], [x, y + r], [x - r * 0.2, y + r * 0.2]], color);
    const stars = (x, y, n, c, more) => burst(x, y, n, [c.hot, c.magic, c.light], Object.assign({ speed: 2.6, life: 24, grav: -0.02, size: 2 }, more));

    // A giant paw made of dream, beans toward you. a: where the toes point. r: half as wide as it is.
    const ARM = [[-1.1, -0.62], [-2.1, -0.5], [-2.9, -0.62], [-2.5, -0.2], [-3.5, 0], [-2.6, 0.26], [-3, 0.66], [-2.1, 0.5], [-1.1, 0.62]];
    const PALM = [[-1.2, -0.6], [-0.5, -0.95], [0.1, -1.08], [0.62, -1.02], [0.78, -0.72], [1.08, -0.62], [1.2, -0.3], [1.1, 0], [1.2, 0.3], [1.08, 0.62], [0.78, 0.72], [0.62, 1.02], [0.1, 1.08], [-0.5, 0.95], [-1.2, 0.6]];
    const BEANS = [[[0.2, -0.86], [0.56, -0.86], [0.62, -0.6], [0.3, -0.52]], [[0.6, -0.46], [0.96, -0.46], [1, -0.16], [0.66, -0.1]], [[0.66, 0.1], [1, 0.16], [0.96, 0.46], [0.6, 0.46]], [[0.3, 0.52], [0.62, 0.6], [0.56, 0.86], [0.2, 0.86]], [[-0.62, -0.34], [-0.2, -0.56], [0.24, -0.34], [0.36, 0], [0.24, 0.34], [-0.2, 0.56], [-0.62, 0.34], [-0.44, 0]]];
    const CLAWS = [-0.72, -0.3, 0.3, 0.72].map((v) => [[0.9 - Math.abs(v) * 0.3, v - 0.1], [1.62 - Math.abs(v) * 0.4, v], [0.9 - Math.abs(v) * 0.3, v + 0.1]]);
    function paw(x, y, r, a, c, alpha = 1, claws = 0) {
      const was = g.globalAlpha, glow = lit.globalAlpha; g.globalAlpha = was * alpha; lit.globalAlpha = glow * alpha;
      poly(g, put(x, y, a, r, ARM), c.dark, 0.7); poly(lit, put(x, y, a, r * 0.94, ARM), c.base, 0.4);
      if (claws) for (const q of CLAWS) { poly(g, put(x, y, a, r * 1.05, q), INK); poly(g, put(x, y, a, r, q), '#ffffff'); }
      poly(g, put(x, y, a, r * 1.1, PALM), INK); poly(g, put(x, y, a, r, PALM), c.dark); poly(g, put(x - r * 0.05, y - r * 0.07, a, r * 0.88, PALM), c.base);
      for (const q of BEANS) poly(g, put(x, y, a, r, q), c.light);
      for (const q of BEANS) poly(lit, put(x, y, a, r, q), c.magic, 0.14);
      outline(lit, put(x, y, a, r, PALM), c.hot, 1);
      g.globalAlpha = was; lit.globalAlpha = glow;
    }

    // One of the things on the shelf. kind: see tribbles.js
    function item(kind, x, y, a, i, k = 1) {
      const P = (pts, color, ctx = g) => poly(ctx, put(x, y, a, k, pts), color), c = look(i);
      if (kind === 0) { // a vase with one flower
        P([[-1, -8], [1, -8], [1.5, -17], [-0.5, -17]], '#3f7a3a'); for (const n of [0, 1, 2, 3, 4]) P([[0.4, -17], [0.4 + Math.cos(n * 1.26) * 5, -17 + Math.sin(n * 1.26) * 5], [0.4 + Math.cos(n * 1.26 + 0.6) * 3.4, -17 + Math.sin(n * 1.26 + 0.6) * 3.4]], c.light); P([[-1, -18], [1.6, -18], [1.6, -15.6], [-1, -15.6]], '#ffca48');
        P([[-5, -11], [5, -11], [4, -6], [8.4, 0], [5, 10], [-5, 10], [-8.4, 0], [-4, -6]], INK); P([[-4, -10], [4, -10], [3, -6], [7, 0], [4, 9], [-4, 9], [-7, 0], [-3, -6]], '#3a62b8'); P([[-4, -10], [1, -10], [0, -6], [2, 0], [0, 9], [-4, 9], [-7, 0], [-3, -6]], '#7fb0f0'); P([[-6.6, -1], [6.6, -1], [6.6, 2], [-6.6, 2]], '#f4f8ff'); P([[-3, -1], [0, 2], [3, -1]], '#e03a4c');
      } else if (kind === 1) { // a cactus in a pot
        const S = [[-4, 2], [-4, -5], [-9, -5], [-9, -10], [-6, -10], [-6, -8], [-4, -8], [-4, -14], [0, -17], [4, -14], [4, -6], [6, -6], [6, -12], [9, -12], [9, -3], [4, -3], [4, 2]];
        P(S.map(([u, v]) => [u * 1.16, v * 1.06]), INK); P(S, '#2f7a48'); P([[-4, 2], [-4, -14], [0, -17], [0, 2]], '#5cb86a');
        for (const [u, v, du, dv] of [[-4, -11, -4, -2], [4, -9, 4, -2], [0, -17, 0, -4], [9, -9, 4, 0], [-9, -7, -4, 1], [2, -13, 3, -4], [-2, -3, -3, 1]]) P([[u, v - 0.8], [u + du, v + dv], [u, v + 0.8]], '#fff6dc');
        P([[-8, 1], [8, 1], [6, 11], [-6, 11]], INK); P([[-7, 2], [7, 2], [5, 10], [-5, 10]], '#b8542e'); P([[-7, 2], [7, 2], [7, 4.6], [-7, 4.6]], '#e8864a'); P([[-2, -17], [2, -17], [0, -21]], c.light);
      } else if (kind === 2) { // somebody lives in here
        const B = [[-5, -8], [5, -8], [9.4, -2], [8.6, 5], [5, 8.6], [-5, 8.6], [-8.6, 5], [-9.4, -2]], f = now();
        P(B.map(([u, v]) => [u * 1.12, v * 1.12]), INK); P(B, '#1c4a80'); P([[-9, -2], [9, -2], [8.4, 5], [5, 8.4], [-5, 8.4], [-8.4, 5]], '#3a9ee0'); P([[-9, -2], [9, -2], [8.8, 0], [-8.8, 0]], '#c8f4ff');
        const s = Math.sin(f * 0.13) * 2.4; P([[s - 4, 3], [s, 0.6], [s + 3, 3], [s + 6, 0.8], [s + 6, 5.4], [s + 3, 3.4], [s, 5.6]], '#ff8a3a'); P([[s - 2.4, 2], [s - 1.2, 2], [s - 1.2, 3.2], [s - 2.4, 3.2]], INK);
        P([[-6.4, -5], [-4, -7], [-7.4, 1], [-8, -2]], '#ffffff'); P([[-6, -10], [6, -10], [5.4, -7.6], [-5.4, -7.6]], '#dff6ff');
      } else { // of course there's an anvil
        const A = [[-13, -8], [11, -8], [11, -3], [5, 0], [4, 4], [8, 8], [-7, 8], [-4, 4], [-5, 0], [-9, -2]];
        P(A.map(([u, v]) => [u * 1.1, v * 1.16]), INK); P(A, '#3c4258'); P([[-13, -8], [11, -8], [11, -5], [-11, -5]], '#a8b4d0'); P([[-4, -3], [4, -3], [2, 4], [-3, 4]], '#5a6480'); P([[-7, 6], [7, 6], [8, 8], [-7, 8]], '#262a3c');
      }
    }

    // One of his other lives, running
    function cat(x, y, d, c, f, k, n) {
      const s = Math.sin(f * 0.9 + n), P = (pts, color, ctx = g, a) => poly(ctx, pts.map(([u, v]) => [x + u * d * k, y + v * k]), color, a);
      const body = [[-34, -10 + s * 2], [-24, -13 + s * 3], [-16, -5], [-6, -8], [6, -9], [10, -16], [13, -22], [16, -15], [21, -16], [25, -22], [26, -13], [29, -8], [25, -3], [17, -1], [28 + s * 4, 5], [32 + s * 4, 4], [30 + s * 4, 9], [20, 6], [8, 3], [-6, 3], [-18 - s * 4, 9], [-26 - s * 5, 10], [-24 - s * 4, 6], [-15, 0], [-18, -2], [-25, -8 + s * 3]];
      P(body.map(([u, v]) => [u * 1.06, v * 1.1]), INK, g, 0.8); P(body, c.base, g, 0.9); P(body, c.magic, lit, 0.12); outline(lit, body.map(([u, v]) => [x + u * d * k, y + v * k]), c.hot, 1);
      P([[18, -11], [22, -12], [22, -8], [19, -8]], '#ffffff'); P([[25, -11], [27, -11], [27, -8], [25, -8]], '#ffffff');
      for (const [u, v, w] of [[-38, -4, 26], [-32, 4, 20], [-30, -14, 14]]) P([[u, v], [u - w, v + 1], [u, v + 2]], c.hot, lit, 0.7);
    }

    function effect(e, x, y, c, me) {
      const feet = me.y / ONE, d = e.dir || me.face;
      switch (e.fx) {
        case 'poof': ring(x, y, 3, 24, 13, c.hot, 1, 2); stars(x, y, 14, c); return 1;
        case 'swat': for (const v of [-6, 0, 6]) line(x - d * 8, y + v, d > 0 ? 0 : Math.PI, 40, 8, v ? c.magic : '#ffffff', 2); ring(x, y, 4, 26, 11, '#ffffff', 1, 3); stars(x, y, 8, c); jolt(3); return 1;
        case 'smash': {
          const set = [['#7fb0f0', '#3a62b8', '#f4f8ff'], ['#5cb86a', '#b8542e', '#fff6dc'], ['#c8f4ff', '#3a9ee0', '#ffffff'], ['#ffe08a', '#a8b4d0', '#5a6480']][e.act | 0], heavy = e.act === 3;
          burst(x, y, heavy ? 26 : 20, set, { speed: heavy ? 5 : 3.8, angle: -Math.PI / 2, spread: 2.6, grav: 0.24, life: 30, size: 3, glow: 0 }); ring(x, y, 4, heavy ? 50 : 28, 13, set[2], heavy ? 0.3 : 1, 3); jolt(heavy ? 9 : 3);
          if (heavy) { punch(0.03); flash(x, y, 70, '#ffe08a', 8); if (y > MAP.ground - 20) crater(x, MAP.ground, c); }
          if (e.act === 2) { burst(x, y, 26, ['#c8f4ff', '#3a9ee0', '#ffffff'], { speed: 5, angle: -Math.PI / 2, spread: 1.8, grav: 0.26, life: 34, size: 3 }); add({ x, y, vx: rnd(-1, 1), vy: -4.4, life: 46, color: '#ff8a3a', grav: 0.2, drag: 1, glow: 0, size: 5 }); }
          return 1;
        }
        case 'planted': burst(x, y + 9, 10, ['#b8542e', '#e8864a', '#7a5a3a'], { speed: 2, angle: -Math.PI / 2, spread: 2.2, grav: 0.2, glow: 0 }); jolt(2); return 1;
        case 'pounce': line(x, y, Math.atan2(me.ty / ONE - y, me.tx / ONE - x), 60, 10, '#ff3a4c', 2); ring(x, y, 4, 30, 11, c.hot, 1, 3); stars(x, y, 10, c); jolt(3); return 1;
        case 'missed': ring(x, y, 2, 20, 11, '#ff3a4c', 1, 2); stars(x, y, 10, c); jolt(2); return 1;
        case 'singe': burst(x, y, 8, ['#ff3a4c', '#ffb0a0', '#ffffff'], { speed: 2, life: 14 }); ring(x, y, 2, 14, 8, '#ff3a4c', 1, 2); return 1;
        case 'spook': for (let k = 0; k < 12; k++) line(x + Math.cos(k * TAU / 12) * 16, y + Math.sin(k * TAU / 12) * 16, k * TAU / 12, 24, 10, k % 2 ? c.hot : c.magic, 2); say(x, y - 40, '!', '#ffffff', 40); ring(x, y, 8, 44, 13, '#ffffff', 1, 4); burst(x, y, 18, ['#595d6e', '#3a3c4a', '#8a90a4'], { speed: 3.6, life: 30, grav: 0.05, glow: 0 }); jolt(6); return 1;
        case 'ripe': ring(x, y - 12, 26, 4, 14, c.hot, 1, 2); stars(x, y - 16, 12, c); return 1;
        case 'dream': ring(x + d * 18, y - 10, 2, 22, 12, c.hot, 1, 2); stars(x + d * 18, y - 10, 10, c, { speed: 1.6 }); return 1;
        case 'asleep': ring(x, y, 8, 34, 16, c.hot, 1, 3); stars(x, y, 20, c, { speed: 2 }); say(x, y - 38, 'Zzz', c.light, 54); return 1;
        case 'popped': ring(x, y, 14, 30, 9, '#ffffff', 1, 2); burst(x, y, 18, [c.hot, c.light, '#ffffff'], { speed: 3, life: 18, grav: 0.06, size: 2 }); return 1;
        case 'unfold': burst(x, y, 10, ['#c8935a', '#8a5a30', '#f0cc94'], { speed: 2.4, glow: 0, grav: 0.14 }); ring(x, y, 3, 22, 11, c.hot, 1, 2); return 1;
        case 'hop': burst(x, y, 14, ['#c8935a', c.magic, c.hot], { speed: 2.8 }); jolt(2); return 1;
        case 'surprise': burst(x, feet - 10, 20, ['#c8935a', '#f0cc94', c.magic, c.hot], { speed: 5, angle: -Math.PI / 2, spread: 1.6, grav: 0.2, life: 28, size: 3 }); ring(x, feet - 14, 5, 38, 12, '#ffffff', 1, 3); jolt(5); return 1;
        case 'mail': ring(x, y - 10, 3, 26, 11, c.hot, 0.5, 3); stars(x, y - 12, 12, c, { angle: -Math.PI / 2, spread: 1.4, speed: 3.4 }); jolt(2); return 1;
        case 'torn': burst(x, y, 18, ['#c8935a', '#8a5a30', '#f0cc94'], { speed: 3, glow: 0, grav: 0.14, life: 34, size: 4 }); return 1;
        case 'awake': say(x, y - 54, 'Meow.', '#ffffff', 60); flash(x, y, 150, c.magic, 18); ring(x, y, 6, 120, 24, c.hot, 1, 4); ring(x, y, 4, 80, 30, c.magic, 1, 3); stars(x, y, 40, c, { speed: 5, life: 34 }); jolt(12); punch(0.05); return 1;
        case 'slam': crater(x, MAP.ground, c); flash(x, MAP.ground - 20, 200, c.magic, 20); ring(x, MAP.ground, 6, 150, 24, c.hot, 0.24, 5); ring(x, MAP.ground, 4, 100, 30, c.magic, 0.24, 4); burst(x, MAP.ground, 60, [c.hot, c.magic, c.light, '#ffffff'], { speed: 8, angle: -Math.PI / 2, spread: 2.4, grav: 0.2, life: 44, size: 4 }); jolt(20); punch(0.09); return 1;
      }
      return 0;
    }

    // Once per step
    function follow(p, x, y, c, m, s) {
      const id = m && m.id, t = p.time, dust = (more) => add(Object.assign({ x: x + rnd(-16, 16), y: y - 3, vx: rnd(-0.3, 0.3), vy: rnd(0.2, 0.7), life: 18, color: pick([c.hot, c.magic, c.light]), grav: 0, drag: 1, glow: 1, size: 2 }, more));
      if (!p.ground && !p.stun && s.frame % (p.drifting ? 2 : 6) === 0) dust(); // the cushion sheds sparkles
      if (p.ground && Math.abs(p.vx) > ONE && s.frame % 5 === 0) dust({ x: x - p.face * 16, vx: -p.face * 0.6, vy: -0.2 });
      if (id === 'nap' && !p.stage) { if (s.frame % 3 === 0) { const a = rnd(0, TAU); add({ x: x + Math.cos(a) * 34, y: y - 16 + Math.sin(a) * 26, vx: -Math.cos(a) * 1.7, vy: -Math.sin(a) * 1.3, life: 18, color: pick([c.hot, c.magic]), grav: 0, drag: 1, glow: 1, size: 2 }); } if (p.charge && p.charge % 12 === 0) add({ x: x + rnd(-10, 10), y: y - 30, vx: 0, vy: -0.8, life: 26, color: '#7ee06a', grav: 0, drag: 1, glow: 1, size: 3 }); }
      if (id === 'laser' && p.stage === 2) { stars(x - p.vx / ONE, y - 12 - p.vy / ONE, 2, c, { speed: 0.8, life: 16 }); }
      if (id === 'big' && t % 2 && p.landed === 0) dust({ x: x - p.face * 18, vx: -p.face * 1.5, vy: rnd(-0.6, 0.4) });
      if (id === 'heavydown' && m && t === 14) { ring(x + p.face * 24, y, 4, 40, 13, c.hot, 0.25, 3); stars(x + p.face * 24, y, 12, c, { angle: -Math.PI / 2, spread: 2.4, speed: 3.6 }); jolt(4); }
      if (id === 'lives' && t > 20 && t < 90 && t % 2) { const a = rnd(0, TAU); add({ x: x + Math.cos(a) * rnd(12, 24), y: y - 10, vx: 0, vy: -rnd(1, 2.6), life: 24, color: pick([c.hot, c.magic, c.light]), grav: -0.02, drag: 1, glow: 1, size: pick([2, 3]) }); }
    }
    const MINE = { junk: 1, shard: 1, slop: 1, thud: 1, dream: 1, box: 1, stray: 1, kin: 1, spring: 1, ninth: 1 };
    function trail(o, x, y) {
      if (!MINE[o.type]) return 0;
      const c = look(o.maker);
      if (o.type === 'junk' && o.go === 1 && o.age % 2) burst(x, y, 1, [c.hot, c.magic], { speed: 0.4, life: 14 });
      if (o.type === 'junk' && !o.go && o.age % 9 === 0) burst(x + rnd(-8, 8), y + 8, 1, [c.magic], { speed: 0.3, life: 18 });
      if (o.type === 'dream' && o.age % 5 === 0) burst(x + rnd(-o.w, o.w), y + rnd(-o.h, o.h), 1, [c.hot, c.light], { speed: 0.4, grav: -0.02, life: 20 });
      if (o.type === 'stray' || o.type === 'kin') burst(x, y, 2, [c.hot, c.magic, c.light], { speed: 1, life: 20 });
      return 1;
    }

    // Over the fighter: his giant paws, the Zs, and the red dot. moon: the tip of his hat. reach: the timing of a basic attack.
    function over(p, x, y, moon, s, reach) {
      const m = p.move ? MOVES[p.move] : null, id = m && m.id, t = p.time, i = s.players.indexOf(p), c = look(i), d = p.face, f = now(), flat = d > 0 ? 0 : Math.PI;
      if (reach && !p.stun && /^(air)?heavy(side|up|down)?$/.test(id) && id !== 'airheavy') {
        const u = (t - reach.start) / Math.max(1, reach.on), show = Math.min(1, t / Math.max(4, reach.start * 0.7)) * Math.max(0, Math.min(1, 1 - (t - reach.start - reach.on - 4) / 9)), go = ease((t - reach.start + 3) / 6), back = u < 0 ? Math.min(1, t / reach.start) : 1;
        if (show > 0) {
          if (id === 'heavy') { const a = 1.5 - go * 2.7 + (1 - back) * 0.4; paw(x + d * (12 + Math.cos(a) * 27), y - 20 + Math.sin(a) * 24, 14, d > 0 ? a - 0.5 : Math.PI - a + 0.5, c, show); }
          else if (id === 'heavyside' || id === 'airheavyside') { const far = reach.far - 16; paw(x + d * (-22 * back + (far + 22) * go), y - 14 - (1 - go) * 8, 15, flat, c, show, 1); if (go > 0.2 && go < 1) for (const v of [-9, 0, 9]) poly(lit, [[x, y - 14 + v], [x + d * far * go, y - 15 + v], [x + d * far * go, y - 13 + v]], c.hot, 0.6); }
          else if (id === 'heavyup' || id === 'airheavyup') paw(x + d * 3, y - 2 + back * 6 - go * 54, 16, -Math.PI / 2, c, show, 1);
          else if (id === 'heavydown') { paw(x + d * 16, y - 52 * (1 - go) - 12, 13, Math.PI / 2, c, show); paw(x + d * 38, y - 64 * (1 - go) - 12, 13, Math.PI / 2, c, show); }
          else paw(x, y - 34 * (1 - go) + 25 * go, 14, Math.PI / 2, c, show, 1);
        }
      }
      if (id === 'swat' && t < 17) { const side = t < 9 ? -d : d, k = ease((t - 6) / 5); paw(p.tx / ONE + side * (t < 9 ? 26 - k * 12 : 6), p.ty / ONE, 11, flat, c, Math.min(1, t / 4) * Math.min(1, (17 - t) / 5)); }
      if (id === 'laser' && p.stage < 2 && (t > 0 || p.stage)) {
        const X = p.tx / ONE, Y = p.ty / ONE, w = 2.4 + Math.sin(f * 0.7) * 0.8;
        lit.globalAlpha = 0.35 + (p.stage ? 0.3 : 0); lit.strokeStyle = '#ff3a4c'; lit.lineWidth = 1; lit.beginPath(); lit.moveTo(moon[0], moon[1]); lit.lineTo(X, Y); lit.stroke(); lit.globalAlpha = 1;
        poly(lit, ngon(X, Y, w * 2.6, 8, f * 0.1), '#ff2a3c', 0.4); poly(g, ngon(X, Y, w * 1.2, 8, 0), '#ff2a3c'); poly(lit, ngon(X, Y, w * 0.7, 6, 0), '#ffffff');
        if (p.stage) outline(lit, ngon(X, Y, 14 - t, 4, f * 0.2), '#ff3a4c', 1);
      }
      // Snoring
      if (!p.stun && p.health > 0 && !p.roll && !isAwake(p) && (!p.move || id === 'nap' && !p.stage)) for (let k = 0; k < 3; k++) {
        const u = ((f * (id === 'nap' ? 1.8 : 1) + k * 40) % 120) / 120, r = (1.6 + u * 2.6) * (id === 'nap' ? 1.3 : 1), X = Math.round(x + d * (13 + u * 12 + Math.sin(u * 7) * 3)), Y = Math.round(y - 27 - u * 26), a = Math.min(1, u * 5) * (1 - u);
        for (const [ctx, color, q] of [[g, INK, 1], [g, c.light, 0]]) { ctx.globalAlpha = a; ctx.strokeStyle = color; ctx.lineWidth = q ? 3 : 1; ctx.beginPath(); ctx.moveTo(X - r, Y - r); ctx.lineTo(X + r, Y - r); ctx.lineTo(X - r, Y + r); ctx.lineTo(X + r, Y + r); ctx.stroke(); ctx.globalAlpha = 1; }
      }
      // How long he can stay up here
      if (p.drifting) for (let k = 0; k < 5; k++) star(x + (k - 2) * 8, y + 7 + Math.abs(k - 2) * -1.4, 2.6, p.drift > (k * DRIFT * (p.c_fluff ? 2 : 1)) / 5 ? c.hot : c.dark);
    }

    function thing(o, x, y, c, me, left) {
      if (!MINE[o.type]) return 0;
      const f = now(), i = o.maker; c = look(i);
      switch (o.type) {
        case 'junk': {
          const k = Math.min(1, o.age / 6 + (o.go ? 1 : 0)), bob = o.go ? 0 : Math.sin(f * 0.08) * 2;
          if (o.go === 2 && left < 60 && f % 8 < 3) break;
          if (!o.go) { const r = 17 + Math.sin(f * 0.1) * 2; lit.globalAlpha = 0.7; outline(lit, ngon(x, y + bob, r, 6, f * 0.02), c.magic, 1); lit.globalAlpha = 1; poly(lit, ngon(x, y + bob, r, 6, f * 0.02), c.magic, 0.12); if (o.age > 290 && f % 6 < 3) star(x, y - 26, 5, c.hot); }
          item(o.act, x, y + bob, o.go === 1 ? o.age * (o.act === 3 ? 0.09 : 0.24) * (o.vx < 0 ? -1 : 1) : o.go ? 0 : Math.sin(f * 0.06) * 0.12, i, k); break;
        }
        case 'shard': { const a = o.age * 0.5 + o.slot; poly(g, put(x, y, a, 1, [[-6, 3], [0, -6], [6, 2]]), INK); poly(g, put(x, y, a, 1, [[-4, 2], [0, -4.4], [4, 1.4]]), '#7fb0f0'); poly(lit, put(x, y, a, 1, [[-2, 1], [0, -4], [1, 1]]), '#f4f8ff'); break; }
        case 'slop': {
          const u = o.age / o.life, base = y + 8, w = 10 + u * 26, h = 30 * Math.sin(Math.min(1, u * 1.3) * Math.PI * 0.8);
          for (const [q, color] of [[1.12, INK], [1, '#3a9ee0'], [0.6, '#c8f4ff']]) { const pts = [[x - w * q, base]]; for (let j = -4; j <= 4; j++) pts.push([x + (j / 4) * w * 1.2 * q, base - h * q * (j % 2 ? 0.35 : 1 - Math.abs(j) * 0.12)]); pts.push([x + w * q, base]); poly(g, pts, color, 1 - u); } break;
        }
        case 'thud': { const u = o.age / o.life; for (const q of [-1, 1]) for (let k = 0; k < 3; k++) { const X = x + q * (8 + k * 9 + u * 8), h = (20 - k * 5) * Math.sin(Math.min(1, u * 1.6) * Math.PI); poly(g, [[X - 5, y + 9], [X + q * 4, y + 9 - h], [X + 5, y + 9]], INK); poly(g, [[X - 3, y + 9], [X + q * 3, y + 10 - h * 0.86], [X + 3, y + 9]], k % 2 ? '#a8b4d0' : '#ffe08a'); } break; }
        case 'dream': {
          const r = (o.w + 4) * Math.min(1, o.age / 8) * (o.act && o.time - o.held < 20 && f % 4 < 2 ? 1.08 : 1), pts = (k) => Array.from({ length: 14 }, (_, n) => { const a = (n * TAU) / 14, q = r * k * (1 + 0.05 * Math.sin(f * 0.15 + n * 1.8)); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
          poly(g, pts(1), c.dark, 0.25); poly(lit, pts(1), c.magic, 0.06); outline(g, pts(1.05), INK, 1); outline(lit, pts(1), c.hot, 1.5); lit.globalAlpha = 0.6; outline(lit, pts(0.86), c.magic, 1); lit.globalAlpha = 1;
          poly(lit, [[x - r * 0.66, y - r * 0.1], [x - r * 0.4, y - r * 0.62], [x + r * 0.02, y - r * 0.72], [x - r * 0.36, y - r * 0.4]], '#ffffff', 0.85);
          if (!o.act) { const s = Math.sin(f * 0.1) * 0.2, k = r / 13; poly(g, put(x, y, s, k, [[-7, 0], [-2, -5], [4, 0], [9, -5], [9, 5], [4, 0], [-2, 5]]), INK); poly(g, put(x, y, s, k, [[-6, 0], [-2, -4], [4, 0], [8, -4], [8, 4], [4, 0], [-2, 4]]), '#4aa8f0'); poly(g, put(x, y, s, k, [[-4, -1.4], [-2.6, -1.4], [-2.6, 0], [-4, 0]]), INK); } // what he dreams about
          for (let k = 0; k < 3; k++) { const a = f * 0.04 + k * 2.1; star(x + Math.cos(a) * r * 0.7, y + Math.sin(a * 1.3) * r * 0.6, 2.4, c.hot); }
          break;
        }
        case 'box': {
          if (left < 90 && f % 10 < 4) break;
          const k = Math.min(1, o.age / 7), z = o.zap ? Math.sin(o.zap * 1.3) * 2 : 0, w = 14 * k, h = 11, Y = y + h, top = Y - h * 1.7 * k - z, C = ['#5a3a1e', '#a8703c', '#c8935a', '#f0cc94'];
          poly(g, [[x - w - 2, top - 1], [x + w + 2, top - 1], [x + w + 1.6, Y + 1.6], [x - w - 1.6, Y + 1.6]], INK);
          poly(g, [[x - w, top], [x + w, top], [x + w - 1, top + 5], [x - w + 1, top + 5]], '#2a1810'); // the dark inside
          if (o.age % 160 > 100 && !o.zap || me.hidden) for (const q of [-4, 4]) poly(lit, [[x + q - 2, top + 1.4], [x + q + 2, top + 1.4], [x + q + 1.4, top + 4], [x + q - 1.4, top + 4]], c.hot); // is someone in there?
          poly(g, [[x - w, top + 4], [x + w, top + 4], [x + w, Y], [x - w, Y]], C[1]); poly(g, [[x - w, top + 4], [x + w * 0.45, top + 4], [x + w * 0.3, Y], [x - w, Y]], C[2]); poly(g, [[x - 2.4, top + 4], [x + 2.4, top + 4], [x + 2.4, Y], [x - 2.4, Y]], C[3], 0.8);
          for (const q of [-1, 1]) { const u = o.zap ? 9 + z : 6; poly(g, [[x + q * w, top + 3], [x + q * (w + 9), top + 9 - u], [x + q * (w + 7), top + 13 - u], [x + q * w, top + 7]], INK); poly(g, [[x + q * w, top + 4], [x + q * (w + 7), top + 9.6 - u], [x + q * (w + 6), top + 12 - u], [x + q * w, top + 6.4]], q > 0 ? C[2] : C[3]); }
          const X = x - w * 0.55, V = Y - 6; poly(g, [[X - 3, V], [X - 1, V - 1.6], [X + 1, V - 1.6], [X + 3, V], [X + 1.6, V + 2.6], [X - 1.6, V + 2.6]], c.base); for (const [u, v] of [[-3, -3.4], [0, -4.8], [3, -3.4]]) poly(g, ngon(X + u, V + v, 1.2, 4, 0), c.base); // his stamp
          if (o.zap) { poly(lit, [[x - w, top + 2], [x - w * 1.5, top - 26], [x + w * 1.5, top - 26], [x + w, top + 2]], c.magic, o.zap / 40); }
          break;
        }
        case 'spring': { const u = o.age / o.life; paw(x, y + 34 - ease(u * 3) * 40, 14, -Math.PI / 2, c, Math.min(1, (1 - u) * 3), 1); break; }
        case 'stray': case 'kin': cat(x, y, o.vx < 0 ? -1 : 1, c, f, 0.95 * Math.min(1, 0.5 + o.age / 6) * Math.min(1, left / 4), o.act); break;
        case 'ninth': {
          const t = o.age, base = MAP.ground, u = t < 13 ? 0 : ease((t - 12) / 2), Y = -30 + (base - 14) * u, a = Math.min(1, t / 8) * Math.min(1, left / 12);
          if (t < 14) { const w = 34 * Math.min(1, t / 8); poly(g, ngon(x, 0, w, 14, 0).map(([q, v]) => [q, base - 1 + v * 0.16]), INK, 0.6); lit.globalAlpha = 0.8; outline(lit, ngon(x, 0, w, 14, 0).map(([q, v]) => [q, base - 1 + v * 0.16]), c.magic, 2); lit.globalAlpha = 1; }
          for (const q of [-1, 1]) poly(lit, [[x + q * 10, 0], [x + q * 34, 0], [x + q * 40, base], [x + q * 30, base]], c.magic, 0.07 * a);
          paw(x, Y, 40, Math.PI / 2, c, a, t < 22); break;
        }
      }
      return 1;
    }
    return { effect, follow, trail, over, thing, paw };
  }
  root.TribblesArt = { create };
})(self);
