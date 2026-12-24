// Decides which pose a fighter is in, from what they are doing. The poses themselves are in poses-*.js.
//
// An animation is a list of [when, pose, ease] keys. ease: how it gets there. 'out' slows down at the end (the usual),
// 'in' speeds up like a strike, 'both' is soft on both sides, 'line' is even, 'hold' jumps at the end.
//   Basic attacks count in parts: 0 to 1 is the wind-up, 1 to 2 the hit, 2 to 3 the recovery.
//   The short way to write one is [wind-up, strike, follow-through, options].
//   Specials count in steps. loop: [from, to, length] repeats a stretch. live(pose, places, p, clock) changes the numbers directly.
//   trail: which points leave a trail, front: which parts are drawn over the rest, both from `cut` [from, to].
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const Puppet = node ? require('./puppet.js') : root.Puppet, Sim = node ? require('./sim.js') : root.Sim;
  const Poses = node ? Object.assign({}, require('./poses-victor.js'), require('./poses-evenfall.js'), require('./poses-defeater.js'), require('./poses-narendra.js'), require('./poses-wiggles.js'), require('./poses-bogwick.js'), require('./poses-tribbles.js'), require('./poses-fox.js'), require('./poses-crow.js'), require('./poses-boss.js')) : root.Poses;
  const { ONE, IN, AIM, FIGHTERS, MOVES, moveOf, timing } = Sim;

  const EASE = { out: (u) => 1 - (1 - u) * (1 - u), in: (u) => u * u * u, both: (u) => u * u * (3 - 2 * u), line: (u) => u, hold: (u) => (u < 1 ? 0 : 1) };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Turn the written poses into numbers once.
  const acts = {};
  for (const [kind, set] of Object.entries(Poses)) {
    const make = (parts) => Puppet.pose(kind, Object.assign({}, set.base, parts));
    const rest = make(set.idle.keys[0]), out = (acts[kind] = { rest });
    const keys = (list) => list.map(([at, pose, ease]) => [at, pose === 'rest' ? rest : make(pose), EASE[ease || 'out'], ease]);
    for (const [name, a] of Object.entries(set)) {
      if (name === 'base' || name === 'moves' || name === 'specials' || name === 'always' || name === 'swapTip') continue;
      if (a.keys) out[name] = { len: a.len, once: a.once, spin: a.spin, front: a.front, live: a.live, loop: a.keys.length > 1, keys: a.keys.map(make) };
      else out[name] = { keys: [make(a)] };
    }
    out.moves = {};
    for (const [name, a] of Object.entries(set.moves)) {
      const [wind, hit, follow, more] = a, o = more || {}, w = make(wind);
      out.moves[name] = Object.assign({ cut: [0.75, 2.25] }, o, { keys: o.keys ? keys(o.keys) : [[0, rest, EASE.line], [0.55, w, EASE.out], [0.78, w, EASE.line], [o.at || 1.2, make(hit), EASE.in], [2, make(follow), EASE.out], [3, rest, EASE.both]] });
      out.moves[name].wind = w;
    }
    out.specials = {};
    for (const [name, a] of Object.entries(set.specials)) out.specials[name] = Object.assign({ cut: [0, 999] }, a, { keys: keys(a.keys) });
  }

  function sample(kind, keys, at) {
    if (at <= keys[0][0]) return Float32Array.from(keys[0][1]);
    for (let i = 1; i < keys.length; i++) {
      const [end, pose, ease] = keys[i];
      if (at > end) continue;
      const [start, from] = keys[i - 1], u = ease((at - start) / (end - start));
      return pose === acts[kind].rest ? Puppet.blend(kind, from, pose, u) : Puppet.mix(from, pose, u);
    }
    return Float32Array.from(keys[keys.length - 1][1]);
  }
  // A cycle, such as running: keys evenly spaced around a loop.
  function cycle(a, at) {
    const n = a.keys.length, k = ((at % 1) + 1) % 1 * n, i = Math.floor(k);
    return Puppet.mix(a.keys[i], a.keys[(i + 1) % n], EASE.both(k - i));
  }

  // What is this fighter doing? Gives a name (a new name starts a new animation), and how fast to change to it.
  function doing(p, s) {
    if (p.show) return [p.show, 6]; // intros and finishers, see showtime.js
    if (p.cocoon) return ['cocoon', 4];
    if (p.roll) return ['roll', 2];
    if (p.stun || (p.health <= 0 && s.phase > 1)) {
      if (p.health <= 0 && p.ground) return ['ko', 7];
      return p.pinned ? ['pinned', 2] : p.launched ? ['launched', 3] : ['hurt', 2];
    }
    if (p.move) { const m = MOVES[p.move]; return m.special ? [`!${m.id}${p.stage || ''}`, 3] : [m.id, 2]; }
    if (p.dash) return ['dash', 2];
    if (p.parried) return ['parry', 1];
    if (p.block) return ['block', 3];
    if (p.lag) return ['land', 2];
    if (s.phase > 1 && p.ground && s.players.some((q) => q !== p && q.health <= 0)) return ['win', 8];
    if (p.cling) return ['cling', 4];
    if (p.drifting) return ['float', 6];
    if (p.flying) return ['fly', 4];
    const glides = FIGHTERS[p.kind].glide && p.prev & IN.JUMP && p.vy >= 0 && !p.fast;
    if (!p.ground) return p.wall && p.vy > 0 ? ['wall', 4] : glides ? ['glide', 6] : p.vy < -ONE ? ['rise', 5] : ['fall', 8];
    return Math.abs(p.vx) > 0.6 * ONE ? ['run', 5] : ['idle', 6];
  }

  // One per fighter on screen. step() once per game step, then pose(t) for the picture, t from 0 to 1 between steps.
  function create() {
    let name = '', fade = 0, fadeLen = 1, from = null, last = null, since = 0, phase = 0, wind = 0, lift = 0, clock = 0, face = 0, hop = 0, kind = '';
    let feet = null, trails = [], lastX = 0, lastTime = -1, still = false;

    function target(p, at) {
      if (still) at = 0;
      const set = acts[p.kind], m = p.move && !p.stun && !p.roll ? MOVES[p.move] : null;
      let v, a, u = since + at;
      if (name[0] === '!') {
        a = set.specials[name.slice(1)] || set.specials[name.slice(1).replace(/\d$/, '')];
        if (!a) return [Float32Array.from(set.idle.keys[0]), null, 0];
        u = p.time + at;
        if (a.loop && u > a.loop[0] && u < a.loop[1]) u = a.loop[0] + ((u - a.loop[0]) % a.loop[2]);
        v = sample(p.kind, a.keys, u);
      } else if (m && set.moves[m.id]) {
        a = set.moves[m.id];
        const k = timing(p.kind, moveOf(p.kind, p.move), p.quick), time = p.time + at;
        u = time < k.start ? time / k.start : time < k.start + k.on ? 1 + (time - k.start) / k.on : 2 + (time - k.start - k.on) / k.end;
        v = sample(p.kind, a.keys, u);
        if (p.charge && u < 1) { v = Puppet.mix(v, a.wind, Math.min(1, p.charge / 5)); v[0] += Math.sin(clock * 2.6) * Math.min(1, p.charge / 36); }
      } else {
        a = set[name] || set.idle;
        if (a.once) { const k = clamp(u / a.len, 0, 0.999) * (a.keys.length - 1), i = Math.floor(k); v = Puppet.mix(a.keys[i], a.keys[i + 1], EASE.both(k - i)); } else if (a.loop) v = cycle(a, name === 'run' ? phase : (clock + at) / a.len); else v = Float32Array.from(a.keys[0]);
        if (name === 'roll') { const f = FIGHTERS[p.kind]; v[Puppet.rigs[p.kind].slot.turn] += (a.spin || 1) * ((f.rollFrames - p.roll + at) / f.rollFrames) * 360 * p.rollDir * p.face; }
        if (name === 'launched') v[Puppet.rigs[p.kind].slot.turn] -= (clock + at) * 12;
        if ((name === 'rise' || name === 'fall') && hop > 0 && set.airjump) { const j = set.airjump, k = (1 - (hop - at) / j.len) * (j.keys.length - 1), i = clamp(Math.floor(k), 0, j.keys.length - 2); v = Puppet.mix(j.keys[i], j.keys[i + 1], clamp(k - i, 0, 1)); if (hop < 5) v = Puppet.blend(p.kind, a.keys[0], v, hop / 5); }
      }
      const slot = Puppet.rigs[p.kind].slot;
      if (name === 'wall' && p.wall !== p.face) v[slot.wide] *= -1;
      if (p.kind === 'narendra') {
        if (v[slot.aim] > 0) point(v, slot, p);
        if (p.silk < 2 && v[slot.loaded] === 1) v[slot.loaded] = 0; // out of bolts
      }
      if (a.live) a.live(v, slot, p, clock + at, u);
      return [v, a, u];
    }
    // Narendra turns until the ballista points where he shoots: in the air all of him, on the ground his body, with his legs braced.
    function point(v, slot, p) {
      const m = MOVES[p.move], [ax, ay] = m && m.id === 'ballista' ? AIM[p.aim] : [1, 0], turn = ((Math.atan2(ay, ax) * 180) / Math.PI + 90) * v[slot.aim];
      if (!p.ground) { v[slot.turn] += turn; v[slot.head] -= turn * 0.3; } else { v[slot.body] += turn * 0.36; v[slot.ballista] += turn * 0.64; v[slot.head] -= turn * 0.3; }
    }

    // Loose cloth, and the feet of a walking spider.
    function loosen(v, p) {
      const rig = Puppet.rigs[p.kind], run = Math.abs(p.vx) / ONE;
      if (Poses[p.kind].always) Poses[p.kind].always(v, rig.slot, p, clock, name);
      for (const [bone, much] of Object.entries(rig.cloth)) v[rig.slot[bone]] += much * (clamp(lift * 9, -50, 70) + clamp(wind * 4, -30, 30) + Math.sin(clock * (0.09 + run * 0.12) + much * 9) * (4 + run * 3));
      const plant = v[rig.slot.plant];
      if (feet && plant > 0) feet.forEach((f, i) => { const s = rig.slot['L' + i], home = rig.legs[i].foot[0]; v[s] += (clamp((f.x - p.x / ONE) * p.face / rig.unit - home, -34, 34) - v[s]) * plant; v[s + 1] += (-f.up / rig.unit - v[s + 1]) * plant; });
      return v;
    }
    function walk(p) {
      const rig = Puppet.rigs[p.kind], x = p.x / ONE, vx = p.vx / ONE;
      const spot = (i) => x + p.face * rig.legs[i].foot[0] * rig.unit;
      if (!feet || !p.ground || face !== p.face) { feet = rig.legs.map((_, i) => ({ x: spot(i), up: 0, t: 0, a: 0 })); return; }
      feet.forEach((f, i) => {
        if (f.t) { f.t--; const u = 1 - f.t / 3; f.x = f.a + (spot(i) + vx * 3 - f.a) * u; f.up = Math.sin(u * Math.PI) * 5; if (!f.t) f.up = 0; return; }
        // Three feet stay down while the other three step.
        const busy = feet.some((g, k) => g.t && [0, 1, 0, 1, 1, 0][k] !== [0, 1, 0, 1, 1, 0][i]);
        const off = Math.abs(f.x - spot(i));
        if (off > 60) f.x = spot(i); else if (off > 3 && !busy) { f.t = 3; f.a = f.x; }
      });
    }

    function full(p, at) {
      const [v, a, u] = target(p, at);
      if (fade > 0 && from && from.length === v.length) {
        const k = 1 - Math.max(0, fade - at) / fadeLen;
        return [loosen(Puppet.blend(p.kind, from, v, EASE.out(clamp(k, 0, 1))), p), a, u];
      }
      return [loosen(v, p), a, u];
    }

    return {
      get trails() { return trails; },
      step(p, s) {
        if (kind !== p.kind) { kind = p.kind; name = ''; last = null; feet = null; phase = 0; trails = []; }
        clock++; since++;
        if (fade > 0) fade--;
        if (hop > 0) hop--;
        if (p.ground || p.stun || p.move) hop = 0;
        still = p.move && p.time === lastTime; lastTime = p.time; // held, such as while charging
        if (Math.abs(p.x - lastX) > 40 * ONE) { trails = []; feet = null; } // teleported
        lastX = p.x;
        const [now, speed] = doing(p, s), again = p.move && p.time <= 1 && since > 1 && !p.charge;
        if (now !== name || again) { name = now; since = 0; from = last; fade = fadeLen = speed; }
        phase += (p.vx * p.face) / ONE / (acts[kind].run.len || 40);
        wind += (-p.vx * p.face / ONE - wind) * 0.3; lift += (p.vy / ONE - lift) * 0.3;
        if (Puppet.rigs[kind].legs.length) walk(p);
        face = p.face;

        // Where the sword, claw, wing or leg went during this step, for its trail
        trails = trails.filter((q) => --q.life > 0);
        for (let k = 1; k <= 6; k++) {
          const [v, a, u] = full(p, k / 6 - 1);
          if (k === 6) last = v;
          if (!a || !a.trail || u < a.cut[0] || u > a.cut[1]) continue;
          const solved = Puppet.solve(kind, v, p.face), long = Math.round((a.long || 9) * 0.75);
          for (const end of a.trail) {
            const tip = Poses[kind].swapTip ? Poses[kind].swapTip(p, end) : end, q = Puppet.tip(kind, solved, tip);
            if (!q) continue;
            const x = (p.x - p.vx * (1 - k / 6)) / ONE, y = (p.y - p.vy * (1 - k / 6)) / ONE;
            const floor = p.ground ? y + 1 : 1e9; // on the ground, trails stay above it
            trails.push({ tip, x: x + q[0], y: Math.min(floor, y + q[1]), bx: x + q[2], by: Math.min(floor, y + q[3]), life: long, max: long, wide: a.big ? 1 : 0, run: `${name}${clock - since}` });
          }
        }
      },
      airjump() { hop = acts[kind] && acts[kind].airjump ? acts[kind].airjump.len : 0; },
      // The pose now, and which parts are drawn in front.
      pose(p, at) {
        const [v, a, u] = full(p, at - 1);
        return { v, front: a && a.front && (!a.cut || (u >= a.cut[0] && u <= a.cut[1] + 0.5)) ? a.front : null };
      },
    };
  }

  const api = { create, acts, sample, EASE };
  if (node) module.exports = api; else root.Acting = api;
})(typeof self !== 'undefined' ? self : this);
