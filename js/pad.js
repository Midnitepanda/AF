// Controllers: reading the sticks and buttons, what the buttons are called, and a cursor that reaches every button of a menu without a mouse.
// What each button does in a fight is in js/options.js. Who plays with which controller is in js/main.js.
(function (root) {
  'use strict';
  // The names of the buttons, in the order browsers use. A controller is known by its maker's number in its name.
  const NAMES = {
    xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'Left stick', 'Right stick'],
    playstation: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3'],
    nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '-', '+', 'Left stick', 'Right stick'],
  };
  const kindOf = (id) => (/054c|playstation|dualsense|dualshock/i.test(id) ? 'playstation' : /057e|nintendo|joy-?con|switch|^pro controller/i.test(id) ? 'nintendo' : 'xbox');
  const WAYS = ['up', 'down', 'left', 'right'], HAT = [['up'], ['up', 'right'], ['right'], ['down', 'right'], ['down'], ['down', 'left'], ['left'], ['up', 'left']];
  const FAR = 0.5, NEAR = 0.35, UP = 0.6; // how far a stick has to go before it counts, and how far back before it stops. Up jumps, so it takes a bit more
  const WAIT = 380, AGAIN = 120; // holding a direction in a menu: milliseconds before it repeats, and between repeats

  function read(g, was) {
    const down = new Set(), [x = 0, y = 0] = g.axes, on = (way, v, far) => { if (v > (was.has(way) ? NEAR : far)) down.add(way); };
    g.buttons.forEach((b, n) => { if (b.pressed || b.value > 0.5) { if (n < 12) down.add(n); else if (n < 16) down.add(WAYS[n - 12]); } });
    on('left', -x, FAR); on('right', x, FAR); on('up', -y, UP); on('down', y, FAR);
    // Controllers the browser doesn't know can have their cross on one axis: eight steps from up, clockwise.
    const hat = g.mapping === 'standard' ? 9 : g.axes[9];
    if (hat >= -1.01 && hat <= 1.01) for (const way of HAT[Math.round((hat + 1) * 3.5)] || []) down.add(way);
    return down;
  }

  // All controllers that are connected now. Browsers only show a controller after a button is pressed on it.
  function create() {
    let list = [];
    return {
      get list() { return list; },
      // Reads every controller. Calls changed(came, went) when one is new or gone.
      poll(now, changed) {
        let found = [];
        try { found = [...navigator.getGamepads()].filter((g) => g && g.connected); } catch (e) { /* not allowed here */ }
        const old = list;
        list = found.map((g) => old.find((p) => p.index === g.index && p.id === g.id) || { index: g.index, id: g.id, kind: kindOf(g.id), down: new Set(), fresh: new Set(), quiet: new Set(), menu: [], next: 0 });
        const came = list.filter((p) => !old.includes(p)), went = old.filter((p) => !list.includes(p));
        list.forEach((p, k) => {
          const down = read(found[k], p.down);
          p.fresh = new Set([...down].filter((b) => !p.down.has(b)));
          p.down = down;
          for (const b of p.quiet) if (!down.has(b)) p.quiet.delete(b);
          // The same as steps through a menu: directions repeat, buttons don't.
          const [yes, no] = p.kind === 'nintendo' ? [1, 0] : [0, 1];
          p.yes = yes;
          p.menu = [...p.fresh].map((b) => (b === yes ? 'yes' : b === no ? 'no' : b === 9 ? 'start' : b === 4 ? 'before' : b === 5 ? 'after' : b)).filter((b) => typeof b === 'string');
          const held = WAYS.filter((way) => down.has(way));
          if (held.some((way) => p.fresh.has(way))) p.next = now + WAIT;
          else if (held.length && now >= p.next) { p.next = now + AGAIN; p.menu.push(held[0]); }
        });
        if (came.length || went.length) changed(came, went);
        return list;
      },
      // What is held now does nothing in the fight until it's let go: it was meant for a menu.
      hush(p) { for (const b of p.down) p.quiet.add(b); },
      // The buttons held for the fight, or only the new ones, as the fight's own bits
      bits(p, map, only = p.down) { let bits = 0; for (const b of only) if (!p.quiet.has(b)) bits |= map[b] || 0; return bits; },
    };
  }

  // ---- The cursor ----
  function cursor() {
    let at = null, spot = null, inside = null; // spot: where it was, for when the page draws its buttons again
    const box = (b) => b.getBoundingClientRect();
    const all = () => [...inside.querySelectorAll('button')].filter((b) => !b.disabled && b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden');
    const gap = (a1, a2, b1, b2) => Math.max(0, b1 - a2, a1 - b2); // between two stretches
    function aim(b) {
      if (at) at.classList.remove('aim');
      at = b || null;
      if (!at) return;
      at.classList.add('aim'); at.scrollIntoView({ block: 'nearest' }); spot = box(at);
    }
    // Finds its place again: the same button, or whatever is closest to where it was
    function here() {
      if (at && at.isConnected && at.getClientRects().length && inside.contains(at)) return at;
      const list = all(), far = (b) => { const r = box(b); return Math.abs(r.left - spot.left) + Math.abs(r.top - spot.top); };
      aim(spot ? list.reduce((a, b) => (!a || far(b) < far(a) ? b : a), null) : list.find((b) => b.closest('.panel, #goods')) || list[0]);
      return null;
    }
    return {
      get at() { return at; },
      // Starts in this part of the page
      open(part) { if (inside !== part) { this.close(); inside = part; } here(); },
      close() { aim(null); spot = inside = null; },
      move(way) {
        const from = here(), across = way === 'left' || way === 'right';
        if (!from) return;
        const a = box(from), side = { left: (r) => a.left - r.right, right: (r) => r.left - a.right, up: (r) => a.top - r.bottom, down: (r) => r.top - a.bottom }[way];
        let best = null, least = Infinity;
        for (const b of all()) {
          const r = box(b), ahead = side(r), beside = across ? gap(a.top, a.bottom, r.top, r.bottom) : gap(a.left, a.right, r.left, r.right);
          if (b === from || ahead < -4 || (across && beside > 0)) continue;
          const cost = ahead + beside * 2 + (across ? 0 : Math.abs(r.left - a.left) * 0.05);
          if (cost < least) { least = cost; best = b; }
        }
        if (best) { aim(best); if (root.Effects) root.Effects.play('menu-move', 0.8); }
      },
      press() { const b = here(); if (b) { b.click(); if (inside) here(); } },
    };
  }

  // What the buttons for yes and no are called
  const answers = (kind) => (kind === 'nintendo' ? [1, 0] : [0, 1]).map((b) => NAMES[kind][b]);
  root.Pad = { create, cursor, NAMES, answers };
})(self);
