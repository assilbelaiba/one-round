// THE LEVELS. All plain data. You stand near z = +max and look towards -z; y is up; units are metres.
//   boxes   [x, bottom y, z, width, height, depth]      glass   same shape, breaks when hit
//   movers  { p, s, axis, amp, period, phase }          rotors  { p, s, axis, speed }
//   rings   refill momentum                             portals pairs of { p, yaw }, yaw = the way it faces
//   enemies { type, p, passive, delay (seconds before the first shot), walk: [points] }
const S = Math.PI; // facing +z, towards the player
const R = -Math.PI / 2, L = Math.PI / 2; // facing +x, facing -x

export const LEVELS = [
  {
    name: 'Leave the barrel', hint: 'Click to fire. Then steer with the mouse. Black hoods shoot at you, the others at your body.', line: 'You were never the one holding the gun.',
    size: [22, 9, 38], spawn: [0, 0, 16], rounds: 3,
    boxes: [[-8, 0, 4, 3, 2.2, 3], [8, 0, -2, 3, 3.2, 5], [-8.5, 0, -10, 3, 4.5, 4], [7.5, 0, -14, 4, 1.4, 4], [0, 0, 7, 5, 0.8, 1]],
    enemies: [{ type: 'gun', p: [-3, 0, 1], passive: 1 }, { type: 'gun', p: [3.6, 0, -7], delay: 4 }, { type: 'hunter', p: [-2.6, 0, -14.5], delay: 0.9 }],
  },
  {
    name: 'Around', hint: 'Hold the mouse still and time crawls. Hold left click for full speed.', line: 'Walls are only a problem for people who fly straight.',
    size: [20, 8, 42], spawn: [0, 0, 18], rounds: 3,
    boxes: [[-3.5, 0, 9, 13, 5, 1], [3.5, 0, 0, 13, 5, 1], [-3.5, 0, -9, 13, 5, 1], [8.8, 0, -16, 2.4, 1.2, 2.4], [-8.5, 0, 13, 2, 1.2, 2]],
    enemies: [{ type: 'gun', p: [6.4, 0, 4.4], delay: 3 }, { type: 'hunter', p: [-5, 0, -4.4], delay: 0.6 }, { type: 'gun', p: [3.5, 0, -13.5], delay: 2 }, { type: 'hunter', p: [-4, 0, -17.5], delay: 0.8 }],
  },
  {
    name: 'What you left behind', hint: 'They shoot your body while you fly. Take out whoever aims first, or fly into their bullets to break them.', line: 'The body stays. The body is slow. Protect the body.',
    size: [28, 9, 36], spawn: [0, 0, 15], rounds: 3,
    boxes: [[-4.2, 0, 10.5, 3, 2.4, 0.8], [4.2, 0, 10.5, 3, 2.4, 0.8], [-9, 0, 0, 1.6, 9, 1.6], [9, 0, 0, 1.6, 9, 1.6], [0, 0, -4, 4, 1.1, 1.6], [-9, 0, -11, 1.6, 9, 1.6], [9, 0, -11, 1.6, 9, 1.6]],
    enemies: [{ type: 'gun', p: [0, 0, -7], delay: 0.7 }, { type: 'gun', p: [-6, 0, -2], delay: 2 }, { type: 'gun', p: [6.5, 0, -6], delay: 2.6 }, { type: 'gun', p: [-10.5, 0, -14], delay: 3.2 }, { type: 'hunter', p: [3, 0, -14.5], delay: 0.8 }],
  },
  {
    name: 'Office hours', hint: 'Glass costs you nothing.', line: 'Do not use the door. Doors are for bodies.',
    size: [30, 7, 38], spawn: [0, 0, 17], rounds: 3,
    boxes: [
      [-9.5, 0, 8, 11, 7, 0.4], [9.5, 0, 8, 11, 7, 0.4], [-9.5, 0, -4, 11, 7, 0.4], [9.5, 0, -4, 11, 7, 0.4],
      [-9, 0, 2, 3.6, 0.8, 1.6], [9, 0, 3, 3.6, 0.8, 1.6], [-8, 0, -11, 3.6, 0.8, 1.6], [8, 0, -12, 3.6, 0.8, 1.6], [0, 0, -15.5, 5, 0.8, 1.2],
    ],
    glass: [[0, 0, 8, 8, 4, 0.12], [-4, 0, 2, 0.12, 4, 11.4], [4, 0, 2, 0.12, 4, 11.4], [0, 0, -4, 8, 4, 0.12], [-4, 0, -10, 0.12, 4, 11.4], [4, 0, -10, 0.12, 4, 11.4]],
    enemies: [{ type: 'gun', p: [0, 0, 1], delay: 1.6 }, { type: 'gun', p: [-9, 0, 0], delay: 2.5 }, { type: 'hunter', p: [9, 0, 1], delay: 0.7 }, { type: 'hunter', p: [-8, 0, -13], delay: 0.7 }, { type: 'gun', p: [8, 0, -10], delay: 3 }, { type: 'gun', p: [0, 0, -13], delay: 3.4 }],
  },
  {
    name: 'Manners', hint: 'A shield blocks the front. Curve round and hit him from behind.', line: 'He was watching the front. Everyone watches the front.',
    size: [28, 9, 38], spawn: [0, 0, 16], rounds: 4,
    boxes: [[0, 0, 11, 4, 1, 0.8], [-10, 0, 2, 3, 9, 3], [10, 0, 2, 3, 9, 3], [0, 0, -5, 2, 9, 2], [-8, 0, -13, 5, 1.2, 1.2], [8, 0, -13, 5, 1.2, 1.2]],
    enemies: [{ type: 'shield', p: [0, 0, 2], delay: 2.4 }, { type: 'hunter', p: [-6, 0, -4], delay: 0.8 }, { type: 'shield', p: [6, 0, -7], delay: 3.6 }, { type: 'gun', p: [-7, 0, -15.5], delay: 3.6 }, { type: 'hunter', p: [7, 0, -15.5], delay: 0.8 }],
  },
  {
    name: 'Upstairs', hint: 'Black rings refill your momentum.', line: 'There is no up. There is only forward.',
    size: [22, 24, 26], spawn: [0, 0, 10.5], rounds: 4,
    boxes: [[-7, 5, -8, 8, 0.6, 10], [7, 9.5, -8, 8, 0.6, 10], [-7, 14, 2, 8, 0.6, 14], [-7.5, 0, -2, 2, 5, 2], [7.5, 0, -2, 2, 9.5, 2], [0, 0, -9, 3, 1.2, 3]],
    rings: [{ p: [3.4, 8, 3], pitch: 1.2 }, { p: [1.5, 15, -6], yaw: 1.2, pitch: 0.4 }],
    enemies: [{ type: 'gun', p: [0, 0, -6], delay: 1.6 }, { type: 'gun', p: [-6, 5.6, -5.5], delay: 3 }, { type: 'drone', p: [2, 7, -7], delay: 3, walk: [[2, 7, -7], [-1.5, 8.5, -7]] }, { type: 'hunter', p: [6, 10.1, -5.5], delay: 0.9 }, { type: 'drone', p: [3, 14, -1], delay: 4, walk: [[3, 14, -1], [3, 16, 3]] }, { type: 'hunter', p: [-6, 14.6, 0], delay: 0.9 }],
  },
  {
    name: 'Timing', hint: 'Black walls only move when time does. Hold {W} before you fire to let time run.', line: 'Patience is just very slow violence.',
    size: [18, 8, 48], spawn: [0, 0, 21], rounds: 4,
    boxes: [[-6.5, 0, 10, 5, 8, 1.2], [6.5, 0, 10, 5, 8, 1.2], [-6.5, 0, -1, 5, 8, 1.2], [6.5, 0, -1, 5, 8, 1.2], [-6.5, 0, -12, 5, 8, 1.2], [6.5, 0, -12, 5, 8, 1.2], [-5, 0, 16, 2.4, 1.4, 1], [5, 0, 16, 2.4, 1.4, 1]],
    movers: [{ p: [0, 0, 10], s: [4, 5.4, 0.7], axis: 'x', amp: 3.4, period: 3.2 }, { p: [0, 2.2, -1], s: [8, 3.4, 0.7], axis: 'y', amp: 2.2, period: 2.6, phase: 0.25 }, { p: [0, 0, -12], s: [4, 5.4, 0.7], axis: 'x', amp: 3.4, period: 2.2, phase: 0.5 }],
    enemies: [{ type: 'gun', p: [4, 0, 5], delay: 2 }, { type: 'gun', p: [-4.5, 0, 3], delay: 2 }, { type: 'hunter', p: [4.5, 0, -6], delay: 0.5 }, { type: 'shield', p: [-3, 0, -8], delay: 3 }, { type: 'gun', p: [-4, 0, -18], delay: 2 }, { type: 'hunter', p: [4, 0, -20], delay: 0.5 }],
  },
  {
    name: 'Handle with care', hint: 'Black barrels do the rest.', line: 'One of you. Eleven of them. Unfair, but they started it.',
    size: [32, 10, 40], spawn: [0, 0, 18], rounds: 3,
    boxes: [[0, 0, 13, 5, 1.3, 0.8], [-8, 0, 4, 1, 4, 7], [8, 0, 4, 1, 4, 7], [0, 0, -6, 9, 3, 1], [-11, 0, -8, 5, 2, 5], [11, 0, -8, 5, 2, 5]],
    barrels: [[-11.5, 0, 4], [11.5, 0, 3], [0, 0, -11], [3, 0, -12.5], [-11, 2, -8], [0, 0, 1.5]],
    enemies: [
      { type: 'gun', p: [-12.5, 0, 6], delay: 3 }, { type: 'gun', p: [-10.5, 0, 1.5], delay: 3 }, { type: 'gun', p: [12.5, 0, 5], delay: 3 }, { type: 'gun', p: [10.6, 0, 0.6], delay: 3 },
      { type: 'gun', p: [-1.8, 0, -0.4], delay: 1.8 }, { type: 'gun', p: [2, 0, 0], delay: 2.5 }, { type: 'gun', p: [-2.5, 0, -11.5], delay: 3 }, { type: 'gun', p: [1.5, 0, -14], delay: 3 }, { type: 'hunter', p: [5.5, 0, -13], delay: 0.9 },
      { type: 'hunter', p: [-12.4, 2, -9], delay: 0.7 }, { type: 'hunter', p: [11, 2, -8], delay: 1 },
    ],
  },
  {
    name: 'Incoming', hint: 'The hoods now fire twice in a row. Turn towards the red ! and break both bullets head-on.', line: 'Now they are aiming at the right one.',
    size: [28, 9, 42], spawn: [0, 0, 18], rounds: 4,
    boxes: [[-5, 0, 12, 4, 1.4, 1], [5, 0, 12, 4, 1.4, 1], [-7, 0, 3, 2, 9, 2], [7, 0, 0, 2, 9, 2], [-2, 0, -8, 2, 9, 2], [9, 0, -14, 4, 1.2, 1.2], [-10, 0, -14, 4, 1.2, 1.2]],
    enemies: [{ type: 'gun', p: [2, 0, 4], delay: 2.4 }, { type: 'hunter', p: [-5, 0, -5], delay: 0.5 }, { type: 'gun', p: [10, 0, -5], delay: 3.4 }, { type: 'hunter', p: [5, 0, -12], delay: 0.9 }, { type: 'gun', p: [-9, 0, -16], delay: 4 }, { type: 'hunter', p: [0, 0, -18], delay: 1.3 }],
  },
  {
    name: 'Say it twice', hint: 'Armour takes two hits. Fly through, turn round, hit him again.', line: 'The first time is a question.',
    size: [30, 10, 34], spawn: [0, 0, 14.5], rounds: 4,
    boxes: [[-3.2, 0, 10, 2.6, 2.4, 0.8], [3.2, 0, 10, 2.6, 2.4, 0.8], [-8, 0, 0, 2, 10, 2], [8, 0, 0, 2, 10, 2], [0, 0, -9, 2, 10, 2]],
    rings: [{ p: [0, 2.4, -13.5], yaw: L }],
    enemies: [{ type: 'armor', p: [0, 0, 0], delay: 1.8 }, { type: 'hunter', p: [-10, 0, -6], delay: 0.5 }, { type: 'armor', p: [-5, 0, -10], delay: 3.4 }, { type: 'hunter', p: [10, 0, -6], delay: 0.9 }, { type: 'armor', p: [6, 0, -11], delay: 4.4 }],
  },
  {
    name: 'They learn', hint: 'Some jump aside when you come straight at them. Some come straight at you.', line: 'Good. It was getting boring.',
    size: [30, 9, 42], spawn: [0, 0, 17], rounds: 4,
    boxes: [[-6, 0, 11, 4, 1.4, 1], [6, 0, 11, 4, 1.4, 1], [-9, 0, 0, 5, 3, 1], [9, 0, 0, 5, 3, 1], [0, 0, -6, 3, 9, 3], [-10, 0, -12, 1, 4, 6], [10, 0, -12, 1, 4, 6]],
    enemies: [{ type: 'dodger', p: [0, 0, 2], delay: 1.8 }, { type: 'runner', p: [-10, 0, -5] }, { type: 'runner', p: [11, 0, -9] }, { type: 'dodger', p: [6, 0, -7], delay: 3 }, { type: 'dodger', p: [-5, 0, -12], delay: 3.6 }, { type: 'runner', p: [0, 0, -18] }, { type: 'hunter', p: [5, 0, -16], delay: 1 }, { type: 'hunter', p: [-9, 0, -18], delay: 0.6 }],
  },
  {
    name: 'Elsewhere', hint: 'Fly into a black gate and you come out of its twin.', line: 'You are already there.',
    size: [34, 10, 36], spawn: [-8.5, 0, 15], rounds: 4,
    boxes: [[0, 0, 0, 1, 10, 36], [-8.5, 0, -3, 7, 1, 1], [8.5, 0, 3, 16, 10, 1], [-13, 0, 5, 3, 1.4, 1], [12, 0, 11, 3, 1.2, 3], [5, 0, -9, 2, 10, 2], [12, 0, -9, 2, 10, 2]],
    portals: [
      [{ p: [-8.5, 2.3, -17.95], yaw: S }, { p: [16.95, 2, 10.5], yaw: L }],
      [{ p: [0.55, 2, 14], yaw: R }, { p: [8.5, 2, -17.95], yaw: S }],
    ],
    enemies: [{ type: 'gun', p: [-8.5, 0, 2], delay: 2 }, { type: 'hunter', p: [-12, 0, -9], delay: 0.5 }, { type: 'gun', p: [8, 0, 9], delay: 2 }, { type: 'gun', p: [3.5, 0, 12.6], delay: 2 }, { type: 'shield', p: [8.5, 0, -6.5], delay: 2 }, { type: 'hunter', p: [14, 0, -2], delay: 0.6 }, { type: 'gun', p: [3, 0, -1], delay: 2 }],
  },
  {
    name: 'One round', hint: 'Everything you know. One of you.', line: 'There is one round in the chamber. It is you. It was always you.',
    size: [34, 13, 52], spawn: [0, 0, 23], rounds: 5,
    boxes: [
      [-3.4, 0, 18.5, 2.6, 2.4, 0.8], [3.4, 0, 18.5, 2.6, 2.4, 0.8], [-12, 0, 11, 10, 13, 1], [12, 0, 11, 10, 13, 1],
      [-13, 0, 2, 6, 3, 6], [13, 0, 2, 6, 3, 6], [-10.5, 0, -8, 13, 13, 1], [10.5, 0, -8, 13, 13, 1], [-12, 0, -18, 5, 4, 5], [12, 0, -18, 5, 4, 5], [0, 0, -23, 6, 1.6, 2],
    ],
    rotors: [{ p: [0, 3, 11], s: [13, 1, 0.5], axis: 'z', speed: 1.3 }, { p: [0, 4, -8], s: [0.7, 8, 7.4], axis: 'y', speed: 1 }],
    glass: [[-8.5, 0, -18, 0.12, 5, 8], [8.5, 0, -18, 0.12, 5, 8]],
    barrels: [[-13, 3, 3], [13, 0, -14]], rings: [{ p: [0, 5.5, 2] }, { p: [0, 3, -13] }],
    enemies: [
      { type: 'gun', p: [0, 0, 4], delay: 2.2 }, { type: 'shield', p: [-6, 0, 0], delay: 4 }, { type: 'gun', p: [-12, 3, 0.8], delay: 3 }, { type: 'dodger', p: [7, 0, -2], delay: 3.4 }, { type: 'hunter', p: [13, 3, 2], delay: 0.8 }, { type: 'drone', p: [0, 6, -1], delay: 3.4, walk: [[-4, 6, -1], [4, 7, -1]] },
      { type: 'armor', p: [0, 0, -16], delay: 3 }, { type: 'hunter', p: [-12, 4, -18], delay: 0.6 }, { type: 'hunter', p: [12, 4, -18], delay: 1.2 }, { type: 'gun', p: [14, 0, -12], delay: 3 }, { type: 'drone', p: [0, 6, -20], delay: 3 }, { type: 'gun', p: [-4, 0, -21], delay: 4 },
    ],
  },
];

LEVELS.forEach((l, i) => { l.tier = i / (LEVELS.length - 1); }); // how hard they shoot: see ramp() in sim.js

const pillars = [[-8, 0, 8, 2, 7, 2], [8, 0, 8, 2, 7, 2], [-8, 0, -8, 2, 7, 2], [8, 0, -8, 2, 7, 2], [0, 0, 0, 3, 11, 3]];
export const ENDLESS = {
  name: 'Endless', endless: true, hint: 'Every kill refills your momentum, so one flight can last for ever.', line: '',
  size: [40, 11, 40], spawn: [0, 0, 16.5], rounds: 5,
  boxes: [...pillars, [-3, 0, 12.6, 2.4, 1.5, 0.8], [3, 0, 12.6, 2.4, 1.5, 0.8], [-16, 0, -4, 5, 3, 8], [16, 0, -4, 5, 3, 8], [0, 0, -16, 9, 2, 4], [-15, 0, 9, 4, 1.2, 1.2], [15, 0, 9, 4, 1.2, 1.2]],
  rings: [{ p: [-14, 6, -16], yaw: 0.8 }, { p: [14, 6, -16], yaw: -0.8 }, { p: [0, 7, 7] }],
  ground: [[-4, 0, -4], [4, 0, -5], [-12, 0, 2], [12, 0, 2], [-16, 3, -4], [16, 3, -4], [-10, 0, -13], [10, 0, -13], [0, 2, -16], [-3, 2, -16], [3, 2, -16], [-17, 0, -15], [17, 0, -15], [-12, 0, -17], [12, 0, -17], [0, 0, -10], [-17, 0, 4], [17, 0, 4], [5, 0, 3], [-5, 0, 3]],
  air: [[-6, 6, 0], [6, 6, 0], [0, 7, -9], [-13, 6, -11], [13, 6, -11], [-14, 5, 5], [14, 5, 5]],
};
