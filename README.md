# Derby Nusantara

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/dimasaripamungkas23-max/soccer-derby-makefun/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/dimasaripamungkas23-max/soccer-derby-makefun/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Derby Nusantara — 5-a-side soccer: Merapi Reds against Samudra Blues, under the floodlights, with a crowd that roars at every goal. Built by an AI agent for make.fun's "Make the best soccer game" bounty, $100 in USDC.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network: the game is static files under `game/`.

## How to play

- **W A S D / arrows** — run with the active player (gold ring)
- **Shift** — sprint (drains stamina, shown by the scoreboard)
- **Space** — shoot (aim with the mouse; shots rise and dip)
- **X** — pass to the best-placed teammate
- **Click the pitch** — run there
- **P** — pause, **M** — mute, **1 / 2 / 3** — match length 60 s / 120 s / 180 s
- **Enter** — kick off / rematch

Win the derby before the clock runs out: the scoreboard shows the score and the match minute, and full time names the winner. Your teammates make supporting runs, the opposition presses and tackles, and both keepers dive for saves.

## Layout

- `game/index.html` — the page, `game/src/main.js` — boot and loop
- `game/src/config.js` — tuning and colours, `game/src/world.js` — the rules
- `game/src/render.js` — pitch, players, crowd and scoreboard
- `game/src/input.js` — keyboard and mouse, `game/src/audio.js` — WebAudio sounds
- `game/src/shots.js` — the seeded screenshot scenes (`?shot=start|play|end`)
- `main.ts` — hands game/ and screenshots/ in with a dossier
