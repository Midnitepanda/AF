// What Mr. Wiggles leaves on the screen: his shield in the air, dirt, howls and the moon. render.js calls these.
// Each function gives back 1 when it took care of something, so render.js doesn't look any further.
(function (root) {
  'use strict';
  const { Skins } = root, { ONE } = root.Sim, TAU = Math.PI * 2;
  const EARTH = ['#7a4a22', '#a8743c', '#4c2d2c', '#c98a4a'], MOON = ['#ffffff', '#cfeaff', '#8fe4ff', '#5ab4ff'];

  function create(T) {
    const { g, lit, burst, ring, line, flash, say, jolt, punch, poly, outline, ngon, crater, rnd, pick, skinOf, add, now } = T;
    const paint = (i, hex) => Skins.color('wiggles', skinOf(i), 'shield', hex);

    // The shield, squeezed to look like it turns. wide and tall: 1 is facing you.
    function shield(x, y, wide, tall, turn, who, r = 6.6) {
      const c = Math.cos(turn), s = Math.sin(turn), at = (u, v) => [x + (u * wide) * c - (v * tall) * s, y + (u * wide) * s + (v * tall) * c], disc = (k) => ngon(0, 0, r * k, 12, 0.26).map(([u, v]) => at(u, v));
      poly(g, disc(1.16), '#0c1024'); poly(g, disc(1), paint(who, '#a8691a')); poly(g, disc(0.9), paint(who, '#ffca48')); poly(g, disc(0.64), paint(who, '#182458'));
      if (Math.abs(wide) < 0.5 || Math.abs(tall) < 0.5) { poly(g, disc(0.2), '#ffffff'); return; }
      poly(g, [[-1.8, 3], [-1.8, 1.2], [0, 0], [1.8, 1.2], [1.8, 3]].map(([u, v]) => at(u, v)), '#ffffff');
      for (const [u, v] of [[-2.6, -1], [0, -2.6], [2.6, -1]]) { const [a, b] = at(u, v); g.fillStyle = '#ffffff'; g.fillRect(Math.round(a - 0.5), Math.round(b - 0.5), 1, 1); }
    }
    const spray = (x, y, n, dir, more) => burst(x, y, n, EARTH, Object.assign({ speed: 4.4, angle: -Math.PI / 2 - dir * 0.7, spread: 1, grav: 0.24, glow: 0, size: 3, life: 30 }, more));
    // Jagged rings of sound
    function wave(x, y, r, a, color, thick, squash = 0.86) {
      const n = 28, pts = Array.from({ length: n }, (_, k) => { const q = r + (k % 2 ? 2.6 : -2.6), t = (k * TAU) / n; return [x + Math.cos(t) * q, y + Math.sin(t) * q * squash]; });
      lit.globalAlpha = Math.max(0, a); outline(lit, pts, color, thick); lit.globalAlpha = 1;
    }

    function effect(e, x, y, look, me) {
      const feet = me.y / ONE;
      switch (e.fx) {
        case 'throw': line(x + e.dir * 46, y, 0, 80, 9, look.hot, 4); ring(x + e.dir * 14, y, 3, 20, 10, look.hot, 1.8); jolt(3); return 1;
        case 'whistle': for (const k of [0, 1, 2]) ring(x + e.dir * 12, y - 8, 2 + k * 3, 15 + k * 8, 12 + k * 4, k === 1 ? '#ffffff' : look.hot, 1, 2); return 1;
        case 'catch': ring(x, y, 22, 5, 11, look.hot, 1, 3); ring(x, y, 3, 24, 14, '#ffffff', 1, 2); burst(x, y, 16, ['#ffffff', look.hot, look.light], { speed: 3.6, life: 18 }); jolt(3); return 1;
        case 'clang': ring(x, y, 3, 24, 11, '#ffffff', 1, 3); burst(x, y, 14, ['#ffffff', '#fff0b0', '#ffb52e'], { speed: 4.2, grav: 0.14, life: 20 }); jolt(4); return 1;
        case 'skid': spray(x + e.dir * 12, feet, 16, -e.dir, { speed: 3.8 }); burst(x, feet, 10, ['#e8f6c8', '#cfe0b0'], { speed: 2.4, glow: 0, angle: -Math.PI / 2, spread: 2 }); jolt(2); return 1;
        case 'kickoff': ring(x, feet + 4, 4, 38, 14, look.hot, 0.4, 4); line(x, feet + 26, Math.PI / 2, 84, 12, look.light, 6); burst(x, feet, 18, ['#ffffff', look.hot, look.light], { speed: 4.4, angle: Math.PI / 2, spread: 1.6 }); punch(0.02); jolt(6); return 1;
        case 'scoop': spray(x + e.dir * 10, feet, 9, e.dir); jolt(1.5); return 1;
        case 'under': spray(x, feet, 22, 0, { spread: 2 }); ring(x, feet, 4, 28, 14, '#c98a4a', 0.3, 3); jolt(5); return 1;
        case 'burst': crater(x, feet + 8, look); spray(x, feet + 8, 34, 0, { speed: 7, spread: 1.3, size: 4, life: 42 }); for (const d of [-9, 0, 9]) line(x + d, y - 16, -Math.PI / 2, 84, 12, d ? look.magic : '#ffffff', 4); return 1;
        case 'howl': say(x, y - 34, 'Awoooo!', look.hot, 56); jolt(9); punch(0.03); flash(x, y, 90, look.light, 10); return 1;
        case 'bell': say(x, y - 14, 'Dong!', look.hot, 44); jolt(6); flash(x, y, 80, look.magic, 10); burst(x, y, 14, ['#ffffff', look.hot], { speed: 3.4, life: 18 }); return 1;
        case 'transform':
          say(x, y - 50, 'Awoooooo!', '#cfeaff', 84); jolt(20); punch(0.09); flash(x, y - 8, 230, '#8fe4ff', 24); flash(x, y - 8, 90, '#ffffff', 12);
          ring(x, y - 8, 6, 120, 24, '#ffffff', 1, 5); ring(x, y - 8, 4, 90, 30, '#8fe4ff', 1, 4); ring(x, feet, 6, 90, 22, '#8fe4ff', 0.28, 4);
          // His armor bursts off him
          for (const [n, color] of [[12, '#aebfdb'], [10, '#6d7ea2'], [8, '#f0f6ff'], [8, '#ffca48'], [8, '#cf2c3e']]) burst(x, y - 8, n, [Skins.color('wiggles', skinOf(e.player), 'body', color)], { speed: 7, grav: 0.22, glow: 0, size: 5, life: 48, drag: 0.97 });
          burst(x, y - 8, 40, MOON, { speed: 7, life: 34, size: 3 }); return 1;
      }
      return 0;
    }
    function calm(x, y, look) { burst(x, y - 16, 34, [...MOON, look.hot], { speed: 3, grav: -0.03, life: 34, size: 3 }); ring(x, y - 16, 40, 6, 16, '#cfeaff', 1, 3); flash(x, y - 16, 80, '#cfeaff', 12); }

    // Once per step
    function follow(p, x, y, c, m, s) {
      const id = m && m.id, t = p.time;
      if (p.wolf) {
        if (s.frame % 4 === 0) add({ x: x + rnd(-14, 14), y: y - rnd(4, 34), vx: -p.vx / ONE * 0.1, vy: -rnd(0.3, 1), life: 24, color: pick(MOON), grav: 0, drag: 1, glow: 1, size: 2 });
        if (p.wolf < 60 && s.frame % 8 === 0) ring(x, y - 16, 26, 10, 10, '#cfeaff', 1, 2); // about to wear off
      }
      if (id === 'dig' && p.hidden) { spray(x - p.face * 6, y, Math.abs(p.vx) > ONE ? 3 : 1, p.face * (p.vx ? 1 : 0), { speed: 2.8, life: 22 }); if (s.frame % 6 === 0) jolt(2); }
      if (id === 'zoomies' && !p.stage && t > 6 && p.ground) { if (t % 3 === 0) spray(x - p.face * 14, y, 4, p.face, { speed: 3, life: 20, size: 2 }); if (t % 6 === 0) line(x - p.face * 26, y - rnd(6, 24), 0, 60, 7, pick([c.light, '#ffffff']), 2); }
      if (id === 'nosedive' && t > 9) burst(x, y - 24, 3, ['#ffffff', c.hot, c.light], { speed: 1.6, angle: -Math.PI / 2, spread: 0.8, life: 16 });
      if (id === 'fang' && t < 17 && t > 4 && t % 3 === 0) ring(x, y - 10, 10, 26, 11, pick([c.hot, c.light]), 0.3, 2);
      if (id === 'howl' && t < 13 && t % 2) { const a = rnd(0, TAU); add({ x: x + p.face * 12 + Math.cos(a) * 26, y: y - 24 + Math.sin(a) * 26, vx: -Math.cos(a) * 2.1, vy: -Math.sin(a) * 2.1, life: 12, color: pick(['#ffffff', c.hot]), grav: 0, drag: 1, glow: 1, size: 2 }); }
      if (id === 'moonrise' && t > 8 && t < 40) { jolt(1 + (t - 8) / 10); for (let k = 0; k < 2; k++) { const a = rnd(0, TAU), r = rnd(40, 70); add({ x: x + Math.cos(a) * r, y: y - 18 + Math.sin(a) * r, vx: -Math.cos(a) * r / 16, vy: -Math.sin(a) * r / 16, life: 15, color: pick(MOON), grav: 0, drag: 1, glow: 1, size: 3 }); } }
    }
    function trail(o, x, y, c) {
      if (o.type === 'shield') {
        const fast = Math.abs(o.vx) + Math.abs(o.vy) > 3 * ONE;
        if (fast) { burst(x, y, 2, [c.hot, c.light, '#ffffff'], { speed: 0.6, life: 16, grav: 0 }); if (o.act === 1 && o.age % 4 === 0) ring(x, y, 4, 13, 9, c.light, 1, 2); } else if (o.age % 40 === 0) ring(x, y, 9, 18, 16, c.light, 1, 1);
        return 1;
      }
      if (o.type === 'pup' && o.age % 9 === 0) burst(x, y, 1, MOON, { speed: 0.6, grav: -0.04, life: 20 });
      if (o.type === 'drop' && o.age % 3 === 0) burst(x, y, 1, ['#d8f2ff', '#7cb8ff'], { speed: 0.2, life: 8, size: 1 });
      return o.type === 'pup' || o.type === 'drop' || o.type === 'hole' || o.type === 'dropped' || o.type === 'bark' || o.type === 'bell' || o.type === 'fullmoon' ? 1 : 0;
    }

    // The heap of dirt he pushes up while he digs
    function under(p, x, y) {
      if (!p.hidden) return;
      const f = now(), h = 7 + Math.sin(f * 0.8) * 1.5, lean = p.vx / ONE;
      poly(g, [[x - 16, y + 1], [x - 9, y - h * 0.6], [x - 2 + lean, y - h - 1], [x + 8 + lean, y - h * 0.7], [x + 16, y + 1]], '#0c1024');
      poly(g, [[x - 14, y + 1], [x - 8, y - h * 0.5], [x - 2 + lean, y - h], [x + 7 + lean, y - h * 0.6], [x + 14, y + 1]], '#7a4a22');
      poly(g, [[x - 8, y - h * 0.5], [x - 2 + lean, y - h], [x + 7 + lean, y - h * 0.6], [x, y - 2]], '#a8743c');
      // The tip of his tail sticks out, wagging
      const w = Math.sin(f * 0.9) * 3; poly(g, [[x - p.face * 5 - 2, y - 4], [x - p.face * 6 + w, y - h - 9], [x - p.face * 5 + 2, y - 4]], '#0c1024'); poly(g, [[x - p.face * 5 - 1, y - 5], [x - p.face * 6 + w, y - h - 7], [x - p.face * 5 + 1, y - 5]], '#ffffff');
    }

    function thing(o, x, y, c, me, left) {
      const f = now();
      switch (o.type) {
        case 'shield': {
          const still = o.act === 2, shake = o.rung ? Math.sin(f * 2.2) * o.rung * 0.08 : 0;
          lit.globalAlpha = still ? 0.22 + 0.08 * Math.sin(f * 0.12) : 0.35; poly(lit, ngon(x, y, 9, 12, 0), c.magic); lit.globalAlpha = 1;
          if (still) shield(x + shake, y + Math.sin(f * 0.09) * 1.2, Math.cos(f * 0.07), 1, 0, o.maker);
          else if (o.act === 3) shield(x, y, 1, 0.36, 0, o.maker, 8);
          else shield(x, y, 1, 0.42 + 0.2 * Math.sin(f * 0.9), Math.atan2(o.vy, o.vx) * 0.6, o.maker, 7.4);
          return 1;
        }
        case 'dropped':
          if (left < 90 && f % 8 < 3) return 1;
          shield(x, y, 1, o.stuck ? 0.4 : Math.cos(f * 0.4), o.stuck ? 0.12 : f * 0.2, o.maker);
          if (o.stuck) { const b = Math.sin(f * 0.15) * 2; poly(lit, [[x - 4, y - 18 + b], [x + 4, y - 18 + b], [x, y - 12 + b]], c.hot); } // here it is, boy
          return 1;
        case 'bark': { const k = o.age / o.life, big = o.big ? 1.7 : 1; for (let n = 0; n < 4; n++) { const q = k * 1.25 - n * 0.16; if (q > 0) wave(x, y, 8 + q * 52 * big, 1 - k, n % 2 ? (o.big ? '#8fe4ff' : c.light) : '#ffffff', n ? 2 : 3); } return 1; }
        case 'bell': { const k = (o.age - 9) / (o.life - 9); if (k <= 0) { ringing(x, y, o.age, c); return 1; } for (let n = 0; n < 3; n++) { const q = k * 1.2 - n * 0.18; if (q > 0) { lit.globalAlpha = 1 - k; outline(lit, ngon(x, y, 8 + q * 40, 12, f * 0.05), n % 2 ? c.magic : c.hot, n ? 2 : 3); lit.globalAlpha = 1; } } return 1; }
        case 'drop': poly(g, [[x, y - 4], [x + 3, y + 1], [x, y + 4], [x - 3, y + 1]], '#1c3f8c'); poly(g, [[x, y - 3], [x + 2, y + 1], [x, y + 3], [x - 2, y + 1]], '#7cc8ff'); g.fillStyle = '#ffffff'; g.fillRect(Math.round(x) - 1, Math.round(y), 1, 1); return 1;
        case 'hole': {
          if (left < 90 && f % 10 < 4) return 1;
          const Y = y + 3;
          poly(g, [[x - 17, Y], [x - 12, Y - 6], [x - 7, Y - 2], [x + 6, Y - 2], [x + 12, Y - 8], [x + 18, Y]], '#0c1024'); poly(g, [[x - 15, Y], [x - 12, Y - 5], [x - 6, Y]], '#a8743c'); poly(g, [[x + 7, Y], [x + 12, Y - 7], [x + 16, Y]], '#c98a4a');
          poly(g, [[x - 11, Y - 1], [x + 11, Y - 1], [x + 7, Y + 5], [x - 7, Y + 5]], '#1c1016'); poly(lit, [[x - 11, Y - 1], [x + 11, Y - 1], [x + 11, Y], [x - 11, Y]], c.light, 0.35); return 1;
        }
        case 'pup': pup(o, x, y, f); return 1;
        case 'fullmoon': {
          const a = Math.min(1, o.age / 30) * Math.min(1, left / 30), rise = (1 - Math.min(1, o.age / 34)) ** 2 * 60, Y = y + rise;
          lit.globalAlpha = a * 0.22; poly(lit, ngon(x, Y, 44, 14, 0), '#5ab4ff'); g.globalAlpha = a; poly(g, ngon(x, Y, 33, 14, 0), '#cfe4f4'); poly(g, ngon(x - 2, Y - 2, 29, 14, 0), '#f2faff');
          for (const [u, v, r] of [[-11, -9, 6], [9, 5, 8], [12, -14, 4], [-8, 13, 4]]) poly(g, ngon(x + u, Y + v, r, 7, 0), '#b4cde4');
          g.globalAlpha = 1; lit.globalAlpha = a * 0.3; poly(lit, ngon(x, Y, 33, 14, 0), '#8fc4ff'); lit.globalAlpha = 1; return 1;
        }
      }
      return 0;
    }
    // Little Brother: the same dog, a third of the size, and see-through.
    function pup(o, x, y, f) {
      const d = o.face, run = Math.abs(o.vx) > ONE, air = !o.stuck, k = f * 0.55, up = run && !air ? Math.abs(Math.sin(k)) * 1.6 : 0, F = y + 7, B = F - 7 - up, tilt = air ? (-o.vy / ONE) * 0.6 : 0;
      const at = (u, v) => [x + u * d, B + v - (u * tilt) / 8], shape = (pts, color) => poly(g, pts.map(([u, v]) => at(u, v)), color);
      const leg = (u, n) => { const s = air ? (u > 0 ? 3 : -3) : run ? Math.sin(k + n) * 3 : 0; return [[u - 1.5, 1], [u + 1.5, 1], [u + 1.5 + s, 6.6 + up], [u - 1 + s, 6.6 + up]]; };
      const wag = Math.sin(f * 0.7) * 2.4, parts = [
        [leg(-4, 2), '#8f9cc4'], [leg(3, 5), '#8f9cc4'], [[[-6, -1], [-10 + wag * 0.4, -7 + wag], [-7.4, -6], [-4, -3]], '#ffffff'],
        [[[-7, -3], [-3, -4.6], [4, -4], [6, 0], [3, 3], [-5, 3], [-7.4, 0]], '#ffffff'], [[[-5, -4], [0, -4.6], [1, -1], [-4, 0]], '#2a3364'], [leg(-5, 0), '#ffffff'], [leg(4, 3), '#ffffff'],
        [[[2, -11], [7, -11.4], [10.4, -7], [12, -5], [10, -2.6], [4, -2.4], [1.6, -6]], '#ffffff'], [[[5, -11], [8.4, -10], [9, -6.6], [6, -6]], '#2a3364'], [[[1, -11.6], [4.6, -11], [3.6, -3], [0, run ? -4.4 : -2.4]], '#2a3364'],
      ];
      g.globalAlpha = 0.85;
      for (const [pts] of parts) { const m = pts.reduce((q, [u, v]) => [q[0] + u / pts.length, q[1] + v / pts.length], [0, 0]); shape(pts.map(([u, v]) => [u + Math.sign(u - m[0]), v + Math.sign(v - m[1])]), '#0c1024'); }
      for (const [pts, color] of parts) shape(pts, color);
      const dot = (u, v, color, w) => { const [a, b] = at(u, v); g.fillStyle = color; g.fillRect(Math.round(a - w / 2), Math.round(b), w, w); };
      dot(7.4, -8.4, '#ffca48', 2); dot(11, -6, '#0c1024', 2); if (o.act === 2) shape([[8, -3], [11.4, -4], [9, -0.6]], '#ff7a90'); g.globalAlpha = 1;
      lit.globalAlpha = 0.09 + 0.03 * Math.sin(f * 0.1); poly(lit, ngon(x, y - 1, 13, 12, 0), '#5ab4ff'); lit.globalAlpha = 1;
    }
    const ringing = (x, y, age, c) => { lit.globalAlpha = 0.6; outline(lit, ngon(x, y, 9 + (age % 3) * 2, 12, 0), c.hot, 1); lit.globalAlpha = 1; };
    return { effect, calm, follow, trail, under, thing };
  }
  root.WigglesArt = { create };
})(self);
