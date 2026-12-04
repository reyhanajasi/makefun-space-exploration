# Starfall Survey

[![Make the best space exploration game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/reyhanajasi/makefun-space-exploration/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/reyhanajasi/makefun-space-exploration/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original 2D space exploration game, written from scratch in vanilla JavaScript — no libraries, no network requests, no downloads. Open `game/index.html` in a desktop browser and play.

## The mission

Five worlds. One small ship. A signal older than the chart itself, waiting on Auralis.

Pilot the survey ship **Starfall** across a 3200×2000 star map. Scan each world to learn what it holds, then land — slow and close — to bring its cargo aboard. Survey all four outer worlds and the vault of Auralis opens: bring home **the First Signal** to complete the mission.

## What makes a route a decision

- **Fuel is the budget.** Every burn costs fuel, and Beacon Station is the only pump in the sector. A long detour to the far side of the map means planning the way back.
- **Gravity has opinions.** Every planet tugs at the ship, and Helios — the star at the middle of the map — burns the hull of anyone who flies too close. The straight line is rarely the safe line.
- **Discoveries change the plan.** A scan reveals a world's resource, its value and a landing hint, and pays a survey bounty. Auralis stays sealed until the other four worlds are surveyed, so the map itself tells you where to go next.
- **Hazards drift.** Twenty-six asteroids wander the map; a strike costs hull and knocks the ship off course. Hull at zero ends the run, and so does drifting out of fuel with nowhere to dock.

## How to play

| Input | Does |
| --- | --- |
| `W` / `↑` | Main engine — thrust |
| `A` `D` / `←` `→` | Steer |
| `S` / `↓` | Retro burn — brake |
| Mouse (hold) | Steer and burn toward the cursor |
| `E` | Scan a world in range |
| `L` | Land when slow and close |
| Click a planet | Set it as the nav target |
| `P` | Pause · `M` | Mute · `R` | Restart · `Enter` | Launch |

The HUD shows fuel, hull, credits, survey progress and the mission clock; the minimap shows the whole sector; the log records every discovery. Landing all five worlds wins; running out of fuel adrift, or losing the hull, loses. Finishing under the 10-minute par earns a time bonus.

## Run it

```sh
# Play in the browser (no build step)
node serve.ts   # then open http://localhost:8080
# or open game/index.html directly — it plays from file:// too.
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.

## Layout

- `game/index.html` — the page; loads the scripts below in order.
- `game/src/config.js` — every tunable number and the five worlds.
- `game/src/rng.js` — seeded random numbers (mulberry32).
- `game/src/audio.js` — synthesized WebAudio sound effects, no audio files.
- `game/src/world.js` — the mission state, physics, scan/land/refuel, hazards, win and lose.
- `game/src/input.js` — keyboard and mouse input, screen actions.
- `game/src/render.js` — everything drawn: space, planets, ship, HUD, minimap, log, screens.
- `game/src/shots.js` — deterministic staged scenes behind `?shot=title|play|discovery|victory`.
- `game/src/main.js` — the game loop and wiring.
- `main.ts` — the hand-in program. `serve.ts` — a tiny local server. `vendor/makefun-game.ts` — the make.fun library, copied from the kit unchanged.

## Screenshots

Real renders of the game's own code, taken in headless Chromium from `game/index.html`:

1. `1-cover.jpg` — mid-flight near a world, HUD, log and minimap.
2. `2-title.jpg` — the title screen.
3. `3-discovery.jpg` — a scan landing in the log with the world's data card.
4. `4-victory.jpg` — mission complete, the First Signal aboard.

## License

MIT — see [LICENSE](LICENSE).
