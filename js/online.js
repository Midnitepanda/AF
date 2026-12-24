// Playing with friends on other computers: rooms, getting ready, tournaments, watching, and keeping everyone on the same version.
//
// With two people in a room, they fight each other. With three to eight, the host can start a tournament (js/bracket.js).
// The host's computer keeps the list of people, the bracket and the keys of every fight, and tells the others.
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const WHY = {
    blocked: "This page can't reach the relays that connect you. Open the game at its own web address, or try another Wi-Fi or your phone's internet.",
    offline: "You're offline. Connect to the internet and try again.",
    noroom: 'Nobody has a room with that code open. Check the code, and ask your friend to keep the game open.',
    full: `${Link.MOST} people are already in that room.`,
    old: 'You and your friend have different versions of the game. Both of you: refresh the page, then try again.',
    left: 'The person who made the room left.',
    lost: 'The connection to the room was lost.',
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

  const AWAY = 30000; // how long a tournament waits for someone whose connection dropped
  // Names this tab, so the host knows you again after a refresh.
  const token = (() => {
    const make = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
    try { const old = sessionStorage.getItem('law-seat') || make(); sessionStorage.setItem('law-seat', old); return old; } catch (e) { return make(); }
  })();

  // game: what js/main.js lets this file do.
  function create(game) {
    let link = null, host = false, code = '', where = 'start', sent = 0, retries = 0, boss = ''; // boss: the host's id, for a guest
    let fight = null, playing = null, watching = false; // playing: how the fight on screen started (see begin)
    const me = { kind: 'victor', ready: false, skin: 0, name: '', ping: null, press: 0 }; // press: counts how often you pressed Ready, so an older list can't undo it
    // What everyone knows. people: { id, n, name, kind, skin, ready }. cup: the tournament. live: the fights going on now.
    // cup: seats [{ id, name }] in the order of the draw, results and gone as in js/bracket.js.
    const empty = () => ({ people: [], cup: null, live: [], rules: null });
    let room = empty();
    // Only the host has these. people: like above, with their token and ping. live: fight key -> { start, runs, f, watchers }.
    let all = null;

    const mine = () => room.people.find((p) => p.id === (link && link.me));
    const person = (id) => room.people.find((p) => p.id === id);
    const called = (p) => (p ? p.name || `Player ${p.n}` : 'Someone');
    const toHost = (msg) => { if (!link) return; if (host) asked_(link.me, msg); else link.say(boss, msg); };
    const toPerson = (id, msg) => { if (!link) return; if (id === link.me) heard(msg); else link.say(id, msg); };
    // Tells the host who you are, what you wear and whether you're ready.
    function tell() { me.skin = game.skin(me.kind); me.name = game.name; toHost({ me: { ...me, token } }); }

    // The fights that can be played now, as { key, who: [id, id] }. An id is '' while that person is away.
    function open_({ people, cup } = room) {
      if (!cup) return people.length === 2 ? [{ key: 'duel', who: [people[0].id, people[1].id] }] : [];
      return Bracket.plan(cup.seats.length, cup.results, cup.gone).fights.filter((m) => m.state === 'ready').map((m) => ({ key: m.id, who: m.who.map((p) => cup.seats[p].id) }));
    }
    const myFight = () => link && open_().find((f) => f.who.includes(link.me));
    const other = (f) => f && f.who.find((id) => id !== link.me);

    // Remembers in this tab which room is yours, so refreshing the page opens it again, with the tournament in it.
    const store = (key, value) => { try { if (value) sessionStorage.setItem(key, value); else sessionStorage.removeItem(key); } catch (e) { /* not allowed here */ } };
    const stored = (key) => { try { return sessionStorage.getItem(key); } catch (e) { return null; } };
    function address(to_) {
      const to = new URL(location.href);
      if (to_) to.searchParams.set('room', to_); else to.searchParams.delete('room');
      return to;
    }
    const setAddress = (to) => { try { history.replaceState(null, '', address(to)); } catch (e) { /* not allowed here */ } };

    // ---- What you see ----
    // where: start, busy, waiting (alone in your room), room (with others), fight
    function show(next, text) {
      where = next;
      if (text !== undefined) $('onText').textContent = text;
      $('onStart').hidden = where !== 'start';
      $('onShare').hidden = where !== 'waiting' && where !== 'room'; $('onShare').classList.toggle('small', where === 'room');
      $('onRoom').hidden = where !== 'room';
      if (where === 'waiting' || where === 'room') {
        const to = address(code);
        to.searchParams.delete('v');
        $('roomCode').textContent = code; $('roomLink').value = to.href; $('copy').textContent = 'Copy link';
      }
      $('watchBar').hidden = where !== 'fight' || !watching;
      if (where === 'room') draw(); else if (where !== 'fight') { game.about(me.kind, ''); game.picking(null); }
      net();
    }
    const make = (tag, text, name) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (name) e.className = name; return e; };
    function draw() {
      if (!link) return;
      const { people, cup } = room, next = myFight(), foe = person(other(next)), my = mine(), many = people.length > 2, lead = people[0];
      const over = cup && Bracket.plan(cup.seats.length, cup.results, cup.gone).champion !== null, busy = next && room.live.some((l) => l.key === next.key);
      $('onWho').textContent = cup || many ? 'In this room' : 'Your friend';
      $('onPeople').replaceChildren(...people.filter((p) => cup || many || p.id !== link.me).map((p) => {
        const f = open_().find((q) => q.who.includes(p.id)), row = make('div'), fights = room.live.some((l) => l.who.includes(p.id));
        const does = fights ? 'fighting' : f ? (p.ready ? 'ready!' : 'choosing...') : '';
        row.append(make('b', called(p) + (p.id === link.me ? ' (you)' : '')), ` ${Sim.FIGHTERS[p.kind].name}${does ? ', ' + does : ''}`);
        return row;
      }));
      $('onMe').textContent = `${Sim.FIGHTERS[me.kind].name}, ${Skins.SKINS[me.kind][game.skin(me.kind)].name.toLowerCase()}`;
      $('ready').hidden = !next || busy;
      $('ready').textContent = my && my.ready ? `Waiting for ${foe ? called(foe) : 'your opponent'} (press to change)` : 'Choose your fighter';
      const canRule = host && (!cup || over);
      $('onRules').hidden = !canRule; $('onTold').hidden = canRule;
      const rules = (cup && !over && cup.rules) || room.rules || game.rules;
      if (!canRule) $('onTold').replaceChildren(...game.SETTINGS.map(([id, label, list]) => { const d = make('div'); d.append(label + ': ', make('b', (list.find(([v]) => v === rules[id]) || list[0])[1])); return d; }));
      $('cupGo').hidden = !canRule || !many; $('cupGo').textContent = over ? 'Start a new tournament' : 'Start the tournament';
      $('cupEnd').hidden = !host || !cup; $('cupEnd').textContent = over ? 'Close the bracket' : ending ? 'Press again to end it for everyone' : 'End the tournament';
      $('onSay').textContent = cup ? standing(cup, next, foe) : many ? (host ? `${people.length} people are here. Start the tournament when everyone has joined.` : `${called(lead)} starts the tournament when everyone has joined.`) : '';
      $('onSay').hidden = !$('onSay').textContent;
      $('onWatch').replaceChildren(...room.live.filter((l) => !l.who.includes(link.me)).map((l) => {
        const b = make('button', `Watch ${l.who.map((id) => called(person(id))).join(' against ')}`);
        b.type = 'button'; b.addEventListener('click', () => { if (link) toHost({ watch: l.key }); });
        return b;
      }));
      $('cup').hidden = !cup; if (cup) bracket(cup);
      if (where === 'fight') return;
      game.picking(next && !busy ? chooser() : null, me.ready);
      game.about(me.kind, foe && !cup ? foe.kind : '');
    }
    // Who you're about to fight, for the fighter screen
    function chooser() { const foe = person(other(myFight())); return { name: foe ? called(foe) : 'Your opponent', ready: !!foe && foe.ready }; }
    // One sentence about where you are in the tournament
    function standing(cup, next, foe) {
      const n = cup.seats.length, now = Bracket.plan(n, cup.results, cup.gone), seat = cup.seats.findIndex((s) => s.id === link.me);
      if (now.champion !== null) {
        const [, second, third] = Bracket.podium(now).map((p) => cup.seats[p].name);
        return `${now.champion === seat ? 'You win' : cup.seats[now.champion].name + ' wins'} the tournament! Second: ${second || 'nobody'}. Third: ${third || 'nobody'}.`;
      }
      if (seat < 0) return 'A tournament is going on. You can watch, and play in the next one.';
      if (cup.gone.includes(seat)) return "You were away too long, so you're out. You can watch, and play in the next one.";
      if (next) {
        const m = now.fights.find((q) => q.id === next.key), them = cup.seats[m.who.find((p) => p !== seat)].name, title = Bracket.title(n, m), name = title.startsWith('Round') ? `${m.side === 'W' ? "Winners' side" : "Losers' side"}, ${title.toLowerCase()}` : title;
        return foe ? `Your next fight is against ${them}. ${name}.${Bracket.losses(now.fights, seat) && m.side === 'L' ? ' Lose this one and you\'re out.' : ''}` : `${them} lost the connection. If they aren't back within half a minute, you win this fight.`;
      }
      const lost = Bracket.losses(now.fights, seat);
      if (lost > 1) return "You lost twice, so you're out. You can still watch.";
      return `${lost ? "You're on the losers' side: one more loss and you're out." : "You haven't lost yet."} Your next opponent isn't known yet.`;
    }
    function bracket(cup) {
      const n = cup.seats.length, now = Bracket.plan(n, cup.results, cup.gone), side = (id, title) => {
        const box = make('div', undefined, 'side_ ' + id), row = make('div', undefined, 'cols');
        const list = now.fights.filter((m) => m.side === id && (m.id !== 'F2' || now.fights.find((q) => q.id === 'F1').winner === 1));
        for (let c = 0; c <= Math.max(...list.map((m) => m.column)); c++) {
          const col = make('div', undefined, 'col');
          for (const m of list.filter((q) => q.column === c)) {
            if (m.who.every((p) => p !== null && p < 0)) continue; // nobody has to play this one
            const live = room.live.some((l) => l.key === m.id), cell = make('div', undefined, 'tie' + (live ? ' live' : m.state === 'ready' ? ' next' : ''));
            cell.append(make('small', live ? 'Fighting now' : Bracket.title(n, m)));
            m.who.forEach((p, i) => {
              if (p === -1) { cell.append(make('span', 'Free round', 'none')); return; }
              const s = p === null ? null : cup.seats[p], won = m.winner !== null;
              cell.append(make('span', s ? s.name + (cup.gone.includes(p) ? ' (left)' : '') : '?', !s ? 'none' : won && m.winner === i ? 'won' : won ? 'lost' : s.id === link.me ? 'you' : ''));
            });
            col.append(cell);
          }
          if (col.children.length) row.append(col);
        }
        box.append(make('h3', title), row);
        return box;
      };
      const left = make('div', undefined, 'sides'); left.append(side('W', "Winners' side"), side('L', "Losers' side"));
      $('cup').replaceChildren(left, side('F', 'Final'));
    }
    function net() {
      const f = myFight(), to = f && other(f), info = link && link.joined && (watching ? null : to && link.has(to) ? link.info(to) : null);
      const text = info ? (info.how === 'direct' ? 'Connected directly' : 'Connected through a relay') + `, ${info.ping} ms` : to && link && link.joined ? 'Connecting...' : '';
      $('net').textContent = text; $('net').hidden = !fight || watching || !text;
      $('onNet').textContent = where === 'room' ? text + (info && info.how === 'relay' ? '. Fights feel a bit jumpier this way.' : '') : '';
      if (watching) $('watchText').textContent = (f && person(to) ? 'Your next fight is ready! ' : '') + 'Watching';
      return info;
    }

    function ready(on) {
      if (!link || !myFight()) return;
      me.ready = on; me.press++; tell(); draw();
    }

    // ---- The host's part ----
    const isKind = (k) => typeof k === 'string' && Object.prototype.propertyIsEnumerable.call(Sim.FIGHTERS, k); // not the bosses
    const whole = (n) => Number.isInteger(n) && n >= 0;
    // Tells everyone how things are now.
    function publish() {
      const cup = all.cup && { seats: all.cup.seats.map(({ id, name }) => ({ id, name })), results: all.cup.results, gone: all.cup.gone, rules: all.cup.rules };
      const next = { people: all.people.map(({ id, n, name, kind, skin, ready: r, press }) => ({ id, n, name, kind, skin, ready: r, press })), cup, live: [...all.live].filter(([, l]) => !l.done).map(([key, l]) => ({ key, who: l.start.who, id: l.start.id })), rules: { ...game.rules } };
      store('law-cup', all.cup && JSON.stringify({ code, cup: all.cup }));
      for (const p of all.people) toPerson(p.id, { room: next });
    }
    const fighting = (key) => all.live.has(key) && !all.live.get(key).done;
    function unready(ids) { for (const p of all.people) if (ids.includes(p.id)) p.ready = false; }
    // What someone in the room says to the host, who is also in it. Nothing in it is trusted without a look.
    function asked_(id, msg) {
      if (!all || !msg || typeof msg !== 'object') return;
      let p = all.people.find((q) => q.id === id);
      if (msg.me && isKind(msg.me.kind)) {
        if (!p) {
          const key = typeof msg.me.token === 'string' ? msg.me.token.slice(0, 40) : '', old = key && all.people.find((q) => q.token === key);
          if (old) { link.drop(old.id); gone(old.id); } // the same tab, back before we noticed it was gone
          p = { id, n: ++all.count, token: key, ready: false };
          all.people.push(p);
          const seat = all.cup && all.cup.seats.find((s) => s.token && s.token === key);
          if (seat) { seat.id = id; seat.away = 0; }
        }
        const pair = open_(all).find((f) => f.who.includes(id));
        p.kind = msg.me.kind; p.skin = Skins.has(p.kind, msg.me.skin) ? msg.me.skin : 0; p.name = game.cleanName(msg.me.name);
        p.ping = whole(msg.me.ping) ? msg.me.ping : null; p.press = whole(msg.me.press) ? msg.me.press : 0;
        const on = msg.me.ready === true && !!pair && !fighting(pair.key);
        if (on !== p.ready) { p.ready = on; p.since = performance.now(); }
        const seat = all.cup && all.cup.seats.find((s) => s.id === id);
        if (seat) seat.name = called(p);
        publish(); go();
      }
      if (!p) return;
      if (msg.quit && all.cup) { const n = all.cup.seats.findIndex((s) => s.id === id); if (n >= 0) { all.cup.seats[n].quit = true; } }
      if (msg.keys) {
        const l = [...all.live.values()].find((q) => q.start.id === msg.keys.id && q.start.who.includes(id));
        if (l && Array.isArray(msg.keys.runs) && msg.keys.from === l.f && whole(msg.keys.f)) { l.f = msg.keys.f; l.runs.push(...msg.keys.runs); for (const w of l.watchers) toPerson(w, { keys: { id: l.start.id, runs: msg.keys.runs } }); }
      }
      if (msg.won) {
        const found = [...all.live].find(([, q]) => q.start.id === msg.won.id && q.start.who.includes(id));
        if (found && !found[1].done && (msg.won.winner === 0 || msg.won.winner === 1)) {
          const [key, l] = found, from = all;
          l.done = true;
          setTimeout(() => { if (from.live.get(key) === l) from.live.delete(key); }, 4000); // so people who watch get the last keys too
          if (all.cup) { all.cup.results[key] = msg.won.winner; }
          publish();
        }
      }
      if (msg.watch !== undefined) {
        for (const l of all.live.values()) l.watchers.delete(id);
        const l = all.live.get(msg.watch);
        if (l && !l.start.who.includes(id)) {
          l.watchers.add(id);
          toPerson(id, { watch: l.start });
          for (let k = 0; k < l.runs.length; k += 300) toPerson(id, { keys: { id: l.start.id, runs: l.runs.slice(k, k + 300) } });
        }
      }
    }
    // Starts every fight where both are ready, and know how fast their connection is.
    function go() {
      if (!host || !all || !link) return;
      const now = performance.now();
      for (const { key, who } of open_(all)) {
        const both = who.map((id) => all.people.find((p) => p.id === id));
        if (fighting(key) || !both.every((p) => p && p.ready)) continue;
        if (!both.every((p) => p.ping !== null) && !both.every((p) => now - p.since > 5000)) continue;
        const kinds = both.map((p) => p.kind), looks = both.map((p) => p.skin);
        if (kinds[0] === kinds[1] && looks[0] === looks[1]) looks[1] = (looks[1] + 1) % Skins.SKINS[kinds[1]].length;
        const start = {
          key, who, kinds, looks, names: both.map((p) => called(p)), rules: { ...(all.cup ? all.cup.rules : game.rules) },
          id: Math.floor(Math.random() * 2 ** 31), seed: Math.floor(Math.random() * 2 ** 31), delay: Rollback.delayFor(Math.max(...both.map((p) => (p.ping === null ? 150 : p.ping)))),
        };
        all.live.set(key, { start, runs: [], f: 0, watchers: new Set(), done: false });
        unready(who); publish();
        for (const id of who) toPerson(id, { start });
      }
    }
    // Someone's connection is gone. Their fight stops; in a tournament their seat waits a moment for them.
    function gone(id) {
      if (!all) return;
      all.people = all.people.filter((p) => p.id !== id);
      for (const [key, l] of [...all.live]) { l.watchers.delete(id); if (l.start.who.includes(id) && !l.done) { all.live.delete(key); unready(l.start.who); } }
      const seat = all.cup && all.cup.seats.find((s) => s.id === id);
      if (seat) { seat.id = ''; seat.away = Date.now() - (seat.quit ? AWAY : 0); }
      late();
    }
    // Whoever stays away too long is out.
    function late() {
      if (!all || !all.cup) return false;
      let some = false;
      all.cup.seats.forEach((s, n) => { if (!s.id && Date.now() - s.away >= AWAY && !all.cup.gone.includes(n)) { all.cup.gone.push(n); some = true; } });
      return some;
    }
    function cup() {
      if (!host || !all || all.people.length < Bracket.LEAST) return;
      const draw_ = all.people.slice(0, Bracket.MOST);
      for (let i = draw_.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [draw_[i], draw_[k]] = [draw_[k], draw_[i]]; }
      all.live.clear(); unready(all.people.map((p) => p.id));
      all.cup = { seats: draw_.map((p) => ({ id: p.id, token: p.token, name: called(p), away: 0 })), results: {}, gone: [], rules: { ...game.rules } };
      publish();
    }

    // ---- What everyone does ----
    function goodRules(r) {
      const good = {};
      for (const [id, , list] of game.SETTINGS) { if (!r || !list.some(([v]) => v === r[id])) return null; good[id] = r[id]; }
      return good;
    }
    function goodStart(s) {
      const two = (list, ok) => Array.isArray(list) && list.length === 2 && list.every(ok), rules = s && goodRules(s.rules);
      if (!rules || !two(s.who, (v) => typeof v === 'string') || !two(s.kinds, isKind) || !two(s.looks, whole) || !two(s.names, (v) => typeof v === 'string') || !whole(s.id) || !whole(s.seed) || !whole(s.delay) || s.delay > 8 || typeof s.key !== 'string') return null;
      return { ...s, rules, looks: s.looks.map((v, i) => (Skins.has(s.kinds[i], v) ? v : 0)), names: s.names.map(game.cleanName) };
    }
    // A list from the host, with everything in it checked.
    function goodRoom(r) {
      const text = (v) => typeof v === 'string' && v.length < 20;
      if (!r || !Array.isArray(r.people) || !Array.isArray(r.live)) return null;
      const people = r.people.filter((p) => p && text(p.id) && isKind(p.kind) && whole(p.n)).slice(0, Link.MOST).map((p) => ({ id: p.id, n: p.n, name: game.cleanName(p.name), kind: p.kind, skin: p.skin, ready: p.ready === true, press: p.press }));
      const live = r.live.filter((l) => l && text(l.key) && Array.isArray(l.who) && l.who.length === 2 && l.who.every(text) && whole(l.id));
      let c = r.cup;
      if (!c || !Array.isArray(c.seats) || c.seats.length < Bracket.LEAST || c.seats.length > Bracket.MOST || !c.seats.every((s) => s && text(s.id)) || !Array.isArray(c.gone) || !c.gone.every(whole) || !c.results || typeof c.results !== 'object') c = null;
      return { people, live, rules: goodRules(r.rules), cup: c && { seats: c.seats.map((s) => ({ id: s.id, name: game.cleanName(s.name) || 'Someone' })), results: c.results, gone: c.gone, rules: goodRules(c.rules) } };
    }
    function heard(msg) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.room) {
        const next = goodRoom(msg.room);
        if (!next) return;
        const before = JSON.stringify(room.rules), my = next.people.find((p) => p.id === link.me);
        room = next;
        if (my && my.press === me.press) me.ready = my.ready;
        if (!host && before !== JSON.stringify(room.rules) && me.ready && !room.cup) { me.ready = false; tell(); }
        // Two guests who have to play each other connect to each other now.
        const f = myFight(), to = other(f);
        if (to && !link.has(to)) { me.ping = null; link.meet(to); }
        if (!host) for (const id of met) if (!person(id)) { met.delete(id); link.drop(id); }
        if (to && to !== boss && !host) met.add(to);
        // The fight on screen was stopped: someone's connection is gone.
        if (fight && !fight.over && !room.live.some((l) => l.id === playing.id)) { const old = fight; setTimeout(() => { if (fight === old && !fight.over) back(watching ? 'That fight has ended.' : 'The fight stopped, because the connection was lost.'); }, watching ? 5000 : 2500); }
        if (where !== 'fight') show(room.people.length > 1 || room.cup ? 'room' : 'waiting', room.people.length > 1 || room.cup ? '' : 'Send this link to your friends, up to 7 of them. Keep this page open while you wait.');
        else { if (fight && fight.over) ended(); draw(); net(); }
      }
      if (msg.start) { const s = goodStart(msg.start); if (s && s.who.includes(link.me)) begin(s, false); }
      if (msg.watch) { const s = goodStart(msg.watch); if (s && (!fight || fight.over || watching)) begin(s, true); }
      if (msg.keys && watching && fight && msg.keys.id === fight.id) fight.add(msg.keys.runs);
    }
    let ending = 0; // the first press on End the tournament only asks
    const met = new Set(); // the guests this guest has a line to
    let told = 0; // how much of this fight the host has already heard
    function begin(start, watch) {
      const { id, kinds, looks, names, rules, seed, delay, who } = start, state = Sim.create(kinds, { rules, seed });
      if (watching && !watch) toHost({ watch: '' });
      playing = start; watching = watch; told = 0; me.ready = false;
      fight = watch ? Rollback.watch({ id, state, step: Sim.step }) : Rollback.create({ id, me: who.indexOf(link.me), delay, state, step: Sim.step });
      show('fight');
      game.begin(fight, kinds, looks, names); // looks and names are only for the eyes, so they aren't part of the fight
      if (!watch) post();
    }
    function post() { if (fight && link && !watching) { link.fast(playing.who[1 - fight.me], fight.packet()); sent = performance.now(); } }
    // The host keeps every fight's keys, for people who watch. The host sends their own; otherwise the first player does.
    function report() {
      if (!fight || !link || watching || !(host || (fight.me === 0 && !playing.who.includes(boss)))) return;
      const { f, runs } = fight.keysFrom(told);
      if (f > told) { toHost({ keys: { id: fight.id, from: told, f, runs } }); told = f; }
    }
    // Back from a fight to the room
    function back(text) {
      if (watching) toHost({ watch: '' });
      fight = null; watching = false;
      game.stop(); show(room.people.length > 1 || room.cup ? 'room' : 'waiting', text || '');
    }
    // The end of a fight: what the buttons over the arena say
    function ended() {
      if (!fight || !fight.over) return;
      const duel = !watching && !room.cup && room.people.length === 2, foe = duel && person(other(myFight()));
      $('again').hidden = !duel; $('settings').textContent = room.cup ? 'See bracket' : 'Back to room';
      if (duel) { game.waiting(me.ready, !!foe && foe.ready); return; }
      $('overText').hidden = false;
      $('overText').textContent = room.cup ? standing(room.cup, myFight(), person(other(myFight()))) : watching ? '' : fight.sure.winner === fight.me ? 'You won!' : `${playing.names[1 - fight.me]} won.`;
    }

    function shut() { $('again').hidden = false; if (link) link.close(); link = null; fight = null; watching = false; me.ready = false; me.ping = null; room = empty(); all = null; boss = ''; met.clear(); }
    async function connect(asHost, room_, text) {
      shut();
      host = asHost; code = room_;
      show('busy', text || (host ? 'Opening a room...' : `Joining room ${code}...`));
      setAddress(code); if (host) store('law-room', code); // so an update opens the same room again
      if (await version.update()) return;
      const mine_ = await version.mine;
      if (where !== 'busy' || code !== room_ || link) return; // left in the meantime
      if (host) {
        all = { people: [], cup: null, live: new Map(), count: 0 };
        // Your own room again, after a refresh: go on with the tournament, and give everyone time to come back.
        try { const old = JSON.parse(stored('law-cup')); if (old && old.code === code) { all.cup = old.cup; for (const s of all.cup.seats) if (s.id) { s.id = ''; s.away = Date.now(); } } } catch (e) { all.cup = null; }
      }
      const line = link = Link.open({
        host, code, version: mine_,
        on: {
          ready: () => { if (line_() && host) tell(); },
          joined: (id) => { if (!line_() || host) return; retries = 0; boss = id; tell(); },
          say: (id, msg) => {
            if (!line_()) return;
            if (host) asked_(id, msg); else if (id === boss) heard(msg);
            if (msg && msg.rescue && fight && fight.me === 1 && id === playing.who[0]) fight.load(msg.rescue);
          },
          fast: (id, packet) => {
            if (!line_() || !fight || watching || id !== playing.who[1 - fight.me]) return;
            fight.receive(packet);
            if (fight.me === 0 && fight.split) link.say(id, { rescue: fight.rescue() });
          },
          left: (id, why) => {
            if (!line_()) return;
            if (host) { gone(id); publish(); return; }
            if (id !== boss) return;
            const was = where === 'fight'; fight = null;
            if (was) game.stop();
            connect(false, code, WHY[why] + ' Waiting a moment in case they come back...'); // they may only be refreshing the page
          },
          failed: async (why) => {
            if (!line_()) return;
            shut();
            if (why === 'old') {
              if (await version.update()) return;
              if (++retries < 8) { show('busy', "Your friend's game is updating. You'll join by yourself in a moment."); setTimeout(() => { if (where === 'busy' && !link) connect(false, code); }, 3000); return; }
            }
            retries = 0;
            if (host) { store('law-room', ''); setAddress(''); } else $('code').value = code;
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
    $('ready').addEventListener('click', () => { if (me.ready) ready(false); else if (link && myFight()) game.pick(me.kind, chooser()); });
    $('cupGo').addEventListener('click', cup);
    $('cupEnd').addEventListener('click', () => {
      if (!host || !all || !all.cup) return;
      if (Bracket.plan(all.cup.seats.length, all.cup.results, all.cup.gone).champion === null && !ending) { ending = setTimeout(() => { ending = 0; draw(); }, 4000); draw(); return; }
      clearTimeout(ending); ending = 0;
      all.cup = null; all.live.clear(); unready(all.people.map((p) => p.id)); publish();
    });
    $('watchStop').addEventListener('click', () => back());
    $('name').addEventListener('change', () => { if (link) tell(); });
    let beats = 0;
    setInterval(() => {
      if (fight && performance.now() - sent > 90) post(); // also while waiting, or while this tab is hidden
      const info = net();
      if (++beats % 3 === 0) report();
      if (beats % 10 === 0 && link) {
        const ms = info ? info.ping : null, was = me.ping;
        if (!fight && myFight() && (ms === null ? was !== null : was === null || Math.abs(ms - was) > 25)) { me.ping = ms; tell(); }
        if (host && all) { if (late()) publish(); go(); }
      }
    }, 100);

    const asked = Link.cleanCode(new URLSearchParams(location.search).get('room'));
    return {
      // Someone opened a link to a room, or refreshed the page while in one.
      get asked() { return Link.isCode(asked); },
      start() { if (Link.isCode(asked)) connect(stored('law-room') === asked, asked); },
      open() { if (where === 'start') show('start', 'One of you creates a room and sends the link. With three or more people in it, you can play a tournament.'); else if (where === 'fight') back(); else show(where); },
      leave() { if (link) toHost({ quit: 1 }); shut(); store('law-room', ''); store('law-cup', ''); setAddress(''); where = 'start'; },
      rules() { if (host && link && all) { if (!all.cup) unready(all.people.map((p) => p.id)); publish(); } },
      ready, post,
      choose(kind) { me.kind = kind; ready(true); },
      over() {
        fight.over = true;
        if (!watching) { report(); toHost({ won: { id: fight.id, winner: fight.sure.winner } }); }
        ended(); draw();
      },
      get host() { return host; },
      get debug() { return { link, fight, where, room, all, playing }; }, // for tests
    };
  }
  root.Online = { create };
})(self);
