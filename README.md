# Quicksilver & Porcelain

[![make.fun bounty](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/savanastigmata-sys/quicksilver-porcelain/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/savanastigmata-sys/quicksilver-porcelain/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

A complete, original roguelike deckbuilder for make.fun's
[best roguelike deckbuilder game](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
bounty. You are the Porcelain Duelist: cracked ivory, cobalt cloak, crimson
wax seals, a rapier of liquid silver. Climb the astrolabe road — duels,
elite duels, strange rooms, the Kiln Rest, the Silver Vault — and shatter
**THE UNFIRED KING** on floor 9. Death ends the run; every seed deals a new
map, new drafts and new enemies.

## The combo heart: Crack → Shatter, or Crack → Gild

- **✸ Crack** stacks on enemies. Your attacks bite +1 per Crack. At 5 Crack
  the porcelain **SHATTERS**: 12 damage, and shards give every other enemy
  +2 Crack — chains can clear a room.
- **✦ Gild** pours liquid silver into the fractures: convert all Crack on a
  target into heavy damage, and gain 1 Mercury per 3 converted, so a deep
  fracture refunds the turn that made it.
- **⬢ Amalgamate** drags every enemy's Crack onto one victim, then strikes.

So every turn is a plan: crack them wide for a chain, gild one deep fracture
for damage + energy, or spend the turn blocking the intent you can see.

## What's in the game

- A deck, a hand of 5, a **☿ Mercury** energy counter (3/turn), draw and
  discard piles, Block, Weak, Strength, powers and exhaust.
- **Enemies with honest intents**: the labelled pill above each head
  (⚔ 5×3 attack, 🛡 BLOCK, ⬆ BUFF, ⬇ WEAK) is exactly its next move, and
  Crack / Block / Weak / Strength chips under each HP bar show every status.
- 28 unique cards (attacks, skills, powers) with rarity gems
  (◆ COMMON / UNCOMMON / RARE), 8 enemy types plus the boss,
  12 relics with real effects, 4 choice events, a shop, a rest/upgrade
  kiln, card drafting after every duel, and card upgrades.
- A branching **map of rooms** (duel / elite / event / kiln / vault / boss)
  with floor ticks, a YOU marker, walked rooms ticked ✓, and the shortest
  gold road to the King drawn in — death ends the run. Win and lose screens
  with run stats, a saved run you can continue, synthesized WebAudio sound
  (no audio files), help and pause.
- Keyboard and mouse: click a card then its target, or keys 1–9 to play,
  E/Space to end the turn, H for help, Esc to pause.

## Run it

Static files, no build step, no network requests. Open `game/index.html`
in desktop Chrome, or serve the folder:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

`main.ts` (Node 22) is the make.fun entrypoint: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

One clear job per file, named for what it does:

- `game/src/cards-data.js` — the 28-card library and starter deck
- `game/src/combat-engine.js` — duel rules: Crack, Shatter chains, Gild
- `game/src/enemy-intents.js` — the porcelain court and honest intents
- `game/src/run-map.js` — the branching astrolabe road
- `game/src/relics.js` — 12 relics, each changing a real number
- `game/src/render-arena.js` — hand-drawn inline SVG figures and stage
- `game/src/render-hand.js` — porcelain-tile cards and the fanned hand
- `game/src/audio-synth.js` — every sound synthesized with WebAudio
- `game/src/save-run.js` — seeded RNG and saved runs (localStorage)
- `game/src/game-app.js` — screens, input and the run loop
- `game/styles.css` — porcelain ivory, cobalt-indigo, crimson, silver

MIT licensed. All names, art, sounds and text are original to this entry.
