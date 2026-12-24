// Omen's specials: everything arrives later. How to read them: see specials.js, which adds them to everyone else's.
//
//   letter.act: 0 flying, 1 stuck to them. letter.time: steps until it opens. It repeats the last hit Omen landed.
//   p.debt: damage that was put off, p.debtFor: steps until it has to be paid. If Omen lands a hit first, the other one pays.
//   What the cards add: look for c_ and the card's id (js/cards.js).
(function (root) {
  'use strict';
  const POST = 110, BILL = 240, DUE = 76; // when a letter opens, when a bill is due, when an appointment is kept

  function build(K, { mid, mine, toward2, inside, away }) {
    const { ONE, px, div, clamp, toward, IN, MAP } = K;
    const stuck = (c) => mine(c, 'letter').find((o) => o.act);
    const off = (o) => { const y = o.y >> 8; return o.x < K.leftAt(y) * ONE || o.x > K.rightAt(y) * ONE || y > MAP.ground || y < MAP.ceiling - 10; };

    const SPECIALS = {
      letter: {
        name: 'Letter', total: 22, cool: 170,
        pick: (c) => (stuck(c) ? 'unseal' : 'letter'),
        run(c) {
          const { p, t } = c;
          c.hover();
          if (t !== 9) return;
          const tilt = (c.input & IN.DOWN ? 1 : 0) - (c.input & IN.JUMP ? 1 : 0);
          c.spawn('letter', p.x + p.face * 16 * ONE, mid(p) - 4 * ONE, { vx: p.face * px(8.8), vy: tilt * px(3.4) });
          c.fx('sent');
        },
      },
      unseal: { name: 'Read it now', total: 14, free: 1, follow: 1, run(c) { if (c.t !== 5) return; const o = stuck(c); if (o) { o.time = 1; o.size = 2; } c.fx('stance'); } },
      murder: {
        name: 'Murder of crows', total: 40, cool: 260, safe: [5, 25],
        hits: [{ at: [8, 24], every: 4, box: [-22, 22, -4, 44], damage: 13, stun: 20, push: [0.4, 1], hold: 1, multi: 1 }],
        run(c) {
          const { p, t } = c, up = (c.input & IN.DOWN ? 1 : 0) - (c.input & IN.JUMP ? 1 : 0);
          c.hang();
          if (t < 6) { p.vx = 0; p.vy = 0; }
          if (t === 6) { p.hidden = 1; p.ground = 0; p.coyote = 0; c.fx('flock'); }
          if (t >= 6 && t < 26) { p.vx = (c.dir || (up ? 0 : p.face)) * px(7.6); p.vy = up * px(6); }
          if (t === 26) { p.hidden = 0; p.vx >>= 2; p.vy = 0; p.face = away(p, c.foe); c.fx('flock'); if (p.c_straggler) c.spawn('bird', p.x, p.y - 40 * ONE, {}); }
          if (t > 26 && t < 32) p.vy = 0;
        },
      },
      airmail: {
        name: 'Airmail', total: 150, cool: 260, rises: 1, safe: [2, 7],
        hits: [{ stage: 1, at: [1, 40], box: [-16, 20, -16, 18], damage: 62, stun: 40, push: [1.4, 5.4], out: 1 }],
        run(c) {
          const { p, t } = c, up = (c.input & IN.DOWN ? 1 : 0) - (c.input & IN.JUMP ? 1 : 0);
          c.hang();
          if (t === 1 && !p.stage) c.fx('flock');
          if (!p.stage) {
            p.ground = 0; p.coyote = 0;
            p.vy = toward(p.vy, t < 14 ? -px(5) : up * px(2.4) - px(0.5), px(0.8)); p.vx = toward(p.vx, c.dir * px(3.6), px(0.4));
            if (c.dir) p.face = c.dir;
            if (t > 14 && !(c.input & IN.SPECIAL) || t > 84) { p.stage = 1; p.time = 0; p.bits = 0; p.ground = 0; c.fx('drop'); }
            return;
          }
          p.vy = px(8); p.vx = p.face * px(3.2);
          if (p.landed && t > 1) { p.vy = -px(4.6); p.vx = -p.face * px(1); p.airJumps = Math.max(p.airJumps, 1); c.end(); } else if (p.ground || t > 40) { p.lag = 9; c.end(); }
        },
      },
      appoint: {
        name: 'Appointment', total: 24, cool: 230,
        run(c) {
          const { p, t } = c;
          c.hover();
          if (t !== 10) return;
          for (const far of p.c_booked ? [34, 92] : [34]) { const x = inside(p.x + p.face * far * ONE); c.spawn('date', x, Math.min(p.ground ? p.y : K.groundAt(x), MAP.ground * ONE) - 58 * ONE, {}); }
          c.fx('signed');
        },
      },
      postpone: {
        name: 'Postpone', total: 38, cool: 380, absorb: [3, 30],
        run(c) {
          const { p, t } = c;
          p.vx = toward(p.vx, 0, px(0.5));
          if (t === 1) p.stored = 0;
          if (t === 3) c.fx('stance');
          if (t === 31 && p.stored) { p.debt += Math.min(220, p.stored); p.debtFor = BILL; p.stored = 0; c.fx('owed'); }
        },
      },
      notice: {
        name: 'Final notice', total: 72, safe: [1, 66], isSuper: 1,
        run(c) {
          const { p, t, foe } = c;
          c.hang(); p.vx = 0; p.vy = t < 18 && p.ground !== 1 ? -px(0.6) : 0;
          if (t === 20) { c.fx('notice'); c.spawn('storm', foe.x, 40 * ONE, {}); }
        },
      },
    };

    const THINGS = {
      letter: {
        w: 7, h: 5, life: 200, most: 1, clash: 1, keep: 1, hit: { damage: 8, stun: 12, push: [0.3, 0], multi: 1 },
        step(k) {
          const { o, me, foe } = k;
          if (!o.act) { o.x += o.vx; o.y += o.vy; if (off(o)) o.life = o.age; return; }
          o.x = foe.x + o.held; o.y = mid(foe) - 4 * ONE;
          if (foe.health <= 0) { o.life = o.age; return; }
          if (--o.time > 0) return;
          const m = K.moveOf(me.kind, me.lastMove || 7), share = o.size === 2 ? 65 : 100; // 7: the plain heavy
          k.fx('opened');
          k.hurt({ damage: Math.max(34, div(m.damage * share, 100)), stun: Math.max(30, m.stun), push: [Math.abs(m.push[0]), m.push[1] || 3], bounce: m.bounce, any: 1 }, me.x <= foe.x ? 1 : -1);
          o.life = o.age;
          if (me.c_chainmail && !o.burst) { const q = k.spawn('letter', foe.x, mid(foe), { act: 1, done: 1, time: POST, life: POST + 40, held: o.held, burst: 1 }); q.age = 0; }
        },
        onHit(k, r) { const { o, foe, me } = k; if (r === 'hit' || r === 'break') { o.act = 1; o.time = me.c_express ? POST >> 1 : POST; o.held = clamp(o.x - foe.x, -6 * ONE, 6 * ONE); o.life = 400; k.fx('delivered'); } else o.life = o.age + 1; },
      },
      // Something falls here. You were told
      date: {
        w: 13, h: 58, life: DUE + 26, most: 2, keep: 1, from: DUE, to: DUE + 6, hit: { damage: 86, stun: 44, push: [0.8, 7], any: 1, out: 1 },
        step(k) { if (k.o.age === DUE) k.fx('kept', { y: k.o.y + 58 * ONE }); },
      },
      bill: { w: 12, h: 12, life: 16, most: 1, keep: 1, step(k) { const { o, foe } = k; o.x = foe.x; o.y = mid(foe); if (o.age === 6) { k.fx('paid'); k.hurt({ damage: o.damage, stun: 40, push: [2, 5.6], any: 1 }, o.face); } } },
      // A crow that comes for you
      bird: {
        w: 7, h: 6, life: 130, most: 3, clash: 1, hit: { damage: 22, stun: 24, push: [1, 3], multi: 1 },
        step(k) {
          const { o, foe } = k;
          if (o.age < 24) o.y -= px(0.5);
          else if (o.age === 24) { const [vx, vy] = toward2(foe.x - o.x, mid(foe) - o.y, px(7.4)); o.vx = vx; o.vy = vy; }
          o.x += o.vx; o.y += o.vy;
          if (o.age > 24 && off(o)) o.life = o.age;
        },
      },
      storm: {
        w: 1, h: 1, life: 116, most: 1,
        step(k) {
          const { o, foe } = k, n = div(o.age, 6);
          if (o.age % 6 === 0 && n < 15) k.spawn('post', inside(foe.x + ((n * 37) % 90 - 45) * ONE), 24 * ONE, { vx: ((n * 37) % 90 < 45 ? 1 : -1) * px(1), slot: n });
          if (o.age === 90) k.spawn('verdict', foe.x, (MAP.ground - 60) * ONE, {});
        },
      },
      post: { w: 7, h: 9, life: 60, most: 16, hit: { damage: 20, stun: 26, push: [0.2, 1.6], multi: 1, any: 1, quiet: 1 }, step(k) { const { o, foe } = k; o.vx += clamp((foe.x - o.x) >> 7, -px(0.3), px(0.3)); o.y += px(8); o.x += o.vx; if (o.y > MAP.ground * ONE) o.life = o.age; } },
      verdict: { w: 30, h: 60, life: 44, most: 1, keep: 1, from: 16, to: 22, hit: { damage: 122, stun: 50, push: [1, 7.4], breaks: 1, any: 1, quiet: 1, out: 1 }, step(k) { if (k.o.age < 8) k.o.x = k.foe.x; if (k.o.age === 16) k.fx('verdict', { y: MAP.ground * ONE }); } },
    };

    function tend(s, i, say, spawn) {
      const p = s.players[i], foe = s.players[1 - i], fresh = p.hitIt && !p.echoed && p.move;
      if (!p.hitIt) p.echoed = 0;
      if (fresh) {
        p.echoed = 1;
        if (p.c_flock && K.moveOf(p.kind, p.move).breaks) spawn('bird', p.x - p.face * 20 * ONE, p.y - 50 * ONE, {});
      }
      if (!p.debt) return;
      if (fresh) { spawn('bill', foe.x, mid(foe), { damage: Math.min(130, div(p.debt * (p.c_interest ? 110 : 70), 100)) }); p.debt = 0; p.debtFor = 0; return; }
      if (--p.debtFor > 0) return;
      if (!p.c_forgiven && p.health > 0) { p.health = Math.max(1, p.health - p.debt); p.calm = 0; }
      p.debt = 0; say('fx', { fx: 'due', y: mid(p) });
    }
    return { SPECIALS, THINGS, tend, slots: [['letter', 'letter'], ['murder', 'murder'], ['airmail', 'airmail'], ['appoint', 'appoint'], ['postpone', 'postpone']], super: 'notice' };
  }
  const api = { build, POST, BILL, DUE };
  if (typeof module !== 'undefined') module.exports = api; else root.Crow = api;
})(typeof self !== 'undefined' ? self : this);
