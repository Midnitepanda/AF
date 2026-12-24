// What you own on this computer: coins, skins and unlocked fighters. Everything that pays, sells or unlocks goes through here.
//
// Profile.earn({ from, won, ... })  pays for a fight and returns { coins, skin }: from is 'bot' (with level 0 to 2), 'online' or 'campaign'
//                                (with boss: the fighter's id, or ''). skin is the name of a skin the boss dropped, or ''.
// Profile.unlock('bogwick')      unlocks a fighter for good; true if that is new
// Profile.give('bogwick', 'id')  gives a skin, for example from a boss; true if that is new
// Profile.has('bogwick')         may this fighter be chosen?
// Profile.on(() => ...)          hears about every change
// Coins only ever come from playing.
(function (root) {
  'use strict';
  const Skins = typeof module !== 'undefined' ? require('./skins.js') : root.Skins;
  const KEY = 'law-profile', MOST = 999999;
  // Fighters stay open to everyone until the campaign that unlocks them is in the game: then set LOCKS to true.
  const LOCKS = false;
  // How to unlock each fighter that isn't there from the start
  const LOCKED = { wiggles: 'Beat the boss of chapter 1', bogwick: 'Beat the boss of chapter 2', tribbles: 'Beat the boss of chapter 3', fox: 'Beat the boss of chapter 3', crow: 'Beat the boss of chapter 4' };
  // Coins for [losing, winning]. Bots: easy, medium, hard.
  const PAY = { bot: [[5, 20], [10, 35], [15, 60]], online: [25, 60], level: [10, 40], boss: [20, 150] };

  // storage: like localStorage, or null where nothing can be saved
  function create(storage, locks = LOCKS) {
    const hears = [];
    let all = { coins: 0, skins: [], fighters: [] };
    const words = (list) => (Array.isArray(list) ? [...new Set(list.filter((v) => typeof v === 'string'))] : []);
    // Always from what is saved, so two open tabs don't undo each other
    function read() {
      try {
        const old = JSON.parse(storage.getItem(KEY));
        if (old && typeof old === 'object') all = { coins: Number.isFinite(old.coins) ? Math.min(MOST, Math.max(0, Math.floor(old.coins))) : 0, skins: words(old.skins), fighters: words(old.fighters) };
      } catch (e) { /* nothing saved, or not allowed here */ }
      return all;
    }
    function write() {
      try { storage.setItem(KEY, JSON.stringify(all)); } catch (e) { /* not allowed here: it lasts until the page closes */ }
      hears.forEach((f) => f());
    }
    const skin = (kind, n) => (Skins.has(kind, n) ? Skins.SKINS[kind][n] : null);
    const add = (list, v) => { if (list.includes(v)) return false; list.push(v); write(); return true; };
    read();
    return {
      get coins() { return all.coins; },
      get locks() { return locks; },
      earn({ from, won, level, boss }) {
        const pay = from === 'bot' ? PAY.bot[level] : from === 'campaign' ? PAY[boss ? 'boss' : 'level'] : PAY[from], coins = pay ? pay[won ? 1 : 0] : 0;
        read(); all.coins = Math.min(MOST, all.coins + coins); write();
        const drop = won && boss && (Skins.SKINS[boss] || []).find((s) => s.boss);
        return { coins, skin: drop && this.give(boss, drop.id) ? drop.name : '' };
      },
      // A skin without a price or a boss belongs to everyone.
      owns(kind, n) { const s = skin(kind, n); return !!s && (!(s.price || s.boss) || all.skins.includes(`${kind}/${s.id}`)); },
      // 'yes', or why not: 'owned', 'coins', 'boss'
      buy(kind, n) {
        read();
        const s = skin(kind, n);
        if (!s || this.owns(kind, n)) return 'owned';
        if (!s.price) return 'boss';
        if (all.coins < s.price) return 'coins';
        all.coins -= s.price; all.skins.push(`${kind}/${s.id}`); write();
        return 'yes';
      },
      give(kind, id) { read(); return add(all.skins, `${kind}/${id}`); },
      has: (kind) => !locks || !Object.hasOwn(LOCKED, kind) || all.fighters.includes(kind),
      unlock(kind) { read(); return add(all.fighters, kind); },
      on(f) { hears.push(f); },
      again() { read(); hears.forEach((f) => f()); },
    };
  }
  if (typeof module !== 'undefined') { module.exports = { create, PAY, LOCKED }; return; }
  let storage = null;
  try { storage = root.localStorage; } catch (e) { /* not allowed here */ }
  const mine = create(storage);
  mine.PAY = PAY; mine.LOCKED = LOCKED;
  root.Profile = mine;
  root.addEventListener('storage', (e) => { if (e.key === KEY) root.Profile.again(); }); // another tab
})(typeof self !== 'undefined' ? self : this);
