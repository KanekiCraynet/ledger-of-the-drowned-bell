# ledger-of-the-drowned-bell

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/KanekiCraynet/ledger-of-the-drowned-bell/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/KanekiCraynet/ledger-of-the-drowned-bell/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**Ledger of the Drowned Bell** — a roguelike deckbuilder at the bottom of the
sea. You are a brass-helmet diver descending a wreck room by room: fights,
elites, air pockets and a salvage shop on a branching map, down to the Bell
Keeper at 720 m. Ring the bell and ascend; the sea keeps the rest.

The twist is air. **Breath drains every turn**, enemies can drink it, and the
strongest cards are **EXHALE** cards: devastating now, but they permanently
shrink your Max Breath. Push your luck or suffocate politely. The Drowned Bell
relic saves you from death exactly once per run.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts
# then open http://localhost:8080
```

- Click a card to play it (attack cards then ask for a target); keys `1`–`9` select
- `Enter` ends the turn (breath −2), `Esc` cancels targeting, `M` mutes, `R` new run
- Enemies show their intent above their heads, with a total incoming-damage
  readout; plan Block and Breath around it
- After each fight, draft 1 of 3 cards; elites drop relics; rest stops heal,
  refill air, or hone a card (+3)

## How it works

- `game/src/data.js` — 24 cards (attack / block / utility, incl. three EXHALE
  rares and combo cards), 7 enemies with intent cycles, 6 relics
- `game/src/engine.js` — seeded run state: branching descent map, combat with
  energy / draw / discard / exhaust, Block, Vulnerable, Weak, Strength,
  breath pressure, rewards, shop, rest
- `game/src/render.js` — all art drawn with canvas paths (diver, angler, eel,
  wraith, cathedral crab, bell keeper); no image assets, no network
- `game/src/main.js` — input, WebAudio synth (card swish, bell toll), and
  `?shot=` staging that reaches the screenshot states through the real rules
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes the
  dossier with the vendored make.fun library

MIT licensed. Original idea, names, art and sounds; no assets borrowed.
