// What fighters and their entrances (js/entrances.js) are drawn with, in big pixels. The fighter screen and the main menu both use it.
(function (root) {
  'use strict';
  const { Puppet, Skins, Profile } = root, { MOVES } = root.Sim, INK = '#0e0f0a';
  // The colors around a fighter who is still locked. They are only a dark shape, so freeing them is a surprise
  const SHUT = { light: '#8a9088', base: '#3f463e', dark: '#1d211c', magic: '#6a7068', hot: '#c8ccc2', night: '#141713' };
  const colors = (kind, skin) => (Profile.has(kind) ? Skins.look(kind, skin) : SHUT);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const moveNumber = (id) => MOVES.findIndex((m) => m && m.id === id && m.special);
  // One step of the show e at s.t. s.p is the fighter who does it
  function play(s, e) {
    const p = s.p;
    for (const [at, id, stage] of e.moves) if (s.t === Math.max(1, at)) { p.move = id ? Math.max(0, moveNumber(id)) : 0; p.time = 0; p.stage = stage || 0; }
    if (p.move) p.time++;
    p.bare = e.bare && e.bare(s.t) ? 1 : 0; p.caught = e.caught ? e.caught(s.t) : 0;
  }

  // g: the picture to draw on. see: { W, top, end: how wide it is, and its first and last row, roof: the highest row you can see,
  //   pool(s): where water stands, as { left, across, lean, up }, jolt(n): shake everything, bump(x, n, s): something of theirs flies past }
  function create(g, see) {
    const layer = () => { const c = document.createElement('canvas'); c.width = Puppet.W; c.height = Puppet.H; return c.getContext('2d'); };
    const base = layer(), toned = layer(), rim = layer(), boulder = new Image(); boulder.src = 'assets/boulder.png';

    // ---- Drawing in big pixels ----
    function poly(points, color, alpha = 1) {
      let lo = Infinity, hi = -Infinity;
      for (const [, y] of points) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
      g.globalAlpha = Math.max(0, alpha); g.fillStyle = color;
      for (let y = Math.max(see.top, Math.floor(lo)); y <= Math.min(see.end, Math.ceil(hi)); y++) {
        const cuts = [], at = y + 0.5;
        points.forEach(([bx, by], i) => { const [ax, ay] = points[(i || points.length) - 1]; if (ay <= at !== by <= at) cuts.push(ax + ((at - ay) * (bx - ax)) / (by - ay)); });
        cuts.sort((a, b) => a - b);
        for (let i = 0; i + 1 < cuts.length; i += 2) { const a = Math.round(cuts[i]), b = Math.round(cuts[i + 1]); if (b > a) g.fillRect(a, y, b - a, 1); }
      }
      g.globalAlpha = 1;
    }
    function line(x0, y0, x1, y1, color, alpha = 1) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      g.globalAlpha = Math.max(0, alpha); g.fillStyle = color;
      for (let k = 0; k <= n; k++) g.fillRect(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), 1, 1);
      g.globalAlpha = 1;
    }
    const round = (x, y, r, n = 14, turn = 0, squash = 1) => Array.from({ length: n }, (_, k) => [x + Math.cos(turn + (k * Math.PI * 2) / n) * r, y + Math.sin(turn + (k * Math.PI * 2) / n) * r * squash]);
    const outline = (points, color, alpha) => points.forEach((p, i) => line(...points[(i || points.length) - 1], ...p, color, alpha));

    // What an entrance draws with: see js/entrances.js. s: the seat, x and y: its feet, z: how big.
    function tools(s, x, y, z, dir, look, solved) {
      const X = (v) => x + dir * v * z, Y = (v) => y + v * z;
      const strip = (list, more) => { const up = [], down = []; for (const [a, b, w] of list) { up.push([a, b - w - more]); down.unshift([a, b + w + more]); } return up.concat(down); };
      const stay = (at) => (s.half ? at : clamp(at, 24 * z, see.W - 24 * z)); // a whole fighter inside the window
      const T = {
        look, stay,
        tip(name) { const t = Puppet.tip(s.kind, solved, name); return t && [(t[0] * dir) + s.shift, t[1]]; },
        // The nearest place where something this wide and tall, measured from its middle, is whole on the screen
        keep(a, b, across, tall) { const w = across * z + 1, h = tall * z + 1; return [(clamp(X(a), w, see.W - w) - x) * dir / z, (clamp(Y(b), see.roof + h, see.end - h) - y) / z]; },
        ball: (a, b, r, color, alpha) => { if (r > 0.3) poly(round(X(a), Y(b), r * z), color, alpha); },
        poly: (points, color, alpha) => poly(points.map(([a, b]) => [X(a), Y(b)]), color, alpha),
        dot: (a, b, n, color) => { g.fillStyle = color; g.fillRect(Math.round(X(a) - n / 2), Math.round(Y(b) - n / 2), n, n); },
        line: (a, b, c, d, color, alpha) => line(X(a), Y(b), X(c), Y(d), color, alpha),
        ngon: (a, b, r, n, turn, color, alpha) => outline(round(X(a), Y(b), r * z, n, turn), color, alpha),
        // A ring that grows for 16 steps
        ring(a, b, t, far, color, squash = 1) { if (t < 0 || t >= 16) return; const u = t / 16, r = far * z * (1 - (1 - u) ** 2); for (const more of [0, 1]) outline(round(X(a), Y(b), r + more, 20, 0, squash), color, 1 - u); },
        slash(a, b, c, d, thick, color) { const x0 = X(a), y0 = Y(b), x1 = X(c), y1 = Y(d), n = Math.hypot(x1 - x0, y1 - y0) || 1, u = (-(y1 - y0) / n) * thick * z * 0.5, v = ((x1 - x0) / n) * thick * z * 0.5, mx = (x0 + x1) / 2, my = (y0 + y1) / 2; poly([[x0, y0], [mx + u, my + v], [x1, y1], [mx - u, my - v]], color); },
        smoke(a, t) { if (t < 0 || t > 22) return; const u = t / 22; for (let k = 0; k < 9; k++) { const q = k * 2.4, far = (9 + (k % 3) * 5) * (1 - (1 - u) ** 2); T.ball(a + Math.cos(q) * far, -20 + Math.sin(q) * far * 1.3 - u * 8, (9 - (k % 3) * 2) * (1 - u), k % 2 ? look.dark : k % 4 ? look.base : look.light, 0.95); } },
        feather(a, b, turn, color) { const at = (u, v) => [X(a + Math.cos(turn) * u - Math.sin(turn) * v), Y(b + Math.sin(turn) * u + Math.cos(turn) * v)]; poly([at(-9, 0), at(-2, -4), at(10, 0), at(-2, 4)], look.dark); poly([at(-8, 0), at(-1, -2.6), at(9, 0), at(-1, 2.6)], color); poly([at(-6, 0.6), at(-6, -0.6), at(8, 0)], '#ffffff'); },
        bolt(a, b) { const at = (u, v) => [X(a + u), Y(b + v)]; poly([at(-14, -2), at(4, -2), at(4, 2), at(-14, 2)], look.dark); poly([at(-26, 0), at(4, -2), at(4, 2)], look.magic); poly([at(3, -5), at(14, 0), at(3, 5)], INK); poly([at(4, -4), at(12, 0), at(4, 4)], '#ffffff'); },
        shield(a, b, tall, turn) {
          const at = (u, v) => [X(a + u * Math.cos(turn) - v * tall * Math.sin(turn)), Y(b + u * Math.sin(turn) + v * tall * Math.cos(turn))], paint = (hex) => Skins.color('wiggles', s.skin, 'shield', hex);
          for (const [k, color] of [[1.18, INK], [1, paint('#a8691a')], [0.88, paint('#ffca48')], [0.62, paint('#182458')], [0.2, '#ffffff']]) poly(round(0, 0, 8.5 * k).map(([u, v]) => at(u, v)), color);
        },
        spike(a, h, lean) { if (h < 1) return; const at = (u, v) => [X(a + u), Y(v)]; poly([at(-9, 1), at(-5 + lean * 0.5, -h * 0.55), at(lean, -h - 2), at(6 + lean * 0.4, -h * 0.6), at(9, 1)], INK); poly([at(-7.5, 0), at(-4 + lean * 0.5, -h * 0.55), at(lean, -h), at(0, 0)], '#8a5a3c'); poly([at(0, 0), at(lean, -h), at(4.6 + lean * 0.4, -h * 0.6), at(7.5, 0)], '#4c2d2c'); T.line(a - 2, 0, a + 1, -h * 0.4, look.magic); T.line(a + 1, -h * 0.4, a + lean * 0.8, -h * 0.85, look.magic); },
        tongue(a, b, c, d, bend) {
          const x0 = X(a), y0 = Y(b), x1 = X(c), y1 = Y(d), list = Array.from({ length: 11 }, (_, k) => { const u = k / 10; return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * bend * z, (1 + Math.abs(u - 0.45) * 1.7) * z]; });
          poly(strip(list, 1), '#4a0f22'); poly(round(x1, y1, 4.4 * z), '#4a0f22'); poly(strip(list, 0), '#ff6a88'); poly(round(x1, y1, 3.3 * z), '#ff6a88'); poly(round(x1 - 1, y1 - 1, 1.5 * z), '#ffd6dd');
        },
        // Water across the frame, as deep as deep
        water(deep, t) {
          const { left, across, lean, up } = see.pool(s);
          if (deep < 1) return;
          for (let k = 2; k < across - 1; k++) { const h = Math.round(deep * z * 0.6 + Math.sin(k * 0.22 + t * 0.09) * 1.6 + Math.sin(k * 0.09 - t * 0.05) * 1.4), at = Math.round(left + k + lean * (up + h * 0.5)); g.globalAlpha = 0.6; g.fillStyle = look.magic; g.fillRect(at, Math.round(y) + 2 - h, 1, h); g.globalAlpha = 1; g.fillStyle = look.hot; g.fillRect(at, Math.round(y) + 2 - h, 1, 1); }
        },
        ghost(a, alpha) { shape(s.doll, stay(X(a)), y, look.magic, alpha); },
        jolt: see.jolt,
        // Something flies past: the gray fighters there get a shove
        bump: (a, n) => see.bump(X(a), n, s),
      };
      return T;
    }
    // Only the outline of a fighter, filled with one color
    function shape(doll, x, y, color, alpha) {
      rim.globalCompositeOperation = 'copy'; rim.drawImage(doll.canvas, 0, 0); rim.globalCompositeOperation = 'source-in'; rim.fillStyle = color; rim.fillRect(0, 0, Puppet.W, Puppet.H);
      g.globalAlpha = Math.max(0, alpha); g.drawImage(rim.canvas, Math.round(x) - Puppet.OX, Math.round(y) - Puppet.OY + 1); g.globalAlpha = 1;
    }
    // A fighter with everything that belongs to them. gray: 1 is all gray. white: a flash. glow: the color of light around them.
    function fighter(ctx, kind, doll, x, y, { gray = 0, white = 0, glow = '', z = 1, dir = 1, hop = 0 }) {
      if (!Profile.has(kind)) { Puppet.shade(doll); gray = 0; }
      base.globalCompositeOperation = 'source-over'; base.clearRect(0, 0, Puppet.W, Puppet.H);
      if (kind === 'defeater' && boulder.complete && boulder.naturalWidth) { const r = Math.round(17 * z); base.imageSmoothingEnabled = false; base.drawImage(boulder, Math.round(Puppet.OX - dir * 21 * z - r / 2), Math.round(Puppet.OY - 1 - r - hop * z), r, r); }
      base.drawImage(doll.canvas, 0, 0);
      const px = Math.round(x) - Puppet.OX, py = Math.round(y) - Puppet.OY + 1, all = (mode, color, alpha) => { toned.globalCompositeOperation = mode; toned.globalAlpha = alpha; toned.fillStyle = color; toned.fillRect(0, 0, Puppet.W, Puppet.H); toned.globalAlpha = 1; };
      if (glow) {
        rim.globalCompositeOperation = 'copy'; rim.drawImage(base.canvas, 0, 0); rim.globalCompositeOperation = 'source-in'; rim.fillStyle = glow; rim.fillRect(0, 0, Puppet.W, Puppet.H);
        ctx.globalAlpha = 0.35; for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) ctx.drawImage(rim.canvas, px + a, py + b);
        ctx.globalAlpha = 1; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(rim.canvas, px + a, py + b);
      }
      toned.globalCompositeOperation = 'copy'; toned.drawImage(base.canvas, 0, 0);
      if (gray > 0) { all('saturation', '#808080', gray); all('multiply', '#8d938c', gray); toned.globalCompositeOperation = 'destination-in'; toned.drawImage(base.canvas, 0, 0); }
      if (white > 0) all('source-atop', '#ffffff', white);
      ctx.drawImage(toned.canvas, px, py);
      if (doll.glows && gray < 0.5 && Profile.has(kind)) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(doll.glow, px, py); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    }

    return { poly, tools, fighter };
  }
  root.Stage = { create, colors, play };
})(self);
