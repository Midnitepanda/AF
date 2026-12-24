// What Bogwick leaves on the screen: his tongue, water, slime and lily pads. render.js calls these.
// Each function gives back 1 when it took care of something, so render.js doesn't look any further.
(function (root) {
  'use strict';
  const { Skins } = root, { ONE, MAP, FIGHTERS } = root.Sim, { DEEP } = root.Bogwick, TAU = Math.PI * 2;

  function create(T) {
    const { g, lit, burst, ring, line, flash, say, jolt, punch, poly, outline, ngon, crater, rnd, pick, skinOf, add, now } = T;
    const paint = (i, hex, part = 'body') => Skins.color('bogwick', skinOf(i), part, hex);
    const water = (i) => [paint(i, '#1f86c8', 'drop'), paint(i, '#5ce8ff', 'drop'), paint(i, '#e4fdff', 'drop')];
    const leaf = (i) => [paint(i, '#17321f', 'hat'), paint(i, '#2d6636', 'hat'), paint(i, '#5ea348', 'hat'), paint(i, '#b9e070', 'hat')];
    const wet = (x, y, n, i, more) => burst(x, y, n, water(i), Object.assign({ speed: 4, angle: -Math.PI / 2, spread: 1.4, grav: 0.24, size: 3, life: 28 }, more));

    // A pink ribbon that sags a little, thicker at both ends, with a sticky ball on the tip.
    function tongue(x0, y0, x1, y1, bend = 0, tip = 3.4) {
      const n = 10, len = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
      const mid = Array.from({ length: n + 1 }, (_, k) => { const u = k / n, s = Math.sin(u * Math.PI) * bend; return [x0 + (x1 - x0) * u + nx * s, y0 + (y1 - y0) * u + ny * s, 1.3 + Math.abs(u - 0.45) * 1.7]; });
      const strip = (more, off) => mid.map(([x, y, w]) => [x + nx * (w + more) + off * nx, y + ny * (w + more) + off * ny]).concat(mid.slice().reverse().map(([x, y, w]) => [x - nx * (w + more) + off * nx, y - ny * (w + more) + off * ny]));
      poly(g, strip(1.2, 0), '#4a0f22'); poly(g, ngon(x1, y1, tip + 1.3, 8, 0.4), '#4a0f22');
      poly(g, strip(0, 0), '#ff6a88'); poly(g, strip(-0.8, -0.6), '#ffb0be'); poly(g, ngon(x1, y1, tip, 8, 0.4), '#ff6a88'); poly(g, ngon(x1 - 0.8, y1 - 0.8, tip * 0.5, 6, 0.4), '#ffd6dd');
    }
    // A blob of water, wobbling
    function blob(x, y, r, i, dark) {
      const [a, b, c] = water(i), f = now(), pts = (k) => Array.from({ length: 12 }, (_, n) => { const t = (n * TAU) / 12, q = r * k * (1 + 0.08 * Math.sin(f * 0.4 + n * 2.1)); return [x + Math.cos(t) * q, y + Math.sin(t) * q]; });
      poly(g, pts(1.14), '#0c1024'); poly(g, pts(1), a); poly(g, pts(0.8), b); poly(g, [[x - r * 0.5, y - r * 0.1], [x - r * 0.3, y - r * 0.55], [x + r * 0.1, y - r * 0.6], [x - r * 0.2, y - r * 0.25]], c);
      if (dark) { poly(g, ngon(x + r * 0.15, y + r * 0.15, r * 0.34, 5, f * 0.2), '#3a1226'); poly(lit, ngon(x + r * 0.15, y + r * 0.15, r * 0.2, 5, f * 0.2), '#ff6a88'); } // what he swallowed
      lit.globalAlpha = 0.3; poly(lit, pts(1.1), a); lit.globalAlpha = 1;
    }

    function effect(e, x, y, look, me) {
      const i = e.player, feet = me.y / ONE, big = e.big | 0, [, blue, white] = water(i);
      switch (e.fx) {
        case 'lick': line(x + e.dir * 30, y - 3, 0, 60, 7, '#ff6a88', 3); jolt(1.5); return 1;
        case 'stick': ring(x, y, 2, 16, 10, '#ffb0be', 1, 3); burst(x, y, 9, ['#ff6a88', '#ffd6dd', '#ffffff'], { speed: 2.6, life: 16 }); jolt(3); return 1;
        case 'slurp': ring(x + e.dir * 18, y, 24, 5, 10, '#ffb0be', 1, 2); burst(x + e.dir * 18, y, 10, ['#ff6a88', '#ffffff'], { speed: 3 }); jolt(4); return 1;
        case 'spring': wet(x, feet, 14, i, { spread: 2.2, speed: 3.2 }); ring(x, feet, 4, 30, 12, blue, 0.3, 3); jolt(2); return 1;
        case 'letgo': ring(x, y, 4, 22, 11, '#ffb0be', 1, 2); return 1;
        case 'splat': wet(x + e.dir * 10, feet, 18, i, { spread: 2.4, speed: 3.6 }); burst(x, feet, 10, ['#b9e070', '#5ea348'], { speed: 2.6, angle: -Math.PI / 2, spread: 2, grav: 0.2 }); jolt(4); return 1;
        case 'slip': burst(x, y, 16, ['#b9e070', '#e6ffb0', '#5ea348'], { speed: 3.2, angle: -Math.PI / 2, spread: 2, grav: 0.2 }); say(x, y - 34, 'Slip!', '#d6f59a', 44); jolt(4); return 1;
        case 'puffed': ring(x, y, 30, 10, 12, white, 1, 3); burst(x, y, 12, [white, blue], { speed: 2.4 }); return 1;
        case 'splash':
          crater(x, feet, look); wet(x, feet, 34 + big, i, { speed: 6.4 + big * 0.05, spread: 1.5, size: 4, life: 44 }); wet(x, feet, 20, i, { speed: 5, spread: 2.8, size: 3 });
          ring(x, feet, 6, 50 + big, 18, white, 0.26, 4); ring(x, feet, 4, 36 + big, 24, blue, 0.26, 3); flash(x, y, 80 + big, blue, 10); jolt(9 + big / 6); punch(0.02 + big / 2000); return 1;
        case 'sprout': burst(x, y, 16, [...leaf(i).slice(2), '#ffffff'], { speed: 2.6, life: 20 }); ring(x, y, 3, 24, 13, leaf(i)[3], 0.4, 2); return 1;
        case 'boing': ring(x, y, 5, 34, 13, leaf(i)[3], 0.3, 3); wet(x, y, 12, i, { speed: 3 }); for (const d of [-8, 8]) line(x + d, y - 22, -Math.PI / 2, 44, 9, white, 2); jolt(3); return 1;
        case 'plop': wet(x, y, 14, i, { speed: 2.6 }); burst(x, y, 10, leaf(i), { speed: 2, glow: 0, grav: 0.18 }); return 1;
        case 'gulp': ring(x + e.dir * 14, y - 6, 26, 3, 11, big ? '#ffb0be' : blue, 1, 3); burst(x + e.dir * 12, y - 6, 12, [white, blue], { speed: 2.2, life: 14 }); if (big) { say(x, y - 34, 'Gulp!', '#ffd6dd', 46); jolt(5); } return 1;
        case 'spit': wet(x + e.dir * 16, y - 6, big ? 24 : 12, i, { angle: e.dir > 0 ? 0 : Math.PI, spread: 0.8, speed: 5, grav: 0.1 }); ring(x + e.dir * 16, y - 6, 3, big ? 34 : 20, 11, white, 1, 3); jolt(big ? 7 : 3); if (big) punch(0.02); return 1;
        case 'yum': say(x, y - 14, 'Yum!', '#d6f59a', 50); burst(x, y, 16, ['#7ee06a', '#d6f59a', '#ffffff'], { speed: 2.4, grav: -0.03, life: 26 }); ring(x, y, 3, 22, 13, '#d6f59a', 1, 2); return 1;
        case 'chomp': burst(x, y, 18, ['#ffffff', '#ff8ab0', leaf(i)[2]], { speed: 3.6 }); ring(x, y, 24, 5, 10, '#ffffff', 1, 3); jolt(6); return 1;
        case 'pop': wet(x, y, 12, i, { spread: TAU, speed: 2.8, size: 2 }); ring(x, y, 2, 16, 10, white, 1, 2); return 1;
        case 'toxin': burst(x, y, 16, ['#d8ffb0', '#7ed65a', '#3c9a3a'], { speed: 2.6, grav: -0.05, life: 26 }); say(x, y - 30, 'Poison!', '#d8ffb0', 48); return 1;
        case 'wet': wet(x, y, big ? 34 : 18, i, { spread: TAU, speed: big ? 5 : 3.6, size: big ? 4 : 3 }); ring(x, y, 4, big ? 44 : 26, 13, white, 1, 3); jolt(big ? 7 : 3); return 1;
        case 'flood': say(x, y - 50, 'Ribbit.', white, 70); jolt(20); punch(0.08); flash(x, y, 220, blue, 22); ring(x, feet, 6, 170, 28, white, 0.22, 5); ring(x, feet, 4, 120, 34, blue, 0.22, 4); wet(x, feet, 70, i, { speed: 9, spread: 1.8, size: 5, life: 54 }); return 1;
      }
      return 0;
    }

    // Once per step
    function follow(p, x, y, c, m, s) {
      const id = m && m.id, t = p.time, i = s.players.indexOf(p), [deep, blue, white] = water(i), h = FIGHTERS.bogwick.h;
      if (p.belly && s.frame % 14 === 0) add({ x: x + p.face * rnd(8, 14), y: y - 18, vx: p.face * 0.2, vy: 0.3, life: 18, color: blue, grav: 0.12, drag: 1, glow: 1, size: 2 }); // drips
      if (p.swim && s.frame % 5 === 0) add({ x: x + rnd(-8, 8), y: y - rnd(4, h), vx: rnd(-0.2, 0.2), vy: -rnd(0.5, 1.1), life: 24, color: white, grav: 0, drag: 1, glow: 1, size: 2 });
      if (id === 'tongue' && p.stage === 2 && t % 3 === 0) add({ x, y: y - 6, vx: 0, vy: 0.2, life: 16, color: pick([blue, white]), grav: 0.05, drag: 1, glow: 1, size: 2 });
      if (id === 'slide' && p.stage === 1 && p.ground && t % 2) burst(x + p.face * 18, y, 3, [blue, white, '#b9e070'], { speed: 3.2, angle: -Math.PI / 2 - p.face * 0.9, spread: 0.7, grav: 0.22, life: 18, size: 2 });
      if (id === 'cannon' && p.stage === 1 && t > 6) { burst(x + rnd(-10, 10), y - 26, 3, [white, blue], { speed: 1.4, angle: -Math.PI / 2, spread: 0.6, life: 16 }); }
      if (id === 'cannon' && !p.stage && p.charge && t % 2) { const a = rnd(0, TAU); add({ x: x + Math.cos(a) * 30, y: y - 14 + Math.sin(a) * 30, vx: -Math.cos(a) * 2, vy: -Math.sin(a) * 2, life: 12, color: pick([white, blue]), grav: 0, drag: 1, glow: 1, size: 2 }); }
      if (id === 'gulp' && !p.stage && t > 4) for (let k = 0; k < 2; k++) { const u = rnd(24, 56), v = rnd(-22, 20); add({ x: x + p.face * (12 + u), y: y - 18 + v, vx: -p.face * u / 11, vy: -v / 11, life: 11, color: pick(['#ffffff', white, blue]), grav: 0, drag: 1, glow: 1, size: pick([1, 2, 3]) }); }
      if (id === 'flood' && t > 8 && t < 34) { jolt(1 + (t - 8) / 9); for (let k = 0; k < 4; k++) add({ x: x + rnd(-90, 90), y: MAP.ground, vx: 0, vy: -rnd(1, 3.4), life: 26, color: pick([deep, blue, white]), grav: -0.02, drag: 1, glow: 1, size: pick([2, 3]) }); }
      if (id === 'heavyup' && t > 6 && t < 26) burst(x + p.face * 6, y - 30, 3, [white, blue], { speed: 6, angle: -Math.PI / 2, spread: 0.4, grav: 0.26, life: 22 }); // the spout
      if (id === 'light3' && t === 9) wet(x + p.face * 30, y - 16, 10, i, { angle: p.face > 0 ? 0 : Math.PI, spread: 1.2, speed: 3 });
    }
    const MINE = { tongue: 1, slime: 1, pad: 1, glob: 1, splash: 1, tide: 1, flood: 1, wave: 1, fly: 1, tad: 1 };
    function trail(o, x, y) {
      if (!MINE[o.type]) return 0;
      if (o.type === 'glob' && o.age % 2) wet(x, y, 1, o.maker, { speed: 0.6, spread: TAU, grav: 0.1, life: 18 });
      if (o.type === 'wave' && o.age % 2) wet(x, y, 1, o.maker, { speed: 2 });
      if (o.type === 'tide') wet(x, y - 10, 3, o.maker, { speed: 3, spread: 1.6 });
      if (o.type === 'pad' && o.age % 26 === 0) wet(x + rnd(-12, 12), y + 4, 1, o.maker, { speed: 0, life: 20, size: 2 });
      return 1;
    }

    // Over the fighter: the tongue, from his mouth to wherever it is. mouth: where that is on the screen.
    function over(p, x, y, mouth, s, reach) {
      const m = p.move ? root.Sim.MOVES[p.move] : null, id = m && m.id, t = p.time, tx = p.tx / ONE, ty = p.ty / ONE, i = s.players.indexOf(p);
      const [mx, my] = mouth;
      if (id === 'tongue') {
        if (p.stage === 0 && t > 7) tongue(mx, my, tx, ty, Math.sin(t * 1.4) * 5);
        else if (p.stage === 1 || p.stage === 4) tongue(mx, my, tx, ty, p.stage === 1 && t < 7 ? Math.sin(t * 2) * 3 : 0, 4.4);
        else if (p.stage === 2 || p.stage === 3) tongue(mx, my, tx, ty, 0, 4);
        else if (p.stage === 5 && t < 8) { const k = (1 - t / 8) ** 2; tongue(mx, my, mx + (tx - mx) * k, my + (ty - my) * k, Math.sin(t * 1.9) * 9 * k); }
      } else if ((id === 'side' || id === 'throw') && !p.stun && reach) { // the quick one
        const k = t < reach.start - 2 ? 0 : t < reach.start + reach.on ? Math.min(1, (t - reach.start + 3) / 3) : Math.max(0, 1 - (t - reach.start - reach.on) / 5);
        const foe = s.players[1 - i], far = id === 'throw' && p.landed ? Math.abs(foe.x - p.x) / ONE : reach.far;
        if (k > 0) tongue(mx, my, mx + (x + p.face * far - mx) * k, my + 4 * k, Math.sin(t * 1.3) * 5 * k);
      }
      if (p.block) { // a wall of water behind the staff
        const f = now(), [deep, , white] = water(i), pts = Array.from({ length: 9 }, (_, k) => { const a = -1.25 + k * 0.31, r = 24 + Math.sin(f * 0.3 + k * 1.7); return [x + p.face * Math.cos(a) * r, y - 15 + Math.sin(a) * r]; });
        poly(lit, pts, deep, 0.35); lit.globalAlpha = 0.7; lit.strokeStyle = white; lit.lineWidth = 1; lit.beginPath(); pts.forEach(([u, v], k) => (k ? lit.lineTo(u, v) : lit.moveTo(u, v))); lit.stroke(); lit.globalAlpha = 1;
      }
    }

    function thing(o, x, y, c, me, left) {
      if (!MINE[o.type]) return 0;
      const f = now(), i = o.maker, [deep, blue, white] = water(i);
      switch (o.type) {
        case 'glob': blob(x, y, o.w * 0.95, i, o.act); break;
        case 'slime': {
          if (left < 60 && f % 8 < 3) break;
          const a = Math.min(1, o.age / 6), w = 13 * a, Y = y + 2;
          poly(g, [[x - w, Y], [x - w * 0.6, Y - 3], [x + (o.act - 1) * 4, Y - 4 - o.act], [x + w * 0.7, Y - 3], [x + w, Y], [x + w * 0.4, Y + 2], [x - w * 0.5, Y + 2]], '#24502c'); poly(g, [[x - w * 0.8, Y], [x - w * 0.5, Y - 2], [x + w * 0.6, Y - 2], [x + w * 0.8, Y]], '#8fd45a');
          poly(lit, [[x - w * 0.5, Y - 2], [x + Math.sin(f * 0.08 + o.act) * 4, Y - 3], [x + w * 0.4, Y - 2]], '#e6ffb0', 0.8); break;
        }
        case 'pad': {
          if (left < 90 && f % 10 < 4) break;
          const [l1, l2, l3, l4] = leaf(i), k = Math.min(1, o.age / 8), give = o.zap ? Math.sin(o.zap * 1.1) * o.zap * 0.4 : Math.sin(f * 0.06 + o.x) * 0.8, w = 20 * k, Y = y + give + (o.held ? 2 : 0);
          poly(g, [[x - w - 1, Y - 1], [x - w * 0.7, Y - 4], [x + w * 0.7, Y - 4], [x + w + 1, Y - 1], [x + w * 0.5, Y + 6], [x - w * 0.5, Y + 6]], '#0c1024');
          poly(g, [[x - w, Y - 1], [x - w * 0.5, Y + 5], [x + w * 0.5, Y + 5], [x + w, Y - 1]], l1); poly(g, [[x - w, Y - 1], [x - w * 0.7, Y - 3], [x + w * 0.3, Y - 3], [x + w * 0.1, Y], [x + w * 0.5, Y - 3], [x + w * 0.7, Y - 3], [x + w, Y - 1], [x + w * 0.6, Y + 2], [x - w * 0.6, Y + 2]], l2);
          poly(g, [[x - w * 0.9, Y - 1], [x - w * 0.65, Y - 3], [x + w * 0.25, Y - 3], [x, Y]], l3); poly(lit, [[x - w * 0.7, Y - 3], [x + w * 0.2, Y - 3], [x - w * 0.2, Y - 2]], l4, 0.6);
          for (const [u, len] of [[-9, 9], [-2, 15], [6, 11]]) poly(g, [[x + u - 1, Y + 4], [x + u + 1, Y + 4], [x + u + Math.sin(f * 0.07 + u) * 3, Y + 4 + len * k]], l1); // roots
          const F = x - w * 0.55; // a flower, sharp petals
          for (const [u, v] of [[-5, -6], [-2, -9], [2, -9], [5, -6]]) poly(g, [[F - 2, Y - 3], [F + u * k, Y - 3 + v * k], [F + 2, Y - 3]], Math.abs(u) > 3 ? '#ff8ab0' : '#ffd6e6');
          poly(lit, ngon(F, Y - 5, 1.6, 6, 0), '#ffe14a');
          if (me.c_snap) { // teeth all along the edge, snapping shut when it bites
            const up = o.zap && o.wait ? 9 : 5 + Math.sin(f * 0.1) * 1.2;
            for (let u = -16; u <= 16; u += 5) { poly(g, [[x + u - 2.6, Y - 2], [x + u * 0.94, Y - 3 - up], [x + u + 2.6, Y - 2]], '#0c1024'); poly(g, [[x + u - 1.6, Y - 2], [x + u * 0.94, Y - 1 - up], [x + u + 1.6, Y - 2]], '#fff4d8'); }
          }
          if (!o.held) poly(lit, ngon(x, Y + 1, w, 12, 0).map(([u, v]) => [u, Y + 1 + (v - Y - 1) * 0.3]), l3, 0.18); break;
        }
        case 'splash': {
          const k = o.age / o.life, base = y + o.h, tall = o.h * 2.1 * Math.sin(Math.min(1, k * 1.5) * Math.PI * 0.72), a = 1 - k * k;
          for (const [q, color] of [[1.12, '#0c1024'], [1, deep], [0.74, blue], [0.4, white]]) {
            const w = o.w * (0.55 + k * 0.6) * q, n = 5, pts = [[x - w, base]];
            for (let j = 0; j <= n * 2; j++) { const u = j / n - 1, edge = 0.45 + Math.abs(u) * 0.55; pts.push([x + u * w * 1.12, base - tall * q * (j % 2 ? 0.34 : edge) - (j % 2 ? 0 : (j * 37 + o.age * 3) % 5)]); }
            pts.push([x + w, base]); poly(g, pts, color, a * (q > 1 ? 0.7 : 0.95));
          }
          break;
        }
        case 'tide': {
          const d = o.vx < 0 ? -1 : 1, base = MAP.ground, h = 58 * Math.min(1, o.age / 7), q = Math.sin(f * 0.5) * 2;
          const wave = (k) => [[x - d * 46 * k, base], [x - d * 26 * k, base - h * 0.34 * k], [x - d * 8 * k, base - h * 0.84 * k], [x + d * 10 * k, base - (h + q) * k], [x + d * 27 * k, base - h * 0.82 * k], [x + d * 20 * k, base - h * 0.66 * k], [x + d * 11 * k, base - h * 0.62 * k], [x + d * 10 * k, base - h * 0.3 * k], [x + d * 18 * k, base]];
          poly(g, wave(1.05), '#0c1024'); poly(g, wave(1), deep); poly(g, wave(0.82), blue, 0.9); outline(lit, wave(1).slice(2, 6), white, 2); break;
        }
        case 'wave': {
          const d = o.vx < 0 ? -1 : 1, base = y + 13, h = 27 * Math.min(1, o.age / 4) * Math.min(1, left / 8), pts = (k) => [[x - d * 20 * k, base], [x - d * 9 * k, base - h * 0.5 * k], [x + d * 3 * k, base - h * k], [x + d * 13 * k, base - h * 0.76 * k], [x + d * 6 * k, base - h * 0.5 * k], [x + d * 9 * k, base]];
          poly(g, pts(1.1), '#0c1024'); poly(g, pts(1), deep); poly(g, pts(0.74), blue); outline(lit, pts(1).slice(1, 4), white, 1); break;
        }
        case 'fly': {
          const w = f % 4 < 2 ? 4 : 1.4, d = o.vx < 0 ? -1 : 1;
          poly(g, ngon(x, y, 3.4, 6, 0), '#0c1024'); poly(g, ngon(x, y, 2.4, 6, 0), '#3a4a2a'); for (const q of [-1, 1]) poly(g, [[x, y - 1], [x + q * 5, y - 2 - w], [x + q * 2, y]], '#e8f6ff', 0.85);
          g.fillStyle = '#ff5a4a'; g.fillRect(Math.round(x + d * 2), Math.round(y - 1), 1, 1); lit.globalAlpha = 0.35 + 0.15 * Math.sin(f * 0.12); poly(lit, ngon(x, y, 8, 10, 0), '#b9e070'); lit.globalAlpha = 1; break;
        }
        case 'tad': {
          const a = Math.atan2(o.vy, o.vx || 1), cx = Math.cos(a), sy = Math.sin(a), at = (u, v) => [x + cx * u - sy * v, y + sy * u + cx * v], q = Math.sin(f * 0.6 + o.slot * 2) * 3, main = paint(i, '#ea6420'), light = paint(i, '#ff9c3c');
          poly(g, [at(-2, -3), at(-12, q - 1), at(-12, q + 1), at(-2, 3)], '#0c1024'); poly(g, [at(6, 0), at(3, -4.6), at(-3, -4), at(-5, 0), at(-3, 4), at(3, 4.6)], '#0c1024');
          poly(g, [at(-2, -2), at(-10, q), at(-2, 2)], main); poly(g, [at(5, 0), at(2.4, -3.4), at(-3, -3), at(-4, 0), at(-3, 3), at(2.4, 3.4)], main); poly(g, [at(4, -1), at(2, -3), at(-2, -2.4), at(0, -1)], light);
          const [u, v] = at(2, -1); g.fillStyle = '#ffffff'; g.fillRect(Math.round(u), Math.round(v), 1, 1); lit.globalAlpha = 0.16; poly(lit, ngon(x, y, 8, 10, 0), blue); lit.globalAlpha = 1; break;
        }
        case 'flood': {
          const level = MAP.ground - o.time, a = 0.34, top = [];
          for (let u = 0; u <= 564; u += 12) top.push([u, level + Math.sin(u * 0.045 + f * 0.09) * 2.2 + Math.sin(u * 0.11 - f * 0.06) * 1.2]);
          const body = [...top, [564, 300], [0, 300]];
          poly(g, body, deep, a); poly(lit, body, deep, 0.1);
          g.globalAlpha = 0.9; g.strokeStyle = white; g.lineWidth = 1; g.beginPath(); top.forEach(([u, v], k) => (k ? g.lineTo(u, v) : g.moveTo(u, v))); g.stroke();
          g.globalAlpha = 0.5; g.strokeStyle = blue; g.beginPath(); top.forEach(([u, v], k) => (k ? g.lineTo(u, v + 3) : g.moveTo(u, v + 3))); g.stroke(); g.globalAlpha = 1;
          for (let n = 0; n < 9; n++) { const u = ((n * 71 + f * (0.3 + (n % 3) * 0.2)) % 600) - 20, v = level + 9 + ((n * 23) % Math.max(1, DEEP - 14)); if (v < MAP.ground + 6) poly(lit, [[u, v], [u + 22, v - 2], [u + 44, v], [u + 22, v + 1]], blue, 0.22); } // light under water
          break;
        }
      }
      return 1;
    }
    return { effect, follow, trail, over, thing };
  }
  root.BogwickArt = { create };
})(self);
