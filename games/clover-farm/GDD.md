---
slug: clover-farm
title: { en: Clover Farm, tr: Yonca Çiftliği }
engine: phaser-3d
orientation: landscape
structure: campaign
modes: [solo]
win: Get through all seven days of the season with market trust (hearts) left.
ends_when: Day 7's clock runs out (win, 0–3 stars), or the last heart is lost to a missed order (5 hearts on Normal, 8 on Easy).
won_flag: sometimes
levels: 7 days (new seeds, animals, visitors and shop rows on days 1–6)
session: 13–17 min (7 days of 100 s on Normal / 115 s on Easy, plus each day's intro card, summary and shop)
score: Coins earned over the season (order rewards with quick bonuses, surplus sales at half value, shooed visitors, perfect-day bonuses); spending in the shop does not lower it.
issues: 1
---

# Clover Farm — game design document

## Pitch

Run a small 3D farm for one season: plant, water and harvest crops, feed and milk the animals, chase the
fox off the field with your dog and fill the market's orders before their timers run out.

## Goal

Within a round: get through all seven days of the season without losing the market's trust, and earn as
many coins as you can (1000 / 1700 / 2400 coins for one / two / three stars on Normal). Over many rounds:
a higher season total (the leaderboard score) and three stars.

## Core loop

Read the order board → plant the seeds the orders need → water them (the can refills at the well) →
harvest the ripe crops and collect milk, wool and truffles from the animals → keep the hay and water
troughs full → walk to the market stall and deliver → spend the day's coins in the shop between days.

## Controls

- **Keyboard:** W A S D or the arrow keys walk; Space or E is USE (plant, water, harvest, refill, take hay,
  fill a trough, deliver or sell, hold on an animal to collect); Q cycles the seed, 1–4 pick one; F (or J)
  sends the dog; Esc pauses. The shop: arrows / Enter or the number keys. The keys show on the menu's
  HOW TO PLAY box, the pause strip and once at the first play (`main.ts` `keyHelp`, `showKeyHelp`).
- **Touch:** a joystick on the left half; on the right, the hand button (USE, `use` icon), the arrows
  button (next seed, `swap` icon) and the two-person button (send the dog, `ally` icon, a `TouchFace`).
  The seed chip in the HUD can also be tapped. Touch buttons are hidden outside play (cards, shop) so they
  never cover a row (`PlayScene.ts`).
- **Gamepad:** the house mapping: A (Space) is USE, B (X) the next seed, X (J) sends the dog, LB / RB (Q / E) seed and USE, Start pauses.

## Rules and mechanics

Data in `defs.ts`, rules in `sim.ts`, the scene in `PlayScene.ts`.

- **Crops** (`defs.ts:22`): wheat (20 s of watered growth) and carrot (26 s) from day 1, corn (32 s) from
  day 3, pumpkin (40 s) from day 5. A plot must be watered to grow; one watering lasts 20 s (28 s Easy).
  A growing crop left dry for 22 s (32 s Easy) wilts and must be cleared; a ripe crop not picked within
  40 s (60 s Easy) wilts too (`sim.ts:501-534`). The field has 12 plots, 6 open at the start.
- **Animals** (`defs.ts:37`): a cow (milk every 22 s) from day 1, a sheep (wool, 28 s) on day 2, a pig
  (truffles, 32 s) on day 3; more cows, sheep, an alpaca (wool, 22 s) and a pig can be bought. Production
  speed follows the hay and water troughs: both empty ×0.25, low ×0.6, full and happy ×1.3; a happy animal
  sometimes gives two (`sim.ts:423-436`, `sim.ts:536-574`). Hold USE for 0.6 s to collect.
- **Water and hay:** the can holds 4 (+2 per upgrade) and refills at the well; a trough takes one can of
  water (+50%) or one armful of hay from the silo.
- **Orders** (`sim.ts:684-748`): up to 2 open orders on days 1–2, 3 later; each has 1–3 lines and up to
  2 + day/2 items (at most 6). Time = 42 s + 12 s per item (Easy 56 + 17), the season's first order ×1.6.
  Reward = item values × 1.4 + 6 per line, +20% when delivered with more than half its time left. No new
  order opens in a day's last 22 s, and orders still open when the clock ends go without a penalty. A
  missed order costs one heart.
- **Selling:** items no order wants can be sold at the stall for half their value (`sim.ts:415`).
- **Visitors** (`defs.ts:85`, `sim.ts:575-651`): a fox from day 2 heads for a growing or ripe crop and
  eats it in 7 s (10 s Easy); a deer from day 4 eats from the hay trough. Walking within 2.6 m or sending
  the dog (10 s cooldown) chases one off for 5 coins. No violence: they run back into the woods.
- **Day end:** a perfect day (no order missed, at least two filled) pays 40 coins and gives a heart back
  (`sim.ts:234-248`).
- **Shop** (`defs.ts:105`): more plots (3 levels), a bigger can (2), a bigger basket (6 → 9 → 12), boots
  (+12% speed each, 2), sprinklers (each level waters 6 plots every 10 s), fertiliser (crops grow 20%
  faster), and animals. New rows appear as the days go on.

## How a round ends

- **Win:** day 7's clock runs out. `closeDay()` sets `phase = 'over'` and `won = true` when the day is the
  seventh (`sim.ts:246`); the `dayEnd` event opens the season card (`PlayScene.ts:941`), which shows the
  stars and the season total, then `endGame({ win: true, title: 'Season complete!' / 'Sezon tamamlandı!' })`
  (`PlayScene.ts:551`). Every completed season is a win, with 0–3 stars (titles "A quiet season" …
  "A golden harvest!").
- **Loss:** a missed order takes the last heart (`sim.ts:694-697`); the `lost` event calls `lose()`
  (`PlayScene.ts:946`), which shows "The market closed on day n" and ends the round with
  "The market lost trust" / "Pazarın güveni kalmadı", no `win` flag (`PlayScene.ts:1013`).
- **Other:** quitting from the pause menu.
- **Ads:** `ads: { continue }` is enabled (`main.ts:29`). One rewarded continue: two hearts back and the
  day goes on (`PlayScene.ts:1017-1020`). No score doubling.

## Progression and difficulty

Within a season the days ramp (`defs.ts:85 dayPlan`): more open orders (2 → 3), more lines and items per
order, new crops (corn day 3, pumpkin day 5) and animals (sheep day 2, pig day 3) that the market then
asks for, the fox from day 2 (two at once from day 5, with shorter gaps) and the deer from day 4 (more
often from day 6). The shop lets the player grow the farm to keep up. Nothing carries over between runs.

The menu has Easy / Normal (`difficulty: true`, `defs.ts:79 TUNING`): Easy has 115 s days instead of 100,
8 hearts instead of 5, longer order timers, crops 15% faster, longer watering, slower troughs, rarer
visitors and slower nibbling (star targets 1000 / 1800 / 2600). Easy runs are practice.

## Scoring and records

The score is every coin earned in the season (`sim.ts:253 earn`): order rewards (with the quick bonus),
surplus sales, 5 per shooed visitor and 40 per perfect day. Spending in the shop does not lower it.
Higher is better; it is sent in GHA_END and kept as the best. Stars: 1000 / 1700 / 2400 on Normal.

## Modes

Solo only.

## Content

One handcrafted farm (`layout.ts`, `world.ts`): 12 plots, the well, the silo, the hay and water troughs,
the pasture, the market stall, the barn and the woods round it. Seven days per season; the order mix is
generated from a seeded random per run (`sim.ts:720`).

## Session length

7 × 100 s of play on Normal (7 × 115 s on Easy) plus about 10–20 s of intro card, summary and shop per
day: 13–17 minutes for a full season. A lost run ends earlier, usually on days 3–5. The finale check and
a headless bot (`bot.ts`) confirm a full season on Normal is winnable at 1–2 stars by a modest player.

## Presentation

3D through `@core/three`, modern style. Quaternius CC0 Farm Buildings, Ultimate Animated Animals and Farm
Animals packs (imported to GLB under `public/assets/quaternius/`), the Ultimate Nature pack for trees and
rocks, Kenney Nature Kit crops; the farmer is the player's platform character (`loadCharacter3d`). A day
and night light over each day, a themed menu (barn boards, a split-rail fence frame, a ledger-paper
card) with a live farm behind it, and Juhani Junkala's effects for the sounds. Nothing hides the farmer
from the camera: no tree stands inside the walkable edge south of the yard, and the market stall's awning
and sign fade while the farmer works the stall behind them (`PlayScene.ts:657`).

Orientation: a fixed landscape (1280 × 720 on every device, phones too) by **owner request: landscape on
phones too**; the HUD, touch buttons, cards and shop are laid out for landscape phones (about 844 × 390).

## Open questions and issues

- A completed season is always a win, even with 0 stars (`sim.ts:246`, `PlayScene.ts:551`): a weak season
  still shows "Season complete!". Intentional (the stars rate it), but a designer may want a minimum.
