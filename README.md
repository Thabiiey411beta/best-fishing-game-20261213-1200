# Golden Hour Angler

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Thabiiey411beta/best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Thabiiey411beta/best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

One dock, one rod, one cat, and the last light of the day. Charge a
cast into the shallows, midwater or the deep; watch the bobber; hook
the instant it plunges; then play the line tension while the fish
surges, thrashes and leaps. Every catch is weighed, priced and written
into the day's log, and the log's worth buys better tackle before the
sun goes down.

Entry for the make.fun competition
[best-fishing-game-20261213-1200](https://make.fun/bounty/best-fishing-game-20261213-1200).

## How to play

Open `game/index.html` in a desktop browser. No build step, no
network: PixiJS and GSAP are vendored under `game/vendor/`.

- **Hold** mouse or Space to charge the cast, **release** to throw.
  Farther water holds rarer fish.
- **Click** the instant the bobber plunges to hook. Fast hands earn a
  perfect-hook bonus.
- **Hold** to reel, **release** to ease off. Keep the tension in the
  green; the red eats your line, and a slack line lets the fish shake
  free.
- **S** opens the tackle shop (rod, line, lure, bait — three levels
  each), **M** mutes.

Ten catches swim here, from the honest Sunperch to the Gilded Arowana
the lake keeps as its one gold secret — plus the occasional old boot.
A day lasts 150 seconds of fishing light; the sun sinks and the dusk
deepens as it runs out, then the log is totalled and a new day begins
with your purse and tackle intact.

## Rendering and sound

All entities are preloaded PixiJS Sprites. The angler, cat, dock,
lantern, bobber and every fish are painted once at load into textures
(`game/src/textures.js`, Graphics baked via `generateTexture`); after
that the game only moves, tints, anchors and tweens sprites. GSAP
drives the cast arc, rod bend, squash-and-stretch, micro-shake,
particle bursts and floating score text, so every tap answers with
motion and light. Sound is pitched Web Audio synthesis — charge ticks
climb a pentatonic ladder, reel clicks rise with line tension, catches
land with a small fanfare — over a soft loop of lapping water. No
emojis anywhere in the UI.

## Layout

- `main.ts` — entry point; copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` with the kit's
  `buildDossier`.
- `vendor/makefun-game.ts` — the competition kit, copied unchanged.
- `game/` — the playable game as static files.
  - `game/src/game.js` — state machine: cast, wait, bite, fight,
    catch, shop, day cycle.
  - `game/src/scene.js` — dusk lake, dock, HUD, ambient life.
  - `game/src/textures.js` — every sprite texture, baked at load.
  - `game/src/species.js` — fish table, zones, shop upgrades.
  - `game/src/audio.js` — pitched Web Audio sound effects.
  - `game/src/rng.js` — seeded random source.
- `screenshots/` — real renders of the game's own code.
