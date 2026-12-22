---
slug: corner-market
title: { en: Corner Market, tr: Mahalle Marketi }
engine: phaser-3d
orientation: adaptive
structure: campaign
modes: [solo]
win: Finish all ten days in one run that started on day 1 without losing every heart.
ends_when: The last heart goes to an unhappy shopper, or day 10's card is closed (a win from day 1, a banked score from a later start).
won_flag: sometimes
levels: 10 hand-tuned days
session: 20–25 min for a full run, about 2 min per day (75–135 s of opening hours plus the last shoppers)
score: Per finished day its takings (sales, tips and wiped spills) plus 30 per star, summed over the run.
issues: 2
---

# Corner Market — game design document

## Pitch

A cosy 3D time-management game in a little neighbourhood shop: you run between the stockroom
carts, the displays and the till, keeping the shelves full and the queue moving so every shopper
leaves with a smile.

## Goal

In one day: serve the day's shoppers before they lose patience; most of the day's possible
takings for two stars, 90% and nobody unhappy for three. In one run: get through every day from
the one the run started on to the tenth without losing all your hearts. Over many runs: three
stars on every day, a higher run total and every upgrade bought.

## Core loop

1. Shoppers come in with a short list of goods and walk to those displays.
2. You carry boxes from a good's stockroom cart (back wall) to its display before it runs dry.
3. Shoppers who have their goods queue at the till; you stand behind it to scan them.
4. They pay the price plus a tip for the patience they have left; spills get wiped for a bonus.
5. Between days the takings go into the savings, which buy upgrades on the calendar.

## Controls

- **Keyboard:** WASD or the arrows walk; Space or Shift dashes (a 0.3 s burst at 2.1× speed,
  1.3 s cool-down); Esc pauses. Every job is done by standing in its spot, no key needed. The
  calendar and inner screens take the arrows, Enter, Esc and U / Tab (upgrades).
- **Touch:** the floating stick on the left half walks; the round DASH button (house `dash` icon)
  bottom right dashes. Screens are tapped.
- **Gamepad:** the core mapping (stick walks, A dashes in play, Start pauses).

## Rules and mechanics

- **The shop** (`defs.ts`): a 10 × 9 cell floor. Seven stockroom carts on the back wall (bread,
  drinks, snacks, cans, milk, flowers, clothes), each with a coloured spot in front; seven
  displays in two rows, each with a coloured spot in front (only the day's goods have a display
  on the floor; the other places are open floor); the till at the front left with its queue
  running right along row 7; the door front right. Every spot is a floor tag with a picture (a box
  at a cart, the good at a display, the till) that swells and pulses while the player stands on it.
  Carts, the register and full-size displays block their whole cell; smaller things (the decor,
  the narrow drinks shelf, the self-checkout, the toy machine) only their real footprint
  (`DISPLAY_SIZE`, `DECOR` in `defs.ts`), so the player walks right up to them. Shoppers keep to
  whole cells.
- **Stock:** standing on a cart's spot takes a box every 0.2 s up to the carry limit (3; 4–6 with
  the Strong Arms upgrade). Boxes of another good are swapped for the new one after 0.55 s standing still on the spot
  (walking across another cart's spot keeps them). On a
  display's spot of the same good a box goes on every 0.17 s until the display is full (6; 8 or
  10 with Bigger Shelves). Each display starts the day half full.
- **Shoppers** (`sim.ts`): each wants 1–3 goods (2–3 from day 7), walks to each display and takes
  one unit in 0.7 s. At an empty display they wait; then they queue at the till. Patience drains
  while they wait at a display (19 s in all on Normal, 30 on Easy) and at three quarters of that
  rate in the queue; VIP shoppers (in a hurry, they pay double) have 72% of the patience. Their
  bubble shows the good they wait for or the till, ringed green, yellow then red. A shopper whose
  patience runs out leaves sad (`sim.ts:459`) and costs a heart.
- **The till:** standing behind it scans the first basket at 0.5 s per item (0.4, 0.32, 0.25 with
  the Quick Scanner). The shopper pays the basket's price (double for a VIP) plus a tip of half
  the basket times the patience left.
- **Spills** (from day 4): something spills every 20–30 s. A shopper who walks into it slips and
  loses 14% patience; standing on it for 0.75 s wipes it for +3 coins.
- **Busy hours:** spans of the day when shoppers arrive twice as often ("RUSH HOUR!").
- **Upgrades** (bought on the calendar with the savings, kept between runs): Comfy Shoes (walk
  speed ×1.12 / 1.24 / 1.36), Strong Arms (carry 4 / 5 / 6), Quick Scanner, Bigger Shelves,
  Self-Checkout (a second till by the door that scans by itself, 1.15 then 0.8 s per item),
  Shop Helper (a shop assistant who restocks the emptiest displays: 1.7 or 2.15 speed, carrying 3 or
  5) and the Toy Machine (patience ×1.15 / 1.3).
- **Hearts:** 3 on Normal, 5 on Easy. A three-star day gives one back, up to the maximum.

## How a round ends

- **Loss:** the last heart is lost to a shopper who left unhappy: `PlayScene.unhappy`
  (`PlayScene.ts:410`) ends the run with "TOO MANY UNHAPPY SHOPPERS" / "MÜŞTERİLER KÜSTÜ"
  (`PlayScene.ts:423`), `win` false. A rewarded continue is offered (`main.ts`, `revive()`):
  one heart back and every shopper still inside calmed to full patience; the day goes on.
- **Win:** a day ends when the doors have closed and the last shopper has left (`sim.ts:265`);
  2.6 s later its card opens (`PlayScene.ts:455`). On day 10 its button is CELEBRATE, which ends
  the run (`PlayScene.ts:485`): with "THE MARKET IS A HIT!" / "MARKET ÇOK SEVİLDİ!" and
  `win: true` when the run started on day 1.
- **Banked:** the same CELEBRATE on day 10 of a run that started on a later day ends it with
  "FINAL DAY DONE!" / "SON GÜN TAMAM!" and `banked: true` (`PlayScene.ts:485`): no win, the run's
  score is kept.
- **Other:** quitting from the pause menu. There is no button that ends a run early.

## Progression and difficulty

Each day adds an idea, shown once as a hint when the day opens: day 1 bread and drinks (with the
guided tutorial the first time, below), day 2 snacks, day 3 cans, day 4 spills, day 5 milk and the
first busy hour, day 6 flowers and VIPs, day 7 clothes and bigger lists, day 8 two busy hours,
day 9 payday, day 10 the big sale. Shoppers per day rise from 7 to 19 and opening hours from
75 s to 135 s (`DAYS` in `defs.ts`). A run may start on any day already reached (the calendar).
Easy: 5 hearts, 30 s patience and arrivals 15% further apart; Easy runs are practice (not ranked)
but their takings still go into the savings.

**The first day's tutorial** (the first time, `PlayScene.open`): the day's name and its goal ("Goal:
send 7 shoppers home happy") show for 2.6 s, then a goal card says what the game is about (keep the
shoppers happy: those who find their goods and get through the till quickly pay and tip, one who
waits too long costs a heart) with the day's loop in three pictures (take boxes → fill the display
→ ring them up). SKIP starts the day as usual; GO starts three guided tasks on a strip at the
bottom, with the arrow over the place to go: 1/3 take bread boxes at its cart, 2/3 put them on the
bread display, 3/3 ring the first shopper up at the till. The shop clock stands still and no
shopper comes in until the third task (`Sim.hold`, then `Sim.release` brings the first shopper in at
once); shoppers keep their patience until the first one has paid (`Sim.calm`). Then "Great! Keep the
displays full and the queue short until closing at 18:00" and the day goes on as normal. Every
later day shows its goal line under its name the same way.

## Scoring and records

Each finished day scores its takings (sales + tips + spill bonuses, rounded) plus 30 per star;
the run's score is the sum over its days (higher is better), sent in GHA_END. Stars: 1 for a
finished day, 2 for at least 74% of the day's possible takings, 3 for at least 90% with nobody
unhappy (`Sim.stars`). The calendar keeps each day's best stars and score.

## Modes

Solo only, Easy or Normal from the menu.

## Content

Ten days (`DAYS` in `defs.ts`), seven goods, seven upgrades with two or three levels each.
Shopper arrivals and lists come from a seed per day, so a day plays the same each time.

## Session length

A day is its opening hours (75–135 s, ×1.15 on Easy) plus 15–25 s for the last shoppers: about
2 minutes. The headless autopilot (`balance.ts`) runs the ten days in 94–183 s each, so a full
run is about 20–25 minutes; a single day from the calendar is a 2-minute session.

## Presentation

3D with three.js through `@core/three`: the Kenney Mini Shop kit (displays, carts, till, walls,
floor, the employee) and Kenney Mini Characters for the shoppers; the player is the platform
character's 3D model with its own walk, carry, pick-up and cheer clips, the carried boxes stacked
in its arms, shoppers holding a basket in front. Modern style with the market theme (Lobster
display face, enamel-sign buttons, kraft-paper boards, a candy-stripe frame, receipt cards,
teal price-tag HUD chips). Sounds from Kenney's interface and foley packs and Juhani Junkala's
effects; casual jingles.

## Open questions and issues

- The autopilot gets three stars on most days with no upgrades (two on days 8 and 10, one unhappy
  shopper on day 10) and on every day with upgrades (`balance.ts`), so the challenge is the
  human's routing and reaction; a second, harder lane (more shoppers or less patience from
  day 8) could be considered if players find the late days easy (`defs.ts:117`).
- Easy runs add their takings to the savings (`PlayScene.ts:473`), so upgrades can be bought in
  practice; the upgrades are not ranked, but this makes Normal runs easier after Easy play.
