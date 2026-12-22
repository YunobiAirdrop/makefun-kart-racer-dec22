# Sambal Sprint GP

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/YunobiAirdrop/makefun-kart-racer-dec22/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/YunobiAirdrop/makefun-kart-racer-dec22/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An original 8-kart browser racer on the **Pantai Sambal Circuit** — a beachside
loop with a market hairpin, a pond, grandstand crowds and chili-red kerbs.
You start 5th on the grid against seven named rivals (Sinta, Bimo, Rara, Dimas,
Putri, Joko, Ayu) over **3 laps**. First across the checkered finish wins.

![Cover: drifting through the market hairpin on lap 2, fighting for 3rd](screenshots/1-cover-drift.jpg)

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` statically).
No network, no build step, no dependencies — plain Canvas 2D + WebAudio.

| Input | Action |
| --- | --- |
| **W / ↑** | Accelerate |
| **S / ↓** | Brake / reverse |
| **A D / ← →** | Steer |
| **SHIFT** (hold in a corner) | Drift — release for a drift boost |
| **SPACE / E / click** | Use item |
| **Mouse hold** | Steer toward the pointer, throttle open |
| **P / Esc** | Pause · **R** restart · **M** mute |

## The race

- **Item boxes** — four rows of glowing gold boxes per lap. What you get
  depends on your position: leaders draw oil slicks and daun shields,
  chasers draw chili turbos and homing cabe rockets.
- **Chili turbo** — a fiery speed burst. **Cabe rocket** — homes on the
  rival ahead and spins them out. **Oil slick** — dropped behind you.
  **Daun shield** — blocks one hit.
- **Boost pads** — cyan chevron strips on two straights launch you forward.
- **Drifting** — hold SHIFT through corners to charge the meter; release
  past the orange mark for a boost. Skid marks and smoke included.
- **Rivals with brains** — AI racers pick racing lines, swerve around oil,
  fire rockets when close behind, drop oil when chased, and rubber-band
  gently so the fight for 1st stays alive to the final lap.
- **Full HUD** — position, lap counter, race clock, best lap, minimap with
  every kart, item slot, speedometer, drift meter, wrong-way warning.
- **Sound** — synthesized engine, countdown lights, pickups, rockets, spins
  and a finish fanfare, all WebAudio, no audio files.
- Menu with live attract mode, countdown on the grid, results table with
  gaps and best laps, confetti when you win.

## Screenshots

1. `screenshots/1-cover-drift.jpg` — lap 2, mid-drift, item row ahead, 3rd/8.
2. `screenshots/2-start-grid.jpg` — the 8-kart grid under the countdown lights.
3. `screenshots/3-items-rocket.jpg` — cabe rocket away, shield up, final lap.
4. `screenshots/4-finish-win.jpg` — crossing first, results and gaps.

## Layout

- `game/index.html` + `game/src/` — the game (`main.js` simulation & AI,
  `render.js` painter & HUD, `track.js` circuit spline & decor,
  `audio.js` synthesized sound).
- `main.ts` — entry program: copies `game/` + `screenshots/` to `/output`
  (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via the vendored
  `vendor/makefun-game.ts` (copied unchanged from the make.fun kit).
- `shots.json` — the staged frames used for the screenshots
  (`?shot=cover|grid|items|finish` poses real game state deterministically).

MIT licensed. All art, names and sounds are original to this entry.
