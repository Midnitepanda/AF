// Every special move and everything it leaves in the arena.
//
// A special is a small timeline. Its numbers sit at the top of each entry, and run(c) is called
// once per step with c.t = steps since it started. Like sim.js, this file must stay exact:
// whole numbers only, no Math.random(), no clock.
//
// cool: how long until this button works again, counted from the press. follow: a second press, so it doesn't rest.
// wait: a second press that does rest a little, from one to the next.
// total: how long the move lasts. safe: when nothing can hit you. armor: when hits don't stop you.
// hits: windows that can hit. at [from, to]; box [back, front, low, high] in map pixels from your feet,
// where front is the way you face. every: hits again and again. drag: carries the enemy along.
// out: pushes away from you. bounce: they bounce off the floor. splat: they stick to a wall for a moment.
(function (root) {
  'use strict';
  const Wiggles = typeof module !== 'undefined' ? require('./wiggles.js') : root.Wiggles, Bogwick = typeof module !== 'undefined' ? require('./bogwick.js') : root.Bogwick, Tribbles = typeof module !== 'undefined' ? require('./tribbles.js') : root.Tribbles, Fox = typeof module !== 'undefined' ? require('./fox.js') : root.Fox, Crow = typeof module !== 'undefined' ? require('./crow.js') : root.Crow;

  function build(K) {
    const { ONE, px, div, clamp, toward, IN, FIGHTERS, MAP } = K;
    const SILK = 6, BALL_MAX = 3; // silk is stored in halves
    const ballSize = (n) => 5 + n * 3;
    const AIM = [[150, -207], [207, -150], [243, -79], [256, 0], [243, 79], [207, 150], [150, 207]];
    const away = (a, b) => (b.x >= a.x ? 1 : -1);
    // A speed of `speed` toward (dx, dy).
    function toward2(dx, dy, speed) {
      const x = dx >> 4, y = dy >> 4, len = Math.max(1, Math.floor(Math.sqrt(x * x + y * y)));
      return [div(x * speed, len), div(y * speed, len)];
    }
    const mid = (p) => p.y - ((FIGHTERS[p.kind].h * ONE) >> 1);
    const mine = (c, type) => c.s.things.filter((o) => o.type === type && o.maker === c.i);
    const inside = (x) => clamp(x, 44 * ONE, 496 * ONE);
    function boom(c, x, y, more) { c.spawn('boom', x, y, more); }
    // A copy of a fighter doing one of their basic attacks. share: how much of the damage it does.
    function swing(k, share) {
      const { o, me } = k;
      o.time++;
      const box = K.normalBox({ kind: me.kind, face: o.face, x: o.x, y: o.y + o.h * ONE, move: o.act, time: o.time });
      if (!box || o.done || !k.touches(box)) return;
      const m = K.moveOf(me.kind, o.act);
      if (k.hurt({ damage: div(m.damage * share, 100), stun: m.stun, push: m.push, bounce: m.bounce }, o.face)) o.done = 1;
    }
    // Does the enemy stand on the line between two things?
    function crosses(k, a, b) {
      for (let n = 1; n < 32; n++) {
        const x = (a.x + div((b.x - a.x) * n, 32)) >> 8, y = (a.y + div((b.y - a.y) * n, 32)) >> 8;
        if (k.touches({ x0: x - 2, x1: x + 2, y0: y - 2, y1: y + 2 })) return true;
      }
      return false;
    }

    const SPECIALS = {
      // ---------------------------------------------------------------- Victor
      clone: {
        name: 'Shadow clone', total: 20, cool: 600,
        pick: (c) => (mine(c, 'clone').length ? 'swap' : 'clone'),
        run(c) { if (c.t === 7) { c.spawn('clone', c.p.x, c.p.y - 17 * ONE, { face: c.p.face }); c.fx('smoke'); } },
      },
      swap: {
        name: 'Shadow swap', total: 13, safe: [2, 9], free: 1, follow: 1, wait: K.SWAP_REST,
        run(c) {
          const o = mine(c, 'clone')[0], p = c.p;
          c.hang();
          if (c.t !== 5 || !o) return;
          c.fx('smoke');
          const x = p.x, y = p.y;
          p.x = o.x; p.y = o.y + 17 * ONE; o.x = x; o.y = y - 17 * ONE;
          p.vx = 0; p.vy = 0; p.ground = 0; p.coyote = 0; p.face = away(p, c.foe);
          c.fx('smoke');
        },
      },
      cut: {
        name: 'Silent cut', total: 40, cool: 270, safe: [9, 15],
        run(c) {
          const { p, t, foe } = c, start = p.stage ? 3 : 9;
          c.hang(); p.vy = 0;
          if (t < start) p.vx = toward(p.vx, 0, px(0.8));
          if (t === start) { c.fx('dash', { dir: p.face }); p.marked = 0; }
          if (t >= start && t < start + 6) {
            p.vx = p.face * px(20);
            const f = FIGHTERS[p.kind], g = FIGHTERS[foe.kind], gap = (foe.x - p.x) * p.face;
            if (!p.marked && gap > -px(16) && gap < px(28) && foe.y > p.y - (f.h + 12) * ONE && foe.y - g.h * ONE < p.y + 8 * ONE) {
              const r = c.hurt({ damage: 14, stun: 30, push: [0, 0], hold: 1, multi: 1 }, p.face);
              if (r) p.marked = r === 'hit' || r === 'break' ? 2 : 1;
            }
          }
          if (t === start + 6) p.vx = p.face * px(1.4);
          // The cuts open up only when the sword clicks shut.
          const click = start + 13, last = p.stage === 2;
          if (p.marked === 2 && (t === click || t === click + 3)) { c.fx('slash', { at: foe, n: t }); c.hurt({ damage: 22, stun: 26, push: [0, 0], hold: 1, multi: 1 }, away(p, foe)); }
          if (p.marked === 2 && t === click + 6) {
            c.fx('slash', { at: foe, n: t, big: 1 });
            c.hurt(last ? { damage: 60, stun: 44, push: [1, 7.2] } : { damage: 40, stun: 34, push: [0.8, 3.6] }, away(p, foe));
          }
          // Press special again to go back through them, up to three times.
          if (c.press & IN.SPECIAL && p.marked && p.stage < 2 && t > start + 6) p.again = 1;
          if (p.again && t >= click + 8) { p.face = away(p, foe); c.go('cut', p.stage + 1); }
        },
      },
      cyclone: {
        name: 'Bamboo cyclone', total: 44, cool: 240, safe: [1, 6], rises: 1,
        hits: [
          { at: [6, 24], every: 4, box: [-30, 30, -6, 46], damage: 17, stun: 18, drag: 1, multi: 1 },
          { at: [27, 30], box: [-34, 38, -8, 52], damage: 52, stun: 40, push: [2.6, 5.8], out: 1 },
        ],
        run(c) {
          if (c.t === 5) { c.p.vy = -px(8.2); c.p.vx = c.p.face * px(1.7); if (c.p.c_grove) c.spawn('grove', c.p.x, c.p.y - 18 * ONE, {}); c.p.ground = 0; c.p.coyote = 0; c.fx('dust'); }
          if (c.t > 5 && c.t < 30) c.p.vy = Math.min(c.p.vy, px(1));
        },
      },
      still: {
        name: 'Still water', total: 38, cool: 270, counter: [3, 25],
        run(c) { if (c.t === 3) c.fx('stance'); },
        countered(c) {
          const { p, foe } = c;
          c.spawn('log', p.x, p.y - 14 * ONE, { vy: -px(2) });
          c.fx('smoke');
          p.x = inside(foe.x - foe.face * 22 * ONE); p.y = Math.max(foe.y - 34 * ONE, (MAP.ceiling + 40) * ONE);
          p.ground = 0; p.coyote = 0; p.vx = 0; p.vy = 0; p.face = away(p, foe);
          c.go('answer');
          if (p.c_water) p.cool3 = 0;
          c.fx('smoke');
        },
      },
      answer: {
        name: 'Counter', total: 30, safe: [0, 7],
        hits: [{ at: [6, 11], box: [-10, 46, -26, 48], damage: 115, stun: 44, push: [3.4, -7], bounce: 1, breaks: 1 }],
        run(c) { if (c.t < 12) { c.hang(); c.p.vy = 0; } if (c.t === 6) c.fx('slash', { at: c.foe, big: 1, n: 2 }); },
      },
      meteor: {
        name: 'Meteor belly', total: 100, cool: 270,
        hits: [
          { stage: 0, at: [9, 99], box: [-22, 22, -12, 32], damage: 62, stun: 44, push: [0.6, -8.5], bounce: 1, out: 1 },
          { stage: 1, at: [1, 5], box: [-68, 68, -2, 22], damage: 58, stun: 34, push: [1.6, 5.6], out: 1, breaks: 1 },
        ],
        run(c) {
          const { p, t } = c;
          if (!p.stage) {
            c.hang();
            if (p.c_belly && p.hitIt && p.bellies < 3) { // bounces off them, ready to do it again
              p.bellies++; p.cool3 = 0; p.airUsed &= ~8; p.vy = -px(7.6); p.vx = p.face * px(1.2); c.fx('dust'); c.end(); return;
            }
            if (t < 9) { p.vy = -px(1.2); p.vx = toward(p.vx, 0, px(0.4)); } else { p.vy = px(10.5); p.vx = p.face * px(1.6); }
            if (p.ground && t > 1) { p.stage = 1; p.time = 0; p.bits = 0; p.vx = 0; c.fx('crater'); }
          } else if (t >= 24) c.end();
        },
      },
      kunai: {
        name: 'Tag kunai', total: 22, cool: 330,
        pick: (c) => (mine(c, 'kunai').length ? 'snap' : 'kunai'),
        run(c) {
          if (c.t !== 8) return;
          const { p } = c, set = p.ground ? [[8.4, 0.3], [8, -1.5], [7.2, -3.2]] : [[7.6, 2.4], [6, 4.8], [3.6, 6.8]];
          for (const [vx, vy] of set) c.spawn('kunai', p.x + p.face * 14 * ONE, mid(p), { vx: p.face * px(vx), vy: px(vy) });
          c.fx('cast');
        },
      },
      snap: {
        name: 'Detonate', total: 16, free: 1, follow: 1,
        run(c) {
          if (c.t !== 5) return;
          for (const o of mine(c, 'kunai')) { o.life = o.age + 1; }
          c.fx('stance');
        },
      },
      hundred: {
        name: 'Hundred shadows', total: 999, safe: [1, 22], isSuper: 1,
        run(c) {
          const { p, t, foe } = c;
          c.hang(); p.vy = 0;
          if (!p.stage) {
            if (t < 11) p.vx = 0;
            if (t === 11) c.fx('dash', { dir: p.face });
            if (t >= 11 && t < 22) {
              p.vx = p.face * px(15);
              const gap = (foe.x - p.x) * p.face;
              if (gap > -px(20) && gap < px(30) && Math.abs(foe.y - p.y) < 40 * ONE) {
                const r = c.hurt({ damage: 30, stun: 135, push: [0, 0], pin: 112, quiet: 1 }, p.face);
                if (r === 'hit' || r === 'break') { p.stage = 1; p.time = 0; p.hidden = 1; p.vx = 0; c.fx('smoke'); }
                else if (r) p.vx = 0;
              }
            } else if (t >= 22) p.vx = toward(p.vx, 0, px(1));
            if (t > 46) c.end();
            return;
          }
          if (p.stage === 1) {
            p.vx = 0;
            if (t % 7 === 0 && t <= 84) { c.fx('slash', { at: foe, n: t, shadow: 1 }); c.hurt({ damage: 14, stun: 60, push: [0, 0], multi: 1, hold: 1, quiet: 1 }, t % 2 ? 1 : -1); }
            if (t === 88) { p.hidden = 0; p.x = foe.x; p.y = Math.max(foe.y - 120 * ONE, (MAP.ceiling + 38) * ONE); p.ground = 0; c.fx('smoke'); }
            if (t > 96) p.vy = px(13);
            if (t > 96 && (p.y >= foe.y - 30 * ONE || p.ground)) {
              c.hurt({ damage: 130, stun: 50, push: [2.4, -9], bounce: 1, quiet: 1 }, p.face);
              c.fx('crater', { big: 1 }); p.stage = 2; p.time = 0;
            }
            if (t > 130) c.end();
          } else if (t > 20) c.end();
        },
        safeStages: 1,
      },

      // ---------------------------------------------------------------- Evenfall
      moon: {
        name: 'Moon orb', total: 200, cool: 240,
        pick: (c) => (mine(c, 'moon').length ? null : 'moon'), // Twin Moons: the second one does everything mirrored
        run(c) {
          const { p, t } = c;
          c.hover();
          if (!p.stage && t === 10) { for (const g of p.c_twins ? [1, -1] : [1]) c.spawn('moon', p.x + g * p.face * 18 * ONE, mid(p), { vx: g * p.face * px(3), steer: 1, side: g }); c.fx('cast'); }
          if (!p.stage && t < 11) return;
          const moons = mine(c, 'moon');
          if (!p.stage && moons.length && (c.input & IN.SPECIAL) && t < 170) {
            // While you hold special, the arrows fly the orb instead of you.
            const up = c.input & IN.JUMP ? 1 : 0, down = c.input & IN.DOWN ? 1 : 0;
            const v = px(up !== down && c.dir ? 2.9 : 3.7);
            if (c.dir || up !== down) for (const o of moons) { o.vx = toward(o.vx, c.dir * o.side * v, px(0.34)); o.vy = toward(o.vy, (down - up) * v, px(0.34)); }
            return;
          }
          if (!p.stage) {
            p.stage = 1; p.time = 0;
            for (const o of moons) { o.steer = 0; if (t > 20) o.life = o.age + 1; }
          } else if (t > 11) c.end();
        },
      },
      feathers: {
        name: 'Razor feathers', total: 26, cool: 330,
        run(c) {
          c.hover();
          if (c.t !== 8) return;
          const { p } = c;
          [[5.4, -3.6], [6.2, -1.8], [6.6, 0], [6.2, 1.6], [5, 2.8]].forEach(([vx, vy], k) =>
            c.spawn('feather', p.x + p.face * 10 * ONE, mid(p), { vx: p.face * px(vx), vy: px(vy), slot: k }));
          c.fx('cast');
        },
      },
      gale: {
        name: 'Updraft', total: 24, cool: 330, rises: 1,
        run(c) {
          const { p } = c;
          if (c.t !== 6) return;
          c.spawn('tornado', p.x, Math.min(p.y, MAP.ground * ONE) - 42 * ONE, {});
          p.vy = -px(7.4); p.ground = 0; p.coyote = 0; c.fx('dust');
        },
      },
      rune: {
        name: 'Rune mine', total: 21, cool: 240,
        run(c) {
          c.hover();
          if (c.t === 9) { c.spawn('rune', inside(c.p.x + c.p.face * 22 * ONE), c.p.ground ? c.p.y - 10 * ONE : mid(c.p), {}); c.fx('cast'); }
        },
      },
      warp: {
        name: 'Owl warp', total: 20, cool: 390, safe: [3, 13],
        run(c) {
          const { p, foe } = c;
          c.hang(); p.vx = 0; p.vy = 0;
          if (c.t === 9 && p.c_trip && p.stage) { p.stage = 0; c.spawn('rune', inside(p.tx), p.ty, {}); }
          if (c.t !== 7) return;
          if (p.c_trip) p.cool4 >>= 1;
          c.fx('feathers');
          const runes = mine(c, 'rune').filter((o) => o.age > 30).sort((a, b) => Math.abs(a.x - foe.x) + Math.abs(a.y - foe.y) - Math.abs(b.x - foe.x) - Math.abs(b.y - foe.y) || b.age - a.age);
          if (runes.length) {
            // Both ends blow up: the mine you go to, and the spot you left.
            const o = runes[0];
            p.tx = p.x; p.ty = mid(p); p.stage = 1;
            boom(c, p.x, mid(p), { damage: 56, w: 28, h: 28, tint: 1 });
            p.x = o.x; p.y = Math.min(o.y + 12 * ONE, MAP.ground * ONE); o.burst = 1;
          } else {
            const up = c.input & IN.JUMP ? -1 : c.input & IN.DOWN ? 1 : 0;
            p.x = inside(p.x + (c.dir || (up ? 0 : -p.face)) * 84 * ONE);
            p.y = clamp(p.y + up * 74 * ONE, (MAP.ceiling + 30) * ONE, MAP.ground * ONE);
          }
          p.ground = 0; p.coyote = 0; p.face = away(p, foe);
          c.fx('feathers');
        },
      },
      nightfall: {
        name: 'Total nightfall', total: 44, safe: [1, 28], isSuper: 1,
        run(c) {
          c.hang(); c.p.vx = 0; c.p.vy = c.t < 16 ? -px(1.3) : 0;
          if (c.t === 1) { c.p.ground = 0; c.p.coyote = 0; }
          if (c.t === 22) { c.spawn('night', 282 * ONE, 60 * ONE, {}); for (const o of mine(c, 'rune')) o.burst = 1; }
        },
      },

      // ---------------------------------------------------------------- Dung Defeater
      ball: {
        name: 'Dung ball', total: 24, cool: 150, armorHold: 1,
        pick: (c) => (c.p.ball ? 'ball' : 'scoop'),
        run(c) {
          const { p, t } = c;
          if (!p.stage && t === 4) {
            if (c.input & IN.SPECIAL) {
              p.time = 3; p.charge++;
              if (p.charge > 8 && (p.charge - 8) % 20 === 0 && p.ball < BALL_MAX) { p.ball++; c.fx('grow'); }
              return;
            }
            if (p.charge > 8) { c.end(); return; }
            p.stage = 1;
          }
          if (t === 8 && p.c_comet && p.ball === BALL_MAX && !c.foe.trapped) {
            c.spawn('comet', p.x, mid(p) - 10 * ONE, {}); p.ball = 0; c.fx('cast');
          } else if (t === 8) { c.dropBall(p.face * px(p.ground ? 6.4 : 5.2), p.ground ? -px(2.4) : px(5), 1); c.fx('cast'); }
        },
      },
      scoop: {
        name: 'New dung ball', total: 28, cool: 60, free: 1,
        run(c) { if (c.t === 22) { for (const o of mine(c, 'dung')) o.burst = 1; c.p.ball = 1; c.fx('grow'); } },
      },
      roller: {
        name: 'Dung roller', total: 62, cool: 300, armor: [5, 48],
        pick: (c) => (c.p.ball ? 'roller' : 'hornrush'),
        hits: [
          { at: [9, 45], every: 7, box: [-14, 28, -4, 40], damage: 19, stun: 20, drag: 1, multi: 1 },
          { at: [47, 50], box: [-14, 38, -4, 46], damage: 62, stun: 40, push: [5, 4.8], splat: 1, breaks: 1 },
        ],
        run(c) {
          const { p, t } = c;
          if (t === 6) c.fx('dust');
          if (t >= 7 && t < 47) p.vx = p.face * px(4.6);
          if (t < 8 || t > 45) return;
          // Jump leaves the ball rolling without you. Special kicks it ahead.
          if (c.press & IN.JUMP) {
            c.dropBall(p.face * px(5), -px(1), 1); p.vy = -px(7); p.vx = -p.face * px(0.6); p.ground = 0; p.coyote = 0; p.buffer = 0; c.fx('dust'); c.end();
          } else if (c.press & IN.SPECIAL && t > 12) {
            c.dropBall(p.face * px(9), -px(1.4), 1); p.vx = p.face * px(1); c.fx('kick'); p.time = 52; p.wantFor = 0;
          }
        },
      },
      hornrush: {
        name: 'Horn rush', total: 40, cool: 240, armor: [4, 20],
        hits: [{ at: [8, 20], box: [-8, 38, 2, 40], damage: 88, stun: 40, push: [5.4, 4.2], splat: 1, breaks: 1 }],
        run(c) { if (c.t === 7) c.fx('dash', { dir: c.p.face }); if (c.t >= 7 && c.t < 20) c.p.vx = c.p.face * px(6.4); },
      },
      geyser: {
        name: 'Horn geyser', total: 42, cool: 270, armor: [2, 11], rises: 1,
        hits: [{ at: [8, 14], box: [-10, 38, 4, 74], damage: 78, stun: 44, push: [0.5, 7.8], breaks: 1 }],
        run(c) {
          const { p } = c;
          if (c.t !== 8) return;
          c.fx('geyser');
          p.vy = -px(5.4); p.vx = p.face * px(1.2); p.ground = 0; p.coyote = 0;
          if (p.ball) c.dropBall(p.face * px(0.7), -px(9), 1); // comes back down on their head
        },
      },
      quake: {
        name: 'Quake', total: 44, cool: 330, armor: [6, 14],
        run(c) {
          if (c.t !== 14) return;
          c.fx('crater');
          // Fault Line: on the ground, the spikes don't stop until the walls.
          const far = c.p.c_fault && c.p.ground === 1 ? 14 : 3;
          for (const g of [-1, 1]) for (let k = 0; k < far; k++) {
            const x = c.p.x + g * (k + 1) * 30 * ONE;
            if (k > 2 && x !== inside(x)) break;
            c.spawn('pillar', x, c.p.y, { delay: k * 6, tall: 34 + c.p.ball * 12, side: g, size: Math.max(1, c.p.ball) });
          }
        },
      },
      crash: {
        name: 'Boulder crash', total: 100, cool: 330, armor: [8, 60],
        hits: [{ stage: 0, at: [8, 99], box: [-20, 24, -16, 30], damage: 70, stun: 44, push: [1, -8.5], bounce: 1, out: 1, breaks: 1 }],
        run(c) {
          const { p, t } = c;
          if (!p.stage) {
            c.hang();
            if (t < 8) p.vy = -px(1); else { p.vy = px(9.5); p.vx = p.face * px(2.4); }
            if (p.ground && t > 1) {
              p.stage = 1; p.time = 0; p.vx = 0; c.fx('crater', { big: 1 });
              for (const g of [-1, 1]) [26, 54].forEach((d, k) => c.spawn('pillar', p.x + g * d * ONE, p.y, { delay: 2 + k * 6, tall: 30 + p.ball * 10, side: g, size: Math.max(1, p.ball) }));
            }
          } else if (t >= 26) c.end();
        },
      },
      shell: {
        name: 'Jade shell', total: 56, cool: 330, absorb: [3, 34],
        run(c) {
          if (c.t === 1) c.p.stored = 0;
          c.p.vx = toward(c.p.vx, 0, px(0.5));
          if (c.t === 3) c.fx('stance');
          if (c.t === 36) {
            const d = Math.min(180, 45 + c.p.stored);
            c.spawn('shock', c.p.x, mid(c.p), { damage: d, size: 1 + Math.min(3, div(c.p.stored, 40)) });
            c.fx('shock', { size: d });
          }
        },
      },
      world: {
        name: 'World roller', total: 52, safe: [1, 24], isSuper: 1,
        run(c) {
          const { p } = c;
          p.vx = toward(p.vx, 0, px(0.5));
          if (c.t === 22) { c.spawn('world', p.x + p.face * 6 * ONE, p.y - 44 * ONE, { vx: p.face * px(1), face: p.face }); c.fx('crater', { big: 1 }); }
        },
      },

      // ---------------------------------------------------------------- Narendra
      ballista: {
        name: 'Ballista', total: 24, cool: 70, free: 1,
        pick: (c) => (c.p.silk >= 2 ? 'ballista' : null),
        run(c) {
          const { p, t } = c;
          if (!p.stage && t === 1) p.aim = 3;
          if (!p.stage && t === 5) {
            if ((c.input & IN.SPECIAL) && p.charge < 80) {
              p.time = 4; p.charge++;
              if (!p.ground) { c.hang(); p.vy = toward(p.vy, px(0.7), px(0.5)); }
              if (p.charge > 8 && p.charge % 5 === 0) p.aim = clamp(p.aim + (c.input & IN.DOWN ? 1 : 0) - (c.input & IN.JUMP ? 1 : 0), 0, 6);
              if (p.charge === 30) c.fx('charged');
              return;
            }
            p.stage = 1;
          }
          if (t !== 7) return;
          const big = p.charge >= 30, [ax, ay] = AIM[p.aim], v = px(big ? 14 : 9.6);
          p.silk -= 2;
          // It leaves from the end of the ballista, which he turns toward where he aims.
          c.spawn(big ? 'spear' : 'bolt', p.x + p.face * 20 * ax, mid(p) - 2 * ONE + 20 * ay, { vx: p.face * div(ax * v, 256), vy: div(ay * v, 256) });
          if (big) p.vx = -p.face * px(3.4);
          c.fx('cast', { big: big ? 1 : 0 });
        },
      },
      line: {
        name: 'Silk line', total: 70, cool: 180, pulls: 1,
        run(c) {
          const { p, t, foe } = c;
          c.hang();
          if (!p.stage) {
            p.vx = toward(p.vx, 0, px(0.5)); p.vy = toward(p.vy, 0, px(0.6));
            if (t === 7) c.spawn('hook', p.x + p.face * 12 * ONE, mid(p), { vx: p.face * px(14) });
            if (t > 8 && !mine(c, 'hook').length) { p.stage = 3; p.time = 0; }
          } else if (p.stage === 1) { // reel them in
            p.vx = 0; p.vy = 0;
            if (foe.cocoon) { c.end(); return; } // through a web, and it wrapped them up
            const [vx, vy] = toward2(p.x + p.face * 24 * ONE - foe.x, p.y - foe.y, px(9.5));
            if (foe.stun && foe.x !== undefined && Math.abs(foe.x - p.x) > 32 * ONE && t < 30) { foe.vx = vx; foe.vy = vy - px(0.4); foe.ground = 0; foe.coyote = 0; } else { if (foe.stun) { foe.vx = 0; foe.vy = -px(2.2); foe.stun = Math.max(foe.stun, 22); } c.end(); }
          } else if (p.stage === 2) { // fly to the wall or web
            const dx = p.tx - p.x, dy = p.ty - mid(p), [vx, vy] = toward2(dx, dy, px(11));
            p.vx = vx; p.vy = vy; p.ground = 0; p.coyote = 0;
            if (Math.abs(dx) + Math.abs(dy) < 26 * ONE || t > 40 || t > 3 && p.wall) { p.vx >>= 1; p.vy = -px(3); p.airJumps = 1; p.airUsed = 0; c.end(); }
          } else if (t > 14) c.end();
        },
      },
      lift: {
        name: 'Silk lift', total: 36, cool: 200, rises: 1, safe: [2, 6],
        hits: [
          { at: [6, 20], every: 5, box: [-26, 26, -6, 34], damage: 20, stun: 18, drag: 1, multi: 1 },
          { at: [22, 25], box: [-28, 30, -6, 44], damage: 58, stun: 40, push: [0.8, 5] },
        ],
        run(c) {
          const { p, t } = c;
          if (t === 5) { p.vy = -px(9); p.vx = p.face * px(1); p.ground = 0; p.coyote = 0; c.fx('thread'); }
          if (t > 14 && (c.press & IN.SPECIAL)) { p.again = 1; p.wantFor = 0; }
          if (p.again && t > 24) c.go('drill'); // special again: dive
        },
      },
      drill: {
        name: 'Fang drill', total: 80,
        hits: [
          { stage: 0, at: [6, 79], every: 4, box: [-18, 22, -10, 26], damage: 18, stun: 18, drag: 1, multi: 1 },
          { stage: 1, at: [1, 4], box: [-42, 42, -2, 28], damage: 60, stun: 38, push: [1.4, 6], out: 1 },
        ],
        run(c) {
          const { p, t } = c;
          if (!p.stage) {
            c.hang();
            if (t < 6) { p.vy = -px(0.8); p.vx = 0; } else { p.vy = px(8.6); p.vx = p.face * px(4.2); }
            if (p.ground && t > 1) { p.stage = 1; p.time = 0; p.bits = 0; p.vx = 0; c.fx('crater'); }
          } else if (t > 18) c.end();
        },
      },
      web: {
        name: 'Web', total: 22, cool: 180,
        pick: (c) => (c.p.silk >= 2 ? 'web' : null),
        run(c) {
          const { p } = c;
          if (c.t !== 9) return;
          p.silk -= 2;
          c.spawn('web', inside(p.x + p.face * 38 * ONE), p.ground ? p.y - 24 * ONE : mid(p), p.c_loom ? { life: 900 } : {});
          c.fx('cast');
        },
      },
      nest: {
        name: 'Ballista nest', total: 26, cool: 480,
        pick: (c) => (c.p.silk >= 4 ? 'nest' : null),
        run(c) {
          const { p } = c;
          if (c.t !== 12) return;
          p.silk -= 4;
          c.spawn('nest', inside(p.x + p.face * 20 * ONE), p.ground ? p.y - 9 * ONE : mid(p), Object.assign({ face: p.face }, p.c_back ? { ride: 1, life: 800 } : null));
          c.fx('cast');
        },
      },
      royal: {
        name: 'Royal ballista', total: 84, safe: [1, 26], isSuper: 1,
        hits: [
          { at: [27, 55], every: 4, box: [10, 540, 2, 36], damage: 21, stun: 26, push: [8, 0.4], multi: 1, quiet: 1, hold: 1 },
          { at: [57, 60], box: [10, 540, 0, 40], damage: 95, stun: 60, push: [8, 2.6], splat: 1, breaks: 1, quiet: 1 },
        ],
        run(c) {
          c.hang(); c.p.vx = c.t > 26 && c.t < 58 ? -c.p.face * px(0.5) : 0; c.p.vy = 0;
          if (c.t === 57) c.fx('kick', { big: 1 });
        },
      },
    };

    // The special button alone, with left/right, up, down, and with block. [on the ground, in the air]
    const SLOTS = {
      victor: [['clone', 'clone'], ['cut', 'cut'], ['cyclone', 'cyclone'], ['still', 'meteor'], ['kunai', 'kunai']],
      evenfall: [['moon', 'moon'], ['feathers', 'feathers'], ['gale', 'gale'], ['rune', 'rune'], ['warp', 'warp']],
      defeater: [['ball', 'ball'], ['roller', 'roller'], ['geyser', 'geyser'], ['quake', 'crash'], ['shell', 'shell']],
      narendra: [['ballista', 'ballista'], ['line', 'line'], ['lift', 'lift'], ['web', 'web'], ['nest', 'nest']],
    };
    const SUPERS = { victor: 'hundred', evenfall: 'nightfall', defeater: 'world', narendra: 'royal' };

    // ------------------------------------------------------------------ Things
    // w, h: half sizes. life: steps. most: how many one player can have; the oldest goes first.
    // clash: attacks can destroy it. hit: what it does on touch. keep: stays after hitting.
    // step(k): k.o is the thing, k.me its owner, k.foe the other player.
    const offMap = (k) => { const { o } = k, y = o.y >> 8; return o.x < K.leftAt(y) * ONE || o.x > K.rightAt(y) * ONE || y > MAP.ground || y < MAP.ceiling - 10; };
    const fly = (k) => { k.o.x += k.o.vx; k.o.y += k.o.vy; };
    // Falls until it stands on something.
    function settle({ o }) {
      const foot = o.y + o.h * ONE;
      o.vy = Math.min(o.vy + px(0.5), px(9));
      const floor = K.floorBetween(o.x, foot, foot + o.vy), low = o.x < K.leftAt((foot >> 8) + 4) * ONE;
      const ground = K.groundAt(o.x);
      if (foot + o.vy >= ground) { o.y = ground - o.h * ONE; o.stuck = 1; if (ground > MAP.ground * ONE) o.life = o.age; } else if (floor) { o.y = (floor.y - o.h) * ONE; o.stuck = 1; } else if (low) o.stuck = 1; else o.y += o.vy;
      if (o.stuck) o.vy = 0;
    }
    const blast = (k) => boom(k, k.o.x, k.o.y, { damage: k.me.c_store ? 36 : 74, w: 26, h: 30, tint: 1, up: 1 }); // a rune mine
    // Is this Narendra pulling someone in on his silk line right now?
    function pullTo(k, x, y) { const { o, me } = k; me.stage = 2; me.time = 0; me.tx = clamp(x, 20 * ONE, 505 * ONE); me.ty = Math.min(y, (MAP.ground - 20) * ONE); o.life = o.age; k.fx('thread'); }
    // Evenfall's spells change the mines they touch: Updraft throws them up, a steered Moon orb takes one along (and sets it off if the orb hits), and feathers split on them.
    const meet = (a, b) => Math.abs(a.x - b.x) <= (a.w + b.w) * ONE && Math.abs(a.y - b.y) <= (a.h + b.h) * ONE;
    const spells = (k, type) => k.s.things.filter((q) => q.type === type && q.maker === k.o.maker);
    function driftRune(k) {
      const { o } = k, orb = spells(k, 'moon').find((q) => q.steer && spells(k, 'rune').find((r) => meet(r, q)) === o); // one mine for each orb
      if (orb) {
        if (!o.held) { o.held = 1; k.fx('woke'); }
        o.vx = div(orb.x - o.x, 3); o.vy = div(orb.y - o.y, 3);
      } else {
        if (o.held) { o.held = 0; o.vx = 0; o.vy = 0; o.time = 6; } // time: how long the mine waits to see if the orb hit
        if (o.time) { o.time--; if (k.foe.stun && Math.abs(k.foe.x - o.x) < 50 * ONE && Math.abs(mid(k.foe) - o.y) < 50 * ONE) o.life = o.age; }
        if (!o.vy && spells(k, 'tornado').some((q) => q.age > 1 && meet(o, q))) { o.vy = -px(8); k.fx('woke'); }
        o.vy = toward(o.vy, 0, px(0.3));
      }
      if (!o.vx && !o.vy) return;
      const x = inside(o.x + o.vx), y = clamp(o.y + o.vy, (MAP.ceiling + 14) * ONE, (MAP.ground - 10) * ONE);
      o.vx = x - o.x; o.vy = y === o.y + o.vy ? o.vy : 0; o.x = x; o.y = y;
    }
    const reeling = (p) => p.move > 0 && p.stage === 1 && K.moveOf(p.kind, p.move).id === 'line';
    const THINGS = {
      clone: {
        w: 12, h: 17, life: 540, most: 1, clash: 1,
        broken(k) { if (k.me.c_doll) boom(k, k.o.x, k.o.y, { damage: 74, w: 30, h: 28 }); }, // Trick Clone
        step(k) {
          const { o, me } = k;
          if (me.time === 4 && !me.charge && K.isNormal(me.move)) { if (o.d1) { o.q2 = me.move; o.d2 = 10; } else { o.q1 = me.move; o.d1 = 10; } }
          let go = 0;
          if (o.d1 && --o.d1 === 0) go = o.q1;
          if (o.d2 && --o.d2 === 0) go = o.q2;
          if (go) { o.act = go; o.time = 0; o.done = 0; o.face = away(o, k.foe); }
          if (!o.act) return;
          swing(k, 50);
          if (o.time > 30) o.act = 0;
        },
      },
      // Echo Charm and Shadow Panda: waits for delay steps, then does the attack in act. near: goes to the enemy first.
      echo: {
        w: 12, h: 17, life: 70, most: 2,
        step(k) {
          const { o, foe } = k;
          if (o.age <= o.delay) {
            o.face = away(o, foe);
            if (o.near) { o.x += div(foe.x - o.face * 22 * ONE - o.x, 5); o.y += div(foe.y - o.h * ONE - o.y, 5); }
            return;
          }
          swing(k, o.share);
          if (o.time > 34) o.life = o.age;
        },
      },
      ice: { w: 10, h: 16, life: 80, most: 1, clash: 1 }, // sim.js slows whoever breaks it
      thunder: {
        w: 10, h: 104, life: 28, most: 2, hit: { damage: 34, stun: 32, push: [0.2, 3.8], any: 1 }, keep: 1, from: 13, to: 18,
        step(k) { if (k.o.age < 9) k.o.x = k.foe.x; if (k.o.age === 13) k.fx('thunder'); },
      },
      grove: {
        w: 11, h: 18, life: 270, most: 1, clash: 1, hit: { damage: 34, stun: 38, push: [0.4, 7.4] }, keep: 1, every: 70, from: 16,
        step(k) {
          if (!k.o.stuck) settle(k);
        },
      },
      // Bramble Dash
      bramble: { w: 15, h: 6, life: 170, most: 2, clash: 1, from: 8, hit: { damage: 14, stun: 12, push: [0, 0], hold: 1, multi: 1, any: 1 }, onHit(k, r) { if (r === 'hit') k.foe.chill = Math.max(k.foe.chill, 75); } },
      stomp: { w: 44, h: 8, life: 10, most: 1, from: 1, to: 4, keep: 1, hit: { damage: 28, stun: 28, push: [0.8, 4.8], out: 1 }, step(k) { if (k.o.age === 1) k.fx('stomp'); } }, // Boulder Drop
      // Mirror Fur and Shadow Blade: flies straight on, through everything.
      crescent: { w: 8, h: 14, life: 90, most: 2, keep: 1, hit: { damage: 36, stun: 26, push: [2.2, 2.6] }, step(k) { fly(k); if (offMap(k)) k.o.life = k.o.age; } },
      // Fertilizer
      flower: {
        w: 8, h: 8, life: 540, most: 2, clash: 1,
        step(k) {
          const { o, me } = k;
          if (!o.stuck) settle(k);
          if (o.age < 24 || me.stun || me.health >= me.maxHealth || me.health <= 0 || !k.over(me)) return;
          me.health = Math.min(me.maxHealth, me.health + 55); o.life = o.age; k.fx('heal');
        },
      },
      log: { w: 6, h: 14, life: 46, most: 2, step(k) { k.o.vy += px(0.3); fly(k); k.o.y = Math.min(k.o.y, (MAP.ground - 6) * ONE); } },
      kunai: {
        w: 5, h: 4, life: 150, most: 3, clash: 1, hit: { damage: 14, stun: 18, push: [0.6, 0], multi: 1 }, keep: 1,
        step(k) {
          const { o, foe } = k;
          if (o.stuck === 2) { o.x = foe.x + o.ox; o.y = foe.y + o.oy; return; }
          if (o.stuck) return;
          const y0 = o.y; fly(k);
          if (offMap(k) || K.floorBetween(o.x, y0, o.y)) { o.stuck = 1; o.done = 1; o.vx = 0; o.vy = 0; o.y = Math.min(o.y, (MAP.ground - 2) * ONE); o.x = clamp(o.x, 18 * ONE, 506 * ONE); }
        },
        onHit(k) { const { o, foe } = k; o.stuck = 2; o.done = 1; o.vx = 0; o.vy = 0; o.ox = o.x - foe.x; o.oy = o.y - foe.y; },
        onEnd(k) { boom(k, k.o.x, k.o.y, {}); },
      },
      boom: { w: 24, h: 24, life: 12, most: 8, hit: { damage: 46, stun: 36, push: [1.8, 5.4], out: 1 }, keep: 1, from: 1, to: 5 },
      moon: {
        w: 8, h: 8, life: 200, most: 1, clash: 1, hit: { damage: 0, stun: 2, push: [0, 0] }, trigger: 1,
        step(k) { fly(k); if (offMap(k)) k.o.life = k.o.age; if (k.o.steer && k.me.stun) k.o.steer = 0; },
        onEnd(k) { boom(k, k.o.x, k.o.y, { damage: k.o.side < 0 ? 50 : 78, w: 31, h: 31, tint: 1 }); },
      },
      feather: {
        w: 6, h: 4, life: 120, most: 20, clash: 1, hit: { damage: 14, stun: 20, push: [1, 2.6], multi: 1 },
        step(k) {
          const { o, foe } = k, wait = 34 + o.slot * 4;
          if (o.age < 22) { o.vx -= div(o.vx, 9); o.vy -= div(o.vy, 9); }
          else if (o.age < wait) { o.vx = 0; o.vy = 0; }
          else if (o.age === wait) [o.vx, o.vy] = toward2(foe.x - o.x, mid(foe) - o.y, px(9));
          // act: it already split on a mine, or came out of one
          if (!o.act && spells(k, 'rune').some((q) => q.age >= 30 && meet(o, q))) {
            o.act = 1; k.spawn('feather', o.x, o.y + (o.slot & 1 ? -9 : 9) * ONE, { vx: o.vx, vy: o.vy, slot: o.slot, age: o.age, act: 1 }); k.fx('woke');
          }
          fly(k);
          if (o.age > wait && offMap(k)) o.life = o.age;
        },
      },
      tornado: {
        w: 15, h: 44, life: 110, most: 1, hit: { damage: 11, stun: 16, push: [0, 3.8], multi: 1, hold: 1 }, keep: 1, every: 7,
        step(k) {
          const { o, me, foe } = k;
          if (k.over(me) && !me.move) me.vy = Math.max(me.vy - px(0.55), -px(4));
          if (foe.stun && k.over(foe)) foe.vx = clamp((o.x - foe.x) >> 3, -px(2), px(2));
        },
      },
      quill: {
        w: 3, h: 6, life: 90, most: 8, clash: 1, hit: { damage: 16, stun: 16, push: [0.4, 1], multi: 1 },
        step(k) { const { o } = k, y0 = o.y; o.vy = Math.min(o.vy + px(0.25), px(4.6)); fly(k); if (offMap(k) || K.floorBetween(o.x, y0, o.y)) o.life = o.age; },
      },
      rune: {
        w: 11, h: 11, life: 1500, most: 3, clash: 1, trigger: 1, from: 30, hit: { damage: 0, stun: 2, push: [0, 0] },
        step(k) {
          const { o, me, foe } = k;
          if (o.burst) o.life = o.age;
          if (o.zap) o.zap--;
          driftRune(k);
          // Tripwire: a line of light to the next mine. It fizzles out half the time, which is the moment to get through.
          if (!me.c_wire || !K.wireOn(k.s.frame) || o.zap || !k.live || o.age < 30) return;
          const next = k.s.things.slice(k.s.things.indexOf(o) + 1).find((q) => q.type === 'rune' && q.maker === o.maker && q.age >= 30);
          if (next && crosses(k, o, next) && k.hurt({ damage: 22, stun: 22, push: [0.6, 3], multi: 1, any: 1 }, away(o, foe))) o.zap = 45;
        },
        broken(k) { blast(k); }, // hit by the enemy: it still goes off, but a stored spell is lost
        onEnd(k) {
          const { o, me } = k;
          if (o.age >= 1500) return;
          blast(k);
          // Stored Spell
          if (me.c_store === 1) k.spawn('tornado', o.x, Math.min(o.y + 10 * ONE, MAP.ground * ONE) - 28 * ONE, { w: 10, h: 30, life: 80 }); // smaller and shorter than Updraft's
          if (me.c_store === 2) [[-5, -3], [-3, -5.6], [0, -6.6], [3, -5.6], [5, -3]].forEach(([vx, vy], n) => k.spawn('feather', o.x, o.y, { vx: px(vx), vy: px(vy), slot: n }));
          if (me.c_store === 3) k.spawn('beam', o.x, 134 * ONE, {});
        },
      },
      night: {
        w: 1, h: 1, life: 134, most: 1,
        step(k) { if (k.o.age % 16 === 4 && k.o.age < 118) k.spawn('beam', clamp(k.foe.x + k.foe.vx * 6, 50 * ONE, 500 * ONE), 134 * ONE, {}); },
      },
      beam: { w: 10, h: 104, life: 30, most: 9, hit: { damage: 46, stun: 30, push: [0, 3.4], any: 1, quiet: 1 }, keep: 1, from: 17, to: 24 },
      dung: { w: 8, h: 8, life: 0, most: 1 }, // rolled by sim.js
      // Dung Meteor: flies off the top, hangs over the enemy, then comes down.
      comet: {
        w: 14, h: 14, life: 0, most: 1, trigger: 1, from: 56, hit: { damage: 0, stun: 2, push: [0, 0] },
        step(k) {
          const { o, foe } = k;
          if (o.age < 20) o.y -= px(13);
          else if (o.age < 50) { o.y = -60 * ONE; o.x = o.age === 20 ? foe.x : toward(o.x, foe.x, px(5)); } else if (o.age > 55) {
            o.vy = px(12); o.y += o.vy;
            if (o.y > (MAP.ground - o.h) * ONE) { o.y = (MAP.ground - o.h) * ONE; o.life = o.age; }
          }
        },
        onEnd(k) { boom(k, k.o.x, k.o.y, { damage: 125, w: 50, h: 44, big: 1 }); k.fx('crater', { big: 1 }); },
      },
      pillar: {
        w: 10, h: 17, life: 60, most: 12, hit: { damage: 38, stun: 36, push: [0.9, 6.4] }, keep: 1,
        step(k) {
          const { o } = k;
          if (o.age === 1) o.base = o.y;
          const t = o.age - o.delay;
          o.h = clamp(t < 5 ? t * 9 : t > 16 ? o.tall - (t - 16) * 3 : o.tall, 0, o.tall) >> 1;
          o.y = o.base - o.h * ONE;
          o.hot = t > 0 && t < 13 ? 1 : 0;
          if (t === 1) k.fx('rock');
          if (t > 16 && o.h <= 0) o.life = o.age;
        },
      },
      shock: { w: 38, h: 34, life: 12, most: 2, hit: { damage: 45, stun: 38, push: [4.6, 5], out: 1, splat: 1 }, keep: 1, from: 1, to: 6, step(k) { if (k.o.age === 1) k.o.w += k.o.size * 6; } },
      world: {
        w: 12, h: 12, life: 220, most: 1, hit: { damage: 15, stun: 22, drag: 1, multi: 1, quiet: 1 }, keep: 1, every: 6,
        step(k) {
          const { o } = k, r = Math.min(44, 10 + o.age * 2);
          o.w = r; o.h = r; o.y = (MAP.ground - r) * ONE;
          if (o.age > 14) o.vx = toward(o.vx, o.face * px(5.4), px(0.3));
          o.x += o.vx;
          if (o.age % 6 === 0) k.fx('rumble');
          if (o.x < (K.leftAt(200) + r) * ONE && o.vx < 0 || o.x > (K.rightAt(200) - r) * ONE && o.vx > 0) o.life = o.age;
        },
        onEnd(k) { boom(k, k.o.x, k.o.y, { damage: 120, w: 70, h: 60, big: 1 }); },
      },
      bolt: { w: 7, h: 3, life: 60, most: 6, clash: 1, hit: { damage: 44, stun: 20, push: [1.2, 0.6] }, silk: 1,
        step(k) {
          const { o, me } = k, y = o.y >> 8;
          fly(k);
          if (!offMap(k)) return;
          o.life = o.age;
          // Sticky Bolts
          if (me.c_sticky && !o.small && y > MAP.ceiling && y < MAP.ground - 4) k.spawn('web', clamp(o.x, (K.leftAt(y) + 6) * ONE, (K.rightAt(y) - 6) * ONE), o.y, { small: 1, w: 7, h: 13, life: 270 });
        },
      },
      spear: { w: 12, h: 5, life: 60, most: 2, hit: { damage: 92, stun: 46, push: [8, 3.6], splat: 1, breaks: 1 }, silk: 1, keep: 1, step(k) { fly(k); if (offMap(k)) k.o.life = k.o.age; },
        onHit(k, r) { if (k.me.c_venom && r !== 'block') Object.assign(k.foe, { burn: 241, venom: 1, chill: 110 }); } }, // Venom Tip
      hook: {
        w: 7, h: 7, life: 14, most: 1, clash: 1, hit: { damage: 28, stun: 40, push: [0, 1] },
        step(k) {
          const { o, me } = k;
          fly(k);
          // It goes through his own webs and remembers the last one.
          const web = k.s.things.find((q) => q.type === 'web' && q.maker === o.maker && Math.abs(q.x - o.x) < 16 * ONE && Math.abs(q.y - o.y) < 32 * ONE);
          if (web) { o.act = 1; o.q1 = web.x; o.q2 = o.y; }
          if (offMap(k) && !me.stun) pullTo(k, o.x, o.y);
        },
        // Caught nobody: he pulls himself to that web.
        onEnd(k) { const { o, me } = k; if (o.act && !me.stun && !me.stage && me.move && K.moveOf(me.kind, me.move).id === 'line') pullTo(k, o.q1, o.q2); },
        onHit(k, r) { if ((r === 'hit' || r === 'break') && !k.me.stun) { k.me.stage = 1; k.me.time = 0; if (k.me.c_puppet) k.foe.tied = 300; } },
      },
      web: {
        w: 9, h: 25, life: 600, most: 3, clash: 1,
        step(k) {
          const { o, me, foe } = k;
          // Royal Loom: pulls them in.
          if (me.c_loom && k.live && !foe.cocoon && !k.safe(foe) && Math.abs(foe.x - o.x) < 150 * ONE && Math.abs(mid(foe) - o.y) < 70 * ONE && Math.abs(foe.x - o.x) > 6 * ONE) foe.x += away(foe, o) * px(0.8);
          if (k.over(me) && !me.ground) { me.airJumps = Math.max(me.airJumps, 1); me.airUsed = 0; } // his own webs are footholds
          if (!k.live || !k.over(foe) || k.safe(foe)) return;
          // Slammed in hard enough to stick to a wall, or pulled in on the silk line: the web wraps them up.
          const reeled = foe.stun && reeling(me);
          if (foe.stun && (foe.splat || reeled) && foe.health > 0 && !foe.holdRest) { k.wrap(); o.life = o.age; return; }
          if (foe.cocoon || foe.holdRest || reeled) return;
          foe.vx = clamp(foe.vx, -px(0.45), px(0.45)); foe.vy = clamp(foe.vy, -px(0.6), px(0.4));
          foe.fast = 0; foe.rising = 0;
          if (++o.held > 75) { o.life = o.age; foe.holdRest = K.HOLD_REST; }
          if (me.c_loom && o.held % 18 === 9) k.hurt({ damage: 10, stun: 14, push: [0, 0], hold: 1, multi: 1, any: 1 }, away(o, foe));
        },
        // Little Ones
        broken(k) { if (k.me.c_brood) for (const n of k.o.small ? [0] : [-1, 0, 1]) k.spawn('spider', k.o.x + n * 5 * ONE, k.o.y, { vx: n * px(2), vy: -px(3), slot: n + 1, wait: 12 }); },
        onEnd(k) { THINGS.web.broken(k); },
      },
      spider: {
        w: 5, h: 4, life: 260, most: 6, clash: 1, hit: { damage: 11, stun: 14, push: [0.6, 1.8], multi: 1 },
        step(k) {
          const { o, foe } = k, foot = o.y + o.h * ONE, y = o.y >> 8;
          o.vx = toward(o.vx, away(o, foe) * px(2), px(0.18)); o.vy = Math.min(o.vy + px(0.3), px(6));
          o.x = clamp(o.x + o.vx, (K.leftAt(y) + 6) * ONE, (K.rightAt(y) - 6) * ONE); o.y += o.vy;
          const floor = K.floorBetween(o.x, foot, foot + o.vy), base = K.groundAt(o.x), ground = foot + o.vy >= base;
          if (o.vy < 0 || !ground && !floor) return;
          if (ground && base > MAP.ground * ONE) { o.life = o.age; return; } // fell off the map
          o.y = ((ground ? MAP.ground : floor.y) - o.h) * ONE; o.vy = 0;
          if (foe.y < o.y - 26 * ONE && (o.age + o.slot * 13) % 40 === 0) o.vy = -px(6.8);
        },
      },
      nest: {
        w: 9, h: 9, life: 460, most: 1, clash: 1,
        step(k) {
          const { o, foe } = k;
          o.face = away(o, foe);
          if (o.burst) { o.life = o.age; k.fx('snap'); return; }
          if (o.ride) { o.x = k.me.x - k.me.face * 9 * ONE; o.y = k.me.y - (FIGHTERS[k.me.kind].h + 13) * ONE; }
          if (o.age % 64 !== 48) return;
          const [vx, vy] = toward2(foe.x - o.x, mid(foe) - o.y, px(8));
          k.spawn('bolt', o.x, o.y - 4 * ONE, { vx, vy, small: 1, damage: o.ride ? 30 : 32 }); k.fx('cast');
        },
      },
    };
    // The newer fighters each have a file of their own. tend: what they do once per step.
    const tend = {}, tools = Object.assign({ breakable: (type) => !!THINGS[type].clash }, K);
    for (const [kind, own] of Object.entries({ wiggles: Wiggles, bogwick: Bogwick, tribbles: Tribbles, fox: Fox, crow: Crow })) {
      const made = own.build(tools, { mid, mine, toward2, settle, inside, away });
      Object.assign(SPECIALS, made.SPECIALS); Object.assign(THINGS, made.THINGS);
      SLOTS[kind] = made.slots; SUPERS[kind] = made.super; tend[kind] = made.tend;
    }
    return { SPECIALS, SLOTS, SUPERS, THINGS, SILK, BALL_MAX, ballSize, AIM, tend };
  }

  const api = { build };
  if (typeof module !== 'undefined') module.exports = api; else root.Specials = api;
})(typeof self !== 'undefined' ? self : this);
