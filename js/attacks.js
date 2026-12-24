// Every basic attack. Holding a direction with light or heavy picks a different one.
//
// Times are in steps (60 a second). start: wind-up, on: when it can hit, end: recovery.
// damage and stun are what they sound like. push: how the enemy flies (forward, up). step: how far you lunge.
// box: [back, front, low, high] in map pixels. back and front count from the edge of your body,
// low from your feet and high from the top of your head.
//   both: covers your back too, front is then used on both sides.   flat: how high a low attack reaches, instead of high.
//   out: pushes them away from you, whichever side they are on.     breaks: wears down a guard.
//   charges: hold heavy to charge it.                               chase: jump right after it lands to follow them up.
//   root: a spike plants them in the floor for a moment, once per combo.
//   bounce: they bounce off the floor.                              splat: they stick to a wall for a moment.
//   hop: you bounce up off them.                                    lag: how long landing takes if it's still going.
//
// The rule for balance: attacks that reach far push the enemy away, attacks that start juggles are short.
(function (root) {
  'use strict';

  const LIST = [
    null,
    // On the ground: light, and light with a direction
    { id: 'light1', light: 1, start: 4, on: 3, end: 9, damage: 30, stun: 17, push: [1, 0], step: 1.4, box: [-6, 29, 6, -2] },
    { id: 'light2', light: 1, start: 5, on: 3, end: 10, damage: 30, stun: 18, push: [1, 0], step: 1.8, box: [-6, 31, 4, -6] },
    { id: 'light3', light: 1, start: 7, on: 3, end: 15, damage: 46, stun: 22, push: [1.4, 0], step: 2.4, box: [-6, 35, 4, 0] },
    { id: 'side', light: 1, start: 8, on: 3, end: 14, damage: 44, stun: 22, push: [2.6, 0], step: 2.6, box: [-4, 47, 6, -4] },
    { id: 'up', light: 1, start: 6, on: 5, end: 12, damage: 36, stun: 32, push: [0.3, 5.4], step: 0, box: [0, 14, 4, 34], both: 1, chase: 1 },
    { id: 'down', light: 1, start: 6, on: 4, end: 12, damage: 32, stun: 32, push: [0.6, 4.6], step: 1.2, box: [-8, 25, -2, 0], flat: 11, chase: 1 },
    // On the ground: heavy
    { id: 'heavy', start: 12, on: 4, end: 20, damage: 80, stun: 38, push: [0.9, 6.4], step: 2.2, box: [-8, 35, 0, 16], breaks: 1, charges: 1, chase: 1 },
    { id: 'heavyside', start: 15, on: 4, end: 23, damage: 94, stun: 36, push: [6.4, 2.6], step: 3.4, box: [-6, 52, 2, 2], breaks: 1, charges: 1, splat: 1 },
    { id: 'heavyup', start: 11, on: 6, end: 22, damage: 82, stun: 42, push: [0.3, 7.6], step: 0, box: [0, 16, 8, 52], both: 1, breaks: 1, charges: 1, chase: 1 },
    { id: 'heavydown', start: 12, on: 4, end: 24, damage: 72, stun: 36, push: [1.5, 5.4], step: 0, box: [0, 32, -2, 0], flat: 16, both: 1, out: 1, breaks: 1, charges: 1, chase: 1 },
    // In the air: light
    { id: 'air', light: 1, air: 1, start: 5, on: 7, end: 9, damage: 32, stun: 24, push: [1.1, 3.2], step: 0, box: [0, 21, -8, 5], both: 1, out: 1, chase: 1, lag: 5 },
    { id: 'airside', light: 1, air: 1, start: 7, on: 4, end: 12, damage: 42, stun: 25, push: [2.3, 3], step: 0, box: [-8, 38, -6, 0], chase: 1, lag: 6 },
    { id: 'airback', light: 1, air: 1, start: 8, on: 4, end: 14, damage: 54, stun: 28, push: [4.8, 3], step: 0, box: [-8, 33, 0, -2], lag: 7 },
    { id: 'airup', light: 1, air: 1, start: 5, on: 5, end: 11, damage: 34, stun: 30, push: [0.4, 4.8], step: 0, box: [0, 15, 10, 32], both: 1, chase: 1, lag: 5 },
    { id: 'airdown', light: 1, air: 1, start: 8, on: 8, end: 12, damage: 34, stun: 28, push: [0.4, 3.4], step: 0, box: [0, 8, -26, -10], both: 1, hop: 4.4, chase: 1, lag: 7 },
    // In the air: heavy
    { id: 'airheavy', air: 1, start: 10, on: 6, end: 17, damage: 70, stun: 30, push: [4, 3.4], step: 0, box: [0, 27, -10, 8], both: 1, out: 1, breaks: 1, lag: 10 },
    { id: 'airheavyside', air: 1, start: 12, on: 4, end: 19, damage: 86, stun: 34, push: [6.4, 1.6], step: 0, box: [-8, 43, -8, 4], breaks: 1, splat: 1, lag: 11 },
    { id: 'airheavyup', air: 1, start: 9, on: 6, end: 18, damage: 72, stun: 36, push: [0.3, 6.8], step: 0, box: [0, 18, 8, 46], both: 1, breaks: 1, chase: 1, lag: 10 },
    { id: 'airheavydown', air: 1, start: 13, on: 6, end: 20, damage: 86, stun: 46, push: [0.4, -7.6], step: 0, box: [0, 10, -34, 0], both: 1, breaks: 1, root: 1, bounce: 1, lag: 12 },
    // Everyone's big move (down, forward, heavy) and the throw
    { id: 'big', start: 15, on: 7, end: 22, damage: 135, stun: 40, push: [5.4, 5], step: 4.2, box: [-14, 38, -2, 10], breaks: 1 },
    { id: 'throw', start: 6, on: 2, end: 22, damage: 95, stun: 30, push: [4.2, 4.4], step: 1.4, box: [-10, 17, 3, -3], grabs: 1 },
  ];
  // Which way a throw goes: hold a direction as you grab.
  const THROWS = {
    back: { push: [-4.6, 4.4] }, up: { push: [0.3, 7.4], stun: 44 }, down: { push: [0.5, -6], stun: 48, bounce: 1 },
  };

  // What each fighter does differently.
  const CHANGES = {
    // The best leg sweep, and kicks that carry him along
    victor: {
      down: { box: [-8, 31, -2, 0], push: [0.5, 5] },
      airside: { damage: 46, box: [-8, 41, -6, 0] },
      heavydown: { box: [0, 36, -2, 0] },
      airheavydown: { damage: 98, box: [0, 14, -30, 0] },
    },
    // Light wings: hits less hard, but owns the air and has the longest blade
    evenfall: {
      side: { damage: 38, start: 7 },
      up: { push: [0.3, 5.8] },
      heavyside: { damage: 82, box: [-6, 60, 2, 2] },
      air: { on: 9 },
      airup: { push: [0.4, 5.2], box: [0, 18, 10, 34] },
      airdown: { hop: 5.4 },
      airheavyup: { push: [0.3, 7.2] },
      airheavydown: { start: 11 },
    },
    // The horn reaches high and throws higher. His claws are shorter, and hurt
    defeater: {
      side: { damage: 54, push: [3.4, 0], box: [-4, 42, 6, -4] },
      up: { box: [0, 14, 4, 42] },
      heavyup: { push: [0.3, 8.4], box: [0, 18, 8, 60] },
      heavydown: { start: 15, damage: 88, box: [0, 42, -2, 0] },
      airheavydown: { start: 14, damage: 104 },
    },
    // Long legs: the longest pokes, and a hook that drags them in
    narendra: {
      side: { damage: 36, box: [-4, 54, 4, 2] },
      up: { box: [0, 16, 2, 46] },
      down: { push: [-1.6, 3.8], box: [-8, 34, -2, 0] },
      heavyup: { box: [0, 16, 4, 66] },
      airside: { damage: 36, box: [-8, 46, -6, 4] },
      airup: { box: [0, 14, 6, 42] },
      airheavydown: { box: [0, 8, -42, 0] },
    },
    // Sword and shield: honest reach in front, a mean kick behind, and paws that dig on whoever is below
    wiggles: {
      light3: { push: [2, 0], box: [-6, 31, 4, 0] },
      side: { damage: 46, box: [-4, 50, 6, -4] },
      heavyside: { box: [-6, 55, 2, 4] },
      heavydown: { box: [0, 34, -2, 0] },
      airback: { damage: 60, push: [5.4, 3.2] },
      airdown: { on: 10, damage: 36 },
      airheavydown: { damage: 90, box: [0, 9, -40, 0] },
    },
    // All legs and tongue: the longest light on the ground, kicks that carry far, a short staff
    bogwick: {
      light1: { damage: 27 }, light2: { damage: 27 },
      side: { damage: 38, start: 9, end: 16, push: [2.2, 0], box: [-4, 58, 6, -2] },
      up: { push: [0.3, 5.7] },
      heavyside: { damage: 88, box: [-6, 58, 2, 2] },
      heavyup: { box: [0, 16, 8, 60] },
      airside: { damage: 44, box: [-8, 42, -6, 0] },
      airback: { damage: 56, box: [-8, 38, 0, -2] },
      airup: { box: [0, 14, 8, 40] },
      airdown: { hop: 6 },
      airheavydown: { damage: 82, box: [0, 11, -36, 0] },
    },
    // Quick little paws up close, and giant dreamed-up ones for everything heavy.
    // A giant paw hits where you see it (tribbles-art.js draws them), so change both together.
    tribbles: {
      light1: { start: 3, on: 3, end: 7, damage: 20, stun: 16, box: [-6, 44, 2, 0] }, light2: { start: 3, on: 3, end: 7, damage: 20, stun: 16, box: [-6, 44, 2, 0] },
      light3: { start: 6, damage: 44, box: [-6, 45, 0, 4] },
      side: { damage: 40, box: [-4, 58, 2, 2] },
      up: { box: [0, 14, 4, 30] },
      heavy: { start: 14, damage: 76, box: [-4, 38, -2, 22], push: [0.7, 6.8] },
      heavyside: { start: 17, damage: 87, box: [0, 60, 0, 6] },
      heavyup: { start: 13, damage: 76, box: [0, 9, 8, 54] },
      heavydown: { start: 14, damage: 68, both: 0, box: [-26, 36, -2, 0], flat: 20 },
      airback: { damage: 52, box: [-8, 44, -4, 0] },
      airdown: { hop: 5.4, box: [0, 12, -20, -8] },
      airheavy: { box: [0, 30, -12, 12] },
      airheavyside: { start: 14, damage: 79, box: [-4, 50, -4, 6] },
      airheavyup: { start: 11, damage: 66, box: [0, 9, 8, 50] },
      airheavydown: { start: 14, damage: 79, box: [0, 9, -42, 0] },
    },
    // Two iron fans: quick, wide, never far. The masks do the rest
    fox: {
      light1: { start: 3, damage: 24 }, light2: { start: 4, damage: 24 },
      light3: { damage: 42, both: 1, out: 1, box: [0, 26, 0, 4] },
      side: { damage: 38, start: 7, step: 3.6 },
      down: { box: [0, 26, -2, 0], both: 1, out: 1 },
      heavy: { box: [-8, 36, 0, 20] },
      heavyside: { damage: 88, step: 4.4 },
      air: { on: 10, box: [0, 25, -8, 5] },
      airside: { damage: 38 },
      airdown: { hop: 5.2 },
      airheavydown: { box: [0, 14, -30, 0] },
    },
    // A quill as long as a sword: slow and exact, best at the very tip
    crow: {
      light1: { start: 5, box: [-6, 38, 6, -4] }, light2: { start: 6, box: [-6, 40, 4, -8] },
      light3: { box: [-6, 44, 4, 0] },
      side: { damage: 46, start: 9, box: [-2, 60, 8, -8] },
      up: { box: [0, 14, 4, 40] },
      heavyside: { damage: 98, start: 16, box: [-4, 66, 6, 0] },
      heavyup: { box: [0, 15, 8, 60] },
      airside: { box: [-8, 48, -4, 0] },
      airup: { box: [0, 14, 8, 42] },
      airheavydown: { damage: 90, box: [0, 9, -46, 0] },
    },
  };

  const ID = Object.fromEntries(LIST.map((m, i) => (m ? [m.id, i] : ['none', 0])));
  const OF = Object.fromEntries(Object.entries(CHANGES).map(([kind, own]) => [kind, LIST.map((m) => m && Object.assign({}, m, own[m.id]))]));
  // The attack for each direction: none, side, up, down, back.
  const PICK = {
    light: [ID.light1, ID.side, ID.up, ID.down, ID.side],
    heavy: [ID.heavy, ID.heavyside, ID.heavyup, ID.heavydown, ID.heavyside],
    airlight: [ID.air, ID.airside, ID.airup, ID.airdown, ID.airback],
    airheavy: [ID.airheavy, ID.airheavyside, ID.airheavyup, ID.airheavydown, ID.airheavyside],
  };

  const api = { LIST, OF, ID, PICK, THROWS };
  if (typeof module !== 'undefined') module.exports = api; else root.Attacks = api;
})(typeof self !== 'undefined' ? self : this);
