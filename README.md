[![Make the best physics sandbox game](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?ref=brisk-lark-63-4025)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/3840633835/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?ref=brisk-lark-63-4025)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/3840633835/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?ref=brisk-lark-63-4025)

# Beamworks — a physics sandbox game

Build with beams, planks, balls, crates, wheels and ropes in a 2D yard
with real physics, then break what you built. Everything runs offline in
a desktop browser from static files: no build step, no network request,
no library.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any
static server). Pick a tool and build with the mouse:

- **Drag** — grab parts and throw them (keys 1–0 switch tools)
- **Beam / Plank** — drag to lay a wooden beam or a rigid plank
- **Ball / Crate / Wheel** — click to drop one
- **Rope** — drag between two points to hang a rope
- **Pin** — nail a part in place; **Bomb** — blast it; **Erase** — remove it

Sliders set gravity and wind. Space pauses, C clears, T runs the bridge
test, R resets the challenge, M mutes.

## Challenges

- **Free Play** — build anything.
- **Bridge the Gap** — span the chasm with a bridge that holds, then
  press TEST and roll the ball to the flag.
- **Reach the Flag** — stack parts high enough to touch the flag.
- **Knock It Down** — topple the castle with 3 bombs.

## How it works

A Verlet engine (`game/src/physics.js`): particles, distance constraints
that can snap under load, ropes that only pull, and collisions against
terrain, parts and beams. The world (`world.js`) builds parts and runs
the challenges; the renderer (`render.js`) draws wood, metal, rope and
debris; sounds are synthesized in WebAudio (`audio.js`) — no audio files.

## Screenshots

`screenshots/` holds four renders of the game's own code: a truss bridge
with the test ball mid-crossing, a tower mid-collapse, a beam car
mid-flight off the ramp, and a crane jib mid-build. Each is staged by
`game/src/shots.js` (`?shot=1..4`) and played forward from a fixed seed.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
vendored `vendor/makefun-game.ts`. Run it locally with
`MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see LICENSE.
