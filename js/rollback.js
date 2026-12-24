// Keeps an online fight the same on both computers.
//
// Each computer runs the whole fight and only sends which keys its own player
// pressed. Your own keys work right away. Until your friend's keys arrive, the
// game guesses that they still hold what they held last. When a guess turns out
// wrong, it goes back to that moment and quickly plays it again with the right
// keys. That works because the same keys always give the same fight (js/sim.js).
(function (root) {
  'use strict';
  const AHEAD = 16; // how many steps to guess at most, then wait for your friend
  const CHECK = 60; // compare both fights this often, in steps
  const KEYS = 0xffff;

  function copy(o) {
    if (typeof o !== 'object' || o === null) return o;
    if (Array.isArray(o)) return o.map(copy);
    const c = {};
    for (const k in o) c[k] = copy(o[k]);
    return c;
  }
  // A short number that stands for a whole fight, to compare two of them.
  function sum(state) {
    const text = JSON.stringify(state);
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    return h >>> 0;
  }

  // id: which match this is. state: the fight at the start. me: 0 or 1. delay: how many steps your own keys wait, so fewer guesses are needed.
  // step(state, keys) plays one step and returns what happened in it.
  function create({ id, state, me, delay, step }) {
    let now = state, before = copy(state), frame = 0;
    const mine = new Array(delay).fill(0), theirs = new Array(delay).fill(0); // the keys in every step
    const guessed = []; // what I played for them
    const saved = new Map(); // the fight before each step that may still change
    const sums = new Map(); // steps that can't change any more, to compare
    let wrong = -1; // the first step I guessed wrong
    let got = delay; // how many of my keys they have
    let theirFrame = 0, theirLead = 0, lead = 0, floor = -1, split = false, last = null;
    let shown = []; // what has been on screen lately, so nothing is shown twice
    const slip = [[0, 0], [0, 0]]; // how far each fighter is still drawn from where they really are

    const settled = () => Math.min(theirs.length, frame, wrong < 0 ? frame : wrong); // up to here nothing can change
    const at = (f) => (f === frame ? now : saved.get(f));

    function play() {
      saved.set(frame, copy(now));
      before = saved.get(frame);
      const their = frame < theirs.length ? theirs[frame] : theirs[theirs.length - 1] | 0;
      guessed[frame] = their;
      const events = step(now, me ? [their, mine[frame] | 0] : [mine[frame] | 0, their]);
      frame++;
      return events;
    }
    // Leaves out what was already on screen a few steps earlier or later.
    function fresh(events, old) {
      return events.filter((e) => {
        const key = [e.type, e.player, e.fx, e.move, e.thing, e.card].join(), f = frame - 1;
        const n = old.findIndex((q) => q.key === key && Math.abs(q.frame - f) <= 8);
        if (n >= 0) old.splice(n, 1);
        shown.push({ key, frame: f });
        return n < 0;
      });
    }
    function again(from) {
      const to = frame, was = now.players.map((p) => [p.x, p.y]), round = now.round, events = [];
      const old = shown.filter((q) => q.frame >= from);
      shown = shown.filter((q) => q.frame < from);
      now = copy(saved.get(from)); frame = from; wrong = -1;
      while (frame < to) events.push(...fresh(play(), old));
      // Slide to the right place instead of jumping there.
      now.players.forEach((p, i) => {
        const dx = slip[i][0] + was[i][0] - p.x, dy = slip[i][1] + was[i][1] - p.y;
        slip[i] = now.round === round && Math.abs(dx) + Math.abs(dy) < 90 * 256 ? [dx, dy] : [0, 0];
      });
      return events;
    }
    function tidy() {
      const done = settled();
      for (const f of [...saved.keys()].sort((a, b) => a - b)) {
        if (f > done) break;
        if (f % CHECK === 0 && !sums.has(f)) { last = [f, sum(saved.get(f))]; sums.set(f, last[1]); sums.delete(f - CHECK * 20); }
        if (f < done) saved.delete(f);
      }
      shown = shown.filter((q) => q.frame > frame - 60);
    }

    // One step with the keys pressed now. moved is false while waiting for your friend.
    function tick(keys) {
      const events = wrong >= 0 ? again(wrong) : [];
      const moved = frame - theirs.length < AHEAD;
      if (moved) {
        mine[frame + delay] = keys & KEYS;
        events.push(...fresh(play(), []));
        for (const s of slip) { s[0] = Math.trunc(s[0] * 0.75); s[1] = Math.trunc(s[1] * 0.75); }
      }
      tidy();
      return { events, moved };
    }
    // What to send: every key they don't have yet, so a lost message never matters.
    function packet() {
      return { id, f: frame, n: theirs.length, s: got, k: mine.slice(got, got + 200), d: Math.round(lead), c: last };
    }
    const whole = (n) => Number.isInteger(n) && n >= 0;
    function receive(p) {
      if (!p || p.id !== id || !whole(p.f) || !whole(p.n) || !whole(p.s) || !Array.isArray(p.k) || !p.k.every(whole)) return;
      if (p.n > got) got = Math.min(p.n, mine.length);
      p.k.forEach((key, n) => {
        const f = p.s + n;
        if (f !== theirs.length || f > frame + 600) return;
        theirs.push(key & KEYS);
        if (f < frame && guessed[f] !== (key & KEYS) && wrong < 0) wrong = f;
      });
      if (p.f >= theirFrame) {
        theirFrame = p.f; theirLead = Number(p.d) || 0;
        lead += (frame - p.f - lead) * 0.1;
      }
      if (Array.isArray(p.c) && p.c[0] > floor && sums.has(p.c[0]) && sums.get(p.c[0]) !== p.c[1]) split = true;
    }
    // Whoever is ahead runs a little slower, until both are level: 1 is normal speed, 1.1 is slower.
    const pace = () => 1 + Math.min(0.12, Math.max(0, (lead - theirLead) / 2 - 0.5) * 0.04);

    // This should never happen. If the two fights ever differ, the one who made the room sends theirs over.
    function rescue() {
      if (wrong >= 0) again(wrong);
      const f = settled();
      split = false; floor = f;
      return { id, f, s: copy(at(f)) };
    }
    function load(r) {
      if (!r || r.id !== id || !whole(r.f) || !r.s || !Array.isArray(r.s.players)) return;
      while (theirs.length < r.f) theirs.push(0);
      while (mine.length < r.f + delay) mine.push(mine[mine.length - 1] | 0);
      const to = Math.max(frame, r.f);
      now = copy(r.s); frame = r.f; wrong = -1; floor = r.f; split = false; last = null;
      saved.clear(); sums.clear();
      before = copy(now);
      while (frame < to) fresh(play(), []);
    }

    // For people who watch: every key pressed from step f on that can't change any more, as [how many steps, player 1's keys, player 2's keys].
    function keysFrom(f) {
      const runs = [], end = settled();
      for (; f < end; f++) {
        const a = mine[f] | 0, b = theirs[f] | 0, [one, two] = me ? [b, a] : [a, b], run = runs[runs.length - 1];
        if (run && run[1] === one && run[2] === two) run[0]++; else runs.push([1, one, two]);
      }
      return { f: end, runs };
    }

    const drawn = (s) => (slip.every((q) => !q[0] && !q[1]) ? s : { ...s, players: s.players.map((p, i) => ({ ...p, x: p.x + slip[i][0], y: p.y + slip[i][1] })) });
    return {
      id, me, tick, packet, receive, pace, rescue, load, keysFrom,
      get now() { return now; }, get frame() { return frame; },
      get sure() { return at(settled()) || now; }, // the fight as far as both players agree on it
      get split() { return split; },
      get pictures() { return [drawn(before.round === now.round ? before : now), drawn(now)]; }, // the last step and this one, to draw
    };
  }
  // Watching a fight between two others. It has the same shape as a fight you play in, but only plays keys that are certain, a moment later.
  function watch({ id, state, step }) {
    const LATE = 24; // how many steps to stay behind, so it never has to stop
    let now = state, before = copy(state), frame = 0, started = false;
    const runs = [];
    let left = 0;
    function one() {
      const run = runs[0];
      frame++; left--;
      if (!--run[0]) runs.shift();
      return step(now, [run[1], run[2]]);
    }
    return {
      id, me: -1,
      add(more) {
        if (!Array.isArray(more)) return;
        for (const r of more) if (Array.isArray(r) && r.length === 3 && r.every((n) => Number.isInteger(n) && n >= 0) && r[0] && r[0] < 1e6) { runs.push([r[0], r[1] & KEYS, r[2] & KEYS]); left += r[0]; }
      },
      tick() {
        if (!started && left < LATE) return { events: [], moved: false };
        started = true;
        // Someone who comes in late sees the fight so far go by very fast.
        const until = Date.now() + 10;
        while (left > 240 && Date.now() < until) one();
        if (!left) { started = now.phase === 3; return { events: [], moved: false }; }
        before = copy(now);
        return { events: one(), moved: true };
      },
      pace: () => (left > LATE * 2 ? 0.8 : left < LATE / 2 ? 1.05 : 1),
      get now() { return now; }, get frame() { return frame; }, get sure() { return now; }, get behind() { return left; },
      get pictures() { return [before.round === now.round ? before : now, now]; },
    };
  }
  // How long your own keys should wait, for a message that takes `ping` milliseconds there and back.
  const delayFor = (ping) => Math.max(1, Math.min(4, Math.round(ping / 2 / 16.7 * 0.6)));

  const api = { create, watch, delayFor, copy, sum, AHEAD };
  if (typeof module !== 'undefined') module.exports = api; else root.Rollback = api;
})(typeof self !== 'undefined' ? self : this);
