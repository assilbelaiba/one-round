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
  // --- Act 2
  // two notes that only fit together once the door opens
  'Locked': { step: 0.12, root: 43.65, bass: '0 . . 0 . . 0 . 3 . . 3 . . 2 .', fill: '0 . . 0 . . 0 . 7 . . 7 . . 9 .', kick: 'x..x..x.x..x..x.', hat: '..x...x...x...x.', clap: '....x.......x...', lead: '14 . . . 10 . . . 14 . . . 9 . 10 .', oct: 4 },
  // walking fast with something heavy
  'Hand luggage': { step: 0.106, root: 38.9, bass: '0 . 12 . 0 . 12 . 1 . 13 . 0 . 12 .', fill: '3 . 15 . 3 . 15 . 1 . 13 . 1 . 13 .', kick: 'x...x...x...x...', hat: '.x.x.x.x.x.x.xxx', clap: '....x..x....x..x', lead: '. . 7 . . . 8 . . . 7 . . . 3 .', oct: 8 },
  // laser grid: thin, high, exact
  'Red tape': { step: 0.104, root: 46.25, bass: '0 . . 0 . . . . 0 . . 0 . 1 . .', fill: '0 . . 0 . . . . 5 . . 4 . 1 . .', kick: 'x.....x.x.....x.', hat: 'xxxxxxxxxxxxxxxx', clap: '........x.......', lead: '24 . 12 . 24 . 12 . 25 . 13 . 24 . 12 .', oct: 8, wave: 'triangle' },
  // a march for the boss's boss
  'Management': { step: 0.124, root: 36.7, bass: '0 . 0 0 . . -5 . 0 . 0 0 . . -4 .', fill: '3 . 3 3 . . 1 . 0 . 0 0 . . -1 .', kick: 'x.x.x...x.x.x...', hat: '....x.......x...', clap: '..x...x...x...x.', lead: '12 . . 12 11 . 12 . . . 15 . 14 . 11 .', oct: 4 },
  // BOSS: slow giant steps with a whole choir of saws
  'The Colossus': { step: 0.128, root: 32.7, bass: '0 . 0 . . . 0 0 . . 0 . 1 . -1 .', fill: '6 . 6 . . . 6 6 . . 5 . 3 . 1 .', kick: 'x.....x.x.....x.', hat: '..x...x...x...xx', clap: '....x.......x...', lead: '12 . . . . . 13 . 12 . . . 7 . 6 .', oct: 4, move: [0, 0, 3, 1] },
  // --- Act 3
  // every phrase is played, then played backwards
  'Bank shot': { step: 0.108, root: 49, bass: '0 . 3 . 7 . 10 . 10 . 7 . 3 . 0 .', fill: '12 . 10 . 7 . 3 . 3 . 7 . 10 . 12 .', kick: 'x...x...x...x...', hat: '..x...x...x...x.', clap: '....x.......x...', lead: '0 7 12 19 . . . . 19 12 7 0 . . . .', oct: 8, soft: 1 },
  // each note splits into two
  'Two for one': { step: 0.111, root: 41.2, bass: '0 . . . 0 0 . . 3 . . . 3 3 . .', fill: '5 . . . 5 5 . . -2 . . . -2 -2 . .', kick: 'x...x...x...x...', hat: '..xx..xx..xx..xx', clap: '....x.......x.x.', lead: '12 . . . 12 15 . . 10 . . . 10 14 . .', oct: 4 },
  // wheels on rails: da-dum, da-dum
  'Rush hour': { step: 0.098, root: 43.65, bass: '0 0 . . 0 0 . . 0 0 . . 5 5 . .', fill: '0 0 . . 3 3 . . 5 5 . . 7 7 . .', kick: 'xx..xx..xx..xx..', hat: '..x...x...x...x.', clap: '........x.......', lead: '. . . . 19 . . . . . . . 17 . 15 .', oct: 4 },
  // BOSS: a snake charmer who has lost control
  'The Queue': { step: 0.101, root: 38.9, bass: '0 . 0 1 . 0 . 0 1 . 4 . 1 . 0 .', fill: '0 1 4 5 7 5 4 1 0 1 4 5 7 8 10 12', kick: 'x...x...x...x.x.', hat: 'x.xxx.xxx.xxx.xx', clap: '....x.......x...', lead: '12 13 16 . 13 . 12 . 19 . 17 16 13 . 12 .', oct: 8, move: [0, 0, 5, 1] },
  // --- Act 4
  // everything slides down
  'Heavy': { step: 0.132, root: 34.65, bass: '0 . . -1 . . -2 . . -3 . . -4 . . .', fill: '-4 . . -3 . . -2 . . -1 . . 0 . . .', kick: 'x.....x.....x...', hat: '...x.....x.....x', clap: '........x.......', lead: '19 . . 18 . . 17 . . 16 . . 15 . . .', oct: 4, wave: 'triangle', soft: 1 },
  // almost nothing, very close to your ear
  'Lights out': { step: 0.126, root: 36.7, bass: '0 . . . . . 0 . . . . . 1 . . .', fill: '0 . . . . . 0 . . . 6 . . . 5 .', kick: 'x.........x.....', hat: '....x..x....x..x', clap: '............x...', lead: '. . . 18 . . . . . . 13 . . . . .', oct: 8, wave: 'triangle' },
  // left hand and right hand play the same thing
  'Reflection': { step: 0.114, root: 41.2, bass: '0 . 5 . 7 . 5 . 0 . 5 . 7 . 5 .', fill: '3 . 8 . 10 . 8 . 3 . 8 . 10 . 8 .', kick: 'x...x...x...x...', hat: '..x...x...x...x.', clap: '....x.......x...', lead: '. 0 . 5 . 7 . 5 . 12 . 17 . 19 . 17', oct: 8, soft: 1, move: [0, -2, 0, -4] },
  // BOSS: a duel, call and answer
  'The Other One': { step: 0.095, root: 43.65, bass: '0 0 . 0 . 0 0 . 6 6 . 6 . 6 6 .', fill: '0 0 0 . 6 6 6 . 0 0 6 6 0 6 0 6', kick: 'x.x...x.x.x...x.', hat: '..x...x...x...x.', clap: '....x.......x..x', lead: '12 . 15 . 12 . . . 18 . 21 . 18 . . .', oct: 4, move: [0, 0, 1, 1] },
  // --- Act 5
  // one step shorter than you expect: there is no time
  'Short fuse': { step: 0.099, root: 46.25, bass: '0 . 0 0 . 0 0 . 0 0 . 0 1 .', fill: '3 . 3 3 . 3 3 . 5 5 . 5 6 .', kick: 'x..x..x..x..x.', hat: 'x.x.x.x.x.x.xx', clap: '......x......x', lead: '12 . . 12 . . 13 . . 13 . . 15 .', oct: 8 },
  // long, long notes, and then a crack
  'Long distance': { step: 0.13, root: 36.7, bass: '0 . . . 0 . . . 0 . . . -5 . . .', fill: '-4 . . . -4 . . . -2 . . . 1 . . .', kick: 'x.......x.......', hat: 'x...x...x...x...', clap: '..............x.', lead: '24 . . . . . . . . . . . 22 . 19 .', oct: 4, wave: 'triangle', move: [0, 0, -4, -2] },
  // pieces of every other song at once
  'Everything at once': { step: 0.097, root: 41.2, bass: '0 0 . 3 . 0 5 . 0 7 . 3 . -2 1 .', fill: '0 1 3 5 6 7 8 10 12 10 8 7 6 5 3 1', kick: 'x...x..xx...x.x.', hat: 'x.xxx.x.x.xxx.x.', clap: '....x.......x.xx', lead: '12 . 7 19 . 15 . 12 . 18 . 13 . 10 . 7', oct: 8, move: [0, 3, -4, 1], turn: 1 },
  // BOSS: the first level's song, all grown up
  'Back in the barrel': { step: 0.094, root: 32.7, bass: '0 0 0 . 0 0 0 . 3 3 3 . -2 -2 -2 .', fill: '0 0 3 3 5 5 7 7 10 10 7 7 5 5 3 3', kick: 'x...x...x...x.xx', hat: '..x...x...x...xx', clap: '....x.......x..x', lead: '12 . . . 19 . . . 22 . . . 24 . 22 19', oct: 4, move: [0, 0, -4, -2] },
  // long chords underneath, so it can run for ever
  'Endless': { step: 0.11, root: 41.2, bass: '0 . 0 0 . 0 . 0 0 . 0 0 . 3 . -2', kick: 'x...x...x...x...', hat: '..x...x...x...x.', clap: '....x.......x...', lead: '0 . 7 . 12 . 7 . 15 . 12 . 7 . 3 .', oct: 8, soft: 1, move: [0, 0, 3, 3, -4, -4, -2, 5] },
};
