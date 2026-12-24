// The world map of the campaign: one long day, from sunrise over the meadow to the moon over the castle.
// It fills any window: a wider one gets wider lands, a taller one more sky and more ground. All places below are for the smallest map, 314 by 130.
// The land is drawn once for each size, in the same big pixels as the menu. The path, the lights and the mist are drawn on top each time.
(function (root) {
  'use strict';
  const LEAST = [314, 130], INK = '#0e0f0a';
  // Where each level is: four fights and a boss for each chapter
  let W = 314, H = 130, sky = 0; // sky: how much further down the ground begins
  const X = (x) => Math.round((x * W) / LEAST[0]), Y = (y) => Math.round(70 + sky + ((y - 70) * (H - sky - 70)) / 60); // from the smallest map to this one. Y: only for things on the ground
  const NODES = [
    [[13, 116], [31, 105], [50, 114], [67, 100], [57, 80]],
    [[86, 90], [99, 105], [117, 115], [135, 103], [139, 83]],
    [[161, 93], [172, 110], [193, 116], [210, 102], [200, 82]],
    [[229, 91], [241, 108], [263, 114], [281, 100], [270, 80]],
  ];
  const EDGES = [77, 150, 219]; // where one land becomes the next
  const LANDS = [
    { sky: ['#e58f62', '#f7c987', '#ffe9b4'], far: '#b98a78', mid: '#7d9a5c', soil: ['#6f9c48', '#86b356', '#5a8440'], glow: '#ffe9a0', trail: '#d9b77c' },
    { sky: ['#6f9187', '#a3b795', '#d3d3a2'], far: '#6d8a78', mid: '#48685a', soil: ['#46694c', '#557b55', '#365643'], glow: '#c8f0b0', trail: '#a5946a' },
    { sky: ['#8a3f4a', '#d8703f', '#ffb85a'], far: '#8d4a45', mid: '#7a4630', soil: ['#8a5a2c', '#a87234', '#6c4326'], glow: '#ffc05a', trail: '#dba65c' },
    { sky: ['#0d1230', '#1d2450', '#3a3f7a'], far: '#252b57', mid: '#20264a', soil: ['#2c3358', '#39426c', '#212746'], glow: '#b79cff', trail: '#7d86b4' },
  ];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mixed = new Map(), mix = (a, b, t) => { const id = a + b + t; let c = mixed.get(id); if (!c) mixed.set(id, c = blend(a, b, t)); return c; };
  const blend = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  function chance(seed) { let s = seed * 7919 + 1; return (a = 0, b = 1) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return a + (s / 4294967296) * (b - a); }; }
  // Which land a spot belongs to, with ragged borders
  const wobble = (y) => Math.sin(y * 0.21) * 4 + Math.sin(y * 0.09 + 2) * 5;
  const land = (x, y) => { const at = x + wobble(y); return at < X(EDGES[0]) ? 0 : at < X(EDGES[1]) ? 1 : at < X(EDGES[2]) ? 2 : 3; };
  // How far a spot is between the middle of two lands, for the sky
  function between(x) { const c = [30, 114, 185, 262].map(X); for (let i = 0; i < 3; i++) if (x < c[i + 1]) return [i, Math.max(0, (x - c[i]) / (c[i + 1] - c[i]))]; return [2, 1]; }

  function paintLand() {
    const c = document.createElement('canvas'), g = c.getContext('2d'), rnd = chance(9); c.width = W; c.height = H;
    const dot = (x, y, color, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let x = 0; x < W; x += 1) {
      const [i, t] = between(x);
      for (let y = 0; y < 74 + sky; y++) {
        const v = Math.min(0.999, y / (62 + sky)) * 2 + (BAYER[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * 0.34, k = Math.max(0, Math.min(1, Math.floor(v))), f = Math.round(Math.max(0, Math.min(1, v - k)) * 5) / 5;
        dot(x, y, mix(mix(LANDS[i].sky[k], LANDS[i].sky[k + 1], f), mix(LANDS[i + 1].sky[k], LANDS[i + 1].sky[k + 1], f), Math.round(t * 24) / 24));
      }
    }
    const disc = (cx, cy, r, color) => { for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y + r * 0.6)); dot(cx - w, cy + y, color, w * 2 + 1); } };
    disc(X(34), 38 + sky, 13, '#ffe2a0'); disc(X(34), 38 + sky, 10, '#fff6d6'); // sunrise
    const more = (n) => Math.round((n * W * (H - 70 - sky)) / (LEAST[0] * 60)); // as many things as this size needs
    for (let n = 0; n < (46 * W * (62 + sky)) / (LEAST[0] * 62); n++) dot(rnd(X(214), W), rnd(0, 44 + sky), rnd() < 0.3 ? '#ffffff' : '#9aa4dc');
    const mx = X(238), my = 19 + Math.round(sky * 0.4);
    disc(mx, my, 10, '#c9cdf2'); disc(mx, my, 9, '#f2f0ff'); disc(mx - 3, my - 2, 2, '#d3d4f0'); disc(mx + 3, my + 3, 2, '#d3d4f0'); dot(mx + 2, my - 5, '#d3d4f0', 2, 1); // moon
    for (const [x, y, w, k] of [[8, 14, 26, 0], [58, 22, 20, 0], [92, 12, 30, 1], [128, 26, 22, 1], [170, 10, 24, 2], [196, 24, 18, 2]]) for (let r = 0; r < 3; r++) dot(X(x) + r * 3 + (r === 1 ? -5 : 0), Math.round(y * (1 + sky / 62)) + r, mix(LANDS[k].sky[2], '#ffffff', 0.25 - r * 0.1), w - r * 5 + (r === 1 ? 10 : 0));
    // Hills far away, then closer
    const ridge = (base, tall, wide, color, seed) => { for (let x = 0; x < W; x++) { const k = land(x, base), peak = Math.abs(((x + seed) % wide) / wide - 0.5) * 2, y = Math.round(base - tall * (0.35 + 0.65 * (1 - peak)) - Math.sin(x * 0.5 + seed) * 1.2); dot(x, y, mix(LANDS[k][color], '#ffffff', 0.13), 1, 2); dot(x, y + 2, LANDS[k][color], 1, 90 + sky - y); } };
    ridge(70 + sky, 26 + sky * 0.15, 47, 'far', 6); ridge(75 + sky, 15, 31, 'mid', 19);
    // The ground
    for (let y = 68 + sky; y < H; y++) for (let x = 0; x < W; x++) {
      const k = land(x, y), top = 70 + sky + Math.sin(x * 0.08) * 2 + Math.sin(x * 0.19) * 1.2;
      if (y < top) continue;
      const [mid, light, dark] = LANDS[k].soil, n = Math.sin(x * 0.17 + y * 0.31) + Math.sin(x * 0.07 - y * 0.23) + rnd(-0.7, 0.7);
      dot(x, y, y < top + 1 ? light : n > 1.25 ? light : n < -1.25 ? dark : mid);
    }
    const line = (x0, y0, x1, y1, color, w = 1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let k = 0; k <= n; k++) dot(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, color, w, 1); };
    // Swamp water
    const pool = (x0, y0, rx0, ry) => { const cx = X(x0), cy = Y(y0), rx = Math.round(rx0 * Math.min(1.5, W / LEAST[0])); for (let y = -ry; y <= ry; y++) { const w = rx * Math.sqrt(1 - (y * y) / (ry * ry + 0.5)); dot(cx - w, cy + y, y === -ry ? '#24433f' : '#2d5a58', w * 2, 1); if (y > -ry && y % 2) dot(cx - w * rnd(0.1, 0.7), cy + y, '#4f8a80', w * rnd(0.3, 0.7), 1); } };
    pool(112, 97, 9, 4); pool(97, 118, 13, 5); pool(137, 119, 12, 5); pool(121, 82, 9, 3); pool(90, 79, 6, 2);
    // Things that stand on the ground, from back to front
    const things = [], put = (y, draw) => things.push([y, draw]);
    const spots = NODES.flat().map(([x, y]) => [X(x), Y(y)]);
    const clear = (x, y, far = 9) => !spots.some(([a, b]) => Math.abs(a - x) < far && b - y > -5 && b - y < 5) && !(spots.some(([a, b]) => Math.abs(a - x) < 8 && y - b >= 5 && y - b < 14));
    const round = (x, y, r, [mid, light, dark]) => { dot(x - 1, y - 4, '#4d3526', 2, 5); for (let v = -r; v <= r; v++) for (let u = -r - 1; u <= r + 1; u++) { const d = Math.hypot(u / 1.15, v); if (d < r - 0.2) dot(x + u, y - 4 - r + v, d > r - 1.2 && u + v > 0 ? dark : -u - v * 1.4 > r * 0.7 ? light : mid); } };
    for (let n = 0; n < more(60); n++) { const x = rnd(3, X(76)), y = rnd(74 + sky, H - 3); if (land(x, y) === 0 && clear(x, y)) { if (n % 3 === 0) put(y, () => round(x, y, rnd(4, 6), ['#4d8040', '#7ab254', '#35603a'])); else put(y, () => { dot(x, y, '#4d7a3a', 1, 2); dot(x, y - 1, ['#ffe27a', '#ff9a9a', '#ffffff'][n % 3]); }); } }
    for (let n = 0; n < more(60); n++) { // drowned trees and reeds
      const x = rnd(X(80), X(148)), y = rnd(75 + sky, H - 3); if (land(x, y) !== 1 || !clear(x, y)) continue;
      if (n % 3 === 0) put(y, () => { const h = rnd(12, 19); for (let k = 0; k < h; k++) dot(x - 1 + Math.sin(k * 0.3) * 1.2, y - k, k % 3 ? '#38382c' : '#54523c', k < 3 ? 4 : 2); line(x, y - h * 0.6, x + 6, y - h * 0.9, '#38382c'); line(x, y - h * 0.8, x - 5, y - h - 2, '#38382c'); for (let k = -8; k < 9; k += 2) { const l = rnd(2, 7); dot(x + k, y - h - 3 + Math.abs(k) * 0.3, '#5f8a56', 2, 2); dot(x + k, y - h - 1 + Math.abs(k) * 0.3, '#456c4a', 1, l); } });
      else put(y, () => { for (let k = 0; k < 3; k++) dot(x + k * 2, y - 3 - (k % 2) * 2, k % 2 ? '#8a6a3c' : '#6f9a58', 1, 5); });
    }
    for (let n = 0; n < more(46); n++) { // giant amber trees
      const x = rnd(X(153), X(217)), y = rnd(74 + sky, H - 3); if (land(x, y) !== 2 || !clear(x, y, 11)) continue;
      if (n % 2 === 0) put(y, () => { const h = rnd(17, 25), w = 3; for (let k = 0; k < h; k++) { const f = k < 4 ? 4 - k : 0; dot(x - w / 2 - f / 2, y - k, '#4a2a20', w + f); dot(x - w / 2, y - k, '#75452c', 1); } for (const [u, v, r] of [[-6, 0, 5], [6, 1, 5], [0, -4, 7]]) for (let b = -r; b <= r; b++) for (let a = -r - 1; a <= r + 1; a++) if (Math.hypot(a / 1.2, b) < r) dot(x + u + a, y - h + v + b, b + a * 0.4 < -r * 0.45 ? '#ffc65a' : b > r * 0.35 ? '#a04a26' : '#dc822f'); });
      else put(y, () => dot(x, y, n % 4 ? '#e8923a' : '#ffc65a', 2, 1));
    }
    // Rope bridges between the trees
    for (const [a, b, y] of [[X(156), X(176), 77 + sky], [X(182), X(212), 70 + sky]]) put(73 + sky, () => { for (let x = a; x <= b; x++) { const s = Math.sin(((x - a) / (b - a)) * Math.PI) * 4; dot(x, y + s, '#5a3524'); if (x % 2) dot(x, y + s + 3, '#c98f4c', 1, 1); if (x % 5 === 0) dot(x, y + s, '#5a3524', 1, 4); } });
    for (let n = 0; n < more(40); n++) { const x = rnd(X(222), W - 3), y = rnd(84 + sky, H - 3); if (land(x, y) !== 3 || !clear(x, y)) continue; put(y, () => { if (n % 3) { dot(x - 1, y - 1, '#171c38', 4, 2); dot(x, y - 2, '#4d5788', 2, 1); } else { const h = rnd(9, 15); for (let k = 0; k < h; k++) { const w = Math.round(((h - k) / h) * 4); dot(x - w, y - k - 2, k % 3 ? '#1a2344' : '#2c3a66', w * 2 + 1); } dot(x, y - 2, '#171c38', 1, 3); } }); }
    // The castle on its rock
    put(79 + sky, () => {
      g.save(); g.translate(X(277) - 277, sky);
      for (let y = 46; y < 80; y++) { const w = 17 + (y - 46) * 0.75 + Math.sin(y * 1.3) * 1.6; dot(277 - w, y, '#191e3e', w * 2); dot(277 - w, y, '#4a548c', 2); for (let k = 0; k < 3; k++) dot(277 - w + rnd(4, w * 1.8), y, '#252c56', rnd(2, 6)); }
      const tower = (x, w, top, foot, roof) => { dot(x, top, '#2b3261', w, foot - top); dot(x, top, '#5b67a6', 1, foot - top); dot(x + w - 2, top, '#1c2146', 2, foot - top); if (roof) { for (let k = 0; k < roof; k++) { const v = Math.round((w / 2 + 2) * (1 - k / roof)); dot(x + w / 2 - v, top - k, '#3f2c66', v * 2); dot(x + w / 2 - v, top - k, '#7a5cc0', 1); } } else for (let k = 0; k < w; k += 4) dot(x + k, top - 2, '#2b3261', 2, 2); };
      tower(286, 9, 19, 50, 12); tower(258, 8, 23, 50, 11); tower(263, 27, 33, 52, 0); tower(269, 13, 16, 50, 15);
      for (const [x, y] of [[274, 22], [276, 22], [289, 25], [261, 29], [267, 39], [283, 39], [289, 34]]) dot(x, y, '#ffd27a', 1, 3);
      dot(272, 42, '#0b0e22', 7, 10); dot(273, 41, '#0b0e22', 5, 1); dot(274, 44, '#b79cff', 3, 8); // the gate, lit from inside
      for (const s of [-1, 1]) { line(275 + s * 3, 38, 275 + s * 8, 31, '#d8d2ea'); line(275 + s * 6, 34, 275 + s * 11, 34, '#d8d2ea'); line(275 + s * 8, 31, 275 + s * 7, 27, '#d8d2ea'); } // antlers over the gate
      g.restore();
    });
    things.sort((a, b) => a[0] - b[0]).forEach(([, draw]) => draw());
    // Darker toward the bottom edge, so the path stands out
    for (let y = H - 8; y < H; y++) for (let x = (y % 2); x < W; x += 2) if (y > H - 5 || x % 4 === 0) { g.globalAlpha = 0.3; dot(x, y, INK); g.globalAlpha = 1; }
    return c;
  }

  // The dots of the path between two levels
  function trail([x0, y0], [x1, y1]) { const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 4)), list = []; for (let k = 1; k < n; k++) { const t = k / n; list.push([Math.round(x0 + (x1 - x0) * t + Math.sin(t * Math.PI) * (y1 - y0) * 0.12), Math.round(y0 + (y1 - y0) * t)]); } return list; }

  let ground = null;
  // How many big pixels the map gets. Draws the land again if that changed.
  function size(w, h) { w = Math.max(LEAST[0], w); h = Math.max(LEAST[1], h); if (w === W && h === H) return; W = w; H = h; sky = Math.round((H - LEAST[1]) * 0.55); ground = null; }
  const spot = (n) => { const [x, y] = NODES[Math.floor(n / 5)][n % 5]; return [X(x), Y(y)]; };
  // won: how many levels are won, in order. at: the level you point at, 0 to 19. time: in seconds.
  function draw(g, { won, at, time }) {
    if (!ground) ground = paintLand();
    g.imageSmoothingEnabled = false; g.drawImage(ground, 0, 0);
    const all = NODES.flat().map((_, n) => spot(n)), dot = (x, y, color, w = 1, h = 1) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    for (let n = 0; n + 1 < all.length; n++) { const open = n < won; for (const [x, y] of trail(all[n], all[n + 1])) { dot(x - 1, y, INK, 4, 3); dot(x, y, open ? LANDS[Math.floor((n + 1) / 5)].trail : '#4a4a44', 2, 2); if (open) dot(x, y, '#fff3cf', 1, 1); } }
    // Lands you haven't reached lie under a cold mist
    const reached = Math.floor(won / 5);
    for (let y = 0; y < H; y++) for (let k = reached + 1; k < 4; k++) { const x0 = X(EDGES[k - 1]) - wobble(y), x1 = k === 3 ? W : X(EDGES[k]) - wobble(y); g.fillStyle = k === 3 ? 'rgba(14,14,34,.42)' : 'rgba(34,34,52,.56)'; g.fillRect(Math.round(x0), y, Math.round(x1) - Math.round(x0), 1); }
    all.forEach(([x, y], n) => {
      const boss = n % 5 === 4, r = boss ? 6 : 4, done = n < won, next = n === won, L = LANDS[Math.floor(n / 5)];
      const oval = (R, dy, color) => { for (let v = -R; v <= R; v++) { const w = Math.round(R * 1.35 * Math.sqrt(1 - (v * v) / ((R + 0.4) * (R + 0.4)))); if (Math.round(v * 0.72) !== Math.round((v - 1) * 0.72) || v === -R) dot(x - w, y + dy + Math.round(v * 0.72), color, w * 2 + 1); } };
      if (next || n === at) { const p = 0.5 + 0.5 * Math.sin(time * 4), q = g.createRadialGradient(x, y, 1, x, y, 15 + p * 4); q.addColorStop(0, L.glow); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45 + 0.2 * p; g.fillStyle = q; g.fillRect(x - 20, y - 20, 40, 40); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
      oval(r + 1, 1, INK); oval(r, 1, done ? '#8a5a20' : '#38352c'); oval(r, 0, n === at ? '#f5f3e6' : done ? '#e8a83c' : next ? '#4c8052' : '#5c5a4e'); oval(r - 2, 0, n === at ? '#df8a2c' : done ? '#ffd879' : next ? '#9ad87c' : '#77745f');
      if (boss) for (const s of [-1, 1]) { const c = done ? '#ffe9a8' : '#e9e2f4'; for (const [a, b] of [[3, -5], [4, -6], [5, -7], [6, -8], [6, -9], [7, -10], [7, -7], [8, -7], [9, -8], [4, -8], [4, -9]]) { dot(x + s * a - (s < 0 ? 0 : 0), y + b, INK, 1, 2); dot(x + s * a, y + b, c); } }
    });
  }
  const api = { LEAST, size, spot, draw, get W() { return W; }, get H() { return H; } };
  root.Worldmap = api;
})(self);
