// What Omen sends: letters, crows, giant quills out of the sky, and bills. render.js calls these.
// Each function gives back 1 when it took care of something, so render.js doesn't look any further.
(function (root) {
  'use strict';
  const { Skins } = root, { ONE, MAP } = root.Sim, { DUE, BILL, POST } = root.Crow, INK = '#06070d', PAPER = '#f2eada', EDGE = '#b8ac98';
  function create(T) {
    const { g, lit, burst, ring, line, flash, say, jolt, punch, poly, outline, ngon, crater, rnd, skinOf, add, now } = T;
    const look = (i) => Skins.look('crow', skinOf(i)), seal = (i) => Skins.color('crow', skinOf(i), 'letter', '#a01c30'), wax = (i) => Skins.color('crow', skinOf(i), 'letter', '#e8485a');
    const put = (x, y, a, k, pts) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([u, v]) => [x + (u * c - v * s) * k, y + (u * s + v * c) * k]); };
    function letter(x, y, a, k, i) {
      const P = (pts, color, ctx = g) => poly(ctx, put(x, y, a, k, pts), color);
      P([[-9, -6.5], [9, -6.5], [9, 6.5], [-9, 6.5]], INK); P([[-8, -5.5], [8, -5.5], [8, 5.5], [-8, 5.5]], PAPER); P([[-8, -5.5], [8, -5.5], [0, 1.5]], EDGE); P([[-7, -5.5], [7, -5.5], [0, 0]], '#ffffff');
      poly(g, ngon(x, y, 3 * k, 7, a), seal(i)); poly(g, ngon(x - k, y - k, 1.4 * k, 5, a), wax(i));
    }
    function bird(x, y, d, f, k = 1) {
      const w = Math.sin(f * 0.8) * 7, P = (pts, color, ctx = g) => poly(ctx, pts.map(([u, v]) => [x + u * d * k, y + v * k]), color);
      P([[-9, 0], [-13, -3], [-12, 2], [-3, 3], [5, 2], [8, 0], [13, 1], [8, -3], [4, -4], [-2, -2]], INK); P([[-1, -2], [-9, -4 - w], [-3, -3 - w * 1.4], [4, -2]], '#20283e'); P([[-7, 0], [-2, -1], [4, -3], [6, -1], [2, 1]], '#3c4866'); P([[4, -3], [6, -3], [6, -1.6], [4, -1.6]], '#ffffff', lit);
    }
    // The quill that keeps appointments, point down: a gold nib, a pale shaft, and a crow feather with splits in it
    const VANE = [[-3, -30], [-13, -42], [-9, -44], [-17, -56], [-12, -58], [-20, -74], [-18, -90], [-10, -110], [6, -130], [14, -140], [15, -122], [18, -104], [12, -102], [17, -88], [15, -72], [9, -70], [13, -58], [9, -44], [3, -30]];
    const SHAFT = [[-1, 0], [-3, -28], [-3, -62], [1, -98], [12, -136], [4, -98], [1, -62], [3, -28], [1, 0]];
    function pen(x, y, k, c, a) {
      const was = g.globalAlpha; g.globalAlpha = was * a;
      const S = (pts, color, ctx = g, more = 1) => poly(ctx, pts.map(([u, v]) => [x + u * k * more, y + v * k]), color);
      S(VANE, INK, g, 1.16); S(VANE, '#3c4866', g, 0.94);
      S([[0, -30], [2, -62], [5, -98], [13, -134], [14, -120], [15, -104], [10, -102], [14, -88], [12, -72], [7, -70], [10, -58], [7, -44], [3, -30]], '#20283e'); // the dark half
      for (const v of [-40, -52, -66, -80, -94, -108]) { S([[-1, v], [-14 - (v + 74) * (v < -74 ? -0.1 : 0.1), v - 9], [-1, v - 3]], '#7484a8'); S([[2, v], [12, v - 10], [2, v - 3]], '#3c4866'); }
      S(SHAFT, '#f2eada');
      S([[0, 2], [-6, -16], [-4, -30], [4, -30], [6, -16]], INK); S([[0, 0], [-4.4, -16], [-3, -28], [3, -28], [4.4, -16]], '#e8b040'); S([[0, 0], [-4.4, -16], [-3, -28], [-1, -28], [-1, -10]], '#fff0b0'); S([[-0.6, -4], [-0.6, -18], [0.8, -18], [0.8, -4]], INK);
      lit.globalAlpha = 0.35 * a; S(SHAFT, c.magic, lit); lit.globalAlpha = 1;
      g.globalAlpha = was;
    }
    const paper = (x, y, n, more) => burst(x, y, n, [PAPER, '#ffffff', EDGE], Object.assign({ speed: 3.4, life: 34, grav: 0.07, glow: 0, size: 3 }, more));
    const plume = (x, y, n, more) => burst(x, y, n, ['#0e1220', '#3c4866', '#7484a8'], Object.assign({ speed: 3.4, life: 36, grav: 0.04, glow: 0, size: 3 }, more));
    function effect(e, x, y, c, me) {
      const i = e.player, d = e.dir || me.face;
      switch (e.fx) {
        case 'sent': line(x + d * 14, y, d > 0 ? 0 : Math.PI, 40, 9, '#ffffff', 2); paper(x + d * 12, y, 5); return 1;
        case 'delivered': ring(x, y, 3, 18, 10, wax(i), 1, 2); paper(x, y, 6); return 1;
        case 'opened': ring(x, y, 4, 44, 14, c.hot, 1, 3); flash(x, y, 70, c.magic, 9); paper(x, y, 22, { speed: 5 }); burst(x, y, 10, [wax(i), seal(i)], { speed: 5 }); jolt(6); punch(0.03); return 1;
        case 'flock': plume(x, y, 28); ring(x, y, 6, 30, 12, c.light, 1, 2); jolt(2); return 1;
        case 'drop': plume(x, y - 26, 10); return 1;
        case 'signed': burst(x + d * 20, y, 10, [c.hot, c.light], { speed: 2 }); return 1;
        case 'kept': crater(x, y, c); ring(x, y, 5, 60, 16, c.hot, 0.3, 4); plume(x, y - 10, 18, { speed: 5, angle: -Math.PI / 2, spread: 2 }); jolt(10); punch(0.04); return 1;
        case 'owed': say(x, y - 34, 'Later.', PAPER, 50); paper(x, y, 12); return 1;
        case 'paid': say(x, y - 34, 'Paid.', wax(i), 54); flash(x, y, 90, wax(i), 10); ring(x, y, 5, 52, 15, wax(i), 1, 4); paper(x, y, 26, { speed: 6 }); jolt(9); return 1;
        case 'due': say(x, y - 34, 'Due.', wax(i), 54); paper(x, y, 14); jolt(4); return 1;
        case 'notice': flash(x, y, 160, c.magic, 18); ring(x, y, 6, 130, 24, c.hot, 1, 4); plume(x, y, 40, { speed: 6 }); paper(x, y, 20, { speed: 6 }); jolt(10); punch(0.05); return 1;
        case 'verdict': crater(x, y, c, 1); flash(x, y - 30, 220, c.magic, 20); ring(x, y, 6, 150, 24, c.hot, 0.24, 5); paper(x, y - 10, 60, { speed: 8, angle: -Math.PI / 2, spread: 2.4 }); jolt(20); punch(0.09); return 1;
      }
      return 0;
    }
    function follow(p, x, y, c, m, s) {
      if (!p.hidden && s.frame % 16 === 0 && (Math.abs(p.vx) > ONE || !p.ground)) add({ x: x - p.face * 10, y: y - rnd(8, 24), vx: rnd(-0.4, 0.4), vy: 0.3, life: 40, color: '#3c4866', grav: 0.01, drag: 1, glow: 0, size: 3 });
    }
    const MINE = { letter: 1, date: 1, bill: 1, bird: 1, storm: 1, post: 1, verdict: 1 };
    const trail = (o, x, y) => { if (!MINE[o.type]) return 0; if (o.type === 'letter' && !o.act) burst(x, y, 1, ['#ffffff', look(o.maker).magic], { speed: 0.4, life: 14 }); return 1; };
    function flock(p, x, y) {
      const f = now();
      for (let k = 0; k < 9; k++) { const a = k * 0.9 + f * 0.13; bird(x + Math.cos(a) * 20, y - 20 + Math.sin(a * 1.3) * 17, p.vx < 0 ? -1 : p.vx > 0 ? 1 : p.face, f + k * 3, 1); }
    }
    function over(p, x, y, hat, s) {
      const id = p.move && root.Sim.MOVES[p.move].id, f = now();
      if (id === 'airmail' && !p.stage) for (const q of [-1, 1]) bird(x + q * 11, y - 46 + Math.sin(f * 0.3 + q) * 2, p.face, f + q * 4, 1.1);
      if (p.debt && !p.hidden) { letter(x, y - 58 + Math.sin(f * 0.1) * 1.5, 0, 0.8, s.players.indexOf(p)); const u = p.debtFor / BILL; g.fillStyle = INK; g.fillRect(Math.round(x) - 9, Math.round(y) - 51, 18, 3); g.fillStyle = u < 0.3 && f % 8 < 4 ? '#ffffff' : '#e8485a'; g.fillRect(Math.round(x) - 8, Math.round(y) - 50, Math.round(16 * u), 1); } // what is still owed
    }
    function thing(o, x, y, c, me, left) {
      if (!MINE[o.type]) return 0;
      const f = now(), i = o.maker; c = look(i);
      switch (o.type) {
        case 'letter': {
          if (!o.act) { letter(x, y, o.age * 0.3 * (o.vx < 0 ? -1 : 1), 0.9, i); break; }
          const soon = o.time < 30, u = Math.min(1, o.time / POST), shake = soon ? Math.sin(f * 2) * 1.4 : 0;
          letter(x + shake, y, 0.2, soon ? 1.05 : 0.85, i); lit.globalAlpha = 0.8; outline(lit, ngon(x, y, 9 + u * 16, 16, 0), soon ? wax(i) : c.magic, 1); lit.globalAlpha = 1; break; // the ring closes, then it opens
        }
        case 'date': {
          const base = y + 58, u = Math.min(1, o.age / DUE), fall = Math.max(0, Math.min(1, (o.age - DUE + 7) / 7)), gone = Math.min(1, left / 10);
          if (o.age < DUE) { lit.globalAlpha = 0.5 + 0.4 * Math.sin(f * (0.1 + u * 0.5)); outline(lit, ngon(x, 0, 18, 14, 0).map(([a, b]) => [a, base - 1 + b * 0.2]), wax(i), 1); outline(lit, ngon(x, 0, 18 + 26 * (1 - u), 14, 0).map(([a, b]) => [a, base - 1 + b * 0.2]), c.hot, 1); lit.globalAlpha = 1; for (const q of [-1, 1]) poly(g, put(x, base - 2, q * 0.5, 1, [[-6, -1], [6, -1], [6, 1], [-6, 1]]), seal(i)); }
          if (o.age > DUE - 8) pen(x, base - 220 * (1 - fall), 0.8, c, gone);
          break;
        }
        case 'bill': letter(x, y - 34 + o.age * 4, 0, 1.4, i); break;
        case 'bird': bird(x, y, o.vx ? (o.vx < 0 ? -1 : 1) : me.face, f + o.age); break;
        case 'storm': for (let k = 0; k < 10; k++) bird(((f * 3 + k * 61) % (MAP.width + 60)) - 30, 18 + (k * 23) % 40 + Math.sin(f * 0.1 + k) * 4, 1, f + k * 5, 1.1); break;
        case 'post': letter(x, y, Math.PI / 2 + Math.sin(o.age * 0.3 + o.slot) * 0.5, 0.95, i); break;
        case 'verdict': { const base = MAP.ground, fall = Math.min(1, o.age / 16) ** 3; if (o.age < 16) { lit.globalAlpha = 0.7; outline(lit, ngon(x, 0, 34, 16, 0).map(([a, b]) => [a, base - 1 + b * 0.18]), wax(i), 2); lit.globalAlpha = 1; } pen(x, base - 330 * (1 - fall), 1.6, c, Math.min(1, left / 12)); break; }
      }
      return 1;
    }
    return { effect, follow, trail, over, flock, thing, letter, bird, pen };
  }
  root.CrowArt = { create };
})(self);
