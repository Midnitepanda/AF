// How each fighter shows off their power on the fighter screen (js/select.js), when you point at them.
//
// Each entrance is written in steps, 60 a second, from the moment someone points at the fighter:
//   len: how long it takes.   moves: [step, move, stage] of the fight's own animations. '' stands still again.
//   shift(t): how far from their place they are.   gone(t): whether you can't see them.   sounds: [step, sound, how loud, pitch].   chosen: [sound, how loud, pitch] when someone picks them.
//   under(T, t, all) draws inside the frame, behind(T, t, all) outside it too but still behind the fighter, over(T, t, all) in front. all: steps since you pointed at them, also after len.
// T draws in fight pixels from the fighter's feet: forward is positive, up is negative.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const part = (t, a, b) => clamp((t - a) / (b - a)), out = (u) => 1 - (1 - u) * (1 - u), wave = (n, k) => Math.sin(n * 12.9898 + k * 78.233) * 0.5 + 0.5; // wave: always the same number for the same n and k

  const ENTRANCES = {
    // His shadow clone steps out, they trade places in smoke, and he cuts his way back
    victor: {
      len: 100, moves: [[0, 'clone'], [20, 'cut'], [66, '']],
      chosen: [['cut-heavy', 0.8], ['smoke', 0.6, 0.85]],
      sounds: [[3, 'smoke', 0.5], [18, 'smoke', 0.6], [29, 'swing-blade', 0.7], [40, 'cut-heavy', 0.6]],
      shift: (t) => (t < 18 ? 0 : t < 29 ? -20 : t < 32 ? -20 + 38 * ((t - 28) / 3) : t < 48 ? 14 : 14 * (1 - out(part(t, 48, 66)))),
      gone: (t) => t >= 17 && t < 20,
      under(T, t, all) {
        for (let k = 0; k < 7; k++) { const u = ((all * 0.012 + wave(k, 1)) % 1); T.ball(-20 + k * 8 + Math.sin(all * 0.03 + k) * 4, -u * 44, 5 * (1 - u), T.look.magic, 0.3 * (1 - u)); } // his shadows never rest
      },
      behind(T, t) {
        if (t > 5 && t < 18) T.ghost(-20, part(t, 5, 10) * 0.9); // the clone, then in his place after they trade
        if (t >= 18 && t < 42) T.ghost(0, 0.9 * (1 - part(t, 34, 42)));
        if (t >= 29 && t < 40) for (let k = 1; k < 5; k++) T.ghost(-20 + k * 8, (0.55 * k / 4) * (1 - part(t, 31, 40)));
      },
      over(T, t) {
        T.smoke(-20, t - 4); T.smoke(0, t - 17); T.smoke(-20, t - 17); T.smoke(0, t - 38);
        if (t >= 29 && t < 36) T.slash(-50, -17, 60, -21, 3 * (1 - part(t, 30, 36)), '#ffffff');
        [[-34, -46, 30, 2], [-30, -4, 36, -40], [-42, -26, 42, -18]].forEach(([a, b, c, d], k) => { const u = part(t, 40 + k * 3, 52 + k * 3); if (u > 0 && u < 1) { T.slash(a, b, c, d, 4.5 * (1 - u), T.look.magic); T.slash(a, b, c, d, 2.2 * (1 - u), '#ffffff'); } }); // the cuts open a moment later
        if (t === 40) T.jolt(4);
      },
    },

    // Feathers burst out of her, hang in the air under the moon, then all dart away
    evenfall: {
      len: 96, moves: [[4, 'feathers'], [30, 'rune'], [51, '']],
      chosen: [['boom-magic', 0.6], ['feathers', 0.8]],
      sounds: [[1, 'night', 0.35], [4, 'cast', 0.5], [12, 'feathers', 0.8], [34, 'dash-magic', 0.4], [40, 'swing-blade', 0.5]],
      under(T, t, all) {
        const rise = out(part(all, 0, 26)), y = -36 - Math.sin(all * 0.02) * 1.5 + (1 - rise) * 34;
        T.ball(4, y, 21 * rise, T.look.magic, 0.35); T.ball(4, y, 18 * rise, '#8fc4ff', 0.9); T.ball(4, y, 16.5 * rise, '#e8f6ff', 1);
        for (const [a, b, r] of [[-7, -5, 3.4], [5, 4, 4.4], [7, -8, 2.2]]) T.ball(4 + a * rise, y + b * rise, r * rise, '#a9c4ee', 1);
        T.ngon(4, y, 26 * rise, 8, all * 0.02, T.look.light); T.ngon(4, y, 31 * rise, 4, -all * 0.03, T.look.hot);
      },
      over(T, t) {
        for (let k = 0; k < 7; k++) {
          const a = -Math.PI * (0.02 + 0.16 * k), go = out(part(t, 12, 20)), wait = 34 + k * 2, dart = t - wait;
          if (t < 12 || dart > 26) continue;
          const [x, y] = T.keep(Math.cos(a) * 34 * go, -20 + Math.sin(a) * 30 * go, 11, 11);
          if (dart < 0) T.feather(x, y, t < 20 ? a : a * (1 - part(t, 20, 32)), t < 20 ? T.look.hot : T.look.light);
          else { T.line(x + dart * 11 - 26, y, x + dart * 11, y, T.look.light, 0.6); T.feather(x + dart * 11, y, 0, T.look.hot); T.bump(x + dart * 11, 1.5); }
        }
        T.ring(0, -18, t - 12, 34, T.look.hot);
      },
    },

    // One sumo stomp: rock bursts out on both sides and his ball jumps
    defeater: {
      len: 90, moves: [[0, 'quake'], [44, '']],
      chosen: [['crater-big', 0.7], ['growl', 0.8, 0.75]],
      sounds: [[1, 'growl', 0.5, 0.75], [13, 'slam', 0.8], [14, 'rock', 0.8], [44, 'bounce', 0.6], [58, 'crumble', 0.4]],
      ball: (t) => (t < 14 || t > 44 ? 0 : 34 * Math.sin(Math.PI * part(t, 14, 44))),
      behind(T, t) {
        const up = out(part(t, 14, 21)) * (1 - part(t, 58, 74)); // and back into the ground, so they don't hide the others
        for (const [x, h, lean] of [[-36, 26, -7], [34, 30, 8], [-22, 40, -5], [21, 44, 6], [0, 50, 1]]) T.spike(x, h * up, lean);
      },
      over(T, t) {
        if (t === 14) { T.jolt(8); for (const x of [-60, -30, 30, 60, 90]) T.bump(x, 4); }
        T.ring(0, 0, t - 14, 62, T.look.hot, 0.25); T.ring(0, 0, t - 17, 48, T.look.magic, 0.25);
        for (let k = 0; k < 16; k++) { const u = (t - 14) / 40, a = -Math.PI * (0.1 + 0.8 * wave(k, 2)), v = 34 + 40 * wave(k, 3); if (u > 0 && u < 1) T.dot(Math.cos(a) * v * u * 1.6, Math.sin(a) * v * u * 1.7 + 74 * u * u, k % 3 ? 2 : 3, ['#8a5a3c', '#4c2d2c', T.look.magic][k % 3]); }
      },
    },

    // Loads the ballista, and the shot goes straight across the screen
    narendra: {
      len: 96, moves: [[4, 'ballista'], [32, 'ballista'], [56, '']],
      chosen: [['spear', 0.8], ['web', 0.6]],
      sounds: [[1, 'web', 0.5], [5, 'thread', 0.5], [11, 'bolt', 0.8], [39, 'bolt', 0.7]],
      shift: (t) => -7 * (t < 11 ? 0 : t < 39 ? 1 - out(part(t, 11, 24)) : 1 - out(part(t, 39, 52))), // it kicks
      under(T, t, all) {
        const grow = out(part(all, 0, 18)), n = 8, at = (k, r) => [Math.cos((k * TAU) / n + 0.2) * 44 * r * grow, -20 + Math.sin((k * TAU) / n + 0.2) * 38 * r * grow];
        for (let k = 0; k < n; k++) { T.line(0, -20, ...at(k, 1.15), '#ffd8d0', 0.5); for (const r of [0.3, 0.55, 0.8, 1.05]) T.line(...at(k, r), ...at(k + 1, r), '#ffd8d0', 0.45); }
      },
      over(T, t) {
        const [mx, my] = T.tip('mount') || [16, -20];
        if (t < 11) for (let k = 0; k < 6; k++) { const a = (k * TAU) / 6 + t * 0.2, r = 22 * (1 - part(t, 1, 11)); T.dot(mx + Math.cos(a) * r, my + Math.sin(a) * r, 2, T.look.hot); } // light gathers on the point
        for (const from of [11, 39]) {
          const u = t - from;
          if (u < 0 || u > 34) continue;
          const x = 26 + u * 13, y = -22;
          if (u < 9) { T.ball(24, y, 11 * (1 - u / 9), T.look.magic, 0.8); T.ball(24, y, 7 * (1 - u / 9), '#ffffff', 1); }
          T.line(Math.max(20, x - 90), y, x, y, T.look.magic, 0.6); T.line(Math.max(20, x - 60), y - 1, x, y - 1, T.look.hot, 0.8); T.bolt(x, y);
          T.ring(24, y, u, 26, T.look.hot); T.bump(x, 4); if (!u) T.jolt(5);
        }
      },
    },

    // Throws the shield across the screen, catches it, and howls at the moon
    wiggles: {
      len: 128, moves: [[0, 'fetch'], [26, ''], [58, 'howl'], [102, '']],
      chosen: [['howl', 0.7, 1.1], ['clang', 0.6]],
      sounds: [[8, 'shield-throw', 0.7], [44, 'catch', 0.7], [72, 'howl', 0.6]],
      bare: (t) => t >= 9 && t < 44,
      caught: (t) => (t >= 44 && t < 58 ? 58 - t : 0),
      under(T, t, all) {
        const rise = out(part(all, 40, 72)), y = -34 + (1 - rise) * 40;
        if (rise > 0) { T.ball(0, y, 25 * rise, T.look.light, 0.3); T.ball(0, y, 21 * rise, '#ffe9a8', 1); for (const [a, b, r] of [[-8, -6, 4], [7, 3, 5], [3, -11, 2.6]]) T.ball(a, y + b, r * rise, '#e8c878', 1); }
        for (let k = 0; k < 3; k++) T.ring(4, -34, t - 72 - k * 8, 66, k % 2 ? T.look.light : T.look.hot, 0.86);
        if (t === 73) T.jolt(4);
      },
      over(T, t) {
        if (t >= 9 && t < 44) {
          const u = (t - 9) / 35, x = 20 + Math.sin(Math.PI * Math.pow(u, 0.85)) * 150, y = -20 - Math.sin(TAU * u) * 13;
          for (let k = 5; k > 0; k--) { const w = Math.max(0, u - k * 0.022); T.ball(20 + Math.sin(Math.PI * Math.pow(w, 0.85)) * 150, -20 - Math.sin(TAU * w) * 13, 5 - k * 0.7, T.look.hot, 0.16 * (6 - k)); }
          T.shield(x, y, 0.45 + 0.25 * Math.sin(t * 0.9), Math.sin(t * 0.4) * 0.5); T.bump(x, 3);
        }
        T.ring(16, -20, t - 44, 24, '#ffffff');
      },
    },

    // Snaps a firefly out of the air with his tongue, and the flood comes with him
    bogwick: {
      len: 110, moves: [[2, 'tongue'], [20, 'tongue', 1], [44, 'spit'], [72, '']],
      chosen: [['croak-big', 0.8], ['splash-big', 0.6]],
      sounds: [[1, 'croak', 0.5], [9, 'tongue', 0.7], [20, 'slurp', 0.6], [30, 'gulp', 0.6], [51, 'spit', 0.6], [53, 'splash', 0.6]],
      under(T, t, all) {
        for (let k = 0; k < 6; k++) { const u = (all * 0.008 + wave(k, 4)) % 1; T.ngon(-30 + k * 12 + Math.sin(all * 0.05 + k * 2) * 2, -4 - u * 46, 2.4, 8, 0, T.look.hot, 0.8 * (1 - u)); } // bubbles
      },
      over(T, t, all) {
        const [mx, my] = T.tip('mouth') || [14, -22], [fx, fy] = T.keep(74, my - 5, 8, 8), reach = t < 9 ? 0 : t < 13 ? (t - 9) / 4 : t < 20 ? 1 : t < 27 ? (1 - part(t, 20, 27)) ** 2 : 0;
        const x = mx + (fx - mx) * reach, y = my + (fy - my) * reach;
        if (t < 13) { const a = t * 0.7; T.ball(fx + Math.cos(a) * 3 * (1 - reach), fy + Math.sin(a * 1.4) * 3 * (1 - reach), 4, '#ffe96a', 0.4); T.dot(fx + Math.cos(a) * 3, fy + Math.sin(a * 1.4) * 3, 2, '#fffbd0'); }
        if (reach > 0) { T.tongue(mx, my, x, y, t < 13 ? Math.sin(t * 1.4) * 5 : t < 20 ? 0 : Math.sin(t * 1.9) * 6); if (t >= 13) { T.ball(x, y, 4, '#ffe96a', 0.5); T.dot(x, y, 2, '#fffbd0'); } T.bump(x, 1.5); }
        T.ring(fx, fy, t - 13, 14, '#ffb0be');
        if (t >= 52 && t < 90) { const u = t - 52, bx = 22 + u * 9, by = -22 - u * 0.9 + u * u * 0.055; T.ball(bx, by, 6.5, T.look.night, 1); T.ball(bx, by, 5.4, T.look.magic, 1); T.ball(bx - 1.5, by - 1.5, 2, T.look.hot, 1); for (let k = 1; k < 5; k++) T.dot(bx - k * 6, by + Math.sin(t + k * 2) * 3, 2, T.look.magic); T.bump(bx, 2); }
        T.water(out(part(all, 24, 60)) * 9, all);
        for (let k = 0; k < 12; k++) { const u = (t - 30 - k) / 26, a = -Math.PI * (0.15 + 0.7 * wave(k, 5)); if (u > 0 && u < 1) T.dot(Math.cos(a) * 44 * u, -6 + Math.sin(a) * 52 * u + 50 * u * u, 2, k % 2 ? T.look.magic : T.look.hot); }
      },
    },

    // Asleep in front of a dream moon while his other lives run past. Then everything goes off the shelf
    tribbles: {
      len: 124, moves: [[0, 'nap'], [40, 'swat'], [62, '']],
      chosen: [['meow', 0.9], ['paw', 0.7]],
      sounds: [[1, 'purr', 0.6], [10, 'pop', 0.4, 1.2], [16, 'pop', 0.4, 1.3], [22, 'pop', 0.4, 1.4], [48, 'paw', 0.9, 1.1], [58, 'glass', 0.7], [66, 'clang', 0.4, 0.6], [76, 'meow', 0.5]],
      under(T, t, all) {
        const rise = out(part(all, 0, 26)), y = -34 + (1 - rise) * 40;
        T.ball(0, y, 25 * rise, T.look.magic, 0.3); T.ball(0, y, 21 * rise, T.look.light, 1); T.ball(8 * rise, y - 6 * rise, 18 * rise, T.look.night, 1); // a thin moon, like the one on his hat
        for (let k = 0; k < 8; k++) if ((all + k * 23) % 90 < 60) T.dot(-26 + wave(k, 6) * 56, -12 - wave(k, 7) * 58, k % 3 ? 1 : 2, T.look.hot);
        for (let k = 0; k < 2; k++) { // two of his other lives
          const u = (all + k * 45) % 90, d = k ? -1 : 1, x = d * (-64 + u * 2.2), s = Math.sin(all * 0.7 + k), b = k ? -30 : -9;
          if (all > 20 && u < 60) T.poly([[-17, -5 + s], [-12, -6 + s], [-8, -2], [3, -4], [5, -8], [6, -11], [8, -8], [10, -8], [12, -11], [13, -6], [14, -4], [12, -1], [8, 0], [14 + s * 2, 3], [10, 3], [4, 1], [-3, 1], [-9 - s * 2, 4], [-12 - s * 2, 3], [-8, 0], [-12, -4 + s]].map(([a, c]) => [x + a * d, b + c]), T.look.magic, 0.9);
        }
      },
      over(T, t, all) {
        const turn = (x, y, a, list) => list.map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]);
        [[-54, 0], [-34, 1], [-14, 3]].forEach(([h, kind], k) => { // vase, cactus, anvil
          const u = t - 48 - k * 2, size = out(part(t, 8 + k * 6, 16 + k * 6)), a = u > 0 ? u * (0.2 + k * 0.05) : Math.sin(all * 0.06 + k) * 0.1, [edge] = T.keep(32, h, 12, 12), x = edge + Math.max(0, u) * (11 - k), y = h + (u > 0 ? -u * 0.9 + u * u * 0.05 : Math.sin(all * 0.08 + k * 2) * 1.5);
          if (size <= 0 || u > 44) return;
          const put = (list, color) => T.poly(turn(x, y, a, list.map(([p, q]) => [p * size, q * size])), color);
          if (u <= 0) T.ngon(x, y, 11 * size, 6, all * 0.03, T.look.magic, 0.6); else { T.line(x - 22, y, x - 6, y, T.look.hot, 0.6); T.bump(x, 3); }
          if (kind === 0) { put([[-3, -8], [3, -8], [2, -5], [6, 0], [3, 7], [-3, 7], [-6, 0], [-2, -5]], '#182458'); put([[-2, -7], [2, -7], [1, -4], [5, 0], [2, 6], [-2, 6], [-5, 0], [-1, -4]], '#7fb0f0'); put([[-5, -1], [5, -1], [5, 1], [-5, 1]], '#f4f8ff'); }
          else if (kind === 1) { put([[-3, 1], [-3, -2], [-7, -3], [-6, -7], [-3, -5], [-2, -10], [2, -10], [3, -4], [6, -8], [7, -3], [3, 0], [3, 1]], '#2f7a48'); put([[-3, 1], [-2, -9], [0, -9], [0, 1]], '#5cb86a'); put([[-6, 1], [6, 1], [4, 8], [-4, 8]], '#b8542e'); put([[-6, 1], [6, 1], [6, 3], [-6, 3]], '#e8864a'); }
          else { put([[-10, -6], [8, -6], [8, -2], [3, 0], [6, 6], [-5, 6], [-3, 0], [-7, -1]], '#3c4258'); put([[-10, -6], [8, -6], [8, -4], [-8, -4]], '#a8b4d0'); }
        });
        if (t >= 34 && t < 72) { // and the paw
          const go = out(part(t, 45, 52)), x = -34 + go * 60, gone = 1 - part(t, 58, 72), y = -32;
          T.poly([[x - 12, y - 9], [x - 40, y - 7], [x - 32, y], [x - 42, y + 7], [x - 12, y + 9]], T.look.base, 0.6 * gone);
          for (const [more, color] of [[1.6, T.look.night], [0, T.look.base]]) { T.ball(x, y, 14 + more, color, gone); for (const [a, b] of [[6, -12], [14, -5], [14, 5], [6, 12]]) T.ball(x + a, y + b, 5.4 + more, color, gone); }
          T.ball(x - 1, y, 7, T.look.light, gone); for (const [a, b] of [[7, -11], [14, -5], [14, 5], [7, 11]]) T.ball(x + a, y + b, 2.8, T.look.light, gone);
          if (t === 48) T.jolt(7);
        }
        T.ring(32, -32, t - 48, 40, '#ffffff'); T.ring(32, -32, t - 51, 30, T.look.hot);
        for (let k = 0; k < 3; k++) { const u = ((all + k * 30) % 90) / 90, r = 1.5 + u * 2, x = 16 + u * 10, y = -28 - u * 24; if (t < 38 || t > 80) { T.line(x - r, y - r, x + r, y - r, T.look.hot, 1 - u); T.line(x + r, y - r, x - r, y + r, T.look.hot, 1 - u); T.line(x - r, y + r, x + r, y + r, T.look.hot, 1 - u); } }
      },
    },
    // Tries on both masks, and the foxfires light up one by one
    fox: {
      len: 118, moves: [[4, 'mask'], [34, 'dance'], [62, 'flames'], [92, '']],
      chosen: [['clang', 0.5, 1.5], ['burn', 0.6, 1.2]],
      sounds: [[8, 'pop', 0.5, 1.3], [37, 'dash-magic', 0.7, 1.2], [42, 'swing-blade', 0.7], [70, 'cast', 0.6, 1.1], [78, 'cast', 0.6, 1.2], [86, 'cast', 0.6, 1.3]],
      shift: (t) => (t < 37 ? 0 : t < 50 ? 18 * out(part(t, 37, 45)) : 18 * (1 - out(part(t, 50, 68)))),
      under(T, t, all) {
        const rise = out(part(all, 0, 24)); T.ball(0, -34, 26 * rise, T.look.dark, 1); T.ball(0, -34, 23 * rise, T.look.base, 0.5); T.ngon(0, -34, 26 * rise, 24, 0, T.look.light, 0.8);
      },
      behind(T, t, all) {
        for (const [side, from, red] of [[-1, 6, 1], [1, 14, 0]]) { // the masks she isn't wearing
          const u = out(part(all, from, from + 14)), [x, y] = T.keep(side * 34 * u, -52 + Math.sin(all * 0.06 + side) * 3, 8, 16), at = (list, color) => T.poly(list.map(([a, b]) => [x + a * u, y + b * u]), color, 1);
          if (u <= 0) continue;
          at(red ? [[-8, -6], [-6, -16], [-2, -9], [2, -9], [6, -16], [8, -6], [8, 4], [4, 9], [-4, 9], [-8, 4]] : [[-7, -8], [0, -11], [7, -8], [7, 2], [0, 11], [-7, 2]], red ? '#e02c48' : '#d8f4ff');
          for (const q of [-1, 1]) at([[q * 1.4, -2], [q * 5, -4], [q * 4, 1]], '#0c0a18');
          at(red ? [[-4, 3], [4, 3], [3, 6], [-3, 6]] : [[-1.6, 3], [1.6, 3], [0, 7]], '#0c0a18');
        }
      },
      over(T, t, all) {
        [[-26, -8], [27, -14], [2, -64]].forEach(([a, b], k) => { // three foxfires
          const [x, y] = T.keep(a, b, 7, 18);
          const u = out(part(all, 68 + k * 8, 78 + k * 8)); if (u <= 0) return;
          const h = (9 + Math.sin(all * 0.3 + k * 2) * 1.5) * u, w = 4.6 * u, sway = Math.sin(all * 0.2 + k) * 2;
          T.poly([[x - w, y], [x - w * 0.8, y - h * 0.6], [x + sway, y - h * 1.7], [x + w, y - h * 0.6], [x + w * 0.8, y], [x, y + w]], T.look.magic, 0.9); T.poly([[x - w * 0.5, y], [x + sway * 0.5, y - h], [x + w * 0.5, y], [x, y + w * 0.6]], T.look.hot, 1);
          T.ring(x, y, t - 70 - k * 8, 22, T.look.hot);
        });
        if (t >= 38 && t < 50) { const a = 1 - part(t, 40, 50); T.line(-34, -20, 34, -26, T.look.hot, a); T.line(-34, -14, 30, -18, T.look.light, a); T.bump(38, 3); }
      },
    },
    // A crow lands, he writes a name in the air, and the giant quill comes down on it
    crow: {
      len: 122, moves: [[2, 'letter'], [30, 'appoint'], [58, '']],
      chosen: [['feathers', 0.9, 0.8], ['bell', 0.6, 0.8]],
      sounds: [[2, 'flap', 0.6], [12, 'shield-throw', 0.5, 1.4], [36, 'cast', 0.5, 1.3], [66, 'spike', 0.8], [68, 'crater', 0.6], [76, 'feathers', 0.6]],
      under(T, t, all) {
        const rise = out(part(all, 0, 26)); T.ball(0, -36, 27 * rise, T.look.light, 0.9); T.ball(0, -36, 24 * rise, T.look.hot, 0.35); // a pale moon
        for (let k = 0; k < 6; k++) { // his birds, round and round
          const a = all * 0.03 + k * 1.05, x = Math.cos(a) * 34, y = -44 + Math.sin(a * 1.4 + k) * 20, d = Math.sin(a) > 0 ? -1 : 1, w = Math.sin(all * 0.5 + k * 2) * 5;
          if (all > 4 + k * 4) T.poly([[-8, 0], [-3, -1], [-6, -3 - w], [0, -2], [4, -2], [9, 0], [3, 2], [-4, 2]].map(([u, v]) => [x + u * d, y + v]), T.look.dark, 1);
        }
      },
      over(T, t, all) {
        for (let k = 0; k < 5; k++) { // the letters
          const u = part(all, 12 + k * 3, 34 + k * 3); if (u <= 0 || (u >= 1 && k > 2)) continue;
          const [x, y] = T.keep(u < 1 ? 14 + u * (20 + k * 12) : [30, -30, 24][k], u < 1 ? -30 - Math.sin(u * Math.PI) * 26 : -58 + k * 12 + Math.sin(all * 0.06 + k * 2) * 2, 9, 9), a = u < 1 ? u * 6 : 0.2 - k * 0.2;
          const put = (list, color) => T.poly(list.map(([p, q]) => [x + p * Math.cos(a) - q * Math.sin(a), y + p * Math.sin(a) + q * Math.cos(a)]), color, 1);
          put([[-7, -5], [7, -5], [7, 5], [-7, 5]], '#06070d'); put([[-6, -4], [6, -4], [6, 4], [-6, 4]], '#f2eada'); put([[-6, -4], [6, -4], [0, 1]], '#b8ac98'); put([[-1.6, -1], [1.6, -1], [1.6, 2], [-1.6, 2]], '#e8485a');
        }
        if (t >= 58 && t < 110) { // his appointment
          const y = -150 * (1 - part(t, 58, 66) ** 2), a = 1 - part(t, 96, 110), S = (list, color) => T.poly(list.map(([p, q]) => [30 + p, y + q]), color, a);
          S([[-1, 0], [-4, -16], [-10, -34], [-10, -62], [2, -80], [11, -62], [10, -36], [4, -16]], '#06070d'); S([[-2, -16], [-8, -34], [-8, -61], [1, -76], [1, -16]], '#7484a8'); S([[1, -16], [1, -76], [9, -61], [8, -36], [3, -16]], '#3c4866'); T.line(30, y, 30, y - 70, T.look.hot, a);
          if (t >= 66) { T.ring(30, 0, t - 66, 34, T.look.hot, 0.3); if (t < 69) { T.bump(36, 5); T.jolt(3); } }
        }
      },
    },
  };
  root.Entrances = ENTRANCES;
})(self);
