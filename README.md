# Sagebrush — a forest survival hunt

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/irwan11795/makefun-survival-game-01/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/irwan11795/makefun-survival-game-01/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete, original 3D survival game that plays offline in a desktop browser from static files. You are a lone hunter in a dense forest: stalk elk through tall timber with a bow, draw slow, loose once. Gather yarrow, berries, wood and flint by day; craft arrows, a campfire and a brush blind; cook venison by the fire. After dark the coyotes come — stay in the light. Survive until the dawn of Day 4.

- Third-person, over-the-shoulder hunting: stalk, crouch behind cover, draw slow and tense, one arrow one life
- Day and night with real consequences: light is safety, darkness belongs to the coyotes
- Health and hunger, a small belt of supplies, gathering that leads to crafting that answers a danger
- Warm, realistic forest — sun through the canopy, dappled light, fog between the trees, no buildings, no towns, only timber
- Procedural art and sound — every tree, animal and note is drawn and synthesised by the game's own code, no assets, no network

## Play

```sh
node serve.ts
# open http://localhost:8080
```

WASD move · Mouse aim · Hold LMB draw, release to loose · Shift run · C crouch · E gather · Q craft (1–5) · X eat

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored `vendor/makefun-game.ts`.
