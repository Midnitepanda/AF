// Playing against a friend on another computer: rooms, getting ready, and keeping everyone on the same version.
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const WHY = {
    blocked: "This page can't reach the relays that connect you. Open the game at its own web address, or try another Wi-Fi or your phone's internet.",
    offline: "You're offline. Connect to the internet and try again.",
    noroom: 'Nobody has a room with that code open. Check the code, and ask your friend to keep the game open.',
    full: 'Two people are already in that room.',
    old: 'You and your friend have different versions of the game. Both of you: refresh the page, then try again.',
    left: 'Your friend left.',
    lost: 'The connection to your friend was lost.',
  };

  // ---- The same version for everyone ----
  // A version is a short number made from all the game's files. If the web address has newer files than this page, the page opens itself again with those.
  const version = (() => {
    const files = [...document.querySelectorAll('script[src]')].map((s) => s.src), param = () => new URLSearchParams(location.search).get('v');
    async function sum(address, cache) {
      const texts = await Promise.all(files.map(async (f) => { const r = await fetch(address(f), { cache }); if (!r.ok) throw new Error(f); return r.text(); }));
      const bits = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texts.join('\n'))));
      return Array.from(bits.slice(0, 6), (b) => b.toString(16).padStart(2, '0')).join('');
    }
    const mine = sum((f) => f, 'force-cache').catch(() => 'unknown');
    return {
      mine,
      // Opens the newest version if there is one. Says whether it does.
      async update() {
        const have = await mine;
        if (have === 'unknown') return false;
        const newest = await Promise.race([sum((f) => f.split('?')[0] + '?t=' + Date.now(), 'no-store'), new Promise((ok) => setTimeout(ok, 5000))]).catch(() => null);
        if (!newest || newest === have || param() === newest) return false;
        const to = new URL(location.href);
        to.searchParams.set('v', newest);
        location.replace(to);
        return true;
      },
    };
  })();

  // game: what js/main.js lets this file do.
  function create(game) {
    let link = null, host = false, code = '', where = 'start', fight = null, sent = 0, retries = 0;
    const nobody = () => ({ kind: '', ready: false, skin: 0, name: '' });
    let friend = nobody(), told = null; // told: the settings the host chose
    const me = { kind: 'victor', ready: false, skin: 0, name: '' };
    // Tells your friend who you are, what you wear and whether you're ready.
    function tell() { me.skin = game.skin(me.kind); me.name = game.name; link.say({ me }); }

    // Remembers in this tab which room is yours, so refreshing the page opens it again.
    const keep = (value) => { try { if (value) sessionStorage.setItem('law-room', value); else sessionStorage.removeItem('law-room'); } catch (e) { /* not allowed here */ } };
    const kept = () => { try { return sessionStorage.getItem('law-room'); } catch (e) { return null; } };
    function address(room) {
      const to = new URL(location.href);
      if (room) to.searchParams.set('room', room); else to.searchParams.delete('room');
      return to;
    }
    const setAddress = (room) => { try { history.replaceState(null, '', address(room)); } catch (e) { /* not allowed here */ } };

    // where: start, busy, waiting (for a friend), room (both are here), fight
    function show(next, text) {
      where = next;
      $('onText').textContent = text || '';
      $('onStart').hidden = where !== 'start';
      $('onShare').hidden = where !== 'waiting';
      $('onRoom').hidden = where !== 'room';
      if (where === 'waiting') {
        const to = address(code);
        to.searchParams.delete('v');
        $('roomCode').textContent = code; $('roomLink').value = to.href; $('copy').textContent = 'Copy link';
      }
      if (where === 'room') room(); else if (where !== 'fight') game.about(me.kind, friend.kind);
      net();
    }
    function room() {
      $('onFriend').textContent = friend.kind ? `${friend.name ? friend.name + ': ' : ''}${Sim.FIGHTERS[friend.kind].name}, ${friend.ready ? 'ready!' : 'choosing...'}` : 'Choosing...';
      $('onCoat').replaceChildren(); game.choices($('onCoat'), Skins.SKINS[me.kind].map((s, n) => [n, s.name, s.look.base]), game.skin(me.kind), (n) => { game.wear(me.kind, n); if (link) tell(); });
      $('ready').textContent = me.ready ? 'Waiting for your friend (press to change)' : 'Ready';
      $('onRules').hidden = !host; $('onTold').hidden = host;
      if (!host) $('onTold').replaceChildren(...game.SETTINGS.map(([id, label, list]) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = (list.find(([v]) => v === (told || game.rules)[id]) || list[0])[1]; d.append(label + ': ', b); return d; }));
      game.waiting(me.ready, friend.ready);
      if (where !== 'fight') game.about(me.kind, friend.kind);
    }
    function net() {
      const info = link && link.joined && link.info;
      const text = info ? (info.how === 'direct' ? 'Connected directly' : 'Connected through a relay') + `, ${info.ping} ms` : link && link.joined ? 'Connecting...' : '';
      $('net').textContent = text; $('net').hidden = !fight || !text;
      $('onNet').textContent = where === 'room' ? text + (info && info.how === 'relay' ? '. Fights feel a bit jumpier this way.' : '') : '';
    }

    function ready(on) {
      if (!link || !link.joined) return;
      me.ready = on;
      tell();
      go(); room();
    }
    // The host starts the match when both are ready.
    function go() {
      if (!host || !me.ready || !friend.ready || !link.joined) return;
      const info = link.info, start = {
        id: Math.floor(Math.random() * 2 ** 31), kinds: [me.kind, friend.kind], rules: { ...game.rules },
        seed: Math.floor(Math.random() * 2 ** 31), delay: Rollback.delayFor(info ? info.ping : 150),
      };
      link.say({ start });
      begin(start);
    }
    function begin({ id, kinds, rules, seed, delay }) {
      me.ready = friend.ready = false;
      fight = Rollback.create({ id, me: host ? 0 : 1, delay, state: Sim.create(kinds, { rules, seed }), step: Sim.step });
      show('fight');
      // Looks and names are only for the eyes, so they aren't part of the fight.
      const order = host ? [me, friend] : [friend, me], looks = order.map((q, i) => (Skins.has(kinds[i], q.skin) ? q.skin : 0));
      if (kinds[0] === kinds[1] && looks[0] === looks[1]) looks[1] = (looks[1] + 1) % Skins.SKINS[kinds[1]].length;
      game.begin(fight, kinds, looks, order.map((q) => q.name));
      post();
    }
    function post() { if (fight && link) { link.fast(fight.packet()); sent = performance.now(); } }

    // ---- What your friend's computer says. Nothing in it is trusted without a look. ----
    const isKind = (k) => typeof k === 'string' && Object.hasOwn(Sim.FIGHTERS, k);
    const whole = (n) => Number.isInteger(n) && n >= 0;
    function goodRules(r) {
      const good = {};
      for (const [id, , list] of game.SETTINGS) { if (!r || !list.some(([v]) => v === r[id])) return null; good[id] = r[id]; }
      return good;
    }
    function heard(msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.me && isKind(msg.me.kind)) { friend = { kind: msg.me.kind, ready: msg.me.ready === true, skin: Skins.has(msg.me.kind, msg.me.skin) ? msg.me.skin : 0, name: game.cleanName(msg.me.name) }; go(); if (where !== 'fight' || !fight || fight.over) room(); }
      if (host) return;
      if (msg.rules) { told = goodRules(msg.rules) || told; me.ready = false; room(); }
      const s = msg.start;
      if (s && Array.isArray(s.kinds) && s.kinds.length === 2 && s.kinds.every(isKind) && goodRules(s.rules) && whole(s.id) && whole(s.seed) && whole(s.delay) && s.delay <= 8) begin({ ...s, rules: goodRules(s.rules) });
      if (msg.rescue && fight) fight.load(msg.rescue);
    }

    function shut() { if (link) link.close(); link = null; fight = null; me.ready = false; friend = nobody(); told = null; }
    async function connect(asHost, room_, text) {
      shut();
      host = asHost; code = room_;
      show('busy', text || (host ? 'Opening a room...' : `Joining room ${code}...`));
      setAddress(code); if (host) keep(code); // so an update opens the same room again
      if (await version.update()) return;
      const mine = await version.mine;
      if (where !== 'busy' || code !== room_ || link) return; // left in the meantime
      const line = link = Link.open({
        host, code, version: mine,
        on: {
          ready: () => { if (line_()) { if (host) { show('waiting', 'Send this link to your friend. Keep this page open while you wait.'); } } },
          joined: () => {
            if (!line_()) return;
            retries = 0; friend = nobody();
            tell(); if (host) link.say({ rules: game.rules });
            show('room', "You're connected. Choose your fighters.");
          },
          say: (msg) => { if (line_()) heard(msg); },
          fast: (packet) => {
            if (!line_() || !fight) return;
            fight.receive(packet);
            if (host && fight.split) link.say({ rescue: fight.rescue() });
          },
          left: (why) => {
            if (!line_()) return;
            const was = where === 'fight'; fight = null; me.ready = false; friend = nobody();
            if (was) game.stop();
            if (host) show('waiting', WHY[why] + ' Your room is still open, and the same link works.');
            else connect(false, code, WHY[why] + ' Waiting a moment in case they come back...'); // they may only be refreshing the page
          },
          failed: async (why) => {
            if (!line_()) return;
            shut();
            if (why === 'old') {
              if (await version.update()) return;
              if (++retries < 8) { show('busy', "Your friend's game is updating. You'll join by yourself in a moment."); setTimeout(() => { if (where === 'busy' && !link) connect(false, code); }, 3000); return; }
            }
            retries = 0;
            if (host) { keep(''); setAddress(''); } else $('code').value = code;
            show('start', WHY[why]);
          },
          old: () => { if (line_() && where === 'waiting') version.update(); }, // your friend has another version: maybe this one is behind
        },
      });
      const line_ = () => link === line;
    }

    // ---- Buttons ----
    $('host').addEventListener('click', () => connect(true, Link.newCode()));
    $('joinForm').addEventListener('submit', (e) => {
      e.preventDefault();
      // People may paste the whole link instead of the code.
      const text = $('code').value, inLink = /[?&]room=([A-Za-z]+)/.exec(text), typed = Link.cleanCode(inLink ? inLink[1] : text);
      if (Link.isCode(typed)) connect(false, typed); else show('start', `A room code is ${Link.LENGTH} letters, without A, E, I, O, U or Y.`);
    });
    $('copy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText($('roomLink').value); $('copy').textContent = 'Copied!'; } catch (e) { $('roomLink').select(); $('copy').textContent = 'Press Ctrl+C to copy'; }
    });
    $('ready').addEventListener('click', () => { if (!me.ready) game.full(); ready(!me.ready); });
    game.choices($('onPick'), game.FIGHTER_LIST, me.kind, (kind) => { me.kind = kind; me.ready = false; if (link) tell(); room(); });
    $('name').addEventListener('change', () => { if (link) tell(); });
    setInterval(() => {
      if (fight && performance.now() - sent > 90) post(); // also while waiting, or while this tab is hidden
      net();
    }, 100);

    const asked = Link.cleanCode(new URLSearchParams(location.search).get('room'));
    return {
      // Someone opened a link to a room, or refreshed the page while in one.
      get asked() { return Link.isCode(asked); },
      start() { if (Link.isCode(asked)) connect(kept() === asked, asked); },
      open() { if (where === 'start') show('start', 'One of you creates a room and sends the link. The other opens it, on any computer.'); else show(where === 'fight' ? 'room' : where, $('onText').textContent); },
      leave() { shut(); keep(''); setAddress(''); where = 'start'; },
      rules() { me.ready = friend.ready = false; if (host && link) { link.say({ rules: game.rules }); room(); } },
      ready, post,
      over() { fight.over = true; room(); },
      get host() { return host; },
      get debug() { return { link, fight, where }; }, // for tests
    };
  }
  root.Online = { create };
})(self);
