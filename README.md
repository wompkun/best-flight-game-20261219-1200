# SELAT POST — 12 monsoon sorties, 9 volcanic island strips, 3 airframes, 18 refits, 24 feats, 3 storm fronts

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/wompkun/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/wompkun/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A monsoon air-post and medevac flight game across a volcanic equatorial strait.
You fly mail, medicine, exam papers and one goat between nine named island
strips — rice-terrace, volcano-flank, coral-atoll, rainforest-ridge,
floating-clinic and salt-pan runways — through three storm fronts that force
real divert-or-push calls.

## The season

- **12 sorties** with named cargo and the person waiting on it (Bu Ratna's
  schoolbooks, Suster Ani's cold box, Bidan Sari's newborn, Pak Haji Umar's
  lighthouse logs), each ending in a graded landing (S–D: sink rate, speed,
  centreline, heading, crosswind bonus).
- **3 airframes** with genuinely different handling: Kancil K-2 light scout,
  Badak B-7 heavy hauler, Elang E-3 fast medevac — cruise, stall, climb,
  turn, fuel burn and rough-strip tolerance all differ.
- **Fuel planner** before every sortie (route distance, burn, 30-minute
  reserve), **18 turnaround refits** (ash filter, tundra tyres, weather
  radar, medevac stretcher…), **24 feats**, **6-part damage** that changes
  how the aircraft flies, a **flight recorder** trace and season log in the
  debrief, bird strikes, volcanic ash wear, engine heat, stall behaviour,
  crosswind crab, and **Endless Monsoon** after the season.
- Chase camera and a real **cockpit** with seven lit gauges (airspeed,
  attitude, altitude, vertical speed, RPM, fuel, compass strip), HUD with
  altitude/speed/heading, strait chart, wind and damage readouts.
- Procedural WebAudio engine/wind/rain — no audio files, no network, fully
  offline static game. Progress saves in `localStorage`.

## Controls

| Input | Action |
|---|---|
| W/S or ↑/↓ | pitch (climb / descend) |
| A/D or ←/→ | bank & turn (nosewheel on ground) |
| Shift/E, Ctrl/Q | throttle up / down |
| F | flaps |
| G | landing gear |
| C | cockpit / chase camera |
| B or Space | brakes |
| P, M | pause, mute |
| Mouse drag / click | steer / menus |

## Run it

Serve the `game/` folder with any static file server and open `index.html`,
for example `npx serve game` or `python3 -m http.server -d game`. No build
step, no dependencies. Deterministic screenshot states: `?shot=1..4`.

Package the make.fun entry (Node 22): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
copies `game/` + `screenshots/` to `out/` and writes a deterministic
`out/dossier.json`. Tests: `node --test tests/flight.test.mjs`.

Built for the make.fun `best-flight-game-20261219-1200` competition.
License: MIT (see `LICENSE`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=jk303ka9&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
