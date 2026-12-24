// The lines between the computers in a room.
//
// They find each other through free public relays, the same kind Hintposter and
// Gene Frontier use. Then they try to connect directly, which is faster. If
// their networks don't allow that, the relays carry the whole game. Everything
// that goes through a relay is locked with a key made from the room code.
(function (root) {
  'use strict';
  // gap: the least time between two messages, in milliseconds.
  const RELAYS = [
    { url: 'wss://broker.hivemq.com:8884/mqtt', gap: 30 },
    { url: 'wss://public.cloud.shiftr.io', user: 'public', gap: 30 },
    { url: 'wss://broker.emqx.io:8084/mqtt', gap: 115 },
  ];
  // These only tell a computer its own address, for the direct connection.
  const FINDERS = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ', LENGTH = 6, MOST = 8; // MOST: people in one room. No vowels, so a code is never a word
  const QUIET = 20000; // after this long without a word, someone is gone
  const clock = () => performance.now();
  const write = new TextEncoder(), read = new TextDecoder();

  const letters = (n) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (v) => LETTERS[v % LETTERS.length]).join('');
  const newCode = () => letters(LENGTH);
  const cleanCode = (text) => String(text || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, LENGTH);
  const isCode = (code) => code.length === LENGTH && [...code].every((c) => LETTERS.includes(c));

  // ---- One relay (a small MQTT 3.1.1 client) ----
  const field = (text) => { const b = write.encode(text); return [b.length >> 8, b.length & 255, ...b]; };
  function pack(head, ...parts) {
    const size = parts.reduce((n, p) => n + p.length, 0), length = [];
    let n = size;
    do { length.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n);
    const out = new Uint8Array(1 + length.length + size);
    out[0] = head; out.set(length, 1);
    let at = 1 + length.length;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }
  // hear(bytes) gets every message on `topic`. up and down say when the relay can be used.
  function relay(where, topic, { hear, up, down }) {
    const line = { gap: where.gap, ok: false, rtt: 0, heard: -1e9, sent: 0, send, close };
    let socket = null, waiting = new Uint8Array(0), beat = 0, guard = 0, retry = 0, fails = 0, over = false;
    function lost(from) {
      if (from !== socket || over) return;
      socket = null; line.ok = false; fails++;
      clearInterval(beat); clearTimeout(guard);
      try { from.close(); } catch (e) { /* already closed */ }
      retry = setTimeout(dial, Math.min(15000, 1000 * fails));
      down(line);
    }
    function dial() {
      if (over) return;
      let s;
      waiting = new Uint8Array(0);
      try { s = socket = new WebSocket(where.url, ['mqtt']); } catch (e) { fails++; setTimeout(() => down(line), 0); return; }
      s.binaryType = 'arraybuffer';
      guard = setTimeout(() => lost(s), 8000);
      s.onclose = s.onerror = () => lost(s);
      s.onopen = () => s.send(pack(0x10, field('MQTT'), [4, where.user ? 0xc2 : 2, 0, 40], field('law' + letters(16)), where.user ? [...field(where.user), ...field(where.user)] : []));
      s.onmessage = (e) => { if (s === socket) take(new Uint8Array(e.data)); };
    }
    function take(more) {
      const all = new Uint8Array(waiting.length + more.length);
      all.set(waiting); all.set(more, waiting.length); waiting = all;
      for (;;) {
        let i = 1, size = 0, times = 1, b;
        do { if (i >= waiting.length) return; b = waiting[i++]; size += (b & 127) * times; times *= 128; } while (b & 128);
        if (waiting.length < i + size) return;
        const type = waiting[0] >> 4, body = waiting.slice(i, i + size);
        waiting = waiting.slice(i + size);
        if (type === 2) { if (body[1]) { lost(socket); return; } socket.send(pack(0x82, [0, 1], field(topic), [0])); }
        else if (type === 9) {
          clearTimeout(guard); fails = 0; line.ok = true;
          beat = setInterval(() => { if (socket) socket.send(new Uint8Array([0xc0, 0])); }, 15000);
          up(line);
        } else if (type === 3) hear(body.slice(2 + (body[0] << 8 | body[1])));
      }
    }
    function send(to, bytes) {
      if (line.ok && socket && socket.readyState === 1 && socket.bufferedAmount < 60000) socket.send(pack(0x30, field(to), bytes));
    }
    function close() { over = true; clearInterval(beat); clearTimeout(guard); clearTimeout(retry); if (socket) socket.close(); }
    dial();
    return line;
  }

  // The room code becomes the name of the room on the relay and the key that locks what is said there.
  async function secrets(code) {
    const from = await crypto.subtle.importKey('raw', write.encode(code), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: write.encode('law-of-the-wild'), iterations: 200000 }, from, 384));
    return { room: 'lawofthewild/' + Array.from(bits.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('') + '/', key: await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']) };
  }

  // ---- The room itself ----
  // Everyone in the room can talk to everyone else. A guest first meets the host; the host's list then says who else is here (see meet).
  // host: you made the room. on: ready (the room is open), joined (id), say (id, a message that always arrives, in order),
  // fast (id, the newest keys; some may be lost), left (id, why), failed (why: blocked, offline, noroom, full, old).
  function open({ host, code, version, on }) {
    const me = letters(8), lines = [], peers = new Map();
    let secret = null, first = '', over = false, ready = false, beat = 0; // first: the host, for a guest
    let refused = 'noroom'; // what to say when nobody lets you in

    async function lock(packet) {
      const iv = crypto.getRandomValues(new Uint8Array(12)), text = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, secret.key, write.encode(JSON.stringify(packet)));
      const bytes = new Uint8Array(12 + text.byteLength);
      bytes.set(iv); bytes.set(new Uint8Array(text), 12);
      return bytes;
    }
    const unlock = async (bytes) => JSON.parse(read.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, secret.key, bytes.slice(12))));
    const mailbox = (id) => secret.room + (id === first || !id ? 'h' : 'g' + id); // where someone listens
    function post(line, id, packet) {
      packet.a = me; line.sent = clock();
      lock(packet).then((bytes) => line.send(mailbox(id), bytes)).catch(() => {});
    }
    // A relay only takes so many messages a second, so people take turns on it.
    function turn(line) {
      clearTimeout(line.timer); line.timer = 0;
      if (over || !line.queue.length) return;
      const wait = line.gap - (clock() - line.sent);
      if (wait > 1) { line.timer = setTimeout(turn, wait, line); return; }
      line.queue.shift()(); turn(line);
    }

    // One other person in the room. caller: this side starts the direct connection.
    function meet(id, caller) {
      const direct = { ok: false, gap: 0, rtt: 0, heard: -1e9, asked: 0, sent: 0 };
      const ways = lines.map((line) => ({ line, get ok() { return line.ok; }, gap: line.gap, rtt: 0, heard: -1e9, asked: 0, queued: false }));
      let since = clock(), bye = null, latest = null, unsent = false, gone = false;
      let out = [], next = 1, want = 1, owe = false; // messages that must arrive
      const early = new Map();
      let peer = null, channel = null, round = 0, tries = 0, redial = 0, chain = Promise.resolve();

      function push(way, packet) {
        packet.b = id; packet.r = want;
        if (way !== direct) { post(way.line, id, packet); return; }
        packet.a = me; way.sent = clock();
        try { channel.send(JSON.stringify(packet)); } catch (e) { direct.ok = false; }
      }
      const open_ = () => [direct, ...ways].filter((w) => w.ok);
      // The best way to reach them, or nothing while no way has answered yet.
      function best() {
        const now = clock();
        if (direct.ok && now - direct.heard < 1500) return direct;
        return ways.filter((w) => w.ok && now - w.heard < 5000).sort((a, b) => (a.rtt || 400) + a.gap - (b.rtt || 400) - b.gap)[0];
      }
      function fill(way, sure) {
        way.queued = false;
        if (gone || !way.ok) return;
        const now = clock(), packet = {};
        let room = 12000; // so one packet never gets too big
        const due = out.filter((m) => (!sure || now - m.at > (way === direct ? 200 : 500)) && (room -= m.size) > -m.size).slice(0, 30);
        if (due.length) { packet.m = due.map((m) => [m.n, m.msg]); due.forEach((m) => { m.at = now; }); }
        if (latest) packet.x = latest;
        unsent = owe = false;
        push(way, packet);
      }
      function send() {
        if (gone || over) return;
        const now = clock(), way = best();
        if (way === direct) { fill(direct, true); return; }
        for (const w of way ? [way] : open_()) {
          if (w === direct) { if (now - w.sent > 60) fill(w, false); continue; }
          if (w.queued) continue;
          w.queued = true; w.line.queue.push(() => fill(w, !!way)); if (!w.line.timer) turn(w.line);
        }
      }
      function hear(packet, line) {
        const way = line ? ways.find((w) => w.line === line) : direct;
        if (gone || over || !way) return;
        if (packet.bye) { drop(id, 'left'); return; }
        since = way.heard = clock();
        if (packet.p) push(way, { q: packet.p });
        if (packet.q) { const ms = clock() - packet.q; way.rtt = way.rtt ? way.rtt * 0.7 + ms * 0.3 : ms; }
        if (packet.r) out = out.filter((m) => m.n >= packet.r);
        if (Array.isArray(packet.m)) {
          owe = true;
          for (const [n, msg] of packet.m) if (n >= want && n < want + 500) early.set(n, msg);
          while (early.has(want)) { const msg = early.get(want); early.delete(want++); if (msg && msg.$) signal(msg); else on.say(id, msg); if (gone || over) return; }
        }
        if (packet.x) on.fast(id, packet.x);
        if (owe) send();
      }
      function say(msg) { out.push({ n: next++, msg, size: JSON.stringify(msg).length, at: -1e9 }); send(); }

      // ---- The direct connection ----
      function hang() {
        clearTimeout(redial); direct.ok = false; direct.heard = -1e9; direct.rtt = 0; round++;
        if (peer) { peer.onicecandidate = peer.onconnectionstatechange = null; peer.close(); peer = channel = null; }
      }
      function wire(n) {
        hang(); round = n;
        const p = peer = new RTCPeerConnection({ iceServers: FINDERS });
        const c = channel = p.createDataChannel('law', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
        c.onopen = () => { if (c === channel) { tries = 0; direct.ok = true; direct.heard = clock(); push(direct, { p: clock() }); } };
        c.onmessage = (e) => { if (c === channel) try { const packet = JSON.parse(e.data); if (packet && packet.a === id && packet.b === me) hear(packet); } catch (err) { /* not ours */ } };
        c.onclose = () => { if (c === channel) again(); };
        p.onicecandidate = (e) => { if (e.candidate) say({ $: 'ice', n, ice: e.candidate.toJSON() }); };
        p.onconnectionstatechange = () => { if (p === peer && (p.connectionState === 'failed' || p.connectionState === 'closed')) again(); };
        return p;
      }
      function again() {
        direct.ok = false;
        clearTimeout(redial);
        if (caller && !gone && ++tries < 4) redial = setTimeout(dial, 2500 * tries);
      }
      async function dial() {
        if (typeof RTCPeerConnection === 'undefined' || gone || over) return;
        try {
          const n = round + 2, p = wire(n);
          await p.setLocalDescription(await p.createOffer());
          if (p === peer) say({ $: 'offer', n, sdp: p.localDescription.sdp });
        } catch (e) { again(); }
      }
      // One at a time: an address can only be used once the offer is in.
      function signal(msg) {
        chain = chain.then(async () => {
          if (typeof RTCPeerConnection === 'undefined' || over || gone) return;
          if (msg.$ === 'offer' && !caller) {
            const p = wire(msg.n);
            await p.setRemoteDescription({ type: 'offer', sdp: msg.sdp });
            await p.setLocalDescription(await p.createAnswer());
            say({ $: 'answer', n: msg.n, sdp: p.localDescription.sdp });
          } else if (peer && msg.n === round) {
            if (msg.$ === 'answer') await peer.setRemoteDescription({ type: 'answer', sdp: msg.sdp });
            else if (msg.$ === 'ice') await peer.addIceCandidate(msg.ice);
          }
        }).catch(() => {});
      }

      function tick() {
        const now = clock();
        // Only the host decides that someone is gone; between two guests it's the host's list that counts.
        if (now - since > QUIET && (host || id === first)) { drop(id, 'lost'); return; }
        for (const w of open_()) if (now - w.asked > (w === direct ? 500 : 1500 + 250 * peers.size)) { w.asked = now; push(w, { p: now }); }
        if (unsent || owe || out.some((m) => now - m.at > 500)) send();
      }
      function leave() { if (bye) for (const l of lines) l.send(mailbox(id), bye); if (direct.ok) push(direct, { bye: 1 }); }
      peers.set(id, {
        hear, say, tick, leave, hang,
        fast(packet) { latest = packet; unsent = true; send(); },
        end() { gone = true; hang(); },
        get info() { const w = best(); return w ? { how: w === direct ? 'direct' : 'relay', ping: Math.round(w.rtt + w.gap) } : null; },
      });
      lock({ a: me, b: id, bye: 1 }).then((b) => { bye = b; });
      if (caller) dial();
    }
    function drop(id, why) {
      const p = peers.get(id);
      if (!p) return;
      peers.delete(id); p.end();
      if (id === first) first = '';
      if (why) on.left(id, why);
    }
    function hear(packet, line) {
      if (over || !packet || typeof packet.a !== 'string' || packet.a === me) return;
      const id = packet.a;
      if (packet.hello !== undefined) {
        if (!host || !/^[A-Z]{8}$/.test(id)) return;
        if (packet.hello !== version) { post(line, id, { b: id, no: 'old' }); if (on.old) on.old(); return; }
        if (!peers.has(id)) {
          if (peers.size >= MOST - 1) { post(line, id, { b: id, no: 'full' }); return; }
          meet(id, true); on.joined(id);
        }
        post(line, id, { b: id, r: 1 });
        return;
      }
      if (packet.b !== me) return;
      if (packet.no) { if (packet.no === 'old') fail('old'); else refused = 'full'; return; }
      if (!first && !host && !packet.bye) { first = id; meet(id, false); on.joined(id); }
      const p = peers.get(id);
      if (p) p.hear(packet, line);
    }

    // ---- Opening and closing ----
    function tick() {
      if (!host && !first) { const now = clock(); for (const l of lines) if (l.ok && now - l.sent > 1000) post(l, '', { hello: version }); }
      for (const p of [...peers.values()]) p.tick();
    }
    const leave = () => { for (const p of peers.values()) p.leave(); };
    function close() {
      if (over) return;
      leave(); over = true;
      clearInterval(beat);
      if (root.removeEventListener) root.removeEventListener('pagehide', leave);
      setTimeout(() => { for (const p of peers.values()) p.end(); lines.forEach((p) => p.close()); }, 300);
    }
    const fail = (why) => { if (!over && !first && !peers.size) on.failed(why); };
    (async () => {
      try { secret = await secrets(code); } catch (e) { fail('blocked'); return; }
      if (over) return;
      const broken = new Set();
      let timer = 0;
      for (const where of RELAYS) {
        const line = relay(where, secret.room + (host ? 'h' : 'g' + me), {
          hear: (bytes) => { unlock(bytes).then((packet) => hear(packet, line)).catch(() => {}); },
          up: (p) => {
            broken.delete(p);
            if (!host) { if (!first) post(p, '', { hello: version }); if (!timer) timer = setTimeout(() => fail(refused), 9000); }
            if (!ready) { ready = true; if (on.ready) on.ready(); }
          },
          down: (p) => { broken.add(p); if (broken.size === RELAYS.length && !ready) fail(root.navigator && root.navigator.onLine === false ? 'offline' : 'blocked'); },
        });
        line.queue = []; line.timer = 0;
        lines.push(line);
      }
      beat = setInterval(tick, 50);
      if (root.addEventListener) root.addEventListener('pagehide', leave);
    })();

    const to = (id, what, msg) => { const p = peers.get(id); if (p && !over) p[what](msg); };
    return {
      me, close,
      say: (id, msg) => to(id, 'say', msg), fast: (id, packet) => to(id, 'fast', packet),
      // Two guests meet when the host's list says they have to play. Both sides do this; the one whose id comes first calls.
      meet(id) { if (!over && secret && id !== me && !peers.has(id)) meet(id, me < id); },
      drop: (id) => drop(id),
      has: (id) => peers.has(id),
      get joined() { return peers.size > 0; }, get first() { return first; },
      // how you're connected to someone now, and how long a message takes there and back
      info: (id) => (peers.has(id) ? peers.get(id).info : null),
    };
  }

  const api = { open, newCode, cleanCode, isCode, LENGTH, MOST, RELAYS };
  if (typeof module !== 'undefined') module.exports = api; else root.Link = api;
})(typeof self !== 'undefined' ? self : this);
