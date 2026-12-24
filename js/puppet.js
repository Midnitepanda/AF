// Draws a fighter in any pose, as pixels. The shapes come from rigs.js and the poses from animations.js.
//
// A pose is a list of numbers, so two poses can be mixed. Puppet.pose(kind, {...}) makes one from these, all optional:
//   go, up: moves the whole body forward and up, in map pixels.   turn: flips it around its middle, in degrees.
//   wide, tall: 1 is normal size. wide goes through 0 to -1 when a fighter twirls around.
//   a limb (arms, wings, sword): the direction it points, 0 forward, 90 down, -90 up. Or [direction, stretch].
//   any other bone (body, head): degrees, positive leans forward. Or [degrees, forward, down, stretch].
//   FF and FB, the front and back foot: [forward, down, degrees] from where they stand. L0 to L5: Narendra's feet.
//   single values: wings, bladeF, bladeB, fanF, fanB, loaded, pull, plant, aim, disc, held, grip, mouth, knight, wolf, orb.
(function (root) {
  'use strict';
  const Rigs = typeof module !== 'undefined' ? require('./rigs.js') : root.Rigs, Skins = typeof module !== 'undefined' ? require('./skins.js') : root.Skins;

  if (typeof module !== 'undefined') require('./boss.js'); // the bosses' colors
  const W = 260, H = 190, OX = 130, OY = 126; // the little picture, and where the feet are in it
  // plant: 1 when Narendra's feet hold on to the ground as he walks. aim: 1 when he turns to point the ballista.
  // disc: the rune platform under Evenfall. held, grip and mouth: whether Mr. Wiggles has his shield, and the sword in his paw or his teeth.
  // knight and wolf: Mr. Wiggles as himself, and under the full moon. orb: the water in Bogwick's hand; grip is also his staff.
  const PARAMS = { wings: 0, bladeF: 0, bladeB: 0, loaded: 1, pull: 1, plant: 0, aim: 0, disc: 0, held: 1, grip: 1, mouth: 0, knight: 1, wolf: 0, orb: 0, awake: 0, ride: 1, fans: 1, maskOni: 0, maskGhost: 0, mail: 1 };
  // awake: Tribbles' eyes. ride: his cushion. fans, maskOni, maskGhost: what Saffron holds and wears. mail: the letter in Omen's hand.
  const OUTLINE = [12, 16, 36], RIM = [255, 224, 160];
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const pack = ([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  const RAD = Math.PI / 180;

  // Get each rig ready: mirror or widen the drawing, and give every number in a pose its place.
  const rigs = {};
  for (const [kind, src] of Object.entries(Rigs)) {
    // One color for each skin
    const paints = (part, hex) => Skins.SKINS[kind].map((_, n) => pack(rgb(Skins.color(kind, n, part, hex))));
    const w = src.wide, wide = (p) => p.map((v, k) => (k % 2 ? v : v * w));
    const rig = { unit: src.unit, ground: src.ground, mid: src.mid, slot: {}, base: [], names: [], tips: {}, legs: [], feet: [], turns: [], fans: src.fans || {}, cloth: src.cloth || {} };
    const add = (name, values) => { rig.slot[name] = rig.base.length; rig.base.push(...values); };
    for (const [name, v] of [['go', 0], ['up', 0], ['turn', 0], ['wide', 1], ['tall', 1]]) add(name, [v]);
    rig.turns.push(rig.slot.turn);
    rig.bones = Object.entries(src.bones).map(([name, [parent, x, y, ex, ey]]) => {
      add(name, [0, 0, 0, 1]);
      rig.turns.push(rig.slot[name]);
      const jx = x * w, len = ex === undefined ? 0 : Math.hypot(ex * w - jx, ey - y);
      return { name, parent, x: jx, y, len, ax: len ? (ex * w - jx) / len : 0, ay: len ? (ey - y) / len : 0, points: (src.limbs || []).includes(name), swells: (src.swells || []).includes(name), dir: Math.atan2(ey - y, ex * w - jx) / RAD };
    });
    const at = Object.fromEntries(rig.bones.map((b, i) => [b.name, i]));
    for (const b of rig.bones) b.parent = b.parent ? at[b.parent] : -1;
    for (const [name, [leg, foot]] of Object.entries(src.feet || {})) {
      add(name, [0, 0, 0]);
      rig.turns.push(rig.slot[name] + 2);
      rig.feet.push({ s: rig.slot[name], leg: at[leg], foot: at[foot] });
    }
    (src.legs || []).forEach(([g, hx, hy, kx, ky, fx, fy, colors, thick], i) => {
      add('L' + i, [0, 0]);
      const hip = [g * hx, hy], knee = [g * kx, ky], foot = [g * fx, fy];
      const turn = Math.sign((foot[0] - hip[0]) * (knee[1] - hip[1]) - (foot[1] - hip[1]) * (knee[0] - hip[0]));
      rig.legs.push({ hip, foot, l1: Math.hypot(knee[0] - hip[0], knee[1] - hip[1]), l2: Math.hypot(foot[0] - knee[0], foot[1] - knee[1]), turn, g, colors: Skins.SKINS[kind].map((_, n) => colors.map((c) => paints('leg', c)[n])), thick });
    });
    for (const [name, v] of Object.entries(PARAMS)) add(name, [v]);
    rig.parts = src.parts.map(([bone, color, points, o]) => {
      const p = points ? wide(points) : [];
      return { bone: at[bone], string: bone === 'string', name: bone, colors: paints(bone, color), points: p, line: o && o.line ? Math.max(1, Math.round(o.line * src.unit)) : 0, when: o && o.when, glow: o && o.glow ? 1 : 0, len: p.length };
    });
    if (src.nock) { rig.nock = src.nock; rig.bowTips = src.bowTips.map(([b, x, y]) => [at[b], x, y]); }
    for (const [name, tip] of Object.entries(src.tips)) rig.tips[name] = typeof tip === 'number' ? { leg: tip } : { bone: at[tip[0]], p: [tip[1] * w, tip[2], tip[3] * w, tip[4]] };
    rig.at = at;
    rigs[kind] = rig;
  }

  function pose(kind, parts, from) {
    const rig = rigs[kind], out = Float32Array.from(from || rig.base);
    for (const [name, value] of Object.entries(parts || {})) {
      if (rig.at[name] !== undefined) continue;
      if (rig.fans[name]) {
        const [quill, amounts] = rig.fans[name];
        amounts.forEach((a, i) => { out[rig.slot[quill + i]] = value * a; });
        continue;
      }
      const s = rig.slot[name];
      if (s === undefined) continue;
      if (typeof value === 'number') out[s] = value; else for (let i = 0; i < value.length; i++) out[s + i] = value[i];
    }
    // Bones last, from the body outward, because where a limb points depends on how its parents are turned.
    const turned = [];
    rig.bones.forEach((b, i) => {
      const s = rig.slot[b.name], value = parts && parts[b.name], list = typeof value === 'number' ? [value] : value, before = b.parent >= 0 ? turned[b.parent] : 0;
      if (list && b.points) { out[s] = list[0] - b.dir - before; out[s + 3] = list[1] || 1; } else if (list) for (let k = 0; k < list.length; k++) out[s + k] = list[k];
      turned[i] = before + out[s];
    });
    // The bolt is as long as the ballista it lies on.
    if (rig.nock && !(parts && parts.bolt)) out[rig.slot.bolt + 3] = out[rig.slot.ballista + 3];
    return out;
  }
  function mix(a, b, t, into) {
    const out = into || new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) out[i] = a[i] + (b[i] - a[i]) * t;
    return out;
  }
  // Like mix, but everything turns the short way around. For going from any pose to any other.
  function blend(kind, a, b, t, into) {
    const out = mix(a, b, t, into);
    for (const i of rigs[kind].turns) { const d = b[i] - a[i], short = d - 360 * Math.round(d / 360); out[i] = b[i] - short * (1 - t); }
    return out;
  }

  // Works out where every bone ends up. Gives back put(bone, x, y), in pixels from the feet, and the legs.
  function solve(kind, v, face) {
    const rig = rigs[kind], n = rig.bones.length, X = new Float32Array(n), Y = new Float32Array(n), C = new Float32Array(n), S = new Float32Array(n), A = new Float32Array(n), K = new Float32Array(n);
    const local = (i, x, y) => {
      const b = rig.bones[i];
      let dx = x - b.x, dy = y - b.y;
      if (b.swells) { dx *= K[i]; dy *= K[i]; } else if (K[i] !== 1) { const along = (dx * b.ax + dy * b.ay) * (K[i] - 1); dx += b.ax * along; dy += b.ay * along; }
      return [X[i] + dx * C[i] - dy * S[i], Y[i] + dx * S[i] + dy * C[i]];
    };
    rig.bones.forEach((b, i) => {
      const s = rig.slot[b.name];
      let [x, y] = b.parent >= 0 ? local(b.parent, b.x, b.y) : [b.x, b.y];
      A[i] = (b.parent >= 0 ? A[b.parent] : 0) + v[s];
      X[i] = x + v[s + 1]; Y[i] = y + v[s + 2]; K[i] = v[s + 3]; C[i] = Math.cos(A[i] * RAD); S[i] = Math.sin(A[i] * RAD);
    });
    // Legs reach from the hip, which moves with the body, to wherever the foot is.
    for (const f of rig.feet) {
      const leg = rig.bones[f.leg], foot = rig.bones[f.foot], hip = local(rig.at.body, leg.x, leg.y), fx = foot.x + v[f.s], fy = foot.y + v[f.s + 1], dx = fx - hip[0], dy = fy - hip[1];
      const a = Math.atan2(dy, dx) - leg.dir * RAD, b = v[f.s + 2] * RAD;
      X[f.leg] = hip[0]; Y[f.leg] = hip[1]; C[f.leg] = Math.cos(a); S[f.leg] = Math.sin(a); K[f.leg] = Math.max(0.5, Math.hypot(dx, dy) / leg.len);
      X[f.foot] = fx; Y[f.foot] = fy; C[f.foot] = Math.cos(b); S[f.foot] = Math.sin(b); K[f.foot] = 1;
    }
    const [rx, up, turn, sx, sy] = v, a = turn * RAD, cos = Math.cos(a), sin = Math.sin(a), [mx, my] = rig.mid, u = rig.unit;
    const place = ([x, y]) => {
      const dx = x - mx, dy = y - my, px = mx + dx * cos - dy * sin, py = my + dx * sin + dy * cos;
      return [face * (px * u * sx + rx), (py - rig.ground) * u * sy - up];
    };
    const legs = rig.legs.map((leg, i) => {
      const s = rig.slot['L' + i], hip = local(rig.at.body, leg.hip[0], leg.hip[1]), foot = [leg.foot[0] + v[s], leg.foot[1] + v[s + 1]];
      const dx = foot[0] - hip[0], dy = foot[1] - hip[1], d = Math.max(1, Math.hypot(dx, dy)), grow = Math.max(1, d / ((leg.l1 + leg.l2) * 0.97));
      const l1 = leg.l1 * grow, l2 = leg.l2 * grow, along = Math.max(-l1, Math.min(l1, (d * d + l1 * l1 - l2 * l2) / (2 * d))), off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * leg.turn;
      return { hip, knee: [hip[0] + (dx * along - dy * off) / d, hip[1] + (dy * along + dx * off) / d], foot, leg };
    });
    return { rig, local, place, legs, put: (i, x, y) => place(local(i, x, y)) };
  }
  function tip(kind, solved, name) {
    const t = solved.rig.tips[name];
    if (!t) return null;
    if (t.leg !== undefined) { const l = solved.legs[t.leg], a = solved.place(l.foot), b = solved.place(l.knee); return [a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
    return [...solved.put(t.bone, t.p[0], t.p[1]), ...solved.put(t.bone, t.p[2], t.p[3])];
  }

  // A place to draw one fighter: a picture of it, and a second one with only the parts that glow.
  // zoom: how much bigger than in the arena, with the same size of pixels.
  function create(zoom = 1) {
    const make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
    const canvas = make(), glow = make(), ctx = canvas.getContext('2d'), gtx = glow.getContext('2d');
    const image = ctx.createImageData(W, H), out = new Uint32Array(image.data.buffer), shine = gtx.createImageData(W, H), lit = new Uint32Array(shine.data.buffer);
    const buf = new Uint32Array(W * H), cuts = new Float32Array(32), outline = pack(OUTLINE);
    let x0, x1, y0, y1, glows;

    function polygon(p, color, isGlow) {
      const n = p.length;
      let lo = 1e9, hi = -1e9;
      for (let i = 1; i < n; i += 2) { if (p[i] < lo) lo = p[i]; if (p[i] > hi) hi = p[i]; }
      const top = Math.max(1, Math.ceil(lo - 0.5)), end = Math.min(H - 2, Math.floor(hi + 0.5));
      for (let y = top; y <= end; y++) {
        const at = Math.max(lo + 1e-4, Math.min(hi - 1e-4, y));
        let c = 0;
        for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
          const ay = p[j + 1], by = p[i + 1];
          if (ay <= at !== by <= at && c < 32) cuts[c++] = p[j] + ((at - ay) * (p[i] - p[j])) / (by - ay);
        }
        for (let i = 1; i < c; i++) { const v = cuts[i]; let k = i - 1; while (k >= 0 && cuts[k] > v) { cuts[k + 1] = cuts[k]; k--; } cuts[k + 1] = v; }
        for (let i = 0; i + 1 < c; i += 2) {
          const a = Math.max(1, Math.ceil(cuts[i] - 0.5)), b = Math.min(W - 2, Math.floor(cuts[i + 1] + 0.5));
          for (let x = a, k = y * W + a; x <= b; x++, k++) { buf[k] = color; if (isGlow) { lit[k] = color; glows = 1; } }
          if (a <= b) { if (a < x0) x0 = a; if (b > x1) x1 = b; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
      }
    }
    function stroke(p, color, thick) {
      for (let i = 0; i + 3 < p.length; i += 2) {
        const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
        for (let k = 0; k <= n; k++) {
          const x = Math.round(p[i] + (dx * k) / (n || 1)), y = Math.round(p[i + 1] + (dy * k) / (n || 1));
          for (let q = 0; q < thick; q++) { const X = x + q; if (X > 0 && X < W - 1 && y > 0 && y < H - 1) { buf[y * W + X] = color; if (X < x0) x0 = X; if (X > x1) x1 = X; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
        }
      }
    }

    // front: names of bones to draw over everything else. skin: which colors, see skins.js.
    function draw(kind, v, face, front, skin) {
      const solved = solve(kind, v, face), { rig, local, place, legs } = solved;
      front = front || []; skin = Skins.has(kind, skin) ? skin : 0;
      const px = (p) => { const q = place(p); return [q[0] * zoom + OX - 0.5, q[1] * zoom + OY - 0.5]; };
      buf.fill(0); lit.fill(0); x0 = W; x1 = 0; y0 = H; y1 = 0; glows = 0;

      const seg = (a, b, w0, w1, dark, light) => {
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, s = ny < 0 ? 1 : -1;
        const q = (p, w) => px([p[0] + nx * w, p[1] + ny * w]);
        polygon([...q(a, w0), ...q(b, w1), ...q(b, -w1), ...q(a, -w0)], dark); polygon([...q(a, w0 * s), ...q(b, w1 * s), ...q(b, 0), ...q(a, 0)], light);
      };
      const drawLeg = ({ hip, knee, foot, leg }) => {
        const [dark, light, joint] = leg.colors[skin];
        seg(hip, knee, 4, leg.thick, dark, light); seg(knee, foot, leg.thick, 1, dark, light);
        if (joint) polygon([...px([knee[0] - leg.g * 5, knee[1] + 2]), ...px([knee[0], knee[1] - 9]), ...px([knee[0] + leg.g * 6, knee[1] + 3])], joint);
      };
      const pull = v[rig.slot.pull];
      const part = (q) => {
        const size = q.when ? v[rig.slot[q.when]] : 1;
        if (size < 0.12) return;
        if (q.string) {
          const nock = px(local(rig.at.ballista, 0, -76 + 16 * pull));
          for (const [b, x, y] of rig.bowTips) stroke([...px(local(b, x, y)), ...nock], q.colors[skin], 1);
          return;
        }
        const b = rig.bones[q.bone], p = new Array(q.len), slide = q.name === 'bolt' ? 16 * (pull - 1) : 0;
        for (let i = 0; i < q.len; i += 2) {
          let x = q.points[i], y = q.points[i + 1] + slide;
          if (size !== 1) { x = b.x + (x - b.x) * size; y = b.y + (y - b.y) * size; }
          const at = px(local(q.bone, x, y));
          p[i] = at[0]; p[i + 1] = at[1];
        }
        if (q.line) stroke(p, q.colors[skin], Math.round(q.line * zoom)); else polygon(p, q.colors[skin], q.glow);
      };
      legs.slice(0, 4).forEach(drawLeg);
      for (const q of rig.parts) if (!front.includes(q.name)) part(q);
      legs.slice(4).forEach(drawLeg);
      if (front.length) for (const q of rig.parts) if (front.includes(q.name)) part(q);

      // The dark outline, and warm light from the upper left.
      out.fill(0);
      for (let y = Math.max(1, y0 - 1); y <= Math.min(H - 2, y1 + 1); y++) for (let x = Math.max(1, x0 - 1), k = y * W + x; x <= Math.min(W - 2, x1 + 1); x++, k++) {
        const c = buf[k];
        if (!c) { if (buf[k - 1] || buf[k + 1] || buf[k - W] || buf[k + W]) out[k] = outline; continue; }
        out[k] = buf[k - W - 1] || lit[k] ? c : pack([0, 1, 2].map((i) => Math.round(((c >> (i * 8)) & 255) * 0.3 + RIM[i] * 0.7)));
      }
      ctx.putImageData(image, 0, 0);
      if (glows) gtx.putImageData(shine, 0, 0);
      api.glows = glows;
      return solved;
    }
    const api = { canvas, glow, glows: 0, draw, set zoom(z) { zoom = z; } };
    return api;
  }

  // Nothing but a dark shape: a fighter you haven't freed yet. Use it right after draw.
  const SHADOW = '#070a08';
  function shade(doll, color) {
    const c = doll.canvas.getContext('2d');
    c.globalCompositeOperation = 'source-in'; c.fillStyle = color || SHADOW; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
  }

  const api = { W, H, OX, OY, shade, rigs, pose, mix, blend, solve, tip, create };
  if (typeof module !== 'undefined') module.exports = api; else root.Puppet = api;
})(typeof self !== 'undefined' ? self : this);
