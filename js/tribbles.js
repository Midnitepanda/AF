// Tribbles' specials: a cat wizard who sleeps through the whole fight. How to read them: see specials.js, which adds them to everyone else's.
//
//   He floats on a cushion: hold jump in the air and he stays exactly that high. p.drift: how much longer he can.
//   p.item: which thing he knocks off next (0 vase, 1 cactus, 2 fishbowl, 3 anvil), always in that order.
//   junk.go: 0 waiting in the air, 1 knocked off, 2 a cactus standing on the floor.
//   box.rest: steps until he can hop through it again.
//   laser, p.stage: 0 steering the red dot (p.tx, p.ty), 1 wiggling, 2 pouncing on it.
//   What his cards add: look for c_ and the card's id (js/cards.js). p.called: Stray Cats already ran for this attack.
//   dream.act: 1 when someone is asleep in the bubble. dream.mark: their combo then, so the next hit wakes them.
(function (root) {
  'use strict';

  const DRIFT = 80, FULL = 60; // how long he can stay up, and the longest nap
  const JUNK = [
    { w: 7, h: 9, damage: 46, speed: 9.4, fall: 0.16 },
    { w: 7, h: 10, damage: 40, speed: 9, fall: 0.16 },
    { w: 9, h: 8, damage: 36, speed: 8.6, fall: 0.18 },
    { w: 11, h: 8, damage: 92, speed: 7.4, fall: 0.32, big: 1 },
  ];
  const isAwake = (p) => p.c_awake && p.health * 3 < p.maxHealth ? 1 : 0; // the card Wide Awake
  // Shots that go in one cardboard box and out of the other
  const POSTAGE = { junk: 1, shard: 1, dream: 1, bolt: 1, feather: 1, quill: 1, crescent: 1, glob: 1 };

  function build(K, { mid, mine, toward2, inside }) {
    const { ONE, px, div, clamp, toward, IN, FIGHTERS, MAP } = K;
    const lift = (p, v) => { p.vy = -px(v); p.ground = 0; p.coyote = 0; };
    const refresh = (p) => { p.airJumps = Math.max(p.airJumps, 1); p.airUsed = 0; p.airHits = 0; };
    const waiting = (c) => mine(c, 'junk').find((o) => !o.go);
    const boxesAt = (c) => { const all = mine(c, 'box'), here = all.find((o) => !o.rest && Math.abs(o.x - c.p.x) < 30 * ONE && Math.abs(o.y - c.p.y) < 40 * ONE); return all.length > 1 && here ? [here, all.find((o) => o !== here)] : null; };
    const off = (o) => { const y = o.y >> 8; return o.x < K.leftAt(y) * ONE || o.x > K.rightAt(y) * ONE; };
    // Where something that fell from y0 to y1 comes to rest, or 0
    function floorAt(x, y0, y1) { const g = K.groundAt(x); if (y1 >= g) return g; const q = K.floorBetween(x, y0, y1); return q ? q.y * ONE : 0; }

    const SPECIALS = {
      knock: {
        name: 'Knock it off', total: 24, cool: 100,
        pick: (c) => (waiting(c) ? 'swat' : 'knock'),
        run(c) {
          const { p, t } = c;
          c.hover();
          if (t !== 8) return;
          const kind = p.item, q = JUNK[kind];
          p.item = (kind + 1) % JUNK.length;
          c.spawn('junk', inside(p.x + p.face * 30 * ONE), p.y - 30 * ONE, { act: kind, w: q.w, h: q.h, damage: q.damage, big: q.big | 0, go: 0, hot: 0 });
          if (p.c_shelf) { // Top Shelf: the next one too, above it
            const more = JUNK[p.item];
            c.spawn('junk', inside(p.x + p.face * 30 * ONE), p.y - 56 * ONE, { act: p.item, w: more.w, h: more.h, damage: more.damage, big: more.big | 0, go: 0, hot: 0 });
            p.item = (p.item + 1) % JUNK.length;
          }
          c.fx('poof', { x: inside(p.x + p.face * 30 * ONE), y: p.y - 30 * ONE });
        },
      },
      swat: {
        name: 'Swat', total: 22, free: 1, follow: 1,
        run(c) {
          const { p, t, foe } = c, o = waiting(c);
          c.hover();
          if (o && t < 8) { p.tx = o.x; p.ty = o.y; p.face = o.x >= p.x ? 1 : -1; }
          if (t !== 8 || !o) return;
          const up = (c.input & IN.DOWN ? 1 : 0) - (c.input & IN.JUMP ? 1 : 0);
          // You have a moment to aim. A direction sends it that way, nothing at all sends it at them.
          for (const r of mine(c, 'junk')) {
            if (r.go) continue;
            const speed = px(JUNK[r.act].speed), [vx, vy] = c.dir || up ? toward2(c.dir * 4096, up * 4096, speed) : toward2(foe.x - r.x, mid(foe) - r.y, speed);
            push(r, vx, vy - (up ? 0 : px(0.7)));
            c.fx('swat', { x: r.x, y: r.y, dir: vx < 0 ? -1 : 1 });
          }
        },
      },
      // He can't help himself.
      laser: {
        name: 'Laser pointer', total: 160, cool: 230, pulls: 1,
        hits: [{ stage: 2, at: [1, 60], box: [-14, 20, -6, 26], damage: 64, stun: 38, push: [2.6, 5], out: 1 }],
        run(c) {
          const { p, t, foe } = c, held = c.input & IN.SPECIAL;
          if (p.stage === 0) {
            c.hang(); p.vx = toward(p.vx, 0, px(0.5)); p.vy = toward(p.vy, 0, px(0.7));
            if (t === 1) { p.tx = p.x + p.face * 24 * ONE; p.ty = mid(p); }
            if (t < 4) return;
            const up = (c.input & IN.DOWN ? 1 : 0) - (c.input & IN.JUMP ? 1 : 0), still = !c.dir && !up;
            if (t < 12 && still) p.tx += p.face * px(7); else { p.tx += c.dir * px(up ? 5 : 7); p.ty += up * px(c.dir ? 5 : 7); }
            const y = clamp(p.ty >> 8, 50, MAP.ground - 5);
            p.ty = y * ONE; p.tx = clamp(p.tx, (K.leftAt(y) + 12) * ONE, (K.rightAt(y) - 12) * ONE);
            if (p.c_hotdot && t % 10 === 0 && Math.abs(foe.x - p.tx) < 18 * ONE && Math.abs(mid(foe) - p.ty) < 22 * ONE && c.hurt({ damage: 9, stun: 12, push: [0, 0.6], multi: 1, any: 1 }, p.face)) c.fx('singe', { x: p.tx, y: p.ty }); // Hot Dot
            if (Math.abs(p.tx - p.x) > px(1)) p.face = p.tx > p.x ? 1 : -1;
            if (t >= 12 && !held || t >= 70) { p.stage = 1; p.time = 0; }
          } else if (p.stage === 1) { // the wiggle
            c.hang(); p.vx = 0; p.vy = 0;
            if (t >= 8) { p.stage = 2; p.time = 0; c.fx('pounce'); }
          } else {
            c.hang(); p.ground = 0; p.coyote = 0; p.drop = 2;
            const dx = p.tx - p.x, dy = p.ty - mid(p), far = Math.abs(dx) + Math.abs(dy);
            const [vx, vy] = toward2(dx, dy, px(13));
            p.vx = vx; p.vy = vy;
            if (far > 18 * ONE && t < 60 && !(t > 3 && p.wall)) return;
            p.vx = clamp(p.vx, -px(2.4), px(2.4)); p.vy = -px(3); p.drop = 0; refresh(p); c.fx('missed', { x: p.tx, y: p.ty }); c.end();
          }
        },
      },
      spook: {
        name: 'Spooked', total: 44, cool: 240, rises: 1, safe: [1, 9],
        hits: [{ at: [5, 13], box: [-31, 31, -10, 44], damage: 58, stun: 36, push: [2.4, 6], out: 1 }],
        run(c) {
          const { p, t } = c;
          if (t < 5) { c.hang(); p.vx = 0; p.vy = 0; return; }
          if (t === 5) { lift(p, 7.4); c.fx('spook'); }
          p.vx = toward(p.vx, c.dir * px(2.6), px(0.3));
          if (t > 26) c.end();
        },
      },
      nap: {
        name: 'Cat nap', total: 200, cool: 300,
        run(c) {
          const { p, t } = c;
          if (!p.ground) { c.hang(); p.vy = toward(p.vy, px(0.35), px(0.6)); }
          p.vx = toward(p.vx, 0, px(0.4));
          if (p.stage === 0) {
            if (t < 6) return;
            p.charge++;
            if (p.charge % 12 === 0) p.health = Math.min(p.maxHealth, p.health + 4); // sleep is good for you
            if (p.charge === FULL) c.fx('ripe');
            if (p.charge < 8 || c.input & IN.SPECIAL && p.charge < FULL + 30) return;
            p.stage = 1; p.time = 0; return;
          }
          if (t === 7) {
            const big = div(Math.min(p.charge, FULL), 6), r = 9 + big;
            c.spawn('dream', p.x + p.face * 18 * ONE, p.y - 34 * ONE, { w: r, h: r, vx: p.face * px(2.2), time: (34 + big * 4) * (p.c_sweet ? 3 : 2) >> 1 });
            c.fx('dream');
          }
          if (t >= 20) c.end();
        },
      },
      // Any box will do.
      box: {
        name: 'If I fits', total: 20, cool: 90,
        pick: (c) => (boxesAt(c) ? 'mail' : 'box'),
        run(c) {
          const { p, t } = c;
          c.hover();
          if (t !== 7) return;
          c.spawn('box', inside(p.x + p.face * 26 * ONE), p.y - 12 * ONE, { vy: -px(1.4), rest: 0 });
          c.fx('unfold', { x: inside(p.x + p.face * 26 * ONE), y: p.y - 12 * ONE });
        },
      },
      mail: {
        name: 'I sits', total: 34, free: 1, follow: 1, safe: [3, 12],
        hits: [{ at: [12, 18], box: [-20, 22, -2, 46], damage: 54, stun: 36, push: [0.8, 6.4], out: 1 }],
        run(c) {
          const { p, t, foe } = c;
          if (t < 12) { c.hang(); p.vx = 0; p.vy = 0; }
          if (t === 4) { const two = boxesAt(c); if (!two) { c.end(); return; } p.tx = two[1].x; p.ty = two[1].y + two[1].h * ONE; two[0].zap = 14; two[1].zap = 20; two[0].rest = two[1].rest = 100; p.hidden = 1; c.fx('hop'); }
          if (t === 10) { p.x = p.tx; p.y = p.ty; p.ground = 0; p.coyote = 0; p.face = foe.x >= p.x ? 1 : -1; }
          if (t === 12) { p.hidden = 0; lift(p, 6); refresh(p); c.fx('surprise'); if (p.c_moving) for (const o of mine(c, 'box')) c.spawn('spring', o.x, o.y - 24 * ONE, {}); }
        },
      },
      lives: {
        name: 'Nine lives', total: 112, safe: [1, 104], isSuper: 1,
        run(c) {
          const { p, t, foe } = c, n = t - 28;
          c.hang(); p.vx = 0; p.vy = 0;
          if (t === 20) c.fx('awake');
          // Eight of them cross from alternating sides. The ninth is bigger.
          if (n >= 0 && n < 48 && n % 6 === 0) {
            const k = div(n, 6), way = k % 2 ? -1 : 1;
            c.spawn('stray', foe.x - way * 104 * ONE, clamp(mid(foe) + ((k * 5) % 3 - 1) * 6 * ONE, 50 * ONE, (MAP.ground - 9) * ONE), { vx: way * px(11.5), act: k });
          }
          if (t === 78) c.spawn('ninth', foe.x, (MAP.ground - 95) * ONE, {});
          if (t === 91) c.fx('slam', { x: mine(c, 'ninth')[0] ? mine(c, 'ninth')[0].x : foe.x, y: MAP.ground * ONE });
        },
      },
    };

    function push(o, vx, vy) { o.go = 1; o.hot = 1; o.vx = vx; o.vy = vy; o.age = 0; o.life = 240; }
    // What is left of it
    function smash(k) {
      const { o } = k;
      if (o.burst) return;
      o.burst = 1; k.fx('smash', { act: o.act });
      if (o.act === 0) for (const n of [-1, 0, 1]) k.spawn('shard', o.x, o.y - 6 * ONE, { vx: n * px(2.6) + (o.vx >> 3), vy: -px(3.8 - Math.abs(n)), slot: n + 1 });
      if (o.act === 2) k.spawn('slop', o.x, o.y, {});
      if (o.act === 3) k.spawn('thud', o.x, o.y, {});
    }

    const THINGS = {
      junk: {
        w: 8, h: 8, life: 0, most: 3, clash: 1, hit: { damage: 40, stun: 36, push: [2.8, 4.4] },
        step(k) {
          const { o, me } = k, foot = o.y + o.h * ONE;
          if (o.go === 2) return;
          if (!o.go) {
            // Anything he does with his own paws knocks it off too.
            const b = me.move ? K.normalBox(me) : null, x = o.x >> 8, y = o.y >> 8;
            if (b && o.age > 4 && b.x1 >= x - o.w && b.x0 <= x + o.w && b.y1 >= y - o.h && b.y0 <= y + o.h) { push(o, me.face * px(JUNK[o.act].speed), -px(1.4)); k.fx('swat', { dir: me.face }); return; }
            if (o.age > 330) push(o, 0, 0);
            return;
          }
          o.vy = Math.min(o.vy + px(JUNK[o.act].fall), px(9)); o.x += o.vx; o.y += o.vy;
          const floor = o.vy > 0 ? floorAt(o.x, foot, o.y + o.h * ONE) : 0;
          if (off(o)) { o.life = o.age; return; }
          if (!floor) return;
          if (o.act !== 1 || floor > MAP.ground * ONE) { o.y = floor - o.h * ONE; o.life = o.age; return; }
          // A cactus lands on its feet and waits for someone to touch it.
          o.go = 2; o.y = floor - o.h * ONE; o.vx = 0; o.vy = 0; o.age = 0; o.life = 260; k.fx('planted');
        },
        broken(k) { k.o.act = k.o.act === 2 ? 0 : k.o.act; k.o.burst = 1; k.fx('smash', { act: k.o.act }); },
        onHit(k, r) { if (k.o.act === 2 && (r === 'hit' || r === 'break')) k.foe.wade = 110; if (k.o.act) { k.o.burst = 1; k.fx('smash', { act: k.o.act }); } else smash(k); },
        onEnd(k) { smash(k); },
      },
      shard: {
        w: 4, h: 4, life: 60, most: 6, hit: { damage: 12, stun: 18, push: [0.8, 2.4], multi: 1 },
        step(k) { const { o } = k, y0 = o.y; o.vy += px(0.22); o.x += o.vx; o.y += o.vy; if (o.vy > 0 && floorAt(o.x, y0, o.y) || off(o)) o.life = o.age; },
      },
      slop: { w: 28, h: 12, life: 16, most: 2, keep: 1, from: 1, to: 6, hit: { damage: 26, stun: 30, push: [1.6, 4.4], out: 1 }, onHit(k, r) { if (r === 'hit') k.foe.wade = 110; } },
      thud: { w: 24, h: 10, life: 14, most: 2, keep: 1, from: 1, to: 4, hit: { damage: 40, stun: 36, push: [1.2, 6], out: 1 } },
      // Whoever it catches falls asleep in it and floats up, until something hits them.
      dream: {
        w: 12, h: 12, life: 260, most: 1, clash: 1,
        step(k) {
          const { o, me, foe } = k;
          if (o.act) {
            if (++o.held > o.time || foe.combo !== o.mark || !foe.stun || foe.health <= 0 || foe.trapped || foe.cocoon) { if (foe.combo === o.mark && foe.stun) { foe.stun = 10; foe.vy = 0; } o.life = o.age; k.fx('popped'); return; }
            o.vx = 0; o.vy = 0; o.y = Math.max(o.y - px(0.55), 70 * ONE);
            if (me.c_sweet && o.held % 8 === 0 && me.health > 0) me.health = Math.min(me.maxHealth, me.health + 5); // Sweet Dreams
            foe.x += clamp(o.x - foe.x, -px(3), px(3)); foe.y = o.y + ((FIGHTERS[foe.kind].h * ONE) >> 1); foe.vx = 0; foe.vy = 0; foe.ground = 0; foe.coyote = 0; foe.stun = 20; foe.holdRest = K.HOLD_REST;
            return;
          }
          if (me.stun) { o.life = o.age; k.fx('popped'); return; }
          o.vx = toward(o.vx, clamp(foe.x - o.x, -px(1.8), px(1.8)), px(0.06)); o.vy = toward(o.vy, clamp(mid(foe) - o.y, -px(0.9), px(0.9)), px(0.05));
          o.x += o.vx; o.y = Math.min(o.y + o.vy, (MAP.ground - o.h) * ONE);
          if (o.age < 8 || !k.over(foe) || foe.trapped || foe.cocoon) return;
          const rested = !foe.holdRest, r = k.hurt({ damage: 14, stun: rested ? 40 : 14, push: [0, 0.4], hold: 1 }, o.vx < 0 ? -1 : 1);
          if (!r) return;
          if (r !== 'hit' || foe.health <= 0 || !rested) { o.life = o.age; k.fx('popped'); return; } // someone who was just held doesn't fall asleep
          o.act = 1; o.mark = foe.combo; o.held = 0; o.life = 0; o.w = o.h = Math.max(o.w, 21); o.y = mid(foe); o.x = foe.x; k.fx('asleep');
        },
        broken(k) { k.fx('popped'); },
      },
      // Cardboard. Whatever flies into one comes out of the other, and by then it's his.
      box: {
        w: 14, h: 11, life: 1200, most: 2, clash: 1,
        step(k) {
          const { o, s, me, foe } = k, foot = o.y + o.h * ONE;
          if (o.zap) o.zap--;
          if (o.rest) o.rest--;
          if (!o.held) { o.vy = Math.min(o.vy + px(0.3), px(6)); o.y += o.vy; const floor = o.vy > 0 ? floorAt(o.x, foot, o.y + o.h * ONE) : 0; if (floor) { o.y = floor - o.h * ONE; o.vy = 0; o.held = 1; if (floor > MAP.ground * ONE) o.life = o.age; } }
          const to = s.things.find((q) => q !== o && q.type === 'box' && q.maker === o.maker);
          if (!to || o.age < 10) return;
          for (const q of s.things) {
            if (!POSTAGE[q.type] || q.act && q.type === 'dream' || q.type === 'junk' && q.go !== 1 || !(q.vx || q.vy) || (q.sent || 0) > s.frame || Math.abs(q.x - o.x) > (o.w + q.w) * ONE || Math.abs(q.y - o.y) > (o.h + q.h) * ONE) continue;
            q.sent = s.frame + 40; q.x = to.x; q.y = to.y - 16 * ONE; q.done = 0;
            // It comes out toward them.
            const fast = Math.max(Math.abs(q.vx), Math.abs(q.vy), px(4)), [vx, vy] = toward2(foe.x - q.x, mid(foe) - q.y, fast);
            q.vx = vx; q.vy = vy; q.owner = o.maker; q.face = vx < 0 ? -1 : 1; o.zap = 14; to.zap = 14;
            k.fx('mail', { x: to.x, y: to.y });
          }
        },
        broken(k) { k.fx('torn'); }, onEnd(k) { k.fx('torn'); },
      },
      stray: {
        w: 14, h: 12, life: 22, most: 9, keep: 1, hit: { damage: 14, stun: 30, push: [0, 0.5], hold: 1, multi: 1, quiet: 1 },
        step(k) { k.o.x += k.o.vx; },
      },
      // Stray Cats: runs through wherever they are by now
      kin: {
        w: 14, h: 12, life: 24, most: 3, keep: 1, hit: { damage: 24, stun: 32, push: [0.5, 3.4], multi: 1 },
        step(k) { const { o, foe } = k; o.x += o.vx; o.y += clamp(mid(foe) - o.y, -px(6), px(6)); },
      },
      // Moving Day
      spring: { w: 16, h: 26, life: 20, most: 2, keep: 1, from: 2, to: 8, hit: { damage: 46, stun: 38, push: [0.8, 7], out: 1 } },
      ninth: { w: 34, h: 95, life: 44, most: 1, keep: 1, from: 13, to: 18, hit: { damage: 128, stun: 50, push: [0.6, -9], bounce: 1, breaks: 1, quiet: 1 } },
    };

    // Once per step
    function tend(s, i) {
      const p = s.players[i], foe = s.players[1 - i];
      p.drifting = 0;
      if (foe.wade) foe.wade--;
      // Extra Fluffy
      if (p.ground || p.c_fluff && p.move && p.landed && K.moveOf(p.kind, p.move).id === 'airdown') p.drift = p.c_fluff ? DRIFT * 2 : DRIFT;
      else if (p.prev & IN.JUMP && p.drift && p.vy > -px(1) && !p.rising && !p.stun && !p.roll && !p.fast && !p.dash && !p.cocoon && p.wall !== 1 && p.wall !== -1 && !(p.move && K.moveOf(p.kind, p.move).special)) {
        p.drift--; p.drifting = 1; p.hang = 1; p.vy = toward(p.vy, 0, px(0.5));
      }
    }

    function cards(s, i, say, spawn) {
      const p = s.players[i], foe = s.players[1 - i], id = p.move ? K.moveOf(p.kind, p.move).id : '';
      if (!id.includes('heavy') || p.time < 3) p.called = 0;
      else if (p.c_strays && p.landed && !p.called) { p.called = 1; spawn('kin', foe.x - p.face * 100 * ONE, mid(foe), { vx: p.face * px(11.5), act: s.frame & 7 }); }
      if (isAwake(p)) for (let k = 0; k < 5; k++) if (p['cool' + k] > 1) p['cool' + k]--;
    }

    return { SPECIALS, THINGS, tend: (s, i, say, spawn) => { tend(s, i); cards(s, i, say, spawn); }, slots: [['knock', 'knock'], ['laser', 'laser'], ['spook', 'spook'], ['nap', 'nap'], ['box', 'box']], super: 'lives' };
  }

  const api = { build, DRIFT, isAwake };
  if (typeof module !== 'undefined') module.exports = api; else root.Tribbles = api;
})(typeof self !== 'undefined' ? self : this);
