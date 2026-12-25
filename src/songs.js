// THE SONGS. One per level, all played by the small synth in audio.js.
//   step   seconds per step (smaller = faster)      root   lowest note in Hz (41.2 = E, 36.7 = D, 49 = G, 55 = A)
//   bass / lead   one token per step: a number is a note (semitones above the root), "." is silence
//   kick / clap / hat   "x" hits, "." rests          fill   replaces the bass in every 4th bar
//   move   how many semitones the whole bar shifts, bar after bar      oct   how high the lead sits
// Patterns may have any length: 12 steps make a waltz, 16 the usual four-to-the-floor.
export const SONGS = {
  menu: { step: 0.115, root: 41.2, bass: '0 0 . 0 . 3 . 0 0 . 0 . -2 . 5 3', kick: 'x...x...x...x...', hat: '..x...x...x...x.', clap: '....x.......x...' },

  // first steps: plain, steady, three notes for three enemies
  'Leave the barrel': { step: 0.122, root: 41.2, bass: '0 . 0 . 0 . 0 . 3 . 3 . -2 . -2 .', fill: '0 . 0 . 3 . 5 . 7 . 5 . 3 . -2 .', kick: 'x...x...x...x...', hat: '..x...x...x...x.', clap: '....x.......x...', lead: '. . . . 7 . . . 10 . . . 12 . . .', oct: 4 },
  // rolls round and round like the corridor
  'Around': { step: 0.112, root: 43.65, bass: '0 . 0 7 . 0 3 . 0 . 0 7 . 5 3 .', fill: '0 . 0 7 . 0 3 . -4 . -4 3 . -2 5 .', kick: 'x...x...x...x...', hat: '..x...x...x...xx', clap: '....x.......x...', lead: '0 3 7 12 7 3 0 3 7 12 7 3 0 3 7 10', oct: 8, soft: 1 },
  // a heartbeat: your body is still standing there
  'What you left behind': { step: 0.135, root: 36.7, bass: '0 . . 0 . . . . 0 . . 0 . . 1 .', fill: '-4 . . -4 . . . . -2 . . -2 . . 1 .', kick: 'x..x....x..x....', hat: '......x.......x.', clap: '............x...', lead: '12 . . . . . 8 . . . 7 . . . . .', oct: 4, wave: 'triangle' },
  // typewriters and strip lights
  'Office hours': { step: 0.108, root: 49, bass: '0 . 0 0 . . 0 . 0 . 0 0 . . -2 .', fill: '0 . 0 0 . . 3 . 5 . 5 5 . . 3 .', kick: 'x...x...x...x...', hat: 'xxx.xxx.xxx.xxxx', clap: '....x..x....x...', lead: '12 . 12 . . 15 . . 12 . 10 . . 7 . .', oct: 8 },
  // a waltz, because he is so polite
  'Manners': { step: 0.128, root: 41.2, bass: '0 . . 7 . 7 . . 7 . 7 .', fill: '-4 . . 3 . 3 . . -2 . 5 .', kick: 'x.....x.....', hat: '...x.x...x.x', clap: '......x.....', lead: '12 . . . 15 . 14 . . . 11 .', oct: 4, move: [0, 0, 5, 0] },
  // every bar climbs one floor
  'Upstairs': { step: 0.116, root: 36.7, bass: '0 . 0 2 . 3 . 5 . 5 7 . 8 . 10 .', fill: '12 . 10 . 8 . 7 . 5 . 3 . 2 . 0 .', kick: 'x...x...x...x...', hat: '..x...x...x...x.', clap: '....x.......x..x', lead: '0 . 3 . 7 . 10 . 12 . 15 . 19 . 22 .', oct: 4, soft: 1, move: [0, 2, 3, 5] },
  // tick, tock, wait for it
  'Timing': { step: 0.125, root: 46.25, bass: '0 . . . . 0 . 0 . . . . 3 . 0 .', fill: '0 . . . . 0 . 0 . . . . 6 . 5 .', kick: 'x.......x.x.....', hat: 'x.x.x.x.x.x.x.x.', clap: '....x.......x...', lead: '19 . . . 12 . . . 19 . . . 12 . . .', oct: 8, wave: 'triangle' },
  // tiptoes, then the floor drops
  'Handle with care': { step: 0.118, root: 38.9, bass: '0 . . 0 . . 1 . . . 0 . . . . .', fill: '0 0 0 0 1 1 1 1 3 3 3 3 6 6 6 6', kick: 'x..x..x...x.....', hat: '..x..x..x..x..x.', clap: '........x.......', lead: '. . 13 . . . 12 . . . . . 6 . 7 .', oct: 4 },
  // a siren over the fastest drums so far
  'Incoming': { step: 0.102, root: 41.2, bass: '0 0 . 0 0 . 0 0 . 0 0 . 1 . 1 .', fill: '0 0 . 0 0 . 3 3 . 3 3 . 6 . 5 .', kick: 'x...x...x...x.x.', hat: '..x...x...x...x.', clap: '....x.......x...', lead: '12 . . 12 . . 12 . 6 . . 6 . . 6 .', oct: 8 },
  // every phrase comes back a second time
  'Say it twice': { step: 0.12, root: 36.7, bass: '0 . 3 0 0 . 3 0 -2 . 1 -2 -2 . 1 -2', fill: '5 . 8 5 5 . 8 5 3 . 6 3 3 . 6 3', kick: 'x...x...x...x...', hat: '..xx..x...xx..x.', clap: '....x.......x...', lead: '12 . 10 7 . . . . 12 . 10 7 . . . .', oct: 4 },
  // the pattern shifts by one step every bar: it is adapting to you
  'They learn': { step: 0.107, root: 49, bass: '0 . 0 . 3 . 0 0 . 0 . 6 . 5 . 0', kick: 'x...x...x...x...', hat: '..x...x..xx...x.', clap: '....x.......x...', lead: '7 . . 10 . . 12 . . 10 . . 7 . 6 .', oct: 4, turn: 1 },
  // keeps jumping to another key and back, like you through the gates
  'Elsewhere': { step: 0.119, root: 41.2, bass: '0 . 0 . . 1 . 0 . 0 . . 4 . 1 .', kick: 'x...x...x...x...', hat: '..x...x...x...x.', clap: '....x.....x.....', lead: '12 . . 13 . . 16 . . 13 . . 12 . . 7', oct: 8, wave: 'triangle', move: [0, 6, 0, 6], soft: 1 },
  // the menu theme again, faster and with everything switched on
  'One round': { step: 0.1, root: 41.2, bass: '0 0 . 0 . 3 . 0 0 . 0 . -2 . 5 3', fill: '0 0 0 0 3 3 3 3 5 5 5 5 7 7 10 12', kick: 'x...x...x...x...', hat: '..x...x...x...xx', clap: '....x.......x..x', lead: '12 . 15 . 12 . 19 . 17 . 15 . 10 . 12 .', oct: 4, move: [0, 0, -4, -2] },
  // long chords underneath, so it can run for ever
  'Endless': { step: 0.11, root: 41.2, bass: '0 . 0 0 . 0 . 0 0 . 0 0 . 3 . -2', kick: 'x...x...x...x...', hat: '..x...x...x...x.', clap: '....x.......x...', lead: '0 . 7 . 12 . 7 . 15 . 12 . 7 . 3 .', oct: 8, soft: 1, move: [0, 0, 3, 3, -4, -4, -2, 5] },
};
