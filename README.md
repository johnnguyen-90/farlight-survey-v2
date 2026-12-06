# FARLIGHT SURVEY — Chart the Vess Cluster

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/johnnguyen-90/farlight-survey-v2/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/johnnguyen-90/farlight-survey-v2/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Pilot the survey ship **Farlight** and chart all **12 sites of the Vess Cluster**
around Kestrel Station and the star Vess Prime — ocean, jungle, desert, ice and
lava worlds, a gas giant, a ringed world, a barren rock, a derelict station,
ancient ruins, a comet and a void anomaly. Every site is procedurally placed
per seed and drawn differently, readable in a single frame.

**Polish pass (v2):** an objective line under the HUD always names the next
step ("HOLD [E] TO SCAN …", "COURSE SET — LYRA · 222", a fuel warning when
the tanks run low); finishing a scan or survey pays off visually with a
burst ring and the gains floating off the site (`+92 DATA`, `+30¢ salvage`);
the ship wears a soft halo so it reads at a glance; and when the objective
is off-screen, a gold arrow on the screen edge points the way with its range.

**Mechanic pass (v3):** a **survey streak** — every survey chained without
docking pays a growing data bonus (+5 per streak level, capped at +30), shown
as a gold pill under the HUD (`SURVEY STREAK ×3 · NEXT SURVEY +20 DATA`) and
as a gold line under the survey burst. Docking at Kestrel Station ends the
streak, so every low-fuel leg becomes a push-your-luck call: fly on for the
next site and keep the chain, or dock safe and start over. The end screen
reports your best streak of the run.

## How to play

- **Fly** — `[W]` thrust, `[A]`/`[D]` turn, `[S]` brake. She drifts, so fly ahead
  of her nose — or click the map to lay in a course.
- **Scan** — fly close to a site and hold `[E]`; the log tells you what a survey
  might find there.
- **Survey** — hold `[F]` to chart the site: data, salvage credits, fuel —
  sometimes a sting, sometimes an artifact that fits a refit for free.
- **Fuel** — dock at Kestrel Station to refuel and repair, or scoop a gas
  giant's storm band for free fuel.
- **Refits** — spend credits at the station till (keys `1`–`4` while docked):
  Extended Tank, Ion Thrusters, Deep Scanner, Hull Plating.
- **Danger** — loose rocks dent the hull, the star and lava worlds burn it,
  dry tanks strand you.
- **Win** — chart all 12 sites to complete the chart. **Lose** — hull reaches 0,
  or you drift adrift with dry tanks.

Runs are deterministic per `?seed=N`; your best chart is remembered in
`localStorage`. Title screen teaches the whole game before launch; all sound
is synthesised WebAudio (engine, scan, discovery, impact, till, dock,
fanfare) — no audio files. Press `P` any time to watch the autopilot fly.

## Play it

Open `game/index.html` in a desktop browser (or `node serve.ts` and open
http://localhost:8080). No build step, no network request, no libraries.

## Screenshots

Staged deterministically with `?shot=start|play|end&seed=1`:

| Shot | Scene |
| --- | --- |
| `1-start.jpg` | Title over the home system: name, full how-to-play, labelled uncharted sites |
| `2-play.jpg` | Mid-survey flight: HUD, discovery log, ship on a course to the next site |
| `3-end.jpg` | `CHART COMPLETE`: 12/12, mission stats and the log as written |

## Make.fun entry

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored `buildDossier`, then re-validates the
dossier against `shots.json` and the kit's caps (`verifyDossier`).

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Entry for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
**“Make the best space exploration game”** (`best-space-exploration-game-20261204-1200`).
