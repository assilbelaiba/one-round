# One Round

A 3D shooter for the browser. You fire once, and from then on **you are the bullet**: steer through every enemy in the room while time slows down whenever you hold still.

![A perfect hit: the word PERFECT is cut in two and the enemy's bullet flies back along a green path](docs/perfect.png)

30 levels in five acts, four bosses, up to 3 stars per level, an endless mode with an online leaderboard, a different song for every level, and no image or sound files: everything is drawn and synthesised by code.

## Controls

| Control | Before you fire | As the bullet |
|---|---|---|
| Mouse | Look | Steer |
| Left click or Space | Fire | Hold click: full speed |
| Hold W (Z on AZERTY) | Let time run | Full speed |
| R / Esc | Restart / pause | Restart / pause |

On a phone or tablet, upright or sideways:

| Touch | Before you fire | As the bullet |
|---|---|---|
| Drag anywhere | Look | Steer |
| Big button | Fire | Hold: full speed |
| Hold Wait | Let time run | |

- **Stars:** one round clears a level for 3, two rounds for 2, more for 1.
- **Walls:** a black arrow means you will skip off, a red cross means you will break.
- **Who shoots at what:** black hoods shoot at you, everyone else at the body you left behind. A bullet keeps flying after its shooter dies.
- **Incoming bullets:** a red `!` shows where one comes from. Face it to break it. If it slips past you closer than 1.6 metres, it bursts and costs almost as much momentum as a kill gives back.
- **Headshots:** fly through a head and you get 60% of your momentum back, where a normal kill gives 42%. Hoods, snipers, dodgers and armour wear something on their head: the first head hit only breaks that, the second is the headshot.
- **Perfect:** face a hood's bullet squarely, within about 6 degrees, and it flies back at him. Its sight turns green when you are lined up.

## The five acts

The first level of every act is open from the start. Inside an act, each level opens the next.

| Act | Levels | What is new | Boss |
|---|---|---|---|
| The barrel | 1–13 | Flying, shields, armour, hoods, portals | |
| Machines | 14–18 | Doors and switches, bombers, red beams, wardens | The Colossus: a giant who swings, stomps and burns until you break the part that does it |
| Moving parts | 19–22 | Chrome walls, enemies that split in two, trains | The Queue: a snake with one soft spot, its tail |
| Strange physics | 23–26 | Black suns, a room that goes dark when you fire, your reflection | The Other One: another bullet that wants your body |
| The end of the line | 27–30 | Fuses that light again, snipers in a whiteout, everything together | Back in the barrel: a gun the size of a house, five phases, one bullet |

![The Colossus, a black giant with red crystals on his shoulders and knees](docs/colossus.jpg)

## Run it yourself

You need [Node.js](https://nodejs.org) 24 or newer.

```
npm install
npm run build
npm run serve
```

Then open http://localhost:4173. The build is one file, `dist/index.html`, which also opens with a double click.

## How it fits together

| Part | Files |
|---|---|
| The rules: who lives and who dies | `src/sim.js`, with exact maths in `src/maths.js` and `src/vec.js` |
| How the four bosses move, shoot and break | `src/boss.js` |
| Rooms, walls and enemies, as plain data | `src/levels.js` |
| Time control, input and menus | `src/main.js`, with fingers in `src/touch.js` |
| The picture (three.js) | `src/view.js`, `world.js`, `actors.js`, `fx.js`, `post.js` |
| Sound and one song per level | `src/audio.js`, `src/songs.js` |
| The leaderboard server | `server/scores.js`, with the database table in `supabase/migrations` |

The rules know nothing about graphics, and the same inputs always give the same result. That one decision makes three things possible: exact replays, a bot that proves every level can be won with one bullet, and a leaderboard that can check scores.

## The leaderboard

The browser never sends a score. It sends the **recording** of your endless run: the random seed and every mouse movement. The server plays the recording again with the same rules and saves the score it reaches itself.

```
browser  --recording-->  server function  --plays it again-->  database
browser  <---top 20----  server function  <------top 20------  database
```

This stops invented scores. It does not stop somebody from writing a bot that plays well.

To try it on your own PC, run `npm run scores` next to `npm run serve` and open http://localhost:4173/?scores=http://localhost:4174

## Tests

- `npm test` checks every level, the rules and the leaderboard, including attempts to cheat.
- `npm run solve` lets the bot search again for a one-bullet solution to each level. Run it after changing the rules or a level.

Every push to `main` runs the tests, and the game only goes online when they pass.

## Credits

Made with [three.js](https://threejs.org) (MIT) and the [Archivo](https://github.com/Omnibus-Type/Archivo) typeface (SIL Open Font License); see `licenses/`. The look and the idea of time moving with you are inspired by SUPERHOT. This is a fan-made project with no connection to it.
